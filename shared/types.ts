/**
 * Grove — shared contract. Every module (shared, server, web) codes against this file.
 * Pure types + a few constants. No runtime dependencies. Do not change shapes without
 * updating CLAUDE.md §4 (Domain model) and §5 (Events).
 */

// ───────────────────────── Project types ─────────────────────────
/**
 * What kind of thing the assignment asks for. Set per assignment, recorded in the tree when it is
 * planted (so checks, spec and exports stay pure functions of the tree). It changes what stage 5 asks:
 * an app has screens; everything else has "uses" (commands, calls, steps, parts of existing code, or — on a
 * coding problem — the cases a solution is tried on). A coding problem (`problem`) also rewords the lines of
 * stages 1–4: a feature is a step of the solution, "today" is a small case worked by hand (CLAUDE.md §4.6).
 */
export type ProjectType = 'app' | 'cli' | 'library' | 'data' | 'extension' | 'problem';
export const PROJECT_TYPES: ProjectType[] = ['app', 'cli', 'library', 'data', 'extension', 'problem'];

// ───────────────────────── Stages ─────────────────────────
export type StageId = 1 | 2 | 3 | 4 | 5 | 6;
export const STAGE_IDS: StageId[] = [1, 2, 3, 4, 5, 6];

// ───────────────────────── Marks ─────────────────────────
/** instructor = a mark given with the assignment: printed on the sheet, locked, on every branch. */
export type Origin = 'student' | 'ai' | 'instructor';
/**
 * skeptic: pokes holes · sketcher: sketches screens ·
 * starter: one starting idea for a stuck student (the third rung of the ladder of help, CLAUDE.md §4.7) ·
 * agent: coding agent's questions ·
 * scribe: retired (9 Dec 2026). It wrote down what the student said, in pencil. Saying something is writing it
 * now — a spoken mark is a `card.written` of the student's own (`spoken`) — so nothing new carries this role.
 * A record made before then still holds such marks: they replay, and they are the student's (no tick, never
 * counted as taken from the agent — CLAUDE.md §4.1, §4.3).
 */
export type AiRole = 'scribe' | 'skeptic' | 'sketcher' | 'starter' | 'agent';
/** pencil = provisional (AI only). ink = counts. erased = rubbed out / struck; stays in the record. */
export type MarkState = 'pencil' | 'ink' | 'erased';

export type CardKind =
  | 'observation' | 'person'          // stage 1  Notice
  | 'problem' | 'today' | 'signal'    // stage 2  Frame
  | 'approach' | 'tradeoff'           // stage 3  Approaches   (tradeoff.parentId → approach)
  | 'feature' | 'done' | 'cut'        // stage 4  Shape        (done.parentId → feature)
  | 'screen'                          // stage 5  Sketch       (project 'app' only)
  | 'use' | 'example' | 'guard'       // stage 5  Sketch       (every other project; example/guard.parentId → use)
  | 'data' | 'rule'                   // stage 6  Hand off
  | 'question' | 'answer'             // any stage             (answer.parentId → question; question.parentId → card it is pinned to, optional)
  | 'note';                           // any stage; margin note, never reaches the spec

export type WireElType = 'heading' | 'text' | 'input' | 'button' | 'list' | 'image' | 'tabs' | 'toggle' | 'divider' | 'card';
export interface WireEl { id: string; type: WireElType; label: string }
/** A screen is a vertical stack of elements inside a device frame. */
export interface Wire { device: 'phone' | 'desktop'; els: WireEl[] }

