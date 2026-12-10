import type { CardKind, GivenKind, ProjectType, StageDef, StageId } from './types';

/** The six stages (CLAUDE.md §6), in the wording an app project uses. Other projects reword stages 5 and 6 — see `stageDef`. */
export const STAGES: StageDef[] = [
  {
    id: 1, key: 'notice', name: 'Notice', question: 'What do you keep noticing?',
    hint: 'Start with what you have actually seen happen, and who it happens to — no ideas yet.',
    kinds: ['observation', 'person'],
  },
  {
    id: 2, key: 'frame', name: 'Frame', question: "What's actually wrong, and for whom?",
    hint: 'Say the problem in one plain sentence, how people get by today, and how you would know it got better.',
    kinds: ['problem', 'today', 'signal'],
  },
  {
    id: 3, key: 'approaches', name: 'Approaches', question: 'What are two ways to go at it?',
    hint: 'Grow at least two different ways to go at it, say what each one costs, then cut the ones you are not taking and say why.',
    kinds: ['approach', 'tradeoff'],
  },
  {
    id: 4, key: 'shape', name: 'Shape', question: 'What does it do, and when is each part done?',
    hint: 'List what it does, write when each part is done, and name something you are leaving out on purpose.',
    kinds: ['feature', 'done', 'cut'],
  },
  {
    id: 5, key: 'sketch', name: 'Sketch', question: 'What does someone see?',
    hint: 'Sketch the screens someone would see, mark where they start, and make sure every feature shows up somewhere.',
    kinds: ['screen'],
  },
  {
    id: 6, key: 'handoff', name: 'Hand off', question: 'Could an agent build this without asking you anything?',
    hint: 'Name what the app has to remember and the rules it must keep, then let a coding agent read it and answer what it asks.',
    kinds: ['data', 'rule'],
  },
];

/** Tiny margin labels above a mark (app wording; use `kindLabel` when you know the project). */
export const KIND_LABELS: Record<CardKind, string> = {
  observation: 'noticed',
  person: 'who',
  problem: 'the problem',
  today: 'today they',
  signal: 'better when',
  approach: 'approach',
  tradeoff: 'cost',
  feature: 'feature',
  done: 'done when',
  cut: 'not doing',
  screen: 'screen',
  use: 'use',
  example: 'for example',
  guard: 'goes wrong when',
  data: 'remembers',
  rule: 'rule',
  question: 'question',
  answer: 'answer',
  note: 'note',
};

/**
 * The placeholder on an empty line: an *opener* — the first words of the sentence the student is about to
 * finish, never an instruction ("Write…", "Say…", "Name…"). A "…" inside one is a blank to fill.
 * (App wording; use `kindPrompt` when you know the project.)
 */
export const KIND_PROMPTS: Record<CardKind, string> = {
  observation: 'I keep seeing…',
  person: 'It happens to…',
  problem: '… can’t … because …',
  today: 'Today they…',
  signal: 'It’s better when…',
  approach: 'One way: …',
  tradeoff: 'It costs…',
  feature: 'It lets someone…',
  done: 'Done when…',
  cut: 'Not doing…',
  screen: 'A screen called…',
  use: 'Someone uses it to…',
  example: 'For example…',
  guard: 'It goes wrong when…',
  data: 'It remembers…',
  rule: 'It must always…',
  question: 'What if…',
  answer: 'Answer…',
  note: 'Note…',
};

/** Kinds that only exist as a child of another kind. */
export const CHILD_OF: Partial<Record<CardKind, CardKind>> = {
  tradeoff: 'approach',
  done: 'feature',
  answer: 'question',
  example: 'use',
  guard: 'use',
};

// ───────────────────────── Given marks ─────────────────────────

/** Kinds an instructor may give with an assignment, and the stage each lives on. */
export const GIVEN_KIND_STAGE: Record<GivenKind, StageId> = {
  observation: 1, person: 1, problem: 2, today: 2, signal: 2, approach: 3, feature: 4, cut: 4, data: 6, rule: 6,
};
export const GIVEN_KINDS = Object.keys(GIVEN_KIND_STAGE) as GivenKind[];
/** The margin label a given mark carries, whatever its kind. */
export const GIVEN_LABEL = 'given';

