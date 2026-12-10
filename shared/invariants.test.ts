/**
 * Grove — the invariants of CLAUDE.md §1, asserted as black-box properties over ONE realistic history.
 * Nothing here reaches into private helpers: events go in through validate() + apply(), and the
 * assertions read only what the public functions (replay, compileSpec, exportFiles, decisions…) give back.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, ExportTarget, FileMap, GivenMark, GroveEvent, GroveEventBody, NewCard, StageId, TreeState, Wire } from './types';
import { STUDENT_EVENT_TYPES } from './types';
import { GIVEN_LOCKED, SAY_IT_ON_THE_LINE, apply, emptyTree, replay, validate } from './reducer';
import { cardsInView, givenCards, hasOwn, isCut, leaves, livingLeaves } from './view';
import { CHECKS, defaultSettings, givenCheckIds, maxPointsFor, runChecks, stageReached } from './checks';
import { compileSpec, specHash, specLines, specMarkdown } from './spec';
import { decisions, flagsFor, summarize } from './ledger';
import { exportFiles } from './exporters/index';

// ───────────────────────── sentinels ─────────────────────────
const NEVER = 'PENCIL_NEVER_INKED';
const ERASED = 'PENCIL_THEN_ERASED';
const AS_WRITTEN = 'AI_INKED_AS_WRITTEN';
const REWORDED = 'AI_INKED_THEN_REWORDED';
const SUPERSEDED = 'SUPERSEDED_AI_WORDING';
const OWN = 'STUDENT_OWN_FEATURE';
const STRUCK = 'INK_THEN_STRUCK';
const CUT_APPROACH = 'CUT_BRANCH_APPROACH';
const PRUNE_REASON = 'PRUNE_REASON_SENTINEL words here ok';
const AGENT_Q = 'AGENT_QUESTION_SENTINEL';
const ANSWER = 'STUDENT_ANSWER_SENTINEL';

const PENCIL_WORDING = `${REWORDED} ${SUPERSEDED} remind people about their slot`;
const STUDENT_WORDING = `${REWORDED} text the person an hour before their slot`;

// ───────────────────────── helpers ─────────────────────────
const TREE = 'inv1';
const T0 = Date.parse('2026-12-01T09:00:00.000Z');

/** Envelope with fake hashes (hash = 'h' + seq), the way shared/core.test.ts does it. */
function envelope(seq: number, body: GroveEventBody, actor: Actor): GroveEvent {
  return {
    treeId: TREE, seq, at: new Date(T0 + seq * 45_000).toISOString(), actor, body,
    prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
  };
}

/** A scripted history. Every step is validated for its actor first; a rejected step fails the setup loudly. */
class History {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree(TREE);
  do(body: GroveEventBody, actor: Actor = 'student'): number {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`invariants setup: ${actor} ${body.type} was rejected: ${why}`);
    const e = envelope(this.events.length + 1, body, actor);
    this.events.push(e);
    this.state = apply(this.state, e);
    return e.seq;
  }
  write(id: string, stage: StageId, kind: NewCard['kind'], text: string, extra: Partial<NewCard> = {}): number {
    return this.do({ type: 'card.written', card: { id, stage, kind, text, ...extra } });
  }
  pencil(id: string, stage: StageId, kind: NewCard['kind'], text: string, role: 'skeptic' | 'sketcher', requestId: string, extra: Partial<NewCard> = {}): number {
    return this.do({ type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role, requestId }, 'ai');
  }
  /** A starting idea, the way the server writes one: the ask on the line, the request, then the one pencilled mark. */
  start(id: string, stage: StageId, kind: NewCard['kind'], text: string, requestId: string): number {
    this.do({ type: 'help.asked', stage, kind, rung: 3, hadOwn: hasOwn(this.state, this.state.tip, stage, kind) }, 'ai');
    this.do({ type: 'ai.asked', requestId, role: 'starter', stage, produced: 1, engine: 'offline' }, 'ai');
    return this.do({ type: 'card.pencilled', card: { id, stage, kind, text }, role: 'starter', requestId }, 'ai');
  }
}

/** One more step on a scratch copy. Never touches the shared history. Does NOT validate. */
function step(state: TreeState, body: GroveEventBody, actor: Actor = 'student'): TreeState {
  return apply(state, envelope(state.seq + 1, body, actor));
}
/** validate() then apply() on a scratch copy; throws if the step was meant to be legal and is not. */
function legal(state: TreeState, body: GroveEventBody, actor: Actor = 'student'): TreeState {
  const why = validate(state, body, actor);
  if (why !== null) throw new Error(`expected ${actor} ${body.type} to be accepted, got: ${why}`);
  return step(state, body, actor);
}
function rejected(state: TreeState, body: GroveEventBody, actor: Actor = 'student'): void {
  const why = validate(state, body, actor);
  expect(why, `${actor} ${body.type} ${JSON.stringify(body)} should be rejected`).not.toBeNull();
  expect(typeof why).toBe('string');
  expect((why as string).trim().length).toBeGreaterThan(0);
}
function accepted(state: TreeState, body: GroveEventBody, actor: Actor = 'student'): void {
  expect(validate(state, body, actor), `${actor} ${body.type} should be accepted`).toBeNull();
}

const wire3: Wire = {
  device: 'phone',
  els: [
    { id: 'e1', type: 'heading', label: 'Benches today' },
    { id: 'e2', type: 'list', label: 'Free and taken benches' },
    { id: 'e3', type: 'button', label: 'Book this bench' },
  ],
};
const pencilWire: Wire = {
  device: 'phone',
  els: [
    { id: 'x1', type: 'heading', label: `${NEVER} heading` },
    { id: 'x2', type: 'toggle', label: `${NEVER} toggle` },
    { id: 'x3', type: 'button', label: `${NEVER} button` },
  ],
};

// ───────────────────────── the one history ─────────────────────────
const h = new History();
const at: Record<string, number> = {};

h.do({ type: 'tree.planted', title: 'Lab bench booking', trunkId: 'trunk' }, 'system');

// 1 · Notice
h.write('o1', 1, 'observation', 'Two groups turn up for the same bench');
h.write('o2', 1, 'observation', 'The paper sheet on the door goes missing');
h.write('o3', 1, 'observation', 'Nobody knows who has the bench right now', { spoken: true });   // said aloud, not typed
h.write('p1', 1, 'person', 'Second-year students sharing one lab');

// 2 · Frame
h.do({ type: 'stage.entered', stage: 2 });
h.write('pr', 2, 'problem', 'Students cannot see whether a bench is free before they walk over.');
h.write('td', 2, 'today', 'They message the group chat and hope', { spoken: true });
h.write('sg', 2, 'signal', 'No double bookings for a fortnight');

// 3 · Approaches (first way, written on the trunk before any fork)
h.do({ type: 'stage.entered', stage: 3 });
h.write('ap', 3, 'approach', 'A shared live list of benches');
h.write('tr', 3, 'tradeoff', 'Everyone has to open it', { parentId: 'ap' });

// 4 · Shape — the student's own view first, then four starting ideas, each asked for on the feature line
h.do({ type: 'stage.entered', stage: 4 });
h.write('f1', 4, 'feature', `${OWN} see which benches are free`);
h.write('d1', 4, 'done', 'A free bench shows as free within a minute', { parentId: 'f1' });
h.start('fa', 4, 'feature', `Book a bench ${AS_WRITTEN} for one hour`, 'r1a');
h.start('fr', 4, 'feature', PENCIL_WORDING, 'r1b');
h.start('fn', 4, 'feature', `${NEVER} share benches with other labs`, 'r1c');
at.pencilled = h.start('fe', 4, 'feature', `${ERASED} rate the bench`, 'r1d');
h.do({ type: 'card.inked', cardId: 'fa', holdMs: 640, reason: 'Booking is the whole point of it' });
at.inked = h.do({ type: 'card.inked', cardId: 'fr', holdMs: 710, reason: 'People forget the slot they booked' });
at.reworded = h.do({ type: 'card.edited', cardId: 'fr', text: STUDENT_WORDING });
h.do({ type: 'card.erased', cardId: 'fe' });
h.write('da', 4, 'done', 'The bench shows as taken for that hour', { parentId: 'fa' });
h.write('dr', 4, 'done', 'A text arrives sixty minutes before the slot', { parentId: 'fr', spoken: true });
h.write('cu', 4, 'cut', 'Paying for bench time');

// back to 3 · try it another way — this fork SPLITS the trunk (it already owns stage 3+ marks)
h.do({ type: 'stage.entered', stage: 3 });
at.beforeFork = h.state.seq;
at.fork = h.do({
  type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'alt', name: 'Laminated sheet on the door',
  splitBranchId: 'main', splitName: 'Shared live list',
});
h.write('apx', 3, 'approach', `${CUT_APPROACH} a laminated sheet on the door`);
h.write('trx', 3, 'tradeoff', 'It still goes missing', { parentId: 'apx' });
h.do({ type: 'ai.asked', requestId: 'r2', role: 'skeptic', stage: 3, produced: 1, engine: 'offline' }, 'ai');
h.pencil('qx', 3, 'question', `${NEVER} who replaces the sheet when it is full?`, 'skeptic', 'r2', { parentId: 'apx' });
at.beforePrune = h.state.seq;
at.prune = h.do({ type: 'branch.pruned', branchId: 'alt', reason: PRUNE_REASON });
if (h.state.tip !== 'main') throw new Error(`invariants setup: expected the tip to fall back to "main", got "${h.state.tip}"`);

// 5 · Sketch
h.do({ type: 'stage.entered', stage: 5 });
h.write('sc', 5, 'screen', 'Benches today', { wire: wire3, shows: ['f1', 'fa', 'fr', 'fn', 'fe'], isStart: true });
h.do({ type: 'ai.asked', requestId: 'r3', role: 'sketcher', stage: 5, produced: 1, engine: 'offline' }, 'ai');
h.pencil('sp', 5, 'screen', `${NEVER} settings screen`, 'sketcher', 'r3', { wire: pencilWire, shows: ['fa'] });