export interface Card {
  id: string;
  branchId: string;          // owning branch (see CLAUDE.md §4.2)
  stage: StageId;
  kind: CardKind;
  text: string;              // for screens: the screen's name
  parentId?: string;
  origin: Origin;            // who first made the mark — never changes
  aiRole?: AiRole;           // when origin === 'ai'
  state: MarkState;
  /**
   * True from the moment a mark the agent proposed is inked. Never cleared. Rendered as the margin tick.
   * Never true for the student's own words — typed, pasted, spoken, or (on an older record) dictated to the scribe.
   */
  tick: boolean;
  /** Student changed the wording of an AI-origin mark (before or after inking). The tick stays. */
  reworded: boolean;
  originalText?: string;     // the AI's wording, kept when reworded
  fromTalkId?: string;       // dictated marks on an older record: the talk they were written down from
  /** starter cards: the mark on the student's own pages this start grew from, if any. */
  fromId?: string;
  /** starter cards: the student already had a mark of this kind of their own, in ink, when they asked. */
  hadOwn?: boolean;
  /** starter cards: the sentence the student wrote when inking it — why they took it. Never cleared. */
  inkReason?: string;
  wire?: Wire;               // kind === 'screen'
  shows?: string[];          // kind === 'screen' | 'use': feature card ids this screen shows / this use covers
  isStart?: boolean;         // kind === 'screen' | 'use': the first screen someone sees / where someone starts
  qSource?: 'student' | 'skeptic' | 'agent'; // kind === 'question'
  agentName?: string;        // agent questions: who asked
  handoffId?: string;        // agent questions: which hand-off
  pasted?: boolean;          // text arrived in one piece via paste (neutral fact; still the student's)
  /** The words were said aloud on the line, not typed (neutral fact; the student's, exactly as if typed). */
  spoken?: boolean;
  order: number;             // sort key within (stage)
  createdSeq: number; createdAt: string;
  inkedSeq?: number; inkedAt?: string;
  erasedSeq?: number; erasedAt?: string;
  editedSeq?: number;
}

/** What a client/AI sends to create a card; the reducer fills the rest. */
export interface NewCard {
  id: string;
  stage: StageId;
  kind: CardKind;
  text: string;
  parentId?: string;
  wire?: Wire;
  shows?: string[];
  isStart?: boolean;
  pasted?: boolean;
  /** Said aloud on the line (`card.written` only; ignored on any other event). */
  spoken?: boolean;
  qSource?: 'student' | 'skeptic' | 'agent';
  agentName?: string;
  handoffId?: string;
  fromTalkId?: string;
  fromId?: string;           // starter cards (server-only)
  hadOwn?: boolean;          // starter cards (server-only)
}

// ───────────────────────── Branches ─────────────────────────
export interface Branch {
  id: string;
  parentId: string | null;   // null → grows from the seed
  fromStage: StageId;        // first stage this branch owns
  name: string;
  status: 'living' | 'pruned';
  pruneReason?: string;
  prunedSeq?: number; prunedAt?: string;
  /** Full history of cuts and regrafts on this branch. */
  history: { kind: 'pruned' | 'regrafted'; reason: string; seq: number; at: string }[];
  createdSeq: number; createdAt: string;
}

export interface Talk { id: string; text: string; stage: StageId; viaVoice?: boolean; seq: number; at: string }
export interface AiRequest { requestId: string; role: AiRole; stage: StageId; seq: number; at: string; produced: number; engine?: 'claude' | 'offline' }
export interface Handoff { id: string; target: 'dryrun' | 'agent'; agentName?: string; specHash: string; seq: number; at: string }

// ───────────────────────── The ladder of help, and the defence (CLAUDE.md §4.7, §4.8) ─────────────────────────
/** 1 = the page asks questions · 2 = a worked example about a different project · 3 = one starting idea in pencil. */
export type HelpRung = 1 | 2 | 3;
/** One time a stuck student asked for help on a line ("line" = a kind on a stage). */
export interface HelpAsk { seq: number; at: string; stage: StageId; kind: CardKind; rung: HelpRung; hadOwn: boolean }
/** An instructor's own worked example for rung 2 (shown before Grove's own). */
export interface HelpExample { kind: CardKind; text: string }
export type DefenceOutcome = 'explained' | 'with-help' | 'could-not';
/** What happened when a defence prompt was asked in person. A later mark for the same prompt replaces the earlier one in the view; both stay in the log. */
export interface DefenceMark { seq: number; at: string; prompt: string; outcome: DefenceOutcome; note?: string }

