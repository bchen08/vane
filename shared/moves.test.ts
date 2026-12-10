/**
 * Grove — what the agent did, the ladder of help and the defence, as the ledger and the exports show
 * them (CLAUDE.md §4.3, §4.4, §4.7, §4.8), pinned as black-box properties.
 * Every state here is grown from real events through validate() + apply(); the one exception is a mark
 * written before the agent's roles were narrowed, which is forced in the way an old record would hold it.
 * Nothing in this file is an AI judgement: every function under test is a pure function of the record.
 */
import { describe, expect, it } from 'vitest';
import type {
  Actor, AiRole, AssignmentSettings, CardKind, DefenceMark, DefenceOutcome, ExportTarget, GroveEvent, GroveEventBody,
  HelpRung, NewCard, StageId, Summary, TreeState,
} from './types';
import { SAY_IT_ON_THE_LINE, apply, emptyTree, validate } from './reducer';
import { hasOwn, helpAsked } from './view';
import { defaultSettings } from './checks';
import {
  callOrder, decisions, defenceMarks, defencePlan, defencePrompts, defenceSuggested, flagsFor, moveLabel, moveOf,
  sessionsOf, sumHelp, summarize, whoseOf,
} from './ledger';
import { compileSpec, specMarkdown } from './spec';
import { exportFiles } from './exporters/index';

// ───────────────────────── a scripted history ─────────────────────────