// 6 · Hand off
h.do({ type: 'stage.entered', stage: 6 });
h.write('dt', 6, 'data', 'Bookings: bench, person, start time');
h.write('ru', 6, 'rule', 'One booking per person at a time');
h.write('rs', 6, 'rule', `${STRUCK} a booking costs a token`);
h.do({ type: 'card.erased', cardId: 'rs' });
h.do({ type: 'ai.asked', requestId: 'r4', role: 'skeptic', stage: 6, produced: 1, engine: 'offline' }, 'ai');
h.pencil('qs', 6, 'question', `${NEVER} what if the wifi is down?`, 'skeptic', 'r4', { parentId: 'ru' });
h.do({ type: 'handoff.opened', handoffId: 'ho1', target: 'agent', agentName: 'Claude Code', specHash: specHash(compileSpec(h.state)) }, 'system');
h.do({ type: 'agent.asked', card: { id: 'qa', stage: 6, kind: 'question', text: `${AGENT_Q} can a booking be cancelled?` }, handoffId: 'ho1' }, 'agent');
h.write('an', 6, 'answer', `${ANSWER} yes, right up until it starts`, { parentId: 'qa' });

const events = h.events;
const state = h.state;

const TARGETS: ExportTarget[] = ['speckit', 'kiro', 'figma', 'markdown'];
const DECISION_RECORD = new Set(['DECISIONS.md', 'grove-provenance.json']);
const MAIN_SPEC: Record<string, RegExp> = {
  speckit: /^specs\/[^/]+\/spec\.md$/,
  kiro: /^\.kiro\/specs\/[^/]+\/requirements\.md$/,
  figma: /^grove-figma\/SPEC\.md$/,
  markdown: /^SPEC\.md$/,
};
const bundles: Record<string, FileMap> = Object.fromEntries(TARGETS.map((t) => [t, exportFiles(t, state, events)]));

