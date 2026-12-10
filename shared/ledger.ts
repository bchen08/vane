/**
 * Grove — the ledger: decisions, the summary sentence, flags, defence prompts, sessions —
 * and what the pencil did (§4.3), the ladder of help (§4.7) and the defence (§4.8) as the record shows them.
 * Pure functions of (state, events). No AI, no I/O. See CLAUDE.md §4.3, §4.4, §4.7, §4.8.
 */
import { HELPER } from './names';
import type {
  AiRole, AssignmentSettings, Card, CardKind, Decision, DefenceMark, DefenceOutcome, Flag, GroveEvent, Origin,
  ProjectType, ReadReason, Summary, TreeState, Whose,
} from './types';
import { readOneInOf } from './checks';
import { featureWords, stageDef } from './stages';
import { cardsInView, isDictated, isGiven, isOwn } from './view';

const COMMITMENT_KINDS = new Set<CardKind>([
  'problem', 'approach', 'tradeoff', 'feature', 'done', 'cut', 'screen', 'use', 'example', 'guard', 'data', 'rule', 'answer',
]);
const SESSION_GAP_MS = 25 * 60 * 1000;
const FAST_INK_WINDOW_MS = 10 * 1000;
/** A pasted mark this long is noted on its line of the ledger as having arrived in one piece — a fact, never a flag (§3.2 item 12). */
export const LONG_PASTE = 280;
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function wordCount(text: string | undefined | null): number {
  return (text ?? '').trim().split(/\s+/).filter(Boolean).length;
}
function numWord(n: number): string {
  return n >= 0 && n < NUMBER_WORDS.length ? NUMBER_WORDS[n] : String(n);
}
function clip(text: string, max = 110): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}
function quote(text: string, max = 110): string {
  return `“${clip(text, max)}”`;
}
function ms(at: string): number {
  const t = Date.parse(at);
  return Number.isFinite(t) ? t : 0;
}
function allCards(s: TreeState): Card[] {
  return Object.values(s.cards ?? {});
}
function allBranches(s: TreeState) {
  const order = s.branchOrder ?? [];
  const seen = new Set(order);
  const rest = Object.keys(s.branches ?? {}).filter((id) => !seen.has(id));
  return [...order, ...rest].map((id) => s.branches[id]).filter(Boolean);
}
function inkAnswerOf(s: TreeState, questionId: string): Card | undefined {
  const answers = allCards(s).filter((c) => c.kind === 'answer' && c.parentId === questionId && c.state === 'ink');
  answers.sort((a, b) => (a.inkedSeq ?? a.createdSeq) - (b.inkedSeq ?? b.createdSeq));
  return answers[answers.length - 1];
}

/**
 * Where the wording of a mark came from. A mark given with the assignment is nobody's decision: 'given'.
 * What a student says is theirs exactly as what they type is: a spoken mark is written by the student, and a
 * mark dictated to the scribe on an older record is the student's too — never 'ai', never 'reworded'.
 */
export function whoseOf(c: Pick<Card, 'origin' | 'reworded' | 'aiRole'>): Whose {
  if (c.origin === 'instructor') return 'given';
  if (c.origin !== 'ai' || isDictated(c)) return 'student';
  return c.reworded ? 'reworded' : 'ai';
}

/**
 * What `moveOf` and `moveLabel` read: a card (its `origin` and `aiRole`) or a decision (its `move`).
 * Only a mark the agent first proposed has a move.
 */
export type MoveSource = { origin?: Origin; aiRole?: AiRole; move?: AiRole; hadOwn?: boolean };

/**
 * Which of the agent's moves first proposed the mark. `undefined` for a student's own mark — typed, pasted,
 * spoken, or dictated to the scribe on an older record — and for a given mark.
 */
export function moveOf(c: MoveSource | null | undefined): AiRole | undefined {
  if (!c) return undefined;
  if (c.move) return c.move === 'scribe' ? undefined : c.move;
  return c.origin === 'ai' && c.aiRole !== 'scribe' ? c.aiRole : undefined;
}

/**
 * Who is reading, which decides how the student is named. 'you' — the student reading their own sheet
 * (the tick, "Your record"). 'student' — the instructor's view and the record export ("the student's").
 * 'author' — DECISIONS.md and the provenance file, which travel with the spec ("the author's").
 * The facts are the same in all three; only the name changes.
 */
export type Voice = 'you' | 'student' | 'author';

const VOICE: Record<Voice, { whose: string; wrote: string }> = {
  you: { whose: 'your', wrote: 'you wrote your own' },
  student: { whose: "the student's", wrote: 'the student wrote their own' },
  author: { whose: "the author's", wrote: 'the author wrote their own' },
};
function voiceOf(v: Voice | undefined): Voice {
  return v === 'student' || v === 'author' ? v : 'you';
}

