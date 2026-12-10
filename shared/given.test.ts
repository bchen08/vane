/**
 * Grove — given marks (CLAUDE.md §4.5), pinned as black-box properties.
 * A given mark is printed on the sheet with the assignment: only the instructor can give it, it is
 * locked, it is on every branch, it reaches the spec — and it is never the student's decision.
 * Events go in through validate() + apply(); the assertions read only what the public functions give back.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, ExportTarget, GivenMark, GroveEvent, GroveEventBody, NewCard, StageId, TreeState } from './types';
import { GIVEN_LOCKED, LIMITS, apply, emptyTree, replay, validate } from './reducer';
import { cardsInView, givenCards, inkInView, isCut, isGiven, kids, kidsInView, leaves } from './view';
import { CHECKS, defaultSettings, givenCheckIds, maxPointsFor, runChecks, stageReached } from './checks';
import { decisions, defencePrompts, flagsFor, summarize, whoseOf } from './ledger';
import { compileSpec, specLines, specMarkdown } from './spec';
import { skepticOffline, sketchOffline } from './offline';
import { exportFiles } from './exporters/index';

const LOCKED = 'This came with the assignment. It stays as it is.';

/** A tiny scripted history: envelopes with fake hashes (hash = 'h' + seq), as in core.test.ts. */
class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('g1');
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${actor} ${body.type}: ${why}`);
    return this.force(body, actor);
  }
  /** Apply without validating. */
  force(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 'g1', seq, at: new Date(Date.UTC(2026, 11, 1, 9, 0, seq)).toISOString(), actor, body,
      prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
    };
    this.events.push(e);
    this.state = apply(this.state, e);
    return e;
  }
  why(body: GroveEventBody, actor: Actor = 'student'): string | null {
    return validate(this.state, body, actor);
  }
  write(id: string, stage: StageId, kind: NewCard['kind'], text: string, extra: Partial<NewCard> = {}): void {
    this.do({ type: 'card.written', card: { id, stage, kind, text, ...extra } });
  }
  pencil(id: string, stage: StageId, kind: NewCard['kind'], text: string, role: 'skeptic' | 'sketcher', extra: Partial<NewCard> = {}): void {
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role }, 'ai');
  }
  /** A starting idea: the ask, then the one pencilled mark it buys (CLAUDE.md §4.7). */
  start(id: string, stage: StageId, kind: NewCard['kind'], text: string, hadOwn: boolean): void {
    this.do({ type: 'help.asked', stage, kind, rung: 3, hadOwn }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text }, role: 'starter' }, 'ai');
  }
  give(id: string, stage: StageId, kind: NewCard['kind'], text: string, actor: Actor = 'instructor'): void {
    this.do({ type: 'card.given', card: { id, stage, kind, text } }, actor);
  }
}

const given = (id: string, stage: StageId, kind: NewCard['kind'], text: string): GroveEventBody =>
  ({ type: 'card.given', card: { id, stage, kind, text } });

/** The whole brief: every check the given marks can settle on their own is settled. */
const BRIEF: GivenMark[] = [
  { id: 'go1', stage: 1, kind: 'observation', text: 'GIVEN_O1 two people turn up to lock the shed' },
  { id: 'go2', stage: 1, kind: 'observation', text: 'GIVEN_O2 some nights nobody does' },
  { id: 'go3', stage: 1, kind: 'observation', text: 'GIVEN_O3 the paper rota fell off the door' },
  { id: 'gpe', stage: 1, kind: 'person', text: 'GIVEN_WHO six housemates sharing one bike shed' },
  { id: 'gpr', stage: 2, kind: 'problem', text: 'GIVEN_PROBLEM nobody knows whose turn it is to lock the shed.' },
  { id: 'gtd', stage: 2, kind: 'today', text: 'GIVEN_TODAY they ask in the group chat' },
  { id: 'gsg', stage: 2, kind: 'signal', text: 'GIVEN_SIGNAL the shed is locked every night for a month' },
  { id: 'gap', stage: 3, kind: 'approach', text: 'GIVEN_APPROACH one shared rota page' },
  { id: 'gf1', stage: 4, kind: 'feature', text: 'GIVEN_F1 see whose turn it is tonight' },
  { id: 'gf2', stage: 4, kind: 'feature', text: 'GIVEN_F2 swap a turn with someone' },
  { id: 'gf3', stage: 4, kind: 'feature', text: 'GIVEN_F3 add a housemate' },
  { id: 'gcu', stage: 4, kind: 'cut', text: 'GIVEN_CUT reminders by text message' },
  { id: 'gda', stage: 6, kind: 'data', text: 'GIVEN_DATA the rota: one name per night' },
  { id: 'gru', stage: 6, kind: 'rule', text: 'GIVEN_RULE only housemates can change the rota' },
];
const SET_ASIDE = [
  's1.three-noticed', 's1.someone', 's2.problem', 's2.today', 's2.signal', 's3.two-approaches', 's3.one-standing',
  's4.features', 's4.left-out', 's6.data',
];

function planted(marks: GivenMark[] = []): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
  for (const g of marks) sim.give(g.id, g.stage, g.kind, g.text);
  return sim;
}

// ───────────────────────── who may give, and what ─────────────────────────
describe('card.given — only the instructor, only a top-level mark on its own page', () => {
  it('is refused from the student, the agent and a coding agent', () => {
    const sim = planted();
    const body = given('gf1', 4, 'feature', 'See whose turn it is tonight');
    for (const actor of ['student', 'ai', 'agent'] as Actor[]) {
      expect(sim.why(body, actor), actor).toBe('Only the instructor can give a mark with the assignment.');
    }
  });

  it('is accepted from the instructor and from the system', () => {
    const sim = planted();
    const body = given('gf1', 4, 'feature', 'See whose turn it is tonight');
    expect(sim.why(body, 'instructor')).toBeNull();
    expect(sim.why(body, 'system')).toBeNull();
    // and giving is all the instructor can write: ink is still the student's
    expect(sim.why({ type: 'card.written', card: { id: 'x', stage: 4, kind: 'feature', text: 'Not mine to write' } }, 'instructor')).not.toBeNull();
    expect(sim.why({ type: 'card.pencilled', card: { id: 'x', stage: 4, kind: 'feature', text: 'Nor to pencil' }, role: 'starter' }, 'instructor')).not.toBeNull();
  });

  it('is refused with a parent', () => {
    const sim = planted([{ id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' }]);
    sim.write('q1', 4, 'question', 'Is one page enough?');
    const hung: GroveEventBody = { type: 'card.given', card: { id: 'gx', stage: 4, kind: 'cut', text: 'Hung under a feature', parentId: 'gf1' } };
    expect(sim.why(hung, 'instructor')).toMatch(/stands on its own/i);
    expect(sim.why({ type: 'card.given', card: { id: 'gx', stage: 4, kind: 'feature', text: 'Pinned to a question', parentId: 'q1' } }, 'system')).not.toBeNull();
  });

  it('is refused for a kind that cannot be given: children, screens, uses, questions, notes', () => {
    const sim = planted([
      { id: 'gap', stage: 3, kind: 'approach', text: 'One shared rota page' },
      { id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' },
    ]);
    sim.write('q1', 4, 'question', 'Is one page enough?');
    const tries: NewCard[] = [
      { id: 'n1', stage: 3, kind: 'tradeoff', text: 'What it costs', parentId: 'gap' },
      { id: 'n2', stage: 4, kind: 'done', text: 'When it is done', parentId: 'gf1' },
      { id: 'n3', stage: 5, kind: 'screen', text: 'A screen' },
      { id: 'n4', stage: 5, kind: 'use', text: 'rota tonight' },
      { id: 'n5', stage: 4, kind: 'question', text: 'A question?' },
      { id: 'n6', stage: 4, kind: 'answer', text: 'An answer', parentId: 'q1' },
      { id: 'n7', stage: 2, kind: 'note', text: 'A note' },
    ];
    for (const card of tries) {
      expect(sim.why({ type: 'card.given', card }, 'instructor'), card.kind).not.toBeNull();
      expect(sim.why({ type: 'card.given', card }, 'system'), card.kind).not.toBeNull();
    }
    expect(sim.why(given('n8', 4, 'cut', 'Reminders by text'), 'instructor')).toBeNull();
  });

  it('is refused on the wrong page for its kind, empty, over-long, or over a mark that is already there', () => {
    const sim = planted([{ id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' }]);
    expect(sim.why(given('g2', 5, 'feature', 'A feature on the Sketch page'), 'instructor')).toMatch(/wrong page/i);
    expect(sim.why(given('g2', 1, 'problem', 'A problem on the Notice page'), 'instructor')).toMatch(/wrong page/i);
    expect(sim.why(given('g2', 4, 'feature', '   '), 'instructor')).not.toBeNull();
    expect(sim.why(given('gf1', 4, 'feature', 'Same id again'), 'instructor')).not.toBeNull();
    expect(sim.why(given('g2', 4, 'feature', 'x'.repeat(LIMITS.text + 1)), 'instructor')).toMatch(/too long/i);
    expect(sim.why(given('g2', 4, 'feature', 'x'.repeat(LIMITS.text)), 'instructor')).toBeNull();
  });

  it('is refused before the tree is planted and after it is handed in', () => {
    const body = given('gf1', 4, 'feature', 'See whose turn it is tonight');
    expect(new Sim().why(body, 'instructor')).not.toBeNull();
    const sim = planted();
    sim.do({ type: 'tree.submitted' }, 'system');
    expect(sim.why(body, 'instructor')).toBe('This tree has been handed in.');
  });
});

// ───────────────────────── what a given card is ─────────────────────────
describe('a given mark — in ink, the instructor\'s, no tick, locked', () => {
  it('is born in ink on the first root branch with no tick, whatever the event carries', () => {
    const sim = planted();
    sim.give('gf1', 4, 'feature', 'See whose turn it is tonight');
    const c = sim.state.cards.gf1;
    expect(c).toMatchObject({
      origin: 'instructor', state: 'ink', tick: false, reworded: false, branchId: 'trunk', stage: 4, kind: 'feature',
      inkedSeq: sim.state.seq, createdSeq: sim.state.seq,
    });
    expect(c.parentId).toBeUndefined();
    expect(c.aiRole).toBeUndefined();
    expect(isGiven(c)).toBe(true);
    expect(whoseOf(c)).toBe('given');

    // apply() takes the words and nothing else, even from an event validate() would have refused
    const forged = { id: 'gx', stage: 6, kind: 'rule', text: 'A rule', parentId: 'gf1', tick: true, origin: 'student', state: 'pencil', pasted: true, isStart: true, shows: ['gf1'] } as unknown as NewCard;
    sim.force({ type: 'card.given', card: forged }, 'instructor');
    const x = sim.state.cards.gx;
    expect(x).toMatchObject({ origin: 'instructor', state: 'ink', tick: false, reworded: false, branchId: 'trunk' });
    expect(x.parentId).toBeUndefined();
    expect(x.pasted).toBeUndefined();
    expect(x.isStart).toBeUndefined();
    expect(x.shows).toBeUndefined();
    expect(replay(sim.events)).toEqual(sim.state);
  });

  it('cannot be erased, edited or moved — by anyone, with the same sentence each time', () => {
    const sim = planted([{ id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' }]);
    expect(GIVEN_LOCKED).toBe(LOCKED);
    const tries: GroveEventBody[] = [
      { type: 'card.erased', cardId: 'gf1' },
      { type: 'card.edited', cardId: 'gf1', text: 'Reworded' },
      { type: 'card.edited', cardId: 'gf1', pasted: true },
      { type: 'card.edited', cardId: 'gf1', shows: [] },
      { type: 'card.moved', cardId: 'gf1', order: -1 },
    ];
    for (const body of tries) {
      expect(sim.why(body, 'student'), JSON.stringify(body)).toBe(LOCKED);
      expect(sim.why(body, 'system'), JSON.stringify(body)).toBe(LOCKED);
      expect(sim.why(body, 'instructor'), JSON.stringify(body)).not.toBeNull();
    }
    expect(sim.why({ type: 'card.inked', cardId: 'gf1' })).not.toBeNull(); // already ink: nothing to ink, no tick to earn
    // the student's own mark beside it is still theirs to change
    sim.write('f2', 4, 'feature', 'Mine');
    expect(sim.why({ type: 'card.edited', cardId: 'f2', text: 'Mine, reworded' })).toBeNull();
    expect(sim.why({ type: 'card.erased', cardId: 'f2' })).toBeNull();
  });

  it('stays exactly as given even if such a step is applied without being validated', () => {
    const sim = planted([{ id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' }]);
    const before = JSON.stringify(sim.state.cards.gf1);
    sim.force({ type: 'card.erased', cardId: 'gf1' });
    sim.force({ type: 'card.edited', cardId: 'gf1', text: 'Reworded', isStart: true });
    sim.force({ type: 'card.moved', cardId: 'gf1', order: -99 });
    sim.force({ type: 'card.inked', cardId: 'gf1', holdMs: 600 });
    sim.force({ type: 'branch.forked', leafId: 'trunk', atStage: 4, newBranchId: 'b', name: 'B', splitBranchId: 'a', splitName: 'A' });
    expect(JSON.stringify(sim.state.cards.gf1)).toBe(before);
  });

  it('says it came with the assignment even when the branch it sits on has been cut', () => {
    const sim = planted([{ id: 'go1', stage: 1, kind: 'observation', text: 'Two people turn up' }]);
    sim.write('o2', 1, 'observation', 'Mine, on the trunk');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 1, newBranchId: 'seed2', name: 'Start over', splitBranchId: 'x', splitName: 'x' });
    sim.do({ type: 'branch.pruned', branchId: 'trunk', reason: 'Starting again from what I noticed second' });
    expect(isCut(sim.state, sim.state.cards.go1.branchId)).toBe(true);
    for (const body of [
      { type: 'card.erased', cardId: 'go1' }, { type: 'card.edited', cardId: 'go1', text: 'x' }, { type: 'card.moved', cardId: 'go1', order: 3 },
    ] as GroveEventBody[]) expect(sim.why(body)).toBe(LOCKED);
    // the student's own mark on the cut trunk gets the cut-branch sentence instead
    expect(sim.why({ type: 'card.erased', cardId: 'o2' })).toMatch(/has been cut/i);
  });
});

// ───────────────────────── on every branch ─────────────────────────
describe('a given mark is on every branch', () => {
  /** Three forks: a second seed at stage 1, a split at the given feature's own stage (4), a split later (5). */
  function forked(): Sim {
    const sim = planted([
      { id: 'go1', stage: 1, kind: 'observation', text: 'Two people turn up' },
      { id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' },
      { id: 'gru', stage: 6, kind: 'rule', text: 'Only housemates can change the rota' },
    ]);
    sim.write('o2', 1, 'observation', 'Mine, on the trunk');
    sim.write('dT', 4, 'done', 'DONE_BEFORE_ANY_FORK', { parentId: 'gf1' });
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 4, newBranchId: 'b4', name: 'Another shape', splitBranchId: 'a4', splitName: 'First shape' });
    sim.write('dB', 4, 'done', 'DONE_ON_B4', { parentId: 'gf1' });
    sim.do({ type: 'branch.forked', leafId: 'b4', atStage: 5, newBranchId: 'b5', name: 'Another sketch', splitBranchId: 'a5', splitName: 'First sketch' });
    sim.do({ type: 'branch.forked', leafId: 'b5', atStage: 1, newBranchId: 'seed2', name: 'Start over', splitBranchId: 'unused', splitName: 'unused' });
    return sim;
  }

  it('no fork moves it: not at stage 1, not at its own stage, not later', () => {
    const s = forked().state;
    expect(leaves(s).map((b) => b.id).sort()).toEqual(['a4', 'a5', 'b5', 'seed2']);
    for (const id of ['go1', 'gf1', 'gru']) expect(s.cards[id].branchId, id).toBe('trunk');
    // the student's own stage-4 mark did change hands when the trunk was split under it
    expect(s.cards.dT.branchId).toBe('a4');
    expect(s.cards.dB.branchId).toBe('b4');
    expect(givenCards(s).map((c) => c.id)).toEqual(['go1', 'gf1', 'gru']);
  });

  it('it is in the view of every leaf — including a second seed that shares nothing else', () => {
    const s = forked().state;
    for (const leaf of leaves(s)) {
      const ids = inkInView(s, leaf.id).map((c) => c.id);
      for (const id of ['go1', 'gf1', 'gru']) expect(ids, `${id} on ${leaf.id}`).toContain(id);
    }
    expect(inkInView(s, 'seed2').map((c) => c.id)).toEqual(['go1', 'gf1', 'gru']);
    expect(inkInView(s, 'b5', 4).map((c) => c.id)).toEqual(['gf1', 'dB']);
    expect(cardsInView(s, 'no-such-branch')).toEqual([]);
  });

  it('it is in the view of a cut branch', () => {
    const sim = forked();
    sim.do({ type: 'tip.moved', branchId: 'b5' });
    sim.do({ type: 'branch.pruned', branchId: 'a4', reason: 'The first shape tried to do too much' });
    sim.do({ type: 'branch.pruned', branchId: 'seed2', reason: 'Starting over was not needed after all' });
    for (const cut of ['a4', 'seed2']) {
      expect(isCut(sim.state, cut)).toBe(true);
      const ids = cardsInView(sim.state, cut).map((c) => c.id);
      for (const id of ['go1', 'gf1', 'gru']) expect(ids, `${id} on cut ${cut}`).toContain(id);
    }
  });

  it('a "done when" written under a given feature on one branch is not in the view of a sibling branch', () => {
    const s = forked().state;
    const view = (leaf: string) => inkInView(s, leaf).map((c) => c.id);
    expect(view('a4')).toContain('dT');
    expect(view('a4')).not.toContain('dB');
    for (const leaf of ['a5', 'b5']) {
      expect(view(leaf), leaf).toContain('dB');
      expect(view(leaf), leaf).not.toContain('dT');
    }
    expect(view('seed2')).not.toContain('dT');
    expect(view('seed2')).not.toContain('dB');
    // kids() lists the whole tree; kidsInView lists what one line sees
    expect(kids(s, 'gf1').map((c) => c.id)).toEqual(['dT', 'dB']);
    expect(kidsInView(s, 'a4', 'gf1').map((c) => c.id)).toEqual(['dT']);
    expect(kidsInView(s, 'b5', 'gf1').map((c) => c.id)).toEqual(['dB']);
    expect(kidsInView(s, 'seed2', 'gf1')).toEqual([]);
  });

  it('the spec, the checks and the ledger of one line never pick up what another line hung on a given mark', () => {
    const sim = forked();
    sim.do({ type: 'tip.moved', branchId: 'b5' });
    const onB = compileSpec(sim.state);
    expect(onB.features.find((f) => f.id === 'gf1')?.doneWhen.map((d) => d.cardId)).toEqual(['dB']);
    expect(specMarkdown(onB)).not.toContain('DONE_BEFORE_ANY_FORK');
    expect(decisions(sim.state).map((d) => d.id)).toContain('dB');
    expect(decisions(sim.state).map((d) => d.id)).not.toContain('dT');
    const onA = compileSpec(sim.state, 'a4');
    expect(onA.features.find((f) => f.id === 'gf1')?.doneWhen.map((d) => d.cardId)).toEqual(['dT']);
    // a second seed sees the given feature with nothing under it
    const check = (leaf: string) => runChecks(sim.state, leaf).find((c) => c.id === 's4.done-when');
    expect(check('b5')).toMatchObject({ pass: true });
    expect(check('seed2')).toMatchObject({ pass: false, cardIds: ['gf1'] });
  });

  it('the cost of a given approach has to be named on this line, not on another branch', () => {
    const sim = planted([{ id: 'gap', stage: 3, kind: 'approach', text: 'One shared rota page' }]);
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b', name: 'Second look', splitBranchId: 'a', splitName: 'First look' });
    sim.write('tB', 3, 'tradeoff', 'Everyone has to open the page', { parentId: 'gap' });
    const costs = (leaf: string) => runChecks(sim.state, leaf).find((c) => c.id === 's3.costs');
    expect(costs('b')).toMatchObject({ pass: true });
    expect(costs('a')).toMatchObject({ pass: false, cardIds: ['gap'] });
    expect(compileSpec(sim.state, 'a').tradeoffs).toEqual([]);
    expect(compileSpec(sim.state, 'b').tradeoffs.map((l) => l.cardId)).toEqual(['tB']);
  });
});

// ───────────────────────── the spec, the exports, the ledger ─────────────────────────
describe('given marks reach the spec and every export, and are never the student\'s decisions', () => {
  const NEVER = 'PENCIL_NEVER_INKED';
  const sim = planted(BRIEF);
  sim.write('tr', 3, 'tradeoff', 'OWN_COST everyone has to open the page', { parentId: 'gap' });
  sim.write('d1', 4, 'done', 'OWN_DONE tonight\'s name is the first thing on the page', { parentId: 'gf1', spoken: true });   // said, not typed
  sim.write('f4', 4, 'feature', 'OWN_FEATURE see the whole week');
  sim.pencil('pq', 4, 'question', `${NEVER} who is “someone”?`, 'skeptic', { parentId: 'gf2' });
  sim.start('pf', 4, 'feature', `${NEVER} print the rota`, true);
  sim.start('pi', 4, 'feature', 'INKED_PENCIL remind tonight\'s person', true);
  sim.do({ type: 'card.inked', cardId: 'pi', holdMs: 640, reason: 'Nobody looks unless they are told' });
  sim.write('sc', 5, 'screen', 'Tonight', {
    isStart: true, shows: ['gf1', 'gf2', 'gf3', 'f4', 'pi'],
    wire: { device: 'phone', els: [{ id: 'e1', type: 'heading', label: 'Tonight' }, { id: 'e2', type: 'text', label: 'Whose turn' }, { id: 'e3', type: 'button', label: 'Swap' }] },
  });
  const { state, events } = sim;
  const spec = compileSpec(state);
  const TARGETS: ExportTarget[] = ['speckit', 'kiro', 'figma', 'markdown'];
  const MAIN: Record<string, RegExp> = {
    speckit: /^specs\/[^/]+\/spec\.md$/, kiro: /^\.kiro\/specs\/[^/]+\/requirements\.md$/, figma: /^grove-figma\/SPEC\.md$/, markdown: /^SPEC\.md$/,
  };

  it('compileSpec carries every given line, marked given; nobody else\'s line has the key', () => {
    const lines = specLines(spec);
    const byCard = new Map(lines.map((l) => [l.cardId, l]));
    for (const g of BRIEF) {
      expect(byCard.get(g.id), g.id).toMatchObject({ text: g.text, given: true, tick: false, reworded: false });
    }
    for (const id of ['tr', 'd1', 'f4', 'pi', 'sc']) {
      expect(byCard.get(id), id).toBeDefined();
      expect('given' in (byCard.get(id) as object), id).toBe(false);
    }
    expect(lines.filter((l) => l.given)).toHaveLength(BRIEF.length);
    expect(spec.tickCount).toBe(1); // the one pencil mark the student inked — a given mark never has a tick
    expect(spec.features.map((f) => f.id)).toEqual(['gf1', 'gf2', 'gf3', 'f4', 'pi']);
    expect(spec.features[0].doneWhen.map((d) => d.cardId)).toEqual(['d1']);
  });

  it('specMarkdown prints them plainly, and marks them (given) where the tick goes when ticks are asked for', () => {
    const plain = specMarkdown(spec);
    const ticked = specMarkdown(spec, { ticks: true });
    for (const g of BRIEF) {
      expect(plain).toContain(g.text);
      expect(ticked.split('\n').find((l) => l.includes(g.text)), g.id).toMatch(/ \(given\)$/);
    }
    expect(plain).not.toContain('(given)');
    expect(ticked.split('\n').find((l) => l.includes('INKED_PENCIL'))).toContain('‹tick›');
    expect(ticked.split('\n').find((l) => l.includes('OWN_FEATURE'))).not.toMatch(/given|tick/);
    expect(ticked).toContain(`${BRIEF.length} came with the assignment`);
  });

  it('pencil still never reaches the spec on a sheet with given marks', () => {
    const text = JSON.stringify(spec) + specMarkdown(spec) + specMarkdown(spec, { ticks: true });
    expect(text).not.toContain(NEVER);
    expect(spec.features.find((f) => f.id === 'gf2')?.doneWhen).toEqual([]);
    expect(spec.openQuestions).toEqual([]);
  });

  /** The same sheet, but with every mark of the brief written by the student instead of given. */
  const twin = planted();
  for (const g of BRIEF) twin.write(g.id, g.stage, g.kind, g.text);
  for (const e of events) {
    const b = e.body;
    if (b.type === 'card.given' || b.type === 'tree.planted') continue;
    twin.do(b, e.actor);
  }

  for (const target of TARGETS) {
    it(`${target}: the given marks are in the spec it ships; pencil is in no file`, () => {
      const files = exportFiles(target, state, events);
      const names = Object.keys(files);
      const main = names.filter((n) => MAIN[target].test(n));
      expect(main).toHaveLength(1);
      for (const s of ['GIVEN_PROBLEM', 'GIVEN_F1', 'GIVEN_F2', 'GIVEN_F3', 'OWN_FEATURE']) expect(files[main[0]], `${main[0]} is missing ${s}`).toContain(s);
      for (const name of names) expect(files[name], `${target}:${name}`).not.toContain(NEVER);
    });

    it(`${target}: a given mark reaches every file a student's own mark of that kind would reach`, () => {
      const files = exportFiles(target, state, events);
      const own = exportFiles(target, twin.state, twin.events);
      expect(Object.keys(files)).toEqual(Object.keys(own));
      let carried = 0;
      for (const name of Object.keys(files)) {
        if (name === 'DECISIONS.md' || name === 'grove-provenance.json' || name === 'AGENTS.md') continue;
        // the spec text an agent builds from is the same whoever wrote the brief; only the two files that
        // count provenance (the ticked spec, the constitution's "how this was made") say which lines were given
        if (name !== '.specify/memory/constitution.md' && name !== 'SPEC.ticked.md') expect(files[name], `${target}:${name}`).toBe(own[name]);
        for (const g of BRIEF) {
          expect(files[name].includes(g.text), `${target}:${name} carries ${g.id}`).toBe(own[name].includes(g.text));
          if (files[name].includes(g.text)) carried += 1;
        }
      }
      expect(carried).toBeGreaterThanOrEqual(target === 'markdown' || target === 'figma' ? BRIEF.length : 8);
    });

    it(`${target}: DECISIONS.md lists them under “Given with the assignment”, never as a decision; the provenance says given`, () => {
      const files = exportFiles(target, state, events);
      const md = files['DECISIONS.md'];
      expect(md).toContain('Project type: an app with screens.');
      const [, afterGiven] = md.split('## Given with the assignment');
      expect(afterGiven).toBeDefined();
      const [givenSection, decisionsSection] = afterGiven.split('## Decisions');
      for (const g of BRIEF) {
        expect(givenSection, g.id).toContain(g.text);
        // a given mark is never the heading of a decision (it may be named as what a decision hangs under)
        expect(decisionsSection.split('\n').filter((l) => l.startsWith('### ') && l.includes(`: ${g.text}`)), g.id).toEqual([]);
      }
      expect(decisionsSection).toContain('OWN_DONE');
      expect(decisionsSection).toContain('under the given feature');
      const prov = JSON.parse(files['grove-provenance.json']) as { project: string; summary: { given: number }; lines: { cardId: string; whose: string }[] };
      expect(prov.project).toBe('app');
      expect(prov.summary.given).toBe(BRIEF.length);
      for (const g of BRIEF) expect(prov.lines.find((l) => l.cardId === g.id)?.whose, g.id).toBe('given');
      expect(prov.lines.find((l) => l.cardId === 'd1')?.whose).toBe('student');
      expect(prov.lines.find((l) => l.cardId === 'pi')?.whose).toBe('ai');
      expect(prov.lines.filter((l) => l.whose === 'given')).toHaveLength(BRIEF.length);
    });
  }

  it('the record export holds the card.given events like any other, and names what was given', () => {
    const rec = exportFiles('record', state, events);
    const lines = rec['record/events.jsonl'].trim().split('\n').map((l) => JSON.parse(l) as GroveEvent);
    expect(lines).toHaveLength(events.length);
    expect(lines.filter((e) => e.body.type === 'card.given')).toHaveLength(BRIEF.length);
    expect(lines.filter((e) => e.body.type === 'card.given').every((e) => e.actor === 'instructor')).toBe(true);
    expect(rec['record/RECORD.md']).toContain('## Given with the assignment');
    expect(rec['record/RECORD.md']).toContain('GIVEN_PROBLEM');
    expect(JSON.parse(rec['record/summary.json']).given).toHaveLength(BRIEF.length);
  });

  it('decisions() holds what the student wrote — under a given mark too — and no given mark', () => {
    const ds = decisions(state);
    const ids = ds.map((d) => d.id);
    for (const g of BRIEF) expect(ids, g.id).not.toContain(g.id);
    expect(ids).toEqual(['tr', 'd1', 'f4', 'pi', 'sc']);
    expect(ds.every((d) => d.whose !== 'given')).toBe(true);
    expect(ds.find((d) => d.id === 'd1')).toMatchObject({ kind: 'done', whose: 'student' });
  });

  it('summarize() counts them apart and says so; they are neither the student\'s nor the agent\'s', () => {
    const sum = summarize(state, events);
    expect(sum.given).toBe(BRIEF.length);
    expect(sum).toMatchObject({ total: 5, own: 4, reworded: 0, takenFromAi: 1, made: 4 });
    expect(sum).toMatchObject({ pencilOffered: 3, pencilInked: 1, pencilErased: 0, pencilLeft: 2, spoken: 1 });
    expect(sum.sentence).toBe('Made 4 of 5 decisions. Took 1 from the agent as written: 1 was a starting idea. No approach was dropped. 14 marks came with the assignment.');

    const six = planted(BRIEF.slice(0, 6));
    expect(summarize(six.state, six.events)).toMatchObject({ given: 6, total: 0, sentence: 'No decisions on the page yet. Six marks came with the assignment.' });
    const one = planted(BRIEF.slice(4, 5));
    expect(summarize(one.state, one.events).sentence).toBe('No decisions on the page yet. One mark came with the assignment.');
    const none = planted();
    expect(summarize(none.state, none.events)).toMatchObject({ given: 0, sentence: 'No decisions on the page yet.' });
  });

  it('flags and defence prompts are about the student\'s record, never the brief', () => {
    expect(flagsFor(state, events).flatMap((f) => f.cardIds ?? []).filter((id) => BRIEF.some((g) => g.id === id))).toEqual([]);
    const prompts = defencePrompts(state, events);
    expect(prompts.length).toBeGreaterThanOrEqual(3);
    expect(prompts.length).toBeLessThanOrEqual(5);
    expect(prompts).toEqual(defencePrompts(state, events));
    for (const p of prompts) {
      expect(p).not.toMatch(/You (wrote|noticed|named|left out|said|kept|went with)[^.?]*GIVEN_/);
      expect(p).not.toMatch(/Your approach is[^.?]*GIVEN_/);
    }
    // the given approach is put to them as given — together with the cost they named for it
    expect(prompts.find((p) => p.includes('GIVEN_APPROACH'))).toMatch(/came with the assignment, and you named its cost as “OWN_COST/);
    // a sheet that holds nothing but the brief has no record to defend yet
    const onlyBrief = planted(BRIEF);
    expect(defencePrompts(onlyBrief.state, onlyBrief.events)).toEqual([]);
    expect(decisions(onlyBrief.state)).toEqual([]);
  });

  it('the offline agent works with the brief: the skeptic may pin to a given mark, the sketcher covers a given feature', () => {
    const s = planted([
      { id: 'gap', stage: 3, kind: 'approach', text: 'One shared rota page' },
      { id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' },
    ]);
    s.write('ap2', 3, 'approach', 'A whiteboard by the door');
    s.write('tr2', 3, 'tradeoff', 'Nobody looks at it', { parentId: 'ap2' });
    const asked = skepticOffline(s.state, s.state.tip, 3);
    expect(asked.find((q) => q.parentId === 'gap')).toMatchObject({ kind: 'question', qSource: 'skeptic', stage: 3 });
    expect(asked.every((q) => q.kind === 'question')).toBe(true);
    const drawn = sketchOffline(s.state, s.state.tip);
    expect(drawn).toHaveLength(1);
    expect(drawn[0]).toMatchObject({ kind: 'screen', stage: 5, shows: ['gf1'] });
  });
});

