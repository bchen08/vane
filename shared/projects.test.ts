/**
 * Grove — project types (CLAUDE.md §4.6), pinned as black-box properties.
 * An app is sketched in screens. A command-line tool, a library, a job, a change to existing code and
 * a coding problem are sketched in uses (commands, calls, steps, places, cases), each with examples and
 * what goes wrong — on a coding problem, what each case should give and the mistake it would catch.
 * The project is planted with the tree; checks, spec, exports, the offline agent and the dry-run
 * agent all follow it. A coding problem also words the earlier pages its own way; that is pinned at the end.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, CardKind, GroveEvent, GroveEventBody, NewCard, ProjectType, Spec, SpecFeature, SpecLine, SpecUse, StageId, TreeState, Wire } from './types';
import { PROJECT_TYPES } from './types';
import { SAY_IT_ON_THE_LINE, apply, emptyTree, replay, validate } from './reducer';
import { CHECKS, runChecks } from './checks';
import { KIND_PROMPTS, checkLabel, featureWords, kindLabel, kindPrompt, kindsForStage, projectDef, specHeading, stageDef } from './stages';
import { decisions, summarize } from './ledger';
import { hasOwn } from './view';
import { compileSpec, specHash, specLines, specMarkdown, usesMarkdown } from './spec';
import { dryRunQuestions } from './dryrun';
import { skepticOffline, sketchOffline, useTextFor } from './offline';
import { agentsMarkdown, exportFiles } from './exporters/index';
import { sketchFileName } from './exporters/speckit';

type Other = Exclude<ProjectType, 'app'>;
const OTHERS: Other[] = ['cli', 'library', 'data', 'extension', 'problem'];

class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('p1');
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${actor} ${body.type}: ${why}`);
    return this.force(body, actor);
  }
  /** Apply without validating — only for what an older record can hold and a new request cannot (a scribe's pencil mark). */
  force(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 'p1', seq, at: new Date(Date.UTC(2026, 11, 2, 9, 0, seq)).toISOString(), actor, body,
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
  /**
   * A pencil mark. The default is the scribe's — retired: a mark of the student's own talk, written down in
   * pencil on a record made before speaking became writing. No request can add one now, so it is forced in the
   * way an old record holds it; it is still pencil, and still never reaches the spec until it is inked.
   */
  pencil(id: string, stage: StageId, kind: NewCard['kind'], text: string, role: 'scribe' | 'skeptic' | 'sketcher' = 'scribe', extra: Partial<NewCard> = {}): void {
    const body: GroveEventBody = { type: 'card.pencilled', card: { id, stage, kind, text, ...extra }, role };
    if (role === 'scribe') this.force(body, 'ai');
    else this.do(body, 'ai');
  }
}

function planted(project?: ProjectType, title = 'Bike shed rota'): Sim {
  const sim = new Sim();
  sim.do({ type: 'tree.planted', title, trunkId: 'trunk', ...(project ? { project } : {}) }, 'system');
  return sim;
}

const wire3: Wire = {
  device: 'phone',
  els: [{ id: 'e1', type: 'heading', label: 'Tonight' }, { id: 'e2', type: 'list', label: 'The week' }, { id: 'e3', type: 'button', label: 'Swap' }],
};

/** What each project calls its uses, a believable pair of them, and the sentences that differ from one project to the next. */
const WORDS: Record<Other, {
  one: string; many: string; section: string; verb: string; exampleLabel: string; guardLabel: string;
  uses: [string, string]; labels: [string, string, string];
  /** What a child with nothing to hang under is told. */
  orphanExample: string;
  /** How the detail of "every feature is covered" reads at one of two, and at two of two. */
  covered: [string, string];
  /** How the detail of "every use has an example" reads at one of two, and at two of two. */
  exampled: [string, string];
  /** Where every use needs a guard: the detail at none, one and two of two. */
  guarded?: [string, string, string];
  /** The Hand off page: the check, its detail with nothing there, the spec's heading, what the skeptic asks, and talk the scribe files as data then a rule. */
  dataCheck: string; dataNone: string; dataHeading: string; dataProbe: string;
  /** How the spec says what a use covers, and what it says of a use with no example. */
  covers: string; noExample: RegExp;
  /** What AGENTS.md tells a coding agent not to add. */
  doNotAdd: string;
  /** The first line the offline sketcher pencils for “See whose turn it is tonight”. */
  sketched: string;
}> = {
  cli: {
    one: 'command', many: 'commands', section: 'Commands', verb: 'write a command', exampleLabel: 'For example', guardLabel: 'Goes wrong when',
    uses: ['rota tonight', 'rota swap <name>'],
    labels: ['Every feature has a command', 'One command marked as the first one someone runs', 'Every command has an example'],
    orphanExample: 'An example belongs under a command.',
    covered: ['1 of 2 features has a command', '2 of 2 features have a command'],
    exampled: ['1 of 2 commands has an example', '2 of 2 commands have an example'],
    dataCheck: 'What it reads, writes or keeps is named', dataNone: 'Nothing yet about what it reads, writes or keeps',
    dataHeading: 'What it reads, writes or keeps', dataProbe: 'What does it read, write or have to keep?',
    covers: 'Covers', noExample: /No example written yet/,
    doNotAdd: 'Do not add features, commands, settings or data',
    sketched: 'bike-shed-rota see <whose-turn>',
  },
  library: {
    one: 'call', many: 'calls', section: 'Calls', verb: 'write a call', exampleLabel: 'For example', guardLabel: 'Fails when',
    uses: ['whoseTurn(date)', 'swapTurns(a, b)'],
    labels: ['Every feature has a call', 'Every call has an example', 'Every call says how it can fail'],
    orphanExample: 'An example belongs under a call.',
    covered: ['1 of 2 features has a call', '2 of 2 features have a call'],
    exampled: ['1 of 2 calls has an example', '2 of 2 calls have an example'],
    guarded: ['0 of 2 calls say how it can fail', '1 of 2 calls says how it can fail', '2 of 2 calls say how it can fail'],
    dataCheck: 'What it reads, writes or keeps is named', dataNone: 'Nothing yet about what it reads, writes or keeps',
    dataHeading: 'What it reads, writes or keeps', dataProbe: 'What does it read, write or have to keep?',
    covers: 'Covers', noExample: /No example written yet/,
    doNotAdd: 'Do not add features, calls, settings or data',
    sketched: 'seeWhoseTurn(…)',
  },
  data: {
    one: 'step', many: 'steps', section: 'Steps', verb: 'name a step', exampleLabel: 'For example', guardLabel: 'Goes wrong when',
    uses: ['Load the rota sheet', 'Work out tonight'],
    labels: ['Every feature has a step', 'One step marked as where a run starts', 'Every step shows an example'],
    orphanExample: 'An example belongs under a step.',
    covered: ['1 of 2 features has a step', '2 of 2 features have a step'],
    exampled: ['1 of 2 steps shows an example', '2 of 2 steps show an example'],
    dataCheck: 'What it reads, writes or keeps is named', dataNone: 'Nothing yet about what it reads, writes or keeps',
    dataHeading: 'What it reads, writes or keeps', dataProbe: 'What does it read, write or have to keep?',
    covers: 'Covers', noExample: /No example written yet/,
    doNotAdd: 'Do not add features, steps, settings or data',
    sketched: 'See whose turn',
  },
  extension: {
    one: 'place', many: 'places', section: 'Where it plugs in', verb: 'name a place', exampleLabel: 'What changes', guardLabel: 'Must not break',
    uses: ['server/routes/rota.ts', 'web/src/RotaPage.tsx'],
    labels: ['Every feature lands somewhere in the code', 'Every place says what changes there', 'Something that must not break is named'],
    orphanExample: 'A "what changes" belongs under a place.',
    covered: ['1 of 2 features lands somewhere in the code', '2 of 2 features land somewhere in the code'],
    exampled: ['1 of 2 places says what changes there', '2 of 2 places say what changes there'],
    dataCheck: 'What it reads, writes or keeps is named', dataNone: 'Nothing yet about what it reads, writes or keeps',
    dataHeading: 'What it reads, writes or keeps', dataProbe: 'What does it read, write or have to keep?',
    covers: 'Covers', noExample: /Nothing written yet under “what changes”/,
    doNotAdd: 'Do not add features, places, settings or data',
    sketched: 'Where “See whose turn” plugs in',
  },
  // A coding problem: a use is a case — an input to try. What it should give is its example; the mistake it
  // would catch is its guard; a feature is a step. The same fixture is used as for the others (the words are the point).
  problem: {
    one: 'case', many: 'cases', section: 'Cases', verb: 'write a case', exampleLabel: 'Should give', guardLabel: 'Would catch',
    uses: ['[2, 7, 11, 15] and 9', '[3, 3] and 6'],
    labels: ['Every step is tried by a case', 'Every case says what should come back', 'Every case says what mistake it would catch'],
    orphanExample: 'A "should give" belongs under a case.',
    covered: ['1 of 2 steps is tried by a case', '2 of 2 steps are tried by a case'],
    exampled: ['1 of 2 cases says what should come back', '2 of 2 cases say what should come back'],
    guarded: ['0 of 2 cases say what mistake it would catch', '1 of 2 cases says what mistake it would catch', '2 of 2 cases say what mistake it would catch'],
    dataCheck: 'What it keeps while it runs is named', dataNone: 'Nothing yet about what it keeps while it runs',
    dataHeading: 'What it keeps while it runs', dataProbe: 'What does it keep while it runs?',
    covers: 'Tries', noExample: /Nothing written yet under “should give”/,
    doNotAdd: 'Do not add steps, parameters, options or behaviour',
    sketched: 'An input that makes “See whose turn it is tonight” matter',
  },
};

/** Two features on the Shape page, nothing on the Sketch page yet. */
function shaped(project: ProjectType): Sim {
  const sim = planted(project);
  sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
  sim.write('d1', 4, 'done', 'Exactly one name is shown for tonight', { parentId: 'f1' });
  sim.write('f2', 4, 'feature', 'Swap a turn with someone');
  sim.write('d2', 4, 'done', 'Both names change places within 1 second', { parentId: 'f2' });
  return sim;
}

const stage5 = (s: TreeState) => Object.fromEntries(runChecks(s, s.tip).filter((c) => c.stage === 5).map((c) => [c.id, c]));

