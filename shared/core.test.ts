import { describe, expect, it } from 'vitest';
import type { Actor, GroveEvent, GroveEventBody, NewCard, StageId, TreeState, Wire } from './types';
import { canonicalJson } from './canonical';
import { newId } from './ids';
import { CHILD_OF, KIND_LABELS, KIND_PROMPTS, STAGES, kindsForStage, stageDef } from './stages';
import { SAY_IT_ON_THE_LINE, apply, emptyTree, replay, validate } from './reducer';
import {
  cardsInView, childrenOf, forks, inkInView, isCut, isLeaf, kids, leafUnder, leaves, livingLeaves, openQuestions,
  ownerOf, pathTo,
} from './view';
import { CHECKS, defaultSettings, runChecks, stageReached } from './checks';

/** A tiny scripted history: envelopes with fake hashes (hash = 'h' + seq). */
class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('t1');
  /** Validate (must be accepted) and apply. */
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${body.type}: ${why}`);
    return this.force(body, actor);
  }
  /** Apply without validating. */
  force(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 't1', seq, at: new Date(Date.UTC(2026, 0, 1, 9, 0, seq)).toISOString(), actor, body,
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
  start(id: string, stage: StageId, kind: NewCard['kind'], text: string): void {
    this.do({ type: 'help.asked', stage, kind, rung: 3, hadOwn: false }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text }, role: 'starter' }, 'ai');
  }
  /** What a record made before speaking was writing can hold, and no new request can: the retired scribe's pencil. */
  dictated(id: string, stage: StageId, kind: NewCard['kind'], text: string, extra: Partial<NewCard> = {}): void {
    this.force({ type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role: 'scribe' }, 'ai');
  }
}

function planted(): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title: 'Lab bookings', trunkId: 'trunk' }, 'system');
  return sim;
}

const wire3: Wire = {
  device: 'phone',
  els: [
    { id: 'e1', type: 'heading', label: 'Free benches' },
    { id: 'e2', type: 'list', label: 'Benches' },
    { id: 'e3', type: 'button', label: 'Book' },
  ],
};

describe('canonicalJson, newId, stages', () => {
  it('sorts keys recursively, drops undefined, has no whitespace', () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { z: 1, y: undefined, x: 'q' }], c: null }, u: undefined }))
      .toBe('{"a":{"c":null,"d":[1,{"x":"q","z":1}]},"b":1}');
    expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
  });
  it('makes short url-safe ids', () => {
    const a = newId('c_');
    expect(a).toMatch(/^c_[0-9a-z]{10}$/);
    expect(newId()).toMatch(/^[0-9a-z]{10}$/);
    expect(new Set(Array.from({ length: 200 }, () => newId())).size).toBe(200);
  });
  it('has six stages and a label and prompt for every kind', () => {
    expect(STAGES.map((s) => s.key)).toEqual(['notice', 'frame', 'approaches', 'shape', 'sketch', 'handoff']);
    expect(stageDef(6).question).toBe('Could an agent build this without asking you anything?');
    expect(kindsForStage(4)).toEqual(['feature', 'done', 'cut']);
    expect(CHILD_OF).toEqual({ tradeoff: 'approach', done: 'feature', answer: 'question', example: 'use', guard: 'use' });
    expect(Object.keys(KIND_LABELS)).toHaveLength(19);
    expect(Object.keys(KIND_PROMPTS)).toHaveLength(19);
    expect(KIND_LABELS.done).toBe('done when');
    for (const s of STAGES) expect(s.hint.length).toBeGreaterThan(10);
  });
});

describe('replay of a small scripted history', () => {
  const sim = planted();
  sim.write('o1', 1, 'observation', 'People double-book the lab bench');
  sim.write('o2', 1, 'observation', 'The paper sign-up sheet goes missing', { pasted: true });
  sim.pencil('q3', 1, 'question', 'Which bench is double-booked most?', 'skeptic', { parentId: 'o1' });
  sim.do({ type: 'card.inked', cardId: 'q3', holdMs: 640 });
  sim.pencil('q9', 1, 'question', 'Does it go missing every week?', 'skeptic', { parentId: 'o2' });
  sim.do({ type: 'card.erased', cardId: 'q9' });
  sim.do({ type: 'talk.said', talkId: 'k1', text: 'the sheet is always gone', stage: 1 }, 'ai');
  sim.do({ type: 'ai.asked', requestId: 'r1', role: 'skeptic', stage: 1, produced: 2, engine: 'offline' }, 'ai');
  sim.do({ type: 'stage.entered', stage: 2 });
  sim.do({ type: 'tree.titled', title: 'Bench booking' });

  it('rebuilds the same state from the events', () => {
    expect(replay(sim.events)).toEqual(sim.state);
    const s = sim.state;
    expect(s.treeId).toBe('t1');
    expect(s.title).toBe('Bench booking');
    expect(s.tip).toBe('trunk');
    expect(s.stageAt).toBe(2);
    expect(s.seq).toBe(sim.events.length);
    expect(s.headHash).toBe('h' + sim.events.length);
    expect(s.startedAt).toBe(sim.events[0].at);
    expect(s.lastAt).toBe(sim.events[sim.events.length - 1].at);
    expect(s.branches.trunk).toMatchObject({ parentId: null, fromStage: 1, name: 'Trunk', status: 'living', history: [] });
    expect(s.talks).toHaveLength(1);
    expect(s.aiRequests[0]).toMatchObject({ requestId: 'r1', produced: 2, engine: 'offline' });
  });
  it('student marks are born in ink, AI marks in pencil; inking an AI mark ticks it', () => {
    const s = sim.state;
    expect(s.cards.o1).toMatchObject({ state: 'ink', origin: 'student', tick: false, branchId: 'trunk', order: 2, inkedSeq: 2 });
    expect(s.cards.o2.pasted).toBe(true);
    expect(s.cards.q3).toMatchObject({ state: 'ink', origin: 'ai', aiRole: 'skeptic', tick: true, reworded: false });
    expect(s.cards.q9).toMatchObject({ state: 'erased', origin: 'ai', tick: false });
    expect(replay(sim.events, 4).cards.q3).toMatchObject({ state: 'pencil', tick: false });
    expect(replay(sim.events, 4).seq).toBe(4);
  });
  it('apply is pure and unknown events only advance the chain', () => {
    const before = sim.state;
    const snapshot = JSON.stringify(before);
    const e: GroveEvent = {
      treeId: 't1', seq: before.seq + 1, at: '2026-01-02T00:00:00.000Z', actor: 'system',
      body: { type: 'something.new' } as unknown as GroveEventBody, prev: before.headHash, hash: 'hx',
    };
    const after = apply(before, e);
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(after).not.toBe(before);
    expect(after.seq).toBe(before.seq + 1);
    expect(after.headHash).toBe('hx');
    expect(after.cards).toEqual(before.cards);
  });
  it('views: pencil and ink by default, erased left out', () => {
    expect(cardsInView(sim.state, 'trunk').map((c) => c.id)).toEqual(['o1', 'o2', 'q3']);
    expect(cardsInView(sim.state, 'trunk', { states: ['erased'] }).map((c) => c.id)).toEqual(['q9']);
    expect(stageReached(sim.state, 'trunk')).toBe(1);
  });
});

describe('the tick is for good', () => {
  it('survives rewording, and keeps the first AI wording', () => {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'Mine');
    sim.start('a1', 2, 'problem', 'Booking the bench is unreliable');
    sim.do({ type: 'card.edited', cardId: 'a1', text: 'Nobody can trust the bench sheet' });
    expect(sim.state.cards.a1).toMatchObject({ state: 'pencil', reworded: true, tick: false, originalText: 'Booking the bench is unreliable' });
    sim.do({ type: 'card.inked', cardId: 'a1', reason: 'It is the sheet nobody trusts, not the booking' });
    sim.do({ type: 'card.edited', cardId: 'a1', text: 'Nobody trusts the bench sheet' });
    expect(sim.state.cards.a1).toMatchObject({
      state: 'ink', tick: true, reworded: true, origin: 'ai',
      text: 'Nobody trusts the bench sheet', originalText: 'Booking the bench is unreliable',
    });
    sim.do({ type: 'card.erased', cardId: 'a1' });
    expect(sim.state.cards.a1.tick).toBe(true);
    // a student's own mark never gets a tick or "reworded"
    sim.do({ type: 'card.edited', cardId: 'o1', text: 'Mine, edited' });
    expect(sim.state.cards.o1).toMatchObject({ tick: false, reworded: false, text: 'Mine, edited' });
    expect(sim.state.cards.o1.originalText).toBeUndefined();
  });
  it('what a student says is written by the student: in ink, no tick, and the fact that it was said is kept', () => {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'People double-book the lab bench', { spoken: true });
    sim.write('o2', 1, 'observation', 'The sheet goes missing');
    expect(sim.state.cards.o1).toMatchObject({ state: 'ink', origin: 'student', tick: false, reworded: false, spoken: true });
    expect(sim.state.cards.o1.aiRole).toBeUndefined();
    expect(sim.state.cards.o2.spoken).toBeUndefined();
    // rewording what you said is editing your own mark
    sim.do({ type: 'card.edited', cardId: 'o1', text: 'Two people book the same bench' });
    expect(sim.state.cards.o1).toMatchObject({ tick: false, reworded: false, spoken: true, text: 'Two people book the same bench' });
    expect(sim.state.cards.o1.originalText).toBeUndefined();
    // and nobody but the student can say a mark was spoken: not the agent's pencil, not a coding agent's question
    sim.pencil('q1', 1, 'question', 'Which bench?', 'skeptic', { parentId: 'o1', spoken: true });
    expect(sim.state.cards.q1.spoken).toBeUndefined();
  });
  it('the scribe is retired: nothing is written down for a student any more, and what an old record holds is theirs', () => {
    const sim = planted();
    const draft: GroveEventBody = { type: 'card.pencilled', card: { id: 'x', stage: 1, kind: 'observation', text: 'The sheet is always gone' }, role: 'scribe' };
    expect(sim.why(draft, 'ai')).toBe(SAY_IT_ON_THE_LINE);
    expect(sim.why(draft, 'system')).toBe(SAY_IT_ON_THE_LINE);
    // a record made before the change replays as it always did — and the words were the student's all along
    sim.dictated('o1', 1, 'observation', 'The sheet is always gone');
    expect(sim.state.cards.o1).toMatchObject({ state: 'pencil', origin: 'ai', aiRole: 'scribe', tick: false });
    sim.do({ type: 'card.inked', cardId: 'o1', holdMs: 600 });
    expect(sim.state.cards.o1).toMatchObject({ state: 'ink', origin: 'ai', aiRole: 'scribe', tick: false, reworded: false });
    sim.do({ type: 'card.edited', cardId: 'o1', text: 'The paper sheet is gone by Wednesday' });
    expect(sim.state.cards.o1).toMatchObject({ tick: false, reworded: false, text: 'The paper sheet is gone by Wednesday' });
    expect(sim.state.cards.o1.originalText).toBeUndefined();
    expect(replay(sim.events)).toEqual(sim.state);
  });
  it('only one screen is the start', () => {
    const sim = planted();
    sim.write('s1', 5, 'screen', 'Home', { wire: wire3, isStart: true });
    sim.write('s2', 5, 'screen', 'Detail', { wire: wire3 });
    sim.do({ type: 'card.edited', cardId: 's2', isStart: true });
    expect(sim.state.cards.s1.isStart).toBe(false);
    expect(sim.state.cards.s2.isStart).toBe(true);
  });
});

describe('fork-split semantics', () => {
  function forked(): Sim {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'Noticed');
    sim.write('pr', 2, 'problem', 'The problem');
    sim.write('ap1', 3, 'approach', 'A shared calendar');
    sim.write('tr1', 3, 'tradeoff', 'Needs everyone to have an account', { parentId: 'ap1' });
    sim.write('f1', 4, 'feature', 'See free benches');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b', name: 'Paper tokens', splitBranchId: 'a', splitName: 'Shared calendar' });
    return sim;
  }
  it('splits the owner: cards of stage >= atStage move to the split branch', () => {
    const s = forked().state;
    expect(s.branches.a).toMatchObject({ parentId: 'trunk', fromStage: 3, name: 'Shared calendar', status: 'living' });
    expect(s.branches.b).toMatchObject({ parentId: 'trunk', fromStage: 3, name: 'Paper tokens' });
    expect(s.branchOrder).toEqual(['trunk', 'a', 'b']);
    expect(s.tip).toBe('b');
    expect(s.cards.o1.branchId).toBe('trunk');
    expect(s.cards.pr.branchId).toBe('trunk');
    expect(s.cards.ap1.branchId).toBe('a');
    expect(s.cards.tr1.branchId).toBe('a');
    expect(s.cards.f1.branchId).toBe('a');
    expect(inkInView(s, 'b').map((c) => c.id)).toEqual(['o1', 'pr']);
    expect(inkInView(s, 'a').map((c) => c.id)).toEqual(['o1', 'pr', 'ap1', 'tr1', 'f1']);
    expect(ownerOf(s, 'b', 2).id).toBe('trunk');
    expect(ownerOf(s, 'b', 5).id).toBe('b');
    expect(pathTo(s, 'a').map((b) => b.id)).toEqual(['trunk', 'a']);
  });
  it('new marks go to the owner for their stage', () => {
    const sim = forked();
    sim.write('ap2', 3, 'approach', 'Paper tokens on a hook');
    sim.write('o2', 1, 'observation', 'Shared by both lines');
    expect(sim.state.cards.ap2.branchId).toBe('b');
    expect(sim.state.cards.o2.branchId).toBe('trunk');
    expect(inkInView(sim.state, 'a').some((c) => c.id === 'o2')).toBe(true);
    expect(inkInView(sim.state, 'a').some((c) => c.id === 'ap2')).toBe(false);
  });
  it('forks a sibling when the owner already starts at that stage', () => {
    const sim = forked();
    sim.do({ type: 'branch.forked', leafId: 'b', atStage: 3, newBranchId: 'c', name: 'A booking bot', splitBranchId: 'unused', splitName: 'unused' });
    const s = sim.state;
    expect(s.branches.c).toMatchObject({ parentId: 'trunk', fromStage: 3 });
    expect(s.branches.unused).toBeUndefined();
    expect(s.tip).toBe('c');
    expect(childrenOf(s, 'trunk').map((b) => b.id)).toEqual(['a', 'b', 'c']);
    const fs = forks(s);
    expect(fs).toHaveLength(1);
    expect(fs[0]).toMatchObject({ parentId: 'trunk', atStage: 3 });
    expect(fs[0].alternatives.map((b) => b.id)).toEqual(['a', 'b', 'c']);
  });
  it('re-parents existing children when a branch is split lower down', () => {
    const sim = forked();
    // trunk owns stages 1–2 and has children a, b (at 3). Split the trunk at stage 2.
    sim.do({ type: 'branch.forked', leafId: 'b', atStage: 2, newBranchId: 'n', name: 'A different problem', splitBranchId: 'm', splitName: 'Bench problem' });
    const s = sim.state;
    expect(s.branches.m).toMatchObject({ parentId: 'trunk', fromStage: 2 });
    expect(s.branches.n).toMatchObject({ parentId: 'trunk', fromStage: 2 });
    expect(s.branches.a.parentId).toBe('m');
    expect(s.branches.b.parentId).toBe('m');
    expect(s.cards.pr.branchId).toBe('m');
    expect(s.cards.o1.branchId).toBe('trunk');
    expect(s.cards.ap1.branchId).toBe('a');
    expect(s.tip).toBe('n');
    expect(pathTo(s, 'a').map((b) => b.id)).toEqual(['trunk', 'm', 'a']);
    expect(leaves(s).map((b) => b.id)).toEqual(['a', 'b', 'n']);
    expect(isLeaf(s, 'm')).toBe(false);
    expect(leafUnder(s, 'm')).toBe('a');
    expect(forks(s).map((f) => [f.parentId, f.atStage])).toEqual([['trunk', 2], ['m', 3]]);
    expect(inkInView(s, 'n').map((c) => c.id)).toEqual(['o1']);
  });
  it('a first-stage fork makes a second seed branch', () => {
    const sim = planted();
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 1, newBranchId: 'seed2', name: 'Start over', splitBranchId: 'x', splitName: 'x' });
    expect(sim.state.branches.seed2).toMatchObject({ parentId: null, fromStage: 1 });
    expect(forks(sim.state)[0]).toMatchObject({ parentId: null, atStage: 1 });
  });
});

describe('prune and regraft', () => {
  function two(): Sim {
    const sim = planted();
    sim.write('ap1', 3, 'approach', 'A shared calendar');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b', name: 'Paper tokens', splitBranchId: 'a', splitName: 'Shared calendar' });
    return sim;
  }
  it('cutting the tip moves the tip to the first living leaf', () => {
    const sim = two();
    expect(sim.state.tip).toBe('b');
    sim.do({ type: 'branch.pruned', branchId: 'b', reason: 'Tokens get lost just like the sheet did' });
    const s = sim.state;
    expect(s.tip).toBe('a');
    expect(s.branches.b).toMatchObject({ status: 'pruned', pruneReason: 'Tokens get lost just like the sheet did', prunedSeq: s.seq });
    expect(s.branches.b.history).toHaveLength(1);
    expect(isCut(s, 'b')).toBe(true);
    expect(livingLeaves(s).map((b) => b.id)).toEqual(['a']);
  });
  it('will not cut the last living branch, and needs a reason', () => {
    const sim = two();
    expect(sim.why({ type: 'branch.pruned', branchId: 'b', reason: '   ' })).toBeTruthy();
    sim.do({ type: 'branch.pruned', branchId: 'b', reason: 'Too fiddly' });
    expect(sim.why({ type: 'branch.pruned', branchId: 'a', reason: 'This too' })).toBe("You can't cut your last living branch.");
    expect(sim.why({ type: 'branch.pruned', branchId: 'trunk', reason: 'Everything' })).toBe("You can't cut your last living branch.");
    expect(sim.why({ type: 'branch.pruned', branchId: 'b', reason: 'Again' })).toBeTruthy();
    expect(sim.why({ type: 'tip.moved', branchId: 'b' })).toBeTruthy();
    expect(sim.why({ type: 'tip.moved', branchId: 'trunk' })).toBeTruthy();
    expect(sim.why({ type: 'branch.forked', leafId: 'b', atStage: 4, newBranchId: 'z', name: 'Z', splitBranchId: 'y', splitName: 'Y' })).toBeTruthy();
  });
  it('regrafting brings a branch back and keeps both steps in its history', () => {
    const sim = two();
    sim.do({ type: 'branch.pruned', branchId: 'b', reason: 'Too fiddly' });
    expect(sim.why({ type: 'branch.regrafted', branchId: 'a', reason: 'It is fine' })).toBeTruthy();
    expect(sim.why({ type: 'branch.regrafted', branchId: 'b', reason: '' })).toBeTruthy();
    sim.do({ type: 'branch.regrafted', branchId: 'b', reason: 'The lab has no wifi, so paper it is' });
    const b = sim.state.branches.b;
    expect(b.status).toBe('living');
    expect(b.pruneReason).toBeUndefined();
    expect(b.history.map((h) => h.kind)).toEqual(['pruned', 'regrafted']);
    expect(sim.why({ type: 'tip.moved', branchId: 'b' })).toBeNull();
    expect(replay(sim.events)).toEqual(sim.state);
  });
});

describe('agent questions', () => {
  function asked(): Sim {
    const sim = planted();
    sim.write('d1', 6, 'data', 'Bookings: bench, person, start, end');
    sim.do({ type: 'handoff.opened', handoffId: 'h1', target: 'agent', agentName: 'Claude Code', specHash: 'abc' }, 'system');
    sim.do({ type: 'agent.asked', card: { id: 'q1', stage: 6, kind: 'question', text: 'Can two people share a bench?' }, handoffId: 'h1' }, 'agent');
    return sim;
  }
  it('land on the sheet already in ink, from the agent, with no tick', () => {
    const q = asked().state.cards.q1;
    expect(q).toMatchObject({
      kind: 'question', state: 'ink', origin: 'ai', aiRole: 'agent', qSource: 'agent', tick: false,
      handoffId: 'h1', agentName: 'Claude Code',
    });
  });
  it('the agent is put away: the AI may not draft the answer', () => {
    const sim = asked();
    const draft: GroveEventBody = { type: 'card.pencilled', card: { id: 'ans', stage: 6, kind: 'answer', text: 'Yes', parentId: 'q1' }, role: 'skeptic' };
    expect(sim.why(draft, 'ai')).toBe("The agent does not help with the coding agent's questions. They are yours to answer.");
    expect(sim.why(draft, 'system')).toBe("The agent does not help with the coding agent's questions. They are yours to answer.");
    expect(openQuestions(sim.state, sim.state.tip).map((c) => c.id)).toEqual(['q1']);
    sim.write('ans', 6, 'answer', 'No — one booking per bench at a time.', { parentId: 'q1' });
    expect(openQuestions(sim.state, sim.state.tip)).toEqual([]);
    expect(kids(sim.state, 'q1').map((c) => c.id)).toEqual(['ans']);
  });
  it('a skeptic question is pencil until inked, and its answer is the student\'s to write', () => {
    const sim = asked();
    sim.pencil('sq', 6, 'question', 'What if someone never shows up?', 'skeptic', { parentId: 'd1' });
    expect(sim.state.cards.sq).toMatchObject({ state: 'pencil', qSource: 'skeptic' });
    expect(openQuestions(sim.state, 'trunk').map((c) => c.id)).toEqual(['q1']);
    sim.do({ type: 'card.inked', cardId: 'sq' });
    expect(openQuestions(sim.state, 'trunk').map((c) => c.id)).toEqual(['q1', 'sq']);
    for (const role of ['skeptic', 'sketcher', 'starter', 'scribe'] as const) {
      expect(sim.why({ type: 'card.pencilled', card: { id: 'x', stage: 6, kind: 'answer', text: 'Release it', parentId: 'sq' }, role }, 'ai'), role).toBeTruthy();
    }
    expect(sim.why({ type: 'card.written', card: { id: 'x', stage: 6, kind: 'answer', text: 'Release it after ten minutes', parentId: 'sq', spoken: true } })).toBeNull();
    // erasing the mark a question is pinned to takes the question out of view
    sim.do({ type: 'card.erased', cardId: 'd1' });
    expect(cardsInView(sim.state, 'trunk').map((c) => c.id)).toEqual(['q1']);
  });
});

describe('validate', () => {
  it('needs a planted tree, planted once', () => {
    const sim = new Sim();
    expect(sim.why({ type: 'card.written', card: { id: 'o1', stage: 1, kind: 'observation', text: 'x' } })).toBeTruthy();
    sim.do({ type: 'tree.planted', title: 'T', trunkId: 'trunk' }, 'system');
    expect(sim.why({ type: 'tree.planted', title: 'T', trunkId: 'trunk2' }, 'system')).toBeTruthy();
  });
  it('checks who may do what', () => {
    const sim = planted();
    const pencilled: GroveEventBody = { type: 'card.pencilled', card: { id: 'p', stage: 1, kind: 'question', text: 'x' }, role: 'skeptic' };
    expect(sim.why(pencilled, 'student')).toBeTruthy();
    expect(sim.why(pencilled, 'agent')).toBeTruthy();
    expect(sim.why(pencilled, 'ai')).toBeNull();
    expect(sim.why({ type: 'ai.asked', requestId: 'r', role: 'skeptic', stage: 1, produced: 0 }, 'student')).toBeTruthy();
    const ask: GroveEventBody = { type: 'agent.asked', card: { id: 'q', stage: 6, kind: 'question', text: 'Why?' }, handoffId: 'h' };
    expect(sim.why(ask, 'student')).toBeTruthy();
    expect(sim.why(ask, 'ai')).toBeTruthy();
    expect(sim.why(ask, 'agent')).toBeNull();
    expect(sim.why({ type: 'card.written', card: { id: 'w', stage: 1, kind: 'observation', text: 'x' } }, 'ai')).toBeTruthy();
    expect(sim.why({ type: 'card.written', card: { id: 'w', stage: 1, kind: 'observation', text: 'x' } }, 'instructor')).toBeTruthy();
    expect(sim.why({ type: 'card.written', card: { id: 'w', stage: 6, kind: 'question', text: 'x', qSource: 'agent' } }, 'student')).toBeTruthy();
    expect(sim.why({ type: 'tree.reopened' }, 'student')).toBeTruthy();
  });
  it('checks marks', () => {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'Noticed');
    sim.write('f1', 4, 'feature', 'A feature');
    sim.write('q1', 4, 'question', 'A question');
    expect(sim.state.cards.q1.qSource).toBe('student');
    const w = (card: NewCard) => sim.why({ type: 'card.written', card });
    expect(w({ id: 'o1', stage: 1, kind: 'observation', text: 'again' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 1, kind: 'observation', text: '   ' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 5, kind: 'screen', text: '' })).toBe('Give the screen a name.');
    expect(w({ id: 'n1', stage: 7 as StageId, kind: 'observation', text: 'x' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 4, kind: 'done', text: 'x' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 4, kind: 'done', text: 'x', parentId: 'o1' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 4, kind: 'done', text: 'x', parentId: 'f1' })).toBeNull();
    expect(w({ id: 'n1', stage: 3, kind: 'tradeoff', text: 'x', parentId: 'f1' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 4, kind: 'answer', text: 'x', parentId: 'f1' })).toBeTruthy();
    expect(w({ id: 'n1', stage: 4, kind: 'answer', text: 'x', parentId: 'q1' })).toBeNull();
    expect(w({ id: 'n1', stage: 4, kind: 'question', text: 'x', parentId: 'nope' })).toBeTruthy();
    expect(sim.why({ type: 'card.inked', cardId: 'o1' })).toBeTruthy(); // already ink
    expect(sim.why({ type: 'card.inked', cardId: 'nope' })).toBeTruthy();
    expect(sim.why({ type: 'card.edited', cardId: 'o1', text: ' ' })).toBeTruthy();
    sim.do({ type: 'card.erased', cardId: 'o1' });
    expect(sim.why({ type: 'card.erased', cardId: 'o1' })).toBeTruthy();
    expect(sim.why({ type: 'card.edited', cardId: 'o1', text: 'back' })).toBeTruthy();
  });
  it('checks forks', () => {
    const sim = planted();
    const f = (p: Partial<Extract<GroveEventBody, { type: 'branch.forked' }>>) =>
      sim.why({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b', name: 'B', splitBranchId: 'a', splitName: 'A', ...p });
    expect(f({})).toBeNull();
    expect(f({ atStage: 0 as StageId })).toBeTruthy();
    expect(f({ leafId: 'nope' })).toBeTruthy();
    expect(f({ newBranchId: 'trunk' })).toBeTruthy();
    expect(f({ splitBranchId: 'trunk' })).toBeTruthy();
    expect(f({ splitBranchId: 'b' })).toBeTruthy();
    expect(f({ name: '  ' })).toBeTruthy();
  });
  it('a handed-in tree is read-only until reopened', () => {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'Noticed');
    const headBefore = sim.state.headHash;
    sim.do({ type: 'tree.submitted', note: 'done' });
    expect(sim.state.submitted).toMatchObject({ seq: sim.state.seq, headHash: headBefore, note: 'done' });
    expect(sim.why({ type: 'card.written', card: { id: 'o2', stage: 1, kind: 'observation', text: 'late' } })).toBe('This tree has been handed in.');
    expect(sim.why({ type: 'tree.submitted' })).toBe('This tree has been handed in.');
    sim.do({ type: 'tree.reopened', reason: 'one more pass' }, 'instructor');
    expect(sim.state.submitted).toBeNull();
    expect(sim.why({ type: 'card.written', card: { id: 'o2', stage: 1, kind: 'observation', text: 'late' } })).toBeNull();
  });
});

describe('checks', () => {
  const byId = (s: TreeState, leaf = s.tip) => Object.fromEntries(runChecks(s, leaf).map((c) => [c.id, c]));

  it('has 17 checks worth 100 points, and settings that allow everything', () => {
    expect(CHECKS).toHaveLength(17);
    expect(CHECKS.reduce((a, c) => a + c.defaultPoints, 0)).toBe(100);
    const d = defaultSettings();
    expect(d.ai.enabled).toBe(true);
    expect(d.ai.stages[5]).toEqual({ skeptic: true, sketcher: true, starter: true });
    expect(d.points['s4.done-when']).toBe(10);
    expect(d.thinReasonWords).toBe(4);
    expect(d.requireReasonWords).toBe(1);
  });

  it('an empty sheet passes almost nothing, and says why', () => {
    const s = planted().state;
    const c = byId(s);
    expect(c['s1.three-noticed']).toMatchObject({ pass: false, detail: 'Nothing noticed yet', points: 5 });
    expect(c['s3.costs'].pass).toBe(false);
    expect(c['s4.done-when'].pass).toBe(false);
    expect(c['s5.every-feature-shown'].pass).toBe(false);
    expect(c['s5.screens-real'].pass).toBe(false);
    expect(c['s6.agent-read'].pass).toBe(false);
    expect(runChecks(s, s.tip).every((r) => r.detail.length > 0)).toBe(true);
  });

  it('walks a whole tree to all 17', () => {
    const sim = planted();
    sim.write('o1', 1, 'observation', 'People double-book the bench');
    sim.write('o2', 1, 'observation', 'The sheet goes missing');
    expect(byId(sim.state)['s1.three-noticed']).toMatchObject({ pass: false, detail: '2 of 3 noticed so far' });
    sim.write('o3', 1, 'observation', 'Nobody knows who has it now', { spoken: true });   // said, not typed: it counts the same
    expect(byId(sim.state)['s1.three-noticed'].pass).toBe(true);
    sim.write('pe', 1, 'person', 'Second-year lab students');

    sim.write('pr', 2, 'problem', 'Nobody can trust the bench sheet');
    sim.write('pr2', 2, 'problem', 'Also the lab is cold');
    expect(byId(sim.state)['s2.problem']).toMatchObject({ pass: false, cardIds: ['pr', 'pr2'] });
    sim.do({ type: 'card.erased', cardId: 'pr2' });
    expect(byId(sim.state)['s2.problem'].pass).toBe(true);
    sim.write('td', 2, 'today', 'They message the group chat');
    sim.write('sg', 2, 'signal', 'No double bookings for a month');

    sim.write('ap1', 3, 'approach', 'A shared calendar');
    expect(byId(sim.state)['s3.two-approaches'].pass).toBe(false);
    expect(byId(sim.state)['s3.costs']).toMatchObject({ pass: false, cardIds: ['ap1'] });
    sim.write('tr1', 3, 'tradeoff', 'Everyone needs an account', { parentId: 'ap1' });
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b', name: 'Paper tokens', splitBranchId: 'a', splitName: 'Shared calendar' });
    expect(byId(sim.state)['s3.two-approaches'].pass).toBe(false); // the new branch holds no approach yet
    sim.write('ap2', 3, 'approach', 'Tokens on a hook by the door');
    expect(byId(sim.state)['s3.two-approaches'].pass).toBe(true);
    expect(byId(sim.state)['s3.costs']).toMatchObject({ pass: false, detail: '1 of 2 approaches has a cost named', cardIds: ['ap2'] });
    sim.write('tr2', 3, 'tradeoff', 'Tokens get lost', { parentId: 'ap2' });
    expect(byId(sim.state)['s3.costs'].pass).toBe(true);
    expect(byId(sim.state)['s3.one-standing'].pass).toBe(false);
    sim.do({ type: 'branch.pruned', branchId: 'b', reason: 'Tokens get lost just like the sheet' });
    expect(sim.state.tip).toBe('a');
    let c = byId(sim.state);
    expect(c['s3.one-standing'].pass).toBe(true);
    expect(c['s3.two-approaches'].pass).toBe(true); // a cut alternative still counts
    expect(c['s3.costs'].pass).toBe(true);

    sim.write('f1', 4, 'feature', 'See which benches are free');
    sim.write('f2', 4, 'feature', 'Book a bench for a slot');
    sim.write('f3', 4, 'feature', 'Cancel a booking');
    sim.write('dn1', 4, 'done', 'It is done when free benches show for today', { parentId: 'f1' });
    sim.write('dn2', 4, 'done', 'It is done when a slot cannot be booked twice', { parentId: 'f2' });
    c = byId(sim.state);
    expect(c['s4.features'].pass).toBe(true);
    expect(c['s4.done-when']).toMatchObject({ pass: false, detail: '2 of 3 features have one', cardIds: ['f3'] });
    sim.write('dn3', 4, 'done', 'It is done when the slot shows free again', { parentId: 'f3' });
    sim.write('ct', 4, 'cut', 'We are not doing payments');
    c = byId(sim.state);
    expect(c['s4.done-when'].pass).toBe(true);
    expect(c['s4.left-out'].pass).toBe(true);

    sim.write('sc1', 5, 'screen', 'Today', { wire: wire3, shows: ['f1', 'f2'], isStart: true });
    sim.write('sc2', 5, 'screen', 'My bookings', { wire: { device: 'phone', els: wire3.els.slice(0, 2) }, shows: [] });
    c = byId(sim.state);
    expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, cardIds: ['f3'] });
    expect(c['s5.start'].pass).toBe(true);
    expect(c['s5.screens-real']).toMatchObject({ pass: false, cardIds: ['sc2'] });
    sim.do({ type: 'card.edited', cardId: 'sc2', wire: wire3, shows: ['f3'] });
    c = byId(sim.state);
    expect(c['s5.every-feature-shown'].pass).toBe(true);
    expect(c['s5.screens-real'].pass).toBe(true);

    sim.write('da', 6, 'data', 'Bookings: bench, person, start, end');
    c = byId(sim.state);
    expect(c['s6.data'].pass).toBe(true);
    expect(c['s6.agent-read']).toMatchObject({ pass: false, detail: 'No coding agent has read the spec yet' });
    expect(c['s6.no-open-questions'].pass).toBe(true);
    sim.do({ type: 'handoff.opened', handoffId: 'h1', target: 'dryrun', specHash: 'abc' }, 'system');
    expect(byId(sim.state)['s6.agent-read'].pass).toBe(true);
    sim.do({ type: 'agent.asked', card: { id: 'aq', stage: 6, kind: 'question', text: 'How long is a slot?' }, handoffId: 'h1' }, 'agent');
    c = byId(sim.state);
    expect(c['s6.agent-read'].pass).toBe(false);
    expect(c['s6.no-open-questions']).toMatchObject({ pass: false, detail: '1 question still open', cardIds: ['aq'] });
    sim.write('an', 6, 'answer', 'One hour, on the hour.', { parentId: 'aq' });
    const all = runChecks(sim.state, sim.state.tip);
    expect(all.filter((r) => !r.pass).map((r) => r.id)).toEqual([]);
    expect(all.reduce((a, r) => a + r.points, 0)).toBe(100);
    expect(stageReached(sim.state, sim.state.tip)).toBe(6);
    // the cut line is still readable, and graded on its own page
    expect(stageReached(sim.state, 'b')).toBe(3);
    expect(replay(sim.events)).toEqual(sim.state);
    // custom points come from settings
    const custom = defaultSettings();
    custom.points['s1.someone'] = 9;
    expect(runChecks(sim.state, sim.state.tip, custom).find((r) => r.id === 's1.someone')?.points).toBe(9);
  });
});
