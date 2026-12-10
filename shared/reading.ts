/**
 * Grove — the reading: a student's record as it is read first (CLAUDE.md §4.10).
 *
 * Nobody should have to read a log, and nobody should be handed a paragraph about one. What the instructor —
 * and the student, who sees the same — meets first is five rows, always in this order:
 *
 *   1. Checks          what is on the page, against the rubric
 *   2. In their words  the student's own sentences at the decisions the agent may never draft
 *   3. Whose           who made the decisions: own, reworded, taken from the agent as written
 *   4. To ask          every question to ask in person, with the fact on the record that raised it
 *   5. Not recorded    what Grove cannot see: the student's own line about help from outside it
 *
 * The order is the point. A reader settles on what they see first, so the student's words come before any
 * count of the agent's, and a flag is shown only where it ends: in a question. Pure functions of
 * (state, events, settings). No AI, no I/O, no score, no comparison with anyone else, nothing about time.
 */
import { runChecks } from './checks';
import { defenceMarks, defencePlan, flagsFor, summarize } from './ledger';
import type { Voice } from './ledger';
import type { AssignmentSettings, Card, GroveEvent, Reading, ReadingAsk, ReadingWords, TreeState } from './types';
import { cardsInView } from './view';

/** A starting idea in ink: the one mark the student takes with a reason. */
function isInkedStart(c: Card): boolean {
  return c.origin === 'ai' && c.aiRole === 'starter' && c.state === 'ink';
}

/**
 * The student's own sentences, in the order they were written: every reason for a cut or a regraft (cut
 * branches included — the reason is the record of the cut), every reason for taking a starting idea, and
 * every answer to a coding agent's question on the living line. All of them, never a selection: choosing
 * which sentences matter would be a judgement, and this is not one.
 */
export function ownWords(s: TreeState): ReadingWords[] {
  const out: ReadingWords[] = [];
  const order = s.branchOrder ?? [];
  const seen = new Set(order);
  const branches = [...order, ...Object.keys(s.branches ?? {}).filter((id) => !seen.has(id))].map((id) => s.branches[id]).filter(Boolean);
  for (const b of branches) {
    for (const h of b.history ?? []) {
      out.push({ kind: h.kind === 'pruned' ? 'cut' : 'regraft', text: (h.reason ?? '').trim(), about: b.name, seq: h.seq, at: h.at });
    }
  }
  const cards = Object.values(s.cards ?? {});
  for (const c of cards) {
    if (!isInkedStart(c)) continue;
    out.push({ kind: 'take', text: (c.inkReason ?? '').trim(), about: c.text, seq: c.inkedSeq ?? c.createdSeq, at: c.inkedAt ?? c.createdAt });
  }
  const tip = s.tip && s.branches?.[s.tip] ? cardsInView(s, s.tip, { states: ['ink'] }) : [];
  for (const a of tip) {
    if (a.kind !== 'answer' || !a.parentId) continue;
    const q = s.cards[a.parentId];
    if (!q || q.kind !== 'question' || q.qSource !== 'agent' || q.state !== 'ink') continue;
    out.push({ kind: 'answer', text: (a.text ?? '').trim(), about: q.text, seq: a.inkedSeq ?? a.createdSeq, at: a.inkedAt ?? a.createdAt });
  }
  return out.sort((x, y) => x.seq - y.seq);
}

/**
 * The five rows. `o.voice` names the student for whoever reads (the summary sentence only); `o.drawn` says the
 * draw picked this sheet to be read closely (`readList` — only the class can say), which makes it three
 * questions to ask instead of one. Every count is the same whoever reads.
 */
export function reading(
  s: TreeState, events: GroveEvent[], settings?: AssignmentSettings, o?: { voice?: Voice; drawn?: boolean },
): Reading {
  const hasTip = !!(s.tip && s.branches?.[s.tip]);
  // Checks the given marks settle on their own are set aside: not the student's, so not counted here either.
  const checks = hasTip ? runChecks(s, s.tip, settings).filter((c) => !c.given) : [];

  const plan = defencePlan(s, events, settings, { drawn: o?.drawn });
  const look = flagsFor(s, events, settings).filter((f) => f.severity === 'look');
  const marks = defenceMarks(s);
  const item = (prompt: string, asked: boolean): ReadingAsk => {
    const mark = marks.find((m) => m.prompt === prompt);
    return { prompt, asked, flags: look.filter((f) => f.ask === prompt), ...(mark ? { mark } : {}) };
  };
  // Everything to be asked — and every question a flag raised, asked or not, so no flag is left without one.
  const ask: ReadingAsk[] = [
    ...plan.ask.map((p) => item(p, true)),
    ...plan.more.filter((p) => look.some((f) => f.ask === p)).map((p) => item(p, false)),
  ];

  return {
    checks: { met: checks.filter((c) => c.pass).length, of: checks.length, unmet: checks.filter((c) => !c.pass) },
    words: ownWords(s),
    whose: summarize(s, events, { voice: o?.voice }),
    ask,
    outside: (s.submitted?.note ?? '').trim(),
  };
}
