/**
 * Grove — help on an empty line and the defence (CLAUDE.md §4.7, §4.8), pinned as black-box rules of the
 * shared code: which lines a student can be stuck on, what an ask records (and that nothing is gated behind
 * anything else), what each pencil move may write, how a start is inked, who records the defence, and what
 * the settings default to. Every tree here is built the way the server builds one: validate, then apply.
 */
import { describe, expect, it } from 'vitest';
import type {
  Actor, AiRole, AssignmentSettings, CardKind, GroveEvent, GroveEventBody, HelpRung, NewCard, ProjectType, StageId,
  TreeState, Wire,
} from './types';
import { PROJECT_TYPES, STAGE_IDS, STUDENT_EVENT_TYPES } from './types';
import { LIMITS, SAY_IT_ON_THE_LINE, apply, emptyTree, replay, validate } from './reducer';
import { CHILD_OF, STARTER_KINDS, canStart, kindsForStage, stuckKinds } from './stages';
import { hasOwn, helpAsked, inkInView } from './view';
import { CHECKS, checkHelp, defaultSettings, followThroughPoints, maxPointsFor, normalizeSettings, runChecks } from './checks';
import { compileSpec, specMarkdown } from './spec';

// ───────────────────────── a scripted history ─────────────────────────

class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('ladder1');
  /** Validate (must be accepted) and apply. */
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`setup: ${actor} ${body.type} was rejected: ${why}`);
    return this.force(body, actor);
  }
  /** Apply without validating — what the reducer does with a step nobody checked. */
  force(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 'ladder1', seq, at: new Date(Date.UTC(2026, 11, 1, 9, 0, seq)).toISOString(), actor, body,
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
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role }, 'ai');
  }
  /** What only a record made before speaking was writing can hold: the retired scribe's pencil. Forced — validate() refuses it now. */
  dictated(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    const body: GroveEventBody = { type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role: 'scribe' };
    expect(this.why(body, 'ai')).toBe(SAY_IT_ON_THE_LINE);
    this.force(body, 'ai');
  }
  /** Rungs 1 and 2: the student asks the page, saying truthfully whether they already have one of their own. */
  ask(stage: StageId, kind: CardKind, rung: 1 | 2 = 1): GroveEvent {
    return this.do(ask(stage, kind, rung, hasOwn(this.state, this.state.tip, stage, kind)));
  }
  /** Rung 3 as the server writes it: the ask, the request, then one pencilled start — all from the agent. */
  start(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    const hadOwn = hasOwn(this.state, this.state.tip, stage, kind);
    this.do(ask(stage, kind, 3, hadOwn), 'ai');
    this.do({ type: 'ai.asked', requestId: 'r_' + id, role: 'starter', stage, produced: 1, engine: 'offline' }, 'ai');
    this.do({ type: 'card.pencilled', card: { id, stage, kind, text, hadOwn, ...extra }, role: 'starter', requestId: 'r_' + id }, 'ai');
  }
}

const ask = (stage: StageId, kind: CardKind, rung: HelpRung, hadOwn = false): GroveEventBody =>
  ({ type: 'help.asked', stage, kind, rung, hadOwn });
const starter = (card: NewCard): GroveEventBody => ({ type: 'card.pencilled', card, role: 'starter' });
const pencilled = (card: NewCard, role: AiRole): GroveEventBody => ({ type: 'card.pencilled', card, role });

const wire3: Wire = {
  device: 'phone',
  els: [
    { id: 'e1', type: 'heading', label: 'Tonight' },
    { id: 'e2', type: 'list', label: 'Who is on' },
    { id: 'e3', type: 'button', label: 'Swap' },
  ],
};

/** A sheet with the first three pages begun in the student's own hand, and nothing yet on Shape. */
function sheet(project: ProjectType = 'app'): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk', project }, 'system');
  sim.write('o1', 1, 'observation', 'The shed is left unlocked about once a week');
  sim.write('pe', 1, 'person', 'The six of us who keep bikes in it');
  sim.write('pr', 2, 'problem', 'Nobody knows whose turn it is to lock the shed');
  sim.write('a1', 3, 'approach', 'A shared rota page');
  return sim;
}

const NOT_A_LINE = 'That is not a line on this page.';
const NOT_THE_PAGE = 'That does not match the page.';
const NOT_A_START = 'The agent does not start that kind of line.';
const ONE_START = 'The agent gives one start each time it is asked.';
const SAY_WHY = 'Say why you are taking this.';
const HANDED_IN = 'This tree has been handed in.';

// ───────────────────────── stages.ts ─────────────────────────

describe('the lines a student can be stuck on (§4.7)', () => {
  it('STARTER_KINDS are the eight lines the agent may start, and canStart says so', () => {
    expect(STARTER_KINDS).toEqual(['problem', 'today', 'signal', 'approach', 'feature', 'cut', 'data', 'rule']);
    for (const kind of STARTER_KINDS) expect(canStart(kind), kind).toBe(true);
    const never: CardKind[] = ['observation', 'person', 'screen', 'use', 'tradeoff', 'done', 'example', 'guard', 'question', 'answer', 'note'];
    for (const kind of never) expect(canStart(kind), kind).toBe(false);
  });

  it('stuckKinds is each page\'s own top-level kinds', () => {
    expect(STAGE_IDS.map((s) => stuckKinds(s))).toEqual([
      ['observation', 'person'], ['problem', 'today', 'signal'], ['approach'], ['feature', 'cut'], ['screen'], ['data', 'rule'],
    ]);
    expect(stuckKinds(5, 'app')).toEqual(['screen']);
    for (const project of PROJECT_TYPES.filter((p) => p !== 'app')) {
      expect(stuckKinds(5, project), project).toEqual(['use']);
      for (const s of [1, 2, 3, 4, 6] as StageId[]) expect(stuckKinds(s, project), `${project} ${s}`).toEqual(stuckKinds(s, 'app'));
    }
  });

  it('never a child kind, a question, an answer or a note — on any page of any project', () => {
    for (const project of PROJECT_TYPES) {
      for (const s of STAGE_IDS) {
        const lines = stuckKinds(s, project);
        for (const kind of lines) {
          expect(kind in CHILD_OF, `${project} ${s} ${kind}`).toBe(false);
          expect(['question', 'answer', 'note']).not.toContain(kind);
          expect(kindsForStage(s, project)).toContain(kind);
        }
        // everything left out is a child of something on the page
        for (const kind of kindsForStage(s, project)) if (!lines.includes(kind)) expect(kind in CHILD_OF).toBe(true);
      }
    }
    expect(stuckKinds(0 as StageId)).toEqual([]);
    expect(stuckKinds(7 as StageId)).toEqual([]);
  });

  it('every line the agent may start is a line on exactly one page', () => {
    for (const project of PROJECT_TYPES) {
      for (const kind of STARTER_KINDS) {
        expect(STAGE_IDS.filter((s) => stuckKinds(s, project).includes(kind)), `${project} ${kind}`).toHaveLength(1);
      }
    }
  });
});

// ───────────────────────── view.ts ─────────────────────────

