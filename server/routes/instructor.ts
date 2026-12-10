/**
 * Grove — the instructor's side: the orchard, AI limits and points, the defence, grading with passback,
 * reopening, pilot slips. Checks are deterministic; the instructor decides the grade (no AI anywhere on this path).
 */
import { Router } from 'express';
import { assertCanRead, requireInstructor } from '../auth';
import { addFeedback, getAssignment, getGrade, listFeedback, listTreeRows, listUsers, saveGrade, updateTreeRow, upsertAssignment } from '../db';
import { appendEvents, GroveError, loadEvents, loadState, treeMeta } from '../events';
import { publishScore } from '../lti';
import { readListOf } from '../readlist';
import { checkGiven, checkHelp, DEFENCE_POINTS_LIMIT, maxPointsFor, READ_ONE_IN, READ_ONE_IN_LIMIT, readOneInOf, runChecks, stageReached } from '../../shared/checks';
import { callOrder, defencePlan, sumHelp, summarize } from '../../shared/ledger';
import { LIMITS } from '../../shared/reducer';
import { isProjectType } from '../../shared/stages';
import { isCut, pathTo } from '../../shared/view';
import { STAGE_IDS } from '../../shared/types';
import type {
  AiStagePolicy, Assignment, AssignmentSettings, CheckResult, DefenceOutcome, DefenceRequest, GivenMark, Grade, GradeRequest,
  GroveEventBody, OrchardResponse, OrchardRow, PilotFeedback, ProjectType, ReadReason, StageId,
} from '../../shared/types';

export const instructorRouter = Router();

/** An instructor's session comes from one assignment's launch; it does not reach into another's. */
function assertOwnAssignment(req: { session?: { assignmentId?: string | null } }, assignmentId: string): void {
  const launched = req.session?.assignmentId;
  if (launched && launched !== assignmentId) throw new GroveError(403, 'That assignment belongs to another course.');
}

// ───────────────────────── the orchard ─────────────────────────
function orchardRow(treeId: string, assignment: Assignment, place: number, read: ReadReason | null): OrchardRow {
  const state = loadState(treeId);
  const events = loadEvents(treeId);
  // Checks the brief settles on its own are set aside: they are not the student's, so they are not counted.
  const checks = runChecks(state, state.tip, assignment.settings).filter((c) => !c.given);
  const living = new Set(pathTo(state, state.tip).map((b) => b.id));
  // The tree is drawn from the student's ink; what came printed on the sheet adds no weight to a branch.
  const cards = Object.values(state.cards).filter((c) => c.origin !== 'instructor');
  const shape: OrchardRow['shape'] = state.branchOrder
    .map((id) => state.branches[id])
    .filter(Boolean)
    .map((b) => {
      const ink = cards.filter((c) => c.branchId === b.id && c.state === 'ink');
      return {
        id: b.id,
        parentId: b.parentId,
        fromStage: b.fromStage,
        pruned: isCut(state, b.id),
        onLivingLine: living.has(b.id),
        ink: ink.length,
        ticks: ink.filter((c) => c.tick).length,
      };
    });
  return {
    meta: treeMeta(treeId),
    stageReached: stageReached(state, state.tip),
    checksPassed: checks.filter((c) => c.pass).length,
    checksTotal: checks.length,
    summary: summarize(state, events, { voice: 'student' }),
    // To be read closely, or not. The row says no more than that: not why, and not how many flags (§4.10).
    read: read !== null,
    callOrder: place,
    // One prompt for everyone; three for a sheet to read closely — a flag to look at, or the draw.
    defenceToAsk: defencePlan(state, events, assignment.settings, { drawn: read === 'draw' }).ask.length,
    shape,
  };
}

instructorRouter.get('/api/assignments/:id/orchard', requireInstructor, (req, res) => {
  const assignment = getAssignment(String(req.params.id));
  if (!assignment) throw new GroveError(404, 'That assignment does not exist.');
  assertOwnAssignment(req, assignment.id);
  const treeRows = listTreeRows(assignment.id);
  // Who is called when for the defence: a fixed-seed shuffle of every sheet, so being called first means nothing.
  const order = callOrder(assignment.id, treeRows.map((t) => t.id));
  // Which handed-in sheets are read closely: every one with a flag to look at, and a fixed-seed draw from the rest.
  const toRead = readListOf(assignment);
  const rows: OrchardRow[] = [];
  for (const t of treeRows) {
    try {
      const at = order.indexOf(t.id);
      rows.push(orchardRow(t.id, assignment, at < 0 ? treeRows.length : at + 1, t.submittedAt ? toRead[t.id] ?? null : null));
    } catch (err) {
      console.error(`[grove] could not read tree ${t.id} for the orchard:`, err);
    }
  }
  const started = new Set(treeRows.map((t) => t.studentId));
  const notStarted = listUsers().filter((u) => u.role === 'student' && !started.has(u.id));
  const out: OrchardResponse = { assignment, rows, notStarted, help: sumHelp(rows.map((r) => r.summary.help)) };
  res.json(out);
});

