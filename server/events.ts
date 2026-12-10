/**
 * Grove — the append-only, hash-chained record (CLAUDE.md §5, invariant 7).
 * State is always replay(events). The server sets seq, at and actor; clients never do.
 */
import { createHash } from 'node:crypto';
import { db, getAssignment, getGrade, getTreeFor, getTreeRow, getUser, insertTreeRow, updateTreeRow, type TreeRow } from './db';
import { canonicalJson } from '../shared/canonical';
import { newId } from '../shared/ids';
import { apply, emptyTree, replay, validate } from '../shared/reducer';
import { STUDENT_EVENT_TYPES } from '../shared/types';
import type { Actor, GroveEvent, GroveEventBody, TreeMeta, TreeState, VerifyResponse } from '../shared/types';

export class GroveError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GroveError';
    this.status = status;
  }
}

type Row = Record<string, any>;
type Entry = { events: GroveEvent[]; state: TreeState };

/** treeId → everything replayed so far. Checked against the row count on every read, so it can never serve a stale chain. */
const cache = new Map<string, Entry>();

export function hashEvent(prev: string, e: { treeId: string; seq: number; at: string; actor: Actor; body: GroveEventBody }): string {
  const payload = canonicalJson({ treeId: e.treeId, seq: e.seq, at: e.at, actor: e.actor, body: e.body });
  return createHash('sha256').update(prev + '\n' + payload).digest('hex');
}

function readRows(treeId: string): GroveEvent[] {
  const rows = db.prepare('SELECT treeId, seq, at, actor, body, prev, hash FROM events WHERE treeId = ? ORDER BY seq').all(treeId) as Row[];
  return rows.map((r) => ({
    treeId: r.treeId, seq: Number(r.seq), at: r.at, actor: r.actor as Actor,
    body: JSON.parse(r.body) as GroveEventBody, prev: r.prev, hash: r.hash,
  }));
}

function replayAll(treeId: string, events: GroveEvent[]): TreeState {
  return events.length ? replay(events) : emptyTree(treeId);
}

function entry(treeId: string): Entry {
  const n = Number((db.prepare('SELECT COUNT(*) AS n FROM events WHERE treeId = ?').get(treeId) as Row | undefined)?.n ?? 0);
  let c = cache.get(treeId);
  if (!c || c.events.length !== n) {
    const events = readRows(treeId);
    c = { events, state: replayAll(treeId, events) };
    cache.set(treeId, c);
  }
  return c;
}

export function loadEvents(treeId: string): GroveEvent[] {
  return entry(treeId).events.slice();
}

export function loadState(treeId: string): TreeState {
  return entry(treeId).state;
}

function normaliseAt(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) throw new GroveError(400, `"${at}" is not a time.`);
  return d.toISOString();
}

function isConstraint(err: unknown): boolean {
  const e = err as { code?: string; errcode?: number; message?: string } | null;
  return !!e && (e.code === 'ERR_SQLITE_ERROR') && /constraint|UNIQUE|locked|busy/i.test(String(e.message ?? ''));
}

/**
 * Append bodies to a tree's record. Atomic: either every body lands or none does.
 * `o.at` is for the seed only (one time for all, or one per body); times never run backwards.
 */
export function appendEvents(treeId: string, actor: Actor, bodies: GroveEventBody[], o?: { at?: string | string[] }): GroveEvent[] {
  if (!Array.isArray(bodies) || bodies.length === 0) throw new GroveError(400, 'There was nothing to save.');
  if (!getTreeRow(treeId)) throw new GroveError(404, 'That tree does not exist.');

  const own = !db.isTransaction;
  if (own) db.exec('BEGIN IMMEDIATE');
  try {
    const current = entry(treeId);
    const events = current.events.slice();
    let state = current.state;
    const out: GroveEvent[] = [];
    let title: string | undefined;
    let submittedAt: string | null | undefined;
    const insert = db.prepare('INSERT INTO events (treeId, seq, at, actor, body, prev, hash) VALUES (?, ?, ?, ?, ?, ?, ?)');

    for (let i = 0; i < bodies.length; i++) {
      if (!bodies[i] || typeof bodies[i] !== 'object' || typeof (bodies[i] as { type?: unknown }).type !== 'string') {
        throw new GroveError(400, 'That step could not be read.');
      }
      // Round-trip through JSON so what we hash is exactly what we store.
      const body = JSON.parse(JSON.stringify(bodies[i])) as GroveEventBody;
      const problem = validate(state, body, actor);
      if (problem) throw new GroveError(state.submitted ? 409 : 400, problem);

      const last = events[events.length - 1];
      const seq = events.length + 1;
      const prev = last ? last.hash : '';
      const given = Array.isArray(o?.at) ? o.at[i] ?? o.at[o.at.length - 1] : o?.at;
      let at = given ? normaliseAt(given) : new Date().toISOString();
      if (last && at < last.at) at = last.at;

      const hash = hashEvent(prev, { treeId, seq, at, actor, body });
      const e: GroveEvent = { treeId, seq, at, actor, body, prev, hash };
      insert.run(treeId, seq, at, actor, JSON.stringify(body), prev, hash);
      state = apply(state, e);
      events.push(e);
      out.push(e);

      if (body.type === 'tree.planted' || body.type === 'tree.titled') title = body.title;
      if (body.type === 'tree.submitted') submittedAt = at;
      if (body.type === 'tree.reopened') submittedAt = null;
    }

    if (title !== undefined) updateTreeRow(treeId, { title });
    if (submittedAt !== undefined) updateTreeRow(treeId, { submittedAt });
    if (own) db.exec('COMMIT');
    cache.set(treeId, { events, state });
    return out;
  } catch (err) {
    if (own) {
      try { db.exec('ROLLBACK'); } catch { /* nothing to roll back */ }
    }
    cache.delete(treeId);
    if (err instanceof GroveError) throw err;
    if (isConstraint(err)) throw new GroveError(409, 'The record moved on while that was being saved. Reload the page and try again.');
    throw err;
  }
}