/**
 * What the pencil did, in one sentence — the same sentence beside the tick, in the ledger, in DECISIONS.md
 * and in the provenance file (CLAUDE.md §4.3). '' for a student's own mark and for a given mark.
 * `voice` says who is reading: the student ('you', the default), or someone reading about them.
 * `project` only changes what a feature is called: "Sketched from your steps" on a coding problem.
 */
export function moveLabel(c: MoveSource | null | undefined, voice: Voice = 'you', project?: ProjectType): string {
  const move = moveOf(c);
  if (!move) return '';
  const v = VOICE[voiceOf(voice)];
  switch (move) {
    case 'sketcher': return `Sketched from ${v.whose} ${featureWords(project ?? 'app').many}`;
    case 'starter': return `A starting idea, asked for ${c?.hadOwn ? 'after' : 'before'} ${v.wrote}`;
    case 'skeptic': return 'A question from the skeptic';
    case 'agent': return 'A question from the coding agent';
    default: return '';
  }
}

function tipInk(s: TreeState): Card[] {
  if (!s.tip || !s.branches?.[s.tip]) return [];
  return cardsInView(s, s.tip, { states: ['ink'] });
}
/** A starting idea (the third rung of the ladder of help, §4.7): a mark the pencil's `starter` move wrote. */
function isStart(c: Pick<Card, 'origin' | 'aiRole'>): boolean {
  return c.origin === 'ai' && c.aiRole === 'starter';
}
/** Starting ideas in ink on the living line, in page order. */
function inkedStarts(s: TreeState): Card[] {
  return tipInk(s).filter(isStart);
}

export function decisions(s: TreeState): Decision[] {
  const out: Decision[] = [];
  for (const c of tipInk(s)) {
    // A given mark is the instructor's, never a decision. What the student hangs under it is theirs,
    // and tipInk only holds the children written on this line.
    if (c.state !== 'ink' || isGiven(c) || !COMMITMENT_KINDS.has(c.kind)) continue;
    const d: Decision = {
      id: c.id, kind: c.kind, stage: c.stage, text: c.text, whose: whoseOf(c),
      seq: c.inkedSeq ?? c.createdSeq, at: c.inkedAt ?? c.createdAt, branchId: c.branchId,
    };
    // What the pencil did, for a mark that began in pencil — reworded or not (§4.3).
    const move = moveOf(c);
    if (move) d.move = move;
    if (move === 'starter') {
      d.hadOwn = !!c.hadOwn;
      if (c.inkReason !== undefined) d.inkReason = c.inkReason;
    }
    // Pasted text counts the same as typed text; that a long mark arrived in one piece is only said beside it.
    if (c.pasted && (c.text ?? '').length >= LONG_PASTE) d.pasted = true;
    out.push(d);
  }
  for (const b of allBranches(s)) {
    for (const h of b.history ?? []) {
      const kind = h.kind === 'pruned' ? 'prune' : 'regraft';
      out.push({
        id: `${kind}:${b.id}:${h.seq}`, kind, stage: b.fromStage, text: b.name, whose: 'student',
        seq: h.seq, at: h.at, branchId: b.id, reason: h.reason,
      });
    }
  }
  return out.sort((a, b) => a.seq - b.seq);
}

/** What the instructor does to a sheet after hand-in. It is on the record, but it is not the student sitting down to work. */
const NOT_A_SITTING = new Set<string>(['defence.recorded', 'tree.reopened']);

export function sessionsOf(events: GroveEvent[]): { startSeq: number; endSeq: number; startAt: string; endAt: string; minutes: number }[] {
  const sorted = [...(events ?? [])].filter((e) => !NOT_A_SITTING.has(e.body?.type)).sort((a, b) => a.seq - b.seq);
  const out: { startSeq: number; endSeq: number; startAt: string; endAt: string; minutes: number }[] = [];
  let cur: { startSeq: number; endSeq: number; startAt: string; endAt: string; minutes: number } | null = null;
  for (const e of sorted) {
    if (cur && ms(e.at) - ms(cur.endAt) <= SESSION_GAP_MS) {
      cur.endSeq = e.seq; cur.endAt = e.at;
    } else {
      cur = { startSeq: e.seq, endSeq: e.seq, startAt: e.at, endAt: e.at, minutes: 1 };
      out.push(cur);
    }
  }
  for (const x of out) x.minutes = Math.max(1, Math.round((ms(x.endAt) - ms(x.startAt)) / 60000));
  return out;
}

/**
 * "Took 3 from the agent as written: 2 were sketched from your features, 1 was a starting idea."
 * The non-zero parts, in the order sketched, started, other. '' when nothing was taken as written.
 */