// ───────────────────────── settings (AI limits, points, project type, given marks, help, the defence line) ─────────────────────────
const DEFENCE_POINTS_SENTENCE = `Points for the defence need to be a whole number from 0 to ${DEFENCE_POINTS_LIMIT}.`;
const READ_ONE_IN_SENTENCE = `How many sheets to draw one from needs to be a whole number from 0 to ${READ_ONE_IN_LIMIT} (0 draws none, 1 reads every sheet).`;

/** What the instructor sent, laid over what the assignment has now. A field left out keeps its current value. */
export function readSettings(input: unknown, current: AssignmentSettings): AssignmentSettings {
  if (!input || typeof input !== 'object') throw new GroveError(400, 'Those settings could not be read.');
  const raw = input as Partial<AssignmentSettings>;

  const stages = {} as Record<StageId, AiStagePolicy>;
  for (const s of STAGE_IDS) {
    const was: Partial<AiStagePolicy> = current.ai?.stages?.[s] ?? {};
    const now = (raw.ai?.stages as Record<string, Partial<AiStagePolicy>> | undefined)?.[String(s)] ?? {};
    stages[s] = {
      skeptic: typeof now.skeptic === 'boolean' ? now.skeptic : was.skeptic ?? true,
      sketcher: typeof now.sketcher === 'boolean' ? now.sketcher : was.sketcher ?? true,
      // A start for a stuck student: off on the first two pages unless the instructor says otherwise (§4.7).
      starter: typeof now.starter === 'boolean' ? now.starter : was.starter ?? s >= 3,
    };
  }

  const points: Record<string, number> = { ...(current.points ?? {}) };
  if (raw.points !== undefined) {
    if (!raw.points || typeof raw.points !== 'object') throw new GroveError(400, 'Points need to be numbers.');
    for (const [id, v] of Object.entries(raw.points)) {
      if (!(id in points) && Object.keys(points).length) continue; // only checks that exist
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 1000) throw new GroveError(400, `Points for "${id}" need to be a number from 0 up.`);
      points[id] = n;
    }
  }

  const words = (v: unknown, was: number, lo: number): number => {
    if (v === undefined) return was;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < lo || n > 50) throw new GroveError(400, 'Word counts need to be small whole numbers.');
    return n;
  };

  let project: ProjectType = isProjectType(current.project) ? current.project : 'app';
  if (raw.project !== undefined) {
    if (!isProjectType(raw.project)) throw new GroveError(400, 'Grove does not know that kind of project.');
    project = raw.project;
  }

  let given: GivenMark[] = Array.isArray(current.given) ? current.given : [];
  if (raw.given !== undefined) {
    const problem = checkGiven(raw.given);
    if (problem) throw new GroveError(400, problem);
    given = (raw.given as GivenMark[]).map((g) => ({ id: g.id, stage: g.stage, kind: g.kind, text: g.text.trim() }));
  }

  // The worksheet's own help (rungs 1 and 2). A part left out keeps what it was; the whole is then checked.
  let help: AssignmentSettings['help'] = {
    questions: current.help?.questions ?? true,
    examples: current.help?.examples ?? true,
    extra: Array.isArray(current.help?.extra) ? current.help.extra : [],
  };
  if (raw.help !== undefined) {
    const sent: unknown = raw.help && typeof raw.help === 'object' && !Array.isArray(raw.help) ? { ...help, ...raw.help } : raw.help;
    const problem = checkHelp(sent);
    if (problem) throw new GroveError(400, problem);
    const h = sent as AssignmentSettings['help'];
    help = { questions: h.questions, examples: h.examples, extra: h.extra.map((e) => ({ kind: e.kind, text: e.text.trim() })) };
  }

  let defencePoints = Number.isInteger(current.defencePoints) && current.defencePoints >= 0 ? current.defencePoints : 0;
  if (raw.defencePoints !== undefined) {
    const v: unknown = raw.defencePoints;
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
    if (!Number.isInteger(n) || n < 0 || n > DEFENCE_POINTS_LIMIT) throw new GroveError(400, DEFENCE_POINTS_SENTENCE);
    defencePoints = n;
  }

  // The draw of the read list (§4.10): one sheet in this many; 1 = every sheet, 0 = no draw.
  let readOneIn = current.readOneIn === undefined ? READ_ONE_IN : readOneInOf(current.readOneIn);
  if (raw.readOneIn !== undefined) {
    const v: unknown = raw.readOneIn;
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
    if (!Number.isInteger(n) || n < 0 || n > READ_ONE_IN_LIMIT) throw new GroveError(400, READ_ONE_IN_SENTENCE);
    readOneIn = n;
  }

  return {
    ai: { enabled: typeof raw.ai?.enabled === 'boolean' ? raw.ai.enabled : current.ai?.enabled ?? true, stages },
    points,
    thinReasonWords: words(raw.thinReasonWords, current.thinReasonWords ?? 4, 0),
    requireReasonWords: words(raw.requireReasonWords, current.requireReasonWords ?? 1, 1),
    project,
    given,
    help,
    defencePoints,
    readOneIn,
  };
}