describe('invariants', () => {
  it('setup: the history is the shape the assertions assume', () => {
    expect(replay(events)).toEqual(state);
    expect(state.tip).toBe('main');
    expect(livingLeaves(state).map((b) => b.id)).toEqual(['main']);
    expect(isCut(state, 'alt')).toBe(true);
    expect(state.cards.fn.state).toBe('pencil');
    expect(state.cards.fe.state).toBe('erased');
    expect(state.cards.rs.state).toBe('erased');
    expect(state.cards.apx.branchId).toBe('alt');
    expect(state.cards.qa).toMatchObject({ origin: 'ai', aiRole: 'agent', state: 'ink', tick: false, qSource: 'agent' });
    // every card on the sheet came from an event, and the record still holds the erased ones
    expect(Object.keys(state.cards)).toHaveLength(events.filter((e) => ['card.written', 'card.pencilled', 'agent.asked'].includes(e.body.type)).length);
  });

  // ── §1.3 Pencil never reaches the agent ──
  describe('1 · pencil, erased marks and cut branches never reach the spec or an export', () => {
    it('the compiled spec carries the inked marks and none of the agent / erased / cut ones', () => {
      const md = specMarkdown(compileSpec(state));
      const ticked = specMarkdown(compileSpec(state), { ticks: true });
      for (const text of [md, ticked]) {
        for (const s of [OWN, AS_WRITTEN, REWORDED, AGENT_Q, ANSWER]) expect(text).toContain(s);
        expect(text).not.toContain(NEVER);
        expect(text).not.toContain(ERASED);
        expect(text).not.toContain(CUT_APPROACH);
      }
      // structurally too: no line of the Spec object points at a card that is not ink on the living line
      const json = JSON.stringify(compileSpec(state));
      expect(json).not.toContain(NEVER);
      expect(json).not.toContain(ERASED);
      expect(json).not.toContain(CUT_APPROACH);
      // the dropped alternative is there by name and reason only
      expect(compileSpec(state).dropped).toEqual([{ name: 'Laminated sheet on the door', reason: PRUNE_REASON }]);
    });

    it('compileSpec defaults to the tip, and the tip is the living line', () => {
      expect(compileSpec(state)).toEqual(compileSpec(state, state.tip));
      expect(isCut(state, state.tip)).toBe(false);
    });

    for (const target of TARGETS) {
      it(`${target}: no file carries pencil or erased-pencil text; the spec carries the ink`, () => {
        const files = bundles[target];
        const names = Object.keys(files);
        expect(names.length).toBeGreaterThan(3);
        for (const name of names) {
          expect(files[name], `${target}:${name} leaks never-inked pencil`).not.toContain(NEVER);
          expect(files[name], `${target}:${name} leaks erased pencil`).not.toContain(ERASED);
        }
        const main = names.filter((n) => MAIN_SPEC[target].test(n));
        expect(main, `${target} should ship its main spec file (have: ${names.join(', ')})`).toHaveLength(1);
        for (const s of [OWN, AS_WRITTEN, REWORDED]) expect(files[main[0]], `${target}:${main[0]} is missing ${s}`).toContain(s);
      });

      it(`${target}: the cut branch's approach is in no spec file; the prune reason is in DECISIONS.md`, () => {
        const files = bundles[target];
        for (const name of Object.keys(files)) {
          if (DECISION_RECORD.has(name)) continue;
          expect(files[name], `${target}:${name} carries a mark from a cut branch`).not.toContain(CUT_APPROACH);
        }
        expect(files['DECISIONS.md']).toBeDefined();
        expect(files['DECISIONS.md']).toContain(PRUNE_REASON);
        expect(files['DECISIONS.md']).toContain('Laminated sheet on the door');
        expect(files['grove-provenance.json']).toBeDefined();
        expect(() => JSON.parse(files['grove-provenance.json'])).not.toThrow();
      });

      it(`${target}: struck ink and the AI's superseded wording stay out of every file`, () => {
        const files = bundles[target];
        for (const name of Object.keys(files)) {
          expect(files[name], `${target}:${name} carries struck-out ink`).not.toContain(STRUCK);
          expect(files[name], `${target}:${name} carries the AI wording the student replaced`).not.toContain(SUPERSEDED);
        }
      });
    }
  });

  // ── §1.2 The tick is for good ──
  describe('2 · the tick is permanent', () => {
    it('is absent in pencil and set the moment an AI mark is inked', () => {
      const before = replay(events, at.pencilled);
      expect(before.cards.fa).toMatchObject({ origin: 'ai', state: 'pencil', tick: false });
      expect(before.cards.fr).toMatchObject({ origin: 'ai', state: 'pencil', tick: false });
      const inked = replay(events, at.inked);
      expect(inked.cards.fa).toMatchObject({ origin: 'ai', state: 'ink', tick: true, reworded: false });
      expect(inked.cards.fr).toMatchObject({ origin: 'ai', state: 'ink', tick: true, reworded: false });
    });

    it('survives rewording: tick stays, reworded is set, the AI wording is kept', () => {
      const s = replay(events, at.reworded);
      expect(s.cards.fr).toMatchObject({
        origin: 'ai', aiRole: 'starter', state: 'ink', tick: true, reworded: true, text: STUDENT_WORDING, originalText: PENCIL_WORDING,
      });
      // a second rewording keeps the FIRST AI wording, not the student's intermediate one
      const again = legal(s, { type: 'card.edited', cardId: 'fr', text: 'Entirely my own sentence now' });
      expect(again.cards.fr).toMatchObject({ origin: 'ai', tick: true, reworded: true, originalText: PENCIL_WORDING });
    });

    it('survives a fork that splits the owning branch', () => {
      const before = replay(events, at.beforeFork);
      const after = replay(events, at.fork);
      expect(before.cards.fa.branchId).toBe('trunk');
      expect(after.cards.fa.branchId).toBe('main'); // the mark really did change hands
      expect(after.cards.fr.branchId).toBe('main');
      for (const id of ['fa', 'fr']) expect(after.cards[id]).toMatchObject({ origin: 'ai', tick: true, state: 'ink' });
      expect(after.cards.fr).toMatchObject({ reworded: true, originalText: PENCIL_WORDING });
    });

    it('is still there at the end of the history, in the spec and in the exports', () => {
      expect(state.cards.fa).toMatchObject({ origin: 'ai', tick: true, reworded: false });
      expect(state.cards.fr).toMatchObject({ origin: 'ai', tick: true, reworded: true, originalText: PENCIL_WORDING });
      const spec = compileSpec(state);
      const byCard = new Map(spec.features.map((f) => [f.id, f.title]));
      expect(byCard.get('fa')).toMatchObject({ tick: true, reworded: false });
      expect(byCard.get('fr')).toMatchObject({ tick: true, reworded: true });
      expect(byCard.get('f1')).toMatchObject({ tick: false, reworded: false });
      expect(spec.tickCount).toBe(2);
      const tickedLines = bundles.markdown['SPEC.ticked.md'].split('\n');
      expect(tickedLines.find((l) => l.includes(AS_WRITTEN))).toContain('‹tick›');
      expect(tickedLines.find((l) => l.includes(REWORDED))).toContain('‹tick, reworded›');
      expect(tickedLines.find((l) => l.includes(OWN))).not.toContain('‹tick');
      const prov = JSON.parse(bundles.markdown['grove-provenance.json']) as { lines: { cardId: string; whose: string }[] };
      expect(prov.lines.find((l) => l.cardId === 'fa')?.whose).toBe('ai');
      expect(prov.lines.find((l) => l.cardId === 'fr')?.whose).toBe('reworded');
      expect(prov.lines.find((l) => l.cardId === 'f1')?.whose).toBe('student');
    });

    it('cannot be cleared by anything a student can send afterwards', () => {
      const forged = { tick: false, origin: 'student', reworded: false, originalText: undefined, aiRole: undefined } as object;
      const tries: GroveEventBody[] = [
        { type: 'card.edited', cardId: 'fa', text: 'Reworded to try to lose the tick', ...forged } as GroveEventBody,
        { type: 'card.edited', cardId: 'fa', pasted: true, ...forged } as GroveEventBody,
        { type: 'card.moved', cardId: 'fa', order: 1, ...forged } as GroveEventBody,
        { type: 'card.inked', cardId: 'fa', ...forged } as GroveEventBody,
        { type: 'card.erased', cardId: 'fa', ...forged } as GroveEventBody,
        { type: 'branch.forked', leafId: 'main', atStage: 4, newBranchId: 'again', name: 'Another way', splitBranchId: 'again0', splitName: 'As it was' },
      ];
      let s = state;
      for (const body of tries) {
        // whether or not validate lets it through, applying it must not clear the tick or the origin
        s = step(s, body);
        expect(s.cards.fa.tick, `tick lost after ${body.type}`).toBe(true);
        expect(s.cards.fa.origin, `origin changed after ${body.type}`).toBe('ai');
        expect(s.cards.fr).toMatchObject({ origin: 'ai', tick: true, reworded: true, originalText: PENCIL_WORDING });
      }
      // a student cannot launder the tick by writing a fresh mark over the same id
      rejected(state, { type: 'card.written', card: { id: 'fa', stage: 4, kind: 'feature', text: 'Same id, my words' } });
      rejected(state, { type: 'card.written', card: { id: 'fn', stage: 4, kind: 'feature', text: 'Same id as a pencil mark' } });
    });
  });

  // ── §1.4 / §4.2 / §5 what validate() refuses ──
  describe('3 · validate() refuses what the invariants forbid, and accepts the honest version', () => {
    const twoLiving = replay(events, at.beforePrune); // alt and main both alive, tip on alt

    it('pruning needs a reason', () => {
      expect(livingLeaves(twoLiving).map((b) => b.id).sort()).toEqual(['alt', 'main']);
      rejected(twoLiving, { type: 'branch.pruned', branchId: 'alt', reason: '' });
      rejected(twoLiving, { type: 'branch.pruned', branchId: 'alt', reason: '   \n\t ' });
      rejected(twoLiving, { type: 'branch.pruned', branchId: 'alt' } as unknown as GroveEventBody);
      accepted(twoLiving, { type: 'branch.pruned', branchId: 'alt', reason: PRUNE_REASON });
      accepted(twoLiving, { type: 'branch.pruned', branchId: 'main', reason: 'The sheet is simpler to keep going' });
    });

    it('the last living leaf cannot be cut', () => {
      expect(livingLeaves(state)).toHaveLength(1);
      rejected(state, { type: 'branch.pruned', branchId: 'main', reason: 'A perfectly good reason to cut it' });
      rejected(state, { type: 'branch.pruned', branchId: 'trunk', reason: 'Cutting the trunk takes everything with it' });
      // and from the two-living state, cutting the shared trunk would also leave nothing alive
      rejected(twoLiving, { type: 'branch.pruned', branchId: 'trunk', reason: 'Cutting the trunk takes everything with it' });
    });

    it('regrafting needs a reason, and stays on the record with the cut', () => {
      rejected(state, { type: 'branch.regrafted', branchId: 'alt', reason: '' });
      rejected(state, { type: 'branch.regrafted', branchId: 'alt', reason: '  ' });
      accepted(state, { type: 'branch.regrafted', branchId: 'alt', reason: 'The sheet works when the wifi is down' });
      const back = legal(state, { type: 'branch.regrafted', branchId: 'alt', reason: 'The sheet works when the wifi is down' });
      expect(isCut(back, 'alt')).toBe(false);
      expect(back.branches.alt.history.map((x) => [x.kind, x.reason])).toEqual([
        ['pruned', PRUNE_REASON], ['regrafted', 'The sheet works when the wifi is down'],
      ]);
      // the cut is still a decision on the ledger after the regraft
      expect(decisions(back).filter((d) => d.branchId === 'alt').map((d) => d.kind)).toEqual(['prune', 'regraft']);
    });

    it('marks on a cut branch are read-only until it is regrafted', () => {
      expect(state.cards.qx).toMatchObject({ branchId: 'alt', state: 'pencil' });
      expect(state.cards.apx).toMatchObject({ branchId: 'alt', state: 'ink' });
      const onCut: GroveEventBody[] = [
        { type: 'card.inked', cardId: 'qx', holdMs: 600 },
        { type: 'card.erased', cardId: 'qx' },
        { type: 'card.erased', cardId: 'apx' },
        { type: 'card.edited', cardId: 'apx', text: 'Quietly rewriting a cut approach' },
        { type: 'card.edited', cardId: 'qx', text: 'Rewording pencil on a cut branch' },
      ];
      const regrafted = legal(state, { type: 'branch.regrafted', branchId: 'alt', reason: 'Bringing it back to change it' });
      for (const body of onCut) {
        rejected(state, body);
        accepted(twoLiving, body);   // the same step was fine before the cut…
        accepted(regrafted, body);   // …and is fine again after the regraft
      }
      rejected(state, { type: 'branch.forked', leafId: 'alt', atStage: 4, newBranchId: 'x1', name: 'Off a cut branch', splitBranchId: 'x2', splitName: 'Rest' });
    });

    it('the tip can only move to a living leaf', () => {
      rejected(state, { type: 'tip.moved', branchId: 'alt' });
      rejected(state, { type: 'tip.moved', branchId: 'trunk' });        // not a leaf
      rejected(state, { type: 'tip.moved', branchId: 'no-such-branch' });
      accepted(state, { type: 'tip.moved', branchId: 'main' });
      accepted(twoLiving, { type: 'tip.moved', branchId: 'main' });
      accepted(twoLiving, { type: 'tip.moved', branchId: 'alt' });
    });

    it('after hand-in the tree is read-only until the instructor reopens it', () => {
      const studentBodies: GroveEventBody[] = [
        { type: 'tree.titled', title: 'A new title' },
        { type: 'stage.entered', stage: 2 },
        { type: 'tip.moved', branchId: 'main' },
        { type: 'card.written', card: { id: 'late1', stage: 6, kind: 'rule', text: 'A rule added after hand-in' } },
        { type: 'card.inked', cardId: 'fn', holdMs: 600, reason: 'Other labs asked for it' },
        { type: 'card.erased', cardId: 'f1' },
        { type: 'card.edited', cardId: 'f1', text: 'Changed after hand-in' },
        { type: 'card.moved', cardId: 'f1', order: 1 },
        { type: 'branch.forked', leafId: 'main', atStage: 5, newBranchId: 'late', name: 'A late idea', splitBranchId: 'lateSplit', splitName: 'As it was' },
        { type: 'branch.renamed', branchId: 'main', name: 'Renamed after hand-in' },
        { type: 'branch.regrafted', branchId: 'alt', reason: 'Changed my mind after hand-in' },
      ];
      const pruneBody: GroveEventBody = { type: 'branch.pruned', branchId: 'alt', reason: 'Cutting it again after hand-in' };
      // the list covers every event type a student may POST
      expect(new Set([...studentBodies, pruneBody].map((b) => b.type))).toEqual(new Set(STUDENT_EVENT_TYPES));

      const submitted = legal(state, { type: 'tree.submitted', note: 'Done' }, 'system');
      expect(submitted.submitted).not.toBeNull();
      for (const body of studentBodies) {
        accepted(state, body);        // legal while the tree is open…
        rejected(submitted, body);    // …refused once it is handed in
      }
      // pruning needs two living leaves: regraft first, then hand in
      const open2 = legal(state, { type: 'branch.regrafted', branchId: 'alt', reason: 'Back for a second look' });
      accepted(open2, pruneBody);
      rejected(legal(open2, { type: 'tree.submitted' }, 'system'), pruneBody);

      // nobody else can write either
      rejected(submitted, { type: 'card.pencilled', card: { id: 'late2', stage: 6, kind: 'question', text: 'Pencil after hand-in?', parentId: 'ru' }, role: 'skeptic' }, 'ai');
      rejected(submitted, { type: 'agent.asked', card: { id: 'late3', stage: 6, kind: 'question', text: 'A question after hand-in?' }, handoffId: 'ho1' }, 'agent');
      rejected(submitted, { type: 'handoff.opened', handoffId: 'ho2', target: 'dryrun', specHash: 'x' }, 'system');
      rejected(submitted, { type: 'tree.submitted' }, 'system');
      rejected(submitted, { type: 'tree.submitted' }, 'student');

      // reopening is the instructor's, never the student's
      rejected(submitted, { type: 'tree.reopened', reason: 'Let me back in' }, 'student');
      accepted(submitted, { type: 'tree.reopened', reason: 'One more pass' }, 'instructor');
      const reopened = legal(submitted, { type: 'tree.reopened', reason: 'One more pass' }, 'instructor');
      expect(reopened.submitted).toBeNull();
      for (const body of studentBodies) accepted(reopened, body);
    });
  });

  // ── §1.1 / §1.8 a student cannot forge the agent ──
  describe('4 · a student-written mark is always the student\'s, in ink, with no tick', () => {
    const forgedFields = {
      origin: 'ai', tick: true, state: 'pencil', aiRole: 'scribe', reworded: true, originalText: 'forged AI wording',
      fromTalkId: 'k1', agentName: 'Forged Agent', handoffId: 'ho1', branchId: 'alt',
      createdSeq: 1, inkedSeq: 1, createdAt: '2020-01-01T00:00:00.000Z', inkedAt: '2020-01-01T00:00:00.000Z',
    };
    const kinds: { kind: NewCard['kind']; stage: StageId; parentId?: string }[] = [
      { kind: 'feature', stage: 4 }, { kind: 'approach', stage: 3 }, { kind: 'rule', stage: 6 },
      { kind: 'done', stage: 4, parentId: 'f1' }, { kind: 'answer', stage: 6, parentId: 'qa' },
      { kind: 'question', stage: 6 }, { kind: 'screen', stage: 5 }, { kind: 'note', stage: 2 },
    ];

    for (const k of kinds) {
      it(`card.written (${k.kind}) with forged origin/tick/state/aiRole is refused or the forgery is ignored`, () => {
        const id = `forged_${k.kind}`;
        const card = { id, stage: k.stage, kind: k.kind, text: `FORGED ${k.kind}`, parentId: k.parentId, ...forgedFields } as unknown as NewCard;
        const body = { type: 'card.written', card, role: 'scribe', requestId: 'r1', ...forgedFields } as unknown as GroveEventBody;
        const why = validate(state, body, 'student');
        if (why !== null) { expect(typeof why).toBe('string'); return; }
        const s = step(state, body, 'student');
        const c = s.cards[id];
        expect(c).toBeDefined();
        expect(c.origin).toBe('student');
        expect(c.tick).toBe(false);
        expect(c.state).toBe('ink');
        expect(c.aiRole).toBeUndefined();
        expect(c.reworded).toBe(false);
        expect(c.originalText).toBeUndefined();
        expect(c.agentName).toBeUndefined();
        expect(c.handoffId).toBeUndefined();
        expect(isCut(s, c.branchId)).toBe(false);           // it landed on the living line, not where the client said
        expect(c.createdSeq).toBe(s.seq);                    // the client does not set when it happened
        expect(c.createdAt).not.toBe(forgedFields.createdAt);
        // and the ledger and the spec agree it is the student's
        expect(compileSpec(s).tickCount).toBe(compileSpec(state).tickCount);
        const d = decisions(s).find((x) => x.id === id);
        if (d) expect(d.whose).toBe('student');
        expect(summarize(s, events).takenFromAi).toBe(summarize(state, events).takenFromAi);
        expect(summarize(s, events).pencilOffered).toBe(summarize(state, events).pencilOffered);
      });
    }

    it('a student cannot send the server-only pencil or agent events at all', () => {
      const nc: NewCard = { id: 'sneak', stage: 4, kind: 'feature', text: 'Sneaked in as pencil' };
      for (const role of ['starter', 'skeptic', 'sketcher', 'scribe'] as const) rejected(state, { type: 'card.pencilled', card: nc, role }, 'student');
      rejected(state, { type: 'ai.asked', requestId: 'rx', role: 'skeptic', stage: 4, produced: 1 }, 'student');
      rejected(state, { type: 'agent.asked', card: { ...nc, kind: 'question' }, handoffId: 'ho1' }, 'student');
      rejected(state, { type: 'card.written', card: { ...nc, kind: 'question', qSource: 'agent' } }, 'student');
      // and the agent cannot write ink, cut branches, or answer the coding agent's questions
      rejected(state, { type: 'card.written', card: nc }, 'ai');
      rejected(state, { type: 'card.inked', cardId: 'fn' }, 'ai');
      rejected(state, { type: 'branch.pruned', branchId: 'alt', reason: 'The AI says so' }, 'ai');
      rejected(replay(events, events.length - 1), { type: 'card.pencilled', card: { id: 'aiAns', stage: 6, kind: 'answer', text: 'Drafted for you', parentId: 'qa' }, role: 'skeptic' }, 'ai');
      rejected(state, { type: 'card.written', card: nc }, 'agent');
    });

    it('every student-written card in the whole history is student / ink-born / unticked', () => {
      const written = events.filter((e) => e.body.type === 'card.written').map((e) => (e.body as { card: NewCard }).card.id);
      expect(written.length).toBeGreaterThan(15);
      for (const id of written) {
        expect(state.cards[id]).toMatchObject({ origin: 'student', tick: false, reworded: false });
        expect(state.cards[id].aiRole).toBeUndefined();
      }
      // and the only ticked cards are AI-origin cards the student inked
      const ticked = Object.values(state.cards).filter((c) => c.tick).map((c) => c.id).sort();
      expect(ticked).toEqual(['fa', 'fr']);
    });
  });

  // ── §4.3 the ledger ──
  describe('5 · the ledger says whose each decision was', () => {
    const ds = decisions(state);
    const byId = new Map(ds.map((d) => [d.id, d]));

    it('reworded AI mark → reworded; as-written AI mark → ai; the student\'s own → student', () => {
      expect(byId.get('fr')).toMatchObject({ kind: 'feature', whose: 'reworded', text: STUDENT_WORDING });
      expect(byId.get('fa')).toMatchObject({ kind: 'feature', whose: 'ai' });
      expect(byId.get('f1')).toMatchObject({ kind: 'feature', whose: 'student' });
      expect(byId.get('an')).toMatchObject({ kind: 'answer', whose: 'student' });
    });

    it('the prune is the student\'s decision and carries the reason', () => {
      const prunes = ds.filter((d) => d.kind === 'prune');
      expect(prunes).toHaveLength(1);
      expect(prunes[0]).toMatchObject({ id: `prune:alt:${at.prune}`, whose: 'student', branchId: 'alt', reason: PRUNE_REASON, seq: at.prune });
    });

    it('pencil, erased marks and marks on the cut branch are not decisions', () => {
      for (const id of ['fn', 'fe', 'qx', 'sp', 'qs', 'rs', 'apx', 'trx']) expect(byId.has(id), `${id} should not be a decision`).toBe(false);
      for (const d of ds) {
        expect(d.text).not.toContain(NEVER);
        expect(d.text).not.toContain(ERASED);
        expect(d.text).not.toContain(STRUCK);
        expect(d.text).not.toContain(CUT_APPROACH);
      }
      // every card decision is ink in the tip's view
      const inkIds = new Set(cardsInView(state, state.tip, { states: ['ink'] }).map((c) => c.id));
      for (const d of ds) if (d.kind !== 'prune' && d.kind !== 'regraft') expect(inkIds.has(d.id)).toBe(true);
    });

    it('summarize() counts the same way', () => {
      const sum = summarize(state, events);
      expect(sum.total).toBe(ds.length);
      expect(sum.reworded).toBe(1);
      expect(sum.takenFromAi).toBe(1);
      expect(sum.own).toBe(ds.length - 2);
      expect(sum.made).toBe(sum.own + sum.reworded);
      expect(sum.made).toBe(sum.total - 1);
      expect(sum).toMatchObject({ approachesDropped: 1, droppedWithReasons: 1, regrafts: 0 });
      expect(sum).toMatchObject({ pencilOffered: 7, pencilInked: 2, pencilErased: 1, pencilLeft: 4 });
      expect(sum).toMatchObject({ agentQuestions: 1, agentAnswered: 1, aiRequests: 7, talks: 0, spoken: 3 });
      expect(sum.sentence).toBe(`Made ${sum.made} of ${sum.total} decisions. Took 1 from the agent as written: 1 was a starting idea. Dropped one approach, with a reason.`);
    });
  });

  // ── §3.2 speaking is writing ──
  describe('5b · what a student says is the student\'s own writing, and counts exactly as what they type', () => {
    /** The same history twice over: every mark the student wrote typed, and every one of them said aloud. */
    const retold = (spoken: boolean): GroveEvent[] => events.map((e) => {
      if (e.body.type !== 'card.written') return e;
      const { spoken: _was, ...card } = e.body.card;
      return { ...e, body: { ...e.body, card: spoken ? { ...card, spoken: true } : card } };
    });
    const typed = retold(false);
    const said = retold(true);
    const typedState = replay(typed);
    const saidState = replay(said);

    it('a spoken mark is born the way a typed one is: the student\'s, in ink, no tick, no move behind it', () => {
      const written = said.filter((e) => e.body.type === 'card.written').map((e) => (e.body as { card: NewCard }).card.id);
      for (const id of written) {
        expect(saidState.cards[id], id).toMatchObject({ origin: 'student', tick: false, reworded: false, spoken: true });
        expect(saidState.cards[id].aiRole, id).toBeUndefined();
        expect(typedState.cards[id].spoken, id).toBeUndefined();
        // and apart from that one fact, it is the same card
        const { spoken: _s, ...rest } = saidState.cards[id];
        expect(rest, id).toEqual(typedState.cards[id]);
      }
    });

    it('the checks, the stage reached and "your view first" cannot tell voice from keyboard', () => {
      expect(runChecks(saidState, saidState.tip)).toEqual(runChecks(typedState, typedState.tip));
      expect(stageReached(saidState, saidState.tip)).toBe(stageReached(typedState, typedState.tip));
      for (const c of Object.values(typedState.cards)) {
        expect(hasOwn(saidState, saidState.tip, c.stage, c.kind), `${c.stage} ${c.kind}`).toBe(hasOwn(typedState, typedState.tip, c.stage, c.kind));
      }
      // one sentence said on an empty page is a view of the student's own
      let s = replay(events.slice(0, 1));
      expect(hasOwn(s, s.tip, 1, 'observation')).toBe(false);
      s = legal(s, { type: 'card.written', card: { id: 'said1', stage: 1, kind: 'observation', text: 'Two groups turn up for the same bench', spoken: true } });
      expect(hasOwn(s, s.tip, 1, 'observation')).toBe(true);
      expect(stageReached(s, s.tip)).toBe(1);
    });

    it('the ledger, the flags and the summary count them the same; only the plain fact differs', () => {
      expect(decisions(saidState)).toEqual(decisions(typedState));
      expect(decisions(saidState).filter((d) => d.kind !== 'prune').every((d) => d.whose !== 'ai' || saidState.cards[d.id].origin === 'ai')).toBe(true);
      expect(flagsFor(saidState, said)).toEqual(flagsFor(typedState, typed));
      const a = summarize(saidState, said);
      const b = summarize(typedState, typed);
      expect(b.spoken).toBe(0);
      expect(a.spoken).toBe(cardsInView(saidState, saidState.tip, { states: ['ink'] }).filter((c) => c.origin === 'student').length);
      expect({ ...a, spoken: 0 }).toEqual(b);
      expect(a.sentence).toBe(b.sentence);
      expect(a.sentence).not.toMatch(/written down|said|spoke|dictat|voice/i);
    });

    it('the spec and everything a coding agent reads are the same, to the byte', () => {
      expect(compileSpec(saidState)).toEqual(compileSpec(typedState));
      expect(specHash(compileSpec(saidState))).toBe(specHash(compileSpec(typedState)));
      for (const t of TARGETS) expect(exportFiles(t, saidState, said), t).toEqual(exportFiles(t, typedState, typed));
    });

    it('only the student can say a mark was spoken, and it cannot be unsaid or forged onto another mark', () => {
      // the agent's pencil, a coding agent's question and a given mark never carry it, whatever the event claims
      const pencilled = step(state, { type: 'card.pencilled', card: { id: 'sq1', stage: 6, kind: 'question', text: 'Why one?', parentId: 'ru', spoken: true }, role: 'skeptic' }, 'ai');
      expect(pencilled.cards.sq1.spoken).toBeUndefined();
      const asked = step(state, { type: 'agent.asked', card: { id: 'aq1', stage: 6, kind: 'question', text: 'Which?', spoken: true }, handoffId: 'ho1' }, 'agent');
      expect(asked.cards.aq1.spoken).toBeUndefined();
      const given = step(replay(events.slice(0, 1)), { type: 'card.given', card: { id: 'gv1', stage: 4, kind: 'feature', text: 'Given', spoken: true } }, 'instructor');
      expect(given.cards.gv1.spoken).toBeUndefined();
      // rewording a spoken mark keeps the fact; inking the agent's pencil never adds it
      const reworded = legal(saidState, { type: 'card.edited', cardId: 'o1', text: 'Two groups, one bench', spoken: false } as GroveEventBody);
      expect(reworded.cards.o1).toMatchObject({ spoken: true, origin: 'student', tick: false, reworded: false });
      expect(saidState.cards.fa.spoken).toBeUndefined();
      expect(saidState.cards.fa).toMatchObject({ origin: 'ai', tick: true });
    });

    it('nothing writes a student\'s words down for them any more: the scribe\'s pencil is refused on every page', () => {
      const lines: [StageId, NewCard['kind'], string | undefined][] = [
        [1, 'observation', undefined], [1, 'person', undefined], [2, 'problem', undefined], [2, 'today', undefined], [2, 'signal', undefined],
        [3, 'approach', undefined], [3, 'tradeoff', 'ap'], [4, 'feature', undefined], [4, 'done', 'f1'], [4, 'cut', undefined],
        [6, 'data', undefined], [6, 'rule', undefined], [6, 'note', undefined],
      ];
      for (const [stage, kind, parentId] of lines) {
        const body: GroveEventBody = { type: 'card.pencilled', card: { id: `dict_${kind}`, stage, kind, text: 'What I said, written down', parentId }, role: 'scribe' };
        expect(validate(state, body, 'ai'), kind).toBe(SAY_IT_ON_THE_LINE);
        expect(validate(state, body, 'system'), kind).toBe(SAY_IT_ON_THE_LINE);
        // the honest version: the student says it on the line, and it is theirs
        accepted(state, { type: 'card.written', card: { id: `said_${kind}`, stage, kind, text: 'What I said', parentId, spoken: true } });
      }
    });

    it('a record made when the scribe still wrote talk down replays, and its dictated marks are the student\'s too', () => {
      // step() does not validate: this is what an older record holds and no new request can add
      let old = replay(events, at.beforeFork);
      old = step(old, { type: 'talk.said', talkId: 'k9', text: 'it should say who has the bench', stage: 4 }, 'ai');
      old = step(old, { type: 'ai.asked', requestId: 'r9', role: 'scribe', stage: 4, produced: 2, engine: 'offline' }, 'ai');
      old = step(old, { type: 'card.pencilled', card: { id: 'dk', stage: 4, kind: 'feature', text: 'DICTATED say who has the bench', fromTalkId: 'k9' }, role: 'scribe', requestId: 'r9' }, 'ai');
      old = step(old, { type: 'card.pencilled', card: { id: 'dl', stage: 4, kind: 'feature', text: 'DICTATED_LEFT show it on the door' }, role: 'scribe', requestId: 'r9' }, 'ai');
      expect(old.cards.dk).toMatchObject({ origin: 'ai', aiRole: 'scribe', state: 'pencil', tick: false });
      expect(specMarkdown(compileSpec(old))).not.toContain('DICTATED');             // until it is inked it is still not on the page
      const before = summarize(old, events);
      old = legal(old, { type: 'card.inked', cardId: 'dk', holdMs: 600 });           // no reason asked: it is not a starting idea
      expect(old.cards.dk).toMatchObject({ origin: 'ai', aiRole: 'scribe', state: 'ink', tick: false, reworded: false });
      old = legal(old, { type: 'card.edited', cardId: 'dk', text: 'DICTATED it says who has the bench now' });
      expect(old.cards.dk).toMatchObject({ tick: false, reworded: false });
      expect(old.cards.dk.originalText).toBeUndefined();
      expect(decisions(old).find((d) => d.id === 'dk')).toMatchObject({ whose: 'student' });
      expect(decisions(old).find((d) => d.id === 'dk')?.move).toBeUndefined();
      const after = summarize(old, events);
      expect(after.takenFromAi).toBe(before.takenFromAi);
      expect(after.own).toBe(before.own + 1);
      expect(after.pencilOffered).toBe(before.pencilOffered);                        // neither dictated mark is the agent's pencil
      expect(after.pencilLeft).toBe(before.pencilLeft);
      expect(compileSpec(old).tickCount).toBe(compileSpec(replay(events, at.beforeFork)).tickCount);
      expect(specMarkdown(compileSpec(old), { ticks: true }).split('\n').find((l) => l.includes('DICTATED'))).not.toContain('‹tick');
      expect(specMarkdown(compileSpec(old))).not.toContain('DICTATED_LEFT');
    });
  });

  // ── §5 state is always replay(events) ──
  describe('6 · replay is deterministic and never sees the future', () => {
    it('replaying twice gives the same state, and does not disturb the events', () => {
      const snapshot = JSON.stringify(events);
      const a = replay(events);
      const b = replay(events);
      expect(a).toEqual(b);
      expect(a).toEqual(state);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(JSON.stringify(events)).toBe(snapshot);
      expect(specHash(compileSpec(a))).toBe(specHash(compileSpec(b)));
      expect(decisions(a)).toEqual(decisions(b));
    });

    it('replay(events, n) holds nothing made after n, for every n', () => {
      const bornAt = new Map<string, number>();
      const branchBornAt = new Map<string, number>();
      for (const e of events) {
        const b = e.body;
        if (b.type === 'card.written' || b.type === 'card.pencilled' || b.type === 'agent.asked') bornAt.set(b.card.id, e.seq);
        if (b.type === 'tree.planted') branchBornAt.set(b.trunkId, e.seq);
        if (b.type === 'branch.forked') { branchBornAt.set(b.newBranchId, e.seq); branchBornAt.set(b.splitBranchId, e.seq); }
      }
      let folded = emptyTree(TREE);
      for (let n = 0; n <= events.length; n++) {
        if (n > 0) folded = apply(folded, events[n - 1]);
        const s = replay(events, n);
        expect(s.seq).toBe(n);
        expect(s, `replay(events, ${n}) should equal folding the first ${n} events`).toEqual(n === 0 ? { ...emptyTree(TREE) } : folded);
        for (const [id, seq] of bornAt) expect(id in s.cards, `card ${id} (born at ${seq}) at n=${n}`).toBe(seq <= n);
        for (const [id, seq] of branchBornAt) expect(id in s.branches, `branch ${id} (born at ${seq}) at n=${n}`).toBe(seq <= n);
        for (const c of Object.values(s.cards)) {
          expect(c.createdSeq).toBeLessThanOrEqual(n);
          if (c.inkedSeq !== undefined) expect(c.inkedSeq).toBeLessThanOrEqual(n);
          if (c.erasedSeq !== undefined) expect(c.erasedSeq).toBeLessThanOrEqual(n);
          if (c.editedSeq !== undefined) expect(c.editedSeq).toBeLessThanOrEqual(n);
        }
        expect(s.talks.every((t) => t.seq <= n)).toBe(true);
        expect(s.handoffs.every((x) => x.seq <= n)).toBe(true);
      }
    });

    it('a mid-history replay shows the sheet as it was: pencil still pencil, the branch not yet cut', () => {
      const mid = replay(events, at.pencilled);
      expect(mid.cards.fe.state).toBe('pencil');
      expect(Object.keys(mid.branches)).toEqual(['trunk']);
      expect(specMarkdown(compileSpec(mid))).not.toContain(AS_WRITTEN); // not inked yet → not in the spec yet
      const beforeCut = replay(events, at.beforePrune);
      expect(isCut(beforeCut, 'alt')).toBe(false);
      expect(decisions(beforeCut).some((d) => d.kind === 'prune')).toBe(false);
    });
  });
});