// ───────────────────────── Project types ─────────────────────────

/** How the second and third stage-5 checks are decided (the first is always "every feature is covered"). */
export type StartRule = 'one-start' | 'every-example';
export type RealRule = 'three-parts' | 'every-example' | 'every-guard' | 'some-guard';

export interface ProjectDef {
  id: ProjectType;
  /** "A command-line tool" — how the settings page names it. */
  name: string;
  /** One or two plain sentences for the instructor choosing it. */
  blurb: string;
  /** "the tool" — for sentences about the thing being specified. */
  noun: string;
  sketch: {
    question: string;
    hint: string;
    /** Kinds native to stage 5 on this project, parents before children. */
    kinds: CardKind[];
    /** What one top-level stage-5 mark is called: "screen", "command", "call", "step", "place". */
    one: string;
    many: string;
    /** Whether one of them is marked as where someone starts (`isStart`). */
    hasStart: boolean;
    /** The words on the affordance that marks it, and on the mark once set: "Start here" / "runs first". */
    startAsk: string;
    startSet: string;
    labels: Partial<Record<CardKind, string>>;
    prompts: Partial<Record<CardKind, string>>;
    /** The pencil's third sentence on this page. */
    pencil: string;
    /** The heading this page compiles to in the spec. */
    section: string;
    checks: { 's5.every-feature-shown': string; 's5.start': string; 's5.screens-real': string };
    rules: { start: StartRule; real: RealRule };
  };
  handoff: {
    hint: string;
    dataLabel: string;
    dataPrompt: string;
    /** Label of check `s6.data`. */
    dataCheck: string;
    /** How a check's detail says it: "One thing ⟨the app remembers⟩". */
    dataSaid: string;
  };
  /**
   * Where a project words stages 1–4 differently (a coding problem). Absent = the usual words.
   * Stage names, check ids, kinds and rules never change — only what the page calls things.
   */
  words?: ProjectWords;
}

/** One line of a check's detail: "⟨Two⟩ ⟨cases⟩ ⟨worked by hand⟩" · "⟨Nothing worked by hand yet⟩". */
export interface DetailWords { one: string; many: string; tail: string; none: string }

export interface ProjectWords {
  /** Question and hint of stages 1–4 (stage 5 and 6 are worded by `sketch` and `handoff`). */
  stages?: Partial<Record<StageId, { question?: string; hint?: string }>>;
  labels?: Partial<Record<CardKind, string>>;
  prompts?: Partial<Record<CardKind, string>>;
  /** Labels of checks on stages 1–4. */
  checks?: Record<string, string>;
  /** What a feature is called here: "step". */
  feature?: { one: string; many: string };
  /** The details of `s2.today` and `s2.signal`. */
  details?: { today?: DetailWords; signal?: DetailWords };
  /** Headings of the compiled spec, by section. */
  spec?: Partial<Record<SpecSection, string>>;
}

/** The sections of the compiled spec a project may rename. */
export type SpecSection = 'people' | 'observations' | 'today' | 'signals' | 'features' | 'outOfScope' | 'data';
const SPEC_HEADINGS: Record<SpecSection, string> = {
  people: "Who it's for", observations: 'What we noticed', today: 'Today', signals: 'Better when',
  features: 'Features', outOfScope: 'Not doing', data: 'What it reads, writes or keeps',
};

const APP_HANDOFF: ProjectDef['handoff'] = {
  hint: STAGES[5].hint,
  dataLabel: KIND_LABELS.data,
  dataPrompt: KIND_PROMPTS.data,
  dataCheck: 'What the app remembers is named',
  dataSaid: 'the app remembers',
};
const OTHER_HANDOFF: ProjectDef['handoff'] = {
  hint: 'Name what it reads, writes or keeps and the rules it must hold to, then let a coding agent read it and answer what it asks.',
  dataLabel: 'keeps',
  dataPrompt: 'It reads, writes or keeps…',
  dataCheck: 'What it reads, writes or keeps is named',
  dataSaid: 'it reads, writes or keeps',
};
const USE_KINDS: CardKind[] = ['use', 'example', 'guard'];

