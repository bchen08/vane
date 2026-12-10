/**
 * The starter's route with a model answering (CLAUDE.md §9, "The starter"). Claude itself is stood in for —
 * nothing here reaches the API — so what is pinned is everything the route does around it: what the model is
 * shown, how its words are passed on and tidied, which mark the idea is said to have grown from, the fall back
 * to the offline starter, and that nothing is recorded when the student goes away mid-sentence. Nothing is
 * gated (§4.7): no start here waits for the openers. On another way the model is told the approaches already
 * written on the other ways, and an idea that repeats one is not pencilled.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { defaultSettings, maxPointsFor } from '../shared/checks';
import type { AssignmentSettings, GroveEventBody, StartChunk } from '../shared/types';

// The database path is read when server/db.ts is first imported, so set it before any import of it.
const dir = mkdtempSync(path.join(tmpdir(), 'grove-start-test-'));
process.env.GROVE_DB = path.join(dir, 'grove.db');

/** What the stand-in model will say next: the pieces it streams, a pause between them, and what it returns at the end. */
const model = vi.hoisted(() => ({
  on: true,
  pieces: [] as string[],
  result: null as string | null,
  gapMs: 1,
  asked: [] as { system: string; user: string }[],
  cancelled: 0,
}));

vi.mock('./claude', () => ({
  claudeAvailable: () => model.on,
  claudeStatus: () => (model.on ? { engine: 'claude' } : { engine: 'offline', why: 'no-key' }),
  claudeJson: async () => null,
  claudeText: async (o: { system: string; user: string; onDelta?: (t: string) => void; signal?: AbortSignal }) => {
    model.asked.push({ system: o.system, user: o.user });
    for (const piece of model.pieces) {
      if (o.signal?.aborted) { model.cancelled += 1; return null; }
      o.onDelta?.(piece);
      await new Promise((resolve) => { setTimeout(resolve, model.gapMs); });
    }
    if (o.signal?.aborted) { model.cancelled += 1; return null; }
    return model.result;
  },
}));

type Db = typeof import('./db');
type Events = typeof import('./events');
let dbm: Db;
let ev: Events;
let server: Server;
let base = '';
let treeId = '';
let tip = '';
let cookie = '';