describe('hasOwn — a mark of that kind, on that stage, in ink, in the student\'s own hand', () => {
  it('is false on an empty line and true once the student writes one', () => {
    const sim = sheet();
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(true);
    expect(hasOwn(sim.state, 'trunk', 4, 'cut')).toBe(false);       // another line of the same page
    expect(hasOwn(sim.state, 'trunk', 3, 'feature')).toBe(false);   // another page
    expect(hasOwn(sim.state, 'nope', 4, 'feature')).toBe(false);    // no such leaf, no view
    sim.do({ type: 'card.erased', cardId: 'f1' });
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);   // struck out is not on the page
  });

  it('a given mark is the instructor\'s and an inked pencil mark is the agent\'s: neither counts', () => {
    const sim = sheet();
    sim.do({ type: 'card.given', card: { id: 'gf', stage: 4, kind: 'feature', text: 'Print tonight\'s name' } }, 'instructor');
    expect(inkInView(sim.state, 'trunk', 4).map((c) => c.id)).toEqual(['gf']);
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);
    sim.start('pf', 4, 'feature', 'Swap a turn');
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);   // pencil
    sim.do({ type: 'card.inked', cardId: 'pf', reason: 'Swapping is what people ask for' });
    expect(sim.state.cards.pf).toMatchObject({ state: 'ink', tick: true });
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);   // inked, but the agent wrote it
    sim.do({ type: 'card.edited', cardId: 'pf', text: 'Swap a turn with someone' });
    expect(hasOwn(sim.state, 'trunk', 4, 'feature')).toBe(false);   // reworded is still not written
  });

  it('what the student said is in their own hand, exactly as what they typed is', () => {
    const typed = sheet();
    typed.write('f1', 4, 'feature', 'Swap a turn');
    const said = sheet();
    said.write('f1', 4, 'feature', 'Swap a turn', { spoken: true });
    expect(said.state.cards.f1).toMatchObject({ origin: 'student', state: 'ink', tick: false, spoken: true });
    expect(hasOwn(said.state, 'trunk', 4, 'feature')).toBe(true);
    expect(hasOwn(said.state, 'trunk', 4, 'feature')).toBe(hasOwn(typed.state, 'trunk', 4, 'feature'));
    // so a start asked for afterwards is "after you wrote your own", whichever way it was written
    for (const sim of [typed, said]) {
      expect(sim.why(ask(4, 'feature', 3, false), 'ai')).toBe(NOT_THE_PAGE);
      expect(sim.why(ask(4, 'feature', 3, true), 'ai')).toBeNull();
    }
  });

  it('and what an old record shows was dictated is theirs too, once they inked it', () => {
    const old = sheet();
    old.dictated('df', 4, 'feature', 'Swap a turn');
    expect(hasOwn(old.state, 'trunk', 4, 'feature')).toBe(false);   // still pencil: not on the page yet
    old.do({ type: 'card.inked', cardId: 'df', holdMs: 640 });
    expect(old.state.cards.df).toMatchObject({ origin: 'ai', aiRole: 'scribe', state: 'ink', tick: false });
    expect(hasOwn(old.state, 'trunk', 4, 'feature')).toBe(true);
  });

  it('looks at one leaf\'s view: a mark on another branch is not on this page', () => {
    const sim = sheet();
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'alt', name: 'A padlock that texts', splitBranchId: 'main', splitName: 'Rota page' });
    expect(sim.state.tip).toBe('alt');
    expect(hasOwn(sim.state, 'main', 3, 'approach')).toBe(true);
    expect(hasOwn(sim.state, 'alt', 3, 'approach')).toBe(false);
    expect(hasOwn(sim.state, 'alt', 2, 'problem')).toBe(true);      // earlier pages are shared
  });
});

describe('helpAsked — how often a line was asked about', () => {
  it('counts by line, at one rung or at any', () => {
    const sim = sheet();
    expect(helpAsked(sim.state, 4, 'feature')).toBe(0);
    sim.ask(4, 'feature', 1);
    sim.ask(4, 'feature', 1);
    sim.ask(4, 'feature', 2);
    sim.ask(4, 'cut', 1);
    sim.start('s1', 4, 'feature', 'A page that shows tonight\'s name');
    expect(helpAsked(sim.state, 4, 'feature')).toBe(4);
    expect(helpAsked(sim.state, 4, 'feature', 1)).toBe(2);
    expect(helpAsked(sim.state, 4, 'feature', 2)).toBe(1);
    expect(helpAsked(sim.state, 4, 'feature', 3)).toBe(1);
    expect(helpAsked(sim.state, 4, 'cut')).toBe(1);
    expect(helpAsked(sim.state, 4, 'cut', 3)).toBe(0);
    expect(helpAsked(sim.state, 6, 'rule')).toBe(0);
    expect(helpAsked(emptyTree('x'), 4, 'feature')).toBe(0);
  });
});

// ───────────────────────── help.asked ─────────────────────────

describe('help.asked — one ask on the ladder', () => {
  it('is recorded as an ask, in order, and is never a mark', () => {
    const sim = sheet();
    const cardsBefore = Object.keys(sim.state.cards);
    const e1 = sim.ask(4, 'feature', 1);
    const e2 = sim.ask(4, 'feature', 2);
    expect(sim.state.help).toEqual([
      { seq: e1.seq, at: e1.at, stage: 4, kind: 'feature', rung: 1, hadOwn: false },
      { seq: e2.seq, at: e2.at, stage: 4, kind: 'feature', rung: 2, hadOwn: false },
    ]);
    expect(Object.keys(sim.state.cards)).toEqual(cardsBefore);
    expect(specMarkdown(compileSpec(sim.state))).toBe(specMarkdown(compileSpec(replay(sim.events, e1.seq - 1))));
  });

  it('rungs 1 and 2 are the student\'s; rung 3 is the agent\'s', () => {
    const sim = sheet();
    for (const rung of [1, 2] as const) {
      for (const actor of ['student', 'system'] as Actor[]) expect(sim.why(ask(4, 'feature', rung), actor), `${rung} ${actor}`).toBeNull();
      for (const actor of ['ai', 'agent', 'instructor'] as Actor[]) expect(sim.why(ask(4, 'feature', rung), actor), `${rung} ${actor}`).toEqual(expect.any(String));
    }
    sim.ask(4, 'feature', 1);
    for (const actor of ['ai', 'system'] as Actor[]) expect(sim.why(ask(4, 'feature', 3), actor), actor).toBeNull();
    for (const actor of ['student', 'agent', 'instructor'] as Actor[]) expect(sim.why(ask(4, 'feature', 3), actor), actor).toEqual(expect.any(String));
  });

  it('is not something a signed-in student can post', () => {
    expect(STUDENT_EVENT_TYPES).not.toContain('help.asked');
    expect(STUDENT_EVENT_TYPES).not.toContain('defence.recorded');
    expect(STUDENT_EVENT_TYPES).not.toContain('card.pencilled');
  });

  it('has to be about a line on that page', () => {
    const sim = sheet();
    expect(sim.why(ask(0 as StageId, 'feature', 1))).toBe('That is not one of the six stages.');
    expect(sim.why(ask(7 as StageId, 'feature', 1))).toBe('That is not one of the six stages.');
    expect(sim.why(ask(2, 'feature', 1))).toBe(NOT_A_LINE);     // a line, but of another page
    expect(sim.why(ask(3, 'tradeoff', 1))).toBe(NOT_A_LINE);    // a cost hangs under an approach
    expect(sim.why(ask(4, 'done', 1))).toBe(NOT_A_LINE);
    expect(sim.why(ask(4, 'question', 1))).toBe(NOT_A_LINE);
    expect(sim.why(ask(6, 'answer', 1))).toBe(NOT_A_LINE);
    expect(sim.why(ask(4, 'note', 1))).toBe(NOT_A_LINE);
    expect(sim.why(ask(5, 'use', 1))).toBe(NOT_A_LINE);         // an app is sketched in screens
    expect(sim.why(ask(4, 'nonsense' as CardKind, 1))).toBe(NOT_A_LINE);
    expect(sim.why(ask(5, 'screen', 1))).toBeNull();
    const cli = sheet('cli');
    expect(cli.why(ask(5, 'screen', 1))).toBe(NOT_A_LINE);
    expect(cli.why(ask(5, 'use', 1))).toBeNull();
    expect(cli.why(ask(5, 'example', 1))).toBe(NOT_A_LINE);
    expect(cli.why(ask(5, 'guard', 1))).toBe(NOT_A_LINE);
  });

  it('has to be one of the three rungs', () => {
    const sim = sheet();
    for (const rung of [0, 4, 1.5, '1', undefined, null]) {
      expect(sim.why(ask(4, 'feature', rung as unknown as HelpRung)), String(rung)).toEqual(expect.any(String));
    }
  });

  it('hadOwn has to be what the page shows', () => {
    const sim = sheet();
    expect(sim.why(ask(4, 'feature', 1, true))).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 1, false))).toBeNull();
    expect(sim.why({ type: 'help.asked', stage: 4, kind: 'feature', rung: 1 } as unknown as GroveEventBody)).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 1, 'no' as unknown as boolean))).toBe(NOT_THE_PAGE);
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    expect(sim.why(ask(4, 'feature', 1, false))).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 1, true))).toBeNull();
    expect(sim.why(ask(4, 'cut', 1, true))).toBe(NOT_THE_PAGE);   // one line's mark is not another's
    expect(sim.why(ask(4, 'cut', 1, false))).toBeNull();
    // the same holds for the agent's own ask
    sim.ask(4, 'feature', 1);
    expect(sim.why(ask(4, 'feature', 3, false), 'ai')).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 3, true), 'ai')).toBeNull();
    sim.do(ask(4, 'feature', 3, true), 'ai');
    expect(sim.state.help.at(-1)).toMatchObject({ rung: 3, hadOwn: true });
  });

  it('a given mark, or one the agent wrote, does not make hadOwn true', () => {
    const sim = sheet();
    sim.do({ type: 'card.given', card: { id: 'gf', stage: 4, kind: 'feature', text: 'Print tonight\'s name' } }, 'instructor');
    sim.start('pf', 4, 'feature', 'Swap a turn');
    sim.do({ type: 'card.inked', cardId: 'pf', reason: 'Swapping is what people ask for' });
    expect(sim.why(ask(4, 'feature', 1, true))).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 1, false))).toBeNull();
    // one sentence said on the line, and the page shows a mark of their own
    sim.write('sf', 4, 'feature', 'See whose turn it is tonight', { spoken: true });
    expect(sim.why(ask(4, 'feature', 1, false))).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'feature', 1, true))).toBeNull();
  });

  it('nothing is gated: any rung can be the first asked on a line, in any order', () => {
    // A start with nothing asked of the page first — it used to be refused ("Ask the page's questions first.").
    const sim = sheet();
    expect(helpAsked(sim.state, 4, 'feature')).toBe(0);
    expect(sim.why(ask(4, 'feature', 3), 'ai')).toBeNull();
    expect(sim.why(ask(4, 'cut', 3), 'ai')).toBeNull();
    expect(sim.why(ask(6, 'data', 3), 'ai')).toBeNull();
    sim.start('s1', 4, 'feature', 'A page that shows whose turn it is tonight', { fromId: 'pr' });
    expect(sim.state.help.map((h) => h.rung)).toEqual([3]);
    expect(sim.state.cards.s1).toMatchObject({ aiRole: 'starter', state: 'pencil', hadOwn: false });
    // The openers and the example can still be asked for afterwards, and a second start after those.
    sim.ask(4, 'feature', 2);
    sim.ask(4, 'feature', 1);
    sim.start('s2', 4, 'feature', 'A reminder at six on your night');
    expect(sim.state.help.map((h) => h.rung)).toEqual([3, 2, 1, 3]);
    // Every order of the three is taken, on every line the agent may start.
    for (const order of [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] as HelpRung[][]) {
      for (const kind of STARTER_KINDS) {
        const fresh = sheet();
        const stage = STAGE_IDS.find((s) => stuckKinds(s).includes(kind)) as StageId;
        const own = hasOwn(fresh.state, fresh.state.tip, stage, kind);
        for (const rung of order) {
          const actor: Actor = rung === 3 ? 'ai' : 'student';
          expect(fresh.why(ask(stage, kind, rung, own), actor), `${kind} ${order.join('')}`).toBeNull();
          fresh.do(ask(stage, kind, rung, own), actor);
        }
        expect(fresh.state.help.map((h) => h.rung)).toEqual(order);
      }
    }
    // No refusal anywhere says to ask the page first.
    for (const stage of STAGE_IDS) {
      for (const kind of stuckKinds(stage)) {
        const own = hasOwn(sim.state, sim.state.tip, stage, kind);
        expect(String(sim.why(ask(stage, kind, 3, own), 'ai')), kind).not.toMatch(/first/i);
      }
    }
  });

  it('some lines never get a start: an observation, a person, a screen, a use, a child kind', () => {
    const app = sheet();
    const cli = sheet('cli');
    const refused: [Sim, StageId, CardKind][] = [[app, 1, 'observation'], [app, 1, 'person'], [app, 5, 'screen'], [cli, 5, 'use']];
    for (const [sim, stage, kind] of refused) {
      sim.ask(stage, kind, 1);                                     // rungs 1 and 2 are always there
      sim.ask(stage, kind, 2);
      const own = hasOwn(sim.state, sim.state.tip, stage, kind);
      expect(sim.why(ask(stage, kind, 3, own), 'ai'), kind).toBe(NOT_A_START);
      expect(sim.why(ask(stage, kind, 3, own), 'system'), kind).toBe(NOT_A_START);
    }
    expect(app.why(ask(3, 'tradeoff', 3), 'ai')).toBe(NOT_A_LINE);
    expect(app.why(ask(4, 'done', 3), 'ai')).toBe(NOT_A_LINE);
    expect(cli.why(ask(5, 'example', 3), 'ai')).toBe(NOT_A_LINE);
    expect(cli.why(ask(5, 'guard', 3), 'ai')).toBe(NOT_A_LINE);
    // every line the agent may start can be asked for, with nothing asked of the page first
    for (const kind of STARTER_KINDS) {
      const stage = STAGE_IDS.find((s) => stuckKinds(s).includes(kind)) as StageId;
      const own = hasOwn(app.state, app.state.tip, stage, kind);
      expect(app.why(ask(stage, kind, 3, own), 'ai'), kind).toBeNull();
    }
  });

  it('is refused on a sheet not yet planted and on one handed in', () => {
    expect(new Sim().why(ask(4, 'feature', 1))).toBe('This tree has not been planted yet.');
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.do({ type: 'tree.submitted' }, 'system');
    expect(sim.why(ask(4, 'feature', 1))).toBe(HANDED_IN);
    expect(sim.why(ask(4, 'feature', 3), 'ai')).toBe(HANDED_IN);
  });
});