// ───────────────────────── the rubric ─────────────────────────
describe('checks a brief settles on its own are set aside, not given away', () => {
  const byId = (s: TreeState, leaf = s.tip) => Object.fromEntries(runChecks(s, leaf).map((c) => [c.id, c]));

  it('givenCheckIds names exactly the checks the given kinds settle', () => {
    expect(givenCheckIds(BRIEF)).toEqual(SET_ASIDE);
    expect(givenCheckIds([])).toEqual([]);
    expect(givenCheckIds(BRIEF.filter((g) => g.kind !== 'approach'))).toEqual(SET_ASIDE.filter((id) => !id.startsWith('s3.')));
    // partly met is not met: two observations of three, two features of three, two problems where one is asked for
    expect(givenCheckIds([{ kind: 'observation' }, { kind: 'observation' }, { kind: 'feature' }, { kind: 'feature' }, { kind: 'problem' }, { kind: 'problem' }, { kind: 'rule' }])).toEqual([]);
    // what the student must still do can never be given
    for (const never of ['s3.costs', 's4.done-when', 's5.every-feature-shown', 's5.start', 's5.screens-real', 's6.agent-read', 's6.no-open-questions']) {
      expect(givenCheckIds(BRIEF)).not.toContain(never);
    }
  });

  it('a set-aside check is passed, given and worth nothing; the rest keep their points', () => {
    const sim = planted(BRIEF);
    const results = runChecks(sim.state, sim.state.tip);
    expect(results.map((r) => r.id)).toEqual(CHECKS.map((c) => c.id));
    for (const r of results) {
      if (SET_ASIDE.includes(r.id)) {
        expect(r, r.id).toMatchObject({ pass: true, given: true, points: 0, detail: 'Given with the assignment' });
      } else {
        expect('given' in r, r.id).toBe(false);
        expect(r.points, r.id).toBe(CHECKS.find((c) => c.id === r.id)?.defaultPoints);
        expect(r.pass, r.id).toBe(false); // the brief alone earns nothing
      }
    }
    expect(results.filter((r) => r.given).map((r) => r.id)).toEqual(SET_ASIDE);
    expect(results.filter((r) => r.pass && !r.given)).toEqual([]);
  });

  it('the sheet is out of what is left: maxPointsFor', () => {
    const settings = { ...defaultSettings(), given: BRIEF };
    expect(maxPointsFor(defaultSettings())).toBe(100);
    expect(maxPointsFor(settings)).toBe(45); // 100 − (5+5+5+5+5+10+5+5+5+5)
    const sim = planted(BRIEF);
    expect(runChecks(sim.state, sim.state.tip, settings).reduce((a, r) => a + r.points, 0)).toBe(maxPointsFor(settings));
    // custom points: a set-aside check stays at 0, an ordinary one takes the setting
    const custom = { ...settings, points: { ...settings.points, 's1.someone': 9, 's3.costs': 20 } };
    expect(maxPointsFor(custom)).toBe(60);
    const r = Object.fromEntries(runChecks(sim.state, sim.state.tip, custom).map((c) => [c.id, c]));
    expect(r['s1.someone']).toMatchObject({ given: true, points: 0 });
    expect(r['s3.costs'].points).toBe(20);
    expect(maxPointsFor({ ...defaultSettings(), given: BRIEF.filter((g) => g.kind === 'approach') })).toBe(85);
  });

  it('a check the brief only partly meets stays an ordinary check the student finishes', () => {
    const sim = planted([
      { id: 'go1', stage: 1, kind: 'observation', text: 'Two people turn up' },
      { id: 'go2', stage: 1, kind: 'observation', text: 'Some nights nobody does' },
      { id: 'gf1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' },
      { id: 'gf2', stage: 4, kind: 'feature', text: 'Swap a turn with someone' },
    ]);
    let c = byId(sim.state);
    expect(c['s1.three-noticed']).toMatchObject({ pass: false, detail: '2 of 3 noticed so far', points: 5 });
    expect(c['s4.features']).toMatchObject({ pass: false, detail: '2 of 3 features so far', points: 5 });
    expect('given' in c['s1.three-noticed']).toBe(false);
    expect('given' in c['s4.features']).toBe(false);
    sim.write('o3', 1, 'observation', 'The paper rota fell off the door');
    sim.write('f3', 4, 'feature', 'Add a housemate');
    c = byId(sim.state);
    expect(c['s1.three-noticed']).toMatchObject({ pass: true, points: 5 });
    expect(c['s4.features']).toMatchObject({ pass: true, points: 5 });
    expect(runChecks(sim.state, sim.state.tip).some((r) => r.given)).toBe(false);
  });

  it('a sheet holding only the brief does not pass “No open questions left”', () => {
    const sim = planted(BRIEF);
    expect(byId(sim.state)['s6.no-open-questions']).toMatchObject({ pass: false, detail: 'Nothing of your own on the page yet', points: 10 });
    sim.write('d1', 4, 'done', 'Tonight\'s name is the first thing on the page', { parentId: 'gf1' });
    expect(byId(sim.state)['s6.no-open-questions']).toMatchObject({ pass: true, detail: 'No open questions' });
    // and with no feature at all it still says there is nothing to ask about
    const bare = planted([{ id: 'gpr', stage: 2, kind: 'problem', text: 'Nobody knows whose turn it is.' }]);
    expect(byId(bare.state)['s6.no-open-questions']).toMatchObject({ pass: false, detail: 'Nothing to ask about yet — there are no features on the page' });
  });

  it('stageReached ignores given marks', () => {
    const sim = planted(BRIEF);
    expect(inkInView(sim.state, sim.state.tip).some((c) => c.stage === 6)).toBe(true);
    expect(stageReached(sim.state, sim.state.tip)).toBe(1);
    sim.write('tr', 3, 'tradeoff', 'Everyone has to open the page', { parentId: 'gap' });
    expect(stageReached(sim.state, sim.state.tip)).toBe(3);
    sim.write('d1', 4, 'done', 'Tonight\'s name is the first thing on the page', { parentId: 'gf1' });
    expect(stageReached(sim.state, sim.state.tip)).toBe(4);
  });

  it('what is left of the rubric is the student\'s own work, and can all be earned', () => {
    const sim = planted(BRIEF);
    sim.write('tr', 3, 'tradeoff', 'Everyone has to open the page', { parentId: 'gap' });
    sim.write('d1', 4, 'done', 'Tonight\'s name is the first thing on the page', { parentId: 'gf1' });
    sim.write('d2', 4, 'done', 'Both names change places within a minute', { parentId: 'gf2' });
    sim.write('d3', 4, 'done', 'The new name shows on the rota', { parentId: 'gf3' });
    const wire = { device: 'phone' as const, els: [{ id: 'e1', type: 'heading' as const, label: 'Tonight' }, { id: 'e2', type: 'list' as const, label: 'The week' }, { id: 'e3', type: 'button' as const, label: 'Swap' }] };
    sim.write('sc', 5, 'screen', 'Tonight', { wire, isStart: true, shows: ['gf1', 'gf2', 'gf3'] });
    sim.do({ type: 'handoff.opened', handoffId: 'h1', target: 'dryrun', specHash: 'x' }, 'system');
    const all = runChecks(sim.state, sim.state.tip);
    expect(all.filter((r) => !r.pass).map((r) => r.id)).toEqual([]);
    expect(all.filter((r) => !r.given).map((r) => r.id)).toEqual([
      's3.costs', 's4.done-when', 's5.every-feature-shown', 's5.start', 's5.screens-real', 's6.agent-read', 's6.no-open-questions',
    ]);
    expect(all.reduce((a, r) => a + r.points, 0)).toBe(45);
    expect(stageReached(sim.state, sim.state.tip)).toBe(5);
  });
});