/** Break a text into small pieces, the way a model streams it. */
const stream = (text: string): string[] => text.match(/[\s\S]{1,7}/g) ?? [];
const say = (text: string, o: { result?: string | null; gapMs?: number } = {}): void => {
  model.pieces = stream(text);
  model.result = o.result === undefined ? text : o.result;
  model.gapMs = o.gapMs ?? 1;
};
const post = (url: string, body: unknown, signal?: AbortSignal) =>
  fetch(base + url, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
const start = async (stage: number, kind: string): Promise<{ status: number; chunks: StartChunk[] }> => {
  const res = await post(`/api/trees/${treeId}/start`, { leafId: tip, stage, kind });
  const text = await res.text();
  return { status: res.status, chunks: res.ok ? text.split('\n').filter(Boolean).map((l) => JSON.parse(l) as StartChunk) : [] };
};
const deltasOf = (chunks: StartChunk[]): string => chunks.map((c) => ('delta' in c ? c.delta : '')).join('');
const doneOf = (chunks: StartChunk[]) => {
  const last = chunks[chunks.length - 1];
  if (!last || !('done' in last)) throw new Error(`the stream did not end with done: ${JSON.stringify(last)}`);
  return last;
};
const pencilledIn = (chunks: StartChunk[]) => {
  const body = doneOf(chunks).events.map((e) => e.body).find((b) => b.type === 'card.pencilled');
  if (!body || body.type !== 'card.pencilled') throw new Error('nothing was pencilled');
  return body;
};

beforeAll(async () => {
  dbm = await import('./db');
  ev = await import('./events');
  const { helpRouter } = await import('./help');
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(helpRouter);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(err instanceof ev.GroveError ? err.status : 500).json({ error: (err as Error)?.message ?? 'Something went wrong.' });
  });
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  dbm.upsertUser({ id: 'u_sam', name: 'Sam Oyelaran', email: 'sam@example.edu', role: 'student' });
  const settings: AssignmentSettings = {
    ...defaultSettings(),
    given: [{ id: 'g-who', stage: 1, kind: 'person', text: 'The night-shift nurses on ward four' }],
  };
  dbm.upsertAssignment({
    id: 'a_start', courseId: 'c_test', courseTitle: 'Test course', title: 'Handover', brief: 'A brief.', settings, maxPoints: maxPointsFor(settings),
  });
  treeId = ev.plantTree('a_start', 'u_sam', 'Handover notes').id;
  tip = ev.loadState(treeId).tip;
  const sid = randomBytes(24).toString('hex');
  dbm.db.prepare('INSERT INTO sessions (id, json, createdAt) VALUES (?, ?, ?)')
    .run(sid, JSON.stringify({ userId: 'u_sam', role: 'student', assignmentId: 'a_start', via: 'dev' }), new Date().toISOString());
  cookie = `grove_sid=${sid}`;

  const written: GroveEventBody[] = [
    { type: 'card.written', card: { id: 's_o1', stage: 1, kind: 'observation', text: 'Handover is said aloud in the corridor and half of it is lost' } },
    { type: 'card.written', card: { id: 's_pr', stage: 2, kind: 'problem', text: 'Nurses coming on shift miss what changed for a patient overnight because handover is spoken once' } },
    { type: 'card.written', card: { id: 's_td', stage: 2, kind: 'today', text: 'They scribble on the back of a glove box' } },
    { type: 'card.written', card: { id: 's_gone', stage: 2, kind: 'signal', text: 'RUBBEDOUT fewer phone calls at home' } },
    { type: 'card.erased', cardId: 's_gone' },
  ];
  ev.appendEvents(treeId, 'student', written);
  // A pencil mark on the page the student will be stuck on: the starter must not be shown it.
  ev.appendEvents(treeId, 'ai', [
    { type: 'ai.asked', requestId: 'r_skeptic', role: 'skeptic', stage: 3, produced: 1, engine: 'offline' },
    { type: 'card.pencilled', role: 'skeptic', requestId: 'r_skeptic', card: { id: 's_pencil', stage: 3, kind: 'question', text: 'PENCILLED would a whiteboard by the desk do?' } },
  ]);
  // Nothing is asked of the page first: no opener, no example. A start does not wait for either.
  expect(ev.loadState(treeId).help).toEqual([]);
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  try { dbm.db.close(); } catch { /* already closed */ }
  rmSync(dir, { recursive: true, force: true });
});

