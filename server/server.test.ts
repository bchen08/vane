import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { checkGiven, checkHelp, defaultSettings, givenCheckIds, maxPointsFor, runChecks, stageReached } from '../shared/checks';
import { callOrder, defenceMarks, defencePlan, defencePrompts, flagsFor, hasLook, sumHelp, summarize } from '../shared/ledger';
import { forks, inkInView, livingLeaves } from '../shared/view';
import type {
  Assignment, AssignmentSettings, CheckResult, GivenMark, Grade, GroveEvent, GroveEventBody, HelpResponse, OrchardResponse, Role,
  StartChunk,
} from '../shared/types';

// The database path is read when server/db.ts is first imported, so set it before any import of it.
const dir = mkdtempSync(path.join(tmpdir(), 'grove-test-'));
process.env.GROVE_DB = path.join(dir, 'grove.db');
// The agent in these tests is always the offline engine, whatever key the machine happens to hold.
process.env.GROVE_AI = 'offline';

type Db = typeof import('./db');
type Events = typeof import('./events');
type Instructor = typeof import('./routes/instructor');
let dbm: Db;
let ev: Events;
let inst: Instructor;

beforeAll(async () => {
  dbm = await import('./db');
  ev = await import('./events');
  inst = await import('./routes/instructor');
  dbm.upsertUser({ id: 'u_ada', name: 'Ada Okafor', email: 'ada@example.edu', role: 'student' });
  dbm.upsertUser({ id: 'u_ben', name: 'Ben Ruiz', email: 'ben@example.edu', role: 'student' });
});

afterAll(() => {
  try { dbm.db.close(); } catch { /* already closed */ }
  rmSync(dir, { recursive: true, force: true });
});

const observation = (id: string, text: string) =>
  ({ type: 'card.written', card: { id, stage: 1, kind: 'observation', text } }) as const;

describe('the record', () => {
  it('plants a tree, appends steps, and the chain verifies', () => {
    const row = ev.plantTree('a_test', 'u_ada', 'Shared fridge');
    expect(row.id).toMatch(/^t_/);
    expect(row.title).toBe('Shared fridge');

    const planted = ev.loadEvents(row.id);
    expect(planted).toHaveLength(1);
    expect(planted[0]).toMatchObject({ seq: 1, actor: 'system', prev: '' });
    expect(planted[0].body.type).toBe('tree.planted');

    const added = ev.appendEvents(row.id, 'student', [
      observation('c_one', 'Food goes off in the shared fridge'),
      observation('c_two', 'Nobody knows whose milk it is'),
      { type: 'tree.titled', title: 'Whose milk' },
    ]);
    expect(added.map((e) => e.seq)).toEqual([2, 3, 4]);
    expect(added[0].prev).toBe(planted[0].hash);
    expect(added[1].prev).toBe(added[0].hash);
    expect(added.every((e) => e.actor === 'student' && /^[0-9a-f]{64}$/.test(e.hash))).toBe(true);

    const state = ev.loadState(row.id);
    expect(state.seq).toBe(4);
    expect(state.cards['c_one']).toMatchObject({ state: 'ink', origin: 'student', tick: false });
    expect(dbm.getTreeRow(row.id)?.title).toBe('Whose milk');

    const v = ev.verifyChain(row.id);
    expect(v).toMatchObject({ ok: true, count: 4, headHash: added[2].hash });
    expect(v.brokenAtSeq).toBeUndefined();

    const meta = ev.treeMeta(row.id);
    expect(meta).toMatchObject({ studentName: 'Ada Okafor', eventCount: 4, headHash: added[2].hash, title: 'Whose milk' });
  });

  it('is one tree per student per assignment', () => {
    const first = ev.plantTree('a_test', 'u_ben');
    const again = ev.plantTree('a_test', 'u_ben');
    expect(again.id).toBe(first.id);
    expect(first.title).toBe('Untitled idea');
    expect(ev.loadEvents(first.id)).toHaveLength(1);
  });

  it('keeps supplied times in order and never lets them run backwards', () => {
    const row = dbm.getTreeFor('a_test', 'u_ben')!;
    const out = ev.appendEvents(row.id, 'student', [observation('c_t1', 'First'), observation('c_t2', 'Second')], {
      at: ['2031-01-01T10:00:00Z', '2030-01-01T10:00:00Z'],
    });
    expect(out[0].at).toBe('2031-01-01T10:00:00.000Z');
    expect(out[1].at >= out[0].at).toBe(true);
    expect(ev.verifyChain(row.id).ok).toBe(true);
  });

  it('saves nothing when one step in a batch is refused', () => {
    const row = dbm.getTreeFor('a_test', 'u_ada')!;
    const before = ev.loadEvents(row.id).length;
    expect(() =>
      ev.appendEvents(row.id, 'student', [observation('c_three', 'Labels fall off'), { type: 'card.inked', cardId: 'c_does_not_exist' }]),
    ).toThrow(ev.GroveError);
    expect(ev.loadEvents(row.id)).toHaveLength(before);
    expect(ev.loadState(row.id).cards['c_three']).toBeUndefined();
    expect(ev.verifyChain(row.id).ok).toBe(true);
  });

  it('notices when a row is edited after the fact', () => {
    const row = dbm.getTreeFor('a_test', 'u_ada')!;
    const stored = dbm.db.prepare('SELECT body FROM events WHERE treeId = ? AND seq = 2').get(row.id) as { body: string };
    const forged = stored.body.replace('Food goes off in the shared fridge', 'Something I never wrote');
    expect(forged).not.toBe(stored.body);
    dbm.db.prepare('UPDATE events SET body = ? WHERE treeId = ? AND seq = 2').run(forged, row.id);

    const v = ev.verifyChain(row.id);
    expect(v.ok).toBe(false);
    expect(v.brokenAtSeq).toBe(2);
    expect(v.count).toBe(4);

    dbm.db.prepare('UPDATE events SET body = ? WHERE treeId = ? AND seq = 2').run(stored.body, row.id);
    expect(ev.verifyChain(row.id).ok).toBe(true);
  });

  it('notices a removed row', () => {
    const row = dbm.getTreeFor('a_test', 'u_ada')!;
    const stored = dbm.db.prepare('SELECT * FROM events WHERE treeId = ? AND seq = 3').get(row.id) as Record<string, string | number>;
    dbm.db.prepare('DELETE FROM events WHERE treeId = ? AND seq = 3').run(row.id);
    const v = ev.verifyChain(row.id);
    expect(v.ok).toBe(false);
    expect(v.brokenAtSeq).toBe(4);
    dbm.db
      .prepare('INSERT INTO events (treeId, seq, at, actor, body, prev, hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(stored.treeId, stored.seq, stored.at, stored.actor, stored.body, stored.prev, stored.hash);
    expect(ev.verifyChain(row.id).ok).toBe(true);
  });

  it('refuses step types a student may not post', () => {
    const pencilled = { type: 'card.pencilled', role: 'skeptic', card: { id: 'c_fake', stage: 1, kind: 'question', text: 'From the AI?' } };
    for (const body of [pencilled, { type: 'tree.submitted' }, { type: 'tree.reopened' }, { type: 'agent.asked' }, { type: 'tree.planted' }]) {
      let caught: unknown;
      try { ev.assertStudentBodies([observation('c_ok', 'Fine'), body]); } catch (err) { caught = err; }
      expect(caught).toBeInstanceOf(ev.GroveError);
      expect((caught as InstanceType<Events['GroveError']>).status).toBe(403);
    }
    expect(() => ev.assertStudentBodies([])).toThrow(ev.GroveError);
    expect(() => ev.assertStudentBodies('nope')).toThrow(ev.GroveError);
    expect(ev.assertStudentBodies([observation('c_ok', 'Fine')])).toHaveLength(1);
  });

  it('answers 404 for a tree that does not exist', () => {
    expect(() => ev.appendEvents('t_missing', 'student', [observation('c_x', 'x')])).toThrow(/does not exist/);
    expect(() => ev.verifyChain('t_missing')).toThrow(ev.GroveError);
  });
});

// ───────────────────────── given marks and project types (CLAUDE.md §4.5, §4.6) ─────────────────────────

const GIVEN: GivenMark[] = [
  { id: 'g-who', stage: 1, kind: 'person', text: 'The six lab TAs' },
  { id: 'g-problem', stage: 2, kind: 'problem', text: 'Swaps never reach the rota' },
  { id: 'g-approach', stage: 3, kind: 'approach', text: 'A command-line tool on the course server' },
  { id: 'g-swap', stage: 4, kind: 'feature', text: 'Swap a shift' },
  { id: 'g-cover', stage: 4, kind: 'feature', text: 'Show who is covering a lab' },
];
const briefSettings = (given: GivenMark[] = GIVEN): AssignmentSettings => ({ ...defaultSettings(), project: 'cli', given });
const assignment = (id: string, settings: AssignmentSettings): Assignment => ({
  id, courseId: 'c_test', courseTitle: 'Test course', title: `Assignment ${id}`, brief: 'A brief.', settings, maxPoints: maxPointsFor(settings),
});
const thrown = (fn: () => unknown): { status?: number; message?: string } => {
  try { fn(); } catch (err) { return err as { status?: number; message?: string }; }
  return {};
};

describe('a sheet started on a fixed brief', () => {
  it('is planted with the assignment\'s project, then one card.given per given mark, from the instructor, in order', () => {
    dbm.upsertAssignment(assignment('a_rota', briefSettings()));
    const row = ev.plantTree('a_rota', 'u_ada', 'Rota', { at: '2031-03-01T09:00:00Z' });
    const events = ev.loadEvents(row.id);

    expect(events.map((e) => e.body.type)).toEqual(['tree.planted', ...GIVEN.map(() => 'card.given')]);
    expect(events[0]).toMatchObject({ actor: 'system', body: { type: 'tree.planted', project: 'cli', title: 'Rota' } });
    const given = events.slice(1);
    expect(given.every((e) => e.actor === 'instructor')).toBe(true);
    expect(given.map((e) => (e.body.type === 'card.given' ? e.body.card : null))).toEqual(
      GIVEN.map((g) => ({ id: g.id, stage: g.stage, kind: g.kind, text: g.text })),
    );
    expect(new Set(events.map((e) => e.at))).toEqual(new Set(['2031-03-01T09:00:00.000Z']));
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i + 1));

    const state = ev.loadState(row.id);
    expect(state.project).toBe('cli');
    for (const g of GIVEN) {
      expect(state.cards[g.id]).toMatchObject({ origin: 'instructor', state: 'ink', tick: false, kind: g.kind, stage: g.stage, text: g.text });
      expect(state.cards[g.id].parentId).toBeUndefined();
    }
    expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, count: GIVEN.length + 1 });
  });

  it('is still one tree per student, and planting again adds nothing', () => {
    const first = dbm.getTreeFor('a_rota', 'u_ada')!;
    const again = ev.plantTree('a_rota', 'u_ada');
    expect(again.id).toBe(first.id);
    expect(ev.loadEvents(first.id)).toHaveLength(GIVEN.length + 1);
  });

  it('keeps the brief it was planted with when the assignment changes; sheets started later get the new one', () => {
    const fewer = GIVEN.slice(0, 2);
    dbm.upsertAssignment(assignment('a_rota', briefSettings(fewer)));
    const old = dbm.getTreeFor('a_rota', 'u_ada')!;
    expect(ev.loadEvents(old.id).filter((e) => e.body.type === 'card.given')).toHaveLength(GIVEN.length);

    const later = ev.plantTree('a_rota', 'u_ben');
    const given = ev.loadEvents(later.id).filter((e) => e.body.type === 'card.given');
    expect(given.map((e) => (e.body.type === 'card.given' ? e.body.card.id : ''))).toEqual(fewer.map((g) => g.id));
    dbm.upsertAssignment(assignment('a_rota', briefSettings()));
  });

  it('locks what was given, and lets the student write under it', () => {
    const row = dbm.getTreeFor('a_rota', 'u_ada')!;
    const before = ev.loadEvents(row.id).length;
    for (const body of [
      { type: 'card.erased', cardId: 'g-problem' },
      { type: 'card.edited', cardId: 'g-problem', text: 'A problem I like better' },
      { type: 'card.moved', cardId: 'g-swap', order: 99 },
    ] as const) {
      const err = thrown(() => ev.appendEvents(row.id, 'student', [body]));
      expect(err.status).toBe(400);
      expect(err.message).toMatch(/came with the assignment/i);
    }
    // Nobody but the planting can give a mark: not a student over HTTP, and not the student actor in the reducer.
    const forged = { type: 'card.given', card: { id: 'c_forged', stage: 2, kind: 'signal', text: 'Mine, but printed' } } as const;
    expect(thrown(() => ev.assertStudentBodies([forged])).status).toBe(403);
    expect(thrown(() => ev.appendEvents(row.id, 'student', [forged])).status).toBe(400);
    expect(thrown(() => ev.appendEvents(row.id, 'ai', [forged])).status).toBe(400);
    expect(ev.loadEvents(row.id)).toHaveLength(before);

    const added = ev.appendEvents(row.id, 'student', [
      { type: 'card.written', card: { id: 'c_cost', stage: 3, kind: 'tradeoff', parentId: 'g-approach', text: 'Only reaches people at home in a terminal' } },
      { type: 'card.written', card: { id: 'c_done', stage: 4, kind: 'done', parentId: 'g-swap', text: 'The rota shows the new name straight away' } },
      { type: 'card.written', card: { id: 'c_use', stage: 5, kind: 'use', text: 'rota who LAB', shows: ['g-cover'], isStart: true } },
      { type: 'card.written', card: { id: 'c_ex', stage: 5, kind: 'example', parentId: 'c_use', text: 'rota who thu-2pm prints one line' } },
    ]);
    expect(added).toHaveLength(4);
    // …but not a screen: this sheet is a command-line tool.
    const screen: GroveEventBody = { type: 'card.written', card: { id: 'c_scr', stage: 5, kind: 'screen', text: 'Rota', wire: { device: 'phone', els: [] } } };
    expect(thrown(() => ev.appendEvents(row.id, 'student', [screen])).status).toBe(400);
    expect(ev.verifyChain(row.id).ok).toBe(true);
  });

  it('plants a plain app tree when the assignment is missing or was stored before these features', () => {
    const missing = ev.plantTree('a_nowhere', 'u_ada');
    expect(ev.loadEvents(missing.id).map((e) => e.body.type)).toEqual(['tree.planted']);
    expect(ev.loadState(missing.id).project).toBe('app');

    // An assignment row written before project types and given marks existed.
    const { project: _p, given: _g, ...old } = defaultSettings();
    dbm.db.prepare('INSERT INTO assignments (id, courseId, courseTitle, title, brief, settings, maxPoints, dueAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run('a_old', 'c_test', 'Test course', 'An older assignment', '', JSON.stringify(old), 100, null);
    const read = dbm.getAssignment('a_old')!;
    expect(read.settings.project).toBe('app');
    expect(read.settings.given).toEqual([]);
    expect(read.settings.points).toEqual(defaultSettings().points);
    expect(dbm.listAssignments().find((a) => a.id === 'a_old')?.settings.project).toBe('app');

    const row = ev.plantTree('a_old', 'u_ada');
    const events = ev.loadEvents(row.id);
    expect(events).toHaveLength(1);
    expect(events[0].body).toMatchObject({ type: 'tree.planted', project: 'app' });
  });
});

