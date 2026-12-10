/**
 * Grove — the one SQLite file. Owns: users, assignments, trees, events, grades, sessions, kv, feedback.
 * Other server modules create their own tables with CREATE TABLE IF NOT EXISTS at import.
 */
// The database path may be written in the project's .env: read it before the path is (a no-op under tests).
import './env';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { normalizeSettings } from '../shared/checks';
import type { Assignment, Grade, PilotFeedback, User } from '../shared/types';

const file = process.env.GROVE_DB ?? 'data/grove.db';
if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });

export const db: DatabaseSync = new DatabaseSync(file);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA synchronous = NORMAL');
db.exec('PRAGMA busy_timeout = 5000');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY, courseId TEXT NOT NULL, courseTitle TEXT NOT NULL, title TEXT NOT NULL,
    brief TEXT NOT NULL, settings TEXT NOT NULL, maxPoints REAL NOT NULL, dueAt TEXT
  );
  CREATE TABLE IF NOT EXISTS trees (
    id TEXT PRIMARY KEY, assignmentId TEXT NOT NULL, studentId TEXT NOT NULL, title TEXT NOT NULL,
    createdAt TEXT NOT NULL, submittedAt TEXT, lmsAnchorHash TEXT,
    UNIQUE (assignmentId, studentId)
  );
  CREATE TABLE IF NOT EXISTS events (
    treeId TEXT NOT NULL, seq INTEGER NOT NULL, at TEXT NOT NULL, actor TEXT NOT NULL,
    body TEXT NOT NULL, prev TEXT NOT NULL, hash TEXT NOT NULL,
    PRIMARY KEY (treeId, seq)
  );
  CREATE TABLE IF NOT EXISTS grades (treeId TEXT PRIMARY KEY, json TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, json TEXT NOT NULL, createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT, assignmentId TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL
  );
