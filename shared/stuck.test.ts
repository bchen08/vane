/**
 * Grove — help on an empty line (CLAUDE.md §4.7), pinned as black-box properties of shared/stuck.ts.
 * Rung 1 hands over the first words of a sentence and never an idea; rung 2 shows a different project; the
 * offline rung 3 gives one idea, grown from a mark already on the page — and on another way, a different
 * way. Nothing is gated. Trees are built through validate() + apply(), as everywhere else.
 */
import { describe, expect, it, vi } from 'vitest';
import type {
  Actor, Card, CardKind, GivenKind, GroveEvent, GroveEventBody, HelpExample, NewCard, ProjectType, StageId, TreeState, Wire,
} from './types';
import { PROJECT_TYPES, STAGE_IDS } from './types';
import { apply, emptyTree, validate } from './reducer';
import { cardsInView, hasOwn, helpAsked, inkInView } from './view';
import { STARTER_KINDS, kindPrompt, stuckKinds } from './stages';
import { EXAMPLES, PROBLEM_EXAMPLES, openerFrames, otherApproaches, startOffline, stuckExample, stuckOpeners } from './stuck';

/**
 * The placeholder an empty line shows is worded in shared/stages.ts, not here. So that the openers can be
 * held to "never the placeholder" whatever it comes to say, a test can stand one in (`withPlaceholder`);
 * left alone, `kindPrompt` is the real one.
 */
const shownAs = vi.hoisted(() => ({ prompt: null as string | null }));
vi.mock('./stages', async (importOriginal) => {
  const real = await importOriginal<typeof import('./stages')>();
  return { ...real, kindPrompt: (kind: CardKind, project?: ProjectType): string => shownAs.prompt ?? real.kindPrompt(kind, project) };
});

// ───────────────────────── a scripted sheet ─────────────────────────

