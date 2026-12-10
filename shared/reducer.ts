import { BUILDER, HELPER } from './names';
import type {
  Actor, AiRole, Branch, Card, CardKind, DefenceMark, DefenceOutcome, GroveEvent, GroveEventBody, HelpAsk, NewCard,
  ProjectType, StageId, TreeState,
} from './types';
import { GIVEN_KIND_STAGE, KIND_LABELS, canStart, isProjectType, projectDef, stuckKinds } from './stages';
import { hasOwn, helpAsked, isCut, isDictated, isLeaf, livingLeaves, ownerOf, pathTo } from './view';

/** Kinds that must hang under a parent of a given kind. */
const NEEDS_PARENT: Partial<Record<CardKind, CardKind>> = {
  tradeoff: 'approach', done: 'feature', answer: 'question', example: 'use', guard: 'use',
};
const PARENT_MISSING: Partial<Record<CardKind, string>> = {
  tradeoff: 'A cost belongs under an approach.',
  done: 'A "done when" belongs under a feature.',
  answer: 'An answer belongs under a question.',
};
/** The sentence for a child with no parent, in the project's own words ("An example belongs under a command."). */
function parentMissing(kind: CardKind, project: ProjectType): string {
  if (kind === 'example' || kind === 'guard') {
    const p = projectDef(project);
    const label = p.sketch.labels[kind] ?? KIND_LABELS[kind];
    const what = label === 'for example' ? 'An example' : `A "${label}"`;
    return `${what} belongs under a ${p.sketch.one}.`;
  }
  return PARENT_MISSING[kind] ?? 'That mark needs a parent.';
}
/** "write a command", "name a step" — the verb comes from the project's own prompt for the line. */
function useInstead(project: ProjectType): string {
  // (the line's placeholder is an opener now, not an instruction, so the verb is no longer read from it)
  return `${project === 'extension' || project === 'data' ? 'name' : 'write'} a ${projectDef(project).sketch.one}`;
}
/** Kinds with an `isStart` flag: one of them at most is the start on a line. */
const HAS_START = new Set<CardKind>(['screen', 'use']);
/** A starting idea: the one mark the pencil's fourth move, the starter, ever writes (CLAUDE.md §4.7). */
const isStarter = (c: Pick<Card, 'origin' | 'aiRole'>): boolean => c.origin === 'ai' && c.aiRole === 'starter';
/** What every refusal to change a given mark says (CLAUDE.md §4.5). */
export const GIVEN_LOCKED = 'This came with the assignment. It stays as it is.';

export function emptyTree(treeId: string): TreeState {
  return {
    treeId, title: '', branches: {}, branchOrder: [], cards: {}, talks: [], aiRequests: [], handoffs: [],
    tip: '', stageAt: 1, submitted: null, seq: 0, headHash: '', project: 'app', help: [], defence: [],
  };
}

/** State as of the whole history, or as of `uptoSeq` (inclusive). */
export function replay(events: GroveEvent[], uptoSeq?: number): TreeState {
  let s = emptyTree(events.length ? events[0].treeId : '');
  for (const e of events) {
    if (uptoSeq !== undefined && e.seq > uptoSeq) break;
    s = apply(s, e);
  }
  return s;
}

function born(state: TreeState, nc: NewCard, e: GroveEvent, extra: Partial<Card>): Card {
  const owner = state.branches[state.tip] ? ownerOf(state, state.tip, nc.stage) : undefined;
  const card: Card = {
    id: nc.id,
    branchId: owner ? owner.id : state.tip,
    stage: nc.stage,
    kind: nc.kind,
    text: nc.text,
    origin: 'student',
    state: 'ink',
    tick: false,
    reworded: false,
    order: e.seq,
    createdSeq: e.seq,
    createdAt: e.at,
  };
  if (nc.parentId) card.parentId = nc.parentId;
  if (nc.wire) card.wire = nc.wire;
  if (nc.shows) card.shows = nc.shows;
  if (nc.isStart !== undefined) card.isStart = nc.isStart;
  if (nc.pasted) card.pasted = true;
  if (nc.spoken) card.spoken = true;
  Object.assign(card, extra);
  for (const k of Object.keys(card) as (keyof Card)[]) if (card[k] === undefined) delete card[k];
  return card;
}

/** When one screen (or one command, one step) becomes the start, the others on the same line stop being it. */
function clearOtherStarts(s: TreeState, cards: Record<string, Card>, keepId: string): void {
  const keep = cards[keepId];
  if (!keep || !HAS_START.has(keep.kind)) return;
  const ids = new Set<string>([keep.branchId]);
  for (const b of pathTo(s, s.tip)) ids.add(b.id);
  for (const b of pathTo(s, keep.branchId)) ids.add(b.id);
  for (const id of Object.keys(cards)) {
    const c = cards[id];
    if (c.id !== keepId && c.kind === keep.kind && c.isStart && ids.has(c.branchId)) cards[id] = { ...c, isStart: false };
  }
}