export const PROJECTS: ProjectDef[] = [
  {
    id: 'app',
    name: 'An app with screens',
    blurb: 'Something a person opens and looks at. The Sketch page asks for screens.',
    noun: 'the app',
    sketch: {
      question: STAGES[4].question,
      hint: STAGES[4].hint,
      kinds: ['screen'],
      one: 'screen', many: 'screens',
      hasStart: true, startAsk: 'Start here', startSet: 'the start',
      labels: {}, prompts: {},
      pencil: 'Sketch a screen',
      section: 'Screens',
      checks: {
        's5.every-feature-shown': 'Every feature shows up on a screen',
        's5.start': 'One screen marked as the start',
        's5.screens-real': 'Every screen has at least three parts',
      },
      rules: { start: 'one-start', real: 'three-parts' },
    },
    handoff: APP_HANDOFF,
  },
  {
    id: 'cli',
    name: 'A command-line tool',
    blurb: 'Something a person runs from a terminal. The Sketch page asks for the commands, each with an example of what comes back.',
    noun: 'the tool',
    sketch: {
      question: 'What does someone type, and what comes back?',
      hint: 'Write the commands someone would type, show an example of each with what comes back, and mark the one they run first.',
      kinds: USE_KINDS,
      one: 'command', many: 'commands',
      hasStart: true, startAsk: 'Run this first', startSet: 'runs first',
      labels: { use: 'command', example: 'for example', guard: 'goes wrong when' },
      prompts: {
        use: '$ …',
        example: 'Typing … prints …',
        guard: 'It goes wrong when…',
      },
      pencil: 'Sketch a command',
      section: 'Commands',
      checks: {
        's5.every-feature-shown': 'Every feature has a command',
        's5.start': 'One command marked as the first one someone runs',
        's5.screens-real': 'Every command has an example',
      },
      rules: { start: 'one-start', real: 'every-example' },
    },
    handoff: OTHER_HANDOFF,
  },
  {
    id: 'library',
    name: 'A library or an API',
    blurb: 'Something other code calls. The Sketch page asks for the calls, an example of each, and how each one can fail.',
    noun: 'the library',
    sketch: {
      question: 'What does a caller send, and what comes back?',
      hint: 'Write the calls someone makes, show an example of each, and say how each one can fail.',
      kinds: USE_KINDS,
      one: 'call', many: 'calls',
      hasStart: false, startAsk: '', startSet: '',
      labels: { use: 'call', example: 'for example', guard: 'fails when' },
      prompts: {
        use: 'A call: …',
        example: 'Calling … returns …',
        guard: 'It fails when…',
      },
      pencil: 'Sketch a call',
      section: 'Calls',
      checks: {
        's5.every-feature-shown': 'Every feature has a call',
        's5.start': 'Every call has an example',
        's5.screens-real': 'Every call says how it can fail',
      },
      rules: { start: 'every-example', real: 'every-guard' },
    },
    handoff: OTHER_HANDOFF,
  },
  {
    id: 'data',
    name: 'A data or automation job',
    blurb: 'Something that runs through steps on its own — a script, a pipeline, an analysis. The Sketch page asks for the steps and an example of what each takes in and gives back.',
    noun: 'the job',
    sketch: {
      question: 'What goes in, and what comes out?',
      hint: 'Lay out the steps of a run, show an example of what each takes in and gives back, and mark where a run starts.',
      kinds: USE_KINDS,
      one: 'step', many: 'steps',
      hasStart: true, startAsk: 'A run starts here', startSet: 'a run starts here',
      labels: { use: 'step', example: 'for example', guard: 'goes wrong when' },
      prompts: {
        use: 'A step: …',
        example: '… goes in, … comes out',
        guard: 'It goes wrong when…',
      },
      pencil: 'Sketch a step',
      section: 'Steps',
      checks: {
        's5.every-feature-shown': 'Every feature has a step',
        's5.start': 'One step marked as where a run starts',
        's5.screens-real': 'Every step shows an example',
      },
      rules: { start: 'one-start', real: 'every-example' },
    },
    handoff: OTHER_HANDOFF,
  },
  {
    id: 'extension',
    name: 'A change to existing code',
    blurb: 'A feature or a fix inside a codebase that already exists. The Sketch page asks where it plugs in, what changes there, and what must not break.',
    noun: 'the change',
    sketch: {
      question: 'Where does it plug in, and what must not break?',
      hint: 'Name the places in the existing code this touches, say what changes in each, and name what has to keep working.',
      kinds: USE_KINDS,
      one: 'place', many: 'places',
      hasStart: false, startAsk: '', startSet: '',
      labels: { use: 'touches', example: 'what changes', guard: 'must not break' },
      prompts: {
        use: 'It touches…',
        example: 'There, … changes to …',
        guard: '… must still work',
      },
      pencil: 'Sketch where it plugs in',
      section: 'Where it plugs in',
      checks: {
        's5.every-feature-shown': 'Every feature lands somewhere in the code',
        's5.start': 'Every place says what changes there',
        's5.screens-real': 'Something that must not break is named',
      },
      rules: { start: 'every-example', real: 'some-guard' },
    },
    handoff: OTHER_HANDOFF,
  },
  {
    // One function that answers a stated problem: an algorithms exercise, an interview question.
    // The six stages and their checks are the same; the page calls things what a problem-solver calls them.
    id: 'problem',
    name: 'A coding problem',
    blurb: 'One function that answers a stated problem — the kind set in an algorithms course or a coding interview. ' +
      'The pages ask for a small case worked by hand, two ways to solve it and what each costs, the steps of the one chosen, ' +
      'and the cases to try it on: what each should give back, and the mistake each would catch.',
    noun: 'the solution',
    sketch: {
      question: 'What would you try it on, and what should come back?',
      hint: 'Write the inputs you would try it on, say exactly what each should give back, and say what mistake each one would catch.',
      kinds: USE_KINDS,
      one: 'case', many: 'cases',
      hasStart: false, startAsk: '', startSet: '',
      labels: { use: 'case', example: 'should give', guard: 'would catch' },
      prompts: {
        use: 'An input: …',
        example: 'Should give…',
        guard: 'Would catch…',
      },
      pencil: 'Sketch a case',
      section: 'Cases',
      checks: {
        's5.every-feature-shown': 'Every step is tried by a case',
        's5.start': 'Every case says what should come back',
        's5.screens-real': 'Every case says what mistake it would catch',
      },
      rules: { start: 'every-example', real: 'every-guard' },
    },
    handoff: {
      hint: 'Name what it keeps while it runs and the limits it must hold to, then let a coding agent read it and answer what it asks.',
      dataLabel: 'keeps',
      dataPrompt: 'It keeps…',
      dataCheck: 'What it keeps while it runs is named',
      dataSaid: 'it keeps while it runs',
    },
    words: {
      stages: {
        1: { hint: 'Read the problem twice. Write what you notice about what goes in, what must come out and the limits — no solutions yet.' },
        2: {
          question: 'What is being asked, and how would you know you had it right?',
          hint: 'Say the problem in one plain sentence, work a small one out by hand, and say how you would know an answer was right and fast enough.',
        },
        3: { hint: 'Grow at least two different ways to solve it, say what each one costs in time and memory, then cut the ones you are not taking and say why.' },
        4: { hint: 'List the steps of the way you chose, write when each step is done, and name something you are leaving out on purpose.' },
      },
      labels: { today: 'by hand', signal: 'right when', feature: 'step', cut: 'not handling' },
      prompts: {
        observation: 'I notice…',
        person: 'It is needed by…',
        problem: 'Given …, find …',
        today: 'By hand: …',
        signal: 'It is right when…',
        approach: 'One way: …',
        tradeoff: 'It costs … time and … memory',
        feature: 'A step: …',
        done: 'Done when…',
        cut: 'It does not handle…',
        rule: 'It must always…',
      },
      checks: {
        's1.someone': 'Someone who needs the answer',
        's2.today': 'A small case worked by hand',
        's2.signal': 'How you’d know it is right and fast enough',
        's4.features': 'At least three steps',
        's4.done-when': 'Every step has a “done when”',
      },
      feature: { one: 'step', many: 'steps' },
      details: {
        today: { one: 'case', many: 'cases', tail: 'worked by hand', none: 'Nothing worked by hand yet' },
        signal: { one: 'way', many: 'ways', tail: 'to know it is right', none: 'Nothing yet that would tell you it is right' },
      },
      spec: {
        people: 'Who needs it', observations: 'What was noticed about the problem', today: 'Worked by hand', signals: 'Right when',
        features: 'Steps', outOfScope: 'Not handling', data: 'What it keeps while it runs',
      },
    },
  },
];

