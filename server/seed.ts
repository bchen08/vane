/**
 * Demo course: one instructor, six students, five assignments mid-flight.
 *   · a1 — an open brief on an app: five believable histories, one student not started.
 *   · a2 — a fixed brief on a command-line tool (given marks + project type), with a defence line worth
 *          20 points: Ana mid-way; Ben handed in, with the ladder of help and the defence on his record.
 *   · a3 — a coding problem (two numbers that make a target), with the problem, who needs the answer and the
 *          limits given and a defence line worth 10 points: Dara handed in, strong and nearly all her own;
 *          Chidi handed in on a start he took with two words, with flags to look at and the defence marked;
 *          Eli mid-way, one approach and no second yet.
 *   · a4 — Two Sum, LeetCode problem 1, as a coding problem with LeetCode's own limits. Five sheets that show
 *          ideas being grown on the page: Ana's three ways through the lenses; Ben's cut reversed with a reason;
 *          Chidi's two versions of one idea; Eli keeping the simplest way on purpose; Dara mid-way with three
 *          ways still standing. Farah has no sheet there: it is the one left for whoever is shown the demo.
 *   · a5 — the practice sheet: a small app with the problem already chosen (whose turn is it to water the
 *          plants?), there to try Grove on. Who it happens to and the problem are given, every move of the
 *          agent is on from page two, and the brief is a six-step walk — say a line, poke holes, ask for a
 *          start, grow and cut a way, sketch, dry run. Ana's sheet is handed in, with marks said aloud and
 *          each of the agent's moves on its record; everyone else starts blank.
 * Everything is created through the real event path so chains verify.
 * Run directly to seed an empty database: `npx tsx server/seed.ts`.
 */
import { HELPER } from '../shared/names';
import { pathToFileURL } from 'node:url';
import type { Assignment, AssignmentSettings, User } from '../shared/types';
import { defaultSettings, maxPointsFor, stageReached } from '../shared/checks';
import { db, getAssignment, getTreeFor, getUser, listTreeRows, listUsers, updateTreeRow, upsertAssignment, upsertUser } from './db';
import { loadEvents, loadState } from './events';
import { ana } from './seed-data/ana';
import { ana2 } from './seed-data/ana2';
import { ana4 } from './seed-data/ana4';
import { ana5 } from './seed-data/ana5';
import { ben } from './seed-data/ben';
import { ben2 } from './seed-data/ben2';
import { ben4 } from './seed-data/ben4';
import { chidi } from './seed-data/chidi';
import { chidi3 } from './seed-data/chidi3';
import { chidi4 } from './seed-data/chidi4';
import { dara } from './seed-data/dara';
import { dara3 } from './seed-data/dara3';
import { dara4 } from './seed-data/dara4';
import { eli } from './seed-data/eli';
import { eli3 } from './seed-data/eli3';
import { eli4 } from './seed-data/eli4';
import { PAIR_BRIEF, PAIR_GIVEN, PAIR_TITLE } from './seed-data/pairsum';
import { PRACTICE_BRIEF, PRACTICE_GIVEN, PRACTICE_TITLE } from './seed-data/practice';
import { ROTA_BRIEF, ROTA_GIVEN, ROTA_TITLE } from './seed-data/rota';
import { TWOSUM_BRIEF, TWOSUM_GIVEN, TWOSUM_TITLE } from './seed-data/twosum';

export const IDS = {
  course: 'cs147',
  assignment: 'a1',
  /** The fixed brief: a command-line project with given marks. */
  assignment2: 'a2',
  /** The coding problem: one function that answers a stated problem, with the problem and its limits given. */
  assignment3: 'a3',
  /** Two Sum (LeetCode 1): the same kind of project, seeded to show ideas being grown — and one sheet left blank. */
  assignment4: 'a4',
  /** The practice sheet: a small app with the problem given, to try the mic and every move of the agent on. */
  assignment5: 'a5',
  instructor: 'u-prof',
  students: ['u-ana', 'u-ben', 'u-chidi', 'u-dara', 'u-eli', 'u-farah'],
};

const COURSE_TITLE = 'CS 147 · Designing Software with AI';

const USERS: User[] = [
  { id: 'u-prof', name: 'Prof. Imani Okafor', email: 'imani.okafor@schoolhouse.test', role: 'instructor' },
  { id: 'u-ana', name: 'Ana Ribeiro', email: 'ana.ribeiro@schoolhouse.test', role: 'student' },
  { id: 'u-ben', name: 'Ben Kowalczyk', email: 'ben.kowalczyk@schoolhouse.test', role: 'student' },
  { id: 'u-chidi', name: 'Chidi Nwosu', email: 'chidi.nwosu@schoolhouse.test', role: 'student' },
  { id: 'u-dara', name: 'Dara Mehta', email: 'dara.mehta@schoolhouse.test', role: 'student' },
  { id: 'u-eli', name: 'Eli Vasquez', email: 'eli.vasquez@schoolhouse.test', role: 'student' },
  { id: 'u-farah', name: 'Farah Haddad', email: 'farah.haddad@schoolhouse.test', role: 'student' },
];

