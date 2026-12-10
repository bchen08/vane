/**
 * The reading and the read list (CLAUDE.md §4.10), pinned as black-box properties.
 *
 * What an instructor reads first is five rows, the same on every sheet; who is read closely is every sheet
 * whose record raises a question plus a fixed-seed draw from the rest. Nothing here is a judgement: every row
 * is a pure function of the record, and the draw of nothing but the ids.
 */
import { describe, expect, it } from 'vitest';
import type {
  Actor, AssignmentSettings, CardKind, GroveEvent, GroveEventBody, NewCard, ReadReason, StageId, TreeState,
} from './types';
import { apply, emptyTree, validate } from './reducer';
import { hasOwn } from './view';
import { READ_ONE_IN, defaultSettings, normalizeSettings, readOneInOf, runChecks } from './checks';
import {
  LONG_PASTE, READ_AT_LEAST, callOrder, decisions, defenceMarks, defencePlan, defencePrompts, flagsFor, hasLook, readList, summarize,
} from './ledger';
import { ownWords, reading } from './reading';
import { exportFiles } from './exporters/index';

// ───────────────────────── a scripted history ─────────────────────────

class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('r1');
  private n = 0;
  private gap = 60_000;
  private clock = Date.UTC(2026, 11, 1, 9, 0, 0);

  /** From here on, events are this far apart. */
  pace(ms: number): this { this.gap = ms; return this; }
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${actor} ${body.type}: ${why}`);
    const seq = this.events.length + 1;
    this.clock += this.gap;
    const e: GroveEvent = {
      treeId: 'r1', seq, at: new Date(this.clock).toISOString(), actor, body, prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
    };
    this.events.push(e);
    this.state = apply(this.state, e);
    return e;
  }
  write(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    this.do({ type: 'card.written', card: { id, stage, kind, text, ...extra } });
  }
  /** Rung 3 as the server writes it: the ask, then one pencilled idea. */
  start(id: string, stage: StageId, kind: CardKind, text: string): void {
    const hadOwn = hasOwn(this.state, this.state.tip, stage, kind);
    this.do({ type: 'help.asked', stage, kind, rung: 3, hadOwn }, 'ai');
    this.do({ type: 'ai.asked', requestId: `r${++this.n}`, role: 'starter', stage, produced: 1 }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, hadOwn }, role: 'starter' }, 'ai');
  }
  sketch(id: string, text: string, shows: string[]): void {
    this.do({ type: 'ai.asked', requestId: `r${++this.n}`, role: 'sketcher', stage: 5, produced: 1 }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage: 5, kind: 'screen', text, shows, wire: WIRE }, role: 'sketcher' }, 'ai');
  }
  ink(cardId: string, reason?: string): void {
    this.do(reason === undefined ? { type: 'card.inked', cardId, holdMs: 700 } : { type: 'card.inked', cardId, holdMs: 700, reason });
  }
  /** Another way at stage 3, with an approach on it; the tip is then on the new way. */
  way(branchId: string, name: string, approachId: string, approach: string): void {
    this.do({ type: 'branch.forked', leafId: this.state.tip, atStage: 3, newBranchId: branchId, name, splitBranchId: `${branchId}-kept`, splitName: 'Shared page' });
    this.write(approachId, 3, 'approach', approach);
  }
  cut(branchId: string, reason: string): void { this.do({ type: 'branch.pruned', branchId, reason }); }
  /** A coding agent reads the spec and asks; the student answers. */
  agentAsks(id: string, text: string): void {
    if (!this.state.handoffs.length) this.do({ type: 'handoff.opened', handoffId: 'h1', target: 'agent', agentName: 'Claude Code', specHash: 'x' });
    this.do({ type: 'agent.asked', card: { id, stage: 6, kind: 'question', text }, handoffId: 'h1' }, 'agent');
  }
}

const WIRE = {
  device: 'phone' as const,
  els: [{ id: 'e1', type: 'heading' as const, label: 'Tonight' }, { id: 'e2', type: 'list' as const, label: 'Turns' }, { id: 'e3', type: 'button' as const, label: 'Swap' }],
};

const GOOD_CUT = 'Paper cannot tell anyone who is away this week';
const GOOD_TAKE = 'It keeps the first version small enough to finish';

/** Stages 1–4 in the student's own hand, one approach, nothing asked of the agent. */
function plain(): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
  sim.write('o1', 1, 'observation', 'Two people turn up to lock the shed');
  sim.write('pe', 1, 'person', 'Six housemates sharing one bike shed');
  sim.write('pr', 2, 'problem', 'Nobody knows whose turn it is to lock the shed.');
  sim.write('ap', 3, 'approach', 'One shared rota page');
  sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
  sim.write('d1', 4, 'done', 'Tonight’s name is at the top of the page', { parentId: 'f1' });
  return sim;
}

/**
 * A sheet with every kind of sentence the reading's second row holds — and four things to look at:
 * a start taken with one word, two ways cut with one or two, and a two-word answer to the coding agent.
 */
function thin(): Sim {
  const sim = plain();
  sim.start('st', 4, 'cut', 'Leave out text-message reminders');
  sim.ink('st', 'fine');                                                   // thin-take
  sim.way('b2', 'Paper rota', 'a2', 'A laminated rota on the shed door');
  sim.cut('b2', 'nope');                                                   // thin-prune
  sim.way('b3', 'Group chat', 'a3', 'A pinned message in the house chat');
  sim.cut('b3', 'too noisy');                                              // thin-prune
  sim.agentAsks('q1', 'What happens when someone is away?');
  sim.write('an', 6, 'answer', 'They swap', { parentId: 'q1' });           // thin-answer
  return sim;
}

const looks = (sim: Sim, settings?: AssignmentSettings) => flagsFor(sim.state, sim.events, settings).filter((f) => f.severity === 'look');

// ───────────────────────── the five rows ─────────────────────────
describe('the reading — five rows, the same on every sheet (§4.10)', () => {
  it('has exactly the five rows, whatever is on the sheet', () => {
    const empty = new Sim();
    empty.do({ type: 'tree.planted', title: 'Empty', trunkId: 'trunk' }, 'system');
    for (const sim of [empty, plain(), thin()]) {
      const r = reading(sim.state, sim.events, defaultSettings());
      expect(Object.keys(r).sort()).toEqual(['ask', 'checks', 'outside', 'whose', 'words']);
    }
    const r = reading(empty.state, empty.events, defaultSettings());
    expect(r.checks).toMatchObject({ met: 0, of: 17 });
    expect(r.checks.unmet).toHaveLength(17);
    expect(r).toMatchObject({ words: [], ask: [], outside: '' });
    expect(r.whose.total).toBe(0);
  });

  it('row 1 — checks: what is met on the page, and the rest by name; a check set aside by the brief is not counted', () => {
    const sim = plain();
    const all = runChecks(sim.state, sim.state.tip, defaultSettings());
    const r = reading(sim.state, sim.events, defaultSettings());
    expect(r.checks.of).toBe(all.length);
    expect(r.checks.met).toBe(all.filter((c) => c.pass).length);
    expect(r.checks.met).toBeGreaterThan(0);
    expect(r.checks.unmet.map((c) => c.id)).toEqual(all.filter((c) => !c.pass).map((c) => c.id));
    expect(r.checks.unmet.every((c) => c.label && c.detail)).toBe(true);

    const given = new Sim();
    given.do({ type: 'tree.planted', title: 'Fixed brief', trunkId: 'trunk' }, 'system');
    given.do({ type: 'card.given', card: { id: 'gp', stage: 2, kind: 'problem', text: 'Nobody knows whose turn it is.' } }, 'instructor');
    const settings: AssignmentSettings = { ...defaultSettings(), given: [{ id: 'gp', stage: 2, kind: 'problem', text: 'Nobody knows whose turn it is.' }] };
    const rg = reading(given.state, given.events, settings);
    expect(rg.checks.of).toBe(16);
    expect(rg.checks.met).toBe(0);                       // the given problem is the instructor's, not a check the student met
    expect(rg.checks.unmet.some((c) => c.id === 's2.problem')).toBe(false);
  });

  it('row 2 — in their words: every reason and every answer to the coding agent, verbatim, in the order written', () => {
    const sim = thin();
    sim.do({ type: 'branch.regrafted', branchId: 'b2', reason: 'The shed has no signal, so paper is the only thing that works there' });
    const words = ownWords(sim.state);
    expect(words.map((w) => `${w.kind} | ${w.about} | ${w.text}`)).toEqual([
      'take | Leave out text-message reminders | fine',
      'cut | Paper rota | nope',
      'cut | Group chat | too noisy',
      'answer | What happens when someone is away? | They swap',
      'regraft | Paper rota | The shed has no signal, so paper is the only thing that works there',
    ]);
    expect(words.map((w) => w.seq)).toEqual([...words.map((w) => w.seq)].sort((a, b) => a - b));
    // each opens its own moment in the record
    for (const w of words) {
      const e = sim.events.find((x) => x.seq === w.seq)!;
      expect(e.body.type).toBe({ take: 'card.inked', cut: 'branch.pruned', regraft: 'branch.regrafted', answer: 'card.written' }[w.kind]);
      expect(w.at).toBe(e.at);
    }
    expect(reading(sim.state, sim.events, defaultSettings()).words).toEqual(words);
  });

  it('row 2 is all of them, never a selection — and never clipped, a good reason beside a thin one', () => {
    const sim = plain();
    const long = `${GOOD_CUT}. ${'It also cannot be changed from the bus, and half the house is never home before midnight. '.repeat(18)}`.trim();
    expect(long.length).toBeGreaterThan(1500);
    sim.way('b2', 'Paper rota', 'a2', 'A laminated rota on the shed door');
    sim.cut('b2', long);
    sim.way('b3', 'Group chat', 'a3', 'A pinned message in the house chat');
    sim.cut('b3', 'meh');
    expect(looks(sim).map((f) => f.kind)).toEqual(['thin-prune']);
    const words = ownWords(sim.state);
    expect(words.map((w) => w.text)).toEqual([long, 'meh']);
  });

  it('row 2 holds only the student\'s own sentences: no pencil, no given mark, no answer to anyone but the coding agent', () => {
    const sim = plain();
    sim.start('st', 4, 'cut', 'PENCIL_START never inked');                             // still in pencil: no reason was ever given
    sim.write('q0', 4, 'question', 'Does the rota reset every week?');                 // the student's own question
    sim.write('a0', 4, 'answer', 'OWN_ANSWER every Monday', { parentId: 'q0' });
    sim.agentAsks('q1', 'What happens when someone is away?');
    sim.agentAsks('q2', 'UNANSWERED_QUESTION which day does the week start?');
    sim.write('an', 6, 'answer', 'They swap with whoever is next, and the page shows the swap', { parentId: 'q1' });
    const all = JSON.stringify(ownWords(sim.state));
    for (const bad of ['PENCIL_START', 'OWN_ANSWER', 'UNANSWERED_QUESTION', 'Nobody knows whose turn']) expect(all, bad).not.toContain(bad);
    expect(ownWords(sim.state).map((w) => w.kind)).toEqual(['answer']);
    // an answer struck out is no longer the student's answer
    sim.do({ type: 'card.erased', cardId: 'an' });
    expect(ownWords(sim.state)).toEqual([]);
  });

  it('row 3 — whose: the summary, in the reader\'s voice; nothing else in the reading depends on who reads', () => {
    const sim = thin();
    const you = reading(sim.state, sim.events, defaultSettings());
    const theirs = reading(sim.state, sim.events, defaultSettings(), { voice: 'student' });
    expect(you.whose).toEqual(summarize(sim.state, sim.events));
    expect(theirs.whose).toEqual(summarize(sim.state, sim.events, { voice: 'student' }));
    expect(you.whose.sentence).toContain('Made ');
    expect({ ...theirs, whose: { ...theirs.whose, sentence: '' } }).toEqual({ ...you, whose: { ...you.whose, sentence: '' } });
  });

  it('row 4 — to ask: every flag to look at is read as a fact above the one question it raises', () => {
    const sim = thin();
    const flags = looks(sim);
    expect(flags.map((f) => f.kind).sort()).toEqual(['thin-answer', 'thin-prune', 'thin-prune', 'thin-take']);
    const r = reading(sim.state, sim.events, defaultSettings());
    // no flag is left without a question, and none is shown twice
    const shown = r.ask.flatMap((a) => a.flags.map((f) => f.id));
    expect(shown.sort()).toEqual(flags.map((f) => f.id).sort());
    for (const a of r.ask) for (const f of a.flags) expect(f.ask).toBe(a.prompt);
    // the first three are the ones asked; the fourth flag still has its question, for when there is time
    expect(r.ask.map((a) => a.asked)).toEqual([true, true, true, false]);
    expect(r.ask.filter((a) => a.asked).map((a) => a.prompt)).toEqual(defencePlan(sim.state, sim.events, defaultSettings()).ask);
    // the start decides which question is first; then the facts, in the order they happened
    expect(r.ask[0].prompt).toContain('You asked for a starting idea on the Shape page');
    expect(r.ask[0].flags.map((f) => f.kind)).toEqual(['thin-take']);
    expect(r.ask[1].prompt).toContain('You cut “Paper rota” with “nope”');
    expect(r.ask[2].prompt).toContain('You cut “Group chat” with “too noisy”');
    expect(r.ask[3].prompt).toContain('The coding agent asked “What happens when someone is away?” and you answered “They swap”');
    // a fact is a fact: it says what is on the record and nothing about the student
    for (const f of flags) expect(f.detail).not.toMatch(/suspicious|cheat|dishonest|lazy|copied/i);
  });

  it('row 4 — a sheet with nothing to look at: one question, or three when the draw picked it; never a flag', () => {
    const sim = plain();
    expect(looks(sim)).toEqual([]);
    const one = reading(sim.state, sim.events, defaultSettings());
    expect(one.ask).toHaveLength(1);
    expect(one.ask[0]).toMatchObject({ asked: true, flags: [] });
    const three = reading(sim.state, sim.events, defaultSettings(), { drawn: true });
    expect(three.ask.map((a) => a.asked)).toEqual([true, true, true]);
    expect(three.ask.every((a) => a.flags.length === 0)).toBe(true);
    expect(three.ask[0].prompt).toBe(one.ask[0].prompt);
    // being drawn changes how many are asked and nothing else
    expect({ ...three, ask: [] }).toEqual({ ...one, ask: [] });
  });

  it('row 4 — once a question has been asked in person, how it went is beside it', () => {
    const sim = thin();
    const before = reading(sim.state, sim.events, defaultSettings());
    expect(before.ask.every((a) => a.mark === undefined)).toBe(true);
    sim.do({ type: 'defence.recorded', prompt: before.ask[1].prompt, outcome: 'could-not' }, 'instructor');
    sim.do({ type: 'defence.recorded', prompt: before.ask[1].prompt, outcome: 'with-help', note: 'Got there once the cost was read back' }, 'instructor');
    const after = reading(sim.state, sim.events, defaultSettings());
    expect(after.ask.map((a) => a.prompt)).toEqual(before.ask.map((a) => a.prompt));      // marking never reorders the questions
    expect(after.ask[1].mark).toMatchObject({ outcome: 'with-help', note: 'Got there once the cost was read back' });
    expect(after.ask[1].mark).toEqual(defenceMarks(sim.state)[0]);
    expect(after.ask[0].mark).toBeUndefined();
    expect(after.whose.defence).toMatchObject({ asked: 1, withHelp: 1 });
  });

  it('row 5 — not recorded: the student\'s own line about help from outside Grove, or nothing; never a flag, never a count', () => {
    const sim = plain();
    expect(reading(sim.state, sim.events, defaultSettings()).outside).toBe('');
    const flagsBefore = flagsFor(sim.state, sim.events, defaultSettings());
    const madeBefore = summarize(sim.state, sim.events).made;
    sim.do({ type: 'tree.submitted', note: '  My sister explained hash maps to me, and I watched a video on sorting  ' }, 'system');
    const r = reading(sim.state, sim.events, defaultSettings());
    expect(r.outside).toBe('My sister explained hash maps to me, and I watched a video on sorting');
    expect(flagsFor(sim.state, sim.events, defaultSettings())).toEqual(flagsBefore);
    expect(r.whose.made).toBe(madeBefore);
    expect(r.ask.flatMap((a) => a.flags)).toEqual([]);
    expect(r.ask.map((a) => a.prompt).join(' ')).not.toMatch(/sister|video/);
  });

  it('is a pure function of the record: the same history reads the same, and reading changes nothing', () => {
    const a = thin();
    const b = thin();
    const frozen = JSON.stringify(a.state);
    const ra = reading(a.state, a.events, defaultSettings(), { drawn: true });
    expect(ra).toEqual(reading(b.state, b.events, defaultSettings(), { drawn: true }));
    expect(ra).toEqual(reading(a.state, [...a.events].reverse(), defaultSettings(), { drawn: true }));
    expect(JSON.stringify(a.state)).toBe(frozen);
  });
});

// ───────────────────────── flags: what changed with the reading ─────────────────────────
describe('flags — a look ends in a question; a fact about how words arrived is not a flag (§4.4)', () => {
  it('every flag to look at carries the question it raises, and that question is one the defence writes', () => {
    const sim = thin();
    const prompts = defencePrompts(sim.state, sim.events, defaultSettings());
    for (const f of looks(sim)) {
      expect(f.ask, f.kind).toBeTruthy();
      expect(prompts, f.kind).toContain(f.ask);
    }
    // more flags than five questions would hold: still none is dropped
    const many = thin();
    for (let i = 4; i <= 8; i++) {
      many.way(`b${i}`, `Way ${i}`, `a${i}`, `Approach number ${i}`);
      many.cut(`b${i}`, 'no');
    }
    const raised = [...new Set(looks(many).map((f) => f.ask))];
    expect(raised.length).toBeGreaterThan(5);
    const all = defencePrompts(many.state, many.events, defaultSettings());
    for (const p of raised) expect(all).toContain(p);
    expect(new Set(all).size).toBe(all.length);
    const r = reading(many.state, many.events, defaultSettings());
    expect(r.ask.flatMap((a) => a.flags.map((f) => f.id)).sort()).toEqual(looks(many).map((f) => f.id).sort());
    // and a sheet with nothing to look at still gets at most five
    expect(defencePrompts(plain().state, plain().events, defaultSettings()).length).toBeLessThanOrEqual(5);
  });

  it('a note never carries a question, and never puts a sheet on the read list', () => {
    const sim = plain();
    sim.start('st', 3, 'approach', 'A whiteboard by the door');         // a start on the Approaches page, inked with a real reason
    sim.ink('st', GOOD_TAKE);
    const flags = flagsFor(sim.state, sim.events, defaultSettings());
    expect(flags.filter((f) => f.severity === 'note').every((f) => f.ask === undefined)).toBe(true);
    expect(hasLook(sim.state, sim.events, defaultSettings())).toBe(false);
    expect(hasLook(thin().state, thin().events, defaultSettings())).toBe(true);
  });

  it('inking the agent\'s marks quickly is noted, not looked at: how long someone took is not a question', () => {
    const sim = plain().pace(2_000);
    for (const id of ['s1', 's2', 's3']) sim.sketch(id, `Screen ${id}`, ['f1']);
    sim.write('own', 5, 'screen', 'Tonight', { wire: WIRE, shows: ['f1'] });
    for (const id of ['s1', 's2', 's3']) sim.ink(id);
    const fast = flagsFor(sim.state, sim.events, defaultSettings()).filter((f) => f.kind === 'fast-ink');
    expect(fast).toHaveLength(1);
    expect(fast[0]).toMatchObject({ severity: 'note' });
    expect(fast[0].ask).toBeUndefined();
    expect(hasLook(sim.state, sim.events, defaultSettings())).toBe(false);
    expect(defencePlan(sim.state, sim.events, defaultSettings()).ask).toHaveLength(1);
  });

  it('a long paste is a fact on its mark in the ledger — never a flag', () => {
    const sim = plain();
    const long = 'The rota has to survive a housemate leaving mid-term. '.repeat(8).trim();
    expect(long.length).toBeGreaterThanOrEqual(LONG_PASTE);
    sim.write('big', 6, 'rule', long, { pasted: true });
    sim.write('small', 6, 'rule', 'Only housemates can change the rota', { pasted: true });
    sim.write('typed', 6, 'data', long);
    expect(flagsFor(sim.state, sim.events, defaultSettings()).map((f) => f.kind as string)).not.toContain('big-paste');
    expect(hasLook(sim.state, sim.events, defaultSettings())).toBe(false);
    const by = Object.fromEntries(decisions(sim.state).map((d) => [d.id, d]));
    expect(by.big.pasted).toBe(true);
    expect('pasted' in by.small).toBe(false);
    expect('pasted' in by.typed).toBe(false);
    // pasted text counts as the student's own, exactly as before
    expect(by.big.whose).toBe('student');
    const rec = exportFiles('record', sim.state, sim.events)['record/RECORD.md'];
    expect(rec).toContain('Long marks that arrived in one piece: 1');
    // and nothing a coding agent reads says how a mark arrived
    for (const body of Object.values(exportFiles('markdown', sim.state, sim.events))) expect(body).not.toMatch(/one piece|pasted/i);
  });
});

// ───────────────────────── the read list ─────────────────────────
describe('the read list — every sheet that raises a question, and a draw from the rest (§4.10)', () => {
  const ids = (n: number, prefix = 't') => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
  const sheets = (list: string[], look: string[] = []) => list.map((id) => ({ id, look: look.includes(id) }));
  const count = (list: Record<string, ReadReason>, why: ReadReason) => Object.values(list).filter((x) => x === why).length;

  it('every flagged sheet is on it, as flagged; the draw is made only among the rest', () => {
    const all = ids(60);
    const flagged = ['t3', 't17', 't40', 't41'];
    const list = readList('a1', sheets(all, flagged), { readOneIn: 10 });
    for (const id of flagged) expect(list[id]).toBe('flag');
    expect(count(list, 'flag')).toBe(4);
    expect(count(list, 'draw')).toBeGreaterThanOrEqual(READ_AT_LEAST);
    for (const id of Object.keys(list)) expect(all).toContain(id);
    // a flag never uses up a place in the draw: flag one more sheet and at least three unflagged are still drawn
    const more = readList('a1', sheets(all, [...flagged, ...Object.keys(list).filter((id) => list[id] === 'draw')]), { readOneIn: 10 });
    expect(count(more, 'draw')).toBeGreaterThanOrEqual(READ_AT_LEAST);
  });

  it('is fixed: the same class gives the same list, in whatever order the sheets come', () => {
    const all = sheets(ids(80), ['t5']);
    const a = readList('a1', all, { readOneIn: 10 });
    expect(readList('a1', all, { readOneIn: 10 })).toEqual(a);
    expect(readList('a1', [...all].reverse(), { readOneIn: 10 })).toEqual(a);
    expect(readList('a1', [...all, ...all], { readOneIn: 10 })).toEqual(a);          // a sheet named twice is one sheet
    // another assignment draws differently, so nobody is "the one who is always drawn"
    expect(Object.keys(readList('a2', all, { readOneIn: 10 })).sort()).not.toEqual(Object.keys(a).sort());
    // and the draw is not the call order under another name
    const drawn = Object.keys(a).filter((id) => a[id] === 'draw');
    expect(callOrder('a1', ids(80)).slice(0, drawn.length).sort()).not.toEqual([...drawn].sort());
  });

  it('draws about one in N, and never fewer than three while there are three to draw', () => {
    const big = readList('a1', sheets(ids(3000)), { readOneIn: 10 });
    expect(count(big, 'draw')).toBeGreaterThan(240);
    expect(count(big, 'draw')).toBeLessThan(360);
    const fifth = readList('a1', sheets(ids(3000)), { readOneIn: 5 });
    expect(count(fifth, 'draw')).toBeGreaterThan(520);
    expect(count(fifth, 'draw')).toBeLessThan(680);
    for (const n of [0, 1, 2, 3, 4, 7, 12, 25]) {
      const list = readList('a1', sheets(ids(n)), { readOneIn: 10 });
      expect(count(list, 'draw'), `${n} sheets`).toBeGreaterThanOrEqual(Math.min(READ_AT_LEAST, n));
      expect(count(list, 'flag')).toBe(0);
    }
    expect(Object.keys(readList('a1', sheets(ids(2)), { readOneIn: 10 }))).toHaveLength(2);
    expect(readList('a1', [], { readOneIn: 10 })).toEqual({});
  });

  it('a sheet the draw picked on its own number stays picked as the rest of the class hands in', () => {
    // one in two, so that plenty are picked by number and the at-least-three top-up is not in play
    const first = readList('a1', sheets(ids(40)), { readOneIn: 2 });
    const firstDrawn = Object.keys(first);
    expect(firstDrawn.length).toBeGreaterThan(READ_AT_LEAST);
    const later = readList('a1', sheets([...ids(40), ...ids(200, 'late')]), { readOneIn: 2 });
    for (const id of firstDrawn) expect(later[id]).toBe('draw');
    // and a sheet that later raises a question is on the list as flagged, not twice
    const flaggedNow = readList('a1', sheets(ids(40), [firstDrawn[0]]), { readOneIn: 2 });
    expect(flaggedNow[firstDrawn[0]]).toBe('flag');
  });

  it('the instructor sets the draw: none, every sheet, or one in N — anything else reads as the default', () => {
    const all = sheets(ids(30), ['t2']);
    expect(readList('a1', all, { readOneIn: 0 })).toEqual({ t2: 'flag' });
    const every = readList('a1', all, { readOneIn: 1 });
    expect(Object.keys(every)).toHaveLength(30);
    expect(count(every, 'flag')).toBe(1);
    const byDefault = readList('a1', all, { readOneIn: READ_ONE_IN });
    expect(readList('a1', all)).toEqual(byDefault);
    expect(readList('a1', all, null)).toEqual(byDefault);
    for (const bad of [-1, 2.5, 1001, Number.NaN, 'ten', null, undefined, {}]) {
      expect(readOneInOf(bad), String(bad)).toBe(READ_ONE_IN);
      expect(readList('a1', all, { readOneIn: bad as number })).toEqual(byDefault);
    }
    expect([0, 1, 10, 1000].map(readOneInOf)).toEqual([0, 1, 10, 1000]);
    expect(defaultSettings().readOneIn).toBe(10);
    // settings stored before the read list existed read with the default
    const { readOneIn: _r, ...older } = defaultSettings();
    expect(normalizeSettings(older).readOneIn).toBe(10);
    expect(normalizeSettings({ ...older, readOneIn: 4 }).readOneIn).toBe(4);
  });

  it('being on the list is three questions instead of one — by flag or by draw, the same three', () => {
    const flagged = thin();
    const unflagged = plain();
    const s = defaultSettings();
    expect(defencePlan(flagged.state, flagged.events, s).ask).toHaveLength(3);
    expect(defencePlan(flagged.state, flagged.events, s, { drawn: true })).toEqual(defencePlan(flagged.state, flagged.events, s));
    expect(defencePlan(unflagged.state, unflagged.events, s).ask).toHaveLength(1);
    const drawn = defencePlan(unflagged.state, unflagged.events, s, { drawn: true });
    expect(drawn.ask).toHaveLength(3);
    expect([...drawn.ask, ...drawn.more]).toEqual(defencePrompts(unflagged.state, unflagged.events, s));
  });

  it('the record export says a sheet is read closely, and why; a sheet off the list says nothing', () => {
    const sim = thin();
    const off = exportFiles('record', sim.state, sim.events);
    expect(off['record/RECORD.md']).not.toContain('To be read closely');
    expect(JSON.parse(off['record/summary.json']).read).toBeNull();
    const byFlag = exportFiles('record', sim.state, sim.events, undefined, { read: 'flag' });
    expect(byFlag['record/RECORD.md']).toMatch(/To be read closely: yes — its record has something to look at/);
    const byDraw = exportFiles('record', plain().state, plain().events, undefined, { read: 'draw' });
    expect(byDraw['record/RECORD.md']).toMatch(/To be read closely: yes — it was drawn at random/);
    expect(JSON.parse(byDraw['record/summary.json'])).toMatchObject({ read: 'draw' });
    // the second row and the questions the flags raise travel with the record
    const md = off['record/RECORD.md'];
    expect(md).toContain('## In the student\'s words');
    expect(md).toContain('“too noisy”');
    expect(md.split('  - To ask: ')).toHaveLength(looks(sim).length + 1);
    expect(JSON.parse(off['record/summary.json']).ownWords).toEqual(JSON.parse(JSON.stringify(ownWords(sim.state))));
    // and none of it reaches what a coding agent reads (invariant 3 keeps the spec to ink on the living line)
    for (const target of ['markdown', 'speckit', 'kiro', 'figma'] as const) {
      for (const [name, body] of Object.entries(exportFiles(target, sim.state, sim.events, undefined, { read: 'flag' }))) {
        expect(body, `${target}/${name}`).not.toMatch(/read closely|drawn at random|To ask:/i);
      }
    }
  });
});