/** Students may post only STUDENT_EVENT_TYPES; everything else is produced server-side. Throws GroveError(400|403). */
export function assertStudentBodies(bodies: unknown): GroveEventBody[] {
  if (!Array.isArray(bodies) || bodies.length === 0) throw new GroveError(400, 'There was nothing to save.');
  if (bodies.length > 200) throw new GroveError(400, 'That is too many steps to save at once.');
  for (const b of bodies) {
    const type = b && typeof b === 'object' ? (b as { type?: unknown }).type : undefined;
    if (typeof type !== 'string') throw new GroveError(400, 'That step could not be read.');
    if (!(STUDENT_EVENT_TYPES as string[]).includes(type)) {
      throw new GroveError(403, `"${type}" is not something you can add to the record yourself.`);
    }
  }
  return bodies as GroveEventBody[];
}

/** Recompute every hash and every prev link straight from the rows on disk (never from the cache). */
export function verifyChain(treeId: string): VerifyResponse {
  const row = getTreeRow(treeId);
  if (!row) throw new GroveError(404, 'That tree does not exist.');
  const rows = db.prepare('SELECT treeId, seq, at, actor, body, prev, hash FROM events WHERE treeId = ? ORDER BY seq').all(treeId) as Row[];

  let brokenAtSeq: number | undefined;
  let prev = '';
  const events: GroveEvent[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const seq = Number(r.seq);
    let body: GroveEventBody | null = null;
    try { body = JSON.parse(r.body) as GroveEventBody; } catch { body = null; }
    const sound =
      body !== null &&
      seq === i + 1 &&
      r.prev === prev &&
      r.hash === hashEvent(prev, { treeId: r.treeId, seq, at: r.at, actor: r.actor as Actor, body });
    if (!sound && brokenAtSeq === undefined) brokenAtSeq = seq;
    if (body !== null) events.push({ treeId: r.treeId, seq, at: r.at, actor: r.actor as Actor, body, prev: r.prev, hash: r.hash });
    prev = r.hash;
  }

  const out: VerifyResponse = {
    ok: brokenAtSeq === undefined,
    count: rows.length,
    headHash: rows.length ? String(rows[rows.length - 1].hash) : '',
  };
  if (brokenAtSeq !== undefined) out.brokenAtSeq = brokenAtSeq;

  let submitted: TreeState['submitted'] = null;
  try { submitted = replayAll(treeId, events).submitted; } catch { submitted = null; }
  if (submitted?.headHash) out.submittedHeadHash = submitted.headHash;
  if (row.lmsAnchorHash) out.lmsAnchoredHash = row.lmsAnchorHash;
  if (out.submittedHeadHash && out.lmsAnchoredHash) out.anchoredMatches = out.submittedHeadHash === out.lmsAnchoredHash;
  return out;
}

/**
 * Create a student's tree for an assignment (one per student per assignment). In one transaction it records
 * `tree.planted` with the assignment's project type, then one `card.given` (actor `instructor`) per mark given
 * with the assignment, in the order the assignment lists them (CLAUDE.md §4.5, §4.6). An assignment that is
 * missing plants a plain app tree with nothing given.
 */
export function plantTree(assignmentId: string, studentId: string, title: string = 'Untitled idea', o?: { at?: string }): TreeRow {
  const existing = getTreeFor(assignmentId, studentId);
  if (existing) return existing;

  const settings = getAssignment(assignmentId)?.settings;
  const project = settings?.project ?? 'app';
  const given = settings?.given ?? [];

  const id = newId('t_');
  const createdAt = o?.at ? normaliseAt(o.at) : new Date().toISOString();
  const when = o?.at ? { at: o.at } : undefined;
  const own = !db.isTransaction;
  if (own) db.exec('BEGIN IMMEDIATE');
  try {
    insertTreeRow({ id, assignmentId, studentId, title, createdAt, submittedAt: null, lmsAnchorHash: null });
    appendEvents(id, 'system', [{ type: 'tree.planted', title, trunkId: newId('b_'), trunkName: 'Trunk', project }], when);
    if (given.length) {
      // Planted, not live: the sheet keeps these marks whatever the assignment says later.
      const marks: GroveEventBody[] = given.map((g) => ({
        type: 'card.given', card: { id: g.id, stage: g.stage, kind: g.kind, text: g.text },
      }));
      appendEvents(id, 'instructor', marks, when);
    }
    if (own) db.exec('COMMIT');
  } catch (err) {
    if (own) {
      try { db.exec('ROLLBACK'); } catch { /* nothing to roll back */ }
    }
    cache.delete(id);
    if (!(err instanceof GroveError) && isConstraint(err)) {
      const raced = getTreeFor(assignmentId, studentId);
      if (raced) return raced;
    }
    throw err;
  }
  return getTreeRow(id)!;
}

export function treeMeta(treeId: string): TreeMeta {
  const row = getTreeRow(treeId);
  if (!row) throw new GroveError(404, 'That tree does not exist.');
  const { events } = entry(treeId);
  return {
    id: row.id,
    assignmentId: row.assignmentId,
    studentId: row.studentId,
    studentName: getUser(row.studentId)?.name ?? 'Unknown student',
    title: row.title,
    createdAt: row.createdAt,
    submittedAt: row.submittedAt,
    eventCount: events.length,
    headHash: events.length ? events[events.length - 1].hash : '',
    grade: getGrade(treeId),
  };
}