// ═════════════ a second history: a brief printed on the sheet, on a project that is not an app ═════════════
// CLAUDE.md §4.5 (given marks) and §4.6 (project types). The one history above is left exactly as it was.
const G_PERSON = 'GIVEN_PERSON second-year students sharing one lab';
const G_PROBLEM = 'GIVEN_PROBLEM nobody can tell whether a bench is free before walking over.';
const G_APPROACH = 'GIVEN_APPROACH a command run at the lab computer';
const G_F1 = 'GIVEN_FEATURE_ONE list the benches that are free';
const G_F2 = 'GIVEN_FEATURE_TWO book a bench for one hour';
const G_F3 = 'GIVEN_FEATURE_THREE cancel a booking';
const G_RULE = 'GIVEN_RULE one booking per person at a time';
const UNDER_OWN = 'OWN_UNDER_GIVEN';
const UNDER_AI = 'AI_UNDER_GIVEN';
const UNDER_SPOKEN = 'SPOKEN_UNDER_GIVEN';
const AI_USE = 'AI_USE_INKED';
const UNDER_PENCIL = 'PENCIL_UNDER_GIVEN';
const UNDER_STRUCK = 'STRUCK_UNDER_GIVEN';
const UNDER_CUT = 'CUT_UNDER_GIVEN';
const PENCIL_USE = 'PENCIL_USE_NEVER_INKED';
const CUT_USE = 'CUT_BRANCH_USE';
const CUT_NAME = 'CUT_BRANCH_NAME one command for everything';
const G_PRUNE = 'GIVEN_PRUNE_REASON it said the same thing twice';