function takenSentence(t: Summary['taken'], voice: Voice = 'you', project?: ProjectType): string {
  const n = t.sketched + t.started + t.other;
  if (n === 0) return '';
  const be = (k: number) => (k === 1 ? 'was' : 'were');
  const parts: string[] = [];
  const whose = VOICE[voiceOf(voice)].whose;
  if (t.sketched) parts.push(`${t.sketched} ${be(t.sketched)} sketched from ${whose} ${featureWords(project ?? 'app').many}`);
  if (t.started) parts.push(`${t.started} ${be(t.started)} ${t.started === 1 ? 'a starting idea' : 'starting ideas'}`);
  if (t.other) parts.push(`${t.other} ${be(t.other)} ${t.other === 1 ? 'another pencil mark' : 'other pencil marks'}`);
  return `Took ${n} from ${HELPER.the} as written: ${parts.join(', ')}.`;
}

function sentenceFor(
  total: number, made: number, taken: Summary['taken'], dropped: number, withReasons: number, voice: Voice = 'you', project?: ProjectType,
): string {
  if (total === 0) return 'No decisions on the page yet.';
  const first = `Made ${made} of ${total} decision${total === 1 ? '' : 's'}.`;
  let second: string;
  if (dropped === 0) second = 'No approach was dropped.';
  else {
    const head = `Dropped ${numWord(dropped)} ${dropped === 1 ? 'approach' : 'approaches'}`;
    const without = dropped - withReasons;
    if (without <= 0) second = dropped === 1 ? `${head}, with a reason.` : `${head}, with reasons.`;
    else if (dropped === 1) second = `${head}, without a real reason.`;
    else if (without === dropped) second = `${head}; ${dropped === 2 ? 'both' : 'all'} without a real reason.`;
    else second = `${head}; ${numWord(without)} without a real reason.`;
  }
  return [first, takenSentence(taken, voice, project), second].filter(Boolean).join(' ');
}
/** "Six marks came with the assignment." — said after the decisions, so nobody reads the brief as the student's. */
function givenSentence(given: number): string {
  if (given <= 0) return '';
  const count = numWord(given);
  return `${count.charAt(0).toUpperCase()}${count.slice(1)} ${given === 1 ? 'mark' : 'marks'} came with the assignment.`;
}

/**
 * `o.voice` only changes how the student is named in `sentence` ('you' — the student reading their own record,
 * the default; 'student' — the instructor's view; 'author' — the files that travel with the spec).
 * Every count is the same whoever reads.
 */
export function summarize(s: TreeState, events: GroveEvent[], o?: { voice?: Voice }): Summary {
  const voice = voiceOf(o?.voice);
  const ds = decisions(s);
  const own = ds.filter((d) => d.whose === 'student').length;
  const reworded = ds.filter((d) => d.whose === 'reworded').length;
  const takenFromAi = ds.filter((d) => d.whose === 'ai').length;
  const branches = allBranches(s);
  const pruned = branches.filter((b) => b.status === 'pruned');
  const droppedWithReasons = pruned.filter((b) => wordCount(b.pruneReason) >= 2).length;
  const regrafts = branches.reduce((n, b) => n + (b.history ?? []).filter((h) => h.kind === 'regrafted').length, 0);
  // What the agent offered. A mark dictated on an older record was the student's own words, not an offer.
  const pencil = allCards(s).filter((c) => c.origin === 'ai' && c.aiRole !== 'agent' && !isDictated(c));
  const agentQs = allCards(s).filter((c) => c.kind === 'question' && c.qSource === 'agent');
  const sessions = sessionsOf(events ?? []);
  const total = ds.length;
  const made = own + reworded;
  const given = allCards(s).filter(isGiven).length;

  // What the pencil had done for each decision taken as written. The parts always add up to takenFromAi:
  // the breakdown explains the count, it never changes it.
  const taken: Summary['taken'] = { sketched: 0, started: 0, other: 0 };
  for (const d of ds) {
    if (d.whose !== 'ai') continue;
    if (d.move === 'sketcher') taken.sketched += 1;
    else if (d.move === 'starter') taken.started += 1;
    else taken.other += 1;
  }

  // The skeptic. Its questions are not decisions, so they are tallied apart.
  const tip = tipInk(s);
  // Said aloud rather than typed: a fact about how the words arrived, nothing more (§3.2).
  const spoken = tip.filter((c) => c.spoken === true).length;
  const skepticQs = allCards(s).filter(isSkepticQuestion);
  const skepticInked = tip.filter(isSkepticQuestion);
  const answeredIds = new Set(tip.filter((c) => c.kind === 'answer' && c.parentId).map((c) => c.parentId as string));
  const skeptic: Summary['skeptic'] = {
    asked: (s.aiRequests ?? []).filter((r) => r.role === 'skeptic').length,
    pencilled: skepticQs.length,
    inked: skepticInked.length,
    answered: skepticInked.filter((q) => answeredIds.has(q.id)).length,
  };

  // The ladder of help (§4.7): how often each rung was asked, and what became of the starts.
  const asks = s.help ?? [];
  const starts = tip.filter(isStart);
  const help: Summary['help'] = {
    questions: asks.filter((a) => a.rung === 1).length,
    examples: asks.filter((a) => a.rung === 2).length,
    starts: asks.filter((a) => a.rung === 3).length,
    startsInked: starts.length,
    startsBeforeOwn: asks.filter((a) => a.rung === 3 && !a.hadOwn).length,
    startsFollowed: starts.filter((st) => builtOn(tip, st)).length,
  };

  // The defence (§4.8): the latest mark per prompt, by outcome.
  const marks = defenceMarks(s);
  const defence: Summary['defence'] = {
    asked: marks.length,
    explained: marks.filter((m) => m.outcome === 'explained').length,
    withHelp: marks.filter((m) => m.outcome === 'with-help').length,
    couldNot: marks.filter((m) => m.outcome === 'could-not').length,
  };

  const sentence = [sentenceFor(total, made, taken, pruned.length, droppedWithReasons, voice, s.project), givenSentence(given)]
    .filter(Boolean).join(' ');
  return {
    total, made, own, reworded, takenFromAi,
    approachesDropped: pruned.length, droppedWithReasons, regrafts,
    pencilOffered: pencil.length,
    pencilInked: pencil.filter((c) => c.state === 'ink').length,
    pencilErased: pencil.filter((c) => c.state === 'erased').length,
    pencilLeft: pencil.filter((c) => c.state === 'pencil').length,
    // asks of the agent — not the times a student, on an older record, had the scribe write down their own talk
    aiRequests: (s.aiRequests ?? []).filter((r) => r.role !== 'scribe').length, talks: (s.talks ?? []).length,
    agentQuestions: agentQs.length,
    agentAnswered: agentQs.filter((q) => !!inkAnswerOf(s, q.id)).length,
    activeMinutes: sessions.reduce((n, x) => n + x.minutes, 0), sessions: sessions.length,
    given, taken, spoken, skeptic, help, defence, sentence,
  };
}