describe('assignment settings: project and given marks', () => {
  const current = () => briefSettings();

  it('keeps what is left out and takes what is sent', () => {
    const kept = inst.readSettings({}, current());
    expect(kept.project).toBe('cli');
    expect(kept.given).toEqual(GIVEN);
    expect(kept.points).toEqual(current().points);

    const next = inst.readSettings({ project: 'library', given: [{ id: 'g-data', stage: 6, kind: 'data', text: '  The rota file  ' }] }, current());
    expect(next.project).toBe('library');
    expect(next.given).toEqual([{ id: 'g-data', stage: 6, kind: 'data', text: 'The rota file' }]);   // trimmed, id kept
    expect(inst.readSettings({ given: [] }, current()).given).toEqual([]);
  });

  it('refuses a kind of project Grove does not know', () => {
    for (const project of ['spaceship', '', 7, null]) {
      const err = thrown(() => inst.readSettings({ project }, current()));
      expect(err.status).toBe(400);
      expect(err.message).toBe('Grove does not know that kind of project.');
    }
  });

  it('refuses malformed given marks with the sentence from checkGiven', () => {
    const bad: unknown[] = [
      'everything',
      null,
      [{ id: 'g-screen', stage: 5, kind: 'screen', text: 'A screen' }],
      [{ id: 'g-lost', stage: 1, kind: 'feature', text: 'On the wrong page' }],
      [{ id: 'g-empty', stage: 4, kind: 'feature', text: '   ' }],
      [{ id: 'g-a', stage: 4, kind: 'feature', text: 'One' }, { id: 'g-a', stage: 4, kind: 'feature', text: 'Two' }],
      [{ id: 'g-p1', stage: 2, kind: 'problem', text: 'One' }, { id: 'g-p2', stage: 2, kind: 'problem', text: 'Two' }],
      [{ id: 'has spaces', stage: 4, kind: 'feature', text: 'One' }],
    ];
    for (const given of bad) {
      const sentence = checkGiven(given);
      expect(sentence).toBeTruthy();
      const err = thrown(() => inst.readSettings({ given }, current()));
      expect(err.status).toBe(400);
      expect(err.message).toBe(sentence);
    }
  });

  it('counts the assignment out of what the given marks leave', () => {
    expect(maxPointsFor(defaultSettings())).toBe(100);
    const set = givenCheckIds(GIVEN);
    expect(set.sort()).toEqual(['s1.someone', 's2.problem', 's3.one-standing', 's3.two-approaches']);
    expect(maxPointsFor(briefSettings())).toBe(75);          // 100 less 5 + 5 + 5 + 10
    // Two given features of three settle nothing; a third one sets "at least three features" aside.
    const three = inst.readSettings({ given: [...GIVEN, { id: 'g-mine', stage: 4, kind: 'feature', text: 'List my shifts' }] }, current());
    expect(maxPointsFor(three)).toBe(70);
  });
});

describe('a grade is out of what the sheet is out of', () => {
  const check = (id: string, pass: boolean, points: number, given = false): CheckResult =>
    ({ id, stage: 1, label: id, pass, detail: '', points, ...(given ? { given: true } : {}) });

  it('adds up the checks that are not set aside', () => {
    const checks = [check('a', true, 10), check('b', false, 5), check('c', true, 0, true), check('d', true, 20)];
    expect(inst.gradeTotals(checks)).toEqual({ score: 30, max: 35 });
    expect(inst.gradeTotals(checks, { b: { pass: true }, d: { pass: false } })).toEqual({ score: 15, max: 35 });
    // An override on a check the brief settled changes nothing — whichever way it points.
    expect(inst.gradeTotals(checks, { c: { pass: false } })).toEqual({ score: 30, max: 35 });
    expect(inst.gradeTotals([check('c', true, 5, true)], { c: { pass: true } })).toEqual({ score: 0, max: 0 });
  });

  it('comes from the tree, not from the assignment', () => {
    const settings = briefSettings();
    const row = dbm.getTreeFor('a_rota', 'u_ada')!;
    const state = ev.loadState(row.id);
    const checks = runChecks(state, state.tip, settings);

    const aside = checks.filter((c) => c.given);
    expect(aside.map((c) => c.id).sort()).toEqual(givenCheckIds(GIVEN).sort());
    expect(aside.every((c) => c.pass && c.points === 0)).toBe(true);

    const totals = inst.gradeTotals(checks);
    expect(totals.max).toBe(maxPointsFor(settings));
    expect(totals.max).toBeLessThan(100);
    expect(totals.max).toBe(checks.reduce((sum, c) => sum + c.points, 0));
    expect(totals.score).toBeLessThanOrEqual(totals.max);
    expect(inst.gradeTotals(checks, { 's2.problem': { pass: false }, 's3.two-approaches': { pass: false } })).toEqual(totals);
    // "Each approach has a cost named" is the student's on this sheet: overriding it does move the score.
    const costs = checks.find((c) => c.id === 's3.costs')!;
    expect(costs).toMatchObject({ pass: true, points: 5 });
    expect(inst.gradeTotals(checks, { 's3.costs': { pass: false } }).score).toBe(totals.score - 5);

    // The assignment gives more later (a third feature, what it keeps): this sheet's maximum does not move.
    const more = briefSettings([
      ...GIVEN,
      { id: 'g-mine', stage: 4, kind: 'feature', text: 'List my shifts' },
      { id: 'g-data', stage: 6, kind: 'data', text: 'The rota file' },
    ]);
    expect(maxPointsFor(more)).toBe(65);
    expect(inst.gradeTotals(runChecks(state, state.tip, more)).max).toBe(totals.max);

    // A sheet with no brief is out of everything.
    const plain = dbm.getTreeFor('a_test', 'u_ben')!;
    const plainState = ev.loadState(plain.id);
    expect(inst.gradeTotals(runChecks(plainState, plainState.tip, defaultSettings())).max).toBe(100);
  });
});