// ───────────────────────── the project is planted with the tree ─────────────────────────
describe('the project type lives on the tree', () => {
  it('is set when the tree is planted, and a tree planted without one is an app', () => {
    expect(emptyTree('x').project).toBe('app');
    expect(planted().state.project).toBe('app');
    for (const p of PROJECT_TYPES) {
      const sim = planted(p);
      expect(sim.state.project).toBe(p);
      expect(replay(sim.events).project).toBe(p);
      expect(replay(sim.events, 1)).toEqual(sim.state);
    }
  });

  it('an unknown project is refused', () => {
    const sim = new Sim();
    for (const bad of ['game', '', 'APP', 7, null, {}] as unknown[]) {
      expect(sim.why({ type: 'tree.planted', title: 'T', trunkId: 'trunk', project: bad as ProjectType }, 'system'), String(bad)).not.toBeNull();
    }
    expect(sim.why({ type: 'tree.planted', title: 'T', trunkId: 'trunk', project: 'cli' }, 'system')).toBeNull();
    expect(sim.why({ type: 'tree.planted', title: 'T', trunkId: 'trunk' }, 'system')).toBeNull();
  });

  it('nothing a student can send changes it afterwards', () => {
    const sim = planted('cli');
    sim.do({ type: 'tree.titled', title: 'Renamed' });
    sim.write('o1', 1, 'observation', 'Something noticed');
    expect(sim.why({ type: 'tree.planted', title: 'Again', trunkId: 't2', project: 'app' }, 'system')).not.toBeNull();
    expect(sim.state.project).toBe('cli');
  });
});

// ───────────────────────── an app is as it was ─────────────────────────
describe('app — screens, and nothing else, on the Sketch page', () => {
  it('use, example and guard are refused, from the student and from the agent', () => {
    const sim = shaped('app');
    sim.write('sc', 5, 'screen', 'Tonight', { wire: wire3, shows: ['f1'], isStart: true });
    const tries: NewCard[] = [
      { id: 'u1', stage: 5, kind: 'use', text: 'rota tonight' },
      { id: 'x1', stage: 5, kind: 'example', text: 'An example', parentId: 'sc' },
      { id: 'g1', stage: 5, kind: 'guard', text: 'A guard', parentId: 'sc' },
    ];
    for (const card of tries) {
      expect(sim.why({ type: 'card.written', card }), card.kind).toBe('An app is sketched in screens.');
      expect(sim.why({ type: 'card.pencilled', card, role: 'sketcher' }, 'ai'), card.kind).toBe('An app is sketched in screens.');
    }
  });

  it('keeps its labels, its details, its Screens section and an empty list of uses', () => {
    const sim = shaped('app');
    expect(kindsForStage(5, 'app')).toEqual(['screen']);
    expect(runChecks(sim.state, sim.state.tip).map((c) => c.label)).toEqual(CHECKS.map((c) => c.label));
    let c = stage5(sim.state);
    expect(c['s5.every-feature-shown'].detail).toBe('No screens yet');
    expect(c['s5.start'].detail).toBe('No screens yet');
    expect(c['s5.screens-real'].detail).toBe('No screens yet');
    sim.write('sc', 5, 'screen', 'Tonight', { wire: wire3, shows: ['f1'], isStart: true });
    c = stage5(sim.state);
    expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, detail: '1 of 2 features shows up on a screen' });
    expect(c['s5.start']).toMatchObject({ pass: true, detail: '“Tonight” is the start' });
    expect(c['s5.screens-real']).toMatchObject({ pass: true, detail: '1 of 1 screen has three parts or more' });
    expect(runChecks(sim.state, sim.state.tip).find((r) => r.id === 's6.data')).toMatchObject({ label: 'What the app remembers is named', detail: 'Nothing yet about what the app remembers' });
    sim.write('da', 6, 'data', 'The rota: one name per night');
    expect(runChecks(sim.state, sim.state.tip).find((r) => r.id === 's6.data')?.detail).toBe('One thing the app remembers');

    const spec = compileSpec(sim.state);
    expect(spec.project).toBe('app');
    expect(spec.uses).toEqual([]);
    expect(spec.screens.map((x) => x.id)).toEqual(['sc']);
    expect(spec.features.map((f) => [f.screenIds, f.useIds])).toEqual([[['sc'], []], [[], []]]);
    const md = specMarkdown(spec);
    expect(md).toContain('## Screens');
    expect(md).toContain('## What it remembers');
    expect(md).toContain('Shown on: Tonight');
    expect(usesMarkdown(spec)).toBe('');
  });

  it('the offline agent still sketches screens', () => {
    const sim = shaped('app');
    const drawn = sketchOffline(sim.state, sim.state.tip);
    expect(drawn.length).toBeGreaterThanOrEqual(1);
    for (const c of drawn) {
      expect(c.kind).toBe('screen');
      expect(c.wire?.els.length).toBeGreaterThanOrEqual(3);
    }
  });
});