/** A question the skeptic pencilled (whatever became of it). */
function isSkepticQuestion(c: Card): boolean {
  return c.kind === 'question' && c.origin === 'ai' && (c.aiRole === 'skeptic' || c.qSource === 'skeptic');
}
/**
 * Did the student build on this start in their own hand? True when, in the same view and in ink, there is
 * a mark of the student's own under it (a cost, a "done when" …), or another mark of the same kind on the
 * same page written after the start arrived.
 */
function builtOn(view: Card[], start: Card): boolean {
  return view.some((c) => isOwn(c) && c.state === 'ink' && c.id !== start.id && (
    c.parentId === start.id
    || (c.kind === start.kind && c.stage === start.stage && c.createdSeq > start.createdSeq)
  ));
}

/** The ladder of help across several sheets (the orchard's class-wide line): every count added up. */
export function sumHelp(parts: Summary['help'][]): Summary['help'] {
  const out: Summary['help'] = { questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 };
  const keys = Object.keys(out) as (keyof Summary['help'])[];
  for (const p of parts ?? []) {
    if (!p) continue;
    for (const k of keys) out[k] += Number(p[k]) || 0;
  }
  return out;
}

export function flagsFor(s: TreeState, events: GroveEvent[], settings?: AssignmentSettings): Flag[] {
  const thin = settings?.thinReasonWords ?? 4;
  const flags: Flag[] = [];
  const evs = [...(events ?? [])].sort((a, b) => a.seq - b.seq);
  const words = (n: number) => `${n} word${n === 1 ? '' : 's'}`;

  // thin-prune — every cut on record whose reason is under the threshold
  for (const b of allBranches(s)) {
    for (const h of b.history ?? []) {
      if (h.kind !== 'pruned') continue;
      const n = wordCount(h.reason);
      if (n >= thin) continue;
      flags.push({
        id: `thin-prune:${b.id}:${h.seq}`, kind: 'thin-prune', severity: 'look',
        label: 'A cut with a short reason',
        detail: `${quote(b.name, 60)} was cut with the reason ${quote(h.reason, 80)} (${words(n)}).`,
        ask: cutPrompt(b.name, h.reason),
        seq: h.seq, branchId: b.id,
      });
    }
  }

  // thin-answer — ink answers to agent questions under the threshold
  for (const q of allCards(s)) {
    if (q.kind !== 'question' || q.qSource !== 'agent' || q.state !== 'ink') continue;
    const a = inkAnswerOf(s, q.id);
    if (!a) continue;
    const n = wordCount(a.text);
    if (n >= thin) continue;
    flags.push({
      id: `thin-answer:${a.id}`, kind: 'thin-answer', severity: 'look',
      label: "A short answer to a coding agent's question",
      detail: `${q.agentName ?? 'The coding agent'} asked ${quote(q.text, 90)}. The answer was ${quote(a.text, 80)} (${words(n)}).`,
      ask: answerPrompt(q.text, a.text),
      seq: a.inkedSeq ?? a.createdSeq, cardIds: [q.id, a.id], branchId: a.branchId,
    });
  }

  // fast-ink — 3+ of the agent's marks inked inside 10 seconds (a student's own dictated words are not the agent's).
  // A note, not something to look at: how fast a thing was done reads both ways, and says least about thought (§4.4).
  const inks = evs.filter((e) => {
    if (e.body.type !== 'card.inked') return false;
    const c = s.cards?.[e.body.cardId];
    return !c || (c.origin === 'ai' && c.aiRole !== 'agent' && !isDictated(c));
  });
  for (let i = 0; i < inks.length;) {
    let j = i;
    while (j + 1 < inks.length && ms(inks[j + 1].at) - ms(inks[i].at) <= FAST_INK_WINDOW_MS) j++;
    const n = j - i + 1;
    if (n >= 3) {
      const secs = Math.max(1, Math.round((ms(inks[j].at) - ms(inks[i].at)) / 1000));
      flags.push({
        id: `fast-ink:${inks[i].seq}`, kind: 'fast-ink', severity: 'note',
        label: 'Several pencil marks inked quickly',
        detail: `${n} pencil marks were inked within ${secs} second${secs === 1 ? '' : 's'}.`,
        seq: inks[i].seq,
        cardIds: inks.slice(i, j + 1).map((e) => (e.body as { cardId: string }).cardId),
      });
      i = j + 1;
    } else i++;
  }

  // ink-run — 5+ inks in a row with no writing between
  let run: GroveEvent[] = [];
  const flush = () => {
    if (run.length >= 5) {
      flags.push({
        id: `ink-run:${run[0].seq}`, kind: 'ink-run', severity: 'note',
        label: 'A run of inking with no writing between',
        detail: `${run.length} pencil marks were inked in a row (steps ${run[0].seq}–${run[run.length - 1].seq}) with nothing written in between.`,
        seq: run[0].seq,
        cardIds: run.map((e) => (e.body as { cardId: string }).cardId),
      });
    }
    run = [];
  };
  for (const e of evs) {
    const b = e.body;
    // putting your own dictated words into ink (an older record) is writing, not taking: it ends a run
    const own = b.type === 'card.inked' && !!s.cards?.[b.cardId] && isDictated(s.cards[b.cardId]);
    if (own) flush();
    else if (b.type === 'card.inked') run.push(e);
    else if (b.type === 'card.written' || b.type === 'branch.pruned' || b.type === 'branch.regrafted'
      || (b.type === 'card.edited' && b.text !== undefined)) flush();
  }
  flush();

  // (A long paste is not a flag: it is a fact on its own line of the ledger — `Decision.pasted` — and in the replay.)

  // rubbed-out-questions — 3+ skeptic questions erased unanswered
  const rubbed = allCards(s).filter((c) => c.kind === 'question' && c.qSource === 'skeptic'
    && c.state === 'erased' && !inkAnswerOf(s, c.id));
  if (rubbed.length >= 3) {
    rubbed.sort((a, b) => (a.erasedSeq ?? a.createdSeq) - (b.erasedSeq ?? b.createdSeq));
    flags.push({
      id: 'rubbed-out-questions', kind: 'rubbed-out-questions', severity: 'note',
      label: 'Skeptic questions rubbed out unanswered',
      detail: `${rubbed.length} of the skeptic's questions were rubbed out without an answer, for example ${quote(rubbed[0].text, 80)}.`,
      seq: rubbed[0].erasedSeq ?? rubbed[0].createdSeq, cardIds: rubbed.map((c) => c.id),
    });
  }

  // thin-take — a starting idea inked with a reason under the threshold (wherever on the tree it was taken)
  for (const c of allCards(s)) {
    if (!isStart(c) || c.state !== 'ink') continue;
    const n = wordCount(c.inkReason);
    if (n >= thin) continue;
    flags.push({
      id: `thin-take:${c.id}`, kind: 'thin-take', severity: 'look',
      label: 'A starting idea taken with a short reason',
      detail: n === 0
        ? `The starting idea ${quote(c.text, 80)} was inked with no reason on record.`
        : `The starting idea ${quote(c.text, 80)} was inked with the reason ${quote(c.inkReason ?? '', 80)} (${words(n)}).`,
      ask: startPrompt(s)(c),
      seq: c.inkedSeq ?? c.createdSeq, cardIds: [c.id], branchId: c.branchId,
    });
  }

  // started-direction — the approach on the living line began as a starting idea (a fact, not a verdict)
  for (const c of inkedStarts(s)) {
    if (c.kind !== 'approach') continue;
    flags.push({
      id: `started-direction:${c.id}`, kind: 'started-direction', severity: 'note',
      label: 'The approach began as a starting idea',
      detail: `The approach on the living line, ${quote(c.text, 80)}, began as a starting idea from ${HELPER.the}, asked for `
        + `${c.hadOwn ? 'after' : 'before'} the student had written an approach of their own`
        + `${c.reworded ? '; the student has reworded it since' : ''}.`,
      seq: c.inkedSeq ?? c.createdSeq, cardIds: [c.id], branchId: c.branchId,
    });
  }

  return flags.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
}