// ───────────────────────── the starter's card ─────────────────────────

describe('a start — one pencilled idea per ask (§4.7)', () => {
  it('arrives in pencil, from the starter, saying what it grew from and whether the student had their own', () => {
    const sim = sheet();
    sim.start('s1', 4, 'feature', 'A page that shows whose turn it is tonight', { fromId: 'pr' });
    expect(sim.state.cards.s1).toMatchObject({
      origin: 'ai', aiRole: 'starter', state: 'pencil', tick: false, reworded: false, stage: 4, kind: 'feature',
      fromId: 'pr', hadOwn: false,
    });
    expect(sim.state.cards.s1.parentId).toBeUndefined();
    expect(sim.state.cards.s1.inkReason).toBeUndefined();
    expect(sim.state.aiRequests.at(-1)).toMatchObject({ role: 'starter', stage: 4, produced: 1 });
    // asked for again after writing one of their own: the card says so, and fromId is left off when it grew from nothing
    sim.write('f1', 4, 'feature', 'See the week ahead');
    sim.start('s2', 4, 'feature', 'A reminder at six on your night');
    expect(sim.state.cards.s2.hadOwn).toBe(true);
    expect('fromId' in sim.state.cards.s2).toBe(false);
  });

  it('a start that does not say whether the student had their own takes it from the ask it answers', () => {
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.do(ask(4, 'feature', 3, false), 'ai');
    sim.do(starter({ id: 's1', stage: 4, kind: 'feature', text: 'A page that shows whose turn it is tonight' }), 'ai');
    expect(sim.state.cards.s1.hadOwn).toBe(false);
    sim.write('f1', 4, 'feature', 'See the week ahead');
    sim.do(ask(4, 'feature', 3, true), 'ai');
    sim.do(starter({ id: 's2', stage: 4, kind: 'feature', text: 'A reminder at six on your night' }), 'ai');
    expect(sim.state.cards.s2.hadOwn).toBe(true);
    expect(sim.state.cards.s1.hadOwn).toBe(false);   // what an earlier start recorded does not move
    expect(replay(sim.events).cards).toEqual(sim.state.cards);
  });

  it('is pencil: it reaches no spec until the student inks it (invariants 1 and 3)', () => {
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.start('s1', 4, 'feature', 'START_SENTINEL a page that shows whose turn it is');
    expect(specMarkdown(compileSpec(sim.state), { ticks: true })).not.toContain('START_SENTINEL');
    expect(runChecks(sim.state, sim.state.tip).find((c) => c.id === 's4.features')?.detail).toBe('No features yet');
    sim.do({ type: 'card.inked', cardId: 's1', holdMs: 640, reason: 'It is the first thing anyone would open it for' });
    expect(specMarkdown(compileSpec(sim.state))).toContain('START_SENTINEL');
    expect(compileSpec(sim.state).tickCount).toBe(1);
    expect(runChecks(sim.state, sim.state.tip).find((c) => c.id === 's4.features')?.detail).toBe('1 of 3 features so far');
  });

  it('is refused for an observation, a person, a screen, a use, and for a child kind', () => {
    const app = sheet();
    const cli = sheet('cli');
    cli.write('f1', 4, 'feature', 'See whose turn it is tonight');
    cli.write('u1', 5, 'use', 'rota tonight', { shows: ['f1'] });
    app.write('f1', 4, 'feature', 'See whose turn it is tonight');
    for (const sim of [app, cli]) for (const s of STAGE_IDS) for (const kind of stuckKinds(s, sim.state.project)) sim.ask(s, kind, 1);
    const tries: [Sim, NewCard][] = [
      [app, { id: 'x1', stage: 1, kind: 'observation', text: 'People forget' }],
      [app, { id: 'x2', stage: 1, kind: 'person', text: 'Whoever cycles in' }],
      [app, { id: 'x3', stage: 5, kind: 'screen', text: 'Tonight', wire: wire3 }],
      [cli, { id: 'x4', stage: 5, kind: 'use', text: 'rota mine' }],
      [app, { id: 'x5', stage: 3, kind: 'tradeoff', text: 'Everyone has to open it', parentId: 'a1' }],
      [app, { id: 'x6', stage: 4, kind: 'done', text: 'Tonight\'s name is on the page', parentId: 'f1' }],
      [cli, { id: 'x7', stage: 5, kind: 'example', text: 'rota tonight prints Sam', parentId: 'u1' }],
      [cli, { id: 'x8', stage: 5, kind: 'guard', text: 'The rota file is missing', parentId: 'u1' }],
      [app, { id: 'x9', stage: 4, kind: 'question', text: 'Who sets the rota?' }],
      [app, { id: 'x10', stage: 4, kind: 'note', text: 'Ask the others' }],
    ];
    for (const [sim, card] of tries) {
      expect(sim.why(starter(card), 'ai'), card.kind).toBe(NOT_A_START);
      expect(sim.why(starter(card), 'system'), card.kind).toBe(NOT_A_START);
    }
  });

  it('stands on its own line: a start cannot hang under another mark', () => {
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.do(ask(4, 'feature', 3), 'ai');
    expect(sim.why(starter({ id: 's1', stage: 4, kind: 'feature', text: 'Pinned to the approach', parentId: 'a1' }), 'ai')).toMatch(/stands on its own/);
    expect(sim.why(starter({ id: 's1', stage: 4, kind: 'feature', text: 'On its own line' }), 'ai')).toBeNull();
  });

  it('needs an ask: no start without a rung-3 ask on that line', () => {
    const sim = sheet();
    const card: NewCard = { id: 's1', stage: 4, kind: 'feature', text: 'A page that shows tonight\'s name' };
    expect(sim.why(starter(card), 'ai')).toBe(ONE_START);
    sim.ask(4, 'feature', 1);
    sim.ask(4, 'feature', 2);
    expect(sim.why(starter(card), 'ai')).toBe(ONE_START);           // openers and an example are not an ask for a start
    sim.ask(4, 'cut', 1);
    sim.do(ask(4, 'cut', 3), 'ai');
    expect(sim.why(starter(card), 'ai')).toBe(ONE_START);           // an ask on another line of the page
    expect(sim.why(starter({ ...card, stage: 6 }), 'ai')).toBe(ONE_START);
    sim.do(ask(4, 'feature', 3), 'ai');
    expect(sim.why(starter(card), 'ai')).toBeNull();
  });

  it('one idea per ask: a second start needs a second ask, whatever became of the first', () => {
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.start('s1', 4, 'feature', 'A page that shows tonight\'s name');
    const second: NewCard = { id: 's2', stage: 4, kind: 'feature', text: 'A reminder at six on your night' };
    expect(sim.why(starter(second), 'ai')).toBe(ONE_START);
    expect(sim.why(starter(second), 'system')).toBe(ONE_START);
    sim.do({ type: 'card.erased', cardId: 's1' });                   // rubbing the first out does not free its ask
    expect(sim.why(starter(second), 'ai')).toBe(ONE_START);
    sim.do(ask(4, 'feature', 3), 'ai');
    expect(sim.why(starter(second), 'ai')).toBeNull();
    sim.do(starter(second), 'ai');
    sim.do({ type: 'card.inked', cardId: 's2', reason: 'We keep forgetting, so a nudge is the point' });
    expect(sim.why(starter({ id: 's3', stage: 4, kind: 'feature', text: 'A third' }), 'ai')).toBe(ONE_START);   // inked counts as used too
  });

  it('has no cap: every ask gets its start', () => {
    const sim = sheet();
    sim.ask(6, 'rule', 1);
    for (let i = 1; i <= 6; i += 1) sim.start('r' + i, 6, 'rule', `Rule idea ${i}`);
    expect(helpAsked(sim.state, 6, 'rule', 3)).toBe(6);
    expect(Object.values(sim.state.cards).filter((c) => c.aiRole === 'starter')).toHaveLength(6);
  });

  it('only the agent gives one', () => {
    const sim = sheet();
    sim.ask(4, 'feature', 1);
    sim.do(ask(4, 'feature', 3), 'ai');
    const card: NewCard = { id: 's1', stage: 4, kind: 'feature', text: 'A page that shows tonight\'s name' };
    for (const actor of ['student', 'agent', 'instructor'] as Actor[]) expect(sim.why(starter(card), actor), actor).toEqual(expect.any(String));
    expect(sim.why(starter(card), 'ai')).toBeNull();
  });

  it('nothing else may claim to be one: fromId and hadOwn belong to a start alone', () => {
    const sim = sheet();
    sim.do({ type: 'handoff.opened', handoffId: 'ho1', target: 'agent', agentName: 'Claude Code', specHash: 'x' }, 'system');
    const claims: Partial<NewCard>[] = [{ fromId: 'pr' }, { hadOwn: true }, { hadOwn: false }, { fromId: 'pr', hadOwn: false }];
    for (const claim of claims) {
      const label = JSON.stringify(claim);
      const feature: NewCard = { id: 'f9', stage: 4, kind: 'feature', text: 'See whose turn it is', ...claim };
      expect(sim.why({ type: 'card.written', card: feature }), label).toEqual(expect.any(String));
      expect(sim.why({ type: 'card.written', card: feature }, 'system'), label).toEqual(expect.any(String));
      expect(sim.why({ type: 'card.given', card: feature }, 'instructor'), label).toEqual(expect.any(String));
      expect(sim.why(pencilled(feature, 'scribe'), 'ai'), label).toEqual(expect.any(String));
      expect(sim.why(pencilled({ id: 'q9', stage: 4, kind: 'question', text: 'Why this?', ...claim }, 'skeptic'), 'ai'), label).toEqual(expect.any(String));
      expect(sim.why(pencilled({ id: 'sc9', stage: 5, kind: 'screen', text: 'Tonight', wire: wire3, ...claim }, 'sketcher'), 'ai'), label).toEqual(expect.any(String));
      expect(sim.why({ type: 'agent.asked', card: { id: 'qa9', stage: 6, kind: 'question', text: 'Who sets it?', ...claim }, handoffId: 'ho1' }, 'agent'), label).toEqual(expect.any(String));
    }
    // without the claim each of those is fine
    expect(sim.why({ type: 'card.written', card: { id: 'f9', stage: 4, kind: 'feature', text: 'See whose turn it is' } })).toBeNull();
    expect(sim.why(pencilled({ id: 'q9', stage: 4, kind: 'question', text: 'Why this?' }, 'skeptic'), 'ai')).toBeNull();
    expect(sim.why(pencilled({ id: 'sc9', stage: 5, kind: 'screen', text: 'Tonight', wire: wire3 }, 'sketcher'), 'ai')).toBeNull();
  });

  it('and even unchecked, no other event ever sets them', () => {
    const sim = sheet();
    const claim = { fromId: 'pr', hadOwn: true };
    sim.force({ type: 'card.written', card: { id: 'w', stage: 4, kind: 'feature', text: 'Written', ...claim } });
    sim.force({ type: 'card.given', card: { id: 'g', stage: 4, kind: 'feature', text: 'Given', ...claim } }, 'instructor');
    sim.force(pencilled({ id: 'p', stage: 4, kind: 'feature', text: 'Dictated', ...claim }, 'scribe'), 'ai');
    sim.force(pencilled({ id: 'k', stage: 5, kind: 'screen', text: 'Sketched', wire: wire3, ...claim }, 'sketcher'), 'ai');
    sim.force({ type: 'agent.asked', card: { id: 'q', stage: 6, kind: 'question', text: 'Asked?', ...claim }, handoffId: 'ho1' }, 'agent');
    for (const id of ['w', 'g', 'p', 'k', 'q']) {
      expect(sim.state.cards[id], id).toBeDefined();
      expect(sim.state.cards[id].fromId, id).toBeUndefined();
      expect(sim.state.cards[id].hadOwn, id).toBeUndefined();
    }
    // a reason on a mark that is not a start is ignored
    sim.force({ type: 'card.inked', cardId: 'k', reason: 'Because' });
    expect(sim.state.cards.k).toMatchObject({ state: 'ink', tick: true });
    expect(sim.state.cards.k.inkReason).toBeUndefined();
    sim.force({ type: 'card.inked', cardId: 'p', reason: 'Because' });
    expect(sim.state.cards.p).toMatchObject({ state: 'ink', tick: false });   // dictated on an old record: the student's words, no tick
    expect(sim.state.cards.p.inkReason).toBeUndefined();
  });
});