export interface TreeState {
  treeId: string;
  title: string;
  branches: Record<string, Branch>;
  branchOrder: string[];             // creation order
  cards: Record<string, Card>;
  talks: Talk[];
  aiRequests: AiRequest[];
  handoffs: Handoff[];
  /** The leaf branch the student is currently working on. Always a leaf. */
  tip: string;
  stageAt: StageId;
  submitted: { seq: number; at: string; headHash: string; note?: string } | null;
  seq: number;                       // last applied event seq (0 = nothing yet)
  headHash: string;                  // hash of last applied event ('' = none)
  startedAt?: string;
  lastAt?: string;
  /** From `tree.planted`. Trees planted before project types existed are apps. */
  project: ProjectType;
  /** Every `help.asked`, in order. */
  help: HelpAsk[];
  /** Every `defence.recorded`, in order. */
  defence: DefenceMark[];
}

// ───────────────────────── Events (append-only log) ─────────────────────────
export type Actor = 'student' | 'ai' | 'agent' | 'instructor' | 'system';

export type GroveEventBody =
  | { type: 'tree.planted'; title: string; trunkId: string; trunkName?: string; project?: ProjectType }
  | { type: 'tree.titled'; title: string }
  | { type: 'stage.entered'; stage: StageId }
  | { type: 'tip.moved'; branchId: string }
  // student writes in ink — typed, pasted or said aloud (`card.spoken`): all three are the student's own
  | { type: 'card.written'; card: NewCard }
  /** A mark given with the assignment (actor 'instructor' | 'system'); server-only, written when the tree is planted. */
  | { type: 'card.given'; card: NewCard }
  // AI adds in pencil (actor 'ai'); server-only
  | { type: 'card.pencilled'; card: NewCard; role: AiRole; requestId?: string }
  /** `reason` is required when the card is a starting idea (aiRole 'starter'): why the student is taking it. */
  | { type: 'card.inked'; cardId: string; holdMs?: number; reason?: string }
  /** Rub out pencil, or strike ink. The card stays in the record with state 'erased'. */
  | { type: 'card.erased'; cardId: string }
  | { type: 'card.edited'; cardId: string; text?: string; wire?: Wire; shows?: string[]; isStart?: boolean; pasted?: boolean }
  | { type: 'card.moved'; cardId: string; order: number }
  // AI use. `talk.said` is what a student told the scribe on a record made before 9 Dec 2026; nothing writes one now.
  | { type: 'talk.said'; talkId: string; text: string; stage: StageId; viaVoice?: boolean }
  | { type: 'ai.asked'; requestId: string; role: AiRole; stage: StageId; produced: number; engine?: 'claude' | 'offline' }
  // branches
  | { type: 'branch.forked'; leafId: string; atStage: StageId; newBranchId: string; name: string; splitBranchId: string; splitName: string }
  | { type: 'branch.renamed'; branchId: string; name: string }
  | { type: 'branch.pruned'; branchId: string; reason: string }
  | { type: 'branch.regrafted'; branchId: string; reason: string }
  // hand-off
  | { type: 'handoff.opened'; handoffId: string; target: 'dryrun' | 'agent'; agentName?: string; specHash: string }
  /** A coding agent's question lands on the sheet as an (already inked, agent-authored) question card. actor 'agent'; server-only */
  | { type: 'agent.asked'; card: NewCard; handoffId: string }
  /**
   * A stuck student asked for help on a line. Server-only (actor 'student' for rungs 1–2, 'ai' for rung 3,
   * where it is written just before `ai.asked` and the starter's `card.pencilled`).
   */
  | { type: 'help.asked'; stage: StageId; kind: CardKind; rung: HelpRung; hadOwn: boolean }
  /** The instructor marks how a defence prompt went, in person. actor 'instructor' | 'system'; allowed on a handed-in tree. */
  | { type: 'defence.recorded'; prompt: string; outcome: DefenceOutcome; note?: string }
  // submission
  | { type: 'tree.submitted'; note?: string }
  | { type: 'tree.reopened'; reason?: string };