/** Pure: returns a new state. Unknown event types change nothing but still advance seq / headHash. */
export function apply(state: TreeState, e: GroveEvent): TreeState {
  const s: TreeState = {
    ...state,
    seq: e.seq,
    headHash: e.hash,
    lastAt: e.at,
    startedAt: state.startedAt ?? e.at,
    help: state.help ?? [],
    defence: state.defence ?? [],
  };
  const b = e.body;
  switch (b.type) {
    case 'tree.planted': {
      const trunk: Branch = {
        id: b.trunkId, parentId: null, fromStage: 1, name: b.trunkName ?? 'Trunk', status: 'living',
        history: [], createdSeq: e.seq, createdAt: e.at,
      };
      s.title = b.title;
      s.branches = { ...state.branches, [trunk.id]: trunk };
      s.branchOrder = [...state.branchOrder.filter((id) => id !== trunk.id), trunk.id];
      s.tip = trunk.id;
      s.stageAt = 1;
      s.project = isProjectType(b.project) ? b.project : 'app';
      break;
    }
    case 'tree.titled':
      s.title = b.title;
      break;
    case 'stage.entered':
      s.stageAt = b.stage;
      break;
    case 'tip.moved':
      if (state.branches[b.branchId]) s.tip = b.branchId;
      break;

    case 'card.written': {
      const nc = b.card;
      if (state.cards[nc.id]?.origin === 'instructor') break; // a given mark is never written over
      const card = born(state, nc, e, {
        origin: 'student', state: 'ink', tick: false,
        qSource: nc.kind === 'question' ? nc.qSource ?? 'student' : undefined,
        inkedSeq: e.seq, inkedAt: e.at,
      });
      const cards = { ...state.cards, [card.id]: card };
      if (HAS_START.has(card.kind) && card.isStart) clearOtherStarts(state, cards, card.id);
      s.cards = cards;
      break;
    }
    case 'card.given': {
      // A mark printed on the sheet with the assignment: in ink, no tick, on the first root branch —
      // and, through cardsInView, on every branch. Nothing but the words is taken from the event.
      const nc = b.card;
      const card = born(state, nc, e, {
        origin: 'instructor', state: 'ink', tick: false, reworded: false,
        branchId: state.branchOrder[0] ?? state.tip,
        parentId: undefined, wire: undefined, shows: undefined, isStart: undefined, pasted: undefined, spoken: undefined,
        inkedSeq: e.seq, inkedAt: e.at,
      });
      s.cards = { ...state.cards, [card.id]: card };
      break;
    }
    case 'card.pencilled': {
      const nc = b.card;
      if (state.cards[nc.id]?.origin === 'instructor') break;
      const card = born(state, nc, e, {
        origin: 'ai', aiRole: b.role, state: 'pencil', tick: false,
        spoken: undefined, // only a mark the student wrote says how it was said
        fromTalkId: nc.fromTalkId,
        qSource: nc.kind === 'question' ? (b.role === 'skeptic' ? 'skeptic' : nc.qSource ?? 'student') : undefined,
        // Only a starting idea says what it grew from, and whether the student already had one of their own
        // (CLAUDE.md §4.7). No other event ever sets these two. If the draft does not say, the ask it
        // answers does: the pencil's ask is written just before its start, and was checked against the page.
        fromId: b.role === 'starter' && typeof nc.fromId === 'string' && nc.fromId ? nc.fromId : undefined,
        hadOwn: b.role !== 'starter' ? undefined
          : typeof nc.hadOwn === 'boolean' ? nc.hadOwn
          : (state.help ?? []).findLast((h) => h.rung === 3 && h.stage === nc.stage && h.kind === nc.kind)?.hadOwn,
      });
      s.cards = { ...state.cards, [card.id]: card };
      break;
    }
    case 'agent.asked': {
      const nc = b.card;
      if (state.cards[nc.id]?.origin === 'instructor') break;
      const handoff = state.handoffs.find((h) => h.id === b.handoffId);
      const card = born(state, { ...nc, kind: 'question' }, e, {
        origin: 'ai', aiRole: 'agent', state: 'ink', tick: false, qSource: 'agent',
        handoffId: b.handoffId, agentName: nc.agentName ?? handoff?.agentName,
        isStart: undefined, wire: undefined, shows: undefined, spoken: undefined,
        inkedSeq: e.seq, inkedAt: e.at,
      });
      s.cards = { ...state.cards, [card.id]: card };
      break;
    }
    case 'card.inked': {
      const c = state.cards[b.cardId];
      if (!c || c.state !== 'pencil') break;
      // The tick marks what the agent proposed. What a student dictated on an older record was their own
      // words written down for them: it goes into ink like anything else of theirs, with no tick (§4.1).
      const inked: Card = { ...c, state: 'ink', tick: c.origin === 'ai' && !isDictated(c) ? true : c.tick, inkedSeq: e.seq, inkedAt: e.at };
      // A starting idea is inked with a sentence saying why; it stays beside the tick for good.
      // On any other mark a reason is ignored.
      if (isStarter(c) && typeof b.reason === 'string' && b.reason.trim()) inked.inkReason = b.reason.trim();
      s.cards = { ...state.cards, [c.id]: inked };
      break;
    }
    case 'card.erased': {
      const c = state.cards[b.cardId];
      if (!c || c.state === 'erased' || c.origin === 'instructor') break; // a given mark stays as given
      s.cards = { ...state.cards, [c.id]: { ...c, state: 'erased', erasedSeq: e.seq, erasedAt: e.at } };
      break;
    }
    case 'card.edited': {
      const c = state.cards[b.cardId];
      if (!c || c.origin === 'instructor') break; // a given mark stays as given
      const next: Card = { ...c, editedSeq: e.seq };
      if (b.text !== undefined && b.text !== c.text) {
        // Rewording the agent's proposal is on the record for good. Changing your own words — dictated ones
        // on an older record included — is just changing them.
        if (c.origin === 'ai' && !isDictated(c)) {
          next.reworded = true;
          next.originalText = c.originalText ?? c.text; // keep the first AI wording
        }
        next.text = b.text;
      }
      if (b.wire !== undefined) next.wire = b.wire;
      if (b.shows !== undefined) next.shows = b.shows;
      if (b.isStart !== undefined) next.isStart = b.isStart;
      if (b.pasted !== undefined) next.pasted = b.pasted;
      const cards = { ...state.cards, [c.id]: next };
      if (HAS_START.has(next.kind) && b.isStart === true) clearOtherStarts(state, cards, c.id);
      s.cards = cards;
      break;
    }
    case 'card.moved': {
      const c = state.cards[b.cardId];
      if (!c || c.origin === 'instructor') break; // a given mark stays as given
      s.cards = { ...state.cards, [c.id]: { ...c, order: b.order } };
      break;
    }

    case 'talk.said': {
      const talk = { id: b.talkId, text: b.text, stage: b.stage, seq: e.seq, at: e.at } as TreeState['talks'][number];
      if (b.viaVoice !== undefined) talk.viaVoice = b.viaVoice;
      s.talks = [...state.talks, talk];
      break;
    }
    case 'ai.asked': {
      const req = { requestId: b.requestId, role: b.role, stage: b.stage, seq: e.seq, at: e.at, produced: b.produced } as TreeState['aiRequests'][number];
      if (b.engine !== undefined) req.engine = b.engine;
      s.aiRequests = [...state.aiRequests, req];
      break;
    }
    case 'handoff.opened': {
      const h = { id: b.handoffId, target: b.target, specHash: b.specHash, seq: e.seq, at: e.at } as TreeState['handoffs'][number];
      if (b.agentName !== undefined) h.agentName = b.agentName;
      s.handoffs = [...state.handoffs, h];
      break;
    }

    case 'branch.forked': {
      if (!state.branches[b.leafId]) break;
      const O = ownerOf(state, b.leafId, b.atStage);
      if (!O) break;
      const branches = { ...state.branches };
      const order = [...state.branchOrder];
      const mk = (id: string, name: string, parentId: string | null): Branch => ({
        id, parentId, fromStage: b.atStage, name, status: 'living', history: [], createdSeq: e.seq, createdAt: e.at,
      });
      if (O.fromStage === b.atStage) {
        // The owner already starts here: the new branch is its sibling.
        branches[b.newBranchId] = mk(b.newBranchId, b.name, O.parentId);
        order.push(b.newBranchId);
      } else {
        // Split the owner: A carries on with what was already there from atStage on; B is the new way.
        const A = mk(b.splitBranchId, b.splitName && b.splitName.trim() ? b.splitName : O.name, O.id);
        for (const id of state.branchOrder) {
          const c = branches[id];
          if (c && c.parentId === O.id) branches[id] = { ...c, parentId: A.id };
        }
        branches[A.id] = A;
        order.push(A.id);
        const cards = { ...state.cards };
        for (const id of Object.keys(cards)) {
          const c = cards[id];
          // A given mark never changes hands: it is on every branch already (CLAUDE.md §4.5).
          if (c.origin === 'instructor') continue;
          if (c.branchId === O.id && c.stage >= b.atStage) cards[id] = { ...c, branchId: A.id };
        }
        s.cards = cards;
        branches[b.newBranchId] = mk(b.newBranchId, b.name, O.id);
        order.push(b.newBranchId);
      }
      s.branches = branches;
      s.branchOrder = order;
      s.tip = b.newBranchId;
      break;
    }
    case 'branch.renamed': {
      const br = state.branches[b.branchId];
      if (!br) break;
      s.branches = { ...state.branches, [br.id]: { ...br, name: b.name } };
      break;
    }
    case 'branch.pruned': {
      const br = state.branches[b.branchId];
      if (!br) break;
      s.branches = {
        ...state.branches,
        [br.id]: {
          ...br, status: 'pruned', pruneReason: b.reason, prunedSeq: e.seq, prunedAt: e.at,
          history: [...br.history, { kind: 'pruned', reason: b.reason, seq: e.seq, at: e.at }],
        },
      };
      if (!s.branches[s.tip] || isCut(s, s.tip) || !isLeaf(s, s.tip)) {
        const living = livingLeaves(s);
        if (living.length) s.tip = living[0].id;
      }
      break;
    }
    case 'branch.regrafted': {
      const br = state.branches[b.branchId];
      if (!br) break;
      const { pruneReason: _r, prunedSeq: _s, prunedAt: _a, ...rest } = br;
      void _r; void _s; void _a;
      s.branches = {
        ...state.branches,
        [br.id]: {
          ...rest, status: 'living',
          history: [...br.history, { kind: 'regrafted', reason: b.reason, seq: e.seq, at: e.at }],
        },
      };
      break;
    }

    case 'help.asked': {
      const ask: HelpAsk = { seq: e.seq, at: e.at, stage: b.stage, kind: b.kind, rung: b.rung, hadOwn: b.hadOwn === true };
      s.help = [...(state.help ?? []), ask];
      break;
    }
    case 'defence.recorded': {
      const mark: DefenceMark = { seq: e.seq, at: e.at, prompt: b.prompt, outcome: b.outcome };
      if (typeof b.note === 'string' && b.note.trim()) mark.note = b.note;
      s.defence = [...(state.defence ?? []), mark];
      break;
    }

    case 'tree.submitted': {
      const sub: NonNullable<TreeState['submitted']> = { seq: e.seq, at: e.at, headHash: state.headHash };
      if (b.note !== undefined) sub.note = b.note;
      s.submitted = sub;
      break;
    }
    case 'tree.reopened':
      s.submitted = null;
      break;

    default:
      break; // unknown: ignored, but seq / headHash still advance
  }
  return s;
}

