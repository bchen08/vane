/**
 * Grove — sessions. Cookie `grove_sid` (httpOnly, sameSite lax) → sessions table.
 */
import { randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, getTreeRow, getUser, type TreeRow } from './db';
import { GroveError } from './events';
import type { Role, User } from '../shared/types';

export type Session = {
  userId: string;
  role: Role;
  assignmentId: string | null;
  via: 'lti' | 'dev';
  ags?: { lineitem: string; scope: string[] };
  returnUrl?: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: Session;
      user?: User;
    }
  }
}

export const COOKIE = 'grove_sid';
const NOT_SIGNED_IN = 'Not signed in. Open Grove from your course.';

export function startSession(res: Response, s: Session): void {
  const id = randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (id, json, createdAt) VALUES (?, ?, ?)').run(id, JSON.stringify(s), new Date().toISOString());
  res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/' });
}

/** The session behind this request's cookie, if any. Does not send a response. */
export function readSession(req: Request): { session: Session; user: User } | null {
  const sid = (req as Request & { cookies?: Record<string, unknown> }).cookies?.[COOKIE];
  if (typeof sid !== 'string' || !/^[0-9a-f]{48}$/.test(sid)) return null;
  const row = db.prepare('SELECT json FROM sessions WHERE id = ?').get(sid) as { json?: string } | undefined;
  if (!row?.json) return null;
  let session: Session;
  try { session = JSON.parse(row.json) as Session; } catch { return null; }
  const user = getUser(session.userId);
  if (!user) return null;
  return { session, user };
}

export function endSession(req: Request, res: Response): void {
  const sid = (req as Request & { cookies?: Record<string, unknown> }).cookies?.[COOKIE];
  if (typeof sid === 'string') db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', path: '/' });
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  const found = readSession(req);
  if (!found) {
    res.status(401).json({ error: NOT_SIGNED_IN });
    return;
  }
  req.session = found.session;
  req.user = found.user;
  next();
}

export function requireInstructor(req: Request, res: Response, next: NextFunction): void {
  const found = readSession(req);
  if (!found) {
    res.status(401).json({ error: NOT_SIGNED_IN });
    return;
  }
  if (found.user.role !== 'instructor' || found.session.role !== 'instructor') {
    res.status(403).json({ error: 'That page is for the instructor.' });
    return;
  }
  req.session = found.session;
  req.user = found.user;
  next();
}

function whoIs(req: Request): User {
  if (req.user) return req.user;
  const found = readSession(req);
  if (!found) throw new GroveError(401, NOT_SIGNED_IN);
  req.session = found.session;
  req.user = found.user;
  return found.user;
}

/** Instructors may read any tree; students only their own. */
export function assertCanRead(req: Request, treeId: string): TreeRow {
  const user = whoIs(req);
  const row = getTreeRow(treeId);
  if (!row) throw new GroveError(404, 'That tree does not exist.');
  if (user.role === 'instructor' && req.session?.role === 'instructor') {
    // An instructor's session comes from one assignment's launch; it does not reach into another course.
    if (req.session.assignmentId && row.assignmentId !== req.session.assignmentId) {
      throw new GroveError(403, 'That tree belongs to another assignment.');
    }
    return row;
  }
  if (row.studentId !== user.id) throw new GroveError(403, 'That tree belongs to someone else.');
  return row;
}

/** Only the student who owns the tree may write on it. */
export function assertCanWrite(req: Request, treeId: string): TreeRow {
  const user = whoIs(req);
  const row = getTreeRow(treeId);
  if (!row) throw new GroveError(404, 'That tree does not exist.');
  if (row.studentId !== user.id) {
    throw new GroveError(403, user.role === 'instructor' ? 'Only the student can write on their sheet.' : 'That tree belongs to someone else.');
  }
  return row;
}