type History = (assignmentId: string, studentId: string) => unknown;

/**
 * assignment id → student id → history script. Anyone without a script appears as "not started":
 * Farah on every assignment, everyone but Ana and Ben on the fixed brief, and Ana and Ben on the coding problem.
 * On Two Sum everyone has a sheet but Farah — hers is the blank one a demo is done on.
 * On the practice sheet only Ana has one: the other five are blank, for whoever wants to try Grove.
 */
const HISTORIES: Record<string, Record<string, History>> = {
  [IDS.assignment]: {
    'u-ana': ana,
    'u-ben': ben,
    'u-chidi': chidi,
    'u-dara': dara,
    'u-eli': eli,
  },
  [IDS.assignment2]: {
    'u-ana': ana2,
    'u-ben': ben2,
  },
  [IDS.assignment3]: {
    'u-chidi': chidi3,
    'u-dara': dara3,
    'u-eli': eli3,
  },
  [IDS.assignment4]: {
    'u-ana': ana4,
    'u-ben': ben4,
    'u-chidi': chidi4,
    'u-dara': dara4,
    'u-eli': eli4,
  },
  [IDS.assignment5]: {
    'u-ana': ana5,
  },
};

function assignments(): Assignment[] {
  const open = defaultSettings();
  // A fixed brief on a project without screens: both features can be seen from the mock LMS without touching settings.
  // It also has the defence line, "Explained their own sheet" (CLAUDE.md §4.8), so that can be seen too.
  const fixed: AssignmentSettings = { ...defaultSettings(), project: 'cli', given: ROTA_GIVEN.map((g) => ({ ...g })), defencePoints: 20 };
  // A coding problem: the problem, who needs the answer and the limits are given; how to solve it is the student's.
  const problem: AssignmentSettings = { ...defaultSettings(), project: 'problem', given: PAIR_GIVEN.map((g) => ({ ...g })), defencePoints: 10 };
  // Two Sum by name, with LeetCode's limits: the same shape of assignment, and the same defence line.
  const twoSum: AssignmentSettings = { ...defaultSettings(), project: 'problem', given: TWOSUM_GIVEN.map((g) => ({ ...g })), defencePoints: 10 };
  // The practice sheet: an app, so the sketcher draws screens; who and what is wrong are given; and a start can
  // be asked for from page two (elsewhere starts wait until page three), so each move can be tried early.
  const base = defaultSettings();
  const practice: AssignmentSettings = {
    ...base,
    ai: { enabled: true, stages: { ...base.ai.stages, 2: { ...base.ai.stages[2], starter: true } } },
    given: PRACTICE_GIVEN.map((g) => ({ ...g })),
  };
  return [
    {
      id: IDS.assignment,
      courseId: IDS.course,
      courseTitle: COURSE_TITLE,
      title: 'Project 1 — From an itch to a spec',
      brief:
        'Find a small, real problem close to you — something you or people you know actually run into. ' +
        'Grow it, stage by stage, into a spec that a coding agent could build without having to ask you anything. ' +
        `You may use ${HELPER.the} (the AI) wherever your instructor has left it on, but only what you ink counts: ` +
        'your decisions, the alternatives you dropped and why, and your answers to the coding agent are what gets assessed.',
      settings: open,
      maxPoints: maxPointsFor(open),
      dueAt: new Date(Date.now() + 3 * 24 * 3_600_000).toISOString(),
    },
    {
      id: IDS.assignment2,
      courseId: IDS.course,
      courseTitle: COURSE_TITLE,
      title: ROTA_TITLE,
      brief: ROTA_BRIEF,
      settings: fixed,
      // The checks the given marks settle on their own are set aside, so this sheet is out of less than 100
      // even with the defence line added.
      maxPoints: maxPointsFor(fixed),
      dueAt: new Date(Date.now() + 10 * 24 * 3_600_000).toISOString(),
    },
    {
      id: IDS.assignment3,
      courseId: IDS.course,
      courseTitle: COURSE_TITLE,
      title: PAIR_TITLE,
      brief: PAIR_BRIEF,
      settings: problem,
      // The given person and the given problem set two five-point checks aside; the defence line adds ten.
      // So this sheet is out of 100 again: 90 on the page and 10 for explaining it.
      maxPoints: maxPointsFor(problem),
      dueAt: new Date(Date.now() + 14 * 24 * 3_600_000).toISOString(),
    },
    {
      id: IDS.assignment4,
      courseId: IDS.course,
      courseTitle: COURSE_TITLE,
      title: TWOSUM_TITLE,
      brief: TWOSUM_BRIEF,
      settings: twoSum,
      // As on the coding problem before it: two five-point checks set aside, ten points for the defence — out of 100.
      maxPoints: maxPointsFor(twoSum),
      dueAt: new Date(Date.now() + 21 * 24 * 3_600_000).toISOString(),
    },
    {
      id: IDS.assignment5,
      courseId: IDS.course,
      courseTitle: COURSE_TITLE,
      title: PRACTICE_TITLE,
      brief: PRACTICE_BRIEF,
      settings: practice,
      // The given person and the given problem set two five-point checks aside: out of 90, and no defence line.
      maxPoints: maxPointsFor(practice),
      dueAt: new Date(Date.now() + 28 * 24 * 3_600_000).toISOString(),
    },
  ];
}