// ───────────────────────── validation ─────────────────────────

const isStage = (n: unknown): n is StageId => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6;
const words = (t: unknown): number => (typeof t === 'string' ? t.trim().split(/\s+/).filter(Boolean).length : 0);
const blank = (t: unknown): boolean => typeof t !== 'string' || t.trim() === '';

const AI_ONLY = new Set<string>(['card.pencilled', 'ai.asked']);
const KNOWN = new Set<string>([
  'tree.planted', 'tree.titled', 'stage.entered', 'tip.moved', 'card.written', 'card.given', 'card.pencilled', 'card.inked',
  'card.erased', 'card.edited', 'card.moved', 'talk.said', 'ai.asked', 'branch.forked', 'branch.renamed',
  'branch.pruned', 'branch.regrafted', 'handoff.opened', 'agent.asked', 'help.asked', 'defence.recorded',
  'tree.submitted', 'tree.reopened',
]);

function permission(body: GroveEventBody, actor: Actor): string | null {
  const type: string = body.type;
  if (type === 'help.asked') {
    // The ladder of help (CLAUDE.md §4.7). Rungs 1 and 2 are the worksheet answering the student; the
    // third rung is the pencil's, written just before the start it gives.
    if ((body as { rung?: unknown }).rung === 3) {
      return actor === 'ai' || actor === 'system' ? null : `Only ${HELPER.the} can give a start.`;
    }
    return actor === 'student' || actor === 'system' ? null : 'Only the student can ask the page for help.';
  }
  if (type === 'defence.recorded') {
    return actor === 'instructor' || actor === 'system' ? null : 'Only the instructor can record how the defence went.';
  }
  if (AI_ONLY.has(type)) {
    // 'system' is allowed so seeded demo histories can be written; students and agents never are.
    return actor === 'ai' || actor === 'system' ? null : `Only ${HELPER.the} can add pencil marks.`;
  }
  if (type === 'card.given') {
    // Written server-side when the sheet is started; nobody signed in as a student, the pencil or an agent can.
    return actor === 'instructor' || actor === 'system' ? null : 'Only the instructor can give a mark with the assignment.';
  }
  if (type === 'agent.asked') {
    return actor === 'agent' || actor === 'system' ? null : 'Only a coding agent can ask an agent question.';
  }
  if (type === 'handoff.opened') {
    // Opened server-side when the student hands the spec over.
    return actor === 'agent' || actor === 'system' || actor === 'student' ? null : 'Only the student can hand the spec to a coding agent.';
  }
  if (type === 'tree.reopened') {
    return actor === 'instructor' || actor === 'system' ? null : 'Only the instructor can reopen a tree.';
  }
  if (type === 'talk.said') {
    // Recorded alongside the AI request it fed (CLAUDE.md §9).
    return actor === 'student' || actor === 'system' || actor === 'ai' ? null : `Only the student can talk to ${HELPER.the}.`;
  }
  if (actor === 'student' || actor === 'system') return null;
  if (actor === 'ai') return `${HELPER.The} can only add pencil marks.`;
  if (actor === 'agent') return 'A coding agent can only ask questions.';
  return 'Only the student can change their own tree.';
}