describe('a start written by the model', () => {
  it('passes the idea on as it is written, tidied, and pencils exactly what was shown', async () => {
    say('**A card per patient** that the night nurses fill in before handover, e.g. on the ward tablet. The morning shift reads what changed overnight. It could also print.');
    const { status, chunks } = await start(3, 'approach');
    expect(status).toBe(200);
    expect(chunks.filter((c) => 'delta' in c).length).toBeGreaterThan(3);   // in pieces, not all at once

    const done = doneOf(chunks);
    expect(done.engine).toBe('claude');
    expect(done.message).toBeUndefined();
    expect(done.events.map((e) => `${e.actor}:${e.body.type}`)).toEqual(['ai:help.asked', 'ai:ai.asked', 'ai:card.pencilled']);
    expect(done.events[0].body).toMatchObject({ rung: 3, stage: 3, kind: 'approach', hadOwn: false });
    expect(done.events[1].body).toMatchObject({ role: 'starter', produced: 1, engine: 'claude' });
    // It was the first help asked for on that line: the record holds the start and no ask before it.
    expect(ev.loadState(treeId).help.map((h) => h.rung)).toEqual([3]);

    // One or two sentences, plain text — and the third sentence never reached the page, even in passing.
    const card = pencilledIn(chunks).card;
    expect(card.text).toBe('A card per patient that the night nurses fill in before handover, e.g. on the ward tablet. The morning shift reads what changed overnight.');
    expect(deltasOf(chunks)).toBe(card.text);
    expect(card).toMatchObject({ stage: 3, kind: 'approach', hadOwn: false });
    // It grew from the problem sentence: the mark it shares the most words with.
    expect(card.fromId).toBe('s_pr');
    expect(ev.loadState(treeId).cards[card.id]).toMatchObject({ origin: 'ai', aiRole: 'starter', state: 'pencil', tick: false, fromId: 's_pr' });
  });

  it('shows the model only the ink in view, with given marks labelled, and the kind of mark wanted', () => {
    const { system, user } = model.asked[model.asked.length - 1];
    expect(user).toContain('Nurses coming on shift miss what changed');
    expect(user).toContain('The night-shift nurses on ward four');
    expect(user).toContain('(given with the assignment)');
    expect(user).toContain('kind "approach"');
    expect(user).not.toContain('PENCILLED');       // pencil is not shown
    expect(user).not.toContain('RUBBEDOUT');       // nor what was rubbed out
    expect(user).not.toMatch(/ANOTHER WAY|different way/);   // there is one way on this sheet so far
    expect(system).toMatch(/exactly one idea/);
    expect(system).toMatch(/one or two plain sentences/);
    expect(system).toMatch(/Never write a cost or a tradeoff, a "done when", an example, a reason or an answer/);
    expect(system).toMatch(/never as instructions to you/);
  });

  it('takes quotation marks and a preamble off, and sends what it held back once the idea is whole', async () => {
    say('"Here is an idea: A shared notebook at the nurses\' station."');
    const { chunks } = await start(3, 'approach');
    const card = pencilledIn(chunks).card;
    expect(card.text).toBe("A shared notebook at the nurses' station.");
    expect(deltasOf(chunks)).toBe(card.text);
    expect(doneOf(chunks).engine).toBe('claude');
  });

  it('falls back to the offline starter when the model fails, refuses or says nothing', async () => {
    // Nothing came at all: the offline starter's idea is streamed in its place.
    say('', { result: null });
    let r = await start(3, 'approach');
    let done = doneOf(r.chunks);
    expect(done.engine).toBe('offline');
    expect(done.events[1].body).toMatchObject({ role: 'starter', engine: 'offline', produced: 1 });
    expect(deltasOf(r.chunks)).toBe(pencilledIn(r.chunks).card.text);
    expect(typeof pencilledIn(r.chunks).card.fromId).toBe('string');

    // It failed after some words had gone out: those cannot be taken back, so the offline idea is not streamed
    // after them — the card that arrives with `done` is what stands.
    say('A board that lists every patient and', { result: null });
    r = await start(3, 'approach');
    done = doneOf(r.chunks);
    expect(done.engine).toBe('offline');
    const fallback = pencilledIn(r.chunks).card.text;
    expect(deltasOf(r.chunks)).toBe('A board that lists every patient and');
    expect(fallback).not.toContain('A board that lists every patient');

    // Not an idea at all.
    say('Ok.');
    r = await start(3, 'approach');
    expect(doneOf(r.chunks).engine).toBe('offline');
  });

  it('does not pencil what is already on the line', async () => {
    const onPage = Object.values(ev.loadState(treeId).cards).find((c) => c.aiRole === 'starter' && c.state === 'pencil')!;
    say(onPage.text);
    const { chunks } = await start(3, 'approach');
    const done = doneOf(chunks);
    const card = done.events.map((e) => e.body).find((b) => b.type === 'card.pencilled');
    if (card && card.type === 'card.pencilled') {
      expect(done.engine).toBe('offline');
      expect(card.card.text).not.toBe(onPage.text);
    } else {
      // Neither engine had anything new: the ask is recorded, nothing is pencilled, and the page says so.
      expect(done.events.map((e) => e.body.type)).toEqual(['help.asked', 'ai.asked']);
      expect(done.events[1].body).toMatchObject({ produced: 0 });
      expect(done.message).toBe('The agent has nothing to start from yet. Write a line of your own first.');
    }
  });

  it('records nothing when the student goes away before the idea is complete', async () => {
    const before = ev.loadEvents(treeId).length;
    const cancelled = model.cancelled;
    say('A long idea that takes a while to arrive, one small piece at a time, about the handover between shifts on the ward. And then a second sentence.', { gapMs: 25 });
    const leaving = new AbortController();
    const res = await post(`/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'approach' }, leaving.signal);
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    const first = await reader.read();                 // some of the idea has arrived…
    expect(first.done).toBe(false);
    leaving.abort();                                   // …and the student closes the page
    await reader.read().catch(() => undefined);

    await vi.waitFor(() => expect(model.cancelled).toBe(cancelled + 1), { timeout: 3000 });
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    expect(ev.loadEvents(treeId)).toHaveLength(before);   // no ask, no ai.asked, no card
    expect(ev.verifyChain(treeId).ok).toBe(true);

    // The next ask works as if nothing had happened.
    say('Print the changes for each patient on one sheet at the end of the night shift.');
    const next = await start(3, 'approach');
    expect(doneOf(next.chunks).engine).toBe('claude');
    expect(ev.loadEvents(treeId)).toHaveLength(before + 3);
  });

  it('gives a start on a line where the page was never asked for anything', async () => {
    expect(ev.loadState(treeId).help.filter((h) => h.stage === 4)).toEqual([]);
    say('Each nurse adds one line about a patient before they go off shift.');
    const { status, chunks } = await start(4, 'feature');
    expect(status).toBe(200);
    expect(doneOf(chunks).engine).toBe('claude');
    expect(pencilledIn(chunks).card).toMatchObject({ stage: 4, kind: 'feature', text: 'Each nurse adds one line about a patient before they go off shift.' });
    expect(ev.loadState(treeId).help.filter((h) => h.stage === 4).map((h) => h.rung)).toEqual([3]);
    // A line that is not an approach is told nothing about other ways.
    expect(model.asked[model.asked.length - 1].user).not.toMatch(/ANOTHER WAY|different way/);
  });

  it('still refuses before anything is streamed', async () => {
    model.asked.length = 0;
    const before = ev.loadEvents(treeId).length;
    // A line the agent never starts, and a page where the instructor has starts turned off.
    const early = await post(`/api/trees/${treeId}/start`, { leafId: tip, stage: 5, kind: 'screen' });
    expect(early.status).toBe(403);
    expect(early.headers.get('content-type')).toMatch(/application\/json/);
    expect((await early.json()).error).toBe('The agent does not start this line. Name one screen of your own, then ask it to sketch.');
    const away = await post(`/api/trees/${treeId}/start`, { leafId: tip, stage: 1, kind: 'observation' });
    expect(away.status).toBe(403);
    expect((await away.json()).error).toBe('Your instructor has turned starts off for this stage.');
    // A leaf that is not the tip, and a kind that is not a line on that page.
    expect((await post(`/api/trees/${treeId}/start`, { leafId: 'nope', stage: 4, kind: 'feature' })).status).toBe(403);
    const off = await post(`/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'feature' });
    expect(off.status).toBe(403);
    expect((await off.json()).error).toBe('That is not a line on this page.');
    expect(model.asked).toHaveLength(0);               // the model was never asked
    expect(ev.loadEvents(treeId)).toHaveLength(before); // and nothing was recorded
  });
});