export function isProjectType(v: unknown): v is ProjectType {
  return typeof v === 'string' && PROJECTS.some((p) => p.id === v);
}

/** Never throws: an unknown or missing project is an app. */
export function projectDef(project?: ProjectType | null): ProjectDef {
  return PROJECTS.find((p) => p.id === project) ?? PROJECTS[0];
}

/**
 * Stage 3 when the approach came with the assignment. The direction is fixed, so the page stops asking
 * for two ways to go at it (those two checks are set aside) and asks what the given way costs.
 */
export const FIXED_DIRECTION = {
  question: 'What does going this way cost?',
  hint: 'The direction came with the assignment. Say what it costs — what gets harder, what you give up — before you shape it.',
};

/** True when a sheet's approach was given with the assignment (pass the tree's cards, or its given marks). */
export function hasFixedDirection(marks: Iterable<{ kind: CardKind; origin?: string }>): boolean {
  for (const m of marks) if (m.kind === 'approach' && (m.origin === undefined || m.origin === 'instructor')) return true;
  return false;
}

/**
 * A stage as this project words it. Stages 1–4 read the same on most projects (a coding problem has its own
 * hints, and its own question on stage 2), except that stage 3 is reworded when the direction is fixed;
 * 5 and 6 depend on the project. The first and the last question never change.
 */