/**
 * Three to five questions to ask in person, built from the student's own record (CLAUDE.md §4.8):
 * a starting idea first, then every question a flag to look at ends in (§4.10), then thin reasons, what was
 * taken as written, and the rest of the page. More than five only when the flags alone raise more.
 * `settings` carries the assignment's own threshold for a thin reason (default 4 words).
 */
export function defencePrompts(s: TreeState, events: GroveEvent[], settings?: AssignmentSettings): string[] {
  // The prompts are about the student's own record: a mark given with the assignment is never put to
  // them as something they wrote or chose. What they wrote *under* one is theirs.
  const tipAll = tipInk(s);
  const ink = tipAll.filter((c) => !isGiven(c));
  const everyInk = allCards(s).filter((c) => c.state === 'ink' && !isGiven(c));
  // What the flags to look at ask, in the order the facts happened.
  const raised = [...new Set(flagsFor(s, events, settings).filter((f) => f.severity === 'look' && f.ask).map((f) => f.ask as string))];
  if (ink.length === 0 && everyInk.length === 0) return raised;
  const byKind = (k: CardKind) => ink.filter((c) => c.kind === k);
  const branches = allBranches(s);
  // A coding problem (CLAUDE.md §4.6) is defended the way one is in person: by walking a case through the steps.
  const coding = s.project === 'problem';

  // 0. starting ideas come first: at most two, in page order (§4.8)
  const startCards = inkedStarts(s).slice(0, 2);
  const starts = startCards.map(startPrompt(s));
  const askedAsStart = new Set(startCards.map((c) => c.id));

  // 1. thin prune reasons
  const thinCuts = branches.filter((b) => b.status === 'pruned' && wordCount(b.pruneReason) < (settings?.thinReasonWords ?? 4))
    .map((b) => cutPrompt(b.name, b.pruneReason ?? ''));

  // 2. taken from the AI as written (a start already asked about above is not asked about twice)
  const taken = decisions(s).filter((d) => d.whose === 'ai' && !askedAsStart.has(d.id))
    .map((d) => `You kept the AI's wording for ${quote(d.text)}. Why is that right for ${coding ? 'this problem' : 'your users'}?`);

  // 3. the standing approach against a dropped one
  const versus: string[] = [];
  const standing = byKind('approach')[0];
  const cut = branches.filter((b) => b.status === 'pruned');
  if (cut.length > 0) {
    const b = cut.find((x) => wordCount(x.pruneReason) >= 4) ?? cut[0];
    versus.push(standing
      ? `You went with ${quote(standing.text)} and dropped ${quote(b.name, 60)}. What does the one you dropped do better?`
      : `You dropped ${quote(b.name, 60)}. What does it do better than what you kept?`);
  } else if (standing && !askedAsStart.has(standing.id)) {
    // (an approach that began as a starting idea has just been asked this, in the start's own words)
    versus.push(`Your approach is ${quote(standing.text)}. What is the strongest other way to go at this, and why didn't you take it?`);
  }
  // …and where the approach was given, the cost of it is still the student's to know.
  const givenApproach = tipAll.find((c) => isGiven(c) && c.kind === 'approach');
  if (givenApproach) {
    const cost = ink.find((c) => c.kind === 'tradeoff' && c.parentId === givenApproach.id);
    versus.push(cost
      ? `The approach ${quote(givenApproach.text, 80)} came with the assignment, and you named its cost as ${quote(cost.text, 80)}. Where does the rest of your spec live with that cost?`
      : `The approach ${quote(givenApproach.text, 80)} came with the assignment. What does it make harder, and where does your spec deal with that?`);
  }

  // 3b. on a coding problem: one of the student's own cases, traced by hand
  const traces: string[] = [];
  if (coding) {
    const own = byKind('use').find(isOwn);
    if (own) traces.push(`Walk your steps through the case ${quote(own.text, 90)}, one at a time. What is it keeping after each step?`);
  }

  // 4. a done-when the student wrote
  const tests = byKind('done').filter(isOwn)
    .map((c) => `How would you test ${quote(c.text)}?`);

  // 5. an agent question's answer
  const agentAnswers: string[] = [];
  for (const q of ink) {
    if (q.kind !== 'question' || q.qSource !== 'agent') continue;
    const a = inkAnswerOf(s, q.id);
    if (a) agentAnswers.push(answerPrompt(q.text, a.text));
  }

  const groups = [thinCuts, taken, versus, traces, tests, agentAnswers];
  const out: string[] = [];
  const add = (p: string) => { if (out.length < 5 && !out.includes(p)) out.push(p); };
  // An inked start still decides which question comes first. Then what the flags raise — every one of them,
  // so that no flag is left without its question — then the second start and the rest of the page.
  if (starts[0]) add(starts[0]);
  for (const p of raised) if (!out.includes(p)) out.push(p);
  const most = Math.max(5, out.length);
  for (const p of starts) add(p);
  for (let round = 0; round < 2 && out.length < 5; round++) {
    for (const g of groups) if (g[round]) add(g[round]);
  }

  if (out.length < 3) {
    const fallbacks: string[] = [];
    // "You wrote …" is never said of a starting idea: the pencil wrote it, and it has its own prompt above.
    const wrote = (k: CardKind) => byKind(k).filter((c) => !isStart(c));
    const problem = wrote('problem')[0];
    const feature = wrote('feature')[0];
    const person = wrote('person')[0];
    const signal = wrote('signal')[0];
    const outOf = wrote('cut')[0];
    const noticed = wrote('observation')[0];
    if (coding) {
      const byHand = wrote('today')[0];
      if (byHand) fallbacks.push(`You worked a case by hand: ${quote(byHand.text)}. What did you do over and over, and where is that in your steps?`);
      if (feature) fallbacks.push(`Which step could the solution least do without — is it ${quote(feature.text)}? Why that one?`);
      if (signal) fallbacks.push(`You said you would know an answer was right when ${quote(signal.text)}. How would you actually check that?`);
      if (outOf) fallbacks.push(`You left out ${quote(outOf.text)} on purpose. What happens if that input turns up anyway?`);
      if (noticed) fallbacks.push(`You noticed ${quote(noticed.text)}. Where does your solution deal with that?`);
      if (problem) fallbacks.push(`You wrote the problem as ${quote(problem.text)}. What exactly must come back, and what is promised about the input?`);
    } else {
      if (problem) fallbacks.push(`You wrote the problem as ${quote(problem.text)}. How do you know it is real, and for whom?`);
      if (feature) fallbacks.push(`If you could ship only one thing, would it be ${quote(feature.text)}? Why that one?`);
      if (signal) fallbacks.push(`You said you would know it got better when ${quote(signal.text)}. How would you actually measure that?`);
      if (person) fallbacks.push(`You named ${quote(person.text, 80)} as who this is for. What do they do today instead?`);
      if (outOf) fallbacks.push(`You left out ${quote(outOf.text)} on purpose. Who will miss it, and why is that acceptable?`);
      if (noticed) fallbacks.push(`You noticed ${quote(noticed.text)}. Where did you see that happen?`);
    }
    const rest = (ink.length ? ink : everyInk).filter((c) => c.kind !== 'note' && c.kind !== 'question' && !isStart(c));
    for (const c of rest) fallbacks.push(`You wrote ${quote(c.text)}. Why does it belong on the page?`);
    for (const c of (ink.length ? ink : everyInk)) fallbacks.push(`Talk me through ${quote(c.text)} in your own words.`);
    for (const f of fallbacks) { if (out.length >= 3) break; add(f); }
  }
  return out.slice(0, most);
}