// ───────────────────────── inking a start ─────────────────────────

describe('a start is inked with a reason (§4.7)', () => {
  function withStart(): Sim {
    const sim = sheet();
    sim.ask(3, 'approach', 1);
    sim.start('s1', 3, 'approach', 'A padlock that texts whoever is next', { fromId: 'pr' });
    return sim;
  }

  it('without a reason it stays pencil', () => {
    const sim = withStart();
    expect(sim.why({ type: 'card.inked', cardId: 's1', holdMs: 640 })).toBe(SAY_WHY);
    expect(sim.why({ type: 'card.inked', cardId: 's1', reason: '' })).toBe(SAY_WHY);
    expect(sim.why({ type: 'card.inked', cardId: 's1', reason: '  \n ' })).toBe(SAY_WHY);
    expect(sim.why({ type: 'card.inked', cardId: 's1', reason: 7 as unknown as string })).toBe(SAY_WHY);
    expect(sim.state.cards.s1).toMatchObject({ state: 'pencil', tick: false });
  });

  it('with one it is inked, and the reason stays beside the tick', () => {
    const sim = withStart();
    const e = sim.do({ type: 'card.inked', cardId: 's1', holdMs: 640, reason: '  The rota page needs everyone to look; a text finds them.  ' });
    expect(sim.state.cards.s1).toMatchObject({
      state: 'ink', tick: true, origin: 'ai', aiRole: 'starter', inkedSeq: e.seq,
      inkReason: 'The rota page needs everyone to look; a text finds them.', fromId: 'pr', hadOwn: true,
    });
  });

  it('the tick and the reason are for good: rewording, moving and striking out keep them', () => {
    const sim = withStart();
    sim.do({ type: 'card.inked', cardId: 's1', reason: 'A text finds people; a page waits to be opened' });
    sim.do({ type: 'card.edited', cardId: 's1', text: 'A padlock that texts the next person on the rota' });
    expect(sim.state.cards.s1).toMatchObject({
      tick: true, reworded: true, aiRole: 'starter', originalText: 'A padlock that texts whoever is next',
      inkReason: 'A text finds people; a page waits to be opened', fromId: 'pr', hadOwn: true,
    });
    sim.do({ type: 'card.moved', cardId: 's1', order: -1 });
    sim.do({ type: 'card.erased', cardId: 's1' });
    expect(sim.state.cards.s1).toMatchObject({ state: 'erased', tick: true, inkReason: 'A text finds people; a page waits to be opened' });
    // and the whole of it comes back from the log
    expect(replay(sim.events).cards.s1).toEqual(sim.state.cards.s1);
  });

  it('rewording before inking does not stand in for the reason', () => {
    const sim = withStart();
    sim.do({ type: 'card.edited', cardId: 's1', text: 'A padlock that texts the next person' });
    expect(sim.why({ type: 'card.inked', cardId: 's1' })).toBe(SAY_WHY);
    sim.do({ type: 'card.inked', cardId: 's1', reason: 'Because a page waits to be opened' });
    expect(sim.state.cards.s1).toMatchObject({ state: 'ink', tick: true, reworded: true });
  });

  it('a reason is a sentence or two, not a file', () => {
    const sim = withStart();
    expect(sim.why({ type: 'card.inked', cardId: 's1', reason: 'x'.repeat(LIMITS.reason) })).toBeNull();
    expect(sim.why({ type: 'card.inked', cardId: 's1', reason: 'x'.repeat(LIMITS.reason + 1) })).toMatch(/too long/i);
    // bounded on every mark, since the event itself is kept in the record
    sim.pencil('pq', 4, 'question', 'Who can swap?', 'skeptic');
    expect(sim.why({ type: 'card.inked', cardId: 'pq', reason: 'x'.repeat(LIMITS.reason + 1) })).toMatch(/too long/i);
  });

  it('on any other mark a reason is neither asked for nor kept', () => {
    const sim = withStart();
    sim.pencil('pf', 5, 'screen', 'Tonight', 'sketcher', { wire: wire3 });
    sim.pencil('pq', 5, 'question', 'Who can swap?', 'skeptic', { parentId: 'pf' });
    expect(sim.why({ type: 'card.inked', cardId: 'pf' })).toBeNull();
    sim.do({ type: 'card.inked', cardId: 'pf', holdMs: 700, reason: 'Not needed here' });
    sim.do({ type: 'card.inked', cardId: 'pq' });
    expect(sim.state.cards.pf).toMatchObject({ state: 'ink', tick: true });
    expect(sim.state.cards.pf.inkReason).toBeUndefined();
    expect(sim.state.cards.pq.inkReason).toBeUndefined();
  });

  it('once inked it counts like any other mark, but it is never the student\'s own', () => {
    const sim = sheet();
    sim.ask(4, 'cut', 1);
    sim.start('c1', 4, 'cut', 'No reminders by text');
    const leftOut = () => runChecks(sim.state, sim.state.tip).find((c) => c.id === 's4.left-out');
    expect(leftOut()?.pass).toBe(false);
    sim.do({ type: 'card.inked', cardId: 'c1', reason: 'Texts cost money and we have a group chat' });
    expect(leftOut()?.pass).toBe(true);
    expect(hasOwn(sim.state, sim.state.tip, 4, 'cut')).toBe(false);
    expect(sim.why(ask(4, 'cut', 1, true))).toBe(NOT_THE_PAGE);
    expect(sim.why(ask(4, 'cut', 1, false))).toBeNull();
  });
});