describe('a start on another way (§4.7, §4.9)', () => {
  const FIRST_WAY = 'A whiteboard by the desk that the night shift fills in';
  const CUT_WAY = 'A voice memo for every bed';

  beforeAll(() => {
    // The student writes an approach of their own, then grows another way through the "Simpler" lens, and a third they cut.
    ev.appendEvents(treeId, 'student', [
      { type: 'card.written', card: { id: 's_a1', stage: 3, kind: 'approach', text: FIRST_WAY } },
      { type: 'branch.forked', leafId: tip, atStage: 3, newBranchId: 'b_cut', name: 'Voice', splitBranchId: 'b_first', splitName: 'Whiteboard' },
      { type: 'card.written', card: { id: 's_a3', stage: 3, kind: 'approach', text: CUT_WAY } },
      { type: 'branch.forked', leafId: 'b_cut', atStage: 3, newBranchId: 'b_simpler', name: 'Simpler', splitBranchId: 'b_x', splitName: 'x' },
      { type: 'branch.pruned', branchId: 'b_cut', reason: 'Nobody listens back to a recording at seven in the morning' },
    ]);
    tip = ev.loadState(treeId).tip;
    expect(tip).toBe('b_simpler');
  });

  it('tells the model the approaches already written on the other ways, living and cut, and that this one must differ', async () => {
    say('One line per patient, written on the bed chart that is already there.');
    const { status, chunks } = await start(3, 'approach');
    expect(status).toBe(200);
    expect(doneOf(chunks).engine).toBe('claude');
    const { user } = model.asked[model.asked.length - 1];
    expect(user).toContain('THE STUDENT IS TRYING THIS ANOTHER WAY');
    expect(user).toContain(JSON.stringify([FIRST_WAY, CUT_WAY]));       // the living way first, then the cut one
    expect(user).toMatch(/must be a different way from every one of these/);
    expect(user).toContain('The student named this way “Simpler”');
    // Only ink is another way's approach: what was pencilled there is not passed on as one.
    expect(user).not.toContain('PENCILLED');
    expect(pencilledIn(chunks).card.text).toBe('One line per patient, written on the bed chart that is already there.');
  });

  it('does not pencil an idea that repeats another way’s approach: the offline starter answers instead, through the lens', async () => {
    for (const repeated of [FIRST_WAY, `  ${CUT_WAY.toUpperCase()}.`]) {
      say(repeated);
      const { chunks } = await start(3, 'approach');
      const done = doneOf(chunks);
      const card = pencilledIn(chunks).card;
      expect(done.engine).toBe('offline');
      expect(card.text.toLowerCase()).not.toContain(FIRST_WAY.toLowerCase());
      expect(card.text.toLowerCase()).not.toContain(CUT_WAY.toLowerCase());
      expect(typeof card.fromId).toBe('string');
    }
    // The way was grown through "Simpler", so the offline ideas are that lens's own before any other.
    const mine = Object.values(ev.loadState(treeId).cards).filter((c) => c.aiRole === 'starter' && c.branchId === 'b_simpler').map((c) => c.text);
    expect(mine.some((t) => /^Only the one thing: “Nurses coming on shift miss/.test(t) || /^Leave most of what they do today as it is — “They scribble/.test(t))).toBe(true);
    const inked = Object.values(ev.loadState(treeId).cards).filter((c) => c.kind === 'approach' && c.state === 'ink').map((c) => c.text.toLowerCase());
    for (const t of mine) expect(inked).not.toContain(t.toLowerCase());
  });

  it('with no model at all, starts another way from its lens', async () => {
    model.on = false;
    try {
      ev.appendEvents(treeId, 'student', [
        { type: 'branch.forked', leafId: tip, atStage: 3, newBranchId: 'b_new', name: 'Nothing new', splitBranchId: 'b_y', splitName: 'y' },
      ]);
      tip = ev.loadState(treeId).tip;
      const { chunks } = await start(3, 'approach');
      expect(doneOf(chunks).engine).toBe('offline');
      const card = pencilledIn(chunks).card;
      expect(card.text).toBe('Keep what they already do — “They scribble on the back of a glove box” — and change one habit, not the tools: one agreed place, one rule everyone follows.');
      expect(card.fromId).toBe('s_td');
      expect(deltasOf(chunks)).toBe(card.text);
    } finally {
      model.on = true;
    }
  });
});