function checkNewCard(state: TreeState, nc: NewCard | undefined, kind: CardKind | undefined): string | null {
  if (!nc || typeof nc !== 'object') return 'There is no mark to add.';
  if (blank(nc.id)) return 'That mark needs an id.';
  if (state.cards[nc.id]) return 'That mark is already on the sheet.';
  if (!isStage(nc.stage)) return 'That is not one of the six stages.';
  const k = kind ?? nc.kind;
  if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(KIND_SET, k)) return 'Grove does not know that kind of mark.';
  // What the Sketch page holds depends on the project: screens on an app, uses everywhere else (CLAUDE.md §4.6).
  const project = state.project ?? 'app';
  if (k === 'screen' && project !== 'app') return `This sheet has no screens — ${useInstead(project)} instead.`;
  if ((k === 'use' || k === 'example' || k === 'guard') && project === 'app') return 'An app is sketched in screens.';
  if (blank(nc.text)) return k === 'screen' ? 'Give the screen a name.' : 'Write something first.';
  const need = NEEDS_PARENT[k];
  if (need) {
    const p = nc.parentId ? state.cards[nc.parentId] : undefined;
    if (!p || p.kind !== need) return parentMissing(k, project);
    if (p.state === 'erased') return 'The mark this belongs under has been rubbed out.';
  } else if (nc.parentId && !state.cards[nc.parentId]) {
    return 'The mark this is pinned to is not on the sheet.';
  }
  return null;
}