export function stageDef(id: StageId, project: ProjectType = 'app', o: { fixedDirection?: boolean } = {}): StageDef {
  const base = STAGES.find((s) => s.id === id) ?? STAGES[0];
  const p = projectDef(project);
  if (base.id === 3 && o.fixedDirection) return { ...base, question: FIXED_DIRECTION.question, hint: FIXED_DIRECTION.hint };
  if (base.id === 5) return { ...base, question: p.sketch.question, hint: p.sketch.hint, kinds: [...p.sketch.kinds] };
  if (base.id === 6) return { ...base, hint: p.handoff.hint };
  const own = p.words?.stages?.[base.id];
  return own ? { ...base, question: own.question ?? base.question, hint: own.hint ?? base.hint } : base;
}

/** The six stages as this project words them. */
export function stagesFor(project: ProjectType = 'app'): StageDef[] {
  return STAGES.map((s) => stageDef(s.id, project));
}

/** Kinds native to a stage, parents before their children. */
export function kindsForStage(stage: StageId, project: ProjectType = 'app'): CardKind[] {
  return [...stageDef(stage, project).kinds];
}

/** The margin label for a kind on this project ("command", "call", "keeps" …). */
export function kindLabel(kind: CardKind, project: ProjectType = 'app'): string {
  const p = projectDef(project);
  if (kind === 'data') return p.handoff.dataLabel;
  return p.sketch.labels[kind] ?? p.words?.labels?.[kind] ?? KIND_LABELS[kind] ?? kind;
}