class Sim {
  events: GroveEvent[] = [];
  state: TreeState = emptyTree('s1');
  do(body: GroveEventBody, actor: Actor = 'student'): GroveEvent {
    const why = validate(this.state, body, actor);
    if (why !== null) throw new Error(`rejected ${actor} ${body.type}: ${why}`);
    const seq = this.events.length + 1;
    const e: GroveEvent = {
      treeId: 's1', seq, at: new Date(Date.UTC(2026, 11, 3, 9, 0, seq)).toISOString(), actor, body,
      prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
    };
    this.events.push(e);
    this.state = apply(this.state, e);
    return e;
  }
  write(id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void {
    this.do({ type: 'card.written', card: { id, stage, kind, text, ...extra } });
  }
  give(id: string, stage: StageId, kind: CardKind, text: string): void {
    this.do({ type: 'card.given', card: { id, stage, kind, text } }, 'instructor');
  }
  /** The third rung as the server writes it: the ask, then the one start. Nothing is asked of the page first. */
  start(draft: NewCard): void {
    const { stage, kind } = draft;
    const hadOwn = hasOwn(this.state, this.state.tip, stage, kind);
    this.do({ type: 'help.asked', stage, kind, rung: 3, hadOwn }, 'ai');
    this.do({ type: 'ai.asked', requestId: 'r' + this.events.length, role: 'starter', stage, produced: 1, engine: 'offline' }, 'ai');
    this.do({ type: 'card.pencilled', card: { ...draft, hadOwn }, role: 'starter' }, 'ai');
  }
  get tip(): string {
    return this.state.tip;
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

const USE_TEXT: Record<Exclude<ProjectType, 'app'>, string> = {
  cli: 'rota tonight',
  library: 'whoseTurn(date)',
  data: 'Load the rota from the shared file',
  extension: 'The reminder job in notify.ts',
  problem: 'turns = ["Ana", "Ben", "Cy"], night = 4',
};

/** Pages 1 and 2 of a student's own sheet, in their own hand. */
function firstPages(sim: Sim): void {
  sim.write('o1', 1, 'observation', 'Two people turn up to lock the shed on the same night');
  sim.write('o2', 1, 'observation', 'Some nights nobody locks it at all.');
  sim.write('pe', 1, 'person', 'Six housemates sharing one bike shed');
  sim.write('pr', 2, 'problem', 'Nobody knows whose turn it is to lock the shed');
  sim.write('td', 2, 'today', 'They ask in the group chat and hope someone answers');
  sim.write('sg', 2, 'signal', 'The shed is locked every night for a month');
}

/** A sheet with ink on every page, all of it the student's own. On an app it also has a cut branch. */
function filled(project: ProjectType): Sim {
  const sim = planted(project);
  firstPages(sim);
  sim.write('a1', 3, 'approach', 'A shared rota page everyone can open');
  if (project === 'app') {
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'alt', name: 'Padlock', splitBranchId: 'main', splitName: 'Rota page' });
    sim.write('a2', 3, 'approach', 'A padlock that texts the next person');
    sim.do({ type: 'branch.pruned', branchId: 'alt', reason: 'It costs more than the bikes are worth' });
  }
  sim.write('f1', 4, 'feature', 'See whose turn it is tonight');
  sim.write('f2', 4, 'feature', 'Swap a turn with someone');
  sim.write('c1', 4, 'cut', 'Reminders by text message');
  if (project === 'app') sim.write('sc', 5, 'screen', 'Tonight', { wire: wire3, shows: ['f1'], isStart: true });
  else sim.write('u1', 5, 'use', USE_TEXT[project], { shows: ['f1'] });
  sim.write('d1', 6, 'data', 'The rota: one name per night');
  sim.write('r1', 6, 'rule', 'Only the person whose turn it is can swap it');
  return sim;
}

/** A fixed brief on a command-line project: seven marks came with the assignment. */
const BRIEF: [string, StageId, CardKind, string][] = [
  ['g-who', 1, 'person', 'The six lab TAs of CS 147, and Noor, the head TA, who keeps the rota.'],
  ['g-problem', 2, 'problem', 'When two TAs swap a lab shift the rota does not change, so nobody can be sure who is covering a lab until someone does not turn up.'],
  ['g-today', 2, 'today', 'Swaps are agreed in the TA group chat. Noor copies them into the rota spreadsheet by hand when she sees them, usually a day or two later.'],
  ['g-approach', 3, 'approach', 'A command-line tool the lab TAs run on the course server, where they already log in to mark.'],
  ['g-swap', 4, 'feature', 'Swap a shift: one TA hands a lab shift to another, and the rota changes straight away.'],
  ['g-cover', 4, 'feature', 'Show who is covering a lab, so anyone can check before they set off.'],
  ['g-rule', 6, 'rule', 'The rota is one plain-text file in the course repository. The tool keeps nothing anywhere else.'],
];
const BRIEF_TEXT = 'The lab TAs for this course swap shifts in a group chat, the rota never catches up, and every few weeks a lab starts with nobody there to run it.';

/** The sheet as it arrives: the brief, and nothing of the student's yet. */
function cliBrief(): Sim {
  const sim = planted('cli', 'The lab rota tool');
  for (const [id, stage, kind, text] of BRIEF) sim.give(id, stage, kind, text);
  return sim;
}
/** The same sheet once the student has written a little of their own. */
function cliSheet(): Sim {
  const sim = cliBrief();
  sim.write('o1', 1, 'observation', 'Last Tuesday the two o’clock lab began with nobody at the front');
  sim.write('sg', 2, 'signal', 'A whole term goes by with no lab left uncovered');
  sim.write('u1', 5, 'use', 'rota swap <from> <to> <slot>', { shows: ['g-swap'], isStart: true });
  return sim;
}

const PAIRS_TITLE = 'Two numbers that add up to a target';
const BY_HAND = 'For [2, 7, 11, 15] and 9 I took each number and looked along the rest for its partner';

/**
 * A coding problem, all of it in the student's own hand: a mark on every line, and one step no case tries yet.
 * `say` rewrites each mark before it is written (to make every one of them long, say).
 */
function problemSheet(say: (text: string) => string = (text) => text): Sim {
  const sim = planted('problem', PAIRS_TITLE);
  const write = (id: string, stage: StageId, kind: CardKind, text: string, extra: Partial<NewCard> = {}): void => sim.write(id, stage, kind, say(text), extra);
  write('o1', 1, 'observation', 'The list can hold 100,000 numbers, and they are in no order');
  write('o2', 1, 'observation', 'There is always exactly one pair that works');
  write('pe', 1, 'person', 'Someone matching two payments that together make up an invoice');
  write('pr', 2, 'problem', 'Given a list of numbers and a target, return the positions of the two that add up to it');
  write('td', 2, 'today', BY_HAND);
  write('sg', 2, 'signal', 'It matches my answers by hand, and 100,000 numbers take under a second');
  write('a1', 3, 'approach', 'Check every pair of numbers until one adds up to the target');
  write('f1', 4, 'feature', 'Go through the numbers one at a time');
  write('f2', 4, 'feature', 'Look up whether the partner of this number was seen before');
  write('c1', 4, 'cut', 'A list with no pair that works');
  write('u1', 5, 'use', 'nums = [2, 7, 11, 15], target = 9', { shows: ['f1'] });
  write('d1', 6, 'data', 'The numbers seen so far and where each one was, in a table');
  write('r1', 6, 'rule', 'It looks at each number once');
  return sim;
}

/** The same problem set as a fixed brief: what goes in, what is asked and one limit came with the assignment. */
const PROBLEM_BRIEF: [string, StageId, CardKind, string][] = [
  ['g-size', 1, 'observation', 'The list holds between 2 and 100,000 whole numbers, in no particular order.'],
  ['g-problem', 2, 'problem', 'Given a list of whole numbers and a target, return the positions of the two numbers that add up to the target.'],
  ['g-limit', 6, 'rule', 'A list of 100,000 numbers is answered in under a second.'],
];
function problemBrief(): Sim {
  const sim = planted('problem', PAIRS_TITLE);
  for (const [id, stage, kind, text] of PROBLEM_BRIEF) sim.give(id, stage, kind, text);
  return sim;
}

// ───────────────────────── what the tests look for ─────────────────────────

const ALL_KINDS: CardKind[] = [
  'observation', 'person', 'problem', 'today', 'signal', 'approach', 'tradeoff', 'feature', 'done', 'cut',
  'screen', 'use', 'example', 'guard', 'data', 'rule', 'question', 'answer', 'note',
];
const NOT_LINES: CardKind[] = ['tradeoff', 'done', 'example', 'guard', 'question', 'answer', 'note'];

/** Every line of a sheet of this project: a top-level kind on its own stage. */
function lines(project: ProjectType): { stage: StageId; kind: CardKind }[] {
  return STAGE_IDS.flatMap((stage) => stuckKinds(stage, project).map((kind) => ({ stage, kind })));
}

/** A word that says what to build or how to solve it — the rule every opener is held to. */
const IDEA = new RegExp('\\b(' + [
  'remind\\w*', 'notif\\w*', 'alerts?', 'alarms?', 'timers?', 'texts?', 'emails?', 'sms', 'messages?', 'chats?', 'apps?', 'websites?',
  'pages?', 'buttons?', 'forms?', 'spreadsheets?', 'calendars?', 'databases?', 'dashboards?', 'charts?', 'schedul\\w*', 'rotas?',
  'trackers?', 'sort\\w*', 'hash\\w*', 'lists?', 'tables?', 'maps?', 'sets?', 'arrays?', 'stacks?', 'queues?', 'loops?', 'pointers?',
  'index\\w*', 'cach\\w*', 'memo\\w*', 'recurs\\w*', 'binary', 'search\\w*', 'dictionar\\w*', 'counters?', 'sums?',
].join('|') + ')\\b', 'i');
/** The words a suggestion is made of. */
const SUGGESTS = /\b(you could|you might|try|how about|what if you|such as|for example|for instance|e\.g|maybe|perhaps|why not|consider)\b/i;

const quotes = (t: string): string[] => [...t.matchAll(/“([^”]*)”/g)].map((m) => m[1]);
const flat = (t: string): string => t.replace(/[“”"]/g, "'").replace(/\s+/g, ' ').trim();
/** Is this quoted snippet really the start of that mark? */
const isFrom = (snippet: string, c: Card): boolean => flat(c.text).startsWith(snippet.replace(/…$/, ''));

/** An opener or a placeholder as the two are compared: its blanks, its trailing colon and its capitals aside. */
const bare = (t: string): string => t.replace(/…/g, ' ').replace(/\s+/g, ' ').trim().replace(/[\s:]+$/, '').toLowerCase();
/** The words of an opener, its blanks aside. */
const wordsIn = (t: string): string[] => t.replace(/…/g, ' ').split(/\s+/).filter((w) => /[a-z]/i.test(w));

/**
 * Openers as the page hands them over: at most three, each a few words to type on from or a frame with
 * blanks to fill — never a sentence, a question, an idea or a suggestion. `carried` is the student's own
 * words inside one (the person they named), which are theirs and are left out of the count.
 */
function wellFormed(openers: string[], carried = ''): void {
  expect(Array.isArray(openers)).toBe(true);
  expect(openers.length).toBeLessThanOrEqual(3);
  expect(new Set(openers.map(bare)).size).toBe(openers.length);
  for (const t of openers) {
    expect(typeof t).toBe('string');
    expect(t, t).toMatch(/^(?:…|[A-Z])/);             // sentence case, or a blank to fill first
    expect(t, t).toMatch(/(?: |…)$/);                 // typed on from, or a blank to fill last
    expect(t, t).not.toMatch(/[.?!]\s*$/);            // not a finished sentence, and not a question
    expect(t, t).not.toMatch(/[“”"\n]|\s{2}/);
    const fixed = carried ? t.replace(new RegExp(carried, 'i'), '') : t;
    expect(wordsIn(fixed).length, t).toBeGreaterThanOrEqual(1);
    expect(wordsIn(fixed).length, t).toBeLessThanOrEqual(7);
    expect(IDEA.test(fixed), t).toBe(false);
    expect(SUGGESTS.test(t), t).toBe(false);
  }
}

/** Sentences in a starting idea, the quoted words of the student's mark counting as one thing. */
const sentences = (t: string): number => (t.replace(/“[^”]*”/g, 'Q').match(/[.!?]+(?=\s|$)/g) ?? []).length;

// ───────────────────────── rung 1 ─────────────────────────

/** The person on `firstPages`, as an opener carries them mid-sentence. */
const HOUSEMATES = 'six housemates sharing one bike shed';

/** Stand a placeholder in for every empty line while `run` runs (the real ones are another module's wording). */
function withPlaceholder(prompt: string, run: () => void): void {
  shownAs.prompt = prompt;
  try {
    run();
  } finally {
    shownAs.prompt = null;
  }
}
/** A placeholder that is nobody's opener: under it, every frame of a line is there to be handed over. */
const NO_OPENER = 'Write here…';
/** A test of the openers' exact wording, which must not move when the placeholders in shared/stages.ts are reworded. */
const worded = (name: string, run: () => void): void => {
  it(name, () => withPlaceholder(NO_OPENER, run));
};

describe('stuckOpeners — the first words of a sentence (rung 1)', () => {
  const openers = (sim: Sim, stage: StageId, kind: CardKind, leaf = sim.tip): string[] => stuckOpeners(sim.state, leaf, stage, kind);

  it('gives three well-formed openers for every line of every project, on an empty sheet and a full one', () => {
    for (const project of PROJECT_TYPES) {
      const empty = planted(project);
      const full = filled(project);
      const found = lines(project);
      expect(found.length).toBeGreaterThanOrEqual(11);
      for (const { stage, kind } of found) {
        const a = openers(empty, stage, kind);
        const b = openers(full, stage, kind);
        expect(a, `${project} ${kind}`).toHaveLength(3);
        expect(b, `${project} ${kind}`).toHaveLength(3);
        wellFormed(a);
        wellFormed(b, HOUSEMATES);
      }
    }
  });

  it('never carries an idea: every frame of every line of every project is a frame and nothing more', () => {
    for (const project of PROJECT_TYPES) {
      for (const { stage, kind } of lines(project)) {
        const frames = openerFrames(project, kind);
        // Enough that three are left once the line's own placeholder is taken out.
        expect(frames.length, `${project} ${kind}`).toBeGreaterThanOrEqual(4);
        expect(new Set(frames.map(bare)).size, `${project} ${kind}`).toBe(frames.length);
        for (const frame of frames) {
          // A frame that calls for someone is held to the rule with anyone in it.
          wellFormed([frame.replace('{Person}', 'They').replace('{person}', 'they')]);
          expect(frame, frame).not.toMatch(/\b(you could|should|ought|idea|suggest\w*|option|instead)\b/i);
        }
        // What the page hands over is picked from those, in their order, and from nowhere else.
        const empty = planted(project);
        const given = openers(empty, stage, kind);
        const at = given.map((o) => frames.indexOf(o));
        expect(at.every((i) => i >= 0), `${project} ${kind}: ${given.join(' | ')}`).toBe(true);
        expect([...at].sort((x, y) => x - y)).toEqual(at);
      }
    }
    // No frame of a coding problem names a method: nothing to keep things in, no order to go in.
    for (const { kind } of lines('problem')) {
      for (const frame of openerFrames('problem', kind)) {
        expect(frame, frame).not.toMatch(/\b(each one once|one pass|two ends|from both ends|in order|sorted|seen before|look ?up|divide|halve|smaller problems?)\b/i);
      }
    }
  });

  it('is never the opener the line already shows as its placeholder', () => {
    // The placeholders as they are worded today…
    for (const project of PROJECT_TYPES) {
      for (const sim of [planted(project), filled(project)]) {
        for (const { stage, kind } of lines(project)) {
          const shown = bare(kindPrompt(kind, project));
          for (const o of openers(sim, stage, kind)) expect(bare(o), `${project} ${kind}: ${o}`).not.toBe(shown);
        }
      }
    }
    // …and however they come to be worded: whichever frame the line shows, that one is not handed over again.
    for (const project of PROJECT_TYPES) {
      const empty = planted(project);
      for (const { stage, kind } of lines(project)) {
        for (const frame of openerFrames(project, kind).filter((f) => !f.includes('{'))) {
          for (const prompt of [`${frame.trimEnd()}…`, frame.toUpperCase(), `  ${frame.trimEnd().replace(/:$/, '')} `]) {
            withPlaceholder(prompt, () => {
              const given = openers(empty, stage, kind);
              expect(given.map(bare), `${project} ${kind} shown as “${prompt}”`).not.toContain(bare(frame));
              expect(given, `${project} ${kind} shown as “${prompt}”`).toHaveLength(3);
              wellFormed(given);
            });
          }
        }
      }
    }
  });

  it('drops an opener that says no more than the placeholder, and keeps one that says more', () => {
    const sim = planted('app');
    withPlaceholder('The simplest way that works: …', () => {
      expect(openers(sim, 3, 'approach')).not.toContain('The simplest way: ');
      expect(openers(sim, 3, 'approach')).toHaveLength(3);
    });
    withPlaceholder('It must…', () => {
      expect(openers(sim, 6, 'rule')).toContain('It must never ');
    });
    withPlaceholder('Today they…', () => {
      expect(openers(sim, 2, 'today')).not.toContain('Today, they ');
      // With someone named, the opener says more than the placeholder does.
      const named = planted('app');
      firstPages(named);
      expect(openers(named, 2, 'today')[0]).toBe(`Today, ${HOUSEMATES} `);
    });
  });

  worded('carries the person the student named, in their own words, where the frame calls for someone', () => {
    const sim = planted('app');
    firstPages(sim);
    expect(openers(sim, 2, 'today')).toContain(`Today, ${HOUSEMATES} `);
    expect(openers(sim, 2, 'signal')).toContain(`It is better when ${HOUSEMATES} can `);
    expect(openers(sim, 2, 'problem')).toContain('Six housemates sharing one bike shed can’t … because …');
    // With nobody named the plain frame is used.
    const empty = planted('app');
    expect(openers(empty, 2, 'today')).toContain('Today, they ');
    expect(openers(empty, 2, 'signal')).toContain('It is better when they can ');
    expect(openers(empty, 2, 'problem')).toContain('… can’t … because …');

    const naming = (person: string): string[] => {
      const s = planted('app');
      s.write('pe', 1, 'person', person);
      return openers(s, 2, 'today');
    };
    // The spec's own example; a name keeps its capital; a mark is quoted exactly, up to its first clause.
    expect(naming('The four flatmates')[0]).toBe('Today, the four flatmates ');
    expect(naming('Noor, the head TA, who keeps the rota')[0]).toBe('Today, Noor ');
    expect(naming('The couple at number 9, who own the ladder and the drill.')[0]).toBe('Today, the couple at number 9 ');
    expect(naming('Anyone who cycles to work')[0]).toBe('Today, anyone who cycles to work ');
    expect(naming('  my   "little" sister.  She is nine. ')[0]).toBe("Today, my 'little' sister ");
    // Over forty characters it is cut at a relative clause, or failing that at a word — never mid-word, never left dangling.
    expect(naming('Volunteers at the food bank who sort the tins that come in every Thursday')[0]).toBe('Today, volunteers at the food bank ');
    expect(naming('The night-shift nurses on the fourth floor of the old hospital wing')[0]).toBe('Today, the night-shift nurses ');
    expect(naming('Six housemates sharing one bike shed in the big house on Elm Street')[0]).toBe(`Today, ${HOUSEMATES} `);
    for (const person of [
      'Volunteers at the food bank who sort the tins that come in every Thursday',
      'The night-shift nurses on the fourth floor of the old hospital wing',
      'Everybody in the department and all of the visiting researchers from the other campus',
      'Supercalifragilisticexpialidocious-antidisestablishmentarianism',
    ]) {
      const [first] = naming(person);
      const carried = first.replace(/^Today, /, '').trimEnd();
      wellFormed([first], carried === 'they' ? '' : carried);
      if (carried !== 'they') {
        expect(carried.length, first).toBeLessThanOrEqual(40);
        expect(person.toLowerCase().startsWith(carried.toLowerCase()), first).toBe(true);
        expect(person[carried.length] ?? ' ', first).toMatch(/[\s,]/);   // the cut falls between words
        expect(carried, first).not.toMatch(/\b(the|of|on|in|and|who|that)$/i);
      }
    }
  });

  worded('carries nobody the student did not name, and nothing that would read as an idea', () => {
    // The brief's person is the brief's: a fixed brief gets the plain frame.
    const brief = cliBrief();
    for (const { stage, kind } of lines('cli')) {
      for (const o of openers(brief, stage, kind)) expect(o, o).not.toMatch(/TA|Noor|CS 147/);
    }
    expect(openers(brief, 2, 'today')).toContain('Today, they ');
    // Someone they named aloud is named like someone they typed. A rubbed-out mark is nobody.
    const sim = planted('app');
    expect(openers(sim, 2, 'today')).toContain('Today, they ');
    sim.do({ type: 'card.written', card: { id: 'px', stage: 1, kind: 'person', text: 'The night porters', spoken: true } });
    expect(openers(sim, 2, 'today')).toContain('Today, the night porters ');
    sim.do({ type: 'card.erased', cardId: 'px' });
    expect(openers(sim, 2, 'today')).toContain('Today, they ');
    // A name whose own words suggest something, or say what to build, is not carried.
    for (const person of ['Housemates such as the three on the top floor', 'Whoever keeps the spreadsheet', 'People who maybe forget', 'The app team']) {
      const s = planted('app');
      s.write('pe', 1, 'person', person);
      for (const kind of ['problem', 'today', 'signal'] as const) {
        expect(openers(s, 2, kind), person).toEqual(openers(planted('app'), 2, kind));
      }
    }
  });

  it('quotes nothing else from the page: a sheet full of ink with nobody named gets the plain frames', () => {
    for (const project of PROJECT_TYPES) {
      const empty = planted(project);
      const full = filled(project);
      full.do({ type: 'card.erased', cardId: 'pe' });
      for (const { stage, kind } of lines(project)) {
        expect(openers(full, stage, kind), `${project} ${kind}`).toEqual(openers(empty, stage, kind));
      }
      // And with someone named, only they are carried: no other mark's words turn up in an opener.
      const named = filled(project);
      for (const { stage, kind } of lines(project)) {
        for (const o of openers(named, stage, kind)) {
          expect(o.replace(HOUSEMATES, '').replace(/Six housemates sharing one bike shed/, ''), o).not.toMatch(/\b(shed|rota|turns?|lock\w*|chat|swap|padlock)\b/i);
        }
      }
    }
  });

  worded('speaks in the words of the project the sheet is', () => {
    const empty = (project: ProjectType, stage: StageId, kind: CardKind): string[] => openers(planted(project), stage, kind);
    // The pages every built project shares open the same way.
    for (const project of BUILT) {
      for (const [stage, kind] of [[1, 'observation'], [1, 'person'], [2, 'problem'], [2, 'today'], [2, 'signal'], [3, 'approach'], [4, 'cut'], [6, 'rule']] as [StageId, CardKind][]) {
        expect(openerFrames(project, kind), `${project} ${kind}`).toEqual(openerFrames('app', kind));
        expect(empty(project, stage, kind), `${project} ${kind}`).toEqual(empty('app', stage, kind));
      }
    }
    expect(openerFrames('app', 'observation').slice(0, 3)).toEqual(['Every time …, ', 'Last week, ', 'Nobody ever ']);
    expect(openerFrames('app', 'person').slice(0, 2)).toEqual(['The one who feels it most is ', 'It is worst for ']);
    expect(openerFrames('app', 'rule').slice(0, 3)).toEqual(['It must never ', 'Only … can ', 'Always ']);
    // The Sketch line is what the project sketches: a screen, a command, a call, a step, a place in the code, a case.
    const sketch: Record<ProjectType, RegExp> = {
      app: /someone|nothing yet/, cli: /types|runs|command/, library: /caller|call/, data: /run|step/, extension: /code|file|place/, problem: /input/,
    };
    for (const project of PROJECT_TYPES) {
      const kind: CardKind = project === 'app' ? 'screen' : 'use';
      expect(openerFrames(project, kind)[0], project).toMatch(sketch[project]);
      // No two projects sketch in the same words.
      for (const other of PROJECT_TYPES.filter((p) => p !== project)) {
        expect(openerFrames(project, kind), `${project} / ${other}`).not.toEqual(openerFrames(other, other === 'app' ? 'screen' : 'use'));
      }
      if (project !== 'app') {
        for (const { kind: k } of lines(project)) {
          for (const frame of openerFrames(project, k)) expect(frame, `${project}: ${frame}`).not.toMatch(/\bscreens?\b|\bthe app\b/i);
        }
      }
    }
    // A coding problem has its own for every line.
    const said: Partial<Record<CardKind, string[]>> = {
      observation: ['The input is ', 'The answer must ', 'The limits mean '],
      today: ['Take the small case …: first ', 'By hand, I would '],
      signal: ['It is right when ', 'It is fast enough when '],
      feature: ['First, ', 'Then, for each …, ', 'At the end, '],
      cut: ['It does not handle '],
      data: ['It keeps … in a '],
      rule: ['It must never ', 'It always '],
    };
    for (const [kind, first] of Object.entries(said) as [CardKind, string[]][]) {
      expect(openerFrames('problem', kind).slice(0, first.length), kind).toEqual(first);
    }
    expect(openerFrames('problem', 'approach')).not.toContain('A way that looks at each one once: ');
    for (const { kind } of lines('problem')) {
      const frames = openerFrames('problem', kind);
      if (!['approach', 'rule'].includes(kind)) expect(frames, kind).not.toEqual(openerFrames('app', kind));
      for (const frame of frames) {
        expect(frame, frame).not.toMatch(BUILT_WORDS);
        expect(frame, frame).not.toMatch(/leetcode|pencil/i);
      }
    }
  });

  worded('on a way grown through a lens, does not hand the lens’s own opener over again', () => {
    const sim = planted('app');
    firstPages(sim);
    sim.write('a1', 3, 'approach', 'A shared rota page everyone can open');
    expect(openers(sim, 3, 'approach')).toContain('Without building anything new: ');
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Nothing new', splitBranchId: 'way1', splitName: 'Rota page' });
    const lensed = openers(sim, 3, 'approach');
    expect(lensed).not.toContain('Without building anything new: ');
    expect(lensed).toHaveLength(3);
    wellFormed(lensed);
    // The way it was forked from is not seen through the lens, and nor is this one once it is renamed.
    expect(openers(sim, 3, 'approach', 'way1')).toContain('Without building anything new: ');
    sim.do({ type: 'branch.renamed', branchId: 'way2', name: 'A paper sign on the door' });
    expect(openers(sim, 3, 'approach')).toContain('Without building anything new: ');
    // On a coding problem the lenses are its own.
    const problem = planted('problem');
    problem.write('pr', 2, 'problem', 'Given a list of numbers and a target, return the positions of the two that add up to it');
    problem.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Simplest', splitBranchId: 'way1', splitName: 'First way' });
    expect(openers(problem, 3, 'approach')).not.toContain('The simplest way: ');
    expect(openers(problem, 3, 'approach')).toHaveLength(3);
  });

  it('has none for a kind that is not a line on that page', () => {
    for (const project of PROJECT_TYPES) {
      const sim = filled(project);
      for (const stage of STAGE_IDS) {
        for (const kind of NOT_LINES) expect(openers(sim, stage, kind), `${project} ${stage} ${kind}`).toEqual([]);
        // A line of another page is not a line of this one.
        for (const kind of ALL_KINDS.filter((k) => !stuckKinds(stage, project).includes(k))) {
          expect(openers(sim, stage, kind), `${project} ${stage} ${kind}`).toEqual([]);
        }
      }
      expect(openers(sim, 5, project === 'app' ? 'use' : 'screen')).toEqual([]);
      expect(openers(sim, 1, 'bogus' as CardKind)).toEqual([]);
      expect(openers(sim, 0 as StageId, 'observation')).toEqual([]);
    }
  });

  worded('reads a cut branch as that branch saw it, and a leaf that is not there as an empty page', () => {
    const sim = filled('app');
    wellFormed(openers(sim, 3, 'approach', 'alt'));
    expect(openers(sim, 2, 'today', 'alt')).toContain(`Today, ${HOUSEMATES} `);   // the first pages are on every branch
    for (const { stage, kind } of lines('app')) {
      expect(openers(sim, stage, kind, 'nope')).toEqual(openers(planted('app'), stage, kind));
    }
  });

  it('is deterministic', () => {
    for (const sim of [filled('app'), cliSheet(), planted('data'), problemSheet(), problemBrief()]) {
      for (const stage of STAGE_IDS) {
        for (const kind of ALL_KINDS) {
          expect(stuckOpeners(sim.state, sim.tip, stage, kind)).toEqual(stuckOpeners(sim.state, sim.tip, stage, kind));
        }
      }
    }
  });
});

/** A sentence with whatever it quotes taken out: the page's own wording, and nothing of the student's. */
const fixedWording = (t: string): string => t.replace(/“[^”]*”/g, '“”');
/** Words that belong to a thing being built for people, not to a problem being solved. */
const BUILT_WORDS = /\b(features?|screens?|the app|the tool|people it happens to|happens to|cope|today|got better|built|day one)\b/i;

// ───────────────────────── rung 2 ─────────────────────────

/** A subject of either shelf, as the tests read it. */
type Subject = { subject: string; words: string[]; marks: Record<GivenKind, string>; sketch: Partial<Record<ProjectType, string>> };
/** The projects that are things to build. A coding problem is shown examples from a shelf of its own. */
const BUILT = PROJECT_TYPES.filter((p) => p !== 'problem');
const shelfOf = (project: ProjectType): Subject[] => (project === 'problem' ? PROBLEM_EXAMPLES : EXAMPLES);
const leadIn = (project: ProjectType): string => (project === 'problem' ? 'A different problem: ' : 'A different project: ');
/** What the i-th subject on a project's shelf is introduced as. */
const about = (i: number, project: ProjectType = 'app'): string => leadIn(project) + shelfOf(project)[i].subject;
/** A subject's own line for a kind, on a project. */
const lineOf = (sub: Subject, project: ProjectType, kind: CardKind): string =>
  (kind === 'screen' || kind === 'use' ? sub.sketch[project] : sub.marks[kind as GivenKind]) as string;
const long = (t: string): Set<string> => new Set(t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 5));
const shares = (a: string, b: string): string[] => [...long(a)].filter((w) => long(b).has(w));

describe('stuckExample — what one looks like (rung 2)', () => {
  it('has an example for every line of every project, about a different project', () => {
    for (const project of PROJECT_TYPES) {
      for (const { kind } of lines(project)) {
        const ex = stuckExample(project, kind);
        expect(ex, `${project} ${kind}`).not.toBeNull();
        expect(ex!.own).toBe(false);
        expect(ex!.about).toBe(about(0, project));
        expect(ex!.text.trim().length).toBeGreaterThan(8);
      }
    }
  });

  it('keeps at least two unrelated subjects for every line, none of them the demo assignments’ own', () => {
    const DEMO = /\b(rotas?|shifts?|labs?|teaching assistants?|tas?|bikes?|sheds?)\b/i;
    for (const subs of [EXAMPLES, PROBLEM_EXAMPLES] as Subject[][]) {
      expect(subs.length).toBeGreaterThanOrEqual(2);
      expect(new Set(subs.map((e) => e.subject)).size).toBe(subs.length);
      // Two subjects have no word of their own in common.
      for (let i = 0; i < subs.length; i++) {
        for (let j = i + 1; j < subs.length; j++) {
          expect(subs[i].words.filter((w) => subs[j].words.includes(w))).toEqual([]);
        }
      }
    }
    for (const project of PROJECT_TYPES) {
      for (const sub of shelfOf(project)) {
        expect(sub.subject).not.toMatch(DEMO);
        for (const { kind } of lines(project)) {
          const text = lineOf(sub, project, kind);
          expect(typeof text, `${sub.subject} ${project} ${kind}`).toBe('string');
          expect(text.trim().length).toBeGreaterThan(8);
          expect(text).not.toMatch(DEMO);
        }
      }
    }
  });

  it('follows the project type on the Sketch page', () => {
    const texts = PROJECT_TYPES.map((project) => stuckExample(project, project === 'app' ? 'screen' : 'use')!.text);
    expect(new Set(texts).size).toBe(PROJECT_TYPES.length);
    const [screen, command, call, step, place, input] = texts;
    expect(screen).toMatch(/list/);
    expect(screen).toMatch(/button/);
    expect(command).toMatch(/^[a-z]+ [a-z]+ .*--[a-z]+/);
    expect(call).toMatch(/^[A-Za-z]+\([^)]*\)$/);
    expect(step).toMatch(/^[A-Z][a-z]+ /);
    expect(place).toMatch(/\(\)/);
    expect(input).toMatch(/^[a-z]+ = \S/);
  });

  it('is null for a kind that is not a line', () => {
    for (const project of PROJECT_TYPES) {
      for (const kind of NOT_LINES) expect(stuckExample(project, kind)).toBeNull();
      expect(stuckExample(project, project === 'app' ? 'use' : 'screen')).toBeNull();
      expect(stuckExample(project, 'bogus' as CardKind)).toBeNull();
      // Not even when the instructor wrote one for it.
      expect(stuckExample(project, 'done', [{ kind: 'done', text: 'It is done when the list shows today.' }])).toBeNull();
    }
  });

  it("puts the instructor's own example first", () => {
    const extra: HelpExample[] = [
      { kind: 'cut', text: 'Printing. Nobody prints the timetable.' },
      { kind: 'feature', text: '  Mark a book as returned.  ' },
      { kind: 'feature', text: 'A second one that is never reached.' },
      { kind: 'use', text: 'books return <shelfmark>' },
    ];
    for (const project of PROJECT_TYPES) {
      expect(stuckExample(project, 'feature', extra)).toEqual({ about: 'From your instructor', text: 'Mark a book as returned.', own: true });
      // Even when the student's project is about the same thing: the instructor chose it.
      expect(stuckExample(project, 'feature', extra, 'A way to mark a book as returned')!.own).toBe(true);
      // A kind the instructor wrote nothing for still gets the library's.
      expect(stuckExample(project, 'problem', extra)).toEqual({ about: about(0, project), text: shelfOf(project)[0].marks.problem, own: false });
    }
    expect(stuckExample('cli', 'use', extra)).toEqual({ about: 'From your instructor', text: 'books return <shelfmark>', own: true });
    expect(stuckExample('app', 'screen', extra)!.own).toBe(false);
    // An empty example is no example.
    expect(stuckExample('app', 'feature', [{ kind: 'feature', text: '   ' }])!.own).toBe(false);
  });

  it("passes over an example that shares a word of five letters or more with the student's project", () => {
    const theirs = 'Our street keeps losing the shared ladder';
    for (const project of BUILT) {
      for (const { kind } of lines(project)) {
        const ex = stuckExample(project, kind, [], theirs)!;
        expect(ex.about, `${project} ${kind}`).not.toBe(about(0));
        expect(shares(theirs, `${ex.about.replace('A different project: ', '')} ${ex.text}`), `${project} ${kind}: ${ex.text}`).toEqual([]);
      }
    }
    // One word is enough, wherever it sits in the example.
    expect(stuckExample('app', 'observation')!.text).toMatch(/garages/);
    expect(stuckExample('app', 'observation', [], 'Three garages')!.about).toBe(about(1));
    expect(stuckExample('app', 'observation', [], 'Three garages and a rehearsal')!.about).toBe(about(2));
  });

  it("never shows a student an example about their own project's subject", () => {
    for (const project of PROJECT_TYPES) {
      const subs = shelfOf(project);
      for (let i = 0; i < subs.length; i++) {
        for (const { kind } of lines(project)) {
          const mine = stuckExample(project, kind, [], subs[i].words.join(' '))!;
          expect(mine.about, `${project} ${kind}`).not.toBe(about(i, project));
          // Even when the student's own words are the example's, word for word.
          const text = lineOf(subs[i], project, kind);
          expect(stuckExample(project, kind, [], `${subs[i].subject}. ${text}`)!.about, `${project} ${kind}`).not.toBe(about(i, project));
        }
      }
    }
  });

  it('still answers when the brief is long and full of everyday words', () => {
    const theirs = ['The lab rota tool', BRIEF_TEXT, BRIEF[1][3]].join('\n');
    for (const project of PROJECT_TYPES) {
      for (const { kind } of lines(project)) {
        const ex = stuckExample(project, kind, [], theirs);
        expect(ex, `${project} ${kind}`).not.toBeNull();
        expect(ex!.about.startsWith(leadIn(project)), ex!.about).toBe(true);
        expect(ex!.text).not.toMatch(/\b(rota|shift|lab)\b/i);
      }
    }
  });

  it('shows the first when every one would be passed over', () => {
    for (const project of PROJECT_TYPES) {
      const everything = shelfOf(project).flatMap((e) => e.words).join(' ');
      for (const { kind } of lines(project)) {
        expect(stuckExample(project, kind, [], everything)).toEqual(stuckExample(project, kind));
      }
    }
  });

  it('is deterministic and never throws', () => {
    for (const project of [...PROJECT_TYPES, 'nope' as ProjectType, undefined as unknown as ProjectType]) {
      for (const kind of [...ALL_KINDS, 'bogus' as CardKind, undefined as unknown as CardKind]) {
        const junk = [null, 7, { kind }, { kind, text: 9 }] as unknown as HelpExample[];
        expect(() => stuckExample(project, kind, junk, 7 as unknown as string)).not.toThrow();
        expect(() => stuckExample(project, kind, 'x' as unknown as HelpExample[], undefined)).not.toThrow();
        expect(stuckExample(project, kind, [], 'A choir')).toEqual(stuckExample(project, kind, [], 'A choir'));
      }
    }
    // An unknown project is read as an app, as everywhere else.
    expect(stuckExample('nope' as ProjectType, 'screen')).toEqual(stuckExample('app', 'screen'));
  });
});

// ───────────────────────── rung 2 on a coding problem ─────────────────────────

describe('stuckExample — on a coding problem', () => {
  const every = (sub: Subject): string[] => [...Object.values(sub.marks), ...Object.values(sub.sketch)];
  const coding = new Set(PROBLEM_EXAMPLES.flatMap(every));
  const everyday = new Set(EXAMPLES.flatMap(every));
  /** What the server passes as `avoid` for the sheet about pairs: its title, the brief, the problem sentence. */
  const PAIRS = [PAIRS_TITLE, PROBLEM_BRIEF[1][3], 'Given a list of numbers and a target, return the positions of the two that add up to it'].join('\n');

  it('shows a different coding problem on every line, worked the way a problem sheet is written', () => {
    expect(PROBLEM_EXAMPLES.length).toBeGreaterThanOrEqual(3);
    const found = lines('problem');
    for (const { kind } of found) {
      const ex = stuckExample('problem', kind)!;
      expect(ex.own).toBe(false);
      expect(ex.about).toBe('A different problem: deciding whether a string of brackets is balanced');
      expect(ex.text).toBe(lineOf(PROBLEM_EXAMPLES[0], 'problem', kind));
    }
    for (const sub of PROBLEM_EXAMPLES) {
      // Every line of the sheet has one, and nothing else is on the shelf.
      expect(Object.keys(sub.marks).sort()).toEqual(found.map((l) => l.kind).filter((k) => k !== 'use').sort());
      expect(Object.keys(sub.sketch)).toEqual(['problem']);
      // A case is an input written out; a small case by hand names its input and says what was done with it.
      expect(sub.sketch.problem).toMatch(/^[a-z]+ = \S/);
      expect(sub.marks.today).toMatch(/^For .+ I /);
      expect(sub.marks.problem).toMatch(/^Given /);
      for (const text of every(sub)) expect(`${sub.subject} ${text}`).not.toMatch(/leetcode|pencil|\bthe agent\b/i);
    }
    expect(stuckExample('problem', 'use')!.text).toBe('s = "([)]"');
  });

  it("is never about the student's own problem", () => {
    // Nothing on the shelf is about numbers that add up to a target, so a sheet about that is safe on every line…
    for (const { kind } of lines('problem')) {
      const ex = stuckExample('problem', kind, [], PAIRS)!;
      expect(ex.about.startsWith('A different problem: '), ex.about).toBe(true);
      expect(coding.has(ex.text)).toBe(true);
      expect(`${ex.about} ${ex.text}`, kind).not.toMatch(/\b(target|pairs?|adds? up|adding up)\b/i);
    }
    for (const sub of PROBLEM_EXAMPLES) {
      for (const text of every(sub)) expect(`${sub.subject} ${text}`).not.toMatch(/\b(target|pairs?|adds? up|adding up)\b/i);
    }
    // …and a student set one of the shelf's own problems, in words of their own, is shown another.
    const theirs = [
      'Matching parentheses: is every one that opens closed again?',
      'The longest streak of one character in a row',
      'Merge two arrays that are each in order already',
      'Making change: the fewest coins for a sum of money',
    ];
    expect(theirs).toHaveLength(PROBLEM_EXAMPLES.length);
    theirs.forEach((mine, i) => {
      for (const { kind } of lines('problem')) {
        expect(stuckExample('problem', kind, [], mine)!.about, `${mine} · ${kind}`).not.toBe(about(i, 'problem'));
      }
    });
  });

  it("passes over a problem that shares a word of five letters or more with the student's", () => {
    const theirs = 'Say whether the brackets in a string are balanced';
    for (const { kind } of lines('problem')) {
      const ex = stuckExample('problem', kind, [], theirs)!;
      expect(ex.about, kind).not.toBe(about(0, 'problem'));
      expect(shares(theirs, `${ex.about.replace('A different problem: ', '')} ${ex.text}`), `${kind}: ${ex.text}`).toEqual([]);
    }
    // Both problems about a string are passed over; the next one is about lists.
    expect(stuckExample('problem', 'observation', [], theirs)!.about).toBe(about(2, 'problem'));
    expect(stuckExample('problem', 'observation', [], `${theirs}, or two lists merged`)!.about).toBe(about(3, 'problem'));
  });

  it('keeps the two shelves apart: coding problems only on a coding problem, and nothing else there', () => {
    for (const text of coding) expect(everyday.has(text)).toBe(false);
    const avoids = [
      undefined, '', PAIRS, 'Our street keeps losing the shared ladder', BRIEF_TEXT,
      EXAMPLES.flatMap((e) => e.words).join(' '),
      PROBLEM_EXAMPLES.flatMap((e) => e.words).join(' '),
      [...EXAMPLES, ...PROBLEM_EXAMPLES].flatMap((e) => [e.subject, ...e.words]).join(' '),
    ];
    for (const project of PROJECT_TYPES) {
      for (const { kind } of lines(project)) {
        for (const avoid of avoids) {
          const ex = stuckExample(project, kind, [], avoid)!;
          expect(ex, `${project} ${kind}`).not.toBeNull();
          const onProblem = project === 'problem';
          expect(ex.about.startsWith(onProblem ? 'A different problem: ' : 'A different project: '), `${project} ${kind}: ${ex.about}`).toBe(true);
          expect(coding.has(ex.text), `${project} ${kind}: ${ex.text}`).toBe(onProblem);
          expect(everyday.has(ex.text), `${project} ${kind}: ${ex.text}`).toBe(!onProblem);
        }
      }
    }
  });

  it("still puts the instructor's own example first", () => {
    const extra: HelpExample[] = [
      { kind: 'today', text: 'For "level" I compared the first letter with the last, then moved one in from each end.' },
      { kind: 'use', text: 'word = "level"' },
    ];
    expect(stuckExample('problem', 'today', extra, PAIRS)).toEqual({ about: 'From your instructor', text: extra[0].text, own: true });
    expect(stuckExample('problem', 'use', extra)).toEqual({ about: 'From your instructor', text: 'word = "level"', own: true });
    expect(stuckExample('problem', 'approach', extra)!.about).toBe(about(0, 'problem'));
  });
});

// ───────────────────────── rung 3, offline ─────────────────────────

describe('startOffline — one starting idea (rung 3, without a model)', () => {
  it('starts only the lines the agent may start', () => {
    for (const project of PROJECT_TYPES) {
      const sim = filled(project);
      for (const kind of ALL_KINDS.filter((k) => !STARTER_KINDS.includes(k))) {
        for (const stage of STAGE_IDS) expect(startOffline(sim.state, sim.tip, stage, kind), `${project} ${kind}`).toEqual([]);
      }
      expect(startOffline(sim.state, sim.tip, 1, 'bogus' as CardKind)).toEqual([]);
    }
  });

  it('has nothing to offer on an empty sheet', () => {
    for (const project of PROJECT_TYPES) {
      const sim = planted(project);
      for (const kind of STARTER_KINDS) {
        for (const stage of STAGE_IDS) expect(startOffline(sim.state, sim.tip, stage, kind)).toEqual([]);
      }
    }
  });

  it('gives one idea, in one or two sentences, around a mark already in ink on the page', () => {
    for (const project of PROJECT_TYPES) {
      const sim = filled(project);
      for (const { stage, kind } of lines(project).filter((l) => STARTER_KINDS.includes(l.kind))) {
        const drafts = startOffline(sim.state, sim.tip, stage, kind);
        expect(drafts, `${project} ${kind}`).toHaveLength(1);
        const d = drafts[0];
        expect(d.stage).toBe(stage);
        expect(d.kind).toBe(kind);
        expect(d.id).toMatch(/^c_?[0-9a-z]{10}$/);
        expect(Object.keys(d).sort()).toEqual(['fromId', 'id', 'kind', 'stage', 'text']);
        expect(d.text.length).toBeLessThanOrEqual(240);
        expect(sentences(d.text), d.text).toBeGreaterThanOrEqual(1);
        expect(sentences(d.text), d.text).toBeLessThanOrEqual(2);
        expect(d.text).toMatch(/^[A-Z]/);
        expect(d.text).toMatch(/\.$/);
        // It grew from a real mark, in ink, in view, on this page or an earlier one — and says so in its words.
        const from = inkInView(sim.state, sim.tip).find((c) => c.id === d.fromId);
        expect(from, `${project} ${kind}`).toBeDefined();
        expect(from!.stage).toBeLessThanOrEqual(stage);
        expect(from!.kind).not.toBe(kind);
        const [words] = quotes(d.text);
        expect(words).toBeDefined();
        expect(isFrom(words, from!)).toBe(true);
        // The record would take it as it stands.
        expect(() => sim.start(d)).not.toThrow();
      }
    }
  });

  it('grows from a mark the brief gave when the student has written nothing yet', () => {
    const sim = cliBrief();
    const [signal] = startOffline(sim.state, sim.tip, 2, 'signal');
    expect(signal.fromId).toBe('g-problem');
    expect(signal.text).toBe('A whole month goes by without this happening once: “When two TAs swap a lab shift the rota does not change, so…”.');
    const [feature] = startOffline(sim.state, sim.tip, 4, 'feature');
    expect(sim.state.cards[feature.fromId!].origin).toBe('instructor');
    // The student's own mark is preferred once there is one.
    const own = cliSheet();
    const [problem] = startOffline(own.state, own.tip, 2, 'problem');
    expect(problem.fromId).toBe('o1');
  });

  it('words an approach for the kind of project it is', () => {
    const said: Record<ProjectType, RegExp> = {
      app: /one page/, cli: /one command/, library: /one call/, data: /one job/, extension: /one small change/,
      problem: /by machine exactly what you did by hand/,
    };
    for (const project of PROJECT_TYPES) {
      const sim = planted(project);
      firstPages(sim);
      const [d] = startOffline(sim.state, sim.tip, 3, 'approach');
      expect(d.text, project).toMatch(said[project]);
      expect(d.fromId).toBe('td');
    }
    const app = planted('app');
    firstPages(app);
    expect(startOffline(app.state, app.tip, 3, 'approach')[0].text).toBe(
      'Keep what they already do — “They ask in the group chat and hope someone answers” — and add one page that anyone can open to show where things stand right now.',
    );
  });

  it('gives a different idea each time it is asked again, until it has none left', () => {
    for (const project of PROJECT_TYPES) {
      for (const { stage, kind } of lines(project).filter((l) => STARTER_KINDS.includes(l.kind))) {
        const sim = filled(project);
        const seen: string[] = [];
        for (let ask = 0; ask < 12; ask++) {
          const drafts = startOffline(sim.state, sim.tip, stage, kind);
          if (!drafts.length) break;
          expect(seen, `${project} ${kind}`).not.toContain(drafts[0].text);
          seen.push(drafts[0].text);
          sim.start(drafts[0]);
        }
        expect(seen.length, `${project} ${kind}`).toBeGreaterThanOrEqual(2);
        expect(seen.length).toBeLessThan(12);
        // Once the ideas have run out they stay run out.
        expect(startOffline(sim.state, sim.tip, stage, kind)).toEqual([]);
      }
    }
  });

  it('counts a start in any state: inked, reworded or rubbed out', () => {
    const sim = filled('app');
    const [first] = startOffline(sim.state, sim.tip, 2, 'signal');
    sim.start(first);
    sim.do({ type: 'card.edited', cardId: first.id, text: 'Nobody has to ask in the chat for a month' });
    const [second] = startOffline(sim.state, sim.tip, 2, 'signal');
    expect(second.text).not.toBe(first.text);
    sim.start(second);
    sim.do({ type: 'card.erased', cardId: second.id });
    const [third] = startOffline(sim.state, sim.tip, 2, 'signal');
    expect([first.text, second.text]).not.toContain(third.text);
    sim.start(third);
    sim.do({ type: 'card.inked', cardId: third.id, reason: 'It is what I would look for' });
    expect(startOffline(sim.state, sim.tip, 2, 'signal')).toEqual([]);
  });

  it('never repeats a mark of that kind already on the line', () => {
    for (const project of PROJECT_TYPES) {
      for (const { stage, kind } of lines(project).filter((l) => STARTER_KINDS.includes(l.kind))) {
        const sim = filled(project);
        const [first] = startOffline(sim.state, sim.tip, stage, kind);
        // The student writes the very same thing themselves, give or take the punctuation.
        sim.write('same', stage, kind, first.text.toUpperCase().replace(/[.“”]/g, ''));
        const next = startOffline(sim.state, sim.tip, stage, kind);
        expect(next, `${project} ${kind}`).toHaveLength(1);
        expect(next[0].text).not.toBe(first.text);
        const onLine = cardsInView(sim.state, sim.tip, { stage }).filter((c) => c.kind === kind).map((c) => c.text);
        expect(onLine).not.toContain(next[0].text);
      }
    }
  });

  it('is the same idea for the same page, and only on the line’s own page', () => {
    const sim = filled('app');
    for (const kind of STARTER_KINDS) {
      const own = lines('app').find((l) => l.kind === kind)!.stage;
      const [a] = startOffline(sim.state, sim.tip, own, kind);
      const [b] = startOffline(sim.state, sim.tip, own, kind);
      expect({ ...a, id: '' }).toEqual({ ...b, id: '' });
      expect(a.id).not.toBe(b.id);
      for (const stage of STAGE_IDS.filter((x) => x !== own)) expect(startOffline(sim.state, sim.tip, stage, kind)).toEqual([]);
    }
  });
});

// ───────────────────────── rung 3 on a coding problem ─────────────────────────

describe('startOffline — on a coding problem', () => {
  const starterLines = lines('problem').filter((l) => STARTER_KINDS.includes(l.kind));
  const hand = '“For [2, 7, 11, 15] and 9 I took each number and looked…”';

  it('gives one idea for each line the agent may start: one or two sentences, grown from a mark on the page', () => {
    expect(starterLines.map((l) => l.kind)).toEqual(STARTER_KINDS);
    for (const { stage, kind } of starterLines) {
      const sim = problemSheet();
      const drafts = startOffline(sim.state, sim.tip, stage, kind);
      expect(drafts, kind).toHaveLength(1);
      const d = drafts[0];
      expect(Object.keys(d).sort()).toEqual(['fromId', 'id', 'kind', 'stage', 'text']);   // top-level: no parent, so never a cost or a "done when"
      expect(d.kind).toBe(kind);
      expect(d.stage).toBe(stage);
      expect(sentences(d.text), d.text).toBeGreaterThanOrEqual(1);
      expect(sentences(d.text), d.text).toBeLessThanOrEqual(2);
      expect(d.text.length).toBeLessThanOrEqual(240);
      expect(d.text).toMatch(/^[A-Z]/);
      expect(d.text).toMatch(/\.$/);
      expect(typeof d.fromId).toBe('string');
      const from = inkInView(sim.state, sim.tip).find((c) => c.id === d.fromId);
      expect(from, kind).toBeDefined();
      expect(from!.stage).toBeLessThanOrEqual(stage);
      expect(from!.kind).not.toBe(kind);
      const [words] = quotes(d.text);
      expect(isFrom(words, from!), d.text).toBe(true);
      expect(() => sim.start(d)).not.toThrow();
    }
  });

  it('starts from what was done by hand, from the way chosen, and from a step', () => {
    const sim = problemSheet();
    const start = (stage: StageId, kind: CardKind): NewCard => startOffline(sim.state, sim.tip, stage, kind)[0];
    expect(start(3, 'approach')).toMatchObject({
      fromId: 'td',
      text: `Do by machine exactly what you did by hand: ${hand}. It gives you an answer you can trust, and something to check any other way against.`,
    });
    expect(start(4, 'feature')).toMatchObject({
      fromId: 'a1',
      text: 'Read the input and set up whatever this way needs before it begins: “Check every pair of numbers until one adds up to the target”.',
    });
    expect(start(6, 'data')).toMatchObject({
      fromId: 'f1',
      text: 'What this step needs from the items already seen, kept so that it can be found without going through them all again: “Go through the numbers one at a time”.',
    });
    expect(start(2, 'signal')).toMatchObject({
      fromId: 'td',
      text: `It gives the answer worked out by hand — ${hand} — and the same holds for every other small input you can check yourself.`,
    });
    expect(start(2, 'today').fromId).toBe('pr');
    expect(start(4, 'cut').fromId).toBe('pr');
    expect(start(6, 'rule').fromId).toBe('sg');
  });

  it('never says what a way costs, when a step is done, what a case should give, or anything about building for people', () => {
    // The third sheet is the first with every mark long, so every quote is cut at sixty characters.
    const long = (): Sim => problemSheet((text) => `${text} and then a good deal more that carries on well past sixty characters in all`);
    for (const sheet of [() => problemSheet(), () => filled('problem'), long]) {
      for (const { stage, kind } of starterLines) {
        const sim = sheet();
        let ideas = 0;
        for (let ask = 0; ask < 12; ask++) {
          const [d] = startOffline(sim.state, sim.tip, stage, kind);
          if (!d) break;
          ideas += 1;
          const own = fixedWording(d.text);
          expect(own, d.text).not.toMatch(/\b(slow|fast|quick|memory use|costs?|done when|should give|would catch|O\()/i);
          expect(own, d.text).not.toMatch(/\b(the app|screens?|features?|one page|anyone can open|neighbours?|leetcode|pencil)\b/i);
          expect(d.text.length).toBeLessThanOrEqual(240);
          expect(sentences(d.text), d.text).toBeLessThanOrEqual(2);
          expect(quotes(d.text), d.text).toHaveLength(1);
          sim.start(d);
        }
        // No idea is lost to its length: a long mark is quoted short, and the idea still fits.
        expect(ideas, kind).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('grows from the brief when the student has written nothing, and says whose working it was', () => {
    const sim = problemBrief();
    const [today] = startOffline(sim.state, sim.tip, 2, 'today');
    expect(today.fromId).toBe('g-problem');
    expect(sim.state.cards[today.fromId!].origin).toBe('instructor');
    expect(today.text).toBe(
      'Take an input of three or four items and work this out for it by hand, writing down each thing you look at: “Given a list of whole numbers and a target, return the…”.',
    );
    expect(startOffline(sim.state, sim.tip, 3, 'approach')[0].text).toMatch(/^One function that looks at every possibility in turn, keeping whatever answers this: “Given a list/);
    // A small case the brief worked by hand is not something the student did.
    sim.give('g-hand', 2, 'today', 'For [3, 5, 8] and 13 the answer is positions 1 and 2, because 5 and 8 make 13.');
    const [given] = startOffline(sim.state, sim.tip, 3, 'approach');
    expect(given.fromId).toBe('g-hand');
    expect(given.text).toMatch(/^Do by machine exactly what the brief does by hand: “For \[3, 5, 8\]/);
    // The student's own working is preferred once there is some.
    sim.write('td', 2, 'today', BY_HAND);
    expect(startOffline(sim.state, sim.tip, 3, 'approach')[0]).toMatchObject({ fromId: 'td' });
    expect(startOffline(sim.state, sim.tip, 3, 'approach')[0].text).toMatch(/what you did by hand/);
  });

  it('has nothing to offer when there is nothing on the page to grow from', () => {
    const empty = planted('problem');
    for (const { stage, kind } of starterLines) expect(startOffline(empty.state, empty.tip, stage, kind)).toEqual([]);
    // Only what is noticed so far: nothing above the Shape page for a step to grow from.
    const early = planted('problem');
    early.write('o1', 1, 'observation', 'The list can hold 100,000 numbers');
    expect(startOffline(early.state, early.tip, 4, 'feature')).toEqual([]);
    expect(startOffline(early.state, early.tip, 6, 'data')).toEqual([]);
    // And never for a line the agent does not start, or a line off its own page.
    const sim = problemSheet();
    for (const kind of ['observation', 'person', 'use', 'tradeoff', 'done', 'example', 'guard'] as CardKind[]) {
      for (const stage of STAGE_IDS) expect(startOffline(sim.state, sim.tip, stage, kind), kind).toEqual([]);
    }
    expect(startOffline(sim.state, sim.tip, 2, 'approach')).toEqual([]);
  });

  it('leaves the starts of every other project as they were', () => {
    for (const project of BUILT) {
      const sim = filled(project);
      for (const { stage, kind } of lines(project).filter((l) => STARTER_KINDS.includes(l.kind))) {
        const [d] = startOffline(sim.state, sim.tip, stage, kind);
        expect(d.text, `${project} ${kind}`).not.toMatch(/by machine|worked out by hand|this way needs|every possibility|the problem rules out/);
      }
    }
    const app = filled('app');
    expect(startOffline(app.state, app.tip, 4, 'feature')[0].text).toBe('Show the answer to this at any moment, to anyone who asks: “Nobody knows whose turn it is to lock the shed”.');
  });
});

// ───────────────────────── rung 3 on another way ─────────────────────────

const FIRST_WAY = 'A shared rota page everyone can open';

/**
 * Pages 1 and 2 in the student's own hand and a first way with its approach; then another way is grown on
 * the Approaches page and the student is standing on it, with nothing written there yet. `name` is what the
 * new way is called — a lens, or anything else.
 */
function twoWays(project: ProjectType, name: string, first: string | null = FIRST_WAY): Sim {
  const sim = planted(project);
  firstPages(sim);
  if (first !== null) sim.write('a1', 3, 'approach', first);
  sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name, splitBranchId: 'way1', splitName: 'First way' });
  return sim;
}

const PAIRS_PROBLEM = 'Given a list of numbers and a target, return the positions of the two that add up to it';
const EVERY_PAIR = 'Check every pair of numbers until one adds up to the target';

/** The same on a coding problem: one way written, and another grown beside it. */
function twoWaysProblem(name: string): Sim {
  const sim = planted('problem', PAIRS_TITLE);
  sim.write('o1', 1, 'observation', 'The list can hold 100,000 numbers, and they are in no order');
  sim.write('pr', 2, 'problem', PAIRS_PROBLEM);
  sim.write('td', 2, 'today', BY_HAND);
  sim.write('sg', 2, 'signal', 'It matches my answers by hand, and 100,000 numbers take under a second');
  sim.write('a1', 3, 'approach', EVERY_PAIR);
  sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name, splitBranchId: 'way1', splitName: 'Every pair' });
  return sim;
}

const same = (t: string): string => t.trim().toLowerCase();
const approachOn = (sim: Sim): NewCard | undefined => startOffline(sim.state, sim.tip, 3, 'approach')[0];
/** Every approach in ink anywhere on the tree, on a living way or a cut one. */
const inkApproaches = (sim: Sim): string[] =>
  Object.values(sim.state.cards).filter((c) => c.kind === 'approach' && c.state === 'ink').map((c) => same(c.text));

/** What every start is held to, lens or no lens. */
function isOneIdea(sim: Sim, d: NewCard | undefined): asserts d is NewCard {
  expect(d).toBeDefined();
  expect(Object.keys(d!).sort()).toEqual(['fromId', 'id', 'kind', 'stage', 'text']);
  expect(d!.kind).toBe('approach');
  expect(d!.stage).toBe(3);
  expect(d!.text.length).toBeLessThanOrEqual(240);
  expect(sentences(d!.text), d!.text).toBeGreaterThanOrEqual(1);
  expect(sentences(d!.text), d!.text).toBeLessThanOrEqual(2);
  expect(d!.text).toMatch(/^[A-Z]/);
  expect(d!.text).toMatch(/\.$/);
  // It grew from a real mark in ink, and says so in that mark's own words.
  const from = sim.state.cards[d!.fromId!];
  expect(from, d!.text).toBeDefined();
  expect(from.state).toBe('ink');
  const [words] = quotes(d!.text);
  expect(words, d!.text).toBeDefined();
  expect(isFrom(words, from), d!.text).toBe(true);
}

describe('startOffline — a start on another way (§4.7, §4.9)', () => {
  it('is taken by the record with nothing asked of the page first', () => {
    const sim = filled('app');
    const [d] = startOffline(sim.state, sim.tip, 4, 'feature');
    expect(helpAsked(sim.state, 4, 'feature')).toBe(0);
    sim.start(d);
    expect(helpAsked(sim.state, 4, 'feature', 1)).toBe(0);
    expect(helpAsked(sim.state, 4, 'feature', 3)).toBe(1);
    expect(sim.state.cards[d.id]).toMatchObject({ state: 'pencil', origin: 'ai', aiRole: 'starter' });
  });

  it('never repeats an approach already in ink on another way, living or cut', () => {
    for (const project of PROJECT_TYPES) {
      const first = approachOn(twoWays(project, 'Second way'));
      isOneIdea(twoWays(project, 'Second way'), first);
      for (const cut of [false, true]) {
        // The first way already says exactly that, in the student's own hand — give or take the case and the spaces.
        const sim = twoWays(project, 'Second way', `  ${first.text.toUpperCase()}  `);
        if (cut) sim.do({ type: 'branch.pruned', branchId: 'way1', reason: 'It was only the obvious thing to make' });
        expect(sim.tip).toBe('way2');
        expect(cardsInView(sim.state, sim.tip, { stage: 3 })).toEqual([]);   // nothing of it is on this way's page
        const next = approachOn(sim);
        isOneIdea(sim, next);
        expect(same(next.text), `${project} ${cut ? 'cut' : 'living'}`).not.toBe(same(first.text));
        // However often it is asked, it is never an approach that is in ink somewhere on the tree.
        for (let ask = 0; ask < 12; ask++) {
          const d = approachOn(sim);
          if (!d) break;
          expect(inkApproaches(sim), d.text).not.toContain(same(d.text));
          sim.start(d);
          sim.do({ type: 'card.inked', cardId: d.id, reason: 'It is one I had not thought of' });
        }
        expect(approachOn(sim)).toBeUndefined();
      }
    }
  });

  it('does not give the second way the start the first way took', () => {
    const sim = planted('app');
    firstPages(sim);
    const a = approachOn(sim)!;
    sim.start(a);
    sim.do({ type: 'card.inked', cardId: a.id, reason: 'It is the least there is to make' });
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Second way', splitBranchId: 'way1', splitName: 'First way' });
    const b = approachOn(sim);
    isOneIdea(sim, b);
    expect(same(b.text)).not.toBe(same(a.text));
    // Nor when the student has since put it in words of their own: what the agent first wrote is still not offered again.
    sim.do({ type: 'tip.moved', branchId: 'way1' });
    sim.do({ type: 'card.edited', cardId: a.id, text: 'One page on the fridge door' });
    sim.do({ type: 'tip.moved', branchId: 'way2' });
    expect(same(approachOn(sim)!.text)).not.toBe(same(a.text));
  });

  it('knows the approaches written on the other ways: beside this one first, living before cut, never its own or the brief’s', () => {
    const sim = twoWays('app', 'Second way');
    expect(otherApproaches(sim.state, 'way2').map((c) => c.id)).toEqual(['a1']);
    expect(otherApproaches(sim.state, 'way1')).toEqual([]);
    sim.write('a2', 3, 'approach', 'A padlock that texts the next person');
    expect(otherApproaches(sim.state, 'way2').map((c) => c.id)).toEqual(['a1']);     // its own is not another way's
    expect(otherApproaches(sim.state, 'way1').map((c) => c.id)).toEqual(['a2']);
    // A third way: it sees both; a cut way comes after a living one; pencil and rubbed-out marks are not approaches yet.
    sim.do({ type: 'branch.forked', leafId: 'way2', atStage: 3, newBranchId: 'way3', name: 'Third way', splitBranchId: 'x', splitName: 'x' });
    expect(otherApproaches(sim.state, 'way3').map((c) => c.id)).toEqual(['a1', 'a2']);
    sim.do({ type: 'branch.pruned', branchId: 'way1', reason: 'Nobody would open it' });
    expect(otherApproaches(sim.state, 'way3').map((c) => c.id)).toEqual(['a2', 'a1']);
    sim.do({ type: 'tip.moved', branchId: 'way2' });
    sim.do({ type: 'card.erased', cardId: 'a2' });
    expect(otherApproaches(sim.state, 'way3').map((c) => c.id)).toEqual(['a1']);
    // An approach given with the assignment is on every way: it is nobody's other way.
    const brief = cliBrief();
    brief.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Second way', splitBranchId: 'way1', splitName: 'First way' });
    expect(otherApproaches(brief.state, 'way2')).toEqual([]);
    // Nothing throws, and a leaf that is not there has no other ways.
    expect(otherApproaches(sim.state, 'nope')).toEqual([]);
    expect(otherApproaches(null as unknown as TreeState, 'x')).toEqual([]);
  });

  const LENSES: [name: string, fromId: string, text: string][] = [
    ['Simpler', 'pr', 'Only the one thing: “Nobody knows whose turn it is to lock the shed”. Nothing else, and for nobody else, until that works.'],
    ['Bolder', 'sg', "Take the whole job off people's hands, so that this comes true without anyone having to remember anything: “The shed is locked every night for a month”."],
    ['Opposite', 'a1', 'The other way round from “A shared rota page everyone can open”: the people it happens to do nothing, and it comes to them.'],
    ['Nothing new', 'td', 'Keep what they already do — “They ask in the group chat and hope someone answers” — and change one habit, not the tools: one agreed place, one rule everyone follows.'],
  ];

  for (const [name, fromId, text] of LENSES) {
    it(`on a way grown through “${name}”, starts from the lens — not the idea an unlensed way gets, and not the other way’s approach`, () => {
      for (const project of BUILT) {
        const plain = approachOn(twoWays(project, 'Second way'));
        const sim = twoWays(project, name);
        const d = approachOn(sim);
        isOneIdea(sim, d);
        expect(d, project).toMatchObject({ fromId, text });
        expect(same(d.text), project).not.toBe(same(plain!.text));
        expect(same(d.text), project).not.toBe(same(FIRST_WAY));
        expect(inkApproaches(sim)).not.toContain(same(d.text));
        // The record takes it as it stands, with nothing asked of the page first.
        expect(() => sim.start(d)).not.toThrow();
        expect(sim.state.cards[d.id]).toMatchObject({ aiRole: 'starter', state: 'pencil', fromId });
      }
    });
  }

  it('gives each of the lens’s ideas once on that way, then the ordinary ones, whatever was asked on the first way', () => {
    const sim = planted('app');
    firstPages(sim);
    const onFirst = approachOn(sim)!;
    sim.start(onFirst);                                  // a start on the first way, before there was a second
    sim.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Simpler', splitBranchId: 'way1', splitName: 'First way' });
    const seen = [onFirst.text];
    for (let ask = 0; ask < 12; ask++) {
      const d = approachOn(sim);
      if (!d) break;
      isOneIdea(sim, d);
      expect(seen, d.text).not.toContain(d.text);
      seen.push(d.text);
      sim.start(d);
    }
    expect(seen[1]).toMatch(/^Only the one thing: “Nobody knows whose turn/);
    expect(seen[2]).toMatch(/^Leave most of what they do today as it is — “They ask in the group chat/);
    expect(seen.length).toBeGreaterThanOrEqual(5);        // the ordinary ideas follow the lens's two
    expect(seen.length).toBeLessThan(12);
    expect(approachOn(sim)).toBeUndefined();              // and once they have run out they stay run out
  });

  it('tells the lens from the name of the way, for as long as the way keeps it, and only on the approach line', () => {
    const plain = approachOn(twoWays('app', 'Second way'))!;
    for (const name of ['simpler', '  SIMPLER ', 'Simpler']) {
      expect(approachOn(twoWays('app', name))!.text, name).toMatch(/^Only the one thing: /);
    }
    for (const name of ['Simpler than before', 'The simple one', 'Padlock']) {
      expect(approachOn(twoWays('app', name))!.text, name).toBe(plain.text);
    }
    const sim = twoWays('app', 'Bolder');
    expect(approachOn(sim)!.text).toMatch(/^Take the whole job off/);
    // The way it was forked from is not seen through the lens.
    expect(startOffline(sim.state, 'way1', 3, 'approach')[0]?.text ?? '').not.toMatch(/^Take the whole job off/);
    sim.do({ type: 'branch.renamed', branchId: 'way2', name: 'A lock that opens for one person' });
    expect(approachOn(sim)!.text).toBe(plain.text);
    // The other lines of a lensed way start as they do anywhere.
    const lensed = twoWays('app', 'Simpler');
    const unlensed = twoWays('app', 'Second way');
    for (const [stage, kind] of [[2, 'signal'], [4, 'feature'], [4, 'cut'], [6, 'rule']] as [StageId, CardKind][]) {
      expect(startOffline(lensed.state, lensed.tip, stage, kind).map((d) => d.text), kind)
        .toEqual(startOffline(unlensed.state, unlensed.tip, stage, kind).map((d) => d.text));
    }
  });

  it('falls back to the ordinary ideas when the lens has nothing on the page to grow from', () => {
    // "Opposite" with no other way's approach to turn round.
    const alone = twoWays('app', 'Opposite', null);
    const plain = twoWays('app', 'Second way', null);
    expect(approachOn(alone)!.text).toBe(approachOn(plain)!.text);
    // "Bolder" with no sign that it got better and no problem sentence: only what is noticed and who.
    const early = planted('app');
    early.write('o1', 1, 'observation', 'Two people turn up to lock the shed on the same night');
    early.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Bolder', splitBranchId: 'way1', splitName: 'First way' });
    expect(approachOn(early)!.text).toMatch(/^Start at the moment it goes wrong — “Two people turn up/);
    // And with nothing on the pages at all there is still no draft.
    const empty = planted('app');
    empty.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Simpler', splitBranchId: 'way1', splitName: 'First way' });
    expect(approachOn(empty)).toBeUndefined();
  });

  const PROBLEM_LENSES: [name: string, text: string][] = [
    ['Simplest', 'For this — “Given a list of numbers and a target, return the positions…” — check every possibility the plain way first, and only then ask what makes it slow.'],
    ['Faster', 'Look for work that is done more than once in answering this — “Given a list of numbers and a target, return the positions…” — and do it once.'],
    ['Less memory', 'Keep only what the next step needs, and let the rest go, while answering this: “Given a list of numbers and a target, return the positions…”.'],
  ];

  for (const [name, text] of PROBLEM_LENSES) {
    it(`on a coding problem, a way grown through “${name}” starts from the lens and names no method`, () => {
      const plain = approachOn(twoWaysProblem('Second way'))!;
      const sim = twoWaysProblem(name);
      const d = approachOn(sim);
      isOneIdea(sim, d);
      expect(d).toMatchObject({ fromId: 'pr', text });
      expect(same(d.text)).not.toBe(same(plain.text));
      expect(same(d.text)).not.toBe(same(EVERY_PAIR));
      expect(fixedWording(d.text), d.text).not.toMatch(/\b(sort\w*|hash\w*|tables?|maps?|sets?|stacks?|queues?|pointers?|binary|index\w*|loops?|seen before|look ?up|dictionar\w*)\b/i);
      expect(fixedWording(d.text), d.text).not.toMatch(/\b(the app|screens?|features?|one page|leetcode|pencil)\b/i);
      expect(() => sim.start(d)).not.toThrow();
      // Asked again, it goes on to the ordinary ideas, and never back to the other way's approach.
      const again = approachOn(sim);
      isOneIdea(sim, again);
      expect(again.text).not.toBe(d.text);
      expect(same(again.text)).not.toBe(same(EVERY_PAIR));
    });
  }

  it('on a coding problem, grows the lens’s idea from the problem the brief gave, and keeps to its own lenses', () => {
    const brief = problemBrief();
    brief.do({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'way2', name: 'Faster', splitBranchId: 'way1', splitName: 'First way' });
    const d = approachOn(brief);
    isOneIdea(brief, d);
    expect(d.fromId).toBe('g-problem');
    expect(d.text).toBe('Look for work that is done more than once in answering this — “Given a list of whole numbers and a target, return the…” — and do it once.');
    // The everyday lenses are not lenses here, and the coding ones are not lenses on anything else.
    const plain = approachOn(twoWaysProblem('Second way'))!;
    for (const name of ['Simpler', 'Bolder', 'Opposite', 'Nothing new']) expect(approachOn(twoWaysProblem(name))!.text, name).toBe(plain.text);
    const app = approachOn(twoWays('app', 'Second way'))!;
    for (const name of ['Simplest', 'Faster', 'Less memory']) expect(approachOn(twoWays('app', name))!.text, name).toBe(app.text);
  });
});

// ───────────────────────── nothing here throws ─────────────────────────

describe('stuck — never throws', () => {
  const sim = filled('app');
  const broken = { ...sim.state, cards: { ...sim.state.cards, bad: { ...sim.state.cards.o1, id: 'bad', text: undefined as unknown as string } } };
  const trees: [string, TreeState, string][] = [
    ['an unplanted tree', emptyTree('none'), ''],
    ['a planted, empty sheet', planted('library').state, 'trunk'],
    ['a full app sheet', sim.state, sim.tip],
    ['a cut branch', sim.state, 'alt'],
    ['a leaf that is not there', sim.state, 'nope'],
    ['a branch that is not a leaf', sim.state, 'trunk'],
    ['a fixed brief', cliBrief().state, 'trunk'],
    ['a coding problem', problemSheet().state, 'trunk'],
    ['a coding problem set as a fixed brief', problemBrief().state, 'trunk'],
    ['a coding problem with nothing on it', planted('problem').state, 'trunk'],
    ['a mark with no text', broken as TreeState, sim.tip],
    ['a project Grove does not know', { ...sim.state, project: 'nope' as ProjectType }, sim.tip],
    ['a tree with no cards at all', { ...sim.state, cards: undefined as unknown as TreeState['cards'] }, sim.tip],
    ['nothing', null as unknown as TreeState, 'x'],
  ];
  const kinds = [...ALL_KINDS, 'bogus' as CardKind, 'constructor' as CardKind, undefined as unknown as CardKind];
  const stages = [...STAGE_IDS, 0 as StageId, 9 as StageId, NaN as StageId, undefined as unknown as StageId];

  for (const [name, state, leafId] of trees) {
    it(`on ${name}`, () => {
      for (const kind of kinds) {
        for (const stage of stages) {
          let openers: string[] = [];
          expect(() => { openers = stuckOpeners(state, leafId, stage, kind); }).not.toThrow();
          wellFormed(openers, HOUSEMATES);
          expect(() => openerFrames(state?.project as ProjectType, kind)).not.toThrow();
          expect(() => otherApproaches(state, leafId)).not.toThrow();
          let drafts: NewCard[] = [];
          expect(() => { drafts = startOffline(state, leafId, stage, kind); }).not.toThrow();
          expect(drafts.length).toBeLessThanOrEqual(1);
          for (const d of drafts) expect(d.text.length).toBeLessThanOrEqual(240);
        }
      }
    });
  }

  it('a leaf that is not there has no page: plain openers, no start', () => {
    for (const { stage, kind } of lines('app')) {
      expect(stuckOpeners(sim.state, 'nope', stage, kind)).toEqual(stuckOpeners(planted('app').state, 'trunk', stage, kind));
      expect(startOffline(sim.state, 'nope', stage, kind)).toEqual([]);
    }
  });
});