/**
 * One history, all or nothing. A script that stops half-way must not leave half a tree behind: the next
 * run would see that the tree exists and never finish it.
 */
function grow(history: History, assignmentId: string, studentId: string): void {
  const own = !db.isTransaction;
  if (own) db.exec('BEGIN IMMEDIATE');
  try {
    history(assignmentId, studentId);
    if (own) db.exec('COMMIT');
  } catch (err) {
    if (own) {
      try { db.exec('ROLLBACK'); } catch { /* nothing to roll back */ }
    }
    throw err;
  }
}

/** Re-runnable: never clobbers an assignment or a tree that already exists. */
export function seed(): void {
  for (const u of USERS) upsertUser(u);

  // never clobber settings an instructor has already changed
  const all = assignments();
  const added = new Set<string>();
  for (const a of all) {
    if (getAssignment(a.id)) continue;
    upsertAssignment(a);
    added.add(a.id);
  }

  for (const a of all) {
    for (const studentId of IDS.students) {
      const history = HISTORIES[a.id]?.[studentId];
      if (!history) continue;
      if (getTreeFor(a.id, studentId)) continue;   // already grown — leave the record alone
      try {
        grow(history, a.id, studentId);
      } catch (err) {
        // A history is written for the brief this file seeds. An assignment that was here already may have had
        // its brief or project type changed since, and then the history cannot be told on it: that sheet is
        // left unstarted (grow has rolled back what it wrote) and everything else carries on.
        if (added.has(a.id)) throw err;
        console.warn(`[grove:seed] ${studentId} on ${a.id} was left unstarted: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    anchorSeededHandIns(a.id);
  }
}

/**
 * A seeded hand-in never went through the LTI launch, so nothing sent its head hash to the LMS.
 * Record it the way a real hand-in does (AGS score, PendingManual, `grove-head:<hash>` in the comment)
 * so "Check the chain" has an anchor to compare against and the gradebook shows the hand-in.
 */
function anchorSeededHandIns(assignmentId: string): void {
  db.exec(`CREATE TABLE IF NOT EXISTS lms_scores (
    assignmentId TEXT NOT NULL, userId TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL
  )`);
  const maxPoints = getAssignment(assignmentId)?.maxPoints ?? maxPointsFor(defaultSettings());
  for (const row of listTreeRows(assignmentId)) {
    if (!row.submittedAt || row.lmsAnchorHash) continue;
    const state = loadState(row.id);
    const headHash = state.submitted?.headHash;
    if (!headHash) continue;
    const score = {
      userId: row.studentId,
      activityProgress: 'Submitted',
      gradingProgress: 'PendingManual',
      scoreMaximum: maxPoints,
      timestamp: row.submittedAt,
      // What a real hand-in sends: how long the record was at hand-in (marks for the defence come later).
      comment: `grove-head:${headHash} events:${state.submitted?.seq ?? loadEvents(row.id).length}`,
    };
    db.prepare('INSERT INTO lms_scores (assignmentId, userId, json, at) VALUES (?, ?, ?, ?)')
      .run(assignmentId, row.studentId, JSON.stringify(score), row.submittedAt);
    updateTreeRow(row.id, { lmsAnchorHash: headHash });
  }
}

export function seedIfEmpty(): void {
  if (listUsers().length === 0) seed();
}

/** One line per tree of an assignment: who, how many events, how far they got. */
export function seedSummary(assignmentId: string = IDS.assignment): string[] {
  return listTreeRows(assignmentId).map((row) => {
    const events = loadEvents(row.id);
    const state = loadState(row.id);
    const name = getUser(row.studentId)?.name ?? row.studentId;
    const reached = stageReached(state, state.tip);
    return `${name.padEnd(16)} ${String(events.length).padStart(3)} events · stage ${reached} reached · ${row.submittedAt ? 'submitted' : 'in progress'} · "${row.title}"`;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed();
  for (const id of [IDS.assignment, IDS.assignment2, IDS.assignment3, IDS.assignment4, IDS.assignment5]) {
    console.log(`\n${getAssignment(id)?.title ?? id}`);
    for (const line of seedSummary(id)) console.log(line);
    const started = new Set(listTreeRows(id).map((r) => r.studentId));
    for (const s of IDS.students) if (!started.has(s)) console.log(`${(getUser(s)?.name ?? s).padEnd(16)} not started`);
  }
}