/** Envelopes with fake hashes (hash = 'h' + seq), one second apart, as in the other black-box suites. */
class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('m1');
  private n = 0;

  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${actor} ${body.type}: ${why}`);
    return this.force(body, actor);
  }
  /** Apply without validating — only for what an old record can hold and a new request cannot. */
  force(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 'm1', seq, at: new Date(Date.UTC(2026, 11, 1, 9, 0, 0) + seq * 60_000).toISOString(), actor, body,
      prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
    };
    this.events.push(e);
    this.state = apply(this.state, e);
    return e;
  }
  why(body: GroveEventBody, actor: Actor = 'student'): string | null {
    return validate(this.state, body, actor);
  }

  write(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    this.do({ type: 'card.written', card: { id, stage, kind, text, ...extra } });
  }
  pencil(id: string, stage: StageId, kind: CardKind, text: string, role: Exclude<AiRole, 'scribe'>, extra: Partial<NewCard> = {}): void {
    this.do({ type: 'ai.asked', requestId: `r${++this.n}`, role, stage, produced: 1 }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role }, 'ai');
  }
  /** Said aloud on the line: the mic is a second keyboard, so this is the student writing (CLAUDE.md §3.2). */
  say(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    this.write(id, stage, kind, text, { ...extra, spoken: true });
  }
  /**
   * What a record made before speaking was writing can hold, and no new request can: the retired scribe
   * pencilling the student's talk. Forced in, because validate() now refuses it.
   */
  dictated(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    const talkId = `k${++this.n}`;
    this.force({ type: 'talk.said', talkId, text, stage }, 'ai');
    this.force({ type: 'ai.asked', requestId: `r${++this.n}`, role: 'scribe', stage, produced: 1 }, 'ai');
    const body: GroveEventBody = { type: 'card.pencilled', card: { id, stage, kind, text, fromTalkId: talkId, ...extra }, role: 'scribe' };
    expect(this.why(body, 'ai')).toBe(SAY_IT_ON_THE_LINE);
    this.force(body, 'ai');
  }
  ink(cardId: string, reason?: string): void {
    this.do(reason === undefined ? { type: 'card.inked', cardId, holdMs: 700 } : { type: 'card.inked', cardId, holdMs: 700, reason });
  }
  /** One ask on the ladder. `hadOwn` is what the page shows, as the server would record it. */
  ask(stage: StageId, kind: CardKind, rung: HelpRung): void {
    const hadOwn = hasOwn(this.state, this.state.tip, stage, kind);
    this.do({ type: 'help.asked', stage, kind, rung, hadOwn }, rung === 3 ? 'ai' : 'student');
  }
  /** The third rung as the server writes it: the ask, then one pencilled idea (these histories also ask rung 1 first; nothing requires it). */
  start(id: string, stage: StageId, kind: CardKind, text: string, fromId?: string): void {
    if (helpAsked(this.state, stage, kind, 1) < 1) this.ask(stage, kind, 1);
    const hadOwn = hasOwn(this.state, this.state.tip, stage, kind);
    this.ask(stage, kind, 3);
    this.do({ type: 'ai.asked', requestId: `r${++this.n}`, role: 'starter', stage, produced: 1 }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, hadOwn, ...(fromId ? { fromId } : {}) }, role: 'starter' }, 'ai');
  }
  defend(prompt: string, outcome: DefenceOutcome, note?: string): void {
    this.do(note === undefined ? { type: 'defence.recorded', prompt, outcome } : { type: 'defence.recorded', prompt, outcome, note }, 'instructor');
  }
}

const WIRE = {
  device: 'phone' as const,
  els: [{ id: 'e1', type: 'heading' as const, label: 'Tonight' }, { id: 'e2', type: 'list' as const, label: 'Turns' }, { id: 'e3', type: 'button' as const, label: 'Swap' }],
};

/** Stages 1 and 2 in the student's own hand: nothing taken, nothing asked. */
function planted(): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
  sim.write('o1', 1, 'observation', 'Two people turn up to lock the shed');
  sim.write('pe', 1, 'person', 'Six housemates sharing one bike shed');
  sim.write('pr', 2, 'problem', 'Nobody knows whose turn it is to lock the shed.');
  return sim;
}

const TAKEN_ZERO: Summary['taken'] = { sketched: 0, started: 0, other: 0 };
const takenTotal = (t: Summary['taken']) => t.sketched + t.started + t.other;
/** How a sheet came by its decisions: taken from the agent, by move — or the student's own, said aloud (`said`), or dictated on an old record (`dictated`). */
type Taking = Partial<Summary['taken']> & { said?: number; dictated?: number };
const ownExtra = (n: Taking) => (n.said ?? 0) + (n.dictated ?? 0);

/**
 * A sheet with exactly this many decisions taken from the agent as written, by what the agent did — and this
 * many more of the student's own that were spoken. `other` is a decision pencilled by a move that may no
 * longer write one (an old record): forced in. So is `dictated`.
 */
function sheetTaking(n: Taking): Sim {
  const sim = planted();
  sim.write('ap', 3, 'approach', 'One shared rota page');
  sim.write('f0', 4, 'feature', 'See whose turn it is tonight');
  for (let i = 0; i < (n.said ?? 0); i++) sim.say(`said${i}`, 6, 'rule', `Rule ${i}, as I said it`);
  for (let i = 0; i < (n.dictated ?? 0); i++) {
    sim.dictated(`dict${i}`, 6, 'rule', `Old rule ${i}, as I said it`);
    sim.ink(`dict${i}`);
  }
  for (let i = 0; i < (n.sketched ?? 0); i++) {
    sim.pencil(`sk${i}`, 5, 'screen', `Screen ${i}`, 'sketcher', { wire: WIRE, shows: ['f0'] });
    sim.ink(`sk${i}`);
  }
  for (let i = 0; i < (n.started ?? 0); i++) {
    sim.start(`st${i}`, 4, 'cut', `Leave out reminder number ${i}`);
    sim.ink(`st${i}`, 'It keeps the first version small enough to finish');
  }
  for (let i = 0; i < (n.other ?? 0); i++) {
    const body: GroveEventBody = { type: 'card.pencilled', card: { id: `old${i}`, stage: 6, kind: 'data', text: `Old pencil mark ${i}` }, role: 'skeptic' };
    expect(sim.why(body, 'ai')).toBe('The skeptic only asks questions.'); // a new request cannot write this
    sim.force(body, 'ai');
    sim.ink(`old${i}`);
  }
  return sim;
}

// ───────────────────────── moveOf / moveLabel ─────────────────────────
describe('what the agent did — moveOf and moveLabel (§4.3)', () => {
  const sim = planted();
  sim.do({ type: 'card.given', card: { id: 'gv', stage: 6, kind: 'rule', text: 'Only housemates can change the rota' } }, 'instructor');
  sim.say('sai', 2, 'signal', 'The shed is locked every night for a month');   // said aloud
  sim.dictated('scr', 2, 'today', 'They ask in the group chat');                  // an old record: the scribe wrote it down
  sim.ink('scr');
  sim.pencil('ske', 2, 'question', 'Who checks that the shed was locked?', 'skeptic', { parentId: 'pr' });
  sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
  sim.pencil('skt', 5, 'screen', 'Tonight', 'sketcher', { wire: WIRE, shows: ['f1'] });
  sim.start('stb', 3, 'approach', 'One page everyone opens, with tonight’s name at the top', 'pr'); // before any approach of their own
  sim.start('sta', 4, 'feature', 'Swap a turn with someone', 'f1');                                   // after a feature of their own
  sim.do({ type: 'handoff.opened', handoffId: 'h1', target: 'agent', agentName: 'Claude Code', specHash: 'x' });
  sim.do({ type: 'agent.asked', card: { id: 'agq', stage: 6, kind: 'question', text: 'What happens when someone is away?' }, handoffId: 'h1' }, 'agent');
  const c = sim.state.cards;

  it('uses exactly the sentences in the spec', () => {
    expect(moveLabel(c.skt)).toBe('Sketched from your features');
    expect(moveLabel(c.stb)).toBe('A starting idea, asked for before you wrote your own');
    expect(moveLabel(c.sta)).toBe('A starting idea, asked for after you wrote your own');
    expect(moveLabel(c.ske)).toBe('A question from the skeptic');
    expect(moveLabel(c.agq)).toBe('A question from the coding agent');
  });

  it('says nothing for a student\'s own mark or a given mark', () => {
    for (const id of ['o1', 'pe', 'pr', 'f1', 'gv']) {
      expect(moveLabel(c[id]), id).toBe('');
      expect(moveOf(c[id]), id).toBeUndefined();
    }
  });

  it('says nothing for what the student said, either: speaking is writing, and no move of the agent\'s is behind it', () => {
    expect(c.sai).toMatchObject({ origin: 'student', state: 'ink', tick: false, spoken: true });
    expect(c.scr).toMatchObject({ origin: 'ai', aiRole: 'scribe', state: 'ink', tick: false });   // as the old record has it — and no tick
    for (const id of ['sai', 'scr']) {
      expect(moveOf(c[id]), id).toBeUndefined();
      for (const v of ['you', 'student', 'author'] as const) expect(moveLabel(c[id], v), `${id} ${v}`).toBe('');
      expect(whoseOf(c[id]), id).toBe('student');
    }
  });

  it('moveOf is the role that first wrote the mark, and inking or rewording never changes it', () => {
    expect([c.ske, c.skt, c.stb, c.sta, c.agq].map(moveOf)).toEqual(['skeptic', 'sketcher', 'starter', 'starter', 'agent']);
    const after = planted();
    after.start('s', 3, 'approach', 'A single shared page');
    after.do({ type: 'card.edited', cardId: 's', text: 'A single shared page, on the shed door too' });
    after.ink('s', 'It is the only one every housemate would open');
    expect(after.state.cards.s).toMatchObject({ reworded: true, tick: true, aiRole: 'starter' });
    expect(moveOf(after.state.cards.s)).toBe('starter');
    expect(moveLabel(after.state.cards.s)).toBe('A starting idea, asked for before you wrote your own');
  });
});

// ───────────────────────── decisions ─────────────────────────
describe('decisions() carries the move, and for a start whether they had their own and why they took it', () => {
  const sim = planted();
  sim.write('fo', 4, 'feature', 'See whose turn it is tonight');
  sim.say('fv', 4, 'feature', 'Swap a turn with someone');
  sim.dictated('fd', 4, 'feature', 'Add a housemate');
  sim.ink('fd');
  sim.start('ap', 3, 'approach', 'One shared rota page');
  sim.ink('ap', 'Everyone already opens the house page every day');
  sim.start('fs', 4, 'feature', 'Remind whoever is on tonight');
  sim.do({ type: 'card.edited', cardId: 'fs', text: 'Remind whoever is on tonight, at six' });
  sim.ink('fs', 'A reminder is the part people asked me for');
  sim.start('np', 4, 'cut', 'PENCIL_ONLY a start that was never inked');
  const by = Object.fromEntries(decisions(sim.state).map((d) => [d.id, d]));

  it('a start taken as written', () => {
    expect(by.ap).toMatchObject({ whose: 'ai', move: 'starter', hadOwn: false, inkReason: 'Everyone already opens the house page every day' });
  });
  it('a start reworded is still a start, with its reason', () => {
    expect(by.fs).toMatchObject({ whose: 'reworded', move: 'starter', hadOwn: true, inkReason: 'A reminder is the part people asked me for' });
  });
  it('a mark said aloud is the student\'s decision like a typed one — and so is one an old record shows was dictated', () => {
    for (const id of ['fv', 'fd']) {
      expect(by[id], id).toMatchObject({ whose: 'student' });
      for (const key of ['move', 'hadOwn', 'inkReason']) expect(key in by[id], `${id}.${key}`).toBe(false);
    }
    expect(Object.keys(by.fv).sort()).toEqual(Object.keys(by.fo).sort());   // nothing on the decision tells voice from keyboard
  });
  it('a student\'s own decision has none of the three, and a pencilled start is no decision', () => {
    for (const key of ['move', 'hadOwn', 'inkReason']) expect(key in by.fo, key).toBe(false);
    expect(by.np).toBeUndefined();
  });
});

// ───────────────────────── the summary sentence ─────────────────────────
describe('the summary sentence (§4.3)', () => {
  const tail = ' No approach was dropped.';

  it('nothing taken: the second sentence is left out', () => {
    const sim = sheetTaking({});
    const sum = summarize(sim.state, sim.events);
    expect(sum).toMatchObject({ total: 3, made: 3, takenFromAi: 0 });
    expect(sum.taken).toEqual(TAKEN_ZERO);
    expect(sum.sentence).toBe('Made 3 of 3 decisions.' + tail);
    expect(sum.sentence).not.toMatch(/pencil|AI/);
  });

  it('nothing on the page yet', () => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Empty', trunkId: 'trunk' }, 'system');
    expect(summarize(sim.state, sim.events).sentence).toBe('No decisions on the page yet.');
  });

  it('said aloud — one, then two: made, not taken, and the sentence has nothing to add', () => {
    const one = sheetTaking({ said: 1 });
    expect(summarize(one.state, one.events).sentence).toBe('Made 4 of 4 decisions.' + tail);
    const two = sheetTaking({ said: 2 });
    const sum = summarize(two.state, two.events);
    expect(sum.sentence).toBe('Made 5 of 5 decisions.' + tail);
    expect(sum).toMatchObject({ total: 5, own: 5, made: 5, takenFromAi: 0, spoken: 2, pencilOffered: 0, pencilInked: 0 });
    expect(sum.taken).toEqual(TAKEN_ZERO);
    // exactly the sheet a student who typed those two rules would have
    const typed = sheetTaking({});
    typed.write('said0', 6, 'rule', 'Rule 0, as I said it');
    typed.write('said1', 6, 'rule', 'Rule 1, as I said it');
    expect({ ...sum, spoken: 0 }).toEqual(summarize(typed.state, typed.events));
  });

  it('dictated on an old record: counted now as what it always was — the student\'s own words', () => {
    const old = sheetTaking({ dictated: 2 });
    const sum = summarize(old.state, old.events);
    expect(sum.sentence).toBe('Made 5 of 5 decisions.' + tail);
    expect(sum).toMatchObject({ total: 5, own: 5, made: 5, takenFromAi: 0, pencilOffered: 0, pencilInked: 0, aiRequests: 0 });
    expect(sum.taken).toEqual(TAKEN_ZERO);
    expect(sum.talks).toBe(2);   // the talk is still on the record
    for (const v of ['you', 'student', 'author'] as const) {
      expect(summarize(old.state, old.events, { voice: v }).sentence, v).not.toMatch(/written down|from the agent/);
    }
  });

  it('each part alone, singular and plural', () => {
    const cases: [Partial<Summary['taken']>, string][] = [
      [{ sketched: 1 }, 'Took 1 from the agent as written: 1 was sketched from your features.'],
      [{ sketched: 2 }, 'Took 2 from the agent as written: 2 were sketched from your features.'],
      [{ started: 1 }, 'Took 1 from the agent as written: 1 was a starting idea.'],
      [{ started: 2 }, 'Took 2 from the agent as written: 2 were starting ideas.'],
      [{ other: 1 }, 'Took 1 from the agent as written: 1 was another pencil mark.'],
      [{ other: 2 }, 'Took 2 from the agent as written: 2 were other pencil marks.'],
    ];
    for (const [n, second] of cases) {
      const sim = sheetTaking(n);
      const sum = summarize(sim.state, sim.events);
      expect(sum.taken, JSON.stringify(n)).toEqual({ ...TAKEN_ZERO, ...n });
      expect(sum.spoken, JSON.stringify(n)).toBe(0);
      expect(sum.sentence, JSON.stringify(n)).toBe(`Made 3 of ${3 + takenTotal(sum.taken)} decisions. ${second}${tail}`);
    }
  });

  it('a mix: the non-zero parts in the order sketched, started, other — what was said is among the made', () => {
    const sim = sheetTaking({ said: 2, sketched: 1, started: 1, other: 1 });
    const sum = summarize(sim.state, sim.events);
    expect(sum.sentence).toBe(
      'Made 5 of 8 decisions. Took 3 from the agent as written: 1 was sketched from your features, 1 was a starting idea, 1 was another pencil mark.' + tail,
    );
    const some = sheetTaking({ dictated: 2, started: 1 });
    expect(summarize(some.state, some.events).sentence)
      .toBe('Made 5 of 6 decisions. Took 1 from the agent as written: 1 was a starting idea.' + tail);
  });

  it('the dropped approaches and the given marks follow, as they always did', () => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
    sim.do({ type: 'card.given', card: { id: 'g1', stage: 2, kind: 'problem', text: 'Nobody knows whose turn it is.' } }, 'instructor');
    sim.write('a1', 3, 'approach', 'A paper rota on the door');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b2', name: 'Shared page', splitBranchId: 'b1', splitName: 'Paper rota' });
    sim.start('a2', 3, 'approach', 'One shared rota page');
    sim.ink('a2', 'Paper fell off the door twice already');
    sim.do({ type: 'branch.pruned', branchId: 'b1', reason: 'Paper falls off the door and nobody rewrites it' });
    const sum = summarize(sim.state, sim.events);
    expect(sum.sentence).toBe('Made 1 of 2 decisions. Took 1 from the agent as written: 1 was a starting idea. Dropped one approach, with a reason. One mark came with the assignment.');
  });

  it('the breakdown adds up to takenFromAi, and made and took are what they always were', () => {
    for (const n of [{}, { said: 3 }, { dictated: 3 }, { sketched: 1, other: 2 }, { said: 2, dictated: 1, sketched: 2, started: 2, other: 1 }] as Taking[]) {
      const sim = sheetTaking(n);
      const sum = summarize(sim.state, sim.events);
      const ds = decisions(sim.state);
      expect(takenTotal(sum.taken)).toBe(sum.takenFromAi);
      expect(sum.takenFromAi).toBe((n.sketched ?? 0) + (n.started ?? 0) + (n.other ?? 0));
      expect(sum.own).toBe(3 + ownExtra(n));
      expect(sum.spoken).toBe(n.said ?? 0);
      expect(sum.takenFromAi).toBe(ds.filter((d) => d.whose === 'ai').length);
      expect(sum.made).toBe(ds.filter((d) => d.whose === 'student' || d.whose === 'reworded').length);
      expect(sum.made + sum.takenFromAi).toBe(sum.total);
    }
  });

  it('a reworded start is made, not taken: it is in no part of the breakdown', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'One shared rota page');
    sim.do({ type: 'card.edited', cardId: 'ap', text: 'One shared rota page, pinned in the group chat' });
    sim.ink('ap', 'The chat is where everyone already looks');
    const sum = summarize(sim.state, sim.events);
    expect(sum).toMatchObject({ total: 2, made: 2, reworded: 1, takenFromAi: 0 });
    expect(sum.taken).toEqual(TAKEN_ZERO);
    expect(sum.sentence).toBe('Made 2 of 2 decisions. No approach was dropped.');
    expect(sum.help.startsInked).toBe(1);
  });
});

// ───────────────────────── the skeptic, the ladder, the defence in the summary ─────────────────────────
describe('summarize() tallies the skeptic, the ladder of help and the defence', () => {
  it('the skeptic: asked, pencilled, inked, answered — and none of it is a decision', () => {
    const sim = planted();
    const before = summarize(sim.state, sim.events).total;
    sim.do({ type: 'ai.asked', requestId: 'q-a', role: 'skeptic', stage: 2, produced: 2 }, 'ai');
    sim.do({ type: 'card.pencilled', card: { id: 'k1', stage: 2, kind: 'question', text: 'Who checks the shed was locked?', parentId: 'pr' }, role: 'skeptic', requestId: 'q-a' }, 'ai');
    sim.do({ type: 'card.pencilled', card: { id: 'k2', stage: 2, kind: 'question', text: 'What if two people both think it is their turn?', parentId: 'pr' }, role: 'skeptic', requestId: 'q-a' }, 'ai');
    sim.do({ type: 'ai.asked', requestId: 'q-b', role: 'skeptic', stage: 2, produced: 1 }, 'ai');
    sim.do({ type: 'card.pencilled', card: { id: 'k3', stage: 2, kind: 'question', text: 'Does anyone lock it without being asked?', parentId: 'pr' }, role: 'skeptic', requestId: 'q-b' }, 'ai');
    expect(summarize(sim.state, sim.events).skeptic).toEqual({ asked: 2, pencilled: 3, inked: 0, answered: 0 });
    sim.ink('k1');
    sim.ink('k2');
    sim.do({ type: 'card.erased', cardId: 'k3' });
    expect(summarize(sim.state, sim.events).skeptic).toEqual({ asked: 2, pencilled: 3, inked: 2, answered: 0 });
    sim.write('k1a', 2, 'answer', 'Whoever is on the rota the next night checks in the morning', { parentId: 'k1' });
    const sum = summarize(sim.state, sim.events);
    expect(sum.skeptic).toEqual({ asked: 2, pencilled: 3, inked: 2, answered: 1 });
    expect(sum.total).toBe(before + 1); // the answer is a decision; the questions are not
    expect(sum.taken).toEqual(TAKEN_ZERO);
  });

  it('the ladder: how often each rung was asked, and what became of the starts', () => {
    const sim = planted();
    const help = () => summarize(sim.state, sim.events).help;
    expect(help()).toEqual({ questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 });

    sim.ask(2, 'today', 1);
    sim.ask(2, 'today', 2);
    sim.ask(2, 'today', 2);
    expect(help()).toEqual({ questions: 1, examples: 2, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 });

    // a start on the approach, before the student had one of their own; pencil is not ink
    sim.start('ap', 3, 'approach', 'One shared rota page');
    expect(help()).toEqual({ questions: 2, examples: 2, starts: 1, startsInked: 0, startsBeforeOwn: 1, startsFollowed: 0 });
    sim.ink('ap', 'It is the only thing all six of us would open');
    expect(help()).toMatchObject({ starts: 1, startsInked: 1, startsBeforeOwn: 1, startsFollowed: 0 });
    // …then built on in their own hand: a cost written under it
    sim.write('tr', 3, 'tradeoff', 'Someone has to keep the page up to date', { parentId: 'ap' });
    expect(help()).toMatchObject({ startsInked: 1, startsFollowed: 1 });

    // a start on a line where they already had their own: not "before own"; what they wrote earlier is not following
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    sim.start('fs', 4, 'feature', 'Swap a turn with someone');
    sim.ink('fs', 'Swapping is what the group chat is used for now');
    expect(help()).toEqual({ questions: 3, examples: 2, starts: 2, startsInked: 2, startsBeforeOwn: 1, startsFollowed: 1 });
    // the agent sketching from it is not the student following it
    sim.pencil('sk', 5, 'screen', 'Tonight', 'sketcher', { wire: WIRE, shows: ['f1', 'fs'] });
    sim.ink('sk');
    expect(help().startsFollowed).toBe(1);
    // another feature of their own, after the start: followed — said aloud, which is their own hand like any other
    sim.say('f3', 4, 'feature', 'Skip a night when the shed is empty');
    expect(help()).toEqual({ questions: 3, examples: 2, starts: 2, startsInked: 2, startsBeforeOwn: 1, startsFollowed: 2 });

    // a second start on the same line needs only another rung-3 ask; left in pencil, it is asked for but not inked
    sim.start('fp', 4, 'feature', 'Show last month’s rota');
    expect(help()).toEqual({ questions: 3, examples: 2, starts: 3, startsInked: 2, startsBeforeOwn: 1, startsFollowed: 2 });
  });

  it('sumHelp adds sheets up, field by field', () => {
    const a = sheetTaking({ started: 2 });
    const b = planted();
    b.ask(2, 'signal', 1);
    b.ask(2, 'signal', 2);
    const ha = summarize(a.state, a.events).help;
    const hb = summarize(b.state, b.events).help;
    expect(ha).toEqual({ questions: 1, examples: 0, starts: 2, startsInked: 2, startsBeforeOwn: 2, startsFollowed: 0 });
    expect(sumHelp([ha, hb])).toEqual({ questions: 2, examples: 1, starts: 2, startsInked: 2, startsBeforeOwn: 2, startsFollowed: 0 });
    expect(sumHelp([ha, hb])).toEqual(sumHelp([hb, ha]));
    expect(sumHelp([])).toEqual({ questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 });
    expect(ha).toEqual(summarize(a.state, a.events).help); // not mutated
  });

  it('the defence: the latest mark per prompt, by outcome', () => {
    const sim = planted();
    expect(summarize(sim.state, sim.events).defence).toEqual({ asked: 0, explained: 0, withHelp: 0, couldNot: 0 });
    sim.defend('Q one', 'could-not');
    sim.defend('Q two', 'with-help');
    sim.defend('Q three', 'explained');
    sim.defend('Q one', 'explained');
    expect(summarize(sim.state, sim.events).defence).toEqual({ asked: 3, explained: 2, withHelp: 1, couldNot: 0 });
  });
});

// ───────────────────────── flags ─────────────────────────
describe('flags — thin-take and started-direction (§4.4)', () => {
  const kinds = (sim: Sim, settings?: AssignmentSettings) => flagsFor(sim.state, sim.events, settings).map((f) => f.kind);

  it('thin-take: a start inked with a reason under the threshold is worth a look', () => {
    const sim = planted();
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    sim.start('fs', 4, 'feature', 'Swap a turn with someone');
    expect(kinds(sim)).not.toContain('thin-take'); // still pencil: nothing was taken
    sim.ink('fs', 'looks fine');
    const flag = flagsFor(sim.state, sim.events).find((f) => f.kind === 'thin-take');
    expect(flag).toMatchObject({ severity: 'look', cardIds: ['fs'], seq: sim.state.cards.fs.inkedSeq });
    expect(flag?.detail).toContain('“Swap a turn with someone”');
    expect(flag?.detail).toContain('“looks fine”');
    expect(flag?.detail).toContain('2 words');
    // a feature start is no direction
    expect(kinds(sim)).not.toContain('started-direction');
  });

  it('thin-take follows settings.thinReasonWords (default 4)', () => {
    const sim = planted();
    sim.start('cu', 4, 'cut', 'Leave out text-message reminders');
    sim.ink('cu', 'too much work');
    expect(kinds(sim)).toContain('thin-take');
    expect(kinds(sim, defaultSettings())).toContain('thin-take');
    expect(kinds(sim, { ...defaultSettings(), thinReasonWords: 3 })).not.toContain('thin-take');
    const full = planted();
    full.start('cu', 4, 'cut', 'Leave out text-message reminders');
    full.ink('cu', 'Nobody in the house reads texts');
    expect(kinds(full)).not.toContain('thin-take');
    expect(kinds(full, { ...defaultSettings(), thinReasonWords: 9 })).toContain('thin-take');
  });

  it('a start cannot be inked with no reason at all, so the flag always has one to quote', () => {
    const sim = planted();
    sim.start('cu', 4, 'cut', 'Leave out text-message reminders');
    expect(sim.why({ type: 'card.inked', cardId: 'cu' })).toBe('Say why you are taking this.');
    expect(sim.why({ type: 'card.inked', cardId: 'cu', reason: '   ' })).toBe('Say why you are taking this.');
  });

  it('started-direction: the approach on the living line began as a starting idea — a note, not a verdict', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'One shared rota page');
    expect(kinds(sim)).not.toContain('started-direction'); // pencil is not a direction
    sim.ink('ap', 'Everyone already opens the house page every day');
    const flag = flagsFor(sim.state, sim.events).find((f) => f.kind === 'started-direction');
    expect(flag).toMatchObject({ severity: 'note', cardIds: ['ap'] });
    expect(flag?.detail).toContain('“One shared rota page”');
    expect(flag?.detail).toContain('before the student had written an approach of their own');
    expect(kinds(sim)).not.toContain('thin-take'); // the reason was a real one
    // rewording it does not change where it began
    sim.do({ type: 'card.edited', cardId: 'ap', text: 'One shared rota page, on the shed door too' });
    expect(kinds(sim)).toContain('started-direction');
  });

  it('started-direction is about the living line: on another branch, with an approach of their own, it is gone', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'One shared rota page');
    sim.ink('ap', 'ok');
    expect(kinds(sim)).toEqual(expect.arrayContaining(['started-direction', 'thin-take']));
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b2', name: 'Paper rota', splitBranchId: 'b1', splitName: 'Shared page' });
    sim.write('a2', 3, 'approach', 'A laminated rota on the shed door');
    expect(kinds(sim)).not.toContain('started-direction');
    // the thin reason is still on the record, wherever it was given
    expect(kinds(sim)).toContain('thin-take');
    sim.do({ type: 'tip.moved', branchId: 'b1' });
    expect(kinds(sim)).toContain('started-direction');
  });

  it('an approach of the student\'s own — typed, said, or dictated on an old record — raises neither flag', () => {
    const typed = planted();
    typed.write('a1', 3, 'approach', 'One shared rota page');
    const said = planted();
    said.say('a1', 3, 'approach', 'One shared rota page');
    said.say('f1', 4, 'feature', 'See whose turn it is tonight');
    const old = planted();
    old.dictated('a1', 3, 'approach', 'One shared rota page');
    old.ink('a1');
    for (const sim of [typed, said, old]) expect(kinds(sim)).toEqual([]);
  });
});

// ───────────────────────── defence prompts and the plan ─────────────────────────
describe('defence prompts — starting ideas first (§4.8)', () => {
  const START = (page: string, text: string) => `You asked for a starting idea on the ${page} page and inked it: “${text}”. What would you have tried otherwise?`;

  it('one inked start: its prompt is first, in exactly these words, and there are still three to five', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'One shared rota page');
    sim.ink('ap', 'Everyone already opens the house page every day');
    sim.say('f1', 4, 'feature', 'See whose turn it is tonight');
    sim.pencil('sk', 5, 'screen', 'Tonight', 'sketcher', { wire: WIRE, shows: ['f1'] });
    sim.ink('sk');
    const ps = defencePrompts(sim.state, sim.events);
    expect(ps[0]).toBe(START('Approaches', 'One shared rota page'));
    expect(ps.length).toBeGreaterThanOrEqual(3);
    expect(ps.length).toBeLessThanOrEqual(5);
    expect(ps.filter((p) => p.includes('starting idea'))).toHaveLength(1);
    // the start is asked about once: not again as "the AI's wording", not again as "your approach is"
    expect(ps.filter((p) => p.includes('One shared rota page'))).toHaveLength(1);
    expect(ps).toContain('You kept the AI\'s wording for “Tonight”. Why is that right for your users?');
    // what the student said is never put to them as the AI's wording
    expect(ps.filter((p) => p.includes('See whose turn it is tonight') && p.includes('AI'))).toEqual([]);
    expect(ps).toEqual(defencePrompts(sim.state, sim.events));
    expect(new Set(ps).size).toBe(ps.length);
  });

  it('at most two starts lead, in page order; a third is asked about as something taken as written', () => {
    const sim = planted();
    sim.start('cu', 4, 'cut', 'Leave out text-message reminders');
    sim.ink('cu', 'Nobody in the house reads texts');
    sim.start('da', 6, 'data', 'The rota: one name per night');
    sim.ink('da', 'It is the least the page needs to show a turn');
    sim.start('ap', 3, 'approach', 'One shared rota page');
    sim.ink('ap', 'Everyone already opens the house page every day');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b2', name: 'Paper rota', splitBranchId: 'b1', splitName: 'Shared page' });
    sim.write('a2', 3, 'approach', 'A laminated rota on the shed door');
    sim.do({ type: 'branch.pruned', branchId: 'b2', reason: 'nope' });
    const ps = defencePrompts(sim.state, sim.events);
    // the first start still leads; then what a flag raises (the thin cut); then the second start
    expect(ps[0]).toBe(START('Approaches', 'One shared rota page'));
    expect(ps[1]).toContain('You cut “Paper rota” with “nope”');
    expect(ps[2]).toBe(START('Shape', 'Leave out text-message reminders'));
    expect(ps.filter((p) => p.includes('starting idea'))).toHaveLength(2);
    // then what was taken as written
    expect(ps[3]).toBe('You kept the AI\'s wording for “The rota: one name per night”. Why is that right for your users?');
    expect(ps.length).toBeLessThanOrEqual(5);
  });

  it('a reworded start is quoted as it stands now; a pencilled or rubbed-out one is not asked about', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'ORIGINAL_START one shared page');
    sim.do({ type: 'card.edited', cardId: 'ap', text: 'One shared rota page, pinned in the group chat' });
    sim.ink('ap', 'The chat is where everyone already looks');
    sim.start('cu', 4, 'cut', 'PENCIL_START never inked');
    sim.start('ru', 6, 'rule', 'ERASED_START rubbed out');
    sim.do({ type: 'card.erased', cardId: 'ru' });
    const ps = defencePrompts(sim.state, sim.events);
    expect(ps[0]).toBe(START('Approaches', 'One shared rota page, pinned in the group chat'));
    const all = ps.join('\n');
    for (const bad of ['ORIGINAL_START', 'PENCIL_START', 'ERASED_START']) expect(all).not.toContain(bad);
    expect(ps.filter((p) => p.includes('starting idea'))).toHaveLength(1);
  });

  it('a start is only ever asked about on the living line', () => {
    const sim = planted();
    sim.start('ap', 3, 'approach', 'CUT_START one shared page');
    sim.ink('ap', 'Everyone already opens the house page every day');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b2', name: 'Paper rota', splitBranchId: 'b1', splitName: 'Shared page' });
    sim.write('a2', 3, 'approach', 'A laminated rota on the shed door');
    sim.do({ type: 'branch.pruned', branchId: 'b1', reason: 'Nobody would keep a page up to date' });
    const ps = defencePrompts(sim.state, sim.events);
    expect(ps.some((p) => p.includes('starting idea'))).toBe(false);
    expect(ps.join('\n')).not.toContain('CUT_START');
  });

  it('a start is never put to the student as something they wrote', () => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
    sim.write('o1', 1, 'observation', 'Two people turn up to lock the shed');
    sim.start('pr', 2, 'problem', 'Nobody knows whose turn it is to lock the shed.');
    sim.ink('pr', 'That is what the arguments are about');
    const ps = defencePrompts(sim.state, sim.events);
    expect(ps[0]).toBe(START('Frame', 'Nobody knows whose turn it is to lock the shed.'));
    expect(ps.length).toBeGreaterThanOrEqual(3);
    for (const p of ps) expect(p).not.toMatch(/You wrote[^?]*Nobody knows whose turn/);
  });
});

describe('defencePlan — who is asked what (§4.8)', () => {
  it('a sheet with no look flag and no inked start: one prompt to ask, the rest in reserve', () => {
    const sim = sheetTaking({ said: 1, dictated: 1 });
    const ps = defencePrompts(sim.state, sim.events);
    expect(ps.filter((p) => /AI's wording|starting idea/.test(p))).toEqual([]);
    expect(flagsFor(sim.state, sim.events).filter((f) => f.severity === 'look')).toEqual([]);
    expect(ps.length).toBeGreaterThanOrEqual(3);
    expect(defencePlan(sim.state, sim.events)).toEqual({ ask: [ps[0]], more: ps.slice(1) });
  });

  it('an inked start with a good reason: still one to ask — the start decides which one, not how many', () => {
    const sim = sheetTaking({ started: 1 });
    expect(flagsFor(sim.state, sim.events).filter((f) => f.severity === 'look')).toEqual([]);
    const ps = defencePrompts(sim.state, sim.events);
    const plan = defencePlan(sim.state, sim.events, defaultSettings());
    // asking for a start is not a reason to be asked more (§4.10): the record already holds it, with its reason
    expect(plan.ask).toEqual([ps[0]]);
    expect(plan.ask[0]).toContain('You asked for a starting idea on the Shape page');
    expect([...plan.ask, ...plan.more]).toEqual(ps);
  });

  it('a sheet the draw picked: three to ask, the same three it would have been asked first', () => {
    for (const sim of [sheetTaking({}), sheetTaking({ started: 1 })]) {
      const ps = defencePrompts(sim.state, sim.events);
      expect(defencePlan(sim.state, sim.events, defaultSettings(), { drawn: true })).toEqual({ ask: ps.slice(0, 3), more: ps.slice(3) });
      expect(defencePlan(sim.state, sim.events, defaultSettings(), { drawn: false }).ask).toEqual([ps[0]]);
    }
  });

  it('a start still in pencil changes nothing', () => {
    const sim = sheetTaking({});
    sim.start('cu', 4, 'cut', 'Leave out text-message reminders');
    expect(defencePlan(sim.state, sim.events).ask).toHaveLength(1);
  });

  it('a look flag and no start: three to ask; the threshold is the assignment\'s', () => {
    const sim = sheetTaking({});
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'b2', name: 'Paper rota', splitBranchId: 'b1', splitName: 'Shared page' });
    sim.write('a2', 3, 'approach', 'A laminated rota on the shed door');
    sim.do({ type: 'branch.pruned', branchId: 'b2', reason: 'too fiddly' });
    expect(flagsFor(sim.state, sim.events).some((f) => f.kind === 'thin-prune' && f.severity === 'look')).toBe(true);
    const ps = defencePrompts(sim.state, sim.events);
    // the flag's own question is the first one asked
    expect(ps[0]).toBe(flagsFor(sim.state, sim.events).find((f) => f.kind === 'thin-prune')?.ask);
    expect(ps[0]).toContain('You cut “Paper rota” with “too fiddly”');
    expect(defencePlan(sim.state, sim.events)).toEqual({ ask: ps.slice(0, 3), more: ps.slice(3) });
    // being drawn as well changes nothing: a sheet is read closely once
    expect(defencePlan(sim.state, sim.events, defaultSettings(), { drawn: true })).toEqual({ ask: ps.slice(0, 3), more: ps.slice(3) });
    // with a threshold of two words, "too fiddly" is no longer thin: no flag, no question of its own, back to one
    const loose = { ...defaultSettings(), thinReasonWords: 2 };
    expect(flagsFor(sim.state, sim.events, loose).filter((f) => f.severity === 'look')).toEqual([]);
    expect(defencePlan(sim.state, sim.events, loose).ask).toEqual([defencePrompts(sim.state, sim.events, loose)[0]]);
  });

  it('nothing in ink: nothing to ask', () => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Empty', trunkId: 'trunk' }, 'system');
    expect(defencePlan(sim.state, sim.events)).toEqual({ ask: [], more: [] });
  });
});

// ───────────────────────── the defence, recorded ─────────────────────────
describe('defenceMarks — the latest mark per prompt, in the order first asked', () => {
  it('a later mark for the same prompt replaces the earlier one in the view; the log keeps both', () => {
    const sim = planted();
    sim.defend('Why this approach?', 'could-not', 'Went quiet');
    sim.defend('How would you test it?', 'with-help');
    sim.defend('Why this approach?', 'explained', 'Came back to it and was clear');
    sim.defend('Who is it for?', 'explained');
    sim.defend('How would you test it?', 'could-not');
    const marks = defenceMarks(sim.state);
    expect(marks.map((m) => [m.prompt, m.outcome])).toEqual([
      ['Why this approach?', 'explained'], ['How would you test it?', 'could-not'], ['Who is it for?', 'explained'],
    ]);
    expect(marks[0].note).toBe('Came back to it and was clear');
    expect('note' in marks[1]).toBe(false);
    expect(marks[1].seq).toBeGreaterThan(marks[2].seq); // order is by first asked, not by latest mark
    expect(sim.state.defence).toHaveLength(5);
    expect(sim.events.filter((e) => e.body.type === 'defence.recorded')).toHaveLength(5);
  });

  it('is empty before anything is recorded, and the defence can be recorded on a handed-in sheet by the instructor alone', () => {
    const sim = planted();
    expect(defenceMarks(sim.state)).toEqual([]);
    sim.do({ type: 'tree.submitted' }, 'system');
    const body: GroveEventBody = { type: 'defence.recorded', prompt: 'Why this approach?', outcome: 'explained' };
    for (const actor of ['student', 'ai', 'agent'] as Actor[]) expect(sim.why(body, actor), actor).not.toBeNull();
    sim.do(body, 'instructor');
    expect(defenceMarks(sim.state).map((m) => m.outcome)).toEqual(['explained']);
  });
});

describe('defenceSuggested — explained = all, with help = half, could not = none', () => {
  const marks = (...outcomes: DefenceOutcome[]): DefenceMark[] =>
    outcomes.map((outcome, i) => ({ seq: i + 1, at: '2026-12-01T09:00:00.000Z', prompt: `P${i}`, outcome }));

  it('averages over the prompts marked and rounds to a whole point', () => {
    expect(defenceSuggested(marks('explained'), 5)).toBe(5);
    expect(defenceSuggested(marks('could-not'), 5)).toBe(0);
    expect(defenceSuggested(marks('with-help'), 10)).toBe(5);
    expect(defenceSuggested(marks('with-help'), 5)).toBe(3);                               // 2.5 → 3
    expect(defenceSuggested(marks('explained', 'with-help', 'could-not'), 10)).toBe(5);
    expect(defenceSuggested(marks('explained', 'explained', 'with-help'), 10)).toBe(8);    // 8.33 → 8
    expect(defenceSuggested(marks('explained', 'with-help', 'with-help'), 10)).toBe(7);    // 6.67 → 7
    expect(defenceSuggested(marks('explained', 'could-not', 'could-not'), 5)).toBe(2);     // 1.67 → 2
    expect(defenceSuggested(marks('with-help', 'could-not', 'could-not'), 5)).toBe(1);     // 0.83 → 1
  });

  it('is always a whole number from 0 to max', () => {
    const all: DefenceOutcome[] = ['explained', 'with-help', 'could-not'];
    for (const a of all) for (const b of all) for (const c of all) {
      for (const max of [1, 3, 5, 7, 10]) {
        const n = defenceSuggested(marks(a, b, c), max);
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(max);
      }
    }
  });

  it('is 0 when nothing was marked, or the assignment has no such line', () => {
    expect(defenceSuggested([], 10)).toBe(0);
    expect(defenceSuggested(marks('explained'), 0)).toBe(0);
  });

  it('reads the latest mark per prompt when given defenceMarks()', () => {
    const sim = planted();
    sim.defend('Q one', 'could-not');
    sim.defend('Q two', 'with-help');
    sim.defend('Q one', 'explained');
    expect(defenceSuggested(defenceMarks(sim.state), 10)).toBe(8); // (1 + 0.5) / 2 × 10 = 7.5 → 8
    expect(defenceSuggested(sim.state.defence, 10)).toBe(5);       // every mark ever: (0 + 0.5 + 1) / 3 × 10
  });
});

describe('callOrder — a fixed-seed shuffle, so being called first means nothing', () => {
  const ids = ['tree-ada', 'tree-ben', 'tree-chidi', 'tree-dana', 'tree-eli', 'tree-farah', 'tree-gus', 'tree-hana'];

  it('is a permutation of the trees, the same every time', () => {
    const order = callOrder('a1', ids);
    expect([...order].sort()).toEqual([...ids].sort());
    expect(callOrder('a1', ids)).toEqual(order);
  });

  it('does not depend on the order the ids arrive in', () => {
    const order = callOrder('a1', ids);
    expect(callOrder('a1', [...ids].reverse())).toEqual(order);
    expect(callOrder('a1', [ids[3], ids[0], ids[7], ids[5], ids[1], ids[6], ids[2], ids[4]])).toEqual(order);
  });

  it('is not alphabetical, forwards or backwards — for names or for numbered ids', () => {
    const order = callOrder('a1', ids);
    expect(order).not.toEqual([...ids].sort());
    expect(order).not.toEqual([...ids].sort().reverse());
    const numbered = Array.from({ length: 12 }, (_, i) => `t${String(i + 1).padStart(2, '0')}`);
    const shuffled = callOrder('a1', numbered);
    expect(shuffled).not.toEqual(numbered);
    expect(shuffled).not.toEqual([...numbered].reverse());
  });

  it('is a different order for a different assignment, and does not touch its input', () => {
    const input = [...ids];
    expect(callOrder('a2', input)).not.toEqual(callOrder('a1', input));
    expect(input).toEqual(ids);
  });

  it('adding a tree does not reshuffle the others, and a repeated id is called once', () => {
    const order = callOrder('a1', ids);
    const more = callOrder('a1', [...ids, 'tree-late']);
    expect(more.filter((id) => id !== 'tree-late')).toEqual(order);
    expect(callOrder('a1', [...ids, ids[0]])).toEqual(order);
    expect(callOrder('a1', [])).toEqual([]);
  });
});

// ───────────────────────── exports ─────────────────────────
describe('exports — what the agent did travels; the ladder and the defence do not reach a coding agent', () => {
  const AGENT_FACING: ExportTarget[] = ['speckit', 'kiro', 'figma', 'markdown'];
  const REASON = 'TAKE_REASON everyone already opens the house page';
  const NOTE = 'DEFENCE_NOTE could not say what else they considered';

  const sim = planted();
  sim.write('td', 2, 'today', 'They ask in the group chat');
  sim.write('sg', 2, 'signal', 'The shed is locked every night for a month');
  sim.ask(3, 'approach', 2);
  sim.start('ap', 3, 'approach', 'One shared rota page', 'pr');
  sim.ink('ap', REASON);
  sim.write('tr', 3, 'tradeoff', 'Someone has to keep the page up to date', { parentId: 'ap' });
  sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
  sim.write('d1', 4, 'done', 'Tonight’s name is at the top of the page', { parentId: 'f1' });
  sim.say('f2', 4, 'feature', 'Swap a turn with someone');   // said aloud on the line
  sim.say('d2', 4, 'done', 'Both people see the swap', { parentId: 'f2' });
  sim.start('fs', 4, 'feature', 'Remind whoever is on tonight'); // after features of their own
  sim.do({ type: 'card.edited', cardId: 'fs', text: 'Remind whoever is on tonight, at six' });
  sim.ink('fs', 'A reminder is what people asked me for');
  sim.write('d3', 4, 'done', 'A message arrives at six', { parentId: 'fs' });
  sim.start('cu', 4, 'cut', 'PENCIL_START leave out a calendar view'); // asked for, never inked
  sim.write('c1', 4, 'cut', 'Text-message reminders');
  sim.pencil('sc', 5, 'screen', 'Tonight', 'sketcher', { wire: WIRE, shows: ['f1', 'f2'], isStart: true });
  sim.ink('sc');
  sim.pencil('kq', 4, 'question', 'What if someone is away on their night?', 'skeptic', { parentId: 'f1' });
  sim.ink('kq');
  sim.write('ka', 4, 'answer', 'They swap before they go, or the next person covers', { parentId: 'kq' });
  sim.write('da', 6, 'data', 'The rota: one name per night');
  sim.do({ type: 'tree.submitted' }, 'system');
  const prompts = defencePrompts(sim.state, sim.events);
  sim.defend(prompts[0], 'could-not', NOTE);
  sim.defend(prompts[1], 'with-help');
  sim.defend(prompts[0], 'with-help', NOTE);
  const { state, events } = sim;

  /** The block of DECISIONS.md under the decision whose heading is `text` (with or without what it hangs under). */
  const block = (md: string, text: string): string => {
    const lines = md.split('\n');
    const heading = (l: string) => l.replace(/^### D-\d+: /, '');
    const at = lines.findIndex((l) => l.startsWith('### D-') && (heading(l) === text || heading(l).startsWith(`${text} (`)));
    expect(at, text).toBeGreaterThan(-1);
    const end = lines.findIndex((l, i) => i > at && (l.startsWith('### ') || l.startsWith('## ')));
    return lines.slice(at, end === -1 ? undefined : end).join('\n');
  };

  it('the sheet is what the tests below think it is', () => {
    const sum = summarize(state, events);
    expect(sum.taken).toEqual({ sketched: 1, started: 1, other: 0 });
    expect(sum.spoken).toBe(2);
    expect(sum.help).toEqual({ questions: 3, examples: 1, starts: 3, startsInked: 2, startsBeforeOwn: 2, startsFollowed: 2 });
    expect(sum.skeptic).toEqual({ asked: 1, pencilled: 1, inked: 1, answered: 1 });
    expect(sum.defence).toEqual({ asked: 2, explained: 0, withHelp: 2, couldNot: 0 });
    expect(prompts[0]).toContain('You asked for a starting idea on the Approaches page');
  });

  for (const target of [...AGENT_FACING, 'record'] as ExportTarget[]) {
    it(`${target}: DECISIONS.md says what the agent did, and a start carries the student's reason`, () => {
      const md = exportFiles(target, state, events)['DECISIONS.md'];
      // the files that travel with the spec name the student as the author — never "you"
      expect(md).toContain(summarize(state, events, { voice: 'author' }).sentence);
      expect(md).toContain("Took 2 from the agent as written: 1 was sketched from the author's features, 1 was a starting idea.");
      expect(md).not.toMatch(/\byour? (own|wrote|words|features)\b/i);

      const start = block(md, 'One shared rota page');
      expect(start).toContain('- Whose: taken from the AI');
      expect(start).toContain('- What the agent did: A starting idea, asked for before the author wrote their own');
      expect(start).toContain(`- Why it was taken, in the author's words: ${REASON}`);

      const reworded = block(md, 'Remind whoever is on tonight, at six');
      expect(reworded).toContain('- Whose: AI proposed, I rewrote');
      expect(reworded).toContain('- What the agent did: A starting idea, asked for after the author wrote their own');
      expect(reworded).toContain('- Why it was taken, in the author\'s words: A reminder is what people asked me for');

      expect(block(md, 'Tonight')).toContain("- What the agent did: Sketched from the author's features");

      // what the author said aloud reads exactly as what they typed: theirs, with nothing more to say about it
      expect(md).not.toMatch(/written down by|said aloud|spoken|dictat/i);
      for (const own of ['See whose turn it is tonight', 'Swap a turn with someone', 'Both people see the swap', 'Someone has to keep the page up to date', 'Text-message reminders']) {
        const b = block(md, own);
        expect(b, own).toContain('- Whose: mine');
        expect(b, own).not.toContain('What the agent did');
        expect(b, own).not.toContain('Why it was taken');
      }
    });

    it(`${target}: grove-provenance.json carries the move, and for a start hadOwn and inkReason`, () => {
      const prov = JSON.parse(exportFiles(target, state, events)['grove-provenance.json']) as {
        summary: Record<string, unknown>; lines: Record<string, unknown>[];
      };
      const line = (id: string) => prov.lines.find((l) => l.cardId === id);
      expect(line('ap')).toMatchObject({
        whose: 'ai', move: 'starter', moveLabel: 'A starting idea, asked for before the author wrote their own', hadOwn: false, inkReason: REASON,
      });
      expect(line('fs')).toMatchObject({
        whose: 'reworded', move: 'starter', moveLabel: 'A starting idea, asked for after the author wrote their own', hadOwn: true,
        inkReason: 'A reminder is what people asked me for',
      });
      expect(line('sc')).toMatchObject({ whose: 'ai', move: 'sketcher', moveLabel: "Sketched from the author's features" });
      expect(line('kq')).toMatchObject({ move: 'skeptic', moveLabel: 'A question from the skeptic' });
      for (const id of ['sc', 'kq']) for (const key of ['hadOwn', 'inkReason']) expect(key in line(id)!, `${id}.${key}`).toBe(false);
      for (const id of ['pr', 'f1', 'f2', 'd2', 'tr', 'ka', 'da']) {   // f2 and d2 were said aloud: a line like any other
        expect(line(id), id).toMatchObject({ whose: 'student' });
        for (const key of ['move', 'moveLabel', 'hadOwn', 'inkReason', 'spoken']) expect(key in line(id)!, `${id}.${key}`).toBe(false);
      }
      // the breakdown of what was taken is about decisions and ships; the ladder and the defence do not
      expect(prov.summary.taken).toEqual({ sketched: 1, started: 1, other: 0 });
      expect(prov.summary.sentence).toBe(summarize(state, events, { voice: 'author' }).sentence);
      expect('spoken' in prov.summary).toBe(false);   // how a line was written is for people (RECORD.md), not for whoever reads the spec
      expect('help' in prov.summary).toBe(false);
      expect('defence' in prov.summary).toBe(false);
    });
  }

  for (const target of AGENT_FACING) {
    it(`${target}: no defence mark, no help count and no pencilled start is in anything an agent can read`, () => {
      const files = exportFiles(target, state, events);
      for (const [name, body] of Object.entries(files)) {
        const where = `${target}:${name}`;
        // the defence: the instructor's note, the outcomes, the prompts themselves
        expect(body, where).not.toContain('DEFENCE_NOTE');
        expect(body, where).not.toMatch(/could-not|with-help|Could not explain|Explained it/);
        expect(body, where).not.toContain('What would you have tried otherwise?');
        expect(body, where).not.toMatch(/defence/i);
        // the ladder of help: no rung, no count of asks
        expect(body, where).not.toMatch(/"help"|helpAsks|startsBeforeOwn|startsInked|startsFollowed|ladder of help|Rung \d/i);
        expect(body, where).not.toMatch(/worked example/i);
        // invariant 3: a start still in pencil reaches nothing
        expect(body, where).not.toContain('PENCIL_START');
        // the reason for taking a start is in the decision record only — never in the spec text
        if (name !== 'DECISIONS.md' && name !== 'grove-provenance.json') expect(body, where).not.toContain('TAKE_REASON');
      }
    });
  }

  it('the spec text itself is unchanged by any of it: no reason, no label, no defence', () => {
    for (const ticks of [false, true]) {
      const md = specMarkdown(compileSpec(state), { ticks });
      expect(md).toContain('One shared rota page');
      for (const bad of ['TAKE_REASON', 'starting idea', 'DEFENCE_NOTE', 'PENCIL_START', 'written down by the agent']) expect(md, bad).not.toContain(bad);
    }
  });

  it('the record export, which is for people, says how often each rung was asked and lists the defence marks', () => {
    const rec = exportFiles('record', state, events);
    const md = rec['record/RECORD.md'];
    expect(md).toContain('- Said aloud rather than typed: 2 marks on the living line (the student\'s own words; they count exactly as typed ones do)');
    expect(md).toContain('## The ladder of help');
    expect(md).toContain('- Rung 1 · openers were shown: 3 times');
    expect(md).toContain('- Rung 2 · a worked example was shown: 1 time');
    expect(md).toContain('- Rung 3 · a starting idea was asked for: 3 times (2 before the student had a mark of that kind of their own; 2 in ink on the living line; 2 then built on in the student\'s own hand)');
    // every ask, with the line it was on
    const ladder = md.slice(md.indexOf('## The ladder of help'), md.indexOf('## Defence prompts'));
    expect(ladder.split('\n').filter((l) => /^\| \d+ \|/.test(l))).toHaveLength(state.help.length);
    expect(state.help).toHaveLength(7);

    // the defence: prompt, outcome, note — the latest mark per prompt
    const defence = md.slice(md.indexOf('## The defence'), md.indexOf('## Sessions'));
    expect(defence).toContain(`1. ${prompts[0]}`);
    expect(defence).toContain(`2. ${prompts[1]}`);
    expect(defence.split('- Outcome: Explained it with help')).toHaveLength(3);
    expect(defence).not.toContain('Could not explain it');
    expect(defence).toContain(`- Note: ${NOTE}`);
    expect(defence).toContain('marked 1 time before, and this is the latest');

    // the ledger says what the agent did, and why a start was taken
    const ledger = md.slice(md.indexOf('## Ledger'), md.indexOf('## The ladder of help'));
    const row = ledger.split('\n').find((l) => l.includes('One shared rota page'));
    expect(row).toContain('A starting idea, asked for before the student wrote their own');
    expect(row).toContain(REASON);

    const json = JSON.parse(rec['record/summary.json']);
    expect(json.summary.help).toEqual(summarize(state, events).help);
    expect(json.summary.defence).toEqual({ asked: 2, explained: 0, withHelp: 2, couldNot: 0 });
    expect(json.helpAsks).toHaveLength(7);
    expect(json.defenceMarks.map((m: DefenceMark) => m.outcome)).toEqual(['with-help', 'with-help']);
    expect([...json.defencePlan.ask, ...json.defencePlan.more]).toEqual(prompts);
    // good reasons for both starts and nothing flagged: one to ask — and three once the draw picks the sheet
    expect(json.defencePlan.ask).toHaveLength(1);
    expect(json.read).toBeNull();
    expect(md).not.toContain('To be read closely');
    const drawn = exportFiles('record', state, events, undefined, { read: 'draw' });
    expect(JSON.parse(drawn['record/summary.json'])).toMatchObject({ read: 'draw' });
    expect(JSON.parse(drawn['record/summary.json']).defencePlan.ask).toHaveLength(3);
    expect(drawn['record/RECORD.md']).toContain('To be read closely: yes');
    // the reading's second row travels with the record: the student's own sentences, as written
    expect(md).toContain('## In the student\'s words');
    expect(md).toContain(REASON);
    // and the whole log is there, every ask and every mark
    const log = rec['record/events.jsonl'].trim().split('\n').map((l) => JSON.parse(l) as GroveEvent);
    expect(log.filter((e) => e.body.type === 'help.asked')).toHaveLength(7);
    expect(log.filter((e) => e.body.type === 'defence.recorded')).toHaveLength(3);
  });

  it('a sheet where nothing was asked and nothing recorded says so plainly', () => {
    const plain = sheetTaking({});
    const md = exportFiles('record', plain.state, plain.events)['record/RECORD.md'];
    expect(md).toContain('- Rung 3 · a starting idea was asked for: 0 times');
    expect(md).toContain('Nothing has been recorded.');
    const decisionsMd = exportFiles('markdown', plain.state, plain.events)['DECISIONS.md'];
    expect(decisionsMd).not.toContain('What the agent did');
  });
});