`);

export type TreeRow = {
  id: string;
  assignmentId: string;
  studentId: string;
  title: string;
  createdAt: string;
  submittedAt: string | null;
  lmsAnchorHash: string | null;
};

type Row = Record<string, any>;

// ───────────────────────── users ─────────────────────────
function toUser(r: Row): User {
  return { id: r.id, name: r.name, email: r.email, role: r.role };
}
export function getUser(id: string): User | null {
  const r = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;
  return r ? toUser(r) : null;
}
export function upsertUser(u: User): void {
  db.prepare(
    `INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email, role = excluded.role`,
  ).run(u.id, u.name, u.email ?? '', u.role);
}
export function listUsers(): User[] {
  return (db.prepare('SELECT * FROM users ORDER BY rowid').all() as Row[]).map(toUser);
}

// ───────────────────────── assignments ─────────────────────────
/** Settings as stored may predate project types and given marks: read them as `project:'app'`, `given:[]`. */
function readSettings(json: unknown): Assignment['settings'] {
  let raw: unknown = null;
  try { raw = JSON.parse(String(json ?? '')); } catch { raw = null; }
  return normalizeSettings(raw);
}
function toAssignment(r: Row): Assignment {
  const a: Assignment = {
    id: r.id, courseId: r.courseId, courseTitle: r.courseTitle, title: r.title, brief: r.brief,
    settings: readSettings(r.settings), maxPoints: Number(r.maxPoints),
  };
  if (r.dueAt) a.dueAt = r.dueAt;
  return a;
}
export function getAssignment(id: string): Assignment | null {
  const r = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id) as Row | undefined;
  return r ? toAssignment(r) : null;
}
export function upsertAssignment(a: Assignment): void {
  db.prepare(
    `INSERT INTO assignments (id, courseId, courseTitle, title, brief, settings, maxPoints, dueAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET courseId = excluded.courseId, courseTitle = excluded.courseTitle,
       title = excluded.title, brief = excluded.brief, settings = excluded.settings,
       maxPoints = excluded.maxPoints, dueAt = excluded.dueAt`,
  ).run(a.id, a.courseId, a.courseTitle, a.title, a.brief ?? '', JSON.stringify(a.settings), a.maxPoints, a.dueAt ?? null);
}
export function listAssignments(): Assignment[] {
  return (db.prepare('SELECT * FROM assignments ORDER BY rowid').all() as Row[]).map(toAssignment);
}

// ───────────────────────── trees ─────────────────────────
function toTreeRow(r: Row): TreeRow {
  return {
    id: r.id, assignmentId: r.assignmentId, studentId: r.studentId, title: r.title, createdAt: r.createdAt,
    submittedAt: r.submittedAt ?? null, lmsAnchorHash: r.lmsAnchorHash ?? null,
  };
}
export function getTreeRow(id: string): TreeRow | null {
  const r = db.prepare('SELECT * FROM trees WHERE id = ?').get(id) as Row | undefined;
  return r ? toTreeRow(r) : null;
}
export function getTreeFor(assignmentId: string, studentId: string): TreeRow | null {
  const r = db.prepare('SELECT * FROM trees WHERE assignmentId = ? AND studentId = ?').get(assignmentId, studentId) as Row | undefined;
  return r ? toTreeRow(r) : null;
}
export function listTreeRows(assignmentId: string): TreeRow[] {
  return (db.prepare('SELECT * FROM trees WHERE assignmentId = ? ORDER BY rowid').all(assignmentId) as Row[]).map(toTreeRow);
}
/** Used by plantTree. Throws on the UNIQUE(assignmentId, studentId) constraint. */
export function insertTreeRow(t: TreeRow): void {
  db.prepare(
    'INSERT INTO trees (id, assignmentId, studentId, title, createdAt, submittedAt, lmsAnchorHash) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(t.id, t.assignmentId, t.studentId, t.title, t.createdAt, t.submittedAt ?? null, t.lmsAnchorHash ?? null);
}
const TREE_COLUMNS = ['assignmentId', 'studentId', 'title', 'createdAt', 'submittedAt', 'lmsAnchorHash'] as const;
export function updateTreeRow(id: string, patch: Partial<TreeRow>): void {
  const sets: string[] = [];
  const values: (string | null)[] = [];
  for (const col of TREE_COLUMNS) {
    if (!(col in patch)) continue;
    const v = patch[col];
    if (v === undefined) continue;
    sets.push(`${col} = ?`);
    values.push(v);
  }
  if (!sets.length) return;
  db.prepare(`UPDATE trees SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
}

// ───────────────────────── grades ─────────────────────────
export function getGrade(treeId: string): Grade | null {
  const r = db.prepare('SELECT json FROM grades WHERE treeId = ?').get(treeId) as Row | undefined;
  return r ? (JSON.parse(r.json) as Grade) : null;
}
export function saveGrade(g: Grade): void {
  db.prepare('INSERT INTO grades (treeId, json) VALUES (?, ?) ON CONFLICT(treeId) DO UPDATE SET json = excluded.json')
    .run(g.treeId, JSON.stringify(g));
}

// ───────────────────────── kv ─────────────────────────
export function kvGet(key: string): string | null {
  const r = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as Row | undefined;
  return r ? String(r.value) : null;
}
export function kvSet(key: string, value: string): void {
  db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

// ───────────────────────── feedback (pilot slip) ─────────────────────────
export function addFeedback(f: PilotFeedback, at: string = new Date().toISOString()): void {
  db.prepare('INSERT INTO feedback (assignmentId, json, at) VALUES (?, ?, ?)').run(f.assignmentId, JSON.stringify(f), at);
}
export function listFeedback(assignmentId: string): (PilotFeedback & { at: string })[] {
  const rows = db.prepare('SELECT json, at FROM feedback WHERE assignmentId = ? ORDER BY id').all(assignmentId) as Row[];
  return rows.map((r) => ({ ...(JSON.parse(r.json) as PilotFeedback), at: r.at }));
}