const BRIEF: GivenMark[] = [
  { id: 'gpe', stage: 1, kind: 'person', text: G_PERSON },
  { id: 'gpr', stage: 2, kind: 'problem', text: G_PROBLEM },
  { id: 'gap', stage: 3, kind: 'approach', text: G_APPROACH },
  { id: 'gf1', stage: 4, kind: 'feature', text: G_F1 },
  { id: 'gf2', stage: 4, kind: 'feature', text: G_F2 },
  { id: 'gf3', stage: 4, kind: 'feature', text: G_F3 },
  { id: 'gru', stage: 6, kind: 'rule', text: G_RULE },
];
const GIVEN_IDS = BRIEF.map((m) => m.id);
/** What this brief settles on its own: someone, the problem, the direction (both approach checks), three features. */
const SET_ASIDE = ['s1.someone', 's2.problem', 's3.two-approaches', 's3.one-standing', 's4.features'];

const g = new History();
const gat: Record<string, number> = {};
g.do({ type: 'tree.planted', title: 'Bench booking tool', trunkId: 'trunk', project: 'cli' }, 'system');
BRIEF.forEach((m, i) => g.do({ type: 'card.given', card: { id: m.id, stage: m.stage, kind: m.kind, text: m.text } }, i === 0 ? 'instructor' : 'system'));
gat.brief = g.state.seq;

// 1–3 · the student's own marks beside the brief, and the cost they see in the given approach
g.write('o1', 1, 'observation', 'Two groups turn up for the same bench');
g.write('o2', 1, 'observation', 'The paper sheet on the door goes missing');
g.write('o3', 1, 'observation', 'Nobody knows who has the bench right now');
g.write('td', 2, 'today', 'They message the group chat and hope');
g.write('sg', 2, 'signal', 'No double bookings for a fortnight');
g.write('tg', 3, 'tradeoff', `${UNDER_OWN} it only works at the lab computer`, { parentId: 'gap' });