export type GroveEventType = GroveEventBody['type'];

export interface GroveEvent {
  treeId: string;
  seq: number;        // 1-based, gapless per tree
  at: string;         // ISO timestamp, set by the server
  actor: Actor;
  body: GroveEventBody;
  prev: string;       // hash of previous event ('' for seq 1)
  hash: string;       // sha256 hex of `${prev}\n${canonicalJson({treeId,seq,at,actor,body})}`
}

/** Event types a signed-in student may POST directly. Everything else is produced server-side. */
export const STUDENT_EVENT_TYPES: GroveEventType[] = [
  'tree.titled', 'stage.entered', 'tip.moved', 'card.written', 'card.inked', 'card.erased', 'card.edited',
  'card.moved', 'branch.forked', 'branch.renamed', 'branch.pruned', 'branch.regrafted',
];

// ───────────────────────── Checks / rubric ─────────────────────────
export interface StageDef {
  id: StageId;
  key: 'notice' | 'frame' | 'approaches' | 'shape' | 'sketch' | 'handoff';
  name: string;        // "Notice"
  question: string;    // "What do you keep noticing?"
  hint: string;
  kinds: CardKind[];   // kinds native to this stage (question/answer/note are allowed everywhere)
}
export interface CheckResult {
  id: string;          // e.g. 's4.done-when'
  stage: StageId;
  label: string;       // "Every feature has a “done when”"
  pass: boolean;
  detail: string;      // "2 of 3 features have one" — what on the page made it pass/fail
  points: number;      // from assignment settings; 0 when `given`
  cardIds?: string[];  // offending / relevant cards, for highlighting
  /** The marks given with the assignment settle this check on their own: it is set aside (pass, no points). */
  given?: boolean;
}

// ───────────────────────── Ledger (process view) ─────────────────────────
/** given = came with the assignment (never a decision; appears only in provenance). */
export type Whose = 'student' | 'reworded' | 'ai' | 'given';
export interface Decision {
  id: string;                 // card id or `prune:<branchId>:<seq>`
  kind: CardKind | 'prune' | 'regraft';
  stage: StageId;
  text: string;
  whose: Whose;               // student = own · reworded = AI proposed, student rewrote · ai = taken from the AI as written
  seq: number; at: string;    // when it was decided (inked / written / pruned)
  branchId: string;
  reason?: string;            // prunes
  /** Which of the agent's moves first proposed the mark. Never set for the student's own words, dictated ones included. */
  move?: AiRole;
  hadOwn?: boolean;           // starts: asked for after the student had written their own
  inkReason?: string;         // starts: why the student took it
  /** A long mark that arrived in one piece. A neutral fact on the mark (§3.2 item 12): it changes no count and raises no flag. */
  pasted?: boolean;
}
export interface Summary {
  total: number; made: number;       // made = student + reworded
  own: number; reworded: number; takenFromAi: number;
  approachesDropped: number; droppedWithReasons: number; regrafts: number;
  pencilOffered: number; pencilInked: number; pencilErased: number; pencilLeft: number;
  aiRequests: number; talks: number;
  agentQuestions: number; agentAnswered: number;
  activeMinutes: number; sessions: number;
  given: number;                     // marks given with the assignment on this sheet (not decisions)
  /** Of `takenFromAi`: what the agent had done. (What a student says is their own and is never among these.) */
  taken: { sketched: number; started: number; other: number };
  /** Marks in ink on the living line that were said aloud rather than typed. A neutral fact: they count exactly as typed ones do. */
  spoken: number;
  /** asked = times the skeptic was asked · pencilled = questions it wrote · inked = kept as worth answering · answered = of those, answered in ink. */
  skeptic: { asked: number; pencilled: number; inked: number; answered: number };
  /**
   * The ladder of help. questions/examples/starts = times each rung was asked · startsInked = starts in ink ·
   * startsBeforeOwn = starts asked for before the student had a mark of that kind of their own ·
   * startsFollowed = inked starts the student then built on in their own hand (a child under it, or another mark of that kind).
   */
  help: { questions: number; examples: number; starts: number; startsInked: number; startsBeforeOwn: number; startsFollowed: number };
  /** The defence: prompts marked (latest mark per prompt), by outcome. */
  defence: { asked: number; explained: number; withHelp: number; couldNot: number };
  /** "Made 14 of 17 decisions. Took 3 from the agent as written: 2 were sketched from your features, 1 was a starting idea. Dropped two approaches, with reasons." */
  sentence: string;
}
export interface Flag {
  id: string;
  kind: 'thin-prune' | 'thin-answer' | 'fast-ink' | 'ink-run' | 'rubbed-out-questions' | 'thin-take' | 'started-direction';
  severity: 'note' | 'look';         // note = neutral fact · look = worth a look
  label: string;
  detail: string;
  /** A flag to look at ends in a question, asked in person — never in a mark (§4.10). The question it raises; it leads the defence prompts. */
  ask?: string;
  seq?: number;                      // jump-to point in the replay
  cardIds?: string[];
  branchId?: string;
}