const KIND_SET: Record<CardKind, true> = {
  observation: true, person: true, problem: true, today: true, signal: true, approach: true, tradeoff: true,
  feature: true, done: true, cut: true, screen: true, use: true, example: true, guard: true,
  data: true, rule: true, question: true, answer: true, note: true,
};
const ROLES: AiRole[] = ['scribe', 'skeptic', 'sketcher', 'starter', 'agent'];
const OUTCOMES: DefenceOutcome[] = ['explained', 'with-help', 'could-not'];
/** The sentences the ladder of help refuses with, where more than one rule says them. */
const NOT_A_START = `${HELPER.The} does not start that kind of line.`;
const ONLY_A_START = `Only a starting idea from ${HELPER.the} says what it grew from.`;
/** `fromId` and `hadOwn` belong to a starting idea alone; nothing else may be created carrying them. */
const claimsStart = (nc: NewCard | undefined): boolean => !!nc && (nc.fromId !== undefined || nc.hadOwn !== undefined);

/** What a retired move answers with: nothing writes down what a student says but the student. */
export const SAY_IT_ON_THE_LINE = `${HELPER.The} no longer writes down what you say. Say it on the line: it is yours.`;

/**
 * The pencil starts; it never finishes (CLAUDE.md §4.7). What each move may pencil: the starter one
 * top-level starting idea per ask, the sketcher top-level screens or uses, the skeptic questions. Nothing
 * pencils a cost, a "done when", an example or a "goes wrong when": the scribe, which once wrote those down
 * from the student's talk, is retired — what a student says is written by them, in ink (`card.written`).
 */
function checkRole(state: TreeState, nc: NewCard, role: AiRole): string | null {
  const hangs = nc.parentId !== undefined && nc.parentId !== null && nc.parentId !== '';
  switch (role) {
    case 'starter': {
      if (!canStart(nc.kind)) return NOT_A_START;
      if (hangs) return 'A starting idea stands on its own line. It cannot hang under another mark.';
      let given = 0;
      for (const id in state.cards) {
        const c = state.cards[id];
        if (isStarter(c) && c.stage === nc.stage && c.kind === nc.kind) given += 1;
      }
      if (given >= helpAsked(state, nc.stage, nc.kind, 3)) return `${HELPER.The} gives one start each time it is asked.`;
      return null;
    }
    case 'sketcher': {
      if (nc.kind !== 'screen' && nc.kind !== 'use') return `The sketcher only sketches ${projectDef(state.project).sketch.many}.`;
      if (hangs) return 'A sketch stands on its own. It cannot hang under another mark.';
      return null;
    }
    case 'skeptic':
      return nc.kind === 'question' ? null : 'The skeptic only asks questions.';
    case 'agent':
      return nc.kind === 'question' ? null : 'A coding agent can only ask questions.';
    default:
      return SAY_IT_ON_THE_LINE; // the scribe: old records replay their dictated marks; no new one is taken
  }
}