// ───────────────────────── the agent starts; it never finishes ─────────────────────────

describe('what each pencil move may write (§4.7)', () => {
  function shaped(project: ProjectType = 'app'): Sim {
    const sim = sheet(project);
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    if (project === 'app') sim.write('sc', 5, 'screen', 'Tonight', { wire: wire3, shows: ['f1'], isStart: true });
    else sim.write('u1', 5, 'use', 'rota tonight', { shows: ['f1'] });
    return sim;
  }

  it('the sketcher sketches screens — never a feature, never anything under a mark', () => {
    const sim = shaped();
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'screen', text: 'Swap', wire: wire3, shows: ['f1'] }, 'sketcher'), 'ai')).toBeNull();
    expect(sim.why(pencilled({ id: 'x', stage: 4, kind: 'feature', text: 'Swap a turn' }, 'sketcher'), 'ai')).toBe('The sketcher only sketches screens.');
    for (const card of [
      { id: 'x', stage: 4, kind: 'done', text: 'The name is on the page', parentId: 'f1' },
      { id: 'x', stage: 3, kind: 'tradeoff', text: 'Everyone has to open it', parentId: 'a1' },
      { id: 'x', stage: 5, kind: 'question', text: 'What about swaps?', parentId: 'sc' },
      { id: 'x', stage: 6, kind: 'rule', text: 'One name a night' },
      { id: 'x', stage: 5, kind: 'note', text: 'Remember the swap screen' },
    ] as NewCard[]) {
      expect(sim.why(pencilled(card, 'sketcher'), 'ai'), card.kind).toBe('The sketcher only sketches screens.');
    }
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'screen', text: 'Swap', wire: wire3, parentId: 'f1' }, 'sketcher'), 'ai')).toMatch(/stands on its own/);
  });

  it('on a sheet without screens the sketcher sketches uses — and leaves the examples to the student', () => {
    const sim = shaped('cli');
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'use', text: 'rota swap <a> <b>', shows: ['f1'] }, 'sketcher'), 'ai')).toBeNull();
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'example', text: 'rota tonight prints Sam', parentId: 'u1' }, 'sketcher'), 'ai')).toBe('The sketcher only sketches commands.');
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'guard', text: 'No rota file', parentId: 'u1' }, 'sketcher'), 'ai')).toBe('The sketcher only sketches commands.');
    expect(sim.why(pencilled({ id: 'x', stage: 4, kind: 'feature', text: 'Swap a turn' }, 'sketcher'), 'ai')).toBe('The sketcher only sketches commands.');
    expect(sim.why(pencilled({ id: 'x', stage: 5, kind: 'use', text: 'rota swap', parentId: 'f1' }, 'sketcher'), 'ai')).toMatch(/stands on its own/);
  });

  it('the skeptic asks questions — nothing else', () => {
    const sim = shaped();
    expect(sim.why(pencilled({ id: 'q1', stage: 4, kind: 'question', text: 'Who sets the rota?', parentId: 'f1' }, 'skeptic'), 'ai')).toBeNull();
    expect(sim.why(pencilled({ id: 'q1', stage: 4, kind: 'question', text: 'Who sets the rota?' }, 'skeptic'), 'ai')).toBeNull();
    sim.pencil('q1', 4, 'question', 'Who sets the rota?', 'skeptic', { parentId: 'f1' });
    expect(sim.state.cards.q1).toMatchObject({ state: 'pencil', qSource: 'skeptic', aiRole: 'skeptic' });
    for (const card of [
      { id: 'x', stage: 4, kind: 'feature', text: 'Let the rota set itself' },
      { id: 'x', stage: 4, kind: 'done', text: 'The name is on the page', parentId: 'f1' },
      { id: 'x', stage: 3, kind: 'tradeoff', text: 'Everyone has to open it', parentId: 'a1' },
      { id: 'x', stage: 4, kind: 'answer', text: 'Whoever went last', parentId: 'q1' },
      { id: 'x', stage: 4, kind: 'cut', text: 'No swaps' },
      { id: 'x', stage: 5, kind: 'screen', text: 'Swap', wire: wire3 },
      { id: 'x', stage: 4, kind: 'note', text: 'Think about swaps' },
    ] as NewCard[]) {
      expect(sim.why(pencilled(card, 'skeptic'), 'ai'), card.kind).toBe('The skeptic only asks questions.');
    }
  });

  it('nobody pencils a cost, a "done when", an example or a "goes wrong when": they are the student\'s to write — or to say', () => {
    const app = shaped();
    const cli = shaped('cli');
    const children: [Sim, NewCard][] = [
      [app, { id: 'x', stage: 4, kind: 'done', text: 'Tonight\'s name is at the top of the page', parentId: 'f1' }],
      [app, { id: 'x', stage: 3, kind: 'tradeoff', text: 'Everyone has to remember to open it', parentId: 'a1' }],
      [cli, { id: 'x', stage: 5, kind: 'example', text: 'rota tonight prints Sam', parentId: 'u1' }],
      [cli, { id: 'x', stage: 5, kind: 'guard', text: 'The rota file is missing: it says so and exits 1', parentId: 'u1' }],
    ];
    for (const [sim, card] of children) {
      for (const role of ['scribe', 'skeptic', 'sketcher', 'starter', 'agent'] as AiRole[]) {
        expect(sim.why(pencilled(card, role), 'ai'), `${role} ${card.kind}`).toEqual(expect.any(String));
      }
      // the student writes it — by keyboard or by voice, it is the same event and the same mark
      expect(sim.why({ type: 'card.written', card }), `typed ${card.kind}`).toBeNull();
      expect(sim.why({ type: 'card.written', card: { ...card, spoken: true } }), `said ${card.kind}`).toBeNull();
    }
  });

  it('the scribe is retired: the agent no longer writes down what a student says, on any line', () => {
    const app = shaped();
    for (const card of [
      { id: 'x', stage: 1, kind: 'observation', text: 'It is unlocked on Fridays' },
      { id: 'x', stage: 2, kind: 'today', text: 'Whoever leaves last checks' },
      { id: 'x', stage: 4, kind: 'feature', text: 'Swap a turn' },
      { id: 'x', stage: 4, kind: 'done', text: 'Both people see the swap', parentId: 'f1' },
      { id: 'x', stage: 6, kind: 'rule', text: 'One name a night' },
    ] as NewCard[]) {
      expect(app.why(pencilled(card, 'scribe'), 'ai'), card.kind).toBe(SAY_IT_ON_THE_LINE);
      expect(app.why(pencilled(card, 'scribe'), 'system'), card.kind).toBe(SAY_IT_ON_THE_LINE);
      expect(app.why({ type: 'card.written', card: { ...card, spoken: true } }), card.kind).toBeNull();
    }
    expect(SAY_IT_ON_THE_LINE).toBe('The agent no longer writes down what you say. Say it on the line: it is yours.');
    // an observation or a person can now be pencilled by no move at all: the agent cannot notice for you
    for (const role of ['scribe', 'skeptic', 'sketcher', 'starter', 'agent'] as AiRole[]) {
      expect(app.why(pencilled({ id: 'x', stage: 1, kind: 'observation', text: 'It is unlocked on Fridays' }, role), 'ai'), role).toEqual(expect.any(String));
      expect(app.why(pencilled({ id: 'x', stage: 1, kind: 'person', text: 'Whoever cycles' }, role), 'ai'), role).toEqual(expect.any(String));
    }
  });

  it('no move can answer an agent\'s question, and an unknown move is refused', () => {
    const sim = shaped();
    sim.do({ type: 'handoff.opened', handoffId: 'ho1', target: 'agent', agentName: 'Claude Code', specHash: 'x' }, 'system');
    sim.do({ type: 'agent.asked', card: { id: 'qa', stage: 6, kind: 'question', text: 'Who can change the rota?' }, handoffId: 'ho1' }, 'agent');
    const answer: NewCard = { id: 'an', stage: 6, kind: 'answer', text: 'Anyone', parentId: 'qa' };
    for (const role of ['scribe', 'skeptic', 'sketcher', 'starter', 'agent'] as AiRole[]) {
      expect(sim.why(pencilled(answer, role), 'ai'), role).toEqual(expect.any(String));
    }
    expect(sim.why(pencilled(answer, 'scribe'), 'ai')).toBe("The agent does not help with the coding agent's questions. They are yours to answer.");
    expect(sim.why(pencilled({ id: 'x', stage: 4, kind: 'feature', text: 'Swap a turn' }, 'ghost' as AiRole), 'ai')).toBe('Grove does not know that move.');
    // an agent's questions arrive through agent.asked; pencilled under its name, only a question would pass
    expect(sim.why(pencilled({ id: 'x', stage: 4, kind: 'feature', text: 'Swap a turn' }, 'agent'), 'ai')).toEqual(expect.any(String));
  });
});