// ───────────────────────── The reading (the first screen of the process view, §4.10) ─────────────────────────
/**
 * One sentence of the student's own, at a decision the agent is never allowed to draft:
 * the reason for a cut, for a regraft or for taking a starting idea, or an answer to the coding agent.
 */
export interface ReadingWords {
  kind: 'cut' | 'regraft' | 'take' | 'answer';
  /** The student's sentence, exactly as written. Never clipped, never judged for length here. */
  text: string;
  /** What it was about: the way cut or brought back, the starting idea taken, the coding agent's question. */
  about: string;
  seq: number; at: string;           // the moment, for the replay
}
/** One question to ask in person, with the facts on the record that raised it (none for a question every sheet gets). */
export interface ReadingAsk {
  prompt: string;
  /** To be asked (in the plan's `ask`), rather than in reserve. */
  asked: boolean;
  /** The flags to look at that end in this question. */
  flags: Flag[];
  /** How it went once it was asked: the latest mark. */
  mark?: DefenceMark;
}
/**
 * The record as it is read first, by the instructor and by the student alike: five rows, always in this order.
 * Every part is a pure function of the tree — no model writes any of it, and nothing here is a score.
 */
export interface Reading {
  /** 1 · what is on the page, against the rubric (set-aside checks left out). */
  checks: { met: number; of: number; unmet: CheckResult[] };
  /** 2 · the student's own sentences, in the order they were written. */
  words: ReadingWords[];
  /** 3 · whose the decisions were: the summary sentence and its counts. */
  whose: Summary;
  /** 4 · what to ask in person: every question to be asked, and every question a flag raised. */
  ask: ReadingAsk[];
  /** 5 · what the record cannot see: the student's own line, at hand-in, about help from outside Grove ('' when none). */
  outside: string;
}

// ───────────────────────── Spec (compiled from ink on the living line only) ─────────────────────────
export interface SpecLine { text: string; cardId: string; tick: boolean; reworded: boolean; given?: boolean }
export interface SpecFeature { id: string; n: number; title: SpecLine; doneWhen: SpecLine[]; screenIds: string[]; useIds: string[] }
export interface SpecScreen { id: string; name: SpecLine; wire: Wire; shows: string[]; isStart: boolean }
/** A command, call, step or part of existing code (projects other than 'app'). */
export interface SpecUse { id: string; name: SpecLine; examples: SpecLine[]; guards: SpecLine[]; shows: string[]; isStart: boolean }
export interface Spec {
  treeId: string;
  title: string;
  slug: string;
  project: ProjectType;
  problem: SpecLine[]; people: SpecLine[]; observations: SpecLine[]; today: SpecLine[]; signals: SpecLine[];
  approach: SpecLine[]; tradeoffs: SpecLine[];
  features: SpecFeature[]; outOfScope: SpecLine[];
  screens: SpecScreen[];              // project 'app'
  uses: SpecUse[];                    // every other project
  data: SpecLine[]; rules: SpecLine[];
  clarifications: { q: SpecLine; a: SpecLine; askedBy: string }[];
  openQuestions: SpecLine[];
  dropped: { name: string; reason: string }[];
  inkCount: number; tickCount: number;
}
/** path → file contents (utf-8 text). Exporters return these; the server zips them. */
export type FileMap = Record<string, string>;
export type ExportTarget = 'speckit' | 'kiro' | 'figma' | 'markdown' | 'record';