// ───────────────────────── every other project ─────────────────────────
for (const project of OTHERS) {
  const W = WORDS[project];
  const def = projectDef(project);

  describe(`${project} — uses instead of screens`, () => {
    it('a screen is refused, in the project\'s words, from the student and from the agent', () => {
      const sim = shaped(project);
      const card: NewCard = { id: 'sc', stage: 5, kind: 'screen', text: 'Tonight', wire: wire3 };
      const expected = `This sheet has no screens — ${W.verb} instead.`;
      expect(sim.why({ type: 'card.written', card })).toBe(expected);
      expect(sim.why({ type: 'card.pencilled', card, role: 'sketcher' }, 'ai')).toBe(expected);
    });

    it('a use is accepted; an example and a guard need a use to hang under', () => {
      const sim = shaped(project);
      expect(sim.why({ type: 'card.written', card: { id: 'u1', stage: 5, kind: 'use', text: W.uses[0], shows: ['f1'] } })).toBeNull();
      expect(sim.why({ type: 'card.pencilled', card: { id: 'u9', stage: 5, kind: 'use', text: W.uses[1] }, role: 'sketcher' }, 'ai')).toBeNull();
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      for (const kind of ['example', 'guard'] as const) {
        const orphan = sim.why({ type: 'card.written', card: { id: 'n1', stage: 5, kind, text: 'On its own' } });
        expect(orphan, kind).toMatch(new RegExp(`belongs under a ${W.one}\\.$`));
        // a feature, or a mark that is not there, is not a use
        expect(sim.why({ type: 'card.written', card: { id: 'n1', stage: 5, kind, text: 'Under a feature', parentId: 'f1' } }), kind).toBe(orphan);
        expect(sim.why({ type: 'card.written', card: { id: 'n1', stage: 5, kind, text: 'Under nothing', parentId: 'nope' } }), kind).toBe(orphan);
        expect(sim.why({ type: 'card.pencilled', card: { id: 'n1', stage: 5, kind, text: 'Pencilled on its own' }, role: 'scribe' }, 'ai'), kind).toBe(orphan);
        expect(sim.why({ type: 'card.written', card: { id: 'n1', stage: 5, kind, text: 'Under the use', parentId: 'u1' } }), kind).toBeNull();
      }
      expect(sim.why({ type: 'card.written', card: { id: 'n1', stage: 5, kind: 'example', text: 'x' } })).toBe(W.orphanExample);
      // rubbing out the use takes what hangs under it out of reach
      sim.write('x1', 5, 'example', 'An example', { parentId: 'u1' });
      sim.do({ type: 'card.erased', cardId: 'u1' });
      expect(sim.why({ type: 'card.written', card: { id: 'n2', stage: 5, kind: 'guard', text: 'Too late', parentId: 'u1' } })).not.toBeNull();
      expect(compileSpec(sim.state).uses).toEqual([]);
    });

    it('only one use is the start on a line', () => {
      const sim = shaped(project);
      sim.write('u1', 5, 'use', W.uses[0], { isStart: true });
      sim.write('u2', 5, 'use', W.uses[1], { isStart: true });
      expect([sim.state.cards.u1.isStart, sim.state.cards.u2.isStart]).toEqual([false, true]);
      sim.do({ type: 'card.edited', cardId: 'u1', isStart: true });
      expect([sim.state.cards.u1.isStart, sim.state.cards.u2.isStart]).toEqual([true, false]);
      expect(replay(sim.events)).toEqual(sim.state);
    });

    it('the three Sketch checks carry the project\'s labels and pass or fail by its rules', () => {
      const sim = shaped(project);
      const labels = runChecks(sim.state, sim.state.tip).filter((c) => c.stage === 5).map((c) => c.label);
      expect(labels).toEqual(W.labels);
      expect(labels).toEqual(['s5.every-feature-shown', 's5.start', 's5.screens-real'].map((id) => checkLabel(id, project)));
      // same ids, same points, same order as an app's — only the words and the rules differ
      expect(runChecks(sim.state, sim.state.tip).map((c) => [c.id, c.points])).toEqual(CHECKS.map((c) => [c.id, c.defaultPoints]));
      expect(runChecks(sim.state, sim.state.tip).find((c) => c.id === 's6.data')).toMatchObject({
        label: W.dataCheck, pass: false, detail: W.dataNone,
      });

      // nothing on the page: all three fail, and say so in the project's nouns
      let c = stage5(sim.state);
      expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, detail: `No ${W.many} yet` });
      expect(c['s5.start'].pass).toBe(false);
      expect(c['s5.screens-real'].pass).toBe(false);
      if (def.sketch.rules.real !== 'some-guard') expect(c['s5.screens-real'].detail).toBe(`No ${W.many} yet`);
      expect(c['s5.start'].detail).toBe(`No ${W.many} yet`);

      // slot A — covered: pencil does not count, a use that covers one of two features is not enough
      sim.pencil('up', 5, 'use', 'A pencilled one', 'sketcher', { shows: ['f1', 'f2'] });
      expect(stage5(sim.state)['s5.every-feature-shown'].pass).toBe(false);
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      c = stage5(sim.state);
      expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, cardIds: ['f2'] });
      expect(c['s5.every-feature-shown'].detail).toBe(W.covered[0]);
      sim.write('u2', 5, 'use', W.uses[1], { shows: ['f2'] });
      c = stage5(sim.state);
      expect(c['s5.every-feature-shown']).toMatchObject({ pass: true });
      expect(c['s5.every-feature-shown'].detail).toBe(W.covered[1]);

      // slots B and C, by the project's rules
      const { start, real } = def.sketch.rules;
      const example = (c2: Record<string, { pass: boolean; detail: string; cardIds?: string[] }>, id: string) => c2[id];
      if (start === 'one-start') {
        expect(def.sketch.hasStart).toBe(true);
        expect(c['s5.start']).toMatchObject({ pass: false });
        expect(c['s5.start'].detail).toMatch(new RegExp(`^No ${W.one} is marked as `));
        sim.do({ type: 'card.edited', cardId: 'u1', isStart: true });
        c = stage5(sim.state);
        expect(c['s5.start']).toMatchObject({ pass: true, cardIds: ['u1'] });
        expect(c['s5.start'].detail).toBe(project === 'cli' ? `“${W.uses[0]}” runs first` : `A run starts at “${W.uses[0]}”`);
      } else {
        expect(start).toBe('every-example');
        expect(def.sketch.hasStart).toBe(false);
        // a project with no start ignores isStart altogether
        sim.do({ type: 'card.edited', cardId: 'u1', isStart: true });
        expect(stage5(sim.state)['s5.start'].pass).toBe(false);
      }

      const exampleSlot = start === 'every-example' ? 's5.start' : 's5.screens-real';
      expect(example(stage5(sim.state), exampleSlot)).toMatchObject({ pass: false, cardIds: ['u1', 'u2'] });
      sim.pencil('xp', 5, 'example', 'A pencilled example', 'scribe', { parentId: 'u2' });
      sim.write('x1', 5, 'example', 'An example under the first', { parentId: 'u1' });
      c = stage5(sim.state);
      expect(c[exampleSlot]).toMatchObject({ pass: false, cardIds: ['u2'] });
      expect(c[exampleSlot].detail).toBe(W.exampled[0]);
      sim.write('x2', 5, 'example', 'An example under the second', { parentId: 'u2' });
      c = stage5(sim.state);
      expect(c[exampleSlot]).toMatchObject({ pass: true });
      expect(c[exampleSlot].detail).toBe(W.exampled[1]);

      if (real === 'every-guard') {
        const guarded = W.guarded as [string, string, string];
        expect(c['s5.screens-real']).toMatchObject({ pass: false, detail: guarded[0], cardIds: ['u1', 'u2'] });
        sim.write('g1', 5, 'guard', 'The date is not on the rota', { parentId: 'u1' });
        expect(stage5(sim.state)['s5.screens-real']).toMatchObject({ pass: false, detail: guarded[1], cardIds: ['u2'] });
        sim.write('g2', 5, 'guard', 'Either name is not on the rota', { parentId: 'u2' });
        expect(stage5(sim.state)['s5.screens-real']).toMatchObject({ pass: true, detail: guarded[2] });
      } else if (real === 'some-guard') {
        expect(c['s5.screens-real']).toMatchObject({ pass: false, detail: 'Nothing named yet that must not break' });
        sim.pencil('gp', 5, 'guard', 'A pencilled guard', 'scribe', { parentId: 'u1' }); // only the scribe may pencil a child kind (§4.7)
        expect(stage5(sim.state)['s5.screens-real'].pass).toBe(false);
        sim.write('g1', 5, 'guard', 'The existing week view', { parentId: 'u1' });
        expect(stage5(sim.state)['s5.screens-real']).toMatchObject({ pass: true, detail: 'One thing named that must not break' });
      } else {
        expect(real).toBe('every-example');
        expect(c['s5.screens-real'].pass).toBe(true); // the example slot, already met — a guard is welcome but not asked for
      }
      expect(Object.values(stage5(sim.state)).every((r) => r.pass)).toBe(true);
      // rubbing out an example takes the check back
      sim.do({ type: 'card.erased', cardId: 'x2' });
      expect(stage5(sim.state)[exampleSlot].pass).toBe(false);
    });

    /** A finished Sketch page: two uses covering both features, examples, a guard, a start, pencil and a cut branch beside them. */
    function sketched(): Sim {
      const sim = shaped(project);
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1', 'gone'], isStart: true });
      sim.write('x1', 5, 'example', 'EXAMPLE_ONE what goes in and what comes back', { parentId: 'u1' });
      sim.write('g1', 5, 'guard', 'GUARD_ONE what happens when it goes wrong', { parentId: 'u1' });
      sim.write('u2', 5, 'use', W.uses[1], { shows: ['f2'] });
      sim.write('x2', 5, 'example', 'EXAMPLE_TWO another one', { parentId: 'u2' });
      sim.write('g2', 5, 'guard', 'GUARD_TWO the other failure', { parentId: 'u2' });
      sim.pencil('up', 5, 'use', 'PENCIL_USE never inked', 'sketcher', { shows: ['f1'] });
      sim.write('xu', 5, 'example', 'UNDER_PENCIL an example under a pencilled use', { parentId: 'up' });
      sim.pencil('xp', 5, 'example', 'PENCIL_EXAMPLE never inked', 'scribe', { parentId: 'u1' });
      sim.write('gs', 5, 'guard', 'STRUCK_GUARD written then rubbed out', { parentId: 'u1' });
      sim.do({ type: 'card.erased', cardId: 'gs' });
      sim.write('da', 6, 'data', 'DATA_LINE the rota: one name per night');
      // a second way to sketch it, then cut
      sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 5, newBranchId: 'alt', name: 'CUT_NAME another sketch', splitBranchId: 'main', splitName: 'First sketch' });
      sim.write('uc', 5, 'use', 'CUT_USE on the cut branch', { shows: ['f1'] });
      sim.do({ type: 'branch.pruned', branchId: 'alt', reason: 'CUT_REASON it did the same thing twice' });
      return sim;
    }
    const LEAKS = ['PENCIL_USE', 'UNDER_PENCIL', 'PENCIL_EXAMPLE', 'STRUCK_GUARD', 'CUT_USE'];

    it('compileSpec fills uses — ink on the living line only — and leaves screens empty', () => {
      const sim = sketched();
      expect(sim.state.tip).toBe('main');
      const spec = compileSpec(sim.state);
      expect(spec.project).toBe(project);
      expect(spec.screens).toEqual([]);
      expect(spec.uses.map((u) => u.id)).toEqual(['u1', 'u2']);
      expect(spec.uses[0]).toMatchObject({
        id: 'u1', name: { text: W.uses[0], cardId: 'u1', tick: false, reworded: false },
        shows: ['f1'],                               // a feature that is not on the page is dropped
        isStart: def.sketch.hasStart,                // a project with no start never says which comes first
      });
      expect(spec.uses[0].examples.map((l) => l.cardId)).toEqual(['x1']);
      expect(spec.uses[0].guards.map((l) => l.cardId)).toEqual(['g1']);
      expect(spec.uses[1]).toMatchObject({ id: 'u2', shows: ['f2'], isStart: false });
      expect(spec.features.map((f) => [f.id, f.useIds, f.screenIds])).toEqual([['f1', ['u1'], []], ['f2', ['u2'], []]]);
      const ids = specLines(spec).map((l) => l.cardId);
      for (const id of ['u1', 'x1', 'g1', 'u2', 'x2', 'g2']) expect(ids).toContain(id);
      for (const id of ['up', 'xu', 'xp', 'gs', 'uc']) expect(ids).not.toContain(id);
      expect(spec.inkCount).toBe(ids.length);
      const json = JSON.stringify(spec);
      for (const bad of LEAKS) expect(json).not.toContain(bad);
      expect(specHash(spec)).toBe(specHash(compileSpec(replay(sim.events))));
      // a ticked use keeps its tick in the spec
      sim.do({ type: 'card.inked', cardId: 'up', holdMs: 620 });
      const after = compileSpec(sim.state);
      expect(after.uses.find((u) => u.id === 'up')?.name).toMatchObject({ tick: true });
      expect(after.uses.find((u) => u.id === 'up')?.examples.map((l) => l.cardId)).toEqual(['xu']);
      expect(after.tickCount).toBe(1);
    });

    it('specMarkdown prints them under the project\'s heading, in the project\'s words', () => {
      const sim = sketched();
      const spec = compileSpec(sim.state);
      for (const ticks of [false, true]) {
        const md = specMarkdown(spec, { ticks });
        expect(md).toContain(`## ${W.section}\n`);
        expect(md).toContain(`## ${def.sketch.section}\n`);
        expect(md).not.toContain('## Screens');
        expect(md).toContain(`## ${W.dataHeading}\n`);
        expect(md).not.toContain('## What it remembers');
        expect(md).toContain(`${W.exampleLabel}:\n\n- EXAMPLE_ONE`);
        expect(md).toContain(`${W.guardLabel}:\n\n- GUARD_ONE`);
        expect(md).toContain(`${W.covers}: 1. See whose turn it is tonight`);
        expect(md).toContain(`${W.one.charAt(0).toUpperCase()}${W.one.slice(1)}: ${W.uses[0]}`);
        // which one is the start, where the project has one
        const heading = md.split('\n').find((l) => l.startsWith(`### ${W.uses[0]}`));
        expect(heading).toBe(def.sketch.hasStart ? `### ${W.uses[0]} (${def.sketch.startSet})` : `### ${W.uses[0]}`);
        expect(md.split('\n').find((l) => l.startsWith(`### ${W.uses[1]}`))).toBe(`### ${W.uses[1]}`);
        for (const bad of [...LEAKS, 'CUT_NAME', 'CUT_REASON']) expect(md, bad).not.toContain(bad);
      }
      expect(usesMarkdown(spec, { level: 2 })).toContain(`## ${W.uses[0]}`);
      // a use with no example says so, in the project's words
      const bare = shaped(project);
      bare.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      expect(usesMarkdown(compileSpec(bare.state))).toMatch(W.noExample);
      // nothing on the Sketch page: no heading at all
      expect(specMarkdown(compileSpec(shaped(project).state))).not.toContain(`## ${W.section}`);
    });

    it('uses, examples and guards are the student\'s decisions', () => {
      const sim = sketched();
      const ds = decisions(sim.state);
      const kinds = Object.fromEntries(ds.map((d) => [d.id, d.kind]));
      expect(kinds).toMatchObject({ u1: 'use', x1: 'example', g1: 'guard', u2: 'use', x2: 'example', g2: 'guard' });
      for (const id of ['up', 'xp', 'gs', 'uc']) expect(id in kinds, id).toBe(false);
      expect(ds.filter((d) => d.kind === 'prune')).toHaveLength(1);
    });

    it('every agent-facing export prints the uses where an app\'s would print screens', () => {
      const sim = sketched();
      const file = `${W.section.toLowerCase().replace(/ /g, '-')}.md`;
      const speckit = exportFiles('speckit', sim.state, sim.events);
      expect(Object.keys(speckit)).toContain(`specs/001-bike-shed-rota/${file}`);
      expect(Object.keys(speckit).some((n) => n.endsWith('screens.md'))).toBe(false);
      expect(speckit[`specs/001-bike-shed-rota/${file}`]).toContain(`# ${W.section}: Bike shed rota`);
      expect(speckit[`specs/001-bike-shed-rota/${file}`]).toContain('EXAMPLE_ONE');
      expect(speckit['specs/001-bike-shed-rota/spec.md']).toContain('GUARD_ONE');
      expect(speckit['README.md']).toContain(file);
      expect(speckit['AGENTS.md']).toContain(file);
      expect(speckit['AGENTS.md']).toContain(W.doNotAdd);
      // only a coding problem's cases are tests, and only there does AGENTS.md say so
      expect(/is a test the code must pass/.test(speckit['AGENTS.md'])).toBe(project === 'problem');

      const kiro = exportFiles('kiro', sim.state, sim.events);
      const design = kiro['.kiro/specs/bike-shed-rota/design.md'];
      expect(design).toContain(`### ${W.uses[0]}`);
      expect(design).toContain('EXAMPLE_TWO');
      expect(design).toContain('GUARD_TWO');
      expect(kiro['.kiro/specs/bike-shed-rota/tasks.md']).toContain(`${W.one.charAt(0).toUpperCase()}${W.one.slice(1)}: ${W.uses[1]}`);

      const markdown = exportFiles('markdown', sim.state, sim.events);
      expect(markdown['SPEC.md']).toContain(`## ${W.section}`);
      expect(markdown['SPEC.md']).toBe(specMarkdown(compileSpec(sim.state)));

      for (const target of ['speckit', 'kiro', 'figma', 'markdown'] as const) {
        const files = exportFiles(target, sim.state, sim.events);
        expect(Object.keys(files)).toEqual(expect.arrayContaining(['DECISIONS.md', 'grove-provenance.json', 'AGENTS.md']));
        const prov = JSON.parse(files['grove-provenance.json']) as { project: string; lines: { cardId: string; kind: string; whose: string }[] };
        expect(prov.project).toBe(project);
        expect(prov.lines.find((l) => l.cardId === 'u1')).toMatchObject({ kind: 'use', whose: 'student' });
        expect(prov.lines.find((l) => l.cardId === 'g2')).toMatchObject({ kind: 'guard', whose: 'student' });
        expect(files['DECISIONS.md']).toContain(`Project type: ${def.name.charAt(0).toLowerCase()}${def.name.slice(1)}.`);
        expect(files['DECISIONS.md']).toContain('CUT_REASON');
        for (const [name, body] of Object.entries(files)) {
          for (const bad of LEAKS) {
            // what the student inked under a pencilled use is their own decision, so the decision record
            // lists it — without the pencilled use it hangs from — but it is in no spec file
            if (bad === 'UNDER_PENCIL' && name === 'DECISIONS.md') continue;
            expect(body, `${target}:${name} leaks ${bad}`).not.toContain(bad);
          }
          if (name === 'DECISIONS.md' || name === 'grove-provenance.json') continue;
          expect(body, `${target}:${name}`).not.toContain('CUT_NAME');
          expect(body, `${target}:${name}`).not.toContain('CUT_REASON');
        }
      }
    });

    it('the Figma export has no screens to ship: the spec, the decisions, the provenance and a note saying so', () => {
      const sim = sketched();
      const fig = exportFiles('figma', sim.state, sim.events);
      expect(Object.keys(fig).sort()).toEqual(['AGENTS.md', 'DECISIONS.md', 'grove-figma/README.md', 'grove-figma/SPEC.md', 'grove-provenance.json']);
      expect(fig['grove-figma/SPEC.md']).toBe(specMarkdown(compileSpec(sim.state)));
      expect(fig['grove-figma/README.md']).toMatch(/has no screens/);
      expect(fig['AGENTS.md']).toMatch(/no screens/);
    });

    it('the dry-run agent asks what this kind of project leaves to guess — five at most, the same every time', () => {
      const sim = shaped(project);
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      sim.write('x1', 5, 'example', 'An example', { parentId: 'u1' });
      sim.write('u2', 5, 'use', W.uses[1], { shows: ['f2'] });
      sim.write('x2', 5, 'example', 'Another example', { parentId: 'u2' });
      const spec = compileSpec(sim.state);
      const qs = dryRunQuestions(spec);
      expect(qs.length).toBeGreaterThan(0);
      expect(qs.length).toBeLessThanOrEqual(5);
      expect(dryRunQuestions(spec)).toEqual(qs);
      const text = qs.map((q) => q.text).join('\n');
      for (const q of qs) {
        expect(q.text.includes('?')).toBe(true);
        if (q.aboutCardId) expect(specLines(spec).some((l) => l.cardId === q.aboutCardId) || spec.features.some((f) => f.id === q.aboutCardId)).toBe(true);
      }
      // none of an app's questions
      expect(text).not.toMatch(/web app|phone app|screen/i);
      const expected: Record<Other, RegExp[]> = {
        cli: [/^Which language should this be written in\?$/m, /^Where does its input come from — arguments, a file, or standard input\?$/m, /^Which command does someone run first\?$/m, /^What exit code does “rota tonight” give when it fails\?$/m],
        library: [/^Which language is this library for\?$/m, /kept between calls/, /^What does “whoseTurn\(date\)” return or raise when it fails\?$/m],
        data: [/^Where do the inputs come from — a file, a database, or another service\?$/m, /fails half-way/, /What starts a run/],
        extension: [/^Which files may I change\?$/m, /^How do I run the existing tests\?$/m, /^What must keep working after this change\?$/m],
        problem: [
          /^Which language should this be written in\?$/m,
          /^What should it return when no answer exists\?$/m,
          /^May it change the input in place, or must the input be left as it was\?$/m,
          /^How fast does it have to be\?$/m,
        ],
      };
      for (const re of expected[project]) expect(text, String(re)).toMatch(re);
      // the per-use question is pinned to the use it is about
      if (project === 'cli' || project === 'library') {
        expect(qs.filter((q) => /when it fails/.test(q.text)).map((q) => q.aboutCardId)).toEqual(['u1', 'u2']);
      }
    });

    // CLAUDE.md §4.7, "Questions that can be answered": one question at a time, about one named thing.
    it('the dry-run agent asks one thing at a time: the second half of a question waits for the first to be answered', () => {
      const sim = shaped(project);
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      sim.write('u2', 5, 'use', W.uses[1], { shows: [] });
      const one = (text: string): void => {
        expect(text.split('?').length - 1, text).toBe(1);
        expect(text, text).not.toMatch(/ and what| and how| — and |^Before I build/i);
      };
      // answer whatever it asks, in words that settle nothing else, until it has nothing left to ask
      let spec = compileSpec(sim.state);
      const asked: string[] = [];
      for (let round = 0; round < 12; round++) {
        const qs = dryRunQuestions(spec);
        if (qs.length === 0) break;
        expect(qs.length).toBeLessThanOrEqual(5);
        for (const q of qs) {
          one(q.text);
          expect(asked, q.text).not.toContain(q.text);
          asked.push(q.text);
        }
        spec = {
          ...spec,
          clarifications: [
            ...spec.clarifications,
            ...qs.map((q, i) => ({ q: { cardId: `q${asked.length}-${i}`, text: q.text, tick: false, reworded: false }, a: { cardId: `a${asked.length}-${i}`, text: 'Mine to settle, noted', tick: false, reworded: false }, askedBy: 'the agent' })),
          ],
        };
      }
      expect(dryRunQuestions(spec)).toEqual([]);
      // what used to be one question in two halves is now two, the more blocking half first
      const pairs: Record<Other, [string, string][]> = {
        cli: [['Which language should this be written in?', 'How does someone install and run it?'], ['Where does its input come from — arguments, a file, or standard input?', 'Does it keep anything between runs?']],
        library: [['Which language is this library for?', 'How does someone import it?']],
        data: [['Where do the inputs come from — a file, a database, or another service?', 'What format are the inputs in — CSV, JSON, a spreadsheet, or something else?']],
        extension: [['Which files may I change?', 'Which files must I leave alone?']],
        problem: [
          ['Which language should this be written in?', 'What is the function’s exact signature — name, parameters, return type?'],
          ['What should it return when no answer exists?', 'What should it do with input outside the stated limits?'],
          ['How fast does it have to be?', 'How much memory may it use?'],
        ],
      };
      const first = dryRunQuestions(compileSpec(sim.state)).map((q) => q.text);
      for (const [a, b] of pairs[project]) {
        expect(asked, a).toContain(a);
        expect(asked, b).toContain(b);
        expect(asked.indexOf(a), b).toBeLessThan(asked.indexOf(b));
        if (first.includes(a)) expect(first, b).not.toContain(b);
      }
    });

    it('the dry-run agent asks about a feature no use covers, and a "done when" nobody could check', () => {
      const line = (cardId: string, text: string): SpecLine => ({ cardId, text, tick: false, reworded: false });
      const spec = solid(project, {
        features: [
          { id: 'f1', n: 1, title: line('f1', 'See whose turn it is tonight'), doneWhen: [line('d1', 'It works well')], screenIds: [], useIds: ['u1'] },
          { id: 'f2', n: 2, title: line('f2', 'Swap a turn with someone'), doneWhen: [], screenIds: [], useIds: [] },
        ],
        uses: solid(project).uses.map((u) => (u.id === 'u2' ? { ...u, shows: [] } : u)),
      });
      const qs = dryRunQuestions(spec);
      expect(qs.map((q) => q.aboutCardId)).toEqual(['f1', 'f2', 'f2']);
      expect(qs[0].text).toBe('“See whose turn it is tonight” is done when “It works well”. What would I check for “well”?');
      expect(qs[1].text).toBe('What would I check to know “Swap a turn with someone” is done?');
      expect(qs[2].text).toMatch(project === 'extension' ? /No place is named for it\.$/ : new RegExp(`No ${W.one} covers it\\.$`));
    });

    it('the dry-run agent asks nothing of a spec that already answers it all', () => {
      expect(dryRunQuestions(solid(project))).toEqual([]);
      // and does not ask again what the student has answered on the sheet
      const thin = solid(project, { rules: [], data: [] });
      const first = dryRunQuestions(thin);
      expect(first.length).toBeGreaterThan(0);
      const answered: Spec = {
        ...thin,
        clarifications: first.map((q, i) => ({ q: { cardId: `q${i}`, text: q.text, tick: false, reworded: false }, a: { cardId: `a${i}`, text: 'Answered on the sheet in my own words', tick: false, reworded: false }, askedBy: 'the agent' })),
      };
      const again = dryRunQuestions(answered).map((q) => q.text);
      for (const q of first) expect(again).not.toContain(q.text);
    });

    it('what is said on the Sketch page is the student\'s own writing: in ink, no tick, theirs — and nothing writes it down for them', () => {
      const sim = shaped(project);
      expect(kindsForStage(5, project)).toEqual(['use', 'example', 'guard']);
      // said aloud, as the mic on the line writes it: the same event as typing, with the fact noted
      sim.write('us', 5, 'use', `${W.uses[0]} shows whose turn it is`, { shows: ['f1'], spoken: true });
      sim.write('xs', 5, 'example', 'Said in one breath', { parentId: 'us', spoken: true });
      expect(sim.state.cards.us).toMatchObject({ origin: 'student', state: 'ink', tick: false, reworded: false, spoken: true });
      expect(sim.state.cards.us.aiRole).toBeUndefined();
      expect(sim.state.cards.us.text).toBe(`${W.uses[0]} shows whose turn it is`);   // their words and their casing
      expect(hasOwn(sim.state, sim.state.tip, 5, 'use')).toBe(true);
      const ds = decisions(sim.state).filter((d) => d.id === 'us' || d.id === 'xs');
      expect(ds.map((d) => d.whose)).toEqual(['student', 'student']);
      expect(ds.every((d) => d.move === undefined)).toBe(true);
      expect(summarize(sim.state, sim.events)).toMatchObject({ takenFromAi: 0, spoken: 2, pencilOffered: 0 });
      // the scribe that once wrote talk down in pencil is retired: nothing but the student writes what they say
      expect(sim.why({ type: 'card.pencilled', card: { id: 'ux', stage: 5, kind: 'use', text: W.uses[1] }, role: 'scribe' }, 'ai')).toBe(SAY_IT_ON_THE_LINE);
    });

    it('the offline skeptic asks about what the Sketch page is missing — and only asks', () => {
      const sim = shaped(project);
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      const first = skepticOffline(sim.state, sim.state.tip, 5);
      expect(first.length).toBeGreaterThanOrEqual(2);
      expect(first.length).toBeLessThanOrEqual(3);
      for (const q of first) {
        expect(q).toMatchObject({ kind: 'question', stage: 5, qSource: 'skeptic' });
        expect(q.text.trim().endsWith('?')).toBe(true);
        expect(sim.why({ type: 'card.pencilled', card: q, role: 'skeptic' }, 'ai')).toBeNull();
      }
      // a use with no example is asked about, pinned to that use
      expect(first.find((q) => q.parentId === 'u1')?.text).toContain(`“${W.uses[0]}”`);
      // the feature nothing covers is named
      expect(first.some((q) => q.text.includes('“Swap a turn with someone”'))).toBe(true);
      expect(first.some((q) => q.text.includes('“See whose turn it is tonight”'))).toBe(false);
      expect(first.map((q) => q.text).join(' ')).not.toMatch(/screen/i);
      expect(skepticOffline(sim.state, sim.state.tip, 5).map((q) => q.text)).toEqual(first.map((q) => q.text));

      // once the page has it all, there is nothing left to ask about its shape
      sim.write('x1', 5, 'example', 'What goes in and what comes back, with the name Sam', { parentId: 'u1' });
      sim.write('g1', 5, 'guard', 'The rota is empty: it says nobody is on it', { parentId: 'u1' });
      sim.do({ type: 'card.edited', cardId: 'u1', shows: ['f1', 'f2'] });
      expect(skepticOffline(sim.state, sim.state.tip, 5)).toEqual([]);
      // and on the Hand off page it asks in the project's words
      expect(skepticOffline(sim.state, sim.state.tip, 6).map((q) => q.text)).toContain(W.dataProbe);
    });

    it('the offline sketcher pencils one or two uses for features nothing covers — no screens, no children', () => {
      const sim = shaped(project);
      const out = sketchOffline(sim.state, sim.state.tip);
      expect(out).toHaveLength(2);
      expect(out.map((c) => c.shows)).toEqual([['f1'], ['f2']]);
      for (const c of out) {
        expect(c).toMatchObject({ kind: 'use', stage: 5 });
        expect(c.wire).toBeUndefined();
        expect(c.parentId).toBeUndefined();
        expect(c.isStart).toBeUndefined();
        expect(c.text.trim().length).toBeGreaterThan(2);
        expect(sim.why({ type: 'card.pencilled', card: c, role: 'sketcher' }, 'ai')).toBeNull();
      }
      expect(new Set(out.map((c) => c.text)).size).toBe(2);
      expect(out[0].text).toBe(W.sketched);
      expect(out[0].text).toBe(useTextFor(project, 'Bike shed rota', 'See whose turn it is tonight'));
      // a feature already covered — in ink or still in pencil — is not sketched again
      sim.write('u1', 5, 'use', W.uses[0], { shows: ['f1'] });
      expect(sketchOffline(sim.state, sim.state.tip).map((c) => c.shows)).toEqual([['f2']]);
      sim.pencil('up', 5, 'use', W.uses[1], 'sketcher', { shows: ['f2'] });
      expect(sketchOffline(sim.state, sim.state.tip)).toEqual([]);
      expect(sketchOffline(planted(project).state, 'trunk')).toEqual([]);
    });
  });
}