// ───────────────────────── the defence ─────────────────────────

describe('defence.recorded — how a defence prompt went, in person (§4.8)', () => {
  const PROMPT = 'You asked for a starting idea on the Approaches page and inked it. What would you have tried otherwise?';
  const mark = (outcome = 'explained', extra: Record<string, unknown> = {}): GroveEventBody =>
    ({ type: 'defence.recorded', prompt: PROMPT, outcome, ...extra }) as GroveEventBody;

  it('is the instructor\'s to record — never the student\'s, the agent\'s or a coding agent\'s', () => {
    const sim = sheet();
    for (const actor of ['student', 'ai', 'agent'] as Actor[]) expect(sim.why(mark(), actor), actor).toEqual(expect.any(String));
    for (const actor of ['instructor', 'system'] as Actor[]) expect(sim.why(mark(), actor), actor).toBeNull();
    expect(new Sim().why(mark(), 'instructor')).toBe('This tree has not been planted yet.');
  });

  it('is accepted before hand-in and after it, and changes nothing else', () => {
    const sim = sheet();
    const e1 = sim.do(mark('with-help', { note: 'Needed the question put a second way' }), 'instructor');
    expect(sim.state.defence).toEqual([{ seq: e1.seq, at: e1.at, prompt: PROMPT, outcome: 'with-help', note: 'Needed the question put a second way' }]);

    sim.do({ type: 'tree.submitted', note: 'Done' }, 'system');
    const handedIn = sim.state.submitted;
    const cards = sim.state.cards;
    expect(handedIn).not.toBeNull();
    // the sheet is read-only…
    expect(sim.why({ type: 'card.written', card: { id: 'late', stage: 4, kind: 'feature', text: 'One more' } })).toBe(HANDED_IN);
    expect(sim.why(pencilled({ id: 'late', stage: 4, kind: 'feature', text: 'One more' }, 'scribe'), 'ai')).toBe(HANDED_IN);
    expect(sim.why({ type: 'card.written', card: { id: 'late', stage: 4, kind: 'feature', text: 'One more' } }, 'instructor')).toBe(HANDED_IN);
    // …but the defence happens afterwards, so it can still be recorded — by the instructor alone
    for (const actor of ['student', 'ai', 'agent'] as Actor[]) expect(sim.why(mark(), actor), actor).toEqual(expect.any(String));
    expect(sim.why(mark(), 'instructor')).toBeNull();
    expect(sim.why(mark(), 'system')).toBeNull();
    const e2 = sim.do(mark('explained'), 'instructor');
    const e3 = sim.do({ type: 'defence.recorded', prompt: 'Why did you cut the padlock?', outcome: 'could-not' }, 'instructor');
    expect(sim.state.defence).toEqual([
      { seq: e1.seq, at: e1.at, prompt: PROMPT, outcome: 'with-help', note: 'Needed the question put a second way' },
      { seq: e2.seq, at: e2.at, prompt: PROMPT, outcome: 'explained' },       // a later mark for the same prompt: both stay
      { seq: e3.seq, at: e3.at, prompt: 'Why did you cut the padlock?', outcome: 'could-not' },
    ]);
    expect(sim.state.submitted).toEqual(handedIn);     // still handed in, the anchor untouched
    expect(sim.state.cards).toBe(cards);
    expect(sim.why({ type: 'card.written', card: { id: 'late', stage: 4, kind: 'feature', text: 'One more' } })).toBe(HANDED_IN);
    expect(replay(sim.events).defence).toEqual(sim.state.defence);
  });

  it('needs the question that was asked and one of the three outcomes', () => {
    const sim = sheet();
    for (const outcome of ['explained', 'with-help', 'could-not']) expect(sim.why(mark(outcome), 'instructor'), outcome).toBeNull();
    for (const outcome of ['passed', 'withHelp', 'EXPLAINED', '', undefined, null, 3]) {
      const body = { type: 'defence.recorded', prompt: PROMPT, outcome } as unknown as GroveEventBody;
      expect(sim.why(body, 'instructor'), String(outcome)).toEqual(expect.any(String));
    }
    for (const prompt of ['', '   ', undefined, 5]) {
      expect(sim.why({ type: 'defence.recorded', prompt, outcome: 'explained' } as unknown as GroveEventBody, 'instructor'), String(prompt)).toEqual(expect.any(String));
    }
  });

  it('is bounded like everything else in the record', () => {
    const sim = sheet();
    const long = (n: number) => 'x'.repeat(n);
    expect(sim.why({ type: 'defence.recorded', prompt: long(LIMITS.text), outcome: 'explained' }, 'instructor')).toBeNull();
    expect(sim.why({ type: 'defence.recorded', prompt: long(LIMITS.text + 1), outcome: 'explained' }, 'instructor')).toMatch(/too long/i);
    expect(sim.why(mark('explained', { note: long(LIMITS.note) }), 'instructor')).toBeNull();
    expect(sim.why(mark('explained', { note: long(LIMITS.note + 1) }), 'instructor')).toMatch(/too long/i);
  });

  it('a blank note is left off the mark', () => {
    const sim = sheet();
    sim.do(mark('explained', { note: '   ' }), 'instructor');
    expect('note' in sim.state.defence[0]).toBe(false);
  });
});