instructorRouter.put('/api/assignments/:id/settings', requireInstructor, (req, res) => {
  const assignment = getAssignment(String(req.params.id));
  if (!assignment) throw new GroveError(404, 'That assignment does not exist.');
  assertOwnAssignment(req, assignment.id);
  const body = req.body && typeof req.body === 'object' && 'settings' in req.body ? req.body.settings : req.body;
  const settings = readSettings(body, assignment.settings);
  // What a sheet started from now on is out of: every check's points, less the checks the given marks settle,
  // plus the defence line when the assignment has one.
  const maxPoints = maxPointsFor(settings);
  const next: Assignment = { ...assignment, settings, maxPoints };
  upsertAssignment(next);
  res.json({ assignment: next });
});

// ───────────────────────── grade + passback ─────────────────────────
/**
 * What this sheet is out of, and what its checks add up to. Both come from the tree's own checks, not from
 * the assignment: a check the brief settled is set aside (no points, and an override on it changes nothing),
 * and a sheet keeps the brief it was planted with even if the assignment's given marks change later.
 * `defence` is the one line that is not a check — the instructor's mark for "Explained their own sheet" (§4.8):
 * when the assignment has that line, its points and its maximum are added on top.
 */
export function gradeTotals(
  checks: CheckResult[],
  overrides: Grade['overrides'] = {},
  defence?: { points: number; max: number } | null,
): { score: number; max: number } {
  let score = 0;
  let max = 0;
  for (const c of checks) {
    if (c.given) continue;
    max += c.points;
    if (overrides[c.id]?.pass ?? c.pass) score += c.points;
  }
  if (defence && defence.max > 0) {
    max += defence.max;
    score += Math.min(Math.max(defence.points, 0), defence.max);
  }
  return { score, max };
}

/**
 * The instructor's mark for the defence line: a whole number from 0 to what the assignment gives the line.
 * Undefined when the assignment has no such line (whatever was sent is ignored). Left out of the request, the
 * mark already on the grade stands; a sheet never marked has none yet.
 */
function readDefence(sent: unknown, lineMax: number, earlier: Grade | null): Grade['defence'] {
  const max = Number.isInteger(lineMax) && lineMax > 0 ? lineMax : 0;
  if (!max) return undefined;
  const clamp = (n: number): number => Math.min(Math.max(Math.round(n), 0), max);
  if (sent === undefined || sent === null) return { points: clamp(earlier?.defence?.points ?? 0), max };
  const n = Number(sent);
  if (typeof sent === 'boolean' || (typeof sent === 'string' && !sent.trim()) || !Number.isFinite(n)) {
    throw new GroveError(400, `Points for the defence need to be a whole number from 0 to ${max}.`);
  }
  return { points: clamp(n), max };
}

instructorRouter.post('/api/trees/:id/grade', requireInstructor, async (req, res) => {
  const id = String(req.params.id);
  const row = assertCanRead(req, id);
  const assignment = getAssignment(row.assignmentId);
  if (!assignment) throw new GroveError(404, 'The assignment this tree belongs to is gone.');

  const body = (req.body ?? {}) as Partial<GradeRequest>;
  const overrides: Grade['overrides'] = {};
  if (body.overrides && typeof body.overrides === 'object') {
    for (const [checkId, o] of Object.entries(body.overrides)) {
      if (!o || typeof o.pass !== 'boolean') continue;
      overrides[checkId] = typeof o.note === 'string' && o.note.trim() ? { pass: o.pass, note: o.note.trim() } : { pass: o.pass };
    }
  }
  const comment = typeof body.comment === 'string' ? body.comment : '';
  const gradingSeconds = Number.isFinite(Number(body.gradingSeconds)) ? Math.max(0, Math.round(Number(body.gradingSeconds))) : 0;

  const state = loadState(id);
  const defence = readDefence(body.defencePoints, assignment.settings.defencePoints, getGrade(id));
  const totals = gradeTotals(runChecks(state, state.tip, assignment.settings), overrides, defence);
  const max = totals.max;
  let score = totals.score;
  if (body.score !== undefined && body.score !== null) {
    score = Number(body.score);
    if (!Number.isFinite(score) || score < 0) throw new GroveError(400, 'The score needs to be a number from 0 up.');
  }

  const grade: Grade = {
    treeId: id, score, max, comment, overrides,
    gradedAt: new Date().toISOString(), gradingSeconds, passedBack: false,
  };
  if (defence) grade.defence = defence; // counted in score and max above; kept so the line can be shown on its own
  saveGrade(grade); // the grade stands whether or not the LMS answers

  let passback: { ok: boolean; detail: string };
  try {
    passback = await publishScore({
      treeId: id,
      userId: row.studentId,
      scoreGiven: score,
      scoreMaximum: max,
      activityProgress: 'Completed',
      gradingProgress: 'FullyGraded',
      comment,
    });
  } catch (err) {
    passback = { ok: false, detail: err instanceof Error ? err.message : 'The LMS could not be reached.' };
  }
  grade.passedBack = passback.ok;
  grade.passbackDetail = passback.detail;
  saveGrade(grade);
  res.json({ grade });
});