/** null = fine; otherwise a short sentence a person can read. */
/** The record is append-only, so nothing unbounded may be written into it. Generous, but finite. */
export const LIMITS = { text: 4000, title: 200, name: 80, reason: 2000, note: 2000, parts: 60, shows: 60 } as const;
const len = (v: unknown): number => (typeof v === 'string' ? v.length : 0);
function tooLong(state: TreeState, body: GroveEventBody): string | null {
  const wireTooBig = (w: { els?: unknown[] } | undefined) => (Array.isArray(w?.els) ? w.els.length : 0) > LIMITS.parts;
  const showsTooBig = (v: unknown) => Array.isArray(v) && v.length > LIMITS.shows;
  const tooMany = (kind: CardKind | undefined) =>
    kind === 'use' ? `That ${projectDef(state.project).sketch.one} covers too many things.` : 'That screen shows too many things.';
  switch (body.type) {
    case 'card.written':
    case 'card.given':
    case 'card.pencilled':
    case 'agent.asked':
      if (len(body.card?.text) > LIMITS.text) return `That mark is too long. Keep it under ${LIMITS.text} characters.`;
      if (wireTooBig(body.card?.wire)) return `That sketch has too many parts. Keep it under ${LIMITS.parts}.`;
      if (showsTooBig(body.card?.shows)) return tooMany(body.card?.kind);
      return null;
    case 'card.edited':
      if (len(body.text) > LIMITS.text) return `That mark is too long. Keep it under ${LIMITS.text} characters.`;
      if (wireTooBig(body.wire)) return `That sketch has too many parts. Keep it under ${LIMITS.parts}.`;
      if (showsTooBig(body.shows)) return tooMany(state.cards[body.cardId]?.kind);
      return null;
    case 'tree.titled':
      return len(body.title) > LIMITS.title ? `That title is too long. Keep it under ${LIMITS.title} characters.` : null;
    case 'branch.forked':
      return len(body.name) > LIMITS.name || len(body.splitName) > LIMITS.name ? `A branch name is a few words. Keep it under ${LIMITS.name} characters.` : null;
    case 'branch.renamed':
      return len(body.name) > LIMITS.name ? `A branch name is a few words. Keep it under ${LIMITS.name} characters.` : null;
    case 'branch.pruned':
    case 'branch.regrafted':
      return len(body.reason) > LIMITS.reason ? `That reason is too long. Keep it under ${LIMITS.reason} characters.` : null;
    case 'tree.submitted':
      return len(body.note) > LIMITS.note ? `That note is too long. Keep it under ${LIMITS.note} characters.` : null;
    case 'card.inked':
      // Bounded on every mark: the event is kept in the record even where the reducer ignores the reason.
      return len(body.reason) > LIMITS.reason ? `That reason is too long. Keep it under ${LIMITS.reason} characters.` : null;
    case 'defence.recorded':
      if (len(body.prompt) > LIMITS.text) return `That question is too long. Keep it under ${LIMITS.text} characters.`;
      return len(body.note) > LIMITS.note ? `That note is too long. Keep it under ${LIMITS.note} characters.` : null;
    default:
      return null;
  }
}