// 4 · under the given features: the student's own — typed, and said aloud — the skeptic's questions (one kept
// and answered, one never inked), and one struck out. Nothing but a question can be pencilled under a given
// mark: when a given feature is done is the student's to write (CLAUDE.md §4.7).
g.do({ type: 'stage.entered', stage: 4 });
g.write('d1', 4, 'done', `${UNDER_OWN} every free bench is printed, one per line`, { parentId: 'gf1' });
g.write('dsp', 4, 'done', `${UNDER_SPOKEN} the bench shows as taken for that hour`, { parentId: 'gf2', spoken: true });
g.do({ type: 'ai.asked', requestId: 'g1', role: 'skeptic', stage: 4, produced: 2, engine: 'offline' }, 'ai');
g.pencil('qai', 4, 'question', `${UNDER_AI} for how long is a booked bench taken?`, 'skeptic', 'g1', { parentId: 'gf2' });
g.pencil('qpn', 4, 'question', `${UNDER_PENCIL} who is “someone”?`, 'skeptic', 'g1', { parentId: 'gf1' });
gat.inked = g.do({ type: 'card.inked', cardId: 'qai', holdMs: 650 });
g.write('qan', 4, 'answer', 'For one hour, then it is free again', { parentId: 'qai' });
g.write('dst', 4, 'done', `${UNDER_STRUCK} it feels quick`, { parentId: 'gf3' });
g.do({ type: 'card.erased', cardId: 'dst' });
g.write('d3', 4, 'done', `${UNDER_OWN} the bench shows as free again within 1 minute`, { parentId: 'gf3' });
g.write('cu', 4, 'cut', 'Paying for bench time');

// try the Shape page another way, then cut it — this fork SPLITS the trunk, where the brief was printed
gat.beforeFork = g.state.seq;
gat.fork = g.do({
  type: 'branch.forked', leafId: 'trunk', atStage: 4, newBranchId: 'alt', name: CUT_NAME,
  splitBranchId: 'main', splitName: 'A command each',
});
g.write('dcx', 4, 'done', `${UNDER_CUT} one command does all three`, { parentId: 'gf1' });
g.write('uc', 5, 'use', `${CUT_USE} bench <anything>`, { shows: ['gf1', 'gf2', 'gf3'] });
gat.beforePrune = g.state.seq;
gat.prune = g.do({ type: 'branch.pruned', branchId: 'alt', reason: G_PRUNE });
if (g.state.tip !== 'main') throw new Error(`invariants setup: expected the tip to fall back to "main", got "${g.state.tip}"`);

// 5 · Sketch — commands, not screens
g.do({ type: 'stage.entered', stage: 5 });
g.write('u1', 5, 'use', 'bench free', { shows: ['gf1'], isStart: true });
g.write('x1', 5, 'example', 'bench free prints the numbers 3, 5 and 9', { parentId: 'u1' });
g.write('u2', 5, 'use', 'bench book <bench>, bench cancel <bench>', { shows: ['gf2', 'gf3'] });
g.write('x2', 5, 'example', 'bench book 5 prints “Bench 5 is yours until 3 pm”', { parentId: 'u2' });
g.write('gd', 5, 'guard', 'The bench is taken: it says who has it and exits with code 1', { parentId: 'u2' });
g.do({ type: 'ai.asked', requestId: 'g2', role: 'sketcher', stage: 5, produced: 2, engine: 'offline' }, 'ai');
g.pencil('up', 5, 'use', `${PENCIL_USE} bench admin`, 'sketcher', 'g2', { shows: ['gf1'] });
g.pencil('ui', 5, 'use', `${AI_USE} bench who`, 'sketcher', 'g2', { shows: ['gf1'] });
g.do({ type: 'card.inked', cardId: 'ui', holdMs: 620 });
g.write('xi', 5, 'example', 'bench who prints “Bench 5: Sam, until 3 pm”', { parentId: 'ui' });   // the example is the student's to write

// 6 · Hand off
g.do({ type: 'stage.entered', stage: 6 });
g.write('dt', 6, 'data', 'Bookings: bench, person and start time, kept in one file');
g.do({ type: 'handoff.opened', handoffId: 'gh1', target: 'dryrun', specHash: specHash(compileSpec(g.state)) }, 'system');
g.do({ type: 'agent.asked', card: { id: 'gq', stage: 6, kind: 'question', text: 'What language should this be written in?' }, handoffId: 'gh1' }, 'agent');
g.write('ga', 6, 'answer', 'Python 3.12, installed with pipx', { parentId: 'gq' });

const gEvents = g.events;
const gState = g.state;
const gBundles: Record<string, FileMap> = Object.fromEntries(TARGETS.map((t) => [t, exportFiles(t, gState, gEvents)]));
const BRIEF_SETTINGS = { ...defaultSettings(), project: 'cli' as const, given: BRIEF };
/** The given marks of a state, by id — the thing that must never change. */
const briefOf = (s: TreeState) => Object.fromEntries(GIVEN_IDS.map((id) => [id, s.cards[id]]));
const points = (rs: { points: number }[]): number => rs.reduce((sum, r) => sum + r.points, 0);