// ───────────────────────── the defence (CLAUDE.md §4.8) ─────────────────────────
const DEFENCE_OUTCOMES: readonly DefenceOutcome[] = ['explained', 'with-help', 'could-not'];

/**
 * How a defence prompt went, asked in person. It is the instructor's judgement, written into the student's
 * record by the instructor — before or after hand-in — where the student can read it.
 */
instructorRouter.post('/api/trees/:id/defence', requireInstructor, (req, res) => {
  const id = String(req.params.id);
  assertCanRead(req, id); // an instructor's session reaches only the trees of its own assignment
  const b = (req.body ?? {}) as Partial<DefenceRequest>;
  const prompt = typeof b.prompt === 'string' ? b.prompt.trim() : '';
  if (!prompt) throw new GroveError(400, 'Say which question you asked.');
  if (prompt.length > LIMITS.text) throw new GroveError(400, `That question is too long. Keep it under ${LIMITS.text} characters.`);
  if (typeof b.outcome !== 'string' || !(DEFENCE_OUTCOMES as readonly string[]).includes(b.outcome)) {
    throw new GroveError(400, 'Say how it went: explained it, explained it with help, or could not explain it.');
  }
  if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') throw new GroveError(400, 'A note is a sentence or two.');
  const note = typeof b.note === 'string' ? b.note.trim() : '';
  if (note.length > LIMITS.note) throw new GroveError(400, `That note is too long. Keep it under ${LIMITS.note} characters.`);

  const mark: GroveEventBody = note
    ? { type: 'defence.recorded', prompt, outcome: b.outcome as DefenceOutcome, note }
    : { type: 'defence.recorded', prompt, outcome: b.outcome as DefenceOutcome };
  // The record takes this from the instructor even on a sheet that has been handed in (and only this).
  res.json({ events: appendEvents(id, 'instructor', [mark]) });
});

// ───────────────────────── reopen ─────────────────────────
instructorRouter.post('/api/trees/:id/reopen', requireInstructor, (req, res) => {
  const id = String(req.params.id);
  assertCanRead(req, id);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 2000) : '';
  const events = appendEvents(id, 'instructor', [reason ? { type: 'tree.reopened', reason } : { type: 'tree.reopened' }]);
  updateTreeRow(id, { submittedAt: null });
  res.json({ events });
});

// ───────────────────────── pilot feedback slip ─────────────────────────
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], what: string): T => {
  if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) throw new GroveError(400, `Please answer: ${what}`);
  return v as T;
};

instructorRouter.post('/api/feedback', requireInstructor, (req, res) => {
  const b = (req.body ?? {}) as Partial<PilotFeedback>;
  if (typeof b.assignmentId !== 'string' || !getAssignment(b.assignmentId)) throw new GroveError(404, 'That assignment does not exist.');
  assertOwnAssignment(req, b.assignmentId);
  const slip: PilotFeedback = {
    assignmentId: b.assignmentId,
    showedWhatNeeded: oneOf(b.showedWhatNeeded, ['yes', 'partly', 'no'] as const, 'did it show you what you needed?'),
    caughtSomething: oneOf(b.caughtSomething, ['yes', 'no'] as const, 'did it catch something you would have missed?'),
    notes: typeof b.notes === 'string' ? b.notes.slice(0, 5000) : '',
  };
  addFeedback(slip);
  res.json({ ok: true });
});

instructorRouter.get('/api/feedback/:assignmentId', requireInstructor, (req, res) => {
  assertOwnAssignment(req, String(req.params.assignmentId));
  res.json({ feedback: listFeedback(String(req.params.assignmentId)) });
});