// ───────────────────────── old logs ─────────────────────────

describe('a log written before the ladder and the defence existed', () => {
  it('replays with no asks and no defence marks — as arrays, not as nothing', () => {
    expect(emptyTree('x').help).toEqual([]);
    expect(emptyTree('x').defence).toEqual([]);
    const sim = sheet();
    sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
    sim.do({ type: 'talk.said', talkId: 'k1', text: 'and you can swap a turn', stage: 4 }, 'ai');
    sim.dictated('pf', 4, 'feature', 'Swap a turn', { fromTalkId: 'k1' });   // the scribe, as that log has it
    sim.do({ type: 'card.inked', cardId: 'pf', holdMs: 650 });       // inked the old way: no reason
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'alt', name: 'Padlock', splitBranchId: 'main', splitName: 'Rota page' });
    sim.do({ type: 'branch.pruned', branchId: 'alt', reason: 'Costs more than the bikes' });
    sim.do({ type: 'handoff.opened', handoffId: 'ho1', target: 'dryrun', specHash: 'x' }, 'system');
    sim.do({ type: 'tree.submitted' }, 'system');
    for (let n = 0; n <= sim.events.length; n += 1) {
      const s = replay(sim.events, n);
      expect(s.help, `help at ${n}`).toEqual([]);
      expect(s.defence, `defence at ${n}`).toEqual([]);
    }
    expect(replay([]).help).toEqual([]);
    expect(replay([]).defence).toEqual([]);
    expect(replay(sim.events).cards.pf).toMatchObject({ state: 'ink', tick: false });   // dictated: the student's own words, so no tick — on an old log too
  });

  it('a state object from before them gains the arrays at the next step', () => {
    const sim = sheet();
    const { help: _h, defence: _d, ...old } = sim.state;
    void _h; void _d;
    const next = apply(old as TreeState, {
      treeId: 'ladder1', seq: sim.state.seq + 1, at: '2026-12-01T10:00:00.000Z', actor: 'student',
      body: { type: 'stage.entered', stage: 4 }, prev: sim.state.headHash, hash: 'hx',
    });
    expect(next.help).toEqual([]);
    expect(next.defence).toEqual([]);
    expect(helpAsked(old as TreeState, 4, 'feature')).toBe(0);
    // Nothing is gated, so the ask is taken; with no ask on record yet, a start is still refused.
    expect(validate(old as TreeState, ask(4, 'feature', 3), 'ai')).toBeNull();
    expect(validate(old as TreeState, starter({ id: 's1', stage: 4, kind: 'feature', text: 'A page that shows tonight\'s name' }), 'ai')).toBe(ONE_START);
  });

  it('asks and marks are a function of the log, at any point in it', () => {
    const sim = sheet();
    const a = sim.ask(4, 'feature', 1);
    sim.start('s1', 4, 'feature', 'A page that shows tonight\'s name');
    const d = sim.do({ type: 'defence.recorded', prompt: 'Why a page?', outcome: 'explained' }, 'instructor');
    expect(replay(sim.events, a.seq - 1).help).toHaveLength(0);
    expect(replay(sim.events, a.seq).help).toHaveLength(1);
    expect(replay(sim.events, d.seq - 1).help).toHaveLength(2);
    expect(replay(sim.events, d.seq - 1).defence).toHaveLength(0);
    expect(replay(sim.events)).toEqual(sim.state);
  });
});

// ───────────────────────── settings ─────────────────────────