/** The placeholder on an empty line for a kind on this project. */
export function kindPrompt(kind: CardKind, project: ProjectType = 'app'): string {
  const p = projectDef(project);
  if (kind === 'data') return p.handoff.dataPrompt;
  return p.sketch.prompts[kind] ?? p.words?.prompts?.[kind] ?? KIND_PROMPTS[kind] ?? '';
}

// ───────────────────────── The ladder of help (CLAUDE.md §4.7) ─────────────────────────

/**
 * The lines the pencil may give a starting idea on. Never an observation or a person (the pencil cannot
 * notice for you), never a screen or a use (that is the sketcher), never a child kind, a question or an answer.
 */
export const STARTER_KINDS: CardKind[] = ['problem', 'today', 'signal', 'approach', 'feature', 'cut', 'data', 'rule'];

/** May the pencil give a starting idea for this kind of line? */
export function canStart(kind: CardKind): boolean {
  return STARTER_KINDS.includes(kind);
}

/** Kinds that belong to no stage of their own: they are never a line a student can be stuck on. */
const NEVER_A_LINE = new Set<CardKind>(['question', 'answer', 'note']);

/**
 * The lines of a page a student can be stuck on: the stage's own top-level kinds on this project.
 * Never a child kind (a cost, a "done when", an example, a "goes wrong when"), a question, an answer or a note.
 */
export function stuckKinds(stage: StageId, project: ProjectType = 'app'): CardKind[] {
  if (!STAGES.some((s) => s.id === stage)) return [];
  return kindsForStage(stage, project).filter((k) => !(k in CHILD_OF) && !NEVER_A_LINE.has(k));
}

/** The label of a check on this project, when the project words it differently; otherwise undefined. */
export function checkLabel(id: string, project: ProjectType = 'app'): string | undefined {
  const p = projectDef(project);
  if (id === 's6.data') return p.handoff.dataCheck;
  return (p.sketch.checks as Record<string, string>)[id] ?? p.words?.checks?.[id];
}

/** What a feature is called on this project: "feature" — or "step", on a coding problem. */
export function featureWords(project: ProjectType = 'app'): { one: string; many: string } {
  return projectDef(project).words?.feature ?? { one: 'feature', many: 'features' };
}

/** The heading a section of the compiled spec carries on this project. */
export function specHeading(section: SpecSection, project: ProjectType = 'app'): string {
  const p = projectDef(project);
  if (section === 'data' && p.id === 'app') return 'What it remembers';
  return p.words?.spec?.[section] ?? SPEC_HEADINGS[section];
}

/**
 * A lens: one or two words that turn "another way" into a direction to think in (CLAUDE.md §4.9).
 * It is the worksheet's, not the AI's — it names the new way and opens its first line; it never carries an idea.
 */
export interface Lens { id: string; name: string; opener: string }

const LENSES: Lens[] = [
  { id: 'simpler', name: 'Simpler', opener: 'A simpler way: ' },
  { id: 'bolder', name: 'Bolder', opener: 'A bolder way: ' },
  { id: 'opposite', name: 'Opposite', opener: 'The opposite way: ' },
  { id: 'nothing-new', name: 'Nothing new', opener: 'Without building anything new: ' },
];
const PROBLEM_LENSES: Lens[] = [
  { id: 'simplest', name: 'Simplest', opener: 'The simplest way that works: ' },
  { id: 'faster', name: 'Faster', opener: 'A faster way: ' },
  { id: 'less-memory', name: 'Less memory', opener: 'A way that keeps less: ' },
];

/** The lenses offered when a page is tried another way. */
export function lensesFor(project: ProjectType = 'app'): Lens[] {
  return (project === 'problem' ? PROBLEM_LENSES : LENSES).map((l) => ({ ...l }));
}

/** The lens a way was grown through, told from its name (a way keeps its lens only while it keeps the name). */
export function lensNamed(name: string | undefined, project: ProjectType = 'app'): Lens | undefined {
  const n = (name ?? '').trim().toLowerCase();
  return n ? lensesFor(project).find((l) => l.name.toLowerCase() === n) : undefined;
}
