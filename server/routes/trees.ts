/**
 * Grove — who am I, the dev door, reading a tree, writing steps, handing in, verifying the chain.
 */
import { Router } from 'express';
import type { Request } from 'express';
import { assertCanRead, assertCanWrite, endSession, requireUser, startSession } from '../auth';
import { claudeStatus } from '../claude';
import { getAssignment, getTreeFor, getUser, listAssignments, listUsers, updateTreeRow } from '../db';
import { appendEvents, assertStudentBodies, GroveError, loadEvents, loadState, plantTree, treeMeta, verifyChain } from '../events';
import { publishScore } from '../lti';
import { readReasonOf } from '../readlist';
import type { AppendResponse, MeResponse, TreeResponse } from '../../shared/types';

export const treesRouter = Router();

/** Which agent answers now, and — when it is the built-in offline one — why (no key, set to offline, key refused). */
function agent(): MeResponse['ai'] {
  try { return claudeStatus(); } catch { return { engine: 'offline' }; }
}

// ───────────────────────── me ─────────────────────────
treesRouter.get('/api/me', requireUser, (req, res) => {
  const session = req.session!;
  const user = req.user!;
  const assignment = session.assignmentId ? getAssignment(session.assignmentId) : null;
  let treeId: string | null = null;
  if (user.role === 'student' && assignment) {
    treeId = (getTreeFor(assignment.id, user.id) ?? plantTree(assignment.id, user.id)).id;
  }
  const launch: MeResponse['launch'] = { via: session.via };
  if (session.returnUrl) launch.returnUrl = session.returnUrl;
  const me: MeResponse = { user, assignment, treeId, ai: agent(), launch };
  res.json(me);
});

// ───────────────────────── the dev door (local development only) ─────────────────────────
function devDoorOpen(req: Request): boolean {
  if (process.env.GROVE_DEV_LOGIN === '0') return false;
  const from = req.socket.remoteAddress ?? '';
  return from === '127.0.0.1' || from === '::1' || from === '::ffff:127.0.0.1';
}

treesRouter.get('/api/dev/login', (req, res) => {
  if (!devDoorOpen(req)) throw new GroveError(404, 'The dev door is closed. Open Grove from your course.');
  const user = getUser(String(req.query.user ?? ''));
  if (!user) throw new GroveError(404, 'There is no one here by that name.');
  const wanted = typeof req.query.assignment === 'string' ? req.query.assignment : '';
  const assignment = wanted ? getAssignment(wanted) : listAssignments()[0] ?? null;
  if (wanted && !assignment) throw new GroveError(404, 'That assignment does not exist.');
  startSession(res, { userId: user.id, role: user.role, assignmentId: assignment?.id ?? null, via: 'dev' });
  res.redirect('/');
});

treesRouter.get('/api/dev/people', (req, res) => {
  if (!devDoorOpen(req)) throw new GroveError(404, 'The dev door is closed. Open Grove from your course.');
  res.json({ users: listUsers(), assignments: listAssignments() });
});

treesRouter.post('/api/logout', (req, res) => {
  endSession(req, res);
  res.json({ ok: true });
});

// ───────────────────────── a tree ─────────────────────────
treesRouter.get('/api/trees/:id', requireUser, (req, res) => {
  const id = String(req.params.id);
  const row = assertCanRead(req, id);
  const assignment = getAssignment(row.assignmentId);
  if (!assignment) throw new GroveError(404, 'The assignment this tree belongs to is gone.');
  const state = loadState(id);
  const out: TreeResponse = {
    meta: treeMeta(id),
    assignment,
    events: loadEvents(id),
    canWrite: row.studentId === req.user!.id && !state.submitted,
    // Once handed in: whether the sheet is one to be read closely, and why. The student sees it too (invariant 10).
    read: readReasonOf(assignment, id, row.submittedAt),
  };
  res.json(out);
});

treesRouter.post('/api/trees/:id/events', requireUser, (req, res) => {
  const id = String(req.params.id);
  assertCanWrite(req, id);
  const bodies = assertStudentBodies(req.body?.bodies);
  const out: AppendResponse = { events: appendEvents(id, 'student', bodies) };
  res.json(out);
});

// ───────────────────────── hand in (anchors the head hash in the LMS) ─────────────────────────
treesRouter.post('/api/trees/:id/submit', requireUser, async (req, res) => {
  const id = String(req.params.id);
  const row = assertCanWrite(req, id);
  const assignment = getAssignment(row.assignmentId);
  if (!assignment) throw new GroveError(404, 'The assignment this tree belongs to is gone.');

  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 2000) : '';
  const events = appendEvents(id, 'student', [note ? { type: 'tree.submitted', note } : { type: 'tree.submitted' }]);
  const submittedEvent = events[events.length - 1];
  const state = loadState(id);
  const headHash = state.submitted?.headHash || submittedEvent.hash;
  const count = loadEvents(id).length;
  updateTreeRow(id, { submittedAt: state.submitted?.at ?? submittedEvent.at });

  // The hand-in stands whether or not the LMS answers.
  let passback: { ok: boolean; detail: string };
  try {
    passback = await publishScore({
      treeId: id,
      userId: row.studentId,
      scoreMaximum: assignment.maxPoints,
      activityProgress: 'Submitted',
      gradingProgress: 'PendingManual',
      comment: `grove-head:${headHash} events:${count}`,
    });
  } catch (err) {
    passback = { ok: false, detail: err instanceof Error ? err.message : 'The LMS could not be reached.' };
  }
  if (passback.ok) updateTreeRow(id, { lmsAnchorHash: headHash });

  const out: AppendResponse & { passback: { ok: boolean; detail: string } } = { events, passback };
  res.json(out);
});

treesRouter.get('/api/trees/:id/verify', requireUser, (req, res) => {
  const id = String(req.params.id);
  assertCanRead(req, id);
  res.json(verifyChain(id));
});