describe('settings — the ladder and the defence line', () => {
  it('by default the agent gives no start on Notice or Frame, and does from Approaches on', () => {
    const d = defaultSettings();
    expect(STAGE_IDS.map((s) => d.ai.stages[s].starter)).toEqual([false, false, true, true, true, true]);
    for (const s of STAGE_IDS) expect(d.ai.stages[s]).toMatchObject({ skeptic: true, sketcher: true });
    // speaking is not a move of the agent's, so there is no switch for it: an instructor cannot turn a student's voice off
    for (const s of STAGE_IDS) expect(Object.keys(d.ai.stages[s]).sort()).toEqual(['skeptic', 'sketcher', 'starter']);
    expect(d.help).toEqual({ questions: true, examples: true, extra: [] });
    expect(d.defencePoints).toBe(0);
    expect(checkHelp(d.help)).toBeNull();
    // each call is a fresh object
    d.help.extra.push({ kind: 'feature', text: 'x' });
    d.ai.stages[1].starter = true;
    expect(defaultSettings().help.extra).toEqual([]);
    expect(defaultSettings().ai.stages[1].starter).toBe(false);
  });

  it('settings stored before they existed are filled in', () => {
    const d = defaultSettings();
    const stages: Record<number, unknown> = {};
    for (const s of STAGE_IDS) stages[s] = { scribe: s !== 2, skeptic: true, sketcher: s !== 5 };   // no `starter`
    const old = { ai: { enabled: true, stages }, points: d.points, thinReasonWords: 4, requireReasonWords: 1, project: 'cli', given: [] };
    const n = normalizeSettings(JSON.parse(JSON.stringify(old)));
    expect(STAGE_IDS.map((s) => n.ai.stages[s].starter)).toEqual([false, false, true, true, true, true]);
    expect(n.ai.stages[5].sketcher).toBe(false);        // what was stored is kept
    for (const s of STAGE_IDS) expect('scribe' in n.ai.stages[s], `stage ${s}`).toBe(false);   // …but the scribe's old switch is gone
    expect(n.help).toEqual({ questions: true, examples: true, extra: [] });
    expect(n.defencePoints).toBe(0);
    expect(n.project).toBe('cli');
    expect(maxPointsFor(n)).toBe(100);
    // and settings from before project types, too
    expect(normalizeSettings({ ai: { enabled: false, stages: {} }, points: {} })).toEqual({ ...d, ai: { ...d.ai, enabled: false } });
    expect(normalizeSettings(undefined)).toEqual(d);
    expect(normalizeSettings(d)).toEqual(d);
  });

  it('what the instructor chose is kept', () => {
    const chosen = defaultSettings();
    chosen.ai.stages[1].starter = true;
    chosen.ai.stages[4].starter = false;
    chosen.help = { questions: false, examples: false, extra: [{ kind: 'feature', text: 'Borrow a book for two weeks' }] };
    chosen.defencePoints = 20;
    const n = normalizeSettings(JSON.parse(JSON.stringify(chosen)));
    expect(n).toEqual(chosen);
    expect(n.ai.stages[1].starter).toBe(true);
    expect(n.ai.stages[4].starter).toBe(false);
  });

  it('defence points are a whole number from 0 to 100', () => {
    const at = (v: unknown) => normalizeSettings({ ...defaultSettings(), defencePoints: v }).defencePoints;
    expect(at(10)).toBe(10);
    expect(at(0)).toBe(0);
    expect(at(100)).toBe(100);
    expect(at(-5)).toBe(0);
    expect(at(250)).toBe(100);
    expect(at(7.6)).toBe(8);
    expect(at('15')).toBe(15);
    for (const junk of ['abc', '', null, undefined, NaN, Infinity, {}, [], true]) expect(at(junk), String(junk)).toBe(0);
  });

  it('malformed examples are dropped, the rest kept, and never more than twenty', () => {
    const good = { kind: 'feature', text: 'Borrow a book for two weeks' };
    const n = normalizeSettings({
      ...defaultSettings(),
      help: {
        questions: 'yes', examples: false,
        extra: [good, null, 'x', { kind: 'done', text: 'A child kind' }, { kind: 'feature', text: '   ' }, { kind: 'feature' },
          { kind: 'nonsense', text: 'x' }, { kind: 'rule', text: 'x'.repeat(601) }, { kind: 'use', text: 'lend <book>', extraneous: 1 }],
      },
    });
    expect(n.help).toEqual({ questions: true, examples: false, extra: [good, { kind: 'use', text: 'lend <book>' }] });
    const many = normalizeSettings({ ...defaultSettings(), help: { questions: true, examples: true, extra: Array.from({ length: 30 }, (_, i) => ({ kind: 'rule', text: `Rule ${i}` })) } });
    expect(many.help.extra).toHaveLength(20);
    expect(many.help.extra[19]).toEqual({ kind: 'rule', text: 'Rule 19' });
    expect(checkHelp(many.help)).toBeNull();
  });

  it('normalizeSettings never throws, whatever was stored', () => {
    const junk: unknown[] = [
      null, undefined, 'x', 42, [], {}, { help: 'no' }, { help: null }, { help: [] }, { help: { extra: 'x' } }, { help: { extra: [[]] } },
      { ai: null }, { ai: { stages: null } }, { ai: { stages: { 1: null, 2: 'x', 3: { starter: 'yes' } } } }, { defencePoints: {} }, { points: 'x' },
    ];
    for (const raw of junk) {
      const n = normalizeSettings(raw);
      expect(checkHelp(n.help), JSON.stringify(raw)).toBeNull();
      expect(Number.isInteger(n.defencePoints)).toBe(true);
      for (const s of STAGE_IDS) expect(typeof n.ai.stages[s].starter, JSON.stringify(raw)).toBe('boolean');
    }
    expect(normalizeSettings({ ai: { stages: { 3: { starter: 'yes' } } } }).ai.stages[3].starter).toBe(true);   // not a boolean → the stage's default
    expect(normalizeSettings({ ai: { stages: { 1: { starter: 'yes' } } } }).ai.stages[1].starter).toBe(false);
  });

  it('checkHelp: null when well-formed, one plain sentence when not', () => {
    const ok = { questions: true, examples: false, extra: [] as unknown[] };
    expect(checkHelp(ok)).toBeNull();
    const kinds: CardKind[] = ['observation', 'person', 'problem', 'today', 'signal', 'approach', 'feature', 'cut', 'screen', 'use', 'data', 'rule'];
    expect(checkHelp({ ...ok, extra: kinds.map((kind) => ({ kind, text: `An example of a ${kind}` })) })).toBeNull();
    expect(checkHelp({ ...ok, extra: Array.from({ length: 20 }, () => ({ kind: 'feature', text: 'x'.repeat(600) })) })).toBeNull();

    const bad: unknown[] = [
      undefined, null, 'x', 3, [],
      {}, { questions: true, examples: true },                       // no list of extras
      { ...ok, questions: 'yes' }, { ...ok, examples: 1 }, { ...ok, extra: 'none' }, { ...ok, extra: {} },
      { ...ok, extra: Array.from({ length: 21 }, () => ({ kind: 'feature', text: 'One too many' })) },
      { ...ok, extra: [null] }, { ...ok, extra: ['a feature'] },
      { ...ok, extra: [{ kind: 'feature', text: '' }] }, { ...ok, extra: [{ kind: 'feature', text: '  \n' }] },
      { ...ok, extra: [{ kind: 'feature', text: 'x'.repeat(601) }] }, { ...ok, extra: [{ kind: 'feature' }] }, { ...ok, extra: [{ text: 'No kind' }] },
      ...(['tradeoff', 'done', 'example', 'guard', 'question', 'answer', 'note', 'nonsense'] as string[]).map((kind) => ({ ...ok, extra: [{ kind, text: 'Not a line of a page' }] })),
    ];
    for (const help of bad) {
      const why = checkHelp(help);
      expect(why, JSON.stringify(help)?.slice(0, 80)).toEqual(expect.any(String));
      expect(why, JSON.stringify(help)?.slice(0, 80)).toMatch(/^[A-Z][^\n]*\.$/);
    }
  });

  it('followThroughPoints: the numbers in §6, 100 in all, one for every check', () => {
    const p = followThroughPoints();
    expect(p).toEqual({
      's1.three-noticed': 2, 's1.someone': 3,
      's2.problem': 5, 's2.today': 3, 's2.signal': 5,
      's3.two-approaches': 8, 's3.costs': 12, 's3.one-standing': 5,
      's4.features': 2, 's4.done-when': 15, 's4.left-out': 5,
      's5.every-feature-shown': 5, 's5.start': 3, 's5.screens-real': 7,
      's6.data': 3, 's6.agent-read': 5, 's6.no-open-questions': 12,
    });
    expect(Object.keys(p).sort()).toEqual(CHECKS.map((c) => c.id).sort());
    expect(Object.values(p).reduce((a, b) => a + b, 0)).toBe(100);
    for (const v of Object.values(p)) expect(Number.isInteger(v) && v > 0).toBe(true);
    // it moves points onto following a decision through, and off counting
    expect(p['s3.costs']).toBeGreaterThan(defaultSettings().points['s3.costs']);
    expect(p['s4.done-when']).toBeGreaterThan(defaultSettings().points['s4.done-when']);
    expect(p['s4.features']).toBeLessThan(defaultSettings().points['s4.features']);
    // a fresh object each time, and settings that carry it are still out of 100
    p['s1.someone'] = 99;
    expect(followThroughPoints()['s1.someone']).toBe(3);
    const settings: AssignmentSettings = { ...defaultSettings(), points: followThroughPoints() };
    expect(maxPointsFor(settings)).toBe(100);
    expect(normalizeSettings(settings).points).toEqual(followThroughPoints());
    const sim = sheet();
    const checks = runChecks(sim.state, sim.state.tip, settings);
    expect(Object.fromEntries(checks.map((c) => [c.id, c.points]))).toEqual(followThroughPoints());
    // the rules do not change, only what each is worth
    expect(checks.map((c) => [c.id, c.pass, c.detail])).toEqual(runChecks(sim.state, sim.state.tip).map((c) => [c.id, c.pass, c.detail]));
  });

  it('maxPointsFor adds the defence line when the assignment has one', () => {
    const d = defaultSettings();
    expect(maxPointsFor(d)).toBe(100);
    expect(maxPointsFor({ ...d, defencePoints: 10 })).toBe(110);
    expect(maxPointsFor({ ...d, points: followThroughPoints(), defencePoints: 20 })).toBe(120);
    // with a brief that sets checks aside: 100 − (10 + 5) for the given approach, + 10
    const given = [{ id: 'ga', stage: 3 as StageId, kind: 'approach' as const, text: 'A command-line tool' }];
    expect(maxPointsFor({ ...d, given })).toBe(85);
    expect(maxPointsFor({ ...d, given, defencePoints: 10 })).toBe(95);
    // settings from before the line existed are out of what they were
    const { defencePoints: _p, ...old } = d;
    void _p;
    expect(maxPointsFor(old as AssignmentSettings)).toBe(100);
    expect(maxPointsFor({ ...d, defencePoints: -5 })).toBe(100);
    expect(maxPointsFor({ ...d, defencePoints: NaN })).toBe(100);
  });

  it('the defence line is the instructor\'s judgement, never a check (invariant 5)', () => {
    const settings = { ...defaultSettings(), defencePoints: 15 };
    const sim = sheet();
    sim.do({ type: 'defence.recorded', prompt: 'Why a page?', outcome: 'could-not' }, 'instructor');
    const checks = runChecks(sim.state, sim.state.tip, settings);
    expect(checks.map((c) => c.id)).toEqual(CHECKS.map((c) => c.id));
    expect(checks.reduce((a, c) => a + c.points, 0)).toBe(maxPointsFor(settings) - 15);
    // what was recorded in person moves no check either way
    expect(checks.map((c) => c.pass)).toEqual(runChecks(replay(sim.events, sim.events.length - 1), 'trunk', settings).map((c) => c.pass));
  });
});