describe('the demo course', () => {
  it('seeds a fixed brief on a command-line project, grown through plantTree, and can be seeded again', async () => {
    const { seed, IDS } = await import('./seed');
    const { ROTA_GIVEN } = await import('./seed-data/rota');
    expect(checkGiven(ROTA_GIVEN)).toBeNull();

    seed();
    const a1 = dbm.getAssignment(IDS.assignment)!;
    expect(a1.settings).toMatchObject({ project: 'app', given: [] });
    expect(a1.maxPoints).toBe(100);
    expect(dbm.listTreeRows(IDS.assignment)).toHaveLength(5);

    const a2 = dbm.getAssignment(IDS.assignment2)!;
    expect(a2.courseId).toBe(a1.courseId);
    expect(a2.settings.project).toBe('cli');
    expect(a2.settings.given).toEqual(ROTA_GIVEN);
    expect(a2.maxPoints).toBe(maxPointsFor(a2.settings));
    expect(a2.maxPoints).toBeLessThan(100);

    // Two sheets on the fixed brief: Ana's, mid-way (read here), and Ben's, handed in (read in the next test).
    const rows = dbm.listTreeRows(IDS.assignment2);
    expect(rows.map((r) => r.studentId)).toEqual(['u-ana', 'u-ben']);
    expect(rows[0].submittedAt).toBeNull();
    const events = ev.loadEvents(rows[0].id);
    expect(events[0].body).toMatchObject({ type: 'tree.planted', project: 'cli' });
    const given = events.filter((e) => e.body.type === 'card.given');
    expect(given.map((e) => e.seq)).toEqual(ROTA_GIVEN.map((_, i) => i + 2));   // right after tree.planted
    expect(given.every((e) => e.actor === 'instructor')).toBe(true);
    expect(events.every((e) => e.at <= new Date().toISOString())).toBe(true);
    expect(ev.verifyChain(rows[0].id).ok).toBe(true);

    const state = ev.loadState(rows[0].id);
    const ink = Object.values(state.cards).filter((c) => c.state === 'ink');
    expect(ink.filter((c) => c.kind === 'use').length).toBeGreaterThanOrEqual(2);
    expect(ink.filter((c) => c.kind === 'use' && c.isStart)).toHaveLength(1);
    expect(ink.some((c) => c.kind === 'example')).toBe(true);
    expect(ink.some((c) => c.kind === 'guard')).toBe(true);
    expect(ink.some((c) => c.kind === 'tradeoff' && c.parentId === 'g-approach' && c.origin === 'student')).toBe(true);
    expect(ink.some((c) => c.kind === 'done' && c.parentId === 'g-swap')).toBe(true);
    expect(ink.some((c) => c.kind === 'feature' && c.origin === 'student')).toBe(true);
    expect(ink.some((c) => c.kind === 'cut')).toBe(true);
    expect(ink.some((c) => c.tick && !c.reworded)).toBe(true);
    expect(ink.some((c) => c.tick && c.reworded)).toBe(true);
    expect(ink.filter((c) => c.origin === 'instructor').every((c) => !c.tick)).toBe(true);

    // Seeded hand-ins are anchored per assignment — on the fixed brief too, where Ben has handed in, and on
    // the coding problem, where Chidi and Dara have.
    const seeded = [IDS.assignment, IDS.assignment2, IDS.assignment3];
    const handedIn = seeded.flatMap((id) => dbm.listTreeRows(id)).filter((row) => row.submittedAt);
    expect(handedIn.map((row) => `${row.assignmentId}:${row.studentId}`)).toContain(`${IDS.assignment2}:u-ben`);
    expect(handedIn.filter((row) => row.assignmentId === IDS.assignment3).map((row) => row.studentId)).toEqual(['u-chidi', 'u-dara']);
    for (const row of handedIn) expect(ev.verifyChain(row.id).anchoredMatches).toBe(true);

    // Again: nothing is clobbered, nothing is added.
    const counts = () => seeded.flatMap((id) => dbm.listTreeRows(id).map((r) => `${r.id}:${ev.loadEvents(r.id).length}:${ev.verifyChain(r.id).headHash}`));
    const before = counts();
    dbm.upsertAssignment({ ...a2, title: 'Renamed by the instructor' });
    seed();
    expect(counts()).toEqual(before);
    expect(dbm.getAssignment(IDS.assignment2)?.title).toBe('Renamed by the instructor');
  });

  it('seeds a handed-in sheet on the fixed brief that shows the ladder of help and the defence', async () => {
    const { seed, IDS } = await import('./seed');
    seed();   // re-runnable: adds nothing when the course is already there
    const a2 = dbm.getAssignment(IDS.assignment2)!;
    expect(a2.settings.defencePoints).toBe(20);
    expect(a2.maxPoints).toBe(maxPointsFor({ ...a2.settings, defencePoints: 0 }) + 20);

    const row = dbm.getTreeFor(IDS.assignment2, 'u-ben')!;
    const events = ev.loadEvents(row.id);
    const state = ev.loadState(row.id);
    expect(events.every((e) => e.at <= new Date().toISOString())).toBe(true);
    expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, anchoredMatches: true });
    expect(row.submittedAt).not.toBeNull();
    expect(state.submitted?.note).toMatch(/asked my flatmate how cron works/);   // outside help, said in a sentence

    // The ladder, as the record has it: line, rung, and whether he already had a mark of his own there.
    expect(state.help.map((h) => `${h.kind} ${h.rung} ${h.hadOwn ? 'had own' : 'none yet'}`)).toEqual([
      'cut 1 none yet',
      'feature 1 had own', 'feature 3 had own',
      'use 1 none yet', 'use 2 none yet',
      'data 1 none yet', 'data 3 none yet',
    ]);
    // Rungs 1 and 2 are the student asking the worksheet; a start is the agent's, written with its card.
    const asks = events.filter((e) => e.body.type === 'help.asked');
    expect(asks.every((e) => e.body.type === 'help.asked' && e.actor === (e.body.rung === 3 ? 'ai' : 'student'))).toBe(true);

    // Two starting ideas, both inked with a reason and ticked for good: one after his own and built on in
    // his own hand, one before his own, taken with two words and left at that.
    const starts = Object.values(state.cards).filter((c) => c.aiRole === 'starter').sort((x, y) => x.createdSeq - y.createdSeq);
    expect(starts.map((c) => ({ kind: c.kind, state: c.state, tick: c.tick, hadOwn: c.hadOwn, reworded: c.reworded }))).toEqual([
      { kind: 'feature', state: 'ink', tick: true, hadOwn: true, reworded: false },
      { kind: 'data', state: 'ink', tick: true, hadOwn: false, reworded: false },
    ]);
    expect(starts.every((c) => !!c.fromId && state.cards[c.fromId].origin === 'student' && !c.parentId)).toBe(true);
    expect(starts[0].inkReason!.split(/\s+/).length).toBeGreaterThanOrEqual(4);
    expect(starts[1].inkReason).toBe('seems right');
    const ink = Object.values(state.cards).filter((c) => c.state === 'ink');
    expect(ink.some((c) => c.kind === 'done' && c.parentId === starts[0].id && c.origin === 'student')).toBe(true);
    expect(ink.some((c) => c.parentId === starts[1].id)).toBe(false);
    expect(ink.some((c) => c.kind === 'tradeoff' && c.parentId === 'g-approach' && c.origin === 'student')).toBe(true);

    // What the agent did, in the summary. Only the voice-neutral words are pinned here. Three of his marks he
    // said aloud instead of typing: they are his own, among the made, and the sentence has nothing to say about them.
    const summary = summarize(state, events);
    expect(summary).toMatchObject({
      takenFromAi: 3, spoken: 3,
      taken: { sketched: 1, started: 2, other: 0 },
      help: { questions: 4, examples: 1, starts: 2, startsInked: 2, startsBeforeOwn: 1, startsFollowed: 1 },
      defence: { asked: 2, explained: 0, withHelp: 1, couldNot: 1 },
      given: 7,
    });
    expect(summary.made + summary.takenFromAi).toBe(summary.total);
    for (const words of ['from the agent as written', 'sketched', 'starting idea']) expect(summary.sentence).toContain(words);
    expect(summary.sentence).not.toMatch(/written down/);
    const said = Object.values(state.cards).filter((c) => c.spoken);
    expect(said).toHaveLength(3);
    expect(said.every((c) => c.origin === 'student' && c.state === 'ink' && !c.tick && c.aiRole === undefined)).toBe(true);
    expect(events.some((e) => e.body.type === 'talk.said' || (e.body.type === 'ai.asked' && e.body.role === 'scribe'))).toBe(false);

    // The flags are the two short sentences, and nothing else.
    const flags = flagsFor(state, events, a2.settings);
    expect(flags.map((f) => f.kind).sort()).toEqual(['thin-answer', 'thin-take']);
    expect(flags.find((f) => f.kind === 'thin-take')).toMatchObject({ severity: 'look', cardIds: [starts[1].id] });

    // Most checks pass, not all: his own feature has no "done when", and one command has no example.
    const failed = runChecks(state, state.tip, a2.settings).filter((c) => !c.given && !c.pass).map((c) => c.id);
    expect(failed.sort()).toEqual(['s4.done-when', 's5.screens-real']);

    // The defence: two marks, by the instructor, after hand-in, on prompts the ledger itself wrote for this sheet.
    const recorded = events.filter((e) => e.body.type === 'defence.recorded');
    expect(recorded).toHaveLength(2);
    expect(recorded.every((e) => e.actor === 'instructor' && e.seq > state.submitted!.seq)).toBe(true);
    const marks = defenceMarks(state);
    expect(marks.map((m) => m.outcome)).toEqual(['with-help', 'could-not']);
    expect(marks[0].note).toBeTruthy();
    expect(marks[1].note).toBeUndefined();
    const prompts = defencePrompts(state, events);
    expect(prompts.slice(0, 2)).toEqual(marks.map((m) => m.prompt));
    expect(defencePlan(state, events, a2.settings).ask).toHaveLength(3);   // an inked start on the living line: three are asked
  });

  it('seeds a coding problem: the problem and its limits given, three sheets, two of them handed in', async () => {
    const { seed, IDS } = await import('./seed');
    const { PAIR, PAIR_GIVEN } = await import('./seed-data/pairsum');
    expect(checkGiven(PAIR_GIVEN)).toBeNull();
    seed();   // re-runnable: adds nothing when the course is already there

    const a3 = dbm.getAssignment(IDS.assignment3)!;
    expect(a3.courseId).toBe(dbm.getAssignment(IDS.assignment)!.courseId);
    expect(a3.settings.project).toBe('problem');
    expect(a3.settings.given).toEqual(PAIR_GIVEN);
    expect(a3.settings.given.map((g) => g.kind)).toEqual(['person', 'problem', 'rule', 'rule', 'rule']);
    expect(a3.settings.defencePoints).toBe(10);
    // The given person and the given problem set two five-point checks aside; the defence line adds ten.
    expect(givenCheckIds(PAIR_GIVEN).sort()).toEqual(['s1.someone', 's2.problem']);
    expect(maxPointsFor({ ...a3.settings, defencePoints: 0 })).toBe(90);
    expect(a3.maxPoints).toBe(100);
    expect(a3.maxPoints).toBe(maxPointsFor(a3.settings));
    expect(Date.parse(a3.dueAt!)).toBeGreaterThan(Date.parse(dbm.getAssignment(IDS.assignment2)!.dueAt!));
    for (const text of [a3.title, a3.brief, ...PAIR_GIVEN.map((g) => g.text)]) expect(text).not.toMatch(/leetcode/i);

    // Three sheets: Chidi's and Dara's handed in, Eli's mid-way. Ana, Ben and Farah have not started.
    const rows = dbm.listTreeRows(IDS.assignment3);
    expect(rows.map((r) => r.studentId)).toEqual(['u-chidi', 'u-dara', 'u-eli']);
    expect(rows.map((r) => !!r.submittedAt)).toEqual([true, true, false]);
    expect(rows.map((r) => !!r.lmsAnchorHash)).toEqual([true, true, false]);
    for (const row of rows) {
      const events = ev.loadEvents(row.id);
      const state = ev.loadState(row.id);
      expect(events[0].body).toMatchObject({ type: 'tree.planted', project: 'problem' });
      const given = events.filter((e) => e.body.type === 'card.given');
      expect(given.map((e) => e.seq)).toEqual(PAIR_GIVEN.map((_, i) => i + 2));   // right after tree.planted
      expect(given.every((e) => e.actor === 'instructor')).toBe(true);
      expect(events.every((e) => e.at <= new Date().toISOString())).toBe(true);
      expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, count: events.length });
      if (row.submittedAt) expect(ev.verifyChain(row.id).anchoredMatches).toBe(true);
      expect(state.project).toBe('problem');

      // The brief is on the sheet as given, and nothing on the sheet is a screen or marked as a start.
      const cards = Object.values(state.cards);
      for (const g of PAIR_GIVEN) expect(state.cards[g.id]).toMatchObject({ origin: 'instructor', state: 'ink', tick: false, text: g.text });
      expect(cards.some((c) => c.kind === 'screen' || c.isStart)).toBe(false);
      expect(cards.filter((c) => c.kind === 'example' || c.kind === 'guard').every((c) => state.cards[c.parentId!]?.kind === 'use')).toBe(true);
      expect(cards.filter((c) => c.kind === 'problem')).toHaveLength(1);      // nobody wrote a second problem beside the given one
      expect(cards.filter((c) => c.kind === 'person').map((c) => c.id)).toEqual([PAIR.caller]);
      for (const c of cards) expect(`${c.text} ${c.inkReason ?? ''}`).not.toMatch(/leetcode/i);

      // The two set-aside checks carry no points on every sheet; what is left is out of 90, and 100 with the defence line.
      const checks = runChecks(state, state.tip, a3.settings);
      expect(checks.filter((c) => c.given).map((c) => ({ id: c.id, pass: c.pass, points: c.points }))).toEqual([
        { id: 's1.someone', pass: true, points: 0 }, { id: 's2.problem', pass: true, points: 0 },
      ]);
      expect(inst.gradeTotals(checks).max).toBe(90);
      expect(inst.gradeTotals(checks, {}, { points: 0, max: a3.settings.defencePoints }).max).toBe(a3.maxPoints);
      expect(checks.find((c) => c.id === 's5.every-feature-shown')!.label).toBe('Every step is tried by a case');
    }

    // Eli, mid-way: Notice and Frame in his own hand, one approach with its cost, the page's openers and a
    // worked example on that line — asked after his own — and no start. No branch yet, nothing past Approaches.
    const eli = ev.loadState(rows[2].id);
    const eliEvents = ev.loadEvents(rows[2].id);
    const eliCards = Object.values(eli.cards).filter((c) => c.origin !== 'instructor');
    expect(eliCards.every((c) => c.origin === 'student' && c.state === 'ink')).toBe(true);
    expect(eliCards.every((c) => c.stage <= 3)).toBe(true);
    expect(eliCards.filter((c) => c.kind === 'approach')).toHaveLength(1);
    expect(eliCards.filter((c) => c.kind === 'tradeoff')).toHaveLength(1);
    expect(eliCards.filter((c) => c.kind === 'today')).toHaveLength(1);
    expect(eli.branchOrder).toHaveLength(1);
    expect(eli.help.map((h) => `${h.kind} ${h.rung} ${h.hadOwn ? 'had own' : 'none yet'}`)).toEqual(['approach 1 had own', 'approach 2 had own']);
    expect(eliEvents.filter((e) => e.body.type === 'help.asked').every((e) => e.actor === 'student')).toBe(true);
    expect(eliEvents.some((e) => e.actor === 'ai')).toBe(false);
    expect(stageReached(eli, eli.tip)).toBe(3);
    expect(runChecks(eli, eli.tip, a3.settings).filter((c) => !c.given && c.pass).map((c) => c.id))
      .toEqual(['s1.three-noticed', 's2.today', 's2.signal', 's3.costs', 's3.one-standing']);
    expect(flagsFor(eli, eliEvents, a3.settings)).toEqual([]);
    expect(summarize(eli, eliEvents).help).toMatchObject({ questions: 1, examples: 1, starts: 0 });
  });

  it('seeds a strong sheet on the coding problem: three ways, two cut with reasons, every check passed', async () => {
    const { seed, IDS } = await import('./seed');
    seed();
    const a3 = dbm.getAssignment(IDS.assignment3)!;
    const row = dbm.getTreeFor(IDS.assignment3, 'u-dara')!;
    const events = ev.loadEvents(row.id);
    const state = ev.loadState(row.id);
    expect(row.submittedAt).not.toBeNull();
    expect(state.submitted).toBeTruthy();
    expect(state.submitted!.note).toBeUndefined();          // handed in with no note
    expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, anchoredMatches: true });
    expect(stageReached(state, state.tip)).toBe(6);

    // Every check that is hers to pass, passes; nothing is flagged; the ladder was never asked.
    const checks = runChecks(state, state.tip, a3.settings);
    expect(checks.filter((c) => !c.pass).map((c) => c.id)).toEqual([]);
    expect(inst.gradeTotals(checks)).toEqual({ score: 90, max: 90 });
    expect(flagsFor(state, events, a3.settings)).toEqual([]);
    expect(state.help).toEqual([]);
    expect(state.defence).toEqual([]);

    // Three ways on three branches at one fork, each with a cost in her own hand; two cut, each with a real reason.
    const fork = forks(state).find((f) => f.atStage === 3)!;
    expect(fork.alternatives).toHaveLength(3);
    const ink = Object.values(state.cards).filter((c) => c.state === 'ink');
    for (const b of fork.alternatives) {
      const approach = ink.filter((c) => c.kind === 'approach' && c.branchId === b.id);
      expect(approach).toHaveLength(1);
      expect(approach[0].origin).toBe('student');
      expect(ink.filter((c) => c.kind === 'tradeoff' && c.parentId === approach[0].id && c.origin === 'student').length).toBeGreaterThanOrEqual(2);
    }
    const cut = fork.alternatives.filter((b) => b.status === 'pruned');
    expect(cut).toHaveLength(2);
    for (const b of cut) expect(b.pruneReason!.trim().split(/\s+/).length).toBeGreaterThanOrEqual(12);
    expect(livingLeaves(state).map((b) => b.id)).toEqual([state.tip]);
    expect(fork.alternatives.find((b) => b.status === 'living')!.id).toBe(state.tip);

    // On the living line: four steps with a "done when" each, something not handled, and five cases written
    // as the literal input — each tries a step, says exactly what should come back, and what it would catch.
    const view = inkInView(state, state.tip);
    const of = (kind: string) => view.filter((c) => c.kind === kind);
    expect(of('observation').length).toBeGreaterThanOrEqual(3);
    expect(of('observation').every((c) => c.origin === 'student')).toBe(true);
    expect(of('today').length).toBeGreaterThanOrEqual(1);
    expect(of('signal').length).toBeGreaterThanOrEqual(1);
    const steps = of('feature');
    expect(steps).toHaveLength(4);
    for (const f of steps) expect(of('done').filter((c) => c.parentId === f.id)).toHaveLength(1);
    const cases = of('use');
    expect(cases).toHaveLength(5);
    for (const u of cases) {
      expect(u.text).toMatch(/^nums = \[.+\], target = -?\d+$/);
      expect(u.origin).toBe('student');
      expect(u.shows!.length).toBeGreaterThanOrEqual(1);
      expect(u.shows!.every((id) => steps.some((f) => f.id === id))).toBe(true);
      const should = of('example').filter((c) => c.parentId === u.id);
      expect(should).toHaveLength(1);
      expect(should[0].text).toMatch(/^\[\d+, \d+\]$/);              // the exact answer: two positions
      expect(of('guard').filter((c) => c.parentId === u.id)).toHaveLength(1);
    }
    expect(steps.every((f) => cases.some((u) => u.shows!.includes(f.id)))).toBe(true);
    expect(of('data')).toHaveLength(1);
    expect(of('rule').filter((c) => c.origin === 'student').length).toBeGreaterThanOrEqual(1);

    // All her own — one line of it said aloud rather than typed. The agent is on the record once: the
    // skeptic, one question kept and answered. The coding agent asked four things; she answered each in full.
    const summary = summarize(state, events);
    expect(summary).toMatchObject({
      takenFromAi: 0, reworded: 0, spoken: 1,
      taken: { sketched: 0, started: 0, other: 0 },
      skeptic: { asked: 1, pencilled: 2, inked: 1, answered: 1 },
      help: { questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 },
      defence: { asked: 0, explained: 0, withHelp: 0, couldNot: 0 },
      approachesDropped: 2, droppedWithReasons: 2, agentQuestions: 4, agentAnswered: 4, given: 5,
    });
    expect(summary.made).toBe(summary.total);
    expect(summary.total).toBeGreaterThan(30);
    const ticked = ink.filter((c) => c.tick);
    expect(ticked.map((c) => `${c.aiRole} ${c.kind}`).sort()).toEqual(['skeptic question']);
    expect(ink.filter((c) => c.spoken).map((c) => `${c.origin} ${c.kind}`)).toEqual(['student cut']);
    expect(state.handoffs).toHaveLength(1);
    expect(state.handoffs[0].target).toBe('dryrun');
    const asked = ink.filter((c) => c.kind === 'question' && c.qSource === 'agent');
    expect(asked).toHaveLength(4);
    for (const q of asked) {
      const answer = ink.find((c) => c.kind === 'answer' && c.parentId === q.id)!;
      expect(answer.origin).toBe('student');
      expect(answer.text.split(/\s+/).length).toBeGreaterThanOrEqual(12);
    }
    expect(defencePlan(state, events, a3.settings).ask).toHaveLength(1);    // nothing to look at: one prompt is asked
  });

  it('seeds a handed-in sheet on the coding problem whose direction began as a start, with flags and the defence', async () => {
    const { seed, IDS } = await import('./seed');
    seed();
    const a3 = dbm.getAssignment(IDS.assignment3)!;
    const row = dbm.getTreeFor(IDS.assignment3, 'u-chidi')!;
    const events = ev.loadEvents(row.id);
    const state = ev.loadState(row.id);
    expect(row.submittedAt).not.toBeNull();
    expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, anchoredMatches: true });
    expect(state.submitted?.note).toMatch(/watched a video/);   // outside help, said in a sentence

    // The ladder, as the record has it: line, rung, and whether he already had a mark of his own there.
    expect(state.help.map((h) => `${h.kind} ${h.rung} ${h.hadOwn ? 'had own' : 'none yet'}`)).toEqual([
      'today 1 none yet',
      'approach 1 none yet', 'approach 3 none yet',
      'use 1 none yet', 'use 2 none yet',
    ]);
    const asks = events.filter((e) => e.body.type === 'help.asked');
    expect(asks.every((e) => e.body.type === 'help.asked' && e.actor === (e.body.rung === 3 ? 'ai' : 'student'))).toBe(true);

    // One start: the approach, asked for before he had one, taken with two words — and still the approach
    // on his living line, with no cost named under it.
    const starts = Object.values(state.cards).filter((c) => c.aiRole === 'starter');
    expect(starts).toHaveLength(1);
    const start = starts[0];
    expect(start).toMatchObject({ kind: 'approach', stage: 3, state: 'ink', tick: true, hadOwn: false, reworded: false, inkReason: 'seems fastest' });
    expect(start.text).toMatch(/hash map/);
    expect(start.parentId).toBeUndefined();
    expect(state.cards[start.fromId!]).toMatchObject({ origin: 'student', kind: 'today' });
    const view = inkInView(state, state.tip);
    expect(view.filter((c) => c.kind === 'approach').map((c) => c.id)).toEqual([start.id]);
    const ink = Object.values(state.cards).filter((c) => c.state === 'ink');
    expect(ink.some((c) => c.parentId === start.id)).toBe(false);

    // The branch that was his own: every pair, with its cost in his hand, cut with two words.
    const fork = forks(state).find((f) => f.atStage === 3)!;
    expect(fork.alternatives).toHaveLength(2);
    const cut = fork.alternatives.filter((b) => b.status === 'pruned');
    expect(cut).toHaveLength(1);
    expect(cut[0].pruneReason).toBe('too slow');
    const his = ink.filter((c) => c.kind === 'approach' && c.branchId === cut[0].id);
    expect(his).toHaveLength(1);
    expect(his[0].origin).toBe('student');
    expect(ink.some((c) => c.kind === 'tradeoff' && c.parentId === his[0].id && c.origin === 'student')).toBe(true);
    expect(livingLeaves(state).map((b) => b.id)).toEqual([state.tip]);

    // The flags: three to look at and one to note, and nothing else.
    const flags = flagsFor(state, events, a3.settings);
    expect(flags.map((f) => `${f.kind} ${f.severity}`).sort()).toEqual([
      'started-direction note', 'thin-answer look', 'thin-prune look', 'thin-take look',
    ]);
    expect(flags.find((f) => f.kind === 'thin-take')!.cardIds).toEqual([start.id]);
    expect(flags.find((f) => f.kind === 'started-direction')!.cardIds).toEqual([start.id]);
    expect(flags.find((f) => f.kind === 'thin-prune')!.branchId).toBe(cut[0].id);

    // Not every check passes: the approach he took has no cost, and one case does not say what it would catch.
    const checks = runChecks(state, state.tip, a3.settings);
    expect(checks.filter((c) => !c.given && !c.pass).map((c) => c.id)).toEqual(['s3.costs', 's5.screens-real']);
    expect(inst.gradeTotals(checks)).toEqual({ score: 80, max: 90 });
    const cases = view.filter((c) => c.kind === 'use');
    expect(cases).toHaveLength(3);
    expect(cases.every((u) => view.some((c) => c.kind === 'example' && c.parentId === u.id))).toBe(true);
    const bare = cases.filter((u) => !view.some((c) => c.kind === 'guard' && c.parentId === u.id));
    expect(bare).toHaveLength(1);
    expect(bare[0]).toMatchObject({ origin: 'ai', aiRole: 'sketcher', tick: true });

    // What the agent did, in the summary. Only the voice-neutral words are pinned here.
    const summary = summarize(state, events);
    expect(summary).toMatchObject({
      takenFromAi: 2, spoken: 3,
      taken: { sketched: 1, started: 1, other: 0 },
      help: { questions: 3, examples: 1, starts: 1, startsInked: 1, startsBeforeOwn: 1, startsFollowed: 0 },
      defence: { asked: 2, explained: 0, withHelp: 1, couldNot: 1 },
      approachesDropped: 1, agentQuestions: 3, agentAnswered: 3, given: 5,
    });
    expect(summary.made + summary.takenFromAi).toBe(summary.total);
    for (const words of ['from the agent as written', 'sketched', 'starting idea']) expect(summary.sentence).toContain(words);
    expect(summary.sentence).not.toMatch(/written down/);   // what he said aloud is among what he made

    // The defence: two marks, by the instructor, after hand-in, each with a note, on the first two prompts
    // the ledger wrote for this sheet — the start, then the two-word cut.
    const recorded = events.filter((e) => e.body.type === 'defence.recorded');
    expect(recorded).toHaveLength(2);
    expect(recorded.every((e) => e.actor === 'instructor' && e.seq > state.submitted!.seq)).toBe(true);
    const marks = defenceMarks(state);
    expect(marks.map((m) => m.outcome)).toEqual(['with-help', 'could-not']);
    expect(marks.every((m) => !!m.note && m.note.trim().length > 0)).toBe(true);
    const prompts = defencePrompts(state, events);
    expect(prompts.slice(0, 2)).toEqual(marks.map((m) => m.prompt));
    expect(prompts[0]).toContain(start.text);
    expect(prompts[1]).toContain('too slow');
    expect(defencePlan(state, events, a3.settings).ask).toHaveLength(3);   // flags to look at and an inked start: three are asked
  });

  it('seeds Two Sum by name: five sheets that show ideas being grown, and one student left without a sheet', async () => {
    const { seed, IDS } = await import('./seed');
    const { TWOSUM_BRIEF, TWOSUM_GIVEN, TWOSUM_TITLE } = await import('./seed-data/twosum');
    const { lensesFor } = await import('../shared/stages');
    expect(checkGiven(TWOSUM_GIVEN)).toBeNull();
    seed();

    // The assignment: LeetCode 1 by name, a coding problem, the problem and LeetCode's own limits given.
    const a4 = dbm.getAssignment(IDS.assignment4)!;
    expect(a4).toMatchObject({ title: TWOSUM_TITLE, brief: TWOSUM_BRIEF, courseId: dbm.getAssignment(IDS.assignment)!.courseId });
    expect(a4.title).toMatch(/Two Sum \(LeetCode 1\)/);
    expect(a4.brief).toMatch(/LeetCode problem 1/);
    expect(a4.brief).toMatch(/2 to 10,000 numbers/);
    expect(a4.settings.project).toBe('problem');
    expect(a4.settings.given).toEqual(TWOSUM_GIVEN);
    expect(a4.settings.given.map((g) => g.kind)).toEqual(['person', 'problem', 'rule', 'rule', 'rule', 'rule']);
    expect(givenCheckIds(TWOSUM_GIVEN).sort()).toEqual(['s1.someone', 's2.problem']);
    expect(a4.settings.defencePoints).toBe(10);
    expect(a4.maxPoints).toBe(100);
    expect(a4.maxPoints).toBe(maxPointsFor(a4.settings));
    expect(Date.parse(a4.dueAt!)).toBeGreaterThan(Date.parse(dbm.getAssignment(IDS.assignment3)!.dueAt!));

    // Five sheets, four handed in. Farah has none: hers is the one a demo is done on.
    const rows = dbm.listTreeRows(IDS.assignment4);
    expect(rows.map((r) => r.studentId)).toEqual(['u-ana', 'u-ben', 'u-chidi', 'u-dara', 'u-eli']);
    expect(dbm.getTreeFor(IDS.assignment4, 'u-farah')).toBeNull();
    expect(rows.map((r) => !!r.submittedAt)).toEqual([true, true, true, false, true]);
    expect(rows.map((r) => !!r.lmsAnchorHash)).toEqual([true, true, true, false, true]);

    const sheet = (studentId: string) => {
      const row = rows.find((r) => r.studentId === studentId)!;
      const events = ev.loadEvents(row.id);
      const state = ev.loadState(row.id);
      const checks = runChecks(state, state.tip, a4.settings);
      const ink = Object.values(state.cards).filter((c) => c.state === 'ink');
      const ways = forks(state).find((f) => f.atStage === 3)!.alternatives;
      return {
        row, events, state, checks, ink, ways,
        flags: flagsFor(state, events, a4.settings).map((f) => `${f.kind} ${f.severity}`).sort(),
        summary: summarize(state, events),
        missed: checks.filter((c) => !c.given && !c.pass).map((c) => c.id),
        way: (name: string) => ways.find((b) => b.name === name)!,
        approachOn: (branchId: string) => ink.filter((c) => c.kind === 'approach' && c.branchId === branchId),
      };
    };

    // The read list (§4.10): Chidi's record raises a question; the draw takes at least three of the rest, and
    // three is all there are — so in a class this small every handed-in sheet is read closely. Dara's is not in.
    const { readListOf } = await import('./readlist');
    const toRead = readListOf(a4);
    const idOf = (studentId: string) => rows.find((r) => r.studentId === studentId)!.id;
    expect(toRead).toEqual({ [idOf('u-chidi')]: 'flag', [idOf('u-ana')]: 'draw', [idOf('u-ben')]: 'draw', [idOf('u-eli')]: 'draw' });
    expect(readListOf({ ...a4, settings: { ...a4.settings, readOneIn: 0 } })).toEqual({ [idOf('u-chidi')]: 'flag' });

    // What every sheet has in common.
    const lenses = lensesFor('problem');
    for (const row of rows) {
      const x = sheet(row.studentId);
      expect(x.events[0].body).toMatchObject({ type: 'tree.planted', project: 'problem' });
      expect(x.events.filter((e) => e.body.type === 'card.given').map((e) => e.seq)).toEqual(TWOSUM_GIVEN.map((_, i) => i + 2));
      expect(x.events.every((e) => e.at <= new Date().toISOString())).toBe(true);
      expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, count: x.events.length });
      if (row.submittedAt) expect(ev.verifyChain(row.id).anchoredMatches).toBe(true);
      for (const g of TWOSUM_GIVEN) expect(x.state.cards[g.id]).toMatchObject({ origin: 'instructor', state: 'ink', tick: false, text: g.text });
      expect(x.checks.filter((c) => c.given).map((c) => c.id)).toEqual(['s1.someone', 's2.problem']);
      expect(inst.gradeTotals(x.checks).max).toBe(90);

      // The point of these sheets: on every one of them, more than one way was grown — each on its own
      // branch, each with an approach in ink and what it costs in the student's own hand.
      expect(x.ways.length).toBeGreaterThanOrEqual(2);
      for (const b of x.ways) {
        const approach = x.approachOn(b.id);
        expect(approach, `${row.studentId} ${b.name}`).toHaveLength(1);
        expect(x.ink.some((c) => c.kind === 'tradeoff' && c.parentId === approach[0].id && c.origin === 'student')).toBe(true);
        // A way grown through a lens is opened by the lens and finished by the student.
        const lens = lenses.find((l) => l.name === b.name);
        if (lens && approach[0].origin === 'student') expect(approach[0].text.startsWith(lens.opener)).toBe(true);
      }
      expect(x.checks.find((c) => c.id === 's3.two-approaches')!.pass).toBe(true);
      expect(x.checks.find((c) => c.id === 's3.costs')!.pass).toBe(true);

      // Every case, on every branch, is a real Two Sum input with exactly one right answer — the one written under it.
      for (const u of x.ink.filter((c) => c.kind === 'use')) {
        const m = /^nums = \[(.+)\], target = (-?\d+)$/.exec(u.text)!;
        expect(m, u.text).not.toBeNull();
        const nums = m[1].includes('…')
          ? Array.from({ length: Number(m[1].split(',').pop()!.trim()) }, (_, i) => i + 1)     // "1, 2, 3, …, 10000"
          : m[1].split(',').map((n) => Number(n.trim()));
        const target = Number(m[2]);
        expect(nums.length).toBeGreaterThanOrEqual(2);
        expect(nums.length).toBeLessThanOrEqual(10_000);
        const seen = new Map<number, number[]>();
        const pairs: string[] = [];
        nums.forEach((n, i) => {
          for (const j of seen.get(target - n) ?? []) pairs.push(`[${j}, ${i}]`);
          seen.set(n, [...(seen.get(n) ?? []), i]);
        });
        expect(pairs, u.text).toHaveLength(1);
        const should = x.ink.filter((c) => c.kind === 'example' && c.parentId === u.id);
        expect(should.map((c) => c.text), u.text).toEqual(pairs);
        expect(should.every((c) => c.origin === 'student')).toBe(true);
      }
    }

    // Ana — the lenses: a way of her own, then Faster and Less memory beside it; two cut with full reasons;
    // the skeptic twice, both kept and answered; two lines said aloud rather than typed, one of them changed afterwards.
    const ana = sheet('u-ana');
    expect(ana.ways.map((b) => `${b.name} ${b.status}`)).toEqual(['Try every pair pruned', 'Faster living', 'Less memory pruned']);
    expect(ana.way('Faster').id).toBe(ana.state.tip);
    for (const b of ana.ways.filter((w) => w.status === 'pruned')) expect(b.pruneReason!.trim().split(/\s+/).length).toBeGreaterThanOrEqual(12);
    expect(ana.missed).toEqual([]);
    expect(inst.gradeTotals(ana.checks)).toEqual({ score: 90, max: 90 });
    expect(ana.flags).toEqual([]);
    expect(ana.state.help).toEqual([]);
    expect(ana.summary).toMatchObject({
      takenFromAi: 0, reworded: 0, spoken: 2, taken: { sketched: 0, started: 0, other: 0 },
      skeptic: { asked: 1, pencilled: 2, inked: 2, answered: 2 },
      approachesDropped: 2, droppedWithReasons: 2, agentQuestions: 3, agentAnswered: 3, given: 6,
    });
    expect(ana.ink.filter((c) => c.tick).map((c) => `${c.aiRole} ${c.kind}${c.reworded ? ' reworded' : ''}`).sort())
      .toEqual(['skeptic question', 'skeptic question']);
    expect(ana.ink.filter((c) => c.spoken).map((c) => `${c.origin} ${c.kind}${c.tick || c.reworded ? ' marked' : ''}`)).toEqual(['student cut', 'student cut']);
    expect(inkInView(ana.state, ana.state.tip).filter((c) => c.kind === 'use')).toHaveLength(5);
    expect(defencePlan(ana.state, ana.events, a4.settings).ask).toHaveLength(1);
    expect(defencePlan(ana.state, ana.events, a4.settings, { drawn: true }).ask).toHaveLength(3);   // …and three, as the draw has it

    // Ben — a mind changed on the record. The way he cut came back with what changed, and the way he had
    // kept was cut instead; the steps he had written on it are still there to read.
    const ben = sheet('u-ben');
    expect(ben.ways.map((b) => `${b.name} ${b.status}`)).toEqual(['Sort the list pruned', 'Simplest pruned', 'Faster living']);
    const back = ben.way('Faster');
    expect(back.id).toBe(ben.state.tip);
    expect((back.history ?? []).map((h) => h.kind)).toEqual(['pruned', 'regrafted']);
    for (const h of back.history ?? []) expect(h.reason.trim().split(/\s+/).length).toBeGreaterThanOrEqual(12);
    expect(back.history![1].reason).toMatch(/My reason for cutting this was wrong/);
    const order = (type: string, branchId: string) => ben.events.find((e) => e.body.type === type && (e.body as { branchId: string }).branchId === branchId)!.seq;
    const sortedWay = ben.way('Sort the list');
    expect(order('branch.pruned', back.id)).toBeLessThan(order('branch.regrafted', back.id));
    expect(order('branch.regrafted', back.id)).toBeLessThan(order('branch.pruned', sortedWay.id));
    expect(ben.ink.filter((c) => c.kind === 'feature' && c.branchId === sortedWay.id)).toHaveLength(3);
    const turned = ben.ink.find((c) => c.kind === 'question' && c.qSource === 'skeptic' && c.branchId === sortedWay.id)!;
    expect(turned.text).toMatch(/which position each number started at/);
    expect(ben.ink.some((c) => c.kind === 'answer' && c.parentId === turned.id && c.origin === 'student')).toBe(true);
    expect(ben.events.find((e) => e.body.type === 'card.inked' && e.body.cardId === turned.id)!.seq).toBeLessThan(order('branch.regrafted', back.id));
    // The approach left standing began as a start: asked for on an empty way, built on his own by-hand mark,
    // inked with a reason, and its costs are in his own hand.
    const [start] = ben.approachOn(back.id);
    expect(start).toMatchObject({ aiRole: 'starter', tick: true, reworded: false, hadOwn: false });
    expect(start.inkReason!.trim().split(/\s+/).length).toBeGreaterThanOrEqual(12);
    expect(ben.state.cards[start.fromId!]).toMatchObject({ origin: 'student', kind: 'today' });
    expect(ben.ink.filter((c) => c.kind === 'tradeoff' && c.parentId === start.id && c.origin === 'student')).toHaveLength(2);
    expect(ben.state.help.map((h) => `${h.kind} ${h.rung}`)).toEqual(['observation 1', 'approach 1', 'approach 3']);
    expect(ben.missed).toEqual([]);
    expect(ben.flags).toEqual(['started-direction note']);
    expect(ben.summary).toMatchObject({
      takenFromAi: 2, taken: { sketched: 1, started: 1, other: 0 },
      help: { questions: 2, examples: 0, starts: 1, startsInked: 1, startsBeforeOwn: 1, startsFollowed: 1 },
      defence: { asked: 2, explained: 2, withHelp: 0, couldNot: 0 },
      approachesDropped: 2, droppedWithReasons: 2, agentQuestions: 3, agentAnswered: 3,
    });
    expect(ben.state.submitted?.note).toMatch(/two-finger/);
    // an inked start no longer makes it three questions; being on the read list does — and his start still comes first
    expect(defencePlan(ben.state, ben.events, a4.settings).ask).toHaveLength(1);
    const benPlan = defencePlan(ben.state, ben.events, a4.settings, { drawn: toRead[ben.row.id] === 'draw' });
    expect(benPlan.ask).toHaveLength(3);
    expect(benPlan.ask[0]).toContain(start.text);
    const benMarks = defenceMarks(ben.state);
    expect(benMarks.map((m) => m.prompt)).toEqual([benPlan.ask[0], benPlan.ask[2]]);
    expect(ben.events.filter((e) => e.body.type === 'defence.recorded').every((e) => e.actor === 'instructor' && e.seq > ben.state.submitted!.seq)).toBe(true);

    // Chidi — two versions of one idea under names he typed, and the plain way cut with two words.
    const chidi = sheet('u-chidi');
    expect(chidi.ways.map((b) => `${b.name} ${b.status}`)).toEqual(['Two passes pruned', 'One pass living', 'Simplest pruned']);
    expect(chidi.way('One pass').id).toBe(chidi.state.tip);
    expect(chidi.way('Simplest').pruneReason).toBe('obviously worse');
    expect(chidi.flags).toEqual(['thin-prune look']);
    expect(chidi.missed).toEqual(['s4.left-out']);
    expect(inst.gradeTotals(chidi.checks)).toEqual({ score: 85, max: 90 });
    // three of his lines were said aloud: his own, like the rest — nothing on this sheet was taken from the agent
    expect(chidi.summary).toMatchObject({ takenFromAi: 0, spoken: 3, taken: { sketched: 0, started: 0, other: 0 }, agentQuestions: 3, agentAnswered: 3 });
    expect(chidi.summary.made).toBe(chidi.summary.total);
    expect(defencePlan(chidi.state, chidi.events, a4.settings).ask[0]).toContain('obviously worse');

    // Dara — mid-way: three ways side by side, all three living, nothing cut, a question of her own open.
    const dara = sheet('u-dara');
    expect(dara.ways.map((b) => `${b.name} ${b.status}`)).toEqual(['Remember what has been seen living', 'Less memory living', 'Simplest living']);
    expect(livingLeaves(dara.state)).toHaveLength(3);
    expect(dara.way('Remember what has been seen').id).toBe(dara.state.tip);
    expect(dara.events.some((e) => e.actor === 'ai')).toBe(false);
    expect(dara.state.help).toEqual([]);
    expect(stageReached(dara.state, dara.state.tip)).toBe(3);
    expect(dara.checks.find((c) => c.id === 's3.one-standing')!.pass).toBe(false);
    expect(dara.ink.filter((c) => c.kind === 'question').map((c) => c.qSource)).toEqual(['student']);
    expect(dara.ink.some((c) => c.kind === 'answer')).toBe(false);
    expect(dara.flags).toEqual([]);
    expect(dara.summary).toMatchObject({ approachesDropped: 0, takenFromAi: 0 });

    // Eli — the simplest way kept on purpose: the faster one is his own (after the openers and an example,
    // no start), and it is cut with a reason that says what would have to be true to keep it.
    const eli = sheet('u-eli');
    expect(eli.ways.map((b) => `${b.name} ${b.status}`)).toEqual(['Check every pair living', 'Faster pruned']);
    expect(eli.way('Check every pair').id).toBe(eli.state.tip);
    expect(eli.way('Faster').pruneReason).toMatch(/If the limit were 1,000,000 numbers/);
    expect(eli.approachOn(eli.way('Faster').id)[0].origin).toBe('student');
    expect(eli.state.help.map((h) => `${h.kind} ${h.rung}`)).toEqual(['today 1', 'approach 1', 'approach 2']);
    expect(Object.values(eli.state.cards).some((c) => c.aiRole === 'starter')).toBe(false);
    expect(eli.missed).toEqual([]);
    expect(inst.gradeTotals(eli.checks)).toEqual({ score: 90, max: 90 });
    expect(eli.flags).toEqual([]);
    expect(eli.summary).toMatchObject({
      takenFromAi: 0, skeptic: { asked: 1, pencilled: 2, inked: 1, answered: 1 },
      help: { questions: 2, examples: 1, starts: 0 }, approachesDropped: 1, droppedWithReasons: 1, agentQuestions: 2, agentAnswered: 2,
    });
    expect(eli.summary.made).toBe(eli.summary.total);

    // Seeded again: nothing moves, and Farah still has no sheet.
    const counts = () => dbm.listTreeRows(IDS.assignment4).map((r) => `${r.id}:${ev.loadEvents(r.id).length}:${ev.verifyChain(r.id).headHash}`);
    const before = counts();
    seed();
    expect(counts()).toEqual(before);
    expect(dbm.getTreeFor(IDS.assignment4, 'u-farah')).toBeNull();
  });

  it('seeds a practice sheet: a small app to try the mic and every move of the agent on, with one finished sheet and five blank', async () => {
    const { seed, IDS } = await import('./seed');
    const { PRACTICE_BRIEF, PRACTICE_GIVEN, PRACTICE_TITLE } = await import('./seed-data/practice');
    const { briefParts, briefShape } = await import('../shared/brief');
    const { stuckKinds, canStart } = await import('../shared/stages');
    expect(checkGiven(PRACTICE_GIVEN)).toBeNull();
    seed();

    // The assignment: an app (so the sketcher draws screens), who and what is wrong given, nothing else.
    const a5 = dbm.getAssignment(IDS.assignment5)!;
    expect(a5).toMatchObject({ title: PRACTICE_TITLE, brief: PRACTICE_BRIEF, courseId: dbm.getAssignment(IDS.assignment)!.courseId });
    expect(a5.settings.project).toBe('app');
    expect(a5.settings.given.map((g) => `${g.stage} ${g.kind}`)).toEqual(['1 person', '2 problem']);
    expect(a5.settings.defencePoints).toBe(0);
    expect(a5.maxPoints).toBe(90);
    expect(a5.maxPoints).toBe(maxPointsFor(a5.settings));
    expect(Date.parse(a5.dueAt!)).toBeGreaterThan(Date.parse(dbm.getAssignment(IDS.assignment4)!.dueAt!));

    // Every move of the agent can be tried: the skeptic and the sketcher on every page, and a start on every
    // page that has a line the agent may start — from page two, where the other assignments wait for page three.
    expect(a5.settings.ai.enabled).toBe(true);
    for (const stage of [1, 2, 3, 4, 5, 6] as const) {
      expect(a5.settings.ai.stages[stage]).toMatchObject({ skeptic: true, sketcher: true });
      const startable = stuckKinds(stage, 'app').some((k) => canStart(k));
      if (startable) expect(a5.settings.ai.stages[stage].starter).toBe(true);
    }
    expect(defaultSettings().ai.stages[2].starter).toBe(false);
    expect(a5.settings.help).toMatchObject({ questions: true, examples: true });

    // The brief is the walk: six numbered things to try, so it is long enough to be kept open beside the page.
    expect(briefShape(a5.brief)).toBe('long');
    const steps = briefParts(a5.brief).filter((part) => /^\d\.\s/.test(part));
    expect(steps.map((part) => part[0])).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(steps[0]).toMatch(/Press the mic/);
    expect(steps[1]).toMatch(/poke holes/);
    expect(steps[2]).toMatch(/Stuck\?/);
    expect(steps[4]).toMatch(/sketch/);
    expect(steps[5]).toMatch(/dry run/);

    // One sheet, Ana's, handed in. Everyone else is blank: five sheets left to try Grove on.
    const rows = dbm.listTreeRows(IDS.assignment5);
    expect(rows.map((r) => `${r.studentId} ${!!r.submittedAt} ${!!r.lmsAnchorHash}`)).toEqual(['u-ana true true']);
    for (const studentId of IDS.students.filter((id) => id !== 'u-ana')) expect(dbm.getTreeFor(IDS.assignment5, studentId)).toBeNull();

    const row = rows[0];
    const events = ev.loadEvents(row.id);
    const state = ev.loadState(row.id);
    expect(events[0].body).toMatchObject({ type: 'tree.planted', project: 'app' });
    expect(events.filter((e) => e.body.type === 'card.given').map((e) => e.seq)).toEqual([2, 3]);
    expect(ev.verifyChain(row.id)).toMatchObject({ ok: true, count: events.length, anchoredMatches: true });

    // Every check is met; the two the brief settles are set aside, so the sheet is out of 90.
    const checks = runChecks(state, state.tip, a5.settings);
    expect(checks.filter((c) => c.given).map((c) => c.id)).toEqual(['s1.someone', 's2.problem']);
    expect(checks.filter((c) => !c.pass).map((c) => c.id)).toEqual([]);
    expect(inst.gradeTotals(checks)).toMatchObject({ max: 90 });

    // Said aloud: eight marks, each written by the student, in ink, with no tick — hers like the typed ones.
    const ink = inkInView(state, state.tip);
    const spoken = ink.filter((c) => c.spoken);
    expect(spoken.map((c) => c.kind).sort()).toEqual(['answer', 'answer', 'cut', 'data', 'done', 'observation', 'observation', 'signal']);
    for (const c of spoken) expect(c).toMatchObject({ origin: 'student', state: 'ink', tick: false });
    expect(events.filter((e) => e.body.type === 'card.written' && e.body.card.spoken).every((e) => e.actor === 'student')).toBe(true);
    expect(events.some((e) => e.body.type === 'talk.said' || (e.body.type === 'card.pencilled' && e.body.role === 'scribe'))).toBe(false);

    // The agent: each of its three moves once, everything it wrote born in pencil, and what was inked ticked for good.
    const asked = events.filter((e) => e.body.type === 'ai.asked').map((e) => (e.body as { role: string }).role);
    expect(asked).toEqual(['skeptic', 'starter', 'sketcher']);
    const pencilled = events.filter((e) => e.body.type === 'card.pencilled');
    expect(pencilled.every((e) => e.actor === 'ai')).toBe(true);
    const fromAgent = Object.values(state.cards).filter((c) => c.origin === 'ai' && c.aiRole !== 'agent');
    expect(fromAgent.map((c) => `${c.aiRole} ${c.kind} ${c.state}${c.tick ? ' tick' : ''}${c.reworded ? ' reworded' : ''}`).sort()).toEqual([
      'skeptic question erased', 'skeptic question ink tick', 'sketcher screen ink tick', 'sketcher screen ink tick reworded', 'starter feature ink tick',
    ]);
    const start = fromAgent.find((c) => c.aiRole === 'starter')!;
    expect(start.hadOwn).toBe(true);                              // asked for after two features of her own
    expect(start.inkReason!.trim().split(/\s+/).length).toBeGreaterThanOrEqual(a5.settings.thinReasonWords);

    // The record: nothing to look at, the start asked about first, the summary saying what the agent did.
    const summary = summarize(state, events);
    expect(summary.sentence).toBe(
      'Made 17 of 19 decisions. Took 2 from the agent as written: 1 was sketched from your features, 1 was a starting idea. ' +
      'Dropped one approach, with a reason. Two marks came with the assignment.',
    );
    expect(summary).toMatchObject({ spoken: 8, given: 2, taken: { sketched: 1, started: 1, other: 0 }, skeptic: { asked: 1, pencilled: 2, inked: 1, answered: 1 } });
    expect(summary.help).toMatchObject({ questions: 1, starts: 1, startsInked: 1, startsFollowed: 1, startsBeforeOwn: 0 });
    expect(flagsFor(state, events, a5.settings)).toEqual([]);
    expect(hasLook(state, events, a5.settings)).toBe(false);
    expect(defencePlan(state, events, a5.settings).ask[0]).toContain(start.text);
    const ways = forks(state).find((f) => f.atStage === 3)!.alternatives;
    expect(ways.map((b) => `${b.name} ${b.status}`)).toEqual(['A small web app living', 'Nothing new pruned']);
    expect(livingLeaves(state).map((b) => b.id)).toEqual([state.tip]);

    // The only handed-in sheet of the assignment: the draw takes it (at least three, and one is all there is).
    const { readListOf } = await import('./readlist');
    expect(readListOf(a5)).toEqual({ [row.id]: 'draw' });
  });

  it('adds the coding problem to a course that was seeded before it existed, and touches nothing that was there', async () => {
    const { seed, IDS } = await import('./seed');
    seed();
    // Put the database where a course seeded before this assignment stands: the first two assignments
    // and their sheets, and nothing of the third.
    const gone = dbm.listTreeRows(IDS.assignment3).map((r) => r.id);
    expect(gone).toHaveLength(3);
    for (const id of gone) dbm.db.prepare('DELETE FROM events WHERE treeId = ?').run(id);
    dbm.db.prepare('DELETE FROM trees WHERE assignmentId = ?').run(IDS.assignment3);
    dbm.db.prepare('DELETE FROM lms_scores WHERE assignmentId = ?').run(IDS.assignment3);
    dbm.db.prepare('DELETE FROM assignments WHERE id = ?').run(IDS.assignment3);
    expect(dbm.getAssignment(IDS.assignment3)).toBeNull();
    expect(dbm.listTreeRows(IDS.assignment3)).toEqual([]);

    const earlier = [IDS.assignment, IDS.assignment2];
    const scoresOf = (id: string) => dbm.db.prepare('SELECT userId, json, at FROM lms_scores WHERE assignmentId = ? ORDER BY rowid').all(id);
    const snapshot = () => earlier.map((id) => ({
      assignment: dbm.getAssignment(id),
      trees: dbm.listTreeRows(id).map((r) => ({ ...r, events: ev.loadEvents(r.id).length, head: ev.verifyChain(r.id).headHash })),
      scores: scoresOf(id),
    }));
    const before = snapshot();
    expect(before[1].assignment?.title).toBe('Renamed by the instructor');   // an instructor's change, from the test above
    expect(before.map((x) => x.trees.length)).toEqual([5, 2]);

    seed();
    expect(snapshot()).toEqual(before);

    // The third assignment is there, with its three sheets grown afresh and its hand-ins anchored.
    const a3 = dbm.getAssignment(IDS.assignment3)!;
    expect(a3).toMatchObject({ courseId: before[0].assignment!.courseId, maxPoints: 100 });
    expect(a3.settings.project).toBe('problem');
    const rows = dbm.listTreeRows(IDS.assignment3);
    expect(rows.map((r) => r.studentId)).toEqual(['u-chidi', 'u-dara', 'u-eli']);
    expect(rows.every((r) => !gone.includes(r.id))).toBe(true);
    expect(rows.map((r) => !!r.submittedAt)).toEqual([true, true, false]);
    for (const row of rows) {
      const v = ev.verifyChain(row.id);
      expect(v.ok).toBe(true);
      if (row.submittedAt) expect(v.anchoredMatches).toBe(true);
    }
    expect(scoresOf(IDS.assignment3)).toHaveLength(2);
    // (Two Sum and the practice sheet were seeded before the third assignment was taken away and put back, so they now come before it.)
    expect(dbm.listAssignments().filter((a) => a.courseId === a3.courseId).map((a) => a.id))
      .toEqual([IDS.assignment, IDS.assignment2, IDS.assignment4, IDS.assignment5, IDS.assignment3]);

    // And once more: now nothing moves anywhere.
    const all = () => [...earlier, IDS.assignment3].flatMap((id) => dbm.listTreeRows(id).map((r) => `${r.id}:${ev.loadEvents(r.id).length}:${ev.verifyChain(r.id).headHash}`));
    const settled = all();
    seed();
    expect(all()).toEqual(settled);
    expect(snapshot()).toEqual(before);
    expect(scoresOf(IDS.assignment3)).toHaveLength(2);
  });
});