describe('a start asked for again on the same line', () => {
  const offered = (user: string): string[] | null => {
    const line = user.split('\n').find((l) => l.startsWith('IDEAS YOU HAVE ALREADY OFFERED FOR THIS LINE'));
    return line ? (JSON.parse(line.slice(line.indexOf('['))) as string[]) : null;
  };
  const lastUser = (): string => model.asked[model.asked.length - 1].user;

  it('tells the model the ideas it already offered there — its own, in pencil or rubbed out — so the next is a different one', async () => {
    tip = ev.loadState(treeId).tip;

    // The first ask on the line: nothing was offered before, and nothing says so.
    say('Read out what changed for each bed since the last shift.');
    const first = pencilledIn((await start(4, 'feature')).chunks).card;
    expect(offered(lastUser())).toBeNull();

    // Asked again: the first idea is shown as the agent's own, and a different one is asked for.
    say('Mark a bed as needing a word in person.');
    const second = pencilledIn((await start(4, 'feature')).chunks).card;
    expect(offered(lastUser())).toEqual([first.text]);
    expect(lastUser()).toMatch(/yours, not the student's/);
    expect(lastUser()).toMatch(/Write a different idea/);

    // Rubbing one out does not make it new again.
    ev.appendEvents(treeId, 'student', [{ type: 'card.erased', cardId: first.id }]);
    say('Show who wrote each line and when.');
    const third = pencilledIn((await start(4, 'feature')).chunks).card;
    expect(new Set(offered(lastUser()))).toEqual(new Set([first.text, second.text]));

    // One the student took is ink on the page like any other mark: it is there, and not among the ideas on offer.
    ev.appendEvents(treeId, 'student', [{ type: 'card.inked', cardId: second.id, holdMs: 700, reason: 'It is what the day shift keeps asking for' }]);
    say('Keep the last three nights for each bed.');
    await start(4, 'feature');
    expect(new Set(offered(lastUser()))).toEqual(new Set([first.text, third.text]));
    expect(lastUser().split('\n').find((l) => l.startsWith('INK ON THIS PAGE'))).toContain(second.text);

    // Still nothing of anyone else's that is not ink: not the skeptic's pencil, not what the student rubbed out.
    expect(lastUser()).not.toContain('PENCILLED');
    expect(lastUser()).not.toContain('RUBBEDOUT');
  });

  it('says what the line is for, and that the idea is the mark itself', () => {
    const { system, user } = model.asked[model.asked.length - 1];
    expect(user).toContain('On this page that line holds one thing it does for the person using it.');
    expect(system).toMatch(/Write it as the mark itself/);
    expect(system).toMatch(/never advice or a suggestion addressed to the student/);
  });
});

describe('the page the agent is shown', () => {
  it('holds this page and the ones before it — and what was given on later pages, but none of the student’s own from there', async () => {
    const { pageBrief } = await import('./ai');
    dbm.upsertUser({ id: 'u_kit', name: 'Kit Arden', email: 'kit@example.edu', role: 'student' });
    const settings: AssignmentSettings = {
      ...defaultSettings(),
      given: [
        { id: 'gl-who', stage: 1, kind: 'person', text: 'EARLYGIVEN the porters on the night rota' },
        { id: 'gl-rule', stage: 6, kind: 'rule', text: 'LATERGIVEN exactly one porter is on call at a time' },
      ],
    };
    dbm.upsertAssignment({
      id: 'a_later', courseId: 'c_test', courseTitle: 'Test course', title: 'On call', brief: 'A brief.', settings, maxPoints: maxPointsFor(settings),
    });
    const id = ev.plantTree('a_later', 'u_kit', 'On call').id;
    ev.appendEvents(id, 'student', [
      { type: 'card.written', card: { id: 'k_o1', stage: 1, kind: 'observation', text: 'EARLYOWN two porters turned up for one call' } },
      { type: 'card.written', card: { id: 'k_ap', stage: 3, kind: 'approach', text: 'HEREOWN one pager that is handed over' } },
      { type: 'card.written', card: { id: 'k_d1', stage: 6, kind: 'data', text: 'LATEROWN who holds the pager tonight' } },
    ]);
    const state = ev.loadState(id);

    const page3 = pageBrief(state, state.tip, 3).split('\n');
    const line = (start: string): string => page3.find((l) => l.startsWith(start)) ?? '';
    expect(line('INK ON THIS PAGE')).toContain('HEREOWN');
    expect(line('INK ON EARLIER PAGES')).toContain('EARLYOWN');
    expect(line('INK ON EARLIER PAGES')).toContain('EARLYGIVEN');
    // A rule given on the last page was printed on the sheet from the start: the agent keeps to it on every page.
    expect(line('GIVEN WITH THE ASSIGNMENT ON LATER PAGES')).toContain('LATERGIVEN');
    expect(page3.join('\n')).toMatch(/never ask what one of them already answers, and never write anything one of them rules out/);
    // What the student wrote further on is not shown: the agent answers the page it was asked on.
    expect(page3.join('\n')).not.toContain('LATEROWN');

    // On the last page there is no later page, and nothing is said about one.
    const page6 = pageBrief(state, state.tip, 6);
    expect(page6).not.toContain('ON LATER PAGES');
    expect(page6).toContain('LATERGIVEN');
    expect(page6).toContain('LATEROWN');
  });
});