describe('who is reading — the same facts, the student named for the reader', () => {
  const scribe = { origin: 'ai' as const, aiRole: 'scribe' as const };   // only an old record holds one
  const sketcher = { origin: 'ai' as const, aiRole: 'sketcher' as const };
  const starter = { origin: 'ai' as const, aiRole: 'starter' as const };

  it('the student reads "your"; the instructor reads "the student\'s"; the files with the spec say "the author\'s"', () => {
    expect(moveLabel(sketcher)).toBe('Sketched from your features');
    expect(moveLabel(sketcher, 'you')).toBe(moveLabel(sketcher));
    expect(moveLabel(sketcher, 'student')).toBe("Sketched from the student's features");
    expect(moveLabel(sketcher, 'author')).toBe("Sketched from the author's features");
    expect(moveLabel(starter, 'student')).toBe('A starting idea, asked for before the student wrote their own');
    expect(moveLabel({ ...starter, hadOwn: true }, 'student')).toBe('A starting idea, asked for after the student wrote their own');
    expect(moveLabel({ ...starter, hadOwn: true }, 'author')).toBe('A starting idea, asked for after the author wrote their own');
  });

  it('a question is named the same whoever reads, and a student\'s own mark has no move in any voice', () => {
    for (const v of ['you', 'student', 'author'] as const) {
      expect(moveLabel({ origin: 'ai', aiRole: 'skeptic' }, v)).toBe('A question from the skeptic');
      expect(moveLabel({ origin: 'ai', aiRole: 'agent' }, v)).toBe('A question from the coding agent');
      expect(moveLabel({ origin: 'student' }, v)).toBe('');
      expect(moveLabel({ origin: 'student', spoken: true } as Parameters<typeof moveLabel>[0], v)).toBe('');
      expect(moveLabel(scribe, v)).toBe('');   // dictated on an old record: the student's own words, so nothing to say
      expect(moveLabel({ origin: 'instructor' }, v)).toBe('');
    }
  });

  it('an unknown voice falls back to the student\'s own', () => {
    expect(moveLabel(sketcher, 'nobody' as never)).toBe(moveLabel(sketcher, 'you'));
  });
});