export function validate(state: TreeState, body: GroveEventBody, actor: Actor): string | null {
  if (!body || typeof body !== 'object' || !KNOWN.has((body as { type?: string }).type ?? '')) {
    return 'Grove does not know that step.';
  }
  const planted = state.branchOrder.length > 0;
  if (body.type === 'tree.planted') {
    if (planted || state.seq > 0) return 'This tree is already planted.';
    if (blank(body.trunkId)) return 'The tree needs a trunk.';
    if (body.project !== undefined && !isProjectType(body.project)) return 'Grove does not know that kind of project.';
    return permission(body, actor);
  }
  if (!planted) return 'This tree has not been planted yet.';
  // A handed-in tree is read-only until it is reopened — except that the defence, which happens in person
  // after hand-in, can still be recorded on it (CLAUDE.md §4.8).
  if (state.submitted && body.type !== 'tree.reopened' && body.type !== 'defence.recorded') return 'This tree has been handed in.';
  const denied = permission(body, actor);
  if (denied) return denied;
  const long = tooLong(state, body);
  if (long) return long;

  switch (body.type) {
    case 'tree.titled':
      return blank(body.title) ? 'Give the tree a title.' : null;
    case 'stage.entered':
      return isStage(body.stage) ? null : 'That is not one of the six stages.';
    case 'tip.moved': {
      if (!state.branches[body.branchId]) return 'That branch is not on the tree.';
      if (!isLeaf(state, body.branchId)) return 'You can only work at the end of a branch.';
      if (isCut(state, body.branchId)) return 'That branch has been cut. Regraft it to work on it.';
      return null;
    }

    case 'card.written': {
      const bad = checkNewCard(state, body.card, undefined);
      if (bad) return bad;
      if (claimsStart(body.card)) return ONLY_A_START;
      if (actor === 'student' && body.card.kind === 'question' && body.card.qSource === 'agent') {
        return 'Only a coding agent can ask an agent question.';
      }
      // A question the student writes is the student's: it cannot be signed with the skeptic's name.
      if (actor === 'student' && body.card.kind === 'question' && body.card.qSource && body.card.qSource !== 'student') {
        return `A question you write is yours. Only ${HELPER.the} can ask as the skeptic.`;
      }
      return null;
    }
    case 'card.given': {
      const bad = checkNewCard(state, body.card, undefined);
      if (bad) return bad;
      const kind = body.card.kind;
      if (!Object.prototype.hasOwnProperty.call(GIVEN_KIND_STAGE, kind)) return 'That kind of mark cannot be given with an assignment.';
      if (body.card.stage !== GIVEN_KIND_STAGE[kind as keyof typeof GIVEN_KIND_STAGE]) return 'A given mark is on the wrong page for its kind.';
      if (body.card.parentId !== undefined && body.card.parentId !== null && body.card.parentId !== '') {
        return 'A given mark stands on its own. It cannot hang under another mark.';
      }
      if (claimsStart(body.card)) return ONLY_A_START;
      return null;
    }
    case 'card.pencilled': {
      const bad = checkNewCard(state, body.card, undefined);
      if (bad) return bad;
      if (!ROLES.includes(body.role)) return 'Grove does not know that move.';
      if (body.card.kind === 'answer') {
        const q = body.card.parentId ? state.cards[body.card.parentId] : undefined;
        if (q && q.qSource === 'agent') return `${HELPER.The} does not help with ${BUILDER.its} questions. They are yours to answer.`;
      }
      if (body.role !== 'starter' && claimsStart(body.card)) return ONLY_A_START;
      return checkRole(state, body.card, body.role);
    }
    case 'agent.asked': {
      if (body.card && body.card.kind !== 'question') return 'A coding agent can only ask questions.';
      const bad = checkNewCard(state, body.card, 'question');
      if (bad) return bad;
      if (blank(body.handoffId)) return "A coding agent's question needs the hand-off it came from.";
      if (claimsStart(body.card)) return ONLY_A_START;
      return null;
    }
    case 'card.inked': {
      const c = state.cards[body.cardId];
      if (!c) return 'That mark is not on the sheet.';
      if (c.state !== 'pencil') return c.state === 'ink' ? 'That mark is already in ink.' : 'That mark has been rubbed out.';
      if (isCut(state, c.branchId)) return 'That branch has been cut. Regraft it to change what is on it.';
      // A starting idea is taken with a sentence of the student's own (CLAUDE.md §4.7).
      if (isStarter(c) && blank(body.reason)) return 'Say why you are taking this.';
      return null;
    }
    case 'card.erased': {
      const c = state.cards[body.cardId];
      if (!c) return 'That mark is not on the sheet.';
      if (c.origin === 'instructor') return GIVEN_LOCKED;
      if (c.state === 'erased') return 'That mark has already been rubbed out.';
      if (isCut(state, c.branchId)) return 'That branch has been cut. Regraft it to change what is on it.';
      // Invariant 6: an agent's question comes back onto the sheet to be answered, not rubbed out.
      if (c.kind === 'question' && c.qSource === 'agent') return 'A coding agent asked this. It stays on the sheet until you answer it.';
      return null;
    }
    case 'card.edited': {
      const c = state.cards[body.cardId];
      if (!c) return 'That mark is not on the sheet.';
      if (c.origin === 'instructor') return GIVEN_LOCKED;
      if (c.state === 'erased') return 'That mark has been rubbed out.';
      if (isCut(state, c.branchId)) return 'That branch has been cut. Regraft it to change what is on it.';
      if (body.text !== undefined && blank(body.text)) {
        return c.kind === 'screen' ? 'Give the screen a name.' : 'A mark cannot be left empty. Rub it out instead.';
      }
      // The agent's words are the agent's: the question can be answered, not rewritten.
      if (c.kind === 'question' && c.qSource === 'agent' && body.text !== undefined && body.text !== c.text) {
        return 'A coding agent asked this in its own words. Answer it rather than rewording it.';
      }
      return null;
    }
    case 'card.moved': {
      const c = state.cards[body.cardId];
      if (!c) return 'That mark is not on the sheet.';
      if (c.origin === 'instructor') return GIVEN_LOCKED;
      if (c.state === 'erased') return 'That mark has been rubbed out.';
      if (isCut(state, c.branchId)) return 'That branch has been cut. Regraft it to change what is on it.';
      if (typeof body.order !== 'number' || !Number.isFinite(body.order)) return 'That is not a place on the page.';
      return null;
    }

    case 'talk.said':
      if (blank(body.talkId)) return 'That talk needs an id.';
      if (!isStage(body.stage)) return 'That is not one of the six stages.';
      return null;
    case 'ai.asked':
      if (blank(body.requestId)) return 'That request needs an id.';
      if (!isStage(body.stage)) return 'That is not one of the six stages.';
      return null;

    case 'branch.forked': {
      if (!isStage(body.atStage)) return 'A branch has to start at one of the six stages.';
      const leaf = state.branches[body.leafId];
      if (!leaf) return 'That branch is not on the tree.';
      if (!isLeaf(state, body.leafId) || isCut(state, body.leafId)) return 'You can only branch from a living branch you are working on.';
      if (blank(body.name)) return 'Give the new branch a name.';
      if (blank(body.newBranchId)) return 'The new branch needs an id.';
      if (state.branches[body.newBranchId]) return 'That branch is already on the tree.';
      const owner = ownerOf(state, body.leafId, body.atStage);
      if (owner && owner.fromStage !== body.atStage) {
        if (blank(body.splitBranchId)) return 'The branch being split needs an id for its other half.';
        if (body.splitBranchId === body.newBranchId) return 'The two new branches need different ids.';
      }
      if (!blank(body.splitBranchId) && state.branches[body.splitBranchId]) return 'That branch is already on the tree.';
      return null;
    }
    case 'branch.renamed':
      if (!state.branches[body.branchId]) return 'That branch is not on the tree.';
      if (isCut(state, body.branchId)) return 'That branch has been cut. Its name stays as it was when you cut it.';
      return blank(body.name) ? 'Give the branch a name.' : null;
    case 'branch.pruned': {
      const br = state.branches[body.branchId];
      if (!br) return 'That branch is not on the tree.';
      if (br.status !== 'living') return 'That branch has already been cut.';
      if (words(body.reason) < 1) return 'Say why you are cutting this.';
      const after: TreeState = { ...state, branches: { ...state.branches, [br.id]: { ...br, status: 'pruned' } } };
      if (livingLeaves(after).length < 1) return "You can't cut your last living branch.";
      return null;
    }
    case 'branch.regrafted': {
      const br = state.branches[body.branchId];
      if (!br) return 'That branch is not on the tree.';
      if (br.status !== 'pruned') return 'That branch has not been cut.';
      if (words(body.reason) < 1) return 'Say why you are bringing this back.';
      return null;
    }

    case 'help.asked': {
      if (!isStage(body.stage)) return 'That is not one of the six stages.';
      if (typeof body.kind !== 'string' || !stuckKinds(body.stage, state.project ?? 'app').includes(body.kind)) {
        return 'That is not a line on this page.';
      }
      if (body.rung !== 1 && body.rung !== 2 && body.rung !== 3) return 'That is not one of the three kinds of help.';
      // The record says whether the student already had one of their own: it has to be what the page shows.
      if (typeof body.hadOwn !== 'boolean' || body.hadOwn !== hasOwn(state, state.tip, body.stage, body.kind)) {
        return 'That does not match the page.';
      }
      // Nothing is gated: a start can be the first help asked for on a line (CLAUDE.md §4.7).
      if (body.rung === 3 && !canStart(body.kind)) return NOT_A_START;
      return null;
    }
    case 'defence.recorded':
      if (blank(body.prompt)) return 'Say which question was asked.';
      if (!OUTCOMES.includes(body.outcome)) return 'Say how it went: explained, explained with help, or could not explain.';
      if (body.note !== undefined && body.note !== null && typeof body.note !== 'string') return 'A note is a sentence or two.';
      return null;

    case 'handoff.opened':
      if (blank(body.handoffId)) return 'That hand-off needs an id.';
      if (state.handoffs.some((h) => h.id === body.handoffId)) return 'That hand-off is already open.';
      return null;
    case 'tree.submitted':
      return null;
    case 'tree.reopened':
      return state.submitted ? null : 'This tree has not been handed in.';
    default:
      return 'Grove does not know that step.';
  }
}