// ───────────────────────── Course, people, settings ─────────────────────────
export type Role = 'student' | 'instructor';
export interface User { id: string; name: string; email: string; role: Role }
/**
 * starter = may a stuck student ask the pencil for one starting idea on this stage (default: off on stages 1–2, on from 3).
 * Speaking is not here: it is a way of writing, not a move of the agent's, so no setting turns it off.
 */
export interface AiStagePolicy { skeptic: boolean; sketcher: boolean; starter: boolean }
/** Kinds an instructor may give with an assignment (top-level kinds only; never screens, uses, questions or children). */
export type GivenKind = 'observation' | 'person' | 'problem' | 'today' | 'signal' | 'approach' | 'feature' | 'cut' | 'data' | 'rule';
/** One mark printed on every sheet of the assignment. `id` becomes the card id on each tree. */
export interface GivenMark { id: string; stage: StageId; kind: GivenKind; text: string }
export interface AssignmentSettings {
  ai: { enabled: boolean; stages: Record<StageId, AiStagePolicy> };
  points: Record<string, number>;     // check id → points
  thinReasonWords: number;            // prune reasons / answers with fewer words are flagged (default 4)
  requireReasonWords: number;         // minimum words to prune at all (default 1 — "a sentence" is nudged, not forced)
  /** What kind of thing is being specified (default 'app'). Applies to sheets started after it is set. */
  project: ProjectType;
  /** Marks given with the assignment (default none). Written onto each sheet when it is started. */
  given: GivenMark[];
  /**
   * The worksheet's own help for a stuck student — not the AI, so it works with the pencil put away.
   * questions = rung 1 · examples = rung 2 · extra = the instructor's own worked examples (at most 20).
   */
  help: { questions: boolean; examples: boolean; extra: HelpExample[] };
  /** Points for the defence line, "Explained their own sheet". 0 (default) = the assignment has no such line. */
  defencePoints: number;
  /**
   * The draw of the read list (§4.10): one handed-in sheet in this many, of those with nothing to look at, is read
   * closely all the same — and at least three. Default 10. 1 = every sheet; 0 = no draw (only what the flags pick).
   */
  readOneIn: number;
}
export interface Assignment {
  id: string; courseId: string; courseTitle: string; title: string; brief: string;
  settings: AssignmentSettings; maxPoints: number; dueAt?: string;
}
export interface Grade {
  treeId: string; score: number; max: number; comment: string;
  overrides: Record<string, { pass: boolean; note?: string }>;
  gradedAt: string; gradingSeconds: number; passedBack: boolean; passbackDetail?: string;
  /** The instructor's mark for "Explained their own sheet"; present only when the assignment has that line. Counted in score and max. */
  defence?: { points: number; max: number };
}
export interface TreeMeta {
  id: string; assignmentId: string; studentId: string; studentName: string;
  title: string; createdAt: string; submittedAt?: string | null; eventCount: number; headHash: string;
  grade?: Grade | null;
}