/** "You cut “…” with “…”. What would have had to be true for you to keep it?" */
function cutPrompt(name: string, reason: string): string {
  return `You cut ${quote(name, 60)} with ${quote(reason ?? '', 80)}. What would have had to be true for you to keep it?`;
}
/** "The coding agent asked “…” and you answered “…”. What would be built differently if you had answered the other way?" */
function answerPrompt(question: string, answer: string): string {
  return `The coding agent asked ${quote(question, 90)} and you answered ${quote(answer, 90)}. What would be built differently if you had answered the other way?`;
}
/** "You asked for a starting idea on the Approaches page and inked it: “…”. What would you have tried otherwise?" */
function startPrompt(s: TreeState): (c: Card) => string {
  return (c) => `You asked for a starting idea on the ${stageDef(c.stage, s.project ?? 'app').name} page and inked it: ${quote(c.text, 240)}. What would you have tried otherwise?`;
}

// ───────────────────────── The defence (CLAUDE.md §4.8) ─────────────────────────

/**
 * How each defence prompt went: the latest mark per prompt, in the order the prompts were first marked.
 * Every mark stays in `s.defence` (and in the log); a later mark for the same prompt replaces the earlier one here.
 */
export function defenceMarks(s: TreeState): DefenceMark[] {
  const order: string[] = [];
  const latest = new Map<string, DefenceMark>();
  for (const m of s.defence ?? []) {
    if (!m || typeof m.prompt !== 'string') continue;
    const had = latest.get(m.prompt);
    if (!had) order.push(m.prompt);
    if (!had || (m.seq ?? 0) >= (had.seq ?? 0)) latest.set(m.prompt, m);
  }
  return order.map((p) => latest.get(p) as DefenceMark);
}