// ───────────────────────── a spec that leaves an agent nothing to guess, per project ─────────────────────────
function solid(project: Other, over: Partial<Spec> = {}): Spec {
  const line = (cardId: string, text: string): SpecLine => ({ cardId, text, tick: false, reworded: false });
  const feature = (id: string, n: number, title: string, done: string, useIds: string[]): SpecFeature =>
    ({ id, n, title: line(id, title), doneWhen: [line(`${id}_d`, done)], screenIds: [], useIds });
  const use = (id: string, name: string, shows: string[], isStart: boolean): SpecUse => ({
    id, name: line(id, name), shows, isStart,
    examples: [line(`${id}_x`, 'With Sam on Tuesday it gives back “Sam”')],
    guards: [line(`${id}_g`, 'The rota is empty: it says nobody is on it')],
  });
  const rules: Record<Other, string[]> = {
    cli: ['Written in Python 3.12 and installed with pipx', 'It reads the rota from the file rota.csv in the current folder'],
    library: ['A TypeScript package, imported with import { whoseTurn } from "rota"', 'Each call stands on its own; nothing is kept in memory between calls'],
    data: ['It runs nightly on a schedule', 'A run that stops half-way starts again from the top'],
    extension: ['Only change files under server/routes and web/src; do not touch the database schema', 'Run npm test before and after: every existing test must still pass'],
    problem: [
      'Written in Python 3.12 as def whose_turn(rota, night) -> str',
      'Exactly one name is the right answer for any night on the rota',
      'The rota is read-only: it must not be changed in place',
      'One pass over the rota, and no extra memory',
    ],
  };
  const W = WORDS[project];
  const hasStart = projectDef(project).sketch.hasStart;
  return {
    treeId: 't_1', title: 'Bike shed rota', slug: 'bike-shed-rota', project,
    problem: [line('pr', 'Sam never knows whose turn it is to lock the shed.')],
    people: [line('pe', 'Sam, who shares a bike shed with five housemates')],
    observations: [], today: [], signals: [],
    approach: [line('ap', 'One small thing the whole house can use')], tradeoffs: [],
    features: [
      feature('f1', 1, 'See whose turn it is tonight', 'Exactly one name is shown for tonight', ['u1']),
      feature('f2', 2, 'Swap a turn with someone', 'Both names change places within 1 second', ['u2']),
    ],
    outOfScope: [], screens: [],
    uses: [use('u1', W.uses[0], ['f1'], hasStart), use('u2', W.uses[1], ['f2'], false)],
    data: [line('da', 'The rota, a CSV file with one name per night')],
    rules: rules[project].map((t, i) => line(`r${i}`, t)),
    clarifications: [], openQuestions: [], dropped: [], inkCount: 0, tickCount: 0,
    ...over,
  };
}