// ───────────────────────── the ladder of help and the defence, over HTTP (CLAUDE.md §4.7, §4.8) ─────────────────────────

describe('the ladder of help and the defence', () => {
  type Reply = { status: number; json: any; text: string; type: string };
  let server: Server;
  let base = '';
  let treeId = '';
  let tip = '';
  let startId = '';
  const sid = { cy: '', dee: '', prof: '', other: '' };

  const signIn = (userId: string, role: Role, assignmentId: string): string => {
    const id = randomBytes(24).toString('hex');
    dbm.db.prepare('INSERT INTO sessions (id, json, createdAt) VALUES (?, ?, ?)')
      .run(id, JSON.stringify({ userId, role, assignmentId, via: 'dev' }), new Date().toISOString());
    return id;
  };
  const call = async (who: string, method: string, url: string, body?: unknown): Promise<Reply> => {
    const res = await fetch(base + url, {
      method,
      headers: { cookie: `grove_sid=${who}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { json = null; }
    return { status: res.status, json, text, type: res.headers.get('content-type') ?? '' };
  };
  const post = (who: string, url: string, body?: unknown) => call(who, 'POST', url, body ?? {});
  const write = (bodies: GroveEventBody[]) => post(sid.cy, `/api/trees/${treeId}/events`, { bodies });
  const settingsNow = (): AssignmentSettings => dbm.getAssignment('a_help')!.settings;
  const setSettings = (change: (s: AssignmentSettings) => void): void => {
    const a = dbm.getAssignment('a_help')!;
    change(a.settings);
    dbm.upsertAssignment({ ...a, maxPoints: maxPointsFor(a.settings) });
  };
  const chunksOf = (r: Reply): StartChunk[] => r.text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as StartChunk);
  const typesOf = (events: GroveEvent[]): string[] => events.map((e) => e.body.type);

  beforeAll(async () => {
    const { treesRouter } = await import('./routes/trees');
    const { helpRouter } = await import('./help');
    const { aiRouter } = await import('./ai');
    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(cookieParser());
    app.use(treesRouter);
    app.use(inst.instructorRouter);
    app.use(aiRouter);
    app.use(helpRouter);
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const e = err as { status?: number; message?: string };
      res.status(err instanceof ev.GroveError ? err.status : 500).json({ error: e?.message ?? 'Something went wrong.' });
    });
    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    dbm.upsertUser({ id: 'u_cy', name: 'Cy Varga', email: 'cy@example.edu', role: 'student' });
    dbm.upsertUser({ id: 'u_dee', name: 'Dee Lund', email: 'dee@example.edu', role: 'student' });
    dbm.upsertUser({ id: 'u_prof', name: 'Prof. Imre', email: 'imre@example.edu', role: 'instructor' });
    const settings: AssignmentSettings = {
      ...defaultSettings(),
      help: { questions: true, examples: true, extra: [{ kind: 'approach', text: 'A paper sign-up sheet by the door, checked each morning' }] },
      defencePoints: 10,
    };
    dbm.upsertAssignment(assignment('a_help', settings));
    treeId = ev.plantTree('a_help', 'u_cy', 'Bus bunching board').id;
    ev.plantTree('a_help', 'u_dee', 'Second sheet');
    tip = ev.loadState(treeId).tip;
    sid.cy = signIn('u_cy', 'student', 'a_help');
    sid.dee = signIn('u_dee', 'student', 'a_help');
    sid.prof = signIn('u_prof', 'instructor', 'a_help');
    sid.other = signIn('u_prof', 'instructor', 'a_rota');

    const r = await write([
      { type: 'card.written', card: { id: 'h_o1', stage: 1, kind: 'observation', text: 'Two 14 buses arrive together, then nothing for 25 minutes' } },
      { type: 'card.written', card: { id: 'h_o2', stage: 1, kind: 'observation', text: 'People at the stop keep refreshing three different apps' } },
      { type: 'card.written', card: { id: 'h_p1', stage: 1, kind: 'person', text: 'Mira, who has a 9am lab across town' } },
      { type: 'card.written', card: { id: 'h_pr', stage: 2, kind: 'problem', text: 'Riders cannot tell whether to wait or walk because arrival times are wrong in the evening' } },
      { type: 'card.written', card: { id: 'h_td', stage: 2, kind: 'today', text: 'They guess, or text a friend already on the bus' } },
      { type: 'card.written', card: { id: 'h_sg', stage: 2, kind: 'signal', text: 'Mira decides wait or walk in under ten seconds' } },
    ]);
    expect(r.status).toBe(200);
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rung 1 records the ask and answers with openers — never a question, never an idea, never a mark', async () => {
    const before = ev.loadEvents(treeId).length;
    const r = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 3, kind: 'approach', rung: 1 });
    expect(r.status).toBe(200);
    const out = r.json as HelpResponse;
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ actor: 'student', body: { type: 'help.asked', stage: 3, kind: 'approach', rung: 1, hadOwn: false } });
    // Up to three openers: the first words of a sentence the student finishes. The old `questions` field is gone.
    expect(Object.keys(out).sort()).toEqual(['events', 'openers']);
    expect(Array.isArray(out.openers)).toBe(true);
    expect(out.openers!.length).toBeGreaterThanOrEqual(1);
    expect(out.openers!.length).toBeLessThanOrEqual(3);
    for (const o of out.openers!) {
      expect(typeof o).toBe('string');
      expect(o, o).not.toMatch(/\?/);                   // it does not ask
      expect(o, o).toMatch(/(?: |…)$/);                 // it is typed on from, or has a blank to fill
      expect(o, o).not.toMatch(/bus|stop|Mira|arrival/i);   // and it holds nothing about what to build here
      expect(o.replace(/…/g, ' ').trim().split(/\s+/).length, o).toBeLessThanOrEqual(7);
    }
    expect(out.example).toBeUndefined();

    expect(ev.loadEvents(treeId)).toHaveLength(before + 1);
    const state = ev.loadState(treeId);
    expect(state.help).toHaveLength(1);
    expect(Object.values(state.cards).filter((c) => c.stage === 3)).toHaveLength(0);
  });

  it('rung 2 records the ask and shows a worked example — the instructor\'s own first', async () => {
    const r = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 3, kind: 'approach', rung: 2 });
    expect(r.status).toBe(200);
    const out = r.json as HelpResponse;
    expect(typesOf(out.events)).toEqual(['help.asked']);
    expect(out.events[0]).toMatchObject({ actor: 'student', body: { rung: 2, kind: 'approach', hadOwn: false } });
    expect(out.example).toMatchObject({ own: true, text: 'A paper sign-up sheet by the door, checked each morning' });
    expect(out.openers).toBeUndefined();
    expect('questions' in out).toBe(false);

    // Grove's own library answers where the instructor gave none, and it is not about the student's project.
    const lib = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 4, kind: 'feature', rung: 2 });
    expect(lib.status).toBe(200);
    expect(lib.json.example).toMatchObject({ own: false });
    expect(typeof lib.json.example.text).toBe('string');
    expect(lib.json.example.text).not.toMatch(/bus/i);
    expect(Object.values(ev.loadState(treeId).cards).filter((c) => c.stage >= 3)).toHaveLength(0);   // an example is never a mark
  });

  it('refuses what is not a line, a leaf that is not the tip, and someone else\'s sheet', async () => {
    const before = ev.loadEvents(treeId).length;
    const url = `/api/trees/${treeId}/help`;
    for (const body of [
      { leafId: tip, stage: 3, kind: 'tradeoff', rung: 1 },      // a child kind
      { leafId: tip, stage: 3, kind: 'feature', rung: 1 },       // another page's line
      { leafId: tip, stage: 3, kind: 'question', rung: 2 },
      { leafId: 'b_elsewhere', stage: 3, kind: 'approach', rung: 1 },
      { stage: 3, kind: 'approach', rung: 1 },
    ]) {
      const r = await post(sid.cy, url, body);
      expect(r.status).toBe(403);
      expect(typeof r.json.error).toBe('string');
    }
    expect((await post(sid.cy, url, { leafId: tip, stage: 3, kind: 'approach', rung: 3 })).status).toBe(400);
    expect((await post(sid.cy, url, { leafId: tip, stage: 9, kind: 'approach', rung: 1 })).status).toBe(400);
    expect((await post(sid.dee, url, { leafId: tip, stage: 3, kind: 'approach', rung: 1 })).status).toBe(403);
    expect((await post(sid.prof, url, { leafId: tip, stage: 3, kind: 'approach', rung: 1 })).status).toBe(403);
    expect(ev.loadEvents(treeId)).toHaveLength(before);
  });

  it('refuses a rung the instructor turned off, with a sentence — and records nothing', async () => {
    const before = ev.loadEvents(treeId).length;
    setSettings((s) => { s.help.questions = false; });
    const q = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 3, kind: 'approach', rung: 1 });
    expect(q.status).toBe(403);
    expect(q.json.error).toBe('Your instructor has turned openers off.');
    // The other rung is its own switch.
    expect((await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 3, kind: 'approach', rung: 2 })).status).toBe(200);

    setSettings((s) => { s.help.questions = true; s.help.examples = false; });
    const x = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 3, kind: 'approach', rung: 2 });
    expect(x.status).toBe(403);
    expect(x.json.error).toMatch(/turned the worked examples off/);
    setSettings((s) => { s.help.examples = true; });
    expect(ev.loadEvents(treeId)).toHaveLength(before + 1);
  });

  it('rungs 1 and 2 are the worksheet, not the AI: they work with AI off, and a start does not', async () => {
    setSettings((s) => { s.ai.enabled = false; });
    const q = await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 2, kind: 'signal', rung: 1 });
    expect(q.status).toBe(200);
    expect(q.json.events[0]).toMatchObject({ body: { type: 'help.asked', rung: 1, kind: 'signal', hadOwn: true } });   // Cy already wrote one
    // No model wrote these. Where a frame calls for someone, it carries the person Cy named, in Cy's own word.
    expect(q.json.openers).toContain('It is better when Mira can ');
    expect((q.json.openers as string[]).every((o) => !o.includes('?'))).toBe(true);
    expect((await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 2, kind: 'signal', rung: 2 })).status).toBe(200);

    const start = await post(sid.cy, `/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'approach' });
    expect(start.status).toBe(403);
    expect(start.type).toMatch(/application\/json/);
    expect(start.json.error).toBe('Your instructor has turned starts off for this stage.');
    setSettings((s) => { s.ai.enabled = true; });
  });

  it('a start does not wait for the openers: on a line where nothing was asked it is taken, and says so when it has nothing to grow from', async () => {
    const dee = dbm.getTreeFor('a_help', 'u_dee')!.id;
    const deeTip = ev.loadState(dee).tip;
    const url = `/api/trees/${dee}/start`;
    expect(ev.loadState(dee).help).toEqual([]);          // nothing has been asked of the page on this sheet

    // It used to be refused here with "Ask the page's questions first." Now the ask is taken — and with an empty
    // sheet the offline starter has nothing to grow an idea from, so nothing is pencilled and the page says so.
    const empty = await post(sid.dee, url, { leafId: deeTip, stage: 4, kind: 'feature' });
    expect(empty.status).toBe(200);
    expect(empty.type).toMatch(/application\/x-ndjson/);
    const none = chunksOf(empty).pop()!;
    if (!('done' in none)) throw new Error('the stream did not end with done');
    expect(typesOf(none.events)).toEqual(['help.asked', 'ai.asked']);
    expect(none.events[0]).toMatchObject({ actor: 'ai', body: { type: 'help.asked', stage: 4, kind: 'feature', rung: 3, hadOwn: false } });
    expect(none.events[1].body).toMatchObject({ role: 'starter', produced: 0 });
    expect(none.message).toBe('The agent has nothing to start from yet. Write a line of your own first.');

    // With a line of her own to grow from, the same ask — still with no opener asked for — gives a start.
    const wrote = await post(sid.dee, `/api/trees/${dee}/events`, {
      bodies: [{ type: 'card.written', card: { id: 'd_pr', stage: 2, kind: 'problem', text: 'The late bus leaves before the last lecture ends' } }],
    });
    expect(wrote.status).toBe(200);
    const again = await post(sid.dee, url, { leafId: deeTip, stage: 4, kind: 'feature' });
    expect(again.status).toBe(200);
    const some = chunksOf(again).pop()!;
    if (!('done' in some)) throw new Error('the stream did not end with done');
    expect(typesOf(some.events)).toEqual(['help.asked', 'ai.asked', 'card.pencilled']);
    expect(some.message).toBeUndefined();
    const card = some.events[2].body;
    if (card.type !== 'card.pencilled') throw new Error('no pencilled card');
    expect(card.card).toMatchObject({ stage: 4, kind: 'feature', fromId: 'd_pr', hadOwn: false });
    expect(ev.loadState(dee).help.map((h) => h.rung)).toEqual([3, 3]);   // no rung 1 anywhere on this sheet
    expect(ev.loadState(dee).cards[card.card.id]).toMatchObject({ state: 'pencil', aiRole: 'starter' });
    expect(ev.verifyChain(dee).ok).toBe(true);
  });

  it('refuses a start where starts are put away, off the tip, and for an observation', async () => {
    const before = ev.loadEvents(treeId).length;
    const url = `/api/trees/${treeId}/start`;

    // Stage 2 has starts put away by default, whatever was asked on that line.
    expect(settingsNow().ai.stages[2].starter).toBe(false);
    const away = await post(sid.cy, url, { leafId: tip, stage: 2, kind: 'signal' });
    expect(away.status).toBe(403);
    expect(away.json.error).toBe('Your instructor has turned starts off for this stage.');

    // Not the tip.
    expect((await post(sid.cy, url, { leafId: 'b_elsewhere', stage: 3, kind: 'approach' })).status).toBe(403);

    // The agent cannot notice for you — whatever the instructor allows on the page, and whatever was asked.
    setSettings((s) => { s.ai.stages[1].starter = true; });
    expect((await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 1, kind: 'observation', rung: 1 })).status).toBe(200);
    const notice = await post(sid.cy, url, { leafId: tip, stage: 1, kind: 'observation' });
    expect(notice.status).toBe(403);
    expect(notice.json.error).toMatch(/cannot notice for you/);
    expect((await post(sid.cy, url, { leafId: tip, stage: 3, kind: 'tradeoff' })).status).toBe(403);   // nor write a cost
    setSettings((s) => { s.ai.stages[1].starter = false; });

    // Every refusal was plain JSON, and none of them recorded a start.
    for (const r of [away, notice]) expect(r.type).toMatch(/application\/json/);
    const added = ev.loadEvents(treeId).slice(before);
    expect(typesOf(added)).toEqual(['help.asked']);
    expect(ev.loadState(treeId).help.filter((h) => h.rung === 3)).toHaveLength(0);
  });

  it('a start streams the idea and ends with one pencilled starting idea', async () => {
    const before = ev.loadEvents(treeId).length;
    const r = await post(sid.cy, `/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'approach' });
    expect(r.status).toBe(200);
    expect(r.type).toMatch(/application\/x-ndjson/);

    const chunks = chunksOf(r);
    const deltas = chunks.filter((c): c is { delta: string } => 'delta' in c);
    const last = chunks[chunks.length - 1];
    expect(deltas.length).toBeGreaterThanOrEqual(1);
    expect(chunks.slice(0, -1).every((c) => 'delta' in c)).toBe(true);
    expect(last).toMatchObject({ done: true, engine: 'offline' });
    if (!('done' in last)) throw new Error('the stream did not end with done');
    expect(last.message).toBeUndefined();

    // One append, as the agent: the ask, what was asked of the agent, and the one idea — in pencil.
    expect(typesOf(last.events)).toEqual(['help.asked', 'ai.asked', 'card.pencilled']);
    expect(last.events.every((e) => e.actor === 'ai')).toBe(true);
    expect(last.events[0].body).toMatchObject({ type: 'help.asked', stage: 3, kind: 'approach', rung: 3, hadOwn: false });
    expect(last.events[1].body).toMatchObject({ type: 'ai.asked', role: 'starter', stage: 3, produced: 1, engine: 'offline' });
    const pencilled = last.events[2].body;
    if (pencilled.type !== 'card.pencilled') throw new Error('no pencilled card');
    expect(pencilled.role).toBe('starter');
    expect(pencilled.card).toMatchObject({ stage: 3, kind: 'approach', hadOwn: false });
    expect(pencilled.card.parentId).toBeUndefined();
    startId = pencilled.card.id;

    // What was streamed is what was pencilled: plain text, one or two sentences, at most 280 characters.
    const text = pencilled.card.text;
    expect(deltas.map((d) => d.delta).join('')).toBe(text);
    expect(text.length).toBeGreaterThan(0);
    expect(text.length).toBeLessThanOrEqual(280);
    expect(text).not.toMatch(/[\n*`]/);

    // It says which of the student's own marks it grew from.
    const state = ev.loadState(treeId);
    expect(typeof pencilled.card.fromId).toBe('string');
    expect(state.cards[pencilled.card.fromId!]).toMatchObject({ state: 'ink' });
    expect(state.cards[startId]).toMatchObject({ origin: 'ai', aiRole: 'starter', state: 'pencil', tick: false, hadOwn: false, fromId: pencilled.card.fromId });
    expect(ev.loadEvents(treeId)).toHaveLength(before + 3);
    expect(ev.verifyChain(treeId).ok).toBe(true);
  });

  it('a starting idea is inked with a reason, and not without one', async () => {
    const bare = await write([{ type: 'card.inked', cardId: startId, holdMs: 700 }]);
    expect(bare.status).toBe(400);
    expect(bare.json.error).toBe('Say why you are taking this.');
    expect((await write([{ type: 'card.inked', cardId: startId, holdMs: 700, reason: '   ' }])).status).toBe(400);
    expect(ev.loadState(treeId).cards[startId].state).toBe('pencil');

    const taken = await write([{ type: 'card.inked', cardId: startId, holdMs: 700, reason: 'It fits Mira: she is already at the stop when she needs it' }]);
    expect(taken.status).toBe(200);
    expect(ev.loadState(treeId).cards[startId]).toMatchObject({
      state: 'ink', tick: true, aiRole: 'starter', inkReason: 'It fits Mira: she is already at the stop when she needs it',
    });
  });

  it('says on the record when a start was asked for after the student had written their own', async () => {
    expect((await write([{ type: 'card.written', card: { id: 'h_a1', stage: 3, kind: 'approach', text: 'Text the stop number to a bot and it answers wait or walk' } }])).status).toBe(200);
    const r = await post(sid.cy, `/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'approach' });
    expect(r.status).toBe(200);
    const last = chunksOf(r).pop()!;
    if (!('done' in last)) throw new Error('the stream did not end with done');
    expect(last.events[0]).toMatchObject({ actor: 'ai', body: { type: 'help.asked', rung: 3, hadOwn: true } });
    expect(last.events[1].body).toMatchObject({ type: 'ai.asked', role: 'starter' });
    const card = last.events.map((e) => e.body).find((b) => b.type === 'card.pencilled');
    if (card && card.type === 'card.pencilled') {
      expect(card.card).toMatchObject({ kind: 'approach', hadOwn: true });
      expect(card.card.text).not.toBe(ev.loadState(treeId).cards[startId].text);   // never the idea already on the page
    } else {
      // Nothing new to offer: the ask is still recorded, nothing is pencilled, and the page says so.
      expect(last.events[1].body).toMatchObject({ produced: 0 });
      expect(last.message).toBe('The agent has nothing to start from yet. Write a line of your own first.');
    }
    const starts = Object.values(ev.loadState(treeId).cards).filter((c) => c.aiRole === 'starter');
    expect(starts.length).toBeLessThanOrEqual(ev.loadState(treeId).help.filter((h) => h.rung === 3).length);
  });

  it('leaves the agent\'s other moves alone: the stage policy still decides them, and /ai never starts', async () => {
    // Stage 2 has `starter: false`; the skeptic there is its own switch.
    const sk = await post(sid.cy, `/api/trees/${treeId}/ai`, { role: 'skeptic', stage: 2, leafId: tip });
    expect(sk.status).toBe(200);
    expect(sk.json.engine).toBe('offline');
    expect((await post(sid.cy, `/api/trees/${treeId}/ai`, { role: 'starter', stage: 3, leafId: tip })).status).toBe(400);
  });

  it('speaking is writing: what a student says is their own event — with the agent off or on — and /ai no longer takes talk', async () => {
    const dee = dbm.getTreeFor('a_help', 'u_dee')!.id;
    const deeTip = ev.loadState(dee).tip;
    const ai = `/api/trees/${dee}/ai`;
    const events = `/api/trees/${dee}/events`;
    // Nothing of hers on the Notice page yet: the skeptic waits for a view of her own.
    const early = await post(sid.dee, ai, { role: 'skeptic', stage: 1, leafId: deeTip });
    expect(early.status).toBe(403);
    expect(early.json.error).toMatch(/of your own on this page first/);

    // The old way in is closed, in a sentence: the agent does not write down what she says.
    const before = ev.loadEvents(dee).length;
    const talk = await post(sid.dee, ai, { role: 'scribe', stage: 1, leafId: deeTip, talk: 'The late bus is always full by the second stop.', viaVoice: true });
    expect(talk.status).toBe(400);
    expect(talk.json.error).toBe('The agent no longer writes down what you say. Say it on the line: it is yours.');
    expect(ev.loadEvents(dee)).toHaveLength(before);

    // With the agent turned off altogether she can still speak: it is writing, not a move of the agent's.
    setSettings((s) => { s.ai.enabled = false; });
    const said = await post(sid.dee, events, {
      bodies: [{ type: 'card.written', card: { id: 'd_said', stage: 1, kind: 'observation', text: 'The late bus is always full by the second stop', spoken: true } }],
    });
    setSettings((s) => { s.ai.enabled = true; });
    expect(said.status).toBe(200);
    expect(said.json.events).toHaveLength(1);
    expect(said.json.events[0]).toMatchObject({ actor: 'student', body: { type: 'card.written', card: { spoken: true } } });
    const state = ev.loadState(dee);
    expect(state.cards.d_said).toMatchObject({ origin: 'student', state: 'ink', tick: false, reworded: false, spoken: true });
    expect(state.cards.d_said.aiRole).toBeUndefined();
    expect(state.talks).toEqual([]);
    const log = ev.loadEvents(dee);
    expect(log.some((e) => e.body.type === 'talk.said' || (e.body.type === 'card.pencilled' && e.body.role === 'scribe'))).toBe(false);
    expect(summarize(state, log)).toMatchObject({ spoken: 1, takenFromAi: 0 });

    // …and that one spoken sentence is a view of her own: now the skeptic answers.
    const now = await post(sid.dee, ai, { role: 'skeptic', stage: 1, leafId: deeTip });
    expect(now.status).toBe(200);

    // Nobody can put the scribe's pencil on a sheet any more — not a student's request, not the server's own actor.
    const scribed: GroveEventBody = { type: 'card.pencilled', role: 'scribe', card: { id: 'd_fake', stage: 1, kind: 'observation', text: 'Written down for me' } };
    expect((await post(sid.dee, events, { bodies: [scribed] })).status).toBe(403);
    let caught: unknown;
    try { ev.appendEvents(dee, 'ai', [scribed]); } catch (err) { caught = err; }
    expect(caught).toBeInstanceOf(ev.GroveError);
    expect((caught as Error).message).toBe('The agent no longer writes down what you say. Say it on the line: it is yours.');
    expect(ev.loadState(dee).cards.d_fake).toBeUndefined();
  });

  it('does not let a student write an ask or a defence mark into the record themselves', async () => {
    const before = ev.loadEvents(treeId).length;
    const ask = await write([{ type: 'help.asked', stage: 4, kind: 'feature', rung: 1, hadOwn: false }]);
    expect(ask.status).toBe(403);
    const mark = await write([{ type: 'defence.recorded', prompt: 'Why this approach?', outcome: 'explained' }]);
    expect(mark.status).toBe(403);
    // …and the reducer agrees, whoever asks: a start is the agent's, a defence mark the instructor's.
    expect(thrown(() => ev.appendEvents(treeId, 'student', [{ type: 'help.asked', stage: 4, kind: 'feature', rung: 3, hadOwn: false }])).status).toBe(400);
    expect(thrown(() => ev.appendEvents(treeId, 'student', [{ type: 'defence.recorded', prompt: 'Why?', outcome: 'explained' }])).status).toBe(400);
    expect(thrown(() => ev.appendEvents(treeId, 'ai', [{ type: 'defence.recorded', prompt: 'Why?', outcome: 'explained' }])).status).toBe(400);
    expect(ev.loadEvents(treeId)).toHaveLength(before);
  });

  it('the orchard carries the call order, how many prompts to ask, and the class\'s use of the ladder', async () => {
    expect((await call(sid.cy, 'GET', '/api/assignments/a_help/orchard')).status).toBe(403);
    expect((await call(sid.other, 'GET', '/api/assignments/a_help/orchard')).status).toBe(403);
    const r = await call(sid.prof, 'GET', '/api/assignments/a_help/orchard');
    expect(r.status).toBe(200);
    const out = r.json as OrchardResponse;
    expect(out.rows).toHaveLength(2);

    const order = callOrder('a_help', dbm.listTreeRows('a_help').map((t) => t.id));
    for (const row of out.rows) {
      expect(row.callOrder).toBe(order.indexOf(row.meta.id) + 1);
      const state = ev.loadState(row.meta.id);
      expect(row.defenceToAsk).toBe(defencePlan(state, ev.loadEvents(row.meta.id), out.assignment.settings).ask.length);
      // nothing is handed in yet, so nothing is on the read list — and a row never says how many flags a sheet has
      expect(row.read).toBe(false);
      expect(row).not.toHaveProperty('flagCount');
      expect(row).not.toHaveProperty('lookCount');
    }
    expect(out.rows.map((x) => x.callOrder).sort()).toEqual([1, 2]);
    const cy = out.rows.find((x) => x.meta.id === treeId)!;
    // an inked start on the living line decides which question is asked first, not how many (§4.10)
    expect(cy.defenceToAsk).toBe(hasLook(ev.loadState(treeId), ev.loadEvents(treeId), out.assignment.settings) ? 3 : 1);
    expect(cy.summary.help).toMatchObject({ starts: 2, startsInked: 1 });
    expect(cy.summary.help.questions).toBeGreaterThanOrEqual(3);
    expect(out.help).toEqual(sumHelp(out.rows.map((x) => x.summary.help)));
    // Cy's two starts, and Dee's two — asked with no opener before them.
    const deeRow = out.rows.find((x) => x.meta.id !== treeId)!;
    expect(deeRow.summary.help).toMatchObject({ questions: 0, examples: 0, starts: 2, startsInked: 0, startsBeforeOwn: 2 });
    expect(out.help.starts).toBe(4);
  });

  it('the defence is the instructor\'s to record — also on a sheet that has been handed in', async () => {
    const url = `/api/trees/${treeId}/defence`;
    const prompt = defencePlan(ev.loadState(treeId), ev.loadEvents(treeId), settingsNow()).ask[0];
    expect(prompt).toMatch(/starting idea/);

    // Before hand-in.
    const first = await post(sid.prof, url, { prompt, outcome: 'with-help', note: '  Needed the problem sentence read back  ' });
    expect(first.status).toBe(200);
    expect(first.json.events).toHaveLength(1);
    expect(first.json.events[0]).toMatchObject({
      actor: 'instructor', body: { type: 'defence.recorded', prompt, outcome: 'with-help', note: 'Needed the problem sentence read back' },
    });

    const handIn = await post(sid.cy, `/api/trees/${treeId}/submit`, { note: 'Done' });
    expect(handIn.status).toBe(200);
    expect(ev.loadState(treeId).submitted).not.toBeNull();
    expect((await write([{ type: 'card.written', card: { id: 'h_late', stage: 4, kind: 'feature', text: 'Too late' } }])).status).toBe(409);
    expect((await post(sid.cy, `/api/trees/${treeId}/help`, { leafId: tip, stage: 4, kind: 'feature', rung: 1 })).status).toBe(409);
    const lateStart = await post(sid.cy, `/api/trees/${treeId}/start`, { leafId: tip, stage: 3, kind: 'approach' });
    expect(lateStart.status).toBe(409);
    expect(lateStart.type).toMatch(/application\/json/);

    // Not the student, not an instructor from another assignment, and not without saying how it went.
    expect((await post(sid.cy, url, { prompt, outcome: 'explained' })).status).toBe(403);
    expect((await post(sid.other, url, { prompt, outcome: 'explained' })).status).toBe(403);
    expect((await post(sid.prof, url, { prompt, outcome: 'brilliantly' })).status).toBe(400);
    expect((await post(sid.prof, url, { prompt: '   ', outcome: 'explained' })).status).toBe(400);
    expect((await post(sid.prof, url, { prompt, outcome: 'explained', note: 7 })).status).toBe(400);

    // After hand-in the instructor can still mark it; the later mark is the one that stands, and both stay in the log.
    const second = await post(sid.prof, url, { prompt, outcome: 'explained' });
    expect(second.status).toBe(200);
    expect(second.json.events[0]).toMatchObject({ actor: 'instructor', body: { type: 'defence.recorded', outcome: 'explained' } });
    expect(second.json.events[0].body.note).toBeUndefined();
    const state = ev.loadState(treeId);
    expect(state.submitted).not.toBeNull();
    expect(state.defence.map((m) => m.outcome)).toEqual(['with-help', 'explained']);
    expect(ev.verifyChain(treeId).ok).toBe(true);
  });

  it('a handed-in sheet joins the read list: three questions, and the student is told why', async () => {
    const look = hasLook(ev.loadState(treeId), ev.loadEvents(treeId), settingsNow());
    const why = look ? 'flag' : 'draw';
    const dee = dbm.listTreeRows('a_help').find((t) => t.id !== treeId)!;

    // The roster: one mark, which does not say why. The sheet itself — to its instructor and to its student — does.
    const rows = ((await call(sid.prof, 'GET', '/api/assignments/a_help/orchard')).json as OrchardResponse).rows;
    const cy = rows.find((x) => x.meta.id === treeId)!;
    expect(cy.read).toBe(true);
    expect(cy.defenceToAsk).toBe(3);
    expect(Object.keys(cy)).not.toContain('readReason');
    expect(rows.find((x) => x.meta.id === dee.id)).toMatchObject({ read: false });
    expect((await call(sid.prof, 'GET', `/api/trees/${treeId}`)).json.read).toBe(why);
    expect((await call(sid.cy, 'GET', `/api/trees/${treeId}`)).json.read).toBe(why);
    expect((await call(sid.prof, 'GET', `/api/trees/${dee.id}`)).json.read).toBeNull();      // not handed in

    // With the draw turned off only a flag puts a sheet on the list; reading every sheet puts every one on it.
    const url = '/api/assignments/a_help/settings';
    const before = settingsNow().readOneIn;
    expect(before).toBe(10);
    expect((await call(sid.prof, 'PUT', url, { readOneIn: 0 })).json.assignment.settings.readOneIn).toBe(0);
    expect((await call(sid.cy, 'GET', `/api/trees/${treeId}`)).json.read).toBe(look ? 'flag' : null);
    expect((await call(sid.prof, 'PUT', url, { readOneIn: 1 })).status).toBe(200);
    expect((await call(sid.cy, 'GET', `/api/trees/${treeId}`)).json.read).toBe(why);
    for (const readOneIn of [-1, 1001, 2.5, 'some', '', null, true]) {
      const bad = await call(sid.prof, 'PUT', url, { readOneIn });
      expect(bad.status).toBe(400);
      expect(bad.json.error).toBe('How many sheets to draw one from needs to be a whole number from 0 to 1000 (0 draws none, 1 reads every sheet).');
    }
    expect(settingsNow().readOneIn).toBe(1);                                                  // a refused change changes nothing
    expect((await call(sid.cy, 'PUT', url, { readOneIn: 5 })).status).toBe(403);
    expect((await call(sid.prof, 'PUT', url, { readOneIn: before })).json.assignment.settings.readOneIn).toBe(before);

    // The record export, which is for people, says so; nothing an agent reads does.
    const state = ev.loadState(treeId);
    const { exportFiles } = await import('../shared/exporters/index');
    const record = exportFiles('record', state, ev.loadEvents(treeId), dbm.getAssignment('a_help')!, { read: why });
    expect(record['record/RECORD.md']).toContain('To be read closely: yes');
    for (const target of ['markdown', 'speckit', 'kiro'] as const) {
      const files = exportFiles(target, state, ev.loadEvents(treeId), dbm.getAssignment('a_help')!, { read: why });
      for (const body of Object.values(files)) expect(body).not.toMatch(/read closely|drawn at random/i);
    }
  });

  it('a grade counts the defence line in its score and its maximum', async () => {
    const url = `/api/trees/${treeId}/grade`;
    const state = ev.loadState(treeId);
    const checks = inst.gradeTotals(runChecks(state, state.tip, settingsNow()));
    expect(inst.gradeTotals(runChecks(state, state.tip, settingsNow()), {}, { points: 7, max: 10 })).toEqual({ score: checks.score + 7, max: checks.max + 10 });
    expect(checks.max + 10).toBe(maxPointsFor(settingsNow()));

    expect((await post(sid.cy, url, { overrides: {}, comment: '', gradingSeconds: 1, defencePoints: 10 })).status).toBe(403);
    const r = await post(sid.prof, url, { overrides: {}, comment: 'Explained the start well', gradingSeconds: 40, defencePoints: 7 });
    expect(r.status).toBe(200);
    const grade = r.json.grade as Grade;
    expect(grade.defence).toEqual({ points: 7, max: 10 });
    expect(grade.max).toBe(checks.max + 10);
    expect(grade.score).toBe(checks.score + 7);
    expect(dbm.getGrade(treeId)).toMatchObject({ score: checks.score + 7, max: checks.max + 10, defence: { points: 7, max: 10 } });
    expect(ev.treeMeta(treeId).grade?.defence).toEqual({ points: 7, max: 10 });

    // Clamped to the line, and a whole number; left out, the mark already given stands.
    const marks: [unknown, number][] = [[99, 10], [-3, 0], [6.6, 7], ['4', 4]];
    for (const [sent, kept] of marks) {
      const g = (await post(sid.prof, url, { overrides: {}, comment: '', gradingSeconds: 1, defencePoints: sent })).json.grade as Grade;
      expect(g.defence).toEqual({ points: kept, max: 10 });
      expect(g.score).toBe(checks.score + kept);
      expect(g.max).toBe(checks.max + 10);
    }
    const again = (await post(sid.prof, url, { overrides: { 's2.problem': { pass: false } }, comment: '', gradingSeconds: 1 })).json.grade as Grade;
    expect(again.defence).toEqual({ points: 4, max: 10 });
    expect(again.score).toBe(checks.score - 5 + 4);
    expect((await post(sid.prof, url, { overrides: {}, comment: '', gradingSeconds: 1, defencePoints: 'plenty' })).status).toBe(400);

    // An assignment without the line: whatever is sent is ignored, and the grade is the checks alone.
    const rota = dbm.getTreeFor('a_rota', 'u_ada')!;
    const plain = await post(sid.other, `/api/trees/${rota.id}/grade`, { overrides: {}, comment: '', gradingSeconds: 1, defencePoints: 9 });
    expect(plain.status).toBe(200);
    const rotaState = ev.loadState(rota.id);
    expect(plain.json.grade.defence).toBeUndefined();
    expect(plain.json.grade).toMatchObject(inst.gradeTotals(runChecks(rotaState, rotaState.tip, dbm.getAssignment('a_rota')!.settings)));
  });

  it('settings round-trip the help switches, the defence line and each stage\'s starter', async () => {
    const url = '/api/assignments/a_help/settings';
    expect((await call(sid.cy, 'PUT', url, { defencePoints: 50 })).status).toBe(403);

    const sent = {
      // `scribe` is what an older settings page still sends: there is no such switch any more — speaking is the student's
      ai: { stages: { 2: { starter: true, scribe: false }, 4: { starter: false, skeptic: false } } },
      help: { questions: false, examples: true, extra: [{ kind: 'feature', text: '  See who is on shift today  ' }] },
      defencePoints: 15,
    };
    const r = await call(sid.prof, 'PUT', url, sent);
    expect(r.status).toBe(200);
    const saved = (r.json.assignment as Assignment).settings;
    expect(saved.help).toEqual({ questions: false, examples: true, extra: [{ kind: 'feature', text: 'See who is on shift today' }] });
    expect(saved.defencePoints).toBe(15);
    expect([1, 2, 3, 4, 5, 6].map((n) => saved.ai.stages[n as 1].starter)).toEqual([false, true, true, false, true, true]);
    expect(saved.ai.stages[4]).toEqual({ skeptic: false, sketcher: true, starter: false });
    expect(saved.ai.stages[2]).toEqual({ skeptic: true, sketcher: true, starter: true });
    expect(r.json.assignment.maxPoints).toBe(115);
    expect(r.json.assignment.maxPoints).toBe(maxPointsFor(saved));
    expect(dbm.getAssignment('a_help')!.settings).toEqual(saved);                       // what was stored is what is read back

    // Left out, everything keeps its value; a part of `help` sent alone changes only that part.
    const kept = await call(sid.prof, 'PUT', url, { help: { questions: true } });
    expect(kept.status).toBe(200);
    expect(kept.json.assignment.settings).toEqual({ ...saved, help: { ...saved.help, questions: true } });
    expect(kept.json.assignment.maxPoints).toBe(115);

    // Malformed help answers with the sentence from checkHelp; a malformed defence line with one of its own.
    const current = dbm.getAssignment('a_help')!.settings;
    const badHelp: unknown[] = [
      'on',
      null,
      [],
      { questions: 'yes', examples: true, extra: [] },
      { questions: true, examples: true, extra: 'mine' },
      { questions: true, examples: true, extra: [{ kind: 'tradeoff', text: 'A cost' }] },
      { questions: true, examples: true, extra: [{ kind: 'feature', text: '   ' }] },
      { questions: true, examples: true, extra: Array.from({ length: 21 }, () => ({ kind: 'feature', text: 'One more' })) },
    ];
    for (const help of badHelp) {
      const sentence = checkHelp(help);
      expect(sentence).toBeTruthy();
      const bad = await call(sid.prof, 'PUT', url, { help });
      expect(bad.status).toBe(400);
      expect(bad.json.error).toBe(sentence);
      expect(thrown(() => inst.readSettings({ help }, current)).message).toBe(sentence);
    }
    for (const defencePoints of [-1, 101, 2.5, 'lots', '', null, true]) {
      const bad = await call(sid.prof, 'PUT', url, { defencePoints });
      expect(bad.status).toBe(400);
      expect(bad.json.error).toBe('Points for the defence need to be a whole number from 0 to 100.');
    }
    expect(dbm.getAssignment('a_help')!.settings).toEqual(kept.json.assignment.settings);   // a refused change changes nothing

    // Settings stored before any of this existed read with the defaults, and saving them fills the new fields in.
    const { help: _h, defencePoints: _d, readOneIn: _r, ...older } = defaultSettings();
    const stages = Object.fromEntries(Object.entries(older.ai.stages).map(([k, v]) => [k, { scribe: true, skeptic: v.skeptic, sketcher: v.sketcher }]));
    const read = inst.readSettings({}, { ...older, ai: { enabled: true, stages } } as unknown as AssignmentSettings);
    expect(read.help).toEqual({ questions: true, examples: true, extra: [] });
    expect(read.defencePoints).toBe(0);
    expect(read.readOneIn).toBe(10);
    expect([1, 2, 3, 4, 5, 6].map((n) => read.ai.stages[n as 1].starter)).toEqual([false, false, true, true, true, true]);
    expect(maxPointsFor(read)).toBe(100);
  });
});

describe('what the starter wrote, as it goes on the page', () => {
  type Help = typeof import('./help');
  let h: Help;
  beforeAll(async () => { h = await import('./help'); });

  it('is plain text, one or two sentences, at most 280 characters', () => {
    expect(h.tidyIdea('  "Show a countdown at the stop. It updates every minute. And a third thing."  '))
      .toBe('Show a countdown at the stop. It updates every minute.');
    expect(h.tidyIdea('- **A board** at the stop\nthat says `wait` or walk')).toBe('A board at the stop that says wait or walk');
    expect(h.tidyIdea('Here is an idea: Text the stop number to a bot.')).toBe('Text the stop number to a bot.');
    expect(h.tidyIdea('Show the times, e.g. the next three buses. Riders pick one. Then more.'))
      .toBe('Show the times, e.g. the next three buses. Riders pick one.');
    expect(h.tidyIdea('Read rota.csv when it starts, version 2.5 or later. Write it back.')).toBe('Read rota.csv when it starts, version 2.5 or later. Write it back.');
    expect(h.tidyIdea('Riders see "wait" or "walk"')).toBe('Riders see "wait" or "walk"');
    // Quotation marks around the whole idea come off; the student's own words quoted inside it stay.
    expect(h.tidyIdea('“Text the stop number to a bot.”')).toBe('Text the stop number to a bot.');
    expect(h.tidyIdea("'Text the stop number to a bot.'")).toBe('Text the stop number to a bot.');
    expect(h.tidyIdea('“Swap a shift” could be done from a phone. Nothing else changes.')).toBe('“Swap a shift” could be done from a phone. Nothing else changes.');
    expect(h.tidyIdea('Keep what they already do — “screenshot the chat” — and add one command.')).toBe('Keep what they already do — “screenshot the chat” — and add one command.');

    const long = h.tidyIdea(Array.from({ length: 80 }, (_, i) => `word${i}`).join(' '));
    expect(long.length).toBeLessThanOrEqual(280);
    expect(long.endsWith('…')).toBe(true);
    const twoLong = h.tidyIdea(`${'A short first sentence.'} ${'and '.repeat(80)}more.`);
    expect(twoLong.length).toBeLessThanOrEqual(280);

    for (const nothing of ['', '   ', 'Ok.', '"', '**']) expect(h.tidyIdea(nothing)).toBe('');
  });

  it('never takes back what it has already shown while the idea is still arriving', () => {
    const raws = [
      '"Show a **countdown** board at the stop. It updates each minute." And a third.',
      'A page per stop that says wait or walk, e.g. on a phone. Riders open it at the stop. Nothing else.',
      'Riders see "wait" or "walk"',
      '“Swap a shift” could be done from a phone. Nothing else changes.',
      'Keep what they already do — “screenshot the chat” — and add one command. It shows where things stand.',
      '1. __Show__ the next three buses, soonest first. Riders pick one.',
    ];
    for (const raw of raws) {
      const whole = h.tidyIdea(raw);
      for (let n = 0; n <= raw.length; n++) expect(whole.startsWith(h.tidyIdea(raw.slice(0, n), true))).toBe(true);
    }
  });

  it('names the mark an idea grew from: the most words shared, the earlier page first', () => {
    const row = dbm.getTreeFor('a_help', 'u_cy')!;
    const state = ev.loadState(row.id);
    expect(h.grewFrom(state, state.tip, 3, 'A sign at the stop tells riders whether to wait or walk, so the evening arrival times stop mattering.')).toBe('h_pr');
    expect(h.grewFrom(state, state.tip, 3, 'Something for Mira and her 9am lab across town')).toBe('h_p1');
    expect(h.grewFrom(state, state.tip, 1, 'Riders cannot tell whether to wait or walk')).toBeUndefined();   // only what the starter was shown
    expect(h.grewFrom(state, state.tip, 3, 'Zebras quietly juggle xylophones')).toBeUndefined();
  });
});