describe('sittings — the student’s, not the instructor’s', () => {
  const ev = (seq: number, at: string, body: GroveEvent['body'], actor: GroveEvent['actor'] = 'student'): GroveEvent =>
    ({ treeId: 't', seq, at, actor, body, prev: '', hash: `h${seq}` });

  it('marking the defence a day later, or reopening the sheet, is not another sitting', () => {
    const work: GroveEvent[] = [
      ev(1, '2026-12-01T09:00:00.000Z', { type: 'stage.entered', stage: 1 }),
      ev(2, '2026-12-01T09:10:00.000Z', { type: 'stage.entered', stage: 2 }),
      ev(3, '2026-12-01T11:00:00.000Z', { type: 'stage.entered', stage: 3 }),
    ];
    const after: GroveEvent[] = [
      ev(4, '2026-12-02T15:00:00.000Z', { type: 'defence.recorded', prompt: 'Why this one?', outcome: 'explained' }, 'instructor'),
      ev(5, '2026-12-03T08:00:00.000Z', { type: 'tree.reopened' } as GroveEvent['body'], 'instructor'),
    ];
    expect(sessionsOf(work)).toHaveLength(2);
    expect(sessionsOf([...work, ...after])).toEqual(sessionsOf(work));
  });
});


describe('a coding problem — the ledger speaks of steps and cases (CLAUDE.md §4.6)', () => {
  /** A small sheet on a coding problem: two steps, one case of the student's own, one case sketched and inked. */
  const sheet = (): Sim => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Pairs', trunkId: 'trunk', project: 'problem' }, 'system');
    sim.write('hand', 2, 'today', 'For [3, 2, 4] and 6 I took 2, needed 4 and found it at position 2.');
    sim.write('way', 3, 'approach', 'Remember each number seen, with its position.');
    sim.write('s1', 4, 'feature', 'Look up target minus the number before storing it.');
    sim.write('s2', 4, 'feature', 'Store the number with its position.');
    sim.write('mine', 5, 'use', 'nums = [3, 3], target = 6', { shows: ['s1'] });
    sim.pencil('drawn', 5, 'use', 'An input that makes “Store the number with its position” matter', 'sketcher', { shows: ['s2'] });
    sim.ink('drawn');
    return sim;
  };

  it('a sketched case is “sketched from your steps”, in every voice — and still “features” on any other project', () => {
    const { state } = sheet();
    const drawn = state.cards.drawn;
    expect(moveLabel(drawn, 'you', 'problem')).toBe('Sketched from your steps');
    expect(moveLabel(drawn, 'student', 'problem')).toBe("Sketched from the student's steps");
    expect(moveLabel(drawn, 'author', 'problem')).toBe("Sketched from the author's steps");
    expect(moveLabel(drawn)).toBe('Sketched from your features');
    expect(moveLabel(drawn, 'you', 'cli')).toBe('Sketched from your features');
  });

  it('the summary sentence says steps too, and counts exactly what it would on any project', () => {
    const { state, events } = sheet();
    const mine = summarize(state, events);
    expect(mine.sentence).toContain('1 was sketched from your steps');
    expect(mine.sentence).not.toContain('features');
    expect(summarize(state, events, { voice: 'student' }).sentence).toContain("1 was sketched from the student's steps");
    expect(mine.taken.sketched).toBe(1);
    expect(mine.takenFromAi).toBe(1);
  });

  it('the defence asks for one of the student’s own cases to be walked through the steps', () => {
    const { state, events } = sheet();
    const prompts = defencePrompts(state, events);
    const trace = prompts.find((p) => p.startsWith('Walk your steps through the case'));
    expect(trace).toContain('nums = [3, 3], target = 6');
    // never the case the agent sketched, and never talk of users or shipping
    expect(prompts.join('\n')).not.toMatch(/Walk your steps through the case “An input that makes/);
    expect(prompts.join('\n')).not.toMatch(/your users|ship only one thing|who this is for/);
    expect(prompts.find((p) => p.includes("You kept the AI's wording"))).toContain('Why is that right for this problem?');
  });

  it('no other project is asked to walk a case', () => {
    const sim = new Sim();
    sim.do({ type: 'tree.planted', title: 'Rota', trunkId: 'trunk', project: 'cli' }, 'system');
    sim.write('f', 4, 'feature', 'Swap a shift.');
    sim.write('u', 5, 'use', 'rota swap <lab> <to>', { shows: ['f'] });
    expect(defencePrompts(sim.state, sim.events).join('\n')).not.toContain('Walk your steps');
  });
});
