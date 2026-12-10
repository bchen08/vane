/**
 * The dry run when Claude answers it (CLAUDE.md §9): what the model is told on a second run, and what lands
 * on the sheet when it has nothing more to ask. Claude is a stand-in here; the built-in agent's own questions
 * are pinned in shared/dryrun.test.ts.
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
import type { GroveEvent, HandoffResponse } from '../shared/types';

// The database path is read when server/db.ts is first imported, so set it before any import of it.
const dir = mkdtempSync(path.join(tmpdir(), 'grove-dryrun-test-'));
process.env.GROVE_DB = path.join(dir, 'grove.db');

/** What the stand-in model answers next (null = it failed), and what it was asked. */
const model = vi.hoisted(() => ({
  next: null as { questions: { text: string; cardId: string | null }[] } | null,
  asked: [] as { system: string; user: string }[],
}));

vi.mock('./claude', () => ({
  claudeAvailable: () => true,
  claudeStatus: () => ({ engine: 'claude' }),
  claudeText: async () => null,
  claudeJson: async (o: { system: string; user: string }) => {
    model.asked.push({ system: o.system, user: o.user });
    return model.next;
  },
}));

type Events = typeof import('./events');
let ev: Events;
let server: Server;
let base = '';
let treeId = '';
let cookie = '';

const dryRun = async (): Promise<string[]> => {
  const res = await fetch(`${base}/api/trees/${treeId}/handoff`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ target: 'dryrun' }),
  });
  expect(res.status).toBe(200);
  const out = (await res.json()) as HandoffResponse;
  return out.events.flatMap((e: GroveEvent) => (e.body.type === 'agent.asked' ? [e.body.card.text] : []));
};
const lastUser = (): string => model.asked[model.asked.length - 1].user;

beforeAll(async () => {
  const dbm = await import('./db');
  ev = await import('./events');
  const { handoffRouter } = await import('./handoff');
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(handoffRouter);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(err instanceof ev.GroveError ? err.status : 500).json({ error: (err as Error)?.message ?? 'Something went wrong.' });
  });
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  dbm.upsertUser({ id: 'u_sam', name: 'Sam Oyelaran', email: 'sam@example.edu', role: 'student' });
  const settings = defaultSettings();
  dbm.upsertAssignment({
    id: 'a_dry', courseId: 'c_test', courseTitle: 'Test course', title: 'Handover', brief: '', settings, maxPoints: maxPointsFor(settings),
  });
  treeId = ev.plantTree('a_dry', 'u_sam', 'Handover notes').id;
  const sid = randomBytes(24).toString('hex');
  dbm.db.prepare('INSERT INTO sessions (id, json, createdAt) VALUES (?, ?, ?)')
    .run(sid, JSON.stringify({ userId: 'u_sam', role: 'student', assignmentId: 'a_dry', via: 'dev' }), new Date().toISOString());
  cookie = `grove_sid=${sid}`;
  ev.appendEvents(treeId, 'student', [
    { type: 'card.written', card: { id: 'd_pr', stage: 2, kind: 'problem', text: 'Nurses coming on shift miss what changed overnight' } },
    { type: 'card.written', card: { id: 'd_f1', stage: 4, kind: 'feature', text: 'One line per bed, written before handover' } },
  ]);
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(dir, { recursive: true, force: true });
});

describe('the dry run, answered by the model', () => {
  const FIRST = 'For “One line per bed”, who writes the line: the nurse going off shift, or anyone?';
  const SECOND = 'Is this a web app, a phone app, or both?';

  it('puts its questions on the sheet, pinned to the line each is about', async () => {
    model.next = { questions: [{ text: FIRST, cardId: 'd_f1' }, { text: SECOND, cardId: null }] };
    expect(await dryRun()).toEqual([FIRST, SECOND]);
    expect(lastUser()).not.toContain('still waiting for an answer');   // nothing had been asked yet
    const cards = Object.values(ev.loadState(treeId).cards).filter((c) => c.qSource === 'agent');
    expect(cards.find((c) => c.text === FIRST)?.parentId).toBe('d_f1');
    expect(cards.every((c) => c.state === 'ink' && c.aiRole === 'agent' && !c.tick)).toBe(true);
  });

  it('is told, on the next run, what it asked that is still waiting — and what was answered is not among it', async () => {
    const second = Object.values(ev.loadState(treeId).cards).find((c) => c.text === SECOND)!;
    ev.appendEvents(treeId, 'student', [
      { type: 'card.written', card: { id: 'd_ans', stage: second.stage, kind: 'answer', parentId: second.id, text: 'A web app, on the ward tablet' } },
    ]);
    model.next = { questions: [{ text: 'For “before handover”, how long before?', cardId: 'd_f1' }] };
    expect(await dryRun()).toEqual(['For “before handover”, how long before?']);
    const user = lastUser();
    expect(user).toContain('Questions already asked of the author and still waiting for an answer');
    expect(user).toMatch(/Do not ask any of these again, in the same words or in others/);
    const waiting = user.slice(user.indexOf('still waiting for an answer'));
    expect(waiting).toContain(JSON.stringify(FIRST).slice(1, -1));
    expect(waiting).not.toContain(SECOND);
  });

  it('with nothing more to ask beside what is waiting, asks nothing — the built-in agent does not step in', async () => {
    model.next = { questions: [] };
    expect(await dryRun()).toEqual([]);
  });

  it('when the model fails, the built-in agent asks instead', async () => {
    model.next = null;
    const asked = await dryRun();
    expect(asked.length).toBeGreaterThan(0);
    for (const q of asked) expect(q).not.toBe(FIRST);
  });
});