// ───────────────────────── API DTOs ─────────────────────────
export interface MeResponse {
  user: User;
  assignment: Assignment | null;
  treeId: string | null;              // student: their tree for this assignment
  /** Which agent answers now; `why` only when it is the built-in offline one: no key is set, AI was set to offline, or the API refused the key. */
  ai: { engine: 'claude' | 'offline'; why?: 'no-key' | 'off' | 'refused' };
  launch: { via: 'lti' | 'dev'; returnUrl?: string };
}
/** Why a handed-in sheet is on the list to be read closely (§4.10): its record raised a question, or the draw picked it. */
export type ReadReason = 'flag' | 'draw';
/** `read` — set once the sheet is handed in and on the read list; the student sees it too (invariant 10). */
export interface TreeResponse { meta: TreeMeta; assignment: Assignment; events: GroveEvent[]; canWrite: boolean; read?: ReadReason | null }
export interface AppendResponse { events: GroveEvent[] }
export interface AiRequestBody { role: 'skeptic' | 'sketcher'; stage: StageId; leafId: string; focusCardId?: string }
export interface AiResponse { events: GroveEvent[]; engine: 'claude' | 'offline'; message?: string }
/** POST /api/trees/:id/help — rungs 1 and 2 (no model). */
export interface HelpRequestBody { leafId: string; stage: StageId; kind: CardKind; rung: 1 | 2 }
/** `openers` — rung 1: up to three sentence openers for that line (the worksheet's; never an idea). */
export interface HelpResponse { events: GroveEvent[]; openers?: string[]; example?: { about: string; text: string; own: boolean } | null }
/** POST /api/trees/:id/start — rung 3. Answers as newline-delimited JSON, one StartChunk per line. */
export interface StartRequestBody { leafId: string; stage: StageId; kind: CardKind }
export type StartChunk =
  | { delta: string }                                                        // the idea, as it is written
  | { done: true; events: GroveEvent[]; engine: 'claude' | 'offline'; message?: string }
  | { error: string };
export interface DefenceRequest { prompt: string; outcome: DefenceOutcome; note?: string }
export interface HandoffInfo { id: string; token: string; target: 'dryrun' | 'agent'; specUrl: string; questionsUrl: string; answersUrl: string; mcpConfig: string; agentsMd: string }
export interface HandoffResponse { events: GroveEvent[]; handoff: HandoffInfo }
export interface VerifyResponse { ok: boolean; count: number; headHash: string; brokenAtSeq?: number; submittedHeadHash?: string; lmsAnchoredHash?: string; anchoredMatches?: boolean }
export interface OrchardRow {
  meta: TreeMeta;
  stageReached: StageId; checksPassed: number; checksTotal: number;
  summary: Summary;
  /**
   * On the list to be read closely (§4.10): handed in, and either its record raised a question or the draw picked it.
   * The row does not say which — nor how many flags a sheet has: that is read inside the sheet, after the student's own words.
   */
  read: boolean;
  /** 1-based place in the order students are called for the defence: a fixed-seed shuffle, so being first means nothing. */
  callOrder: number;
  /** How many defence prompts to ask this student: 1, or 3 for a sheet to be read closely (a flag to look at, or the draw). */
  defenceToAsk: number;
  /** Minimal branch skeleton for drawing the miniature tree. */
  shape: { id: string; parentId: string | null; fromStage: StageId; pruned: boolean; onLivingLine: boolean; ink: number; ticks: number }[];
}
export interface OrchardResponse {
  assignment: Assignment; rows: OrchardRow[]; notStarted: User[];
  /** The ladder of help across the class: the sum of every row's `summary.help`. */
  help: Summary['help'];
}
/** `defencePoints` = the instructor's mark for the defence line (0 … settings.defencePoints); ignored when the assignment has no such line. */
export interface GradeRequest { overrides: Record<string, { pass: boolean; note?: string }>; comment: string; gradingSeconds: number; score?: number; defencePoints?: number }
/** (Slips stored before 9 Dec 2026 also hold `tookLessTime`; the question is no longer asked — §3.2 item 11.) */
export interface PilotFeedback { assignmentId: string; showedWhatNeeded: 'yes' | 'partly' | 'no'; caughtSomething: 'yes' | 'no'; notes: string }