// ───────────────────────── a coding problem, in its own words ─────────────────────────
// One function that answers a stated problem. The six stages, the kinds, the check ids and the rules are the
// ones every sheet has; the page calls things what someone solving a problem calls them — a case worked by
// hand, a step, a case to try it on, what it should give, the mistake it would catch.
describe('problem — a coding problem, in its own words', () => {
  const byId = (s: TreeState) => Object.fromEntries(runChecks(s, s.tip).map((c) => [c.id, c]));

  /** Two numbers that add up, as far as the Approaches page: one way cut, one left standing. */
  function framed(): Sim {
    const sim = planted('problem', 'Two numbers that add up');
    sim.write('o1', 1, 'observation', 'The list is not sorted');
    sim.write('o2', 1, 'observation', 'The same number may not be used twice');
    sim.write('o3', 1, 'observation', 'The answer is two positions, not two values');
    sim.write('pe', 1, 'person', 'Ana, who is revising for a first algorithms exam');
    sim.write('pr', 2, 'problem', 'Given a list of whole numbers and a target, find the positions of the two numbers that add up to the target');
    sim.write('to', 2, 'today', 'With [2, 7, 11, 15] and 9: 2 wants 7, and 7 is at position 1, so 0 and 1');
    sim.write('si', 2, 'signal', 'It gives what I got by hand for every case, in one pass');
    sim.pencil('p2', 2, 'signal', 'PENCIL_SIGNAL never inked');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'pairs', name: 'CUT_NAME every pair', splitBranchId: 'map', splitName: 'One pass with a map' });
    sim.write('a2', 3, 'approach', 'CUT_APPROACH check every pair of positions');
    sim.write('t2', 3, 'tradeoff', 'CUT_COST quadratic time', { parentId: 'a2' });
    sim.do({ type: 'branch.pruned', branchId: 'pairs', reason: 'CUT_REASON too slow on a long list' });
    sim.write('ap', 3, 'approach', 'Walk the list once, keeping each number already met and where it was');
    sim.write('tr', 3, 'tradeoff', 'O(n) extra memory for the map', { parentId: 'ap' });
    sim.pencil('p3', 3, 'tradeoff', 'PENCIL_COST never inked', 'scribe', { parentId: 'ap' });
    return sim;
  }
  /** The whole sheet, with pencil and a rubbed-out mark beside the ink on every later page. */
  function solved(): Sim {
    const sim = framed();
    sim.write('f1', 4, 'feature', 'For each number, work out the number it wants');
    sim.write('d1', 4, 'done', 'The wanted number is the target minus this one', { parentId: 'f1' });
    sim.write('f2', 4, 'feature', 'Look the wanted number up among those already met');
    sim.write('d2', 4, 'done', 'A hit gives back the earlier position and this one', { parentId: 'f2' });
    sim.write('f3', 4, 'feature', 'Keep this number and its position');
    sim.write('d3', 4, 'done', 'Every number met so far can be looked up', { parentId: 'f3' });
    sim.pencil('p4', 4, 'feature', 'PENCIL_STEP never inked');
    sim.write('cu', 4, 'cut', 'Lists with more than one right pair');
    sim.write('u1', 5, 'use', '[2, 7, 11, 15] and 9', { shows: ['f1', 'f2'] });
    sim.write('x1', 5, 'example', '[0, 1]', { parentId: 'u1' });
    sim.write('g1', 5, 'guard', 'Giving back the values instead of the positions', { parentId: 'u1' });
    sim.write('u2', 5, 'use', '[3, 3] and 6', { shows: ['f2', 'f3'] });
    sim.pencil('p5', 5, 'use', 'PENCIL_CASE never inked', 'sketcher', { shows: ['f1'] });
    sim.pencil('p6', 5, 'example', 'PENCIL_GIVES never inked', 'scribe', { parentId: 'u2' });
    sim.write('gs', 5, 'guard', 'STRUCK_CATCH written then rubbed out', { parentId: 'u2' });
    sim.do({ type: 'card.erased', cardId: 'gs' });
    sim.write('da', 6, 'data', 'A map from each number met to its position');
    sim.write('ru', 6, 'rule', 'The list has at most 10,000 numbers');
    sim.pencil('p7', 6, 'rule', 'PENCIL_RULE never inked');
    return sim;
  }
  const LEAKS = ['PENCIL_SIGNAL', 'PENCIL_COST', 'PENCIL_STEP', 'PENCIL_CASE', 'PENCIL_GIVES', 'PENCIL_RULE', 'STRUCK_CATCH', 'CUT_APPROACH', 'CUT_COST'];

  it('has the six stages, the kinds and the checks every sheet has — only the words differ', () => {
    for (const stage of [1, 2, 3, 4, 5, 6] as StageId[]) expect(kindsForStage(stage, 'problem'), `stage ${stage}`).toEqual(kindsForStage(stage, 'library'));
    const sim = planted('problem');
    expect(runChecks(sim.state, sim.state.tip).map((c) => [c.id, c.points])).toEqual(CHECKS.map((c) => [c.id, c.defaultPoints]));
    expect(runChecks(sim.state, sim.state.tip).map((c) => c.label)).toEqual([
      'Three things noticed', 'Someone who needs the answer',
      'The problem, in one sentence', 'A small case worked by hand', 'How you’d know it is right and fast enough',
      'Two approaches considered', 'Each approach has a cost named', 'One approach left standing',
      'At least three steps', 'Every step has a “done when”', 'Something left out on purpose',
      'Every step is tried by a case', 'Every case says what should come back', 'Every case says what mistake it would catch',
      'What it keeps while it runs is named', 'A coding agent has read the spec', 'No open questions left',
    ]);
    expect(stageDef(5, 'problem').question).toBe('What would you try it on, and what should come back?');
    // the first and the last question never change
    expect(stageDef(1, 'problem').question).toBe(stageDef(1, 'app').question);
    expect(stageDef(6, 'problem').question).toBe(stageDef(6, 'app').question);
    expect((['today', 'signal', 'feature', 'cut', 'use', 'example', 'guard', 'data'] as const).map((k) => kindLabel(k, 'problem')))
      .toEqual(['by hand', 'right when', 'step', 'not handling', 'case', 'should give', 'would catch', 'keeps']);
    expect(featureWords('problem')).toEqual({ one: 'step', many: 'steps' });
    expect(featureWords('cli')).toEqual({ one: 'feature', many: 'features' });
    const def = projectDef('problem');
    expect([def.sketch.one, def.sketch.many, def.sketch.section, def.sketch.hasStart]).toEqual(['case', 'cases', 'Cases', false]);
    expect(def.sketch.rules).toEqual({ start: 'every-example', real: 'every-guard' });
    // each empty line opens the sentence the student is about to finish, in this project's words
    expect((['today', 'signal', 'tradeoff', 'feature', 'cut', 'use', 'example', 'guard', 'data'] as const).map((k) => kindPrompt(k, 'problem')))
      .toEqual(['By hand: …', 'It is right when…', 'It costs … time and … memory', 'A step: …', 'It does not handle…', 'An input: …', 'Should give…', 'Would catch…', 'It keeps…']);
  });

  it('a screen is refused and a case is accepted; what it should give and what it would catch hang under a case', () => {
    const sim = framed();
    const screen: NewCard = { id: 'sc', stage: 5, kind: 'screen', text: 'Tonight', wire: wire3 };
    expect(sim.why({ type: 'card.written', card: screen })).toBe('This sheet has no screens — write a case instead.');
    expect(sim.why({ type: 'card.pencilled', card: screen, role: 'sketcher' }, 'ai')).toBe('This sheet has no screens — write a case instead.');
    expect(sim.why({ type: 'card.written', card: { id: 'u1', stage: 5, kind: 'use', text: '[2, 7, 11, 15] and 9' } })).toBeNull();
    expect(sim.why({ type: 'card.pencilled', card: { id: 'u9', stage: 5, kind: 'use', text: 'An input to try' }, role: 'sketcher' }, 'ai')).toBeNull();
    sim.write('u1', 5, 'use', '[2, 7, 11, 15] and 9');
    expect(sim.why({ type: 'card.written', card: { id: 'x', stage: 5, kind: 'example', text: '[0, 1]' } })).toBe('A "should give" belongs under a case.');
    expect(sim.why({ type: 'card.written', card: { id: 'g', stage: 5, kind: 'guard', text: 'Values, not positions' } })).toBe('A "would catch" belongs under a case.');
    expect(sim.why({ type: 'card.written', card: { id: 'x', stage: 5, kind: 'example', text: '[0, 1]', parentId: 'u1' } })).toBeNull();
    expect(sim.why({ type: 'card.written', card: { id: 'g', stage: 5, kind: 'guard', text: 'Values, not positions', parentId: 'u1' } })).toBeNull();
    // the sketcher may pencil a case, never what it should give or what it would catch (§4.7)
    expect(sim.why({ type: 'card.pencilled', card: { id: 'x', stage: 5, kind: 'example', text: '[0, 1]', parentId: 'u1' }, role: 'sketcher' }, 'ai')).not.toBeNull();
    expect(sim.why({ type: 'card.pencilled', card: { id: 'g', stage: 5, kind: 'guard', text: 'Values', parentId: 'u1' }, role: 'sketcher' }, 'ai')).not.toBeNull();
  });

  it('the checks pass or fail on what is on the page, and say so in the problem\'s words', () => {
    const sim = planted('problem', 'Two numbers that add up');
    let c = byId(sim.state);
    expect(c['s2.today']).toMatchObject({ pass: false, detail: 'Nothing worked by hand yet' });
    expect(c['s2.signal']).toMatchObject({ pass: false, detail: 'Nothing yet that would tell you it is right' });
    expect(c['s4.features']).toMatchObject({ pass: false, detail: 'No steps yet' });
    expect(c['s4.done-when']).toMatchObject({ pass: false, detail: 'No steps yet' });
    expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, detail: 'No steps yet' });
    expect(c['s5.start']).toMatchObject({ pass: false, detail: 'No cases yet' });
    expect(c['s5.screens-real']).toMatchObject({ pass: false, detail: 'No cases yet' });
    expect(c['s6.data']).toMatchObject({ pass: false, detail: 'Nothing yet about what it keeps while it runs' });
    expect(c['s6.no-open-questions']).toMatchObject({ pass: false, detail: 'Nothing to ask about yet — there are no steps on the page' });
    for (const r of Object.values(c)) expect(`${r.label} ${r.detail}`, r.id).not.toMatch(/feature|screen|cope today|got better|the app/i);

    // Frame: a case worked by hand, and how you would know it is right
    sim.write('pr', 2, 'problem', 'Find the positions of the two numbers that add up to the target');
    sim.write('to', 2, 'today', 'With [2, 7, 11, 15] and 9: 0 and 1');
    sim.pencil('ps', 2, 'signal', 'A pencilled one');
    c = byId(sim.state);
    expect(c['s2.today']).toMatchObject({ pass: true, detail: 'One case worked by hand' });
    expect(c['s2.signal'].pass).toBe(false);          // pencil never counts
    sim.write('to2', 2, 'today', 'With [3, 3] and 6: 0 and 1');
    sim.write('si', 2, 'signal', 'It gives what I got by hand');
    c = byId(sim.state);
    expect(c['s2.today'].detail).toBe('Two cases worked by hand');
    expect(c['s2.signal']).toMatchObject({ pass: true, detail: 'One way to know it is right' });

    // Shape: steps, each with a "done when"
    sim.write('f1', 4, 'feature', 'For each number, work out the number it wants');
    sim.write('f2', 4, 'feature', 'Look the wanted number up among those already met');
    c = byId(sim.state);
    expect(c['s4.features']).toMatchObject({ pass: false, detail: '2 of 3 steps so far' });
    expect(c['s4.done-when']).toMatchObject({ pass: false, detail: '0 of 2 steps have one', cardIds: ['f1', 'f2'] });
    sim.write('f3', 4, 'feature', 'Keep this number and its position');
    sim.write('d1', 4, 'done', 'The wanted number is the target minus this one', { parentId: 'f1' });
    sim.write('d2', 4, 'done', 'A hit gives back the two positions', { parentId: 'f2' });
    c = byId(sim.state);
    expect(c['s4.features']).toMatchObject({ pass: true, detail: 'Three steps' });
    expect(c['s4.done-when']).toMatchObject({ pass: false, detail: '2 of 3 steps have one', cardIds: ['f3'] });
    sim.write('d3', 4, 'done', 'Every number met so far can be looked up', { parentId: 'f3' });
    expect(byId(sim.state)['s4.done-when']).toMatchObject({ pass: true, detail: '3 of 3 steps have one' });

    // Sketch: every step tried by a case, every case says what should come back and what it would catch
    expect(byId(sim.state)['s5.every-feature-shown']).toMatchObject({ pass: false, detail: 'No cases yet' });
    sim.write('u1', 5, 'use', '[2, 7, 11, 15] and 9', { shows: ['f1', 'f2'] });
    sim.write('u2', 5, 'use', '[3, 3] and 6', { shows: ['f2'] });
    sim.write('x1', 5, 'example', '[0, 1]', { parentId: 'u1' });
    sim.write('g1', 5, 'guard', 'Giving back the values instead of the positions', { parentId: 'u1' });
    sim.pencil('xp', 5, 'example', 'A pencilled one', 'scribe', { parentId: 'u2' });
    c = byId(sim.state);
    expect(c['s5.every-feature-shown']).toMatchObject({ pass: false, detail: '2 of 3 steps are tried by a case', cardIds: ['f3'] });
    expect(c['s5.start']).toMatchObject({ pass: false, detail: '1 of 2 cases says what should come back', cardIds: ['u2'] });
    expect(c['s5.screens-real']).toMatchObject({ pass: false, detail: '1 of 2 cases says what mistake it would catch', cardIds: ['u2'] });
    // a case is never "the start": marking one changes nothing
    sim.do({ type: 'card.edited', cardId: 'u1', isStart: true });
    expect(byId(sim.state)['s5.start'].pass).toBe(false);
    sim.do({ type: 'card.edited', cardId: 'u2', shows: ['f2', 'f3'] });
    sim.write('x2', 5, 'example', '[0, 1]', { parentId: 'u2' });
    sim.write('g2', 5, 'guard', 'Using the same number twice', { parentId: 'u2' });
    c = byId(sim.state);
    expect(c['s5.every-feature-shown']).toMatchObject({ pass: true, detail: '3 of 3 steps are tried by a case' });
    expect(c['s5.start']).toMatchObject({ pass: true, detail: '2 of 2 cases say what should come back' });
    expect(c['s5.screens-real']).toMatchObject({ pass: true, detail: '2 of 2 cases say what mistake it would catch' });
    // rubbing out what a case should give takes the check back
    sim.do({ type: 'card.erased', cardId: 'x2' });
    expect(byId(sim.state)['s5.start']).toMatchObject({ pass: false, detail: '1 of 2 cases says what should come back' });

    // Hand off
    sim.write('da', 6, 'data', 'A map from each number met to its position');
    expect(byId(sim.state)['s6.data']).toMatchObject({ pass: true, detail: 'One thing it keeps while it runs' });
    expect(replay(sim.events)).toEqual(sim.state);
  });

  it('the spec reads Problem · Who needs it · … · Steps · Not handling · Cases · What it keeps while it runs · Rules', () => {
    const sim = solved();
    sim.write('q1', 6, 'question', 'What if the list is empty?');
    sim.write('a1', 6, 'answer', 'It gives back an empty list', { parentId: 'q1' });
    sim.write('q2', 6, 'question', 'Do negative numbers count?');
    const headings = (md: string) => md.split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
    const spec = compileSpec(sim.state);
    for (const ticks of [false, true]) {
      const md = specMarkdown(spec, { ticks });
      expect(headings(md)).toEqual([
        'Problem', 'Who needs it', 'What was noticed about the problem', 'Worked by hand', 'Right when', 'Approach',
        'Steps', 'Not handling', 'Cases', 'What it keeps while it runs', 'Rules', 'Clarifications', 'Open questions',
      ]);
      expect(md).toContain('### 1. For each number, work out the number it wants\n\nDone when:\n\n- The wanted number is the target minus this one\n\nCase: [2, 7, 11, 15] and 9\n');
      expect(md).toContain('Cases: [2, 7, 11, 15] and 9; [3, 3] and 6\n');
      expect(md).toContain('### [2, 7, 11, 15] and 9\n\nTries: 1. For each number, work out the number it wants; 2. Look the wanted number up among those already met\n\nShould give:\n\n- [0, 1]\n\nWould catch:\n\n- Giving back the values instead of the positions\n');
      expect(md).toContain('### [3, 3] and 6\n\nTries: 2. Look the wanted number up among those already met; 3. Keep this number and its position\n\n_Nothing written yet under “should give”._\n');
      for (const bad of [...LEAKS, 'CUT_NAME', 'CUT_REASON']) expect(md, bad).not.toContain(bad);
      expect(md).not.toMatch(/feature|screen/i);
    }
    expect(headings(specMarkdown(spec))).toEqual((['people', 'observations', 'today', 'signals'] as const).map((x) => specHeading(x, 'problem'))
      .reduce((all, h) => [...all, h], ['Problem']).concat(['Approach', specHeading('features', 'problem'), specHeading('outOfScope', 'problem'), 'Cases', specHeading('data', 'problem'), 'Rules', 'Clarifications', 'Open questions']));
    // a case no step is linked to says so in the same words
    const bare = framed();
    bare.write('u1', 5, 'use', 'An empty list and 5');
    expect(usesMarkdown(compileSpec(bare.state))).toBe('### An empty list and 5\n\nTries: no step is linked to this case.\n\n_Nothing written yet under “should give”._');
  });

  it('every other project keeps the headings it had', () => {
    const fill = (project: ProjectType): string[] => {
      const sim = planted(project);
      sim.write('o1', 1, 'observation', 'Something noticed');
      sim.write('pe', 1, 'person', 'Sam, who shares the shed');
      sim.write('pr', 2, 'problem', 'Nobody knows whose turn it is');
      sim.write('to', 2, 'today', 'A paper list on the door');
      sim.write('si', 2, 'signal', 'No night is missed for a month');
      sim.write('ap', 3, 'approach', 'One small thing the whole house can use');
      sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
      sim.write('cu', 4, 'cut', 'No reminders');
      if (project === 'app') sim.write('sc', 5, 'screen', 'Tonight', { wire: wire3, shows: ['f1'], isStart: true });
      else sim.write('u1', 5, 'use', 'rota tonight', { shows: ['f1'] });
      sim.write('da', 6, 'data', 'The rota');
      sim.write('ru', 6, 'rule', 'A past night never changes');
      return specMarkdown(compileSpec(sim.state)).split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
    };
    expect(fill('app')).toEqual(['Problem', "Who it's for", 'What we noticed', 'Today', 'Better when', 'Approach', 'Features', 'Not doing', 'Screens', 'What it remembers', 'Rules']);
    for (const project of ['cli', 'library', 'data', 'extension'] as const) {
      expect(fill(project), project).toEqual(['Problem', "Who it's for", 'What we noticed', 'Today', 'Better when', 'Approach', 'Features', 'Not doing', projectDef(project).sketch.section, 'What it reads, writes or keeps', 'Rules']);
    }
    expect(fill('problem')).toEqual(['Problem', 'Who needs it', 'What was noticed about the problem', 'Worked by hand', 'Right when', 'Approach', 'Steps', 'Not handling', 'Cases', 'What it keeps while it runs', 'Rules']);
  });

  it('the dry-run agent reads that spec and asks only what it leaves to guess', () => {
    const sim = solved();
    const spec = compileSpec(sim.state);
    // "in one pass" and "O(n) extra memory" state the bound; nothing says the rest
    expect(dryRunQuestions(spec)).toEqual([
      { text: 'Which language should this be written in?' },
      { text: 'What should it return when no answer exists?' },
      { text: 'May it change the input in place, or must the input be left as it was?' },
      { text: 'What should come back for “[3, 3] and 6”?', aboutCardId: 'u2' },
    ]);
    // each goes away when a line of ink answers it — pencil answers nothing
    sim.pencil('pr1', 6, 'rule', 'PENCIL_RULE Written in Python 3.12 as def two_sum(nums, target)');
    expect(dryRunQuestions(compileSpec(sim.state))).toHaveLength(4);
    sim.write('r1', 6, 'rule', 'Written in Python 3.12 as def two_sum(nums, target) -> list[int]');
    sim.write('r2', 6, 'rule', 'Exactly one pair is a right answer');
    sim.write('r3', 6, 'rule', 'The list must not be changed');
    sim.write('x2', 5, 'example', '[0, 1]', { parentId: 'u2' });
    expect(dryRunQuestions(compileSpec(sim.state))).toEqual([]);
    // a step no case tries comes back as a question about that step
    sim.write('f4', 4, 'feature', 'Stop at the first pair found');
    sim.write('d4', 4, 'done', 'Exactly one pair is given back', { parentId: 'f4' });
    expect(dryRunQuestions(compileSpec(sim.state))).toEqual([
      { text: 'Which case tries “Stop at the first pair found”? No case covers it.', aboutCardId: 'f4' },
    ]);
    sim.do({ type: 'card.edited', cardId: 'u1', shows: ['f1', 'f2', 'f4'] });
    expect(dryRunQuestions(compileSpec(sim.state))).toEqual([]);
  });

  it('no pencil, no rubbed-out mark and nothing from a cut branch reaches an agent-facing export', () => {
    const sim = solved();
    for (const target of ['speckit', 'kiro', 'figma', 'markdown'] as const) {
      const files = exportFiles(target, sim.state, sim.events);
      expect(Object.keys(files)).toEqual(expect.arrayContaining(['DECISIONS.md', 'grove-provenance.json', 'AGENTS.md']));
      for (const [name, body] of Object.entries(files)) {
        for (const bad of LEAKS) expect(body, `${target}:${name} leaks ${bad}`).not.toContain(bad);
        // the cut branch is named, with its reason, in the decision record alone
        if (name === 'DECISIONS.md' || name === 'grove-provenance.json') continue;
        expect(body, `${target}:${name}`).not.toContain('CUT_NAME');
        expect(body, `${target}:${name}`).not.toContain('CUT_REASON');
      }
      expect(files['DECISIONS.md']).toContain('CUT_REASON too slow on a long list');
      const prov = JSON.parse(files['grove-provenance.json']) as { project: string; lines: { cardId: string; kind: string }[] };
      expect(prov.project).toBe('problem');
      expect(prov.lines.map((l) => l.cardId)).toEqual(specLines(compileSpec(sim.state)).map((l) => l.cardId));
      for (const id of ['p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'gs', 'a2', 't2']) expect(prov.lines.some((l) => l.cardId === id), id).toBe(false);
    }
    // the record is for people: it holds the whole history, pencil included
    expect(exportFiles('record', sim.state, sim.events)['record/events.jsonl']).toContain('PENCIL_CASE');
  });

  it('the exports use the problem\'s words: steps, cases, and a cases file', () => {
    const sim = solved();
    const spec = compileSpec(sim.state);
    expect(sketchFileName(spec)).toBe('cases.md');

    const speckit = exportFiles('speckit', sim.state, sim.events);
    const dir = 'specs/001-two-numbers-that-add-up';
    expect(Object.keys(speckit)).toContain(`${dir}/cases.md`);
    expect(speckit[`${dir}/cases.md`]).toContain('# Cases: Two numbers that add up');
    expect(speckit[`${dir}/cases.md`]).toContain('## [2, 7, 11, 15] and 9\n\nTries: 1. For each number');
    const story = speckit[`${dir}/spec.md`];
    expect(story).toContain('Step 1 of 3 of the solution: For each number, work out the number it wants. Case: [2, 7, 11, 15] and 9.');
    expect(story).toContain('It is the first step on the sheet');
    expect(story).toContain('It is step 2 of 3, in the order they were written on the sheet.');
    expect(story).toContain('**Given** an input within the stated limits, **When** the step “Keep this number and its position” has run, **Then** every number met so far can be looked up');
    expect(story).toContain('- “[2, 7, 11, 15] and 9” — would catch: Giving back the values instead of the positions');
    expect(story).toContain('- What about “Lists with more than one right pair”? The solution does not handle it, on purpose; do not build it.');
    expect(story).toContain('- Worked by hand: With [2, 7, 11, 15] and 9');
    // (Spec Kit's own headings still say "Feature Specification" and "Feature Branch"; the sentences about the sheet do not)
    expect(story).not.toMatch(/first feature|is feature \d|this feature|No features|no feature has/);
    expect(speckit['README.md']).toContain(`\`${dir}/cases.md\` — the cases to try it on`);

    const kiro = exportFiles('kiro', sim.state, sim.events);
    const kdir = '.kiro/specs/two-numbers-that-add-up';
    expect(kiro[`${kdir}/requirements.md`]).toContain('Who needs it: Ana, who is revising for a first algorithms exam.');
    expect(kiro[`${kdir}/requirements.md`]).toContain('Worked by hand: With [2, 7, 11, 15] and 9');
    expect(kiro[`${kdir}/requirements.md`]).toContain('I want the solution to take this step — “Keep this number and its position” — so that');
    expect(kiro[`${kdir}/requirements.md`]).toContain('1. WHEN the step “Keep this number and its position” has run THE SYSTEM SHALL ensure that every number met so far can be looked up');
    expect(kiro[`${kdir}/design.md`]).toContain('Not handling:\n\n- Lists with more than one right pair');
    expect(kiro[`${kdir}/design.md`]).toContain('build that, not a different algorithm');
    expect(kiro[`${kdir}/design.md`]).toContain('- “[2, 7, 11, 15] and 9” — would catch: Giving back the values instead of the positions');
    expect(kiro[`${kdir}/tasks.md`]).toContain('- [ ] 1. For each number, work out the number it wants\n  - The wanted number is the target minus this one\n  - Case: [2, 7, 11, 15] and 9\n');
    expect(kiro['.kiro/steering/product.md']).toContain('## Right when\n');
    expect(kiro['.kiro/steering/product.md']).toContain('## Not handling\n');
    for (const body of Object.values(kiro)) expect(body).not.toMatch(/No features|Better when|## Not doing|cope today/);

    const markdown = exportFiles('markdown', sim.state, sim.events);
    expect(markdown['SPEC.md']).toBe(specMarkdown(spec));
    expect(markdown['SPEC.ticked.md']).toBe(specMarkdown(spec, { ticks: true }));
    expect(exportFiles('figma', sim.state, sim.events)['grove-figma/README.md']).toContain('with its cases under “Cases”');

    // the decision record names each kind of line the way the page does
    const decisions = speckit['DECISIONS.md'];
    expect(decisions).toContain('Project type: a coding problem.');
    for (const kind of [
      'Problem (stage 2, Frame)', 'Approach (stage 3, Approaches)', 'Cost accepted (stage 3, Approaches)',
      'Step (stage 4, Shape)', 'Done when (stage 4, Shape)', 'Not handling (stage 4, Shape)',
      'Case (stage 5, Sketch)', 'Should give (stage 5, Sketch)', 'Would catch (stage 5, Sketch)',
      'What it keeps while it runs (stage 6, Hand off)', 'Rule (stage 6, Hand off)', 'Cut a branch (stage 3, Approaches)',
    ]) expect(decisions, kind).toContain(`- Kind: ${kind}`);
    expect(decisions).toMatch(/### D-\d+: \[0, 1\] \(under the case: “\[2, 7, 11, 15\] and 9”\)/);
    expect(decisions).not.toMatch(/Kind: (Feature|Left out on purpose|What it reads)/);
    // a fixed brief: the marks given with it are listed apart, under the same names
    const brief = planted('problem', 'Two numbers that add up');
    for (const [id, stage, kind, text] of [
      ['gp', 1, 'person', 'Anyone preparing for the unit test'], ['gt', 2, 'today', 'With [1, 2] and 3: 0 and 1'],
      ['gs', 2, 'signal', 'Every case gives what was worked out by hand'], ['gf', 4, 'feature', 'Walk the list from the left'],
      ['gc', 4, 'cut', 'Lists longer than 10,000'], ['gd', 6, 'data', 'A map of numbers met'],
    ] as const) brief.do({ type: 'card.given', card: { id, stage, kind, text } }, 'instructor');
    brief.write('d1', 4, 'done', 'Every number has been looked at once', { parentId: 'gf' });
    const given = exportFiles('markdown', brief.state, brief.events)['DECISIONS.md'];
    for (const l of [
      '- Who needs it (stage 1, Notice): Anyone preparing for the unit test', '- Worked by hand (stage 2, Frame): With [1, 2] and 3: 0 and 1',
      '- Right when (stage 2, Frame): Every case gives what was worked out by hand', '- Step (stage 4, Shape): Walk the list from the left',
      '- Not handling (stage 4, Shape): Lists longer than 10,000', '- What it keeps while it runs (stage 6, Hand off): A map of numbers met',
    ]) expect(given, l).toContain(l);
    expect(given).toContain('Every number has been looked at once (under the given step: “Walk the list from the left”)');
    expect(exportFiles('record', brief.state, brief.events)['record/RECORD.md']).toContain('- Frame · by hand: With [1, 2] and 3: 0 and 1');
    // and on any other project it names them as it always did
    const cli = shaped('cli');
    cli.write('to', 2, 'today', 'A paper list');
    cli.write('si', 2, 'signal', 'No night is missed');
    cli.write('cu', 4, 'cut', 'No reminders');
    cli.write('da', 6, 'data', 'The rota file');
    const was = exportFiles('markdown', cli.state, cli.events)['DECISIONS.md'];
    for (const kind of ['Feature (stage 4, Shape)', 'Left out on purpose (stage 4, Shape)', 'What it reads, writes or keeps (stage 6, Hand off)']) expect(was, kind).toContain(`- Kind: ${kind}`);

    // the record, for people, calls them the same
    const record = exportFiles('record', sim.state, sim.events)['record/RECORD.md'];
    expect(record).toContain('- Project type: a coding problem');
    expect(record).toMatch(/\| 4 Shape \| step \| mine \|/);
    expect(record).toMatch(/\| 5 Sketch \| case \| mine \|/);
    expect(record).toMatch(/\| 5 Sketch \| should give \| mine \|/);
    expect(record).toMatch(/\| 3 Approaches \| prune \| mine \|/);
    expect(exportFiles('record', cli.state, cli.events)['record/RECORD.md']).toMatch(/\| 4 Shape \| feature \| mine \|/);
  });

  it('a coding agent is told plainly that each case, with what it should give, is a test — on a coding problem only', () => {
    const sim = solved();
    const spec = compileSpec(sim.state);
    const told = 'Every case in the spec, with what it should give, is a test the code must pass.';
    for (const target of ['speckit', 'kiro', 'figma', 'markdown'] as const) {
      const agents = exportFiles(target, sim.state, sim.events)['AGENTS.md'];
      expect(agents, target).toContain(told);
      expect(agents, target).toContain('The work is not finished until every one of them passes.');
      expect(agents, target).toContain('A case with nothing under "Should give" is a question to ask, not a blank to fill in.');
      expect(agents, target).toContain('Anything listed under "Not handling" or "Out of scope" stays out');
      expect(agents, target).toContain('If anything is ambiguous, do NOT guess. Ask.');
      expect(agents, target).not.toMatch(/features|settings or data|"Not doing"/);
      expect(agents).toBe(agentsMarkdown(spec, target));
    }
    // Spec Kit: the cases file says so, the constitution holds it as a principle, and each case is a requirement
    const speckit = exportFiles('speckit', sim.state, sim.events);
    const dir = 'specs/001-two-numbers-that-add-up';
    expect(speckit[`${dir}/cases.md`]).toContain('Each case below is a test the code must pass: for the input it names, the function must give exactly what is written under “Should give”.');
    expect(speckit['.specify/memory/constitution.md']).toContain('Every case is a test');
    expect(speckit[`${dir}/spec.md`]).toContain('Given the case “[2, 7, 11, 15] and 9”, the function MUST give exactly: [0, 1]');
    expect(speckit[`${dir}/spec.md`]).toContain('[NEEDS CLARIFICATION: what should come back for the case “[3, 3] and 6”?]');
    // Kiro: one requirement holds the cases, one criterion each, and a task to write the tests
    const kiro = exportFiles('kiro', sim.state, sim.events);
    const kdir = '.kiro/specs/two-numbers-that-add-up';
    expect(kiro[`${kdir}/requirements.md`]).toContain('### Requirement 5\n\n**User Story:** As a ana, who is revising for a first algorithms exam, I want every case to give exactly what it should, so that I can trust the answer.');
    expect(kiro[`${kdir}/requirements.md`]).toContain('1. WHEN the function is given the case “[2, 7, 11, 15] and 9” THE SYSTEM SHALL give exactly: [0, 1]\n2. [NEEDS CLARIFICATION: what should come back for the case “[3, 3] and 6”? Ask; do not guess.]');
    expect(kiro[`${kdir}/design.md`]).toContain('## Testing Strategy\n\nEach case is a test the code must pass');
    expect(kiro[`${kdir}/design.md`]).toContain('### [3, 3] and 6');
    expect(kiro[`${kdir}/tasks.md`]).toContain('- [ ] 5. Write a test for every case, and make each one pass\n  - “[2, 7, 11, 15] and 9” — should give: [0, 1]\n  - “[3, 3] and 6” — nothing is written under “Should give”. Ask; do not guess.\n  - _Requirements: 5.1, 5.2_');
    expect(kiro['.kiro/steering/product.md']).toContain('Every case in the spec, with what it should give, is a test the code must pass.');
    // no other project is told its uses are tests
    for (const project of ['app', 'cli', 'library', 'data', 'extension'] as const) {
      const other = shaped(project);
      if (project !== 'app') {
        other.write('u1', 5, 'use', 'rota tonight', { shows: ['f1'] });
        other.write('x1', 5, 'example', 'It prints Sam', { parentId: 'u1' });
      }
      for (const target of ['speckit', 'kiro', 'markdown'] as const) {
        for (const [name, body] of Object.entries(exportFiles(target, other.state, other.events))) {
          expect(body, `${project}:${target}:${name}`).not.toMatch(/is a test the code must pass|Every \w+ is a test/);
        }
      }
    }
  });
});

// CLAUDE.md §8, "Writing": an empty line's placeholder is an opener — the first words of the sentence
// the student is about to finish — never an instruction to them.
describe('every empty line opens the student\'s own sentence', () => {
  const KINDS = Object.keys(KIND_PROMPTS) as CardKind[];

  it('no placeholder, for any kind on any project, is an instruction', () => {
    expect(KINDS).toHaveLength(19);
    for (const project of PROJECT_TYPES) {
      for (const kind of KINDS) {
        const opener = kindPrompt(kind, project);
        const where = `${project} · ${kind} · ${opener}`;
        expect(opener, where).not.toMatch(/^(Write|Say|Name|Show|Leave|Ask|Give|Tell|Describe|List|Add|Put|Type|Enter|Explain)\b/i);
        // it trails off where the student takes over: the single-character ellipsis, never three dots
        expect(opener, where).toContain('…');
        expect(opener, where).not.toContain('...');
        // short: five words at most, and nothing a student would have to read twice
        expect((opener.match(/[A-Za-z’']+/g) ?? []).length, where).toBeLessThanOrEqual(5);
        expect(opener.length, where).toBeLessThanOrEqual(32);
        expect(opener, where).not.toMatch(/[?!]/);
        expect(opener, where).not.toMatch(/\byou(r)?\b/i);
      }
    }
  });

  it('each project keeps its own words on the lines that differ', () => {
    const line = (project: ProjectType, kinds: CardKind[]): string[] => kinds.map((k) => kindPrompt(k, project));
    expect(line('app', ['observation', 'person', 'problem', 'today', 'signal', 'approach', 'tradeoff', 'feature', 'done', 'cut', 'screen', 'data', 'rule']))
      .toEqual(['I keep seeing…', 'It happens to…', '… can’t … because …', 'Today they…', 'It’s better when…', 'One way: …', 'It costs…', 'It lets someone…', 'Done when…', 'Not doing…', 'A screen called…', 'It remembers…', 'It must always…']);
    expect(line('app', ['question', 'answer', 'note'])).toEqual(['What if…', 'Answer…', 'Note…']);
    expect(line('cli', ['use', 'example', 'guard', 'data'])).toEqual(['$ …', 'Typing … prints …', 'It goes wrong when…', 'It reads, writes or keeps…']);
    expect(line('library', ['use', 'example', 'guard', 'data'])).toEqual(['A call: …', 'Calling … returns …', 'It fails when…', 'It reads, writes or keeps…']);
    expect(line('data', ['use', 'example', 'guard', 'data'])).toEqual(['A step: …', '… goes in, … comes out', 'It goes wrong when…', 'It reads, writes or keeps…']);
    expect(line('extension', ['use', 'example', 'guard', 'data'])).toEqual(['It touches…', 'There, … changes to …', '… must still work', 'It reads, writes or keeps…']);
    expect(line('problem', ['observation', 'person', 'problem', 'rule'])).toEqual(['I notice…', 'It is needed by…', 'Given …, find …', 'It must always…']);
    // stages 1–4 and 6 read the same on every project but a coding problem
    for (const project of ['cli', 'library', 'data', 'extension'] as const) {
      expect(line(project, ['observation', 'person', 'problem', 'today', 'signal', 'approach', 'tradeoff', 'feature', 'done', 'cut', 'rule']), project)
        .toEqual(line('app', ['observation', 'person', 'problem', 'today', 'signal', 'approach', 'tradeoff', 'feature', 'done', 'cut', 'rule']));
    }
  });
});