/**
 * Who is asked what. `ask` is the first prompt — or the first three when the sheet is one to read closely (§4.10):
 * its record has a flag to look at, or the draw picked it (`o.drawn`, which only the class can say — see `readList`).
 * `more` is the rest, there if the conversation wants them. Asking Grove's own agent for a start does not by
 * itself lengthen the defence: it decides which question comes first, and nothing else.
 */
export function defencePlan(
  s: TreeState, events: GroveEvent[], settings?: AssignmentSettings, o?: { drawn?: boolean },
): { ask: string[]; more: string[] } {
  const prompts = defencePrompts(s, events, settings);
  const wide = !!o?.drawn || hasLook(s, events, settings);
  const n = wide ? 3 : 1;
  return { ask: prompts.slice(0, n), more: prompts.slice(n) };
}

/** Does the record hold a flag to look at? Such a sheet is read closely once it is handed in (§4.10). */
export function hasLook(s: TreeState, events: GroveEvent[], settings?: AssignmentSettings): boolean {
  return flagsFor(s, events, settings).some((f) => f.severity === 'look');
}

/** In half points, so the average is exact before the one rounding. */
const DEFENCE_HALVES: Record<DefenceOutcome, number> = { explained: 2, 'with-help': 1, 'could-not': 0 };

/**
 * A mark to propose for "Explained their own sheet": explained = all, with help = half, could not = none,
 * averaged over the prompts marked, times `max`, rounded to a whole point. 0 when nothing was marked.
 * A suggestion only — the instructor decides (invariant 5: nothing here grades).
 */