describe('invariants — a brief printed on the sheet, on a project that is not an app', () => {
  it('setup: the history is the shape the assertions assume', () => {
    expect(replay(gEvents)).toEqual(gState);
    expect(gState.project).toBe('cli');
    expect(gState.tip).toBe('main');
    expect(livingLeaves(gState).map((b) => b.id)).toEqual(['main']);
    expect(isCut(gState, 'alt')).toBe(true);
    expect(givenCards(gState).map((c) => c.id).sort()).toEqual([...GIVEN_IDS].sort());
    expect(gState.cards.qpn.state).toBe('pencil');
    expect(gState.cards.dst.state).toBe('erased');
    expect(gState.cards.up.state).toBe('pencil');
    expect(gState.cards.dcx.branchId).toBe('alt');
    expect(gState.cards.d1.branchId).toBe('main');   // the split moved the student's stage-4 marks…
    for (const id of GIVEN_IDS) expect(gState.cards[id].branchId, id).toBe('trunk');   // …and left the brief where it was printed
  });

  // ── §4.5 a given mark is ink without a tick, on every line, and nobody's decision ──
  describe('7 · a given mark is in ink, has no tick, and is nobody\'s decision', () => {
    it('is born in ink from the instructor, and is the same card at every later point of the history', () => {
      for (const m of BRIEF) {
        const c = gState.cards[m.id];
        expect(c).toMatchObject({ id: m.id, kind: m.kind, stage: m.stage, text: m.text, origin: 'instructor', state: 'ink', tick: false, reworded: false });
        expect(c.aiRole).toBeUndefined();
        expect(c.parentId).toBeUndefined();
        expect(c.originalText).toBeUndefined();
        for (let n = c.createdSeq; n <= gEvents.length; n++) expect(replay(gEvents, n).cards[m.id], `${m.id} at seq ${n}`).toEqual(c);
      }
    });

    it('is on every line of the tree — living or cut — with only that line\'s marks under it', () => {
      expect(leaves(gState).map((b) => b.id).sort()).toEqual(['alt', 'main']);
      for (const leaf of leaves(gState)) {
        const ids = cardsInView(gState, leaf.id).map((c) => c.id);
        for (const id of GIVEN_IDS) expect(ids, `${id} on ${leaf.id}`).toContain(id);
      }
      const living = cardsInView(gState, 'main').map((c) => c.id);
      const cut = cardsInView(gState, 'alt').map((c) => c.id);
      expect(living).toEqual(expect.arrayContaining(['d1', 'dsp', 'qai', 'qan', 'qpn', 'd3', 'tg']));
      expect(living).not.toContain('dcx');
      expect(cut).toEqual(expect.arrayContaining(['dcx', 'uc', 'tg']));
      for (const id of ['d1', 'dsp', 'qai', 'qan', 'qpn', 'd3']) expect(cut, id).not.toContain(id);
    });

    it('is never a decision; what the student puts under it is', () => {
      const ds = decisions(gState);
      for (const id of GIVEN_IDS) expect(ds.some((d) => d.id === id), id).toBe(false);
      expect(ds.some((d) => (d.whose as string) === 'given')).toBe(false);
      const whose = Object.fromEntries(ds.map((d) => [d.id, d.whose]));
      expect(whose).toMatchObject({
        tg: 'student', d1: 'student', dsp: 'student', qan: 'student', d3: 'student', cu: 'student',
        u1: 'student', x1: 'student', gd: 'student', ui: 'ai', xi: 'student', dt: 'student', ga: 'student',
      });
      for (const id of ['qai', 'qpn', 'dst', 'dcx', 'uc', 'up']) expect(id in whose, id).toBe(false);
      const sum = summarize(gState, gEvents);
      expect(sum.given).toBe(BRIEF.length);
      expect(sum.total).toBe(ds.length);
      expect(sum.own + sum.reworded + sum.takenFromAi).toBe(sum.total);
      expect(sum.takenFromAi).toBe(1);
      expect(sum.sentence).toContain('Seven marks came with the assignment.');
    });

    it('reaches the spec on the living line, marked as given and without a tick', () => {
      const spec = compileSpec(gState);
      expect(spec.project).toBe('cli');
      expect(spec.screens).toEqual([]);
      expect(spec.uses.map((u) => u.id)).toEqual(['u1', 'u2', 'ui']);
      const lines = specLines(spec);
      for (const m of BRIEF) {
        expect(lines.find((l) => l.cardId === m.id), m.id).toEqual({ cardId: m.id, text: m.text, tick: false, reworded: false, given: true });
      }
      for (const l of lines) if (!GIVEN_IDS.includes(l.cardId)) expect(l.given, l.cardId).toBeUndefined();
      // the tick under a given mark is the agent's, and it is still counted; what the student said under one has none
      expect(lines.find((l) => l.cardId === 'qai')).toMatchObject({ tick: true });
      expect(lines.find((l) => l.cardId === 'ui')).toMatchObject({ tick: true });
      expect(lines.find((l) => l.cardId === 'dsp')).toMatchObject({ tick: false, reworded: false });
      expect(spec.tickCount).toBe(2);
      expect(spec.features.map((f) => [f.id, f.doneWhen.map((d) => d.cardId)])).toEqual([['gf1', ['d1']], ['gf2', ['dsp']], ['gf3', ['d3']]]);
      expect(spec.tradeoffs.map((l) => l.cardId)).toEqual(['tg']);
      const ticked = specMarkdown(spec, { ticks: true });
      const plain = specMarkdown(spec);
      for (const m of BRIEF) { expect(ticked).toContain(m.text); expect(plain).toContain(m.text); }
      expect(ticked.split('\n').filter((l) => l.includes('(given)') && /GIVEN_/.test(l))).toHaveLength(BRIEF.length);
      expect(plain).not.toContain('(given)');
    });

    for (const target of TARGETS) {
      it(`${target}: the brief is in the spec the agent reads; pencil, struck and cut marks under it are in no file`, () => {
        const files = gBundles[target];
        const names = Object.keys(files);
        const main = names.filter((n) => MAIN_SPEC[target].test(n));
        expect(main, `${target} should ship its main spec file (have: ${names.join(', ')})`).toHaveLength(1);
        for (const s of [G_F1, G_F2, G_F3, UNDER_SPOKEN]) expect(files[main[0]], `${target}:${main[0]} is missing ${s}`).toContain(s);
        const agentReads = names.filter((n) => !DECISION_RECORD.has(n)).map((n) => files[n]).join('\n');
        for (const s of [G_PROBLEM, G_APPROACH, G_RULE, UNDER_AI, AI_USE]) expect(agentReads, `${target} is missing ${s}`).toContain(s);
        for (const name of names) {
          for (const bad of [UNDER_PENCIL, UNDER_STRUCK, UNDER_CUT, PENCIL_USE, CUT_USE]) {
            expect(files[name], `${target}:${name} carries ${bad}`).not.toContain(bad);
          }
          if (DECISION_RECORD.has(name)) continue;
          expect(files[name], `${target}:${name} names the cut branch`).not.toContain(CUT_NAME);
          expect(files[name], `${target}:${name} carries the prune reason`).not.toContain(G_PRUNE);
        }
      });

      it(`${target}: the decision record lists the brief apart from the decisions, and the provenance says "given"`, () => {
        const md = gBundles[target]['DECISIONS.md'];
        const givenAt = md.indexOf('## Given with the assignment');
        const decisionsAt = md.indexOf('## Decisions');
        expect(givenAt).toBeGreaterThan(-1);
        expect(decisionsAt).toBeGreaterThan(givenAt);
        for (const m of BRIEF) expect(md.slice(givenAt, decisionsAt), m.id).toContain(m.text);
        expect(md.split('\n').filter((l) => /^### D-\d+: GIVEN_/.test(l))).toEqual([]);
        expect(md).toContain(G_PRUNE);
        expect(md).toContain('Project type: a command-line tool.');
        const prov = JSON.parse(gBundles[target]['grove-provenance.json']) as { project: string; lines: { cardId: string; kind: string; whose: string }[] };
        expect(prov.project).toBe('cli');
        for (const m of BRIEF) expect(prov.lines.find((l) => l.cardId === m.id), m.id).toMatchObject({ kind: m.kind, text: m.text, whose: 'given' });
        expect(prov.lines.filter((l) => l.whose === 'given').map((l) => l.cardId).sort()).toEqual([...GIVEN_IDS].sort());
        expect(prov.lines.find((l) => l.cardId === 'ui')).toMatchObject({ whose: 'ai' });
        expect(prov.lines.find((l) => l.cardId === 'd1')).toMatchObject({ whose: 'student' });
        expect(prov.lines.find((l) => l.cardId === 'dsp')).toMatchObject({ whose: 'student' });   // said aloud: the author's, like the typed one
      });
    }

    it('the record export, which is for people, holds all of it — the brief, the agent and the cut', () => {
      const everything = Object.values(exportFiles('record', gState, gEvents)).join('\n');
      for (const s of [G_F1, G_RULE, UNDER_PENCIL, UNDER_STRUCK, UNDER_CUT, PENCIL_USE, CUT_USE, G_PRUNE]) expect(everything, s).toContain(s);
    });
  });

  // ── §4.5 a given mark is locked ──
  describe('8 · nothing a student can send changes a given mark', () => {
    const touches = (id: string): GroveEventBody[] => [
      { type: 'card.erased', cardId: id },
      { type: 'card.edited', cardId: id, text: 'REWRITTEN_GIVEN' },
      { type: 'card.edited', cardId: id, shows: ['gf1'] },
      { type: 'card.edited', cardId: id, isStart: true },
      { type: 'card.edited', cardId: id, pasted: true },
      { type: 'card.edited', cardId: id, wire: wire3 },
      { type: 'card.moved', cardId: id, order: -5 },
    ];

    it('validate() refuses to rub out, reword or move one — in one sentence, whoever asks', () => {
      expect(GIVEN_LOCKED).toBe('This came with the assignment. It stays as it is.');
      for (const id of GIVEN_IDS) {
        for (const body of touches(id)) {
          expect(validate(gState, body, 'student'), `${id} ${JSON.stringify(body)}`).toBe(GIVEN_LOCKED);
          expect(validate(gState, body, 'instructor'), `instructor ${id} ${body.type}`).not.toBeNull();
        }
        rejected(gState, { type: 'card.inked', cardId: id, holdMs: 700 });
        rejected(gState, { type: 'card.written', card: { id, stage: 4, kind: 'feature', text: 'WRITTEN_OVER_GIVEN' } });
        rejected(gState, { type: 'card.pencilled', card: { id, stage: 4, kind: 'feature', text: 'PENCILLED_OVER_GIVEN' }, role: 'starter' }, 'ai');
        rejected(gState, { type: 'agent.asked', card: { id, stage: 6, kind: 'question', text: 'ASKED_OVER_GIVEN?' }, handoffId: 'gh1' }, 'agent');
      }
    });

    it('and if one of those events were applied anyway, the mark would still be as it was given', () => {
      const before = briefOf(gState);
      for (const id of GIVEN_IDS) {
        const forced: [GroveEventBody, Actor][] = [
          ...touches(id).map((b): [GroveEventBody, Actor] => [b, 'student']),
          [{ type: 'card.inked', cardId: id, holdMs: 700 }, 'student'],
          [{ type: 'card.written', card: { id, stage: 4, kind: 'feature', text: 'WRITTEN_OVER_GIVEN' } }, 'student'],
          [{ type: 'card.pencilled', card: { id, stage: 4, kind: 'feature', text: 'PENCILLED_OVER_GIVEN' }, role: 'starter' }, 'ai'],
          [{ type: 'card.pencilled', card: { id, stage: 4, kind: 'feature', text: 'DICTATED_OVER_GIVEN' }, role: 'scribe' }, 'ai'],
          [{ type: 'agent.asked', card: { id, stage: 6, kind: 'question', text: 'ASKED_OVER_GIVEN?' }, handoffId: 'gh1' }, 'agent'],
        ];
        for (const [body, actor] of forced) {
          const after = step(gState, body, actor);
          expect(briefOf(after), `${id} after a forced ${actor} ${body.type}`).toEqual(before);
          expect(specMarkdown(compileSpec(after)), `${id} ${body.type}`).toBe(specMarkdown(compileSpec(gState)));
        }
      }
    });

    it('every kind of step a student can take leaves the brief exactly as it was, and on every line', () => {
      const steps: GroveEventBody[] = [
        { type: 'tree.titled', title: 'A new title for the sheet' },
        { type: 'stage.entered', stage: 4 },
        { type: 'card.written', card: { id: 'n1', stage: 4, kind: 'done', text: 'Another done-when of my own', parentId: 'gf2' } },
        { type: 'card.inked', cardId: 'qpn', holdMs: 700 },
        { type: 'card.edited', cardId: 'qpn', text: 'Reworded under the given feature' },
        { type: 'card.moved', cardId: 'd1', order: 99 },
        { type: 'card.erased', cardId: 'd1' },
        // a fork below the brief's own stages: the trunk is split again and everything else at stage 2+ moves
        { type: 'branch.forked', leafId: 'main', atStage: 2, newBranchId: 'b2', name: 'Frame it again', splitBranchId: 'b1', splitName: 'As framed' },
        { type: 'branch.renamed', branchId: 'b2', name: 'Framed another way' },
        { type: 'tip.moved', branchId: 'main' },
        { type: 'branch.pruned', branchId: 'b2', reason: 'The first framing was the right one' },
        { type: 'branch.regrafted', branchId: 'alt', reason: 'Worth one more look after all' },
      ];
      expect(new Set(steps.map((b) => b.type))).toEqual(new Set(STUDENT_EVENT_TYPES));
      const before = briefOf(gState);
      let s = gState;
      for (const body of steps) {
        s = legal(s, body);
        expect(briefOf(s), `after ${body.type}`).toEqual(before);
        for (const leaf of leaves(s)) {
          const ids = cardsInView(s, leaf.id).map((c) => c.id);
          for (const id of GIVEN_IDS) expect(ids, `${id} on ${leaf.id} after ${body.type}`).toContain(id);
        }
        const lines = specLines(compileSpec(s));
        for (const m of BRIEF) expect(lines.find((l) => l.cardId === m.id), `${m.id} in the spec after ${body.type}`).toMatchObject({ text: m.text, given: true, tick: false });
        expect(decisions(s).some((d) => GIVEN_IDS.includes(d.id)), `after ${body.type}`).toBe(false);
      }
      expect(s.cards.td.branchId).toBe('b1');     // the student's stage-2 mark moved with the split; the given problem did not
      expect(s.cards.gpr.branchId).toBe('trunk');
    });

    it('only the instructor\'s side can give a mark, and only the kinds a brief can hold', () => {
      const give = (kind: NewCard['kind'], stage: StageId, extra: Partial<NewCard> = {}): GroveEventBody =>
        ({ type: 'card.given', card: { id: 'gnew', stage, kind, text: 'One more mark with the assignment', ...extra } });
      expect(STUDENT_EVENT_TYPES).not.toContain('card.given');
      for (const actor of ['student', 'ai', 'agent'] as Actor[]) rejected(gState, give('feature', 4), actor);
      for (const actor of ['instructor', 'system'] as Actor[]) accepted(gState, give('feature', 4), actor);
      const never: [NewCard['kind'], StageId, Partial<NewCard>][] = [
        ['tradeoff', 3, { parentId: 'gap' }], ['done', 4, { parentId: 'gf1' }], ['screen', 5, { wire: wire3 }], ['use', 5, {}],
        ['example', 5, { parentId: 'u1' }], ['guard', 5, { parentId: 'u1' }], ['question', 6, {}], ['answer', 6, { parentId: 'gq' }], ['note', 1, {}],
      ];
      for (const [kind, stage, extra] of never) rejected(gState, give(kind, stage, extra), 'system');
      rejected(gState, give('feature', 5), 'system');                        // the wrong page for its kind
      rejected(gState, give('feature', 4, { parentId: 'gf1' }), 'system');   // a given mark stands on its own
      rejected(gState, give('feature', 4, { text: '   ' }), 'system');
    });

    it('a student cannot pass a mark of their own off as given, and neither can the agent', () => {
      const forgedCard = { id: 'fg', stage: 4, kind: 'feature', text: 'FORGED_GIVEN a feature of my own', origin: 'instructor', state: 'ink', tick: false, given: true } as unknown as NewCard;
      const forged = legal(gState, { type: 'card.written', card: forgedCard });
      expect(forged.cards.fg).toMatchObject({ origin: 'student', state: 'ink', tick: false });
      expect(givenCards(forged).map((c) => c.id)).not.toContain('fg');
      expect(decisions(forged).find((d) => d.id === 'fg')).toMatchObject({ whose: 'student' });
      expect(specLines(compileSpec(forged)).find((l) => l.cardId === 'fg')?.given).toBeUndefined();
      expect(validate(forged, { type: 'card.erased', cardId: 'fg' }, 'student')).toBeNull();   // theirs to rub out
      expect(runChecks(forged, forged.tip).filter((r) => r.given).map((r) => r.id)).toEqual(runChecks(gState, gState.tip).filter((r) => r.given).map((r) => r.id));

      const pencilCard = { id: 'pg', stage: 4, kind: 'feature', text: 'PENCIL_AS_GIVEN a feature from the agent', origin: 'instructor', state: 'ink' } as unknown as NewCard;
      const asked = legal(gState, { type: 'help.asked', stage: 4, kind: 'feature', rung: 3, hadOwn: false }, 'ai');
      const pencilled = legal(asked, { type: 'card.pencilled', card: pencilCard, role: 'starter' }, 'ai');
      expect(pencilled.cards.pg).toMatchObject({ origin: 'ai', state: 'pencil', tick: false });
      expect(specMarkdown(compileSpec(pencilled))).not.toContain('PENCIL_AS_GIVEN');
      const inked = legal(pencilled, { type: 'card.inked', cardId: 'pg', holdMs: 640, reason: 'The brief never says who checks' });
      expect(inked.cards.pg).toMatchObject({ origin: 'ai', state: 'ink', tick: true });
      expect(specLines(compileSpec(inked)).find((l) => l.cardId === 'pg')).toMatchObject({ tick: true });
      expect(specLines(compileSpec(inked)).find((l) => l.cardId === 'pg')?.given).toBeUndefined();
    });
  });

  // ── §4.5 / §6 the rubric with a brief ──
  describe('9 · the checks a brief settles are set aside, and what is left adds up', () => {
    const inOrder = (ids: string[]): string[] => CHECKS.map((c) => c.id).filter((id) => ids.includes(id));

    it('set aside = exactly what the given marks settle on their own — no points, and said so on the page', () => {
      const results = runChecks(gState, gState.tip, BRIEF_SETTINGS);
      expect(results.map((r) => r.id)).toEqual(CHECKS.map((c) => c.id));
      const aside = results.filter((r) => r.given);
      expect(aside.map((r) => r.id)).toEqual(inOrder(givenCheckIds(givenCards(gState))));
      expect(aside.map((r) => r.id)).toEqual(inOrder(givenCheckIds(BRIEF)));
      expect(aside.map((r) => r.id)).toEqual(inOrder(SET_ASIDE));
      for (const r of aside) expect(r, r.id).toMatchObject({ pass: true, points: 0, detail: 'Given with the assignment', given: true });
      for (const r of results.filter((x) => !x.given)) {
        expect(r.given, r.id).toBeUndefined();
        expect(r.points, r.id).toBe(BRIEF_SETTINGS.points[r.id]);
        expect(r.detail, r.id).not.toBe('Given with the assignment');
      }
      // a mark of the kind a brief can hold, written by the student, sets nothing aside
      const more = legal(gState, { type: 'card.written', card: { id: 'own-data', stage: 6, kind: 'data', text: 'One more thing it keeps' } });
      expect(runChecks(more, more.tip, BRIEF_SETTINGS).filter((r) => r.given).map((r) => r.id)).toEqual(inOrder(SET_ASIDE));
    });

    it('the points on the sheet add up to the assignment\'s maximum, whatever the points are', () => {
      expect(maxPointsFor(BRIEF_SETTINGS)).toBe(70);
      expect(points(runChecks(gState, gState.tip, BRIEF_SETTINGS))).toBe(maxPointsFor(BRIEF_SETTINGS));
      const custom = { ...BRIEF_SETTINGS, points: { ...BRIEF_SETTINGS.points, 's4.done-when': 25, 's1.someone': 40 } };
      expect(maxPointsFor(custom)).toBe(85);     // the 40 is on a check the brief settles: it is not on offer
      expect(points(runChecks(gState, gState.tip, custom))).toBe(maxPointsFor(custom));
      for (let n = 0; n <= gEvents.length; n += 7) {
        const s = replay(gEvents, n);
        if (!s.tip) continue;
        const given = Object.values(s.cards).filter((c) => c.origin === 'instructor');
        expect(points(runChecks(s, s.tip, BRIEF_SETTINGS)), `at seq ${n}`).toBe(maxPointsFor({ ...BRIEF_SETTINGS, given: given as unknown as GivenMark[] }));
      }
    });

    it('a brief earns nothing by itself: with only the brief on the sheet, no check that is left passes', () => {
      const only = replay(gEvents, gat.brief);
      const results = runChecks(only, only.tip, BRIEF_SETTINGS);
      expect(results.filter((r) => r.given).map((r) => r.id)).toEqual(inOrder(SET_ASIDE));
      expect(results.filter((r) => !r.given && r.pass).map((r) => r.id)).toEqual([]);
      expect(points(results.filter((r) => r.pass))).toBe(0);
      expect(decisions(only)).toEqual([]);
    });

    it('what is left is earned by what the student put on the page, and lost when they take it away', () => {
      const results = runChecks(gState, gState.tip, BRIEF_SETTINGS);
      expect(results.filter((r) => !r.pass).map((r) => `${r.id}: ${r.detail}`)).toEqual([]);
      expect(points(results.filter((r) => r.pass))).toBe(70);
      // the given approach is not costed by being given: rub out the student's cost and the check is lost
      const uncosted = legal(gState, { type: 'card.erased', cardId: 'tg' });
      expect(runChecks(uncosted, uncosted.tip, BRIEF_SETTINGS).find((r) => r.id === 's3.costs')).toMatchObject({ pass: false, cardIds: ['gap'] });
      // a given feature needs the student's own "done when"
      const undone = legal(gState, { type: 'card.erased', cardId: 'd3' });
      expect(runChecks(undone, undone.tip, BRIEF_SETTINGS).find((r) => r.id === 's4.done-when')).toMatchObject({ pass: false, cardIds: ['gf3'] });
      // and the same checks are judged on the cut line by what is on that line
      const onCut = runChecks(gState, 'alt', BRIEF_SETTINGS);
      expect(onCut.filter((r) => r.given).map((r) => r.id)).toEqual(inOrder(SET_ASIDE));
      expect(onCut.find((r) => r.id === 's4.done-when')).toMatchObject({ pass: false, cardIds: ['gf2', 'gf3'] });
    });
  });

  // ── §5 state is always replay(events) — the project and the brief included ──
  describe('10 · replay carries the project and the brief, and never sees the future', () => {
    it('replaying twice gives the same state, the same spec and the same checks', () => {
      const snapshot = JSON.stringify(gEvents);
      const a = replay(gEvents);
      const b = replay(gEvents);
      expect(a).toEqual(gState);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a.project).toBe('cli');
      expect(JSON.stringify(gEvents)).toBe(snapshot);
      expect(specHash(compileSpec(a))).toBe(specHash(compileSpec(b)));
      expect(runChecks(a, a.tip, BRIEF_SETTINGS)).toEqual(runChecks(b, b.tip, BRIEF_SETTINGS));
      expect(decisions(a)).toEqual(decisions(b));
      for (const t of TARGETS) expect(exportFiles(t, a, gEvents)).toEqual(gBundles[t]);
    });

    it('replay(events, n) equals folding the first n events, with the project set from the first one', () => {
      const bornAt = new Map<string, number>();
      for (const e of gEvents) {
        const b = e.body;
        if (b.type === 'card.written' || b.type === 'card.given' || b.type === 'card.pencilled' || b.type === 'agent.asked') bornAt.set(b.card.id, e.seq);
      }
      expect(GIVEN_IDS.every((id) => bornAt.has(id))).toBe(true);
      let folded = emptyTree(TREE);
      for (let n = 0; n <= gEvents.length; n++) {
        if (n > 0) folded = apply(folded, gEvents[n - 1]);
        const s = replay(gEvents, n);
        expect(s, `replay(gEvents, ${n})`).toEqual(n === 0 ? { ...emptyTree(TREE) } : folded);
        expect(s.project).toBe(n === 0 ? 'app' : 'cli');
        for (const [id, seq] of bornAt) expect(id in s.cards, `card ${id} (born at ${seq}) at n=${n}`).toBe(seq <= n);
        expect(givenCards(s).map((c) => c.id).sort()).toEqual(GIVEN_IDS.filter((id) => (bornAt.get(id) as number) <= n).sort());
      }
    });

    it('a mid-history replay shows the sheet as it was: the brief printed, nothing under it yet', () => {
      const printed = replay(gEvents, gat.brief);
      expect(Object.keys(printed.cards).sort()).toEqual([...GIVEN_IDS].sort());
      const spec = compileSpec(printed);
      expect(spec.features.map((f) => [f.id, f.title.given, f.doneWhen])).toEqual([['gf1', true, []], ['gf2', true, []], ['gf3', true, []]]);
      expect(spec.tickCount).toBe(0);
      const beforeInk = replay(gEvents, gat.inked - 1);
      expect(beforeInk.cards.qai.state).toBe('pencil');
      expect(specMarkdown(compileSpec(beforeInk))).not.toContain(UNDER_AI);   // pencil under a given mark is still pencil
      expect(isCut(replay(gEvents, gat.beforePrune), 'alt')).toBe(false);
      expect(replay(gEvents, gat.beforeFork).cards.d1.branchId).toBe('trunk');
    });
  });
});