export function defenceSuggested(marks: DefenceMark[], max: number): number {
  const known = (marks ?? []).filter((m) => m && Object.prototype.hasOwnProperty.call(DEFENCE_HALVES, m.outcome));
  if (known.length === 0 || !(max > 0) || !Number.isFinite(max)) return 0;
  const halves = known.reduce((n, m) => n + DEFENCE_HALVES[m.outcome], 0);
  return Math.max(0, Math.min(Math.round((halves * max) / (2 * known.length)), Math.round(max)));
}

/** A small, fixed string hash (FNV-1a, then a finishing mix so ids that differ by one character land far apart). */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Who is called when: a fixed-seed shuffle. Trees are ordered by a hash of the assignment id and the tree id
 * (ties by tree id), so the order is the same every time, whatever order the ids arrive in, and has nothing
 * to do with names, flags or progress — being called first means nothing.
 */
export function callOrder(assignmentId: string, treeIds: string[]): string[] {
  return [...new Set(treeIds ?? [])]
    .map((id) => ({ id, h: hash32(`${assignmentId}:${id}`) }))
    .sort((a, b) => a.h - b.h || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((x) => x.id);
}

// ───────────────────────── The read list (CLAUDE.md §4.10) ─────────────────────────

/** However small the class, this many sheets with nothing to look at are read closely all the same (when there are that many). */
export const READ_AT_LEAST = 3;
/**
 * Which handed-in sheets are read closely, and why. Every sheet whose record has a flag to look at ('flag'),
 * plus a draw from the rest ('draw'): a sheet is drawn when a fixed hash of the assignment id and its own id
 * falls in the first one-in-`readOneIn` of the range — so its chance is the same as every other sheet's, has
 * nothing to do with the student or the page, and does not change as more sheets come in. Where that leaves
 * fewer than three drawn, the sheets with the lowest hash make up the three.
 *
 * The draw is what flags alone cannot give: a flag fires only on what happened inside Grove, so reading only
 * flagged sheets says nothing about the rest. Pure: `sheets` are the handed-in sheets and whether each has a
 * flag to look at (`hasLook`). The seed is not `callOrder`'s, so being drawn says nothing about being called first.
 */
export function readList(
  assignmentId: string, sheets: { id: string; look: boolean }[], settings?: Pick<AssignmentSettings, 'readOneIn'> | null,
): Record<string, ReadReason> {
  const out: Record<string, ReadReason> = {};
  const seen = new Set<string>();
  const rest: { id: string; h: number }[] = [];
  for (const sh of sheets ?? []) {
    if (!sh || typeof sh.id !== 'string' || seen.has(sh.id)) continue;
    seen.add(sh.id);
    if (sh.look) out[sh.id] = 'flag';
    else rest.push({ id: sh.id, h: hash32(`${assignmentId}:read:${sh.id}`) });
  }
  const oneIn = readOneInOf(settings?.readOneIn);
  if (oneIn === 0) return out;
  rest.sort((a, b) => a.h - b.h || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const under = rest.filter((x) => x.h < 0x100000000 / oneIn).length;
  const take = Math.max(under, Math.min(READ_AT_LEAST, rest.length));
  for (const x of rest.slice(0, take)) out[x.id] = 'draw';
  return out;
}
