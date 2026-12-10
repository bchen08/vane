/**
 * Grove — help on an empty line (CLAUDE.md §4.7): what a stuck student can ask the page for.
 * Pure and deterministic: no I/O, no dates, no model. Nothing here ever throws — not on an empty tree,
 * a cut branch, a leaf that is not there or a kind Grove does not know.
 *
 *   stuckOpeners     rung 1 — the worksheet hands over the first words of a sentence the student finishes.
 *                    An opener is a frame; it never carries an idea, a suggestion or a word about what to build.
 *   stuckExample     rung 2 — the worksheet shows what one looks like, about a different project (EXAMPLES)
 *                    or, on a coding problem, about a different problem (PROBLEM_EXAMPLES).
 *   startOffline     rung 3, without a model — one starting idea, grown from a mark already on the page.
 *
 * The first two are the worksheet, not the AI: they work with the agent turned off. Nothing is gated: any
 * of the three can be asked for first.
 *
 * A coding problem (project `problem`) has the same lines as every other sheet, but the page calls them
 * what a problem-solver would — a small case worked by hand, steps, cases — so it has its own openers
 * (PROBLEM_OPENERS), its own shelf of examples and its own starts (PROBLEM_STARTS).
 */
import type { Branch, Card, CardKind, GivenKind, HelpExample, NewCard, ProjectType, StageId, TreeState } from './types';
import { STAGE_IDS } from './types';
import { newId } from './ids';
import { cardsInView, isCut, isGiven, ownerOf, pathTo } from './view';
import type { Lens } from './stages';
import { GIVEN_KIND_STAGE, canStart, kindPrompt, lensNamed, projectDef, stuckKinds } from './stages';

// ───────────────────────── the student's words ─────────────────────────

/** A quoted snippet is at most this long, the ellipsis included. */
const SNIPPET = 60;
/** A starting idea is one or two sentences and never longer than this. */
const START_MAX = 240;

/**
 * The words a suggestion is made of. No opener may contain them — and a mark whose own words do is
 * not carried in one, so the rule holds for the whole opener whatever is on the page.
 */
const SUGGESTS = /\b(?:you could|you might|try|how about|what if you|such as|for example|for instance|maybe|perhaps|why not)\b/i;

const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|approx)$/i;

/** One line, with no double quotes and no markdown of its own: it is about to be set inside “ ”. */
function clean(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/`+|\*+|__+/g, '').replace(/[“”"«»]/g, "'").replace(/\s+/g, ' ').trim();
}

/** The first sentence of a mark. A dot inside a number, a file name or an abbreviation does not end one. */
function firstSentence(t: string): string {
  for (let i = 0; i < t.length; i++) {
    if (!'.!?'.includes(t[i])) continue;
    let j = i + 1;
    while (j < t.length && '.!?'.includes(t[j])) j++;
    let k = j;
    while (k < t.length && "'’)]".includes(t[k])) k++;
    if (k >= t.length) break;
    if (/\s/.test(t[k]) && !(t[i] === '.' && j === i + 1 && ABBREVIATION.test(t.slice(0, i)))) return t.slice(0, i);
    i = j - 1;
  }
  return t;
}

/** A mark's own words, short enough to quote: its first sentence, cut at a word, with an ellipsis. */
function snippet(raw: unknown, max = SNIPPET): string {
  const t = firstSentence(clean(raw)).replace(/^[\s.,;:!?]+/, '').replace(/[\s.,;:!?…\-–—]+$/, '');
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?\-–—(]+$/, '') + '…';
}

const q = (c: Card): string => `“${snippet(c.text)}”`;
const cap = (t: string): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const norm = (t: unknown): string => (typeof t === 'string' ? t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() : '');

// ───────────────────────── the page, as the openers and the starter read it ─────────────────────────

interface Page {
  project: ProjectType;
  /** "screen", "command", "call", "step", "place", "case". */
  one: string;
  /** "the app", "the tool" … */
  noun: string;
  /** What the Sketch page holds on this project. */
  sketchKind: 'screen' | 'use';
  /** Ink of one kind on this page and the pages before it: the student's own first, then what the brief gave. */
  of(kind: CardKind): Card[];
}

/**
 * Ink in this leaf's view, on this page and earlier ones. `asking` leaves out any mark whose words would
 * read as a suggestion once carried in an opener.
 */
function pageOf(s: TreeState, leafId: string, stage: StageId, asking: boolean): Page {
  const def = projectDef(s?.project);
  let ink: Card[] = [];
  try {
    ink = cardsInView(s, leafId, { states: ['ink'] }).filter((c) => !!c && c.stage <= stage);
  } catch {
    ink = [];
  }
  // The student's own first, then the brief's; a mark with nothing to quote, or that says what an
  // earlier mark of its kind already says, is left out.
  const said = new Set<string>();
  const ordered = [...ink.filter((c) => !isGiven(c)), ...ink.filter((c) => isGiven(c))].filter((c) => {
    const words = snippet(c.text);
    if (!/[a-z0-9]/i.test(words) || (asking && SUGGESTS.test(words))) return false;
    const key = `${c.kind} ${norm(words)}`;
    if (said.has(key)) return false;
    said.add(key);
    return true;
  });
  return {
    project: def.id,
    one: def.sketch.one,
    noun: def.noun,
    sketchKind: def.id === 'app' ? 'screen' : 'use',
    of: (kind) => ordered.filter((c) => c.kind === kind),
  };
}

// ───────────────────────── rung 1: openers ─────────────────────────

/**
 * A word that says what to build or how to solve it. No opener may hold one: an opener is a frame for the
 * student's own sentence — who, when, what happens, what it costs, what must hold — and never an idea.
 * (The line's own name — a screen, a command, a call, a step, a case — is not an idea: the page asks for it.)
 */
const IDEAS = new RegExp('\\b(?:' + [
  // things to build
  'remind(?:s|ed|er|ers|ing)?', 'notif(?:y|ies|ied|ication|ications)', 'alerts?', 'alarms?', 'timers?', 'texts?', 'emails?', 'sms',
  'messages?', 'chats?', 'apps?', 'websites?', 'sites?', 'pages?', 'buttons?', 'forms?', 'spreadsheets?', 'calendars?', 'databases?',
  'dashboards?', 'charts?', 'schedules?', 'bots?', 'trackers?', 'boards?', 'stickers?', 'posters?',
  // ways to solve
  'sort(?:s|ed|ing)?', 'hash(?:es|ed|ing|map|maps)?', 'lists?', 'tables?', 'maps?', 'sets?', 'arrays?', 'stacks?', 'queues?', 'heaps?',
  'trees?', 'graphs?', 'loops?', 'pointers?', 'index(?:es)?', 'cache[sd]?', 'memo(?:s|i[sz]e|i[sz]ed)?', 'recurs(?:e|es|ion|ive)',
  'binary', 'search(?:es|ed|ing)?', 'dictionar(?:y|ies)', 'counters?', 'sums?', 'greedy', 'dynamic', 'brute',
].join('|') + ')\\b', 'i');

/** Would these words hand the student an idea, or read as a suggestion? */
const carriesIdea = (t: string): boolean => IDEAS.test(t) || SUGGESTS.test(t);

/**
 * One opener: the first words of a sentence the student finishes. A string is a plain frame. A frame that
 * calls for someone — `{person}` mid-sentence, `{Person}` at its start — has a plain form for the sheet
 * where the student has named nobody yet.
 */
type Frame = string | { named: string; plain: string };
const who = (named: string, plain: string): Frame => ({ named, plain });

type Frames = Partial<Record<CardKind, Frame[]>>;

/**
 * The frames of an everyday thing to build, line by line. Five to a line, so that three are left when one
 * is already the line's placeholder. `…` marks a blank to fill; a frame that ends in a space is typed on from.
 */
const OPENERS: Frames = {
  observation: ['Every time …, ', 'Last week, ', 'Nobody ever ', 'It keeps happening that ', 'More than once, '],
  person: ['The one who feels it most is ', 'It is worst for ', 'The people who deal with it are ', 'It happens to ', 'The first to notice is '],
  problem: [
    '… keeps … even though …',
    '… wastes … every time …',
    who('{Person} can’t … because …', '… can’t … because …'),
    '… has no way to …',
    'Nobody knows … until …',
  ],
  today: [
    who('Today, {person} ', 'Today, they '),
    'Right now they get by with ',
    'When it goes wrong they ',
    'So far, the way round it is ',
    'Each time, someone has to ',
  ],
  signal: [
    'You would know by counting ',
    who('It is better when {person} can ', 'It is better when they can '),
    'Nobody would have to ',
    'There would be fewer ',
    'A month on, ',
  ],
  approach: ['One way: ', 'The simplest way: ', 'Without building anything new: ', 'If it did only one thing: ', 'Starting from what they do today: '],
  feature: ['Someone can ', 'It shows ', 'When …, it ', 'It lets them ', 'At any moment, someone can '],
  cut: ['Later, not now: ', 'It will not ', 'Left out on purpose: ', 'Not in the first version: ', 'Not yet: '],
  screen: ['The first thing someone sees: ', 'Where someone goes to ', 'What someone sees after ', 'The screen where someone ', 'When there is nothing yet: '],
  data: ['For every …, it keeps ', 'It needs to know ', 'When it starts, it reads ', 'When it finishes, it leaves ', 'It has to hold on to '],
  rule: ['It must never ', 'Only … can ', 'Always ', 'Nobody can … unless …', 'Whatever happens, it '],
};

/** Where a built project words a line its own way. Every other line is shared (OPENERS). */
const OPENERS_BY_PROJECT: Record<BuiltProject, Frames> = {
  app: {
    data: ['For every …, it keeps ', 'It needs to know ', 'The next day, it still has ', 'It never loses ', 'It has to hold on to '],
  },
  cli: {
    use: ['The first thing someone runs: ', 'To …, someone types ', 'The command that ', 'Every day, someone runs ', 'When they are done, someone types '],
  },
  library: {
    feature: ['A caller can ', 'It gives back ', 'When …, it ', 'Given …, it ', 'It lets a caller '],
    use: ['To …, a caller asks for ', 'A caller sends … and gets back ', 'The call that ', 'The first call: ', 'Before anything else, a caller '],
  },
  data: {
    feature: ['Each run, it ', 'It takes … and gives back ', 'When …, it ', 'At the end, it ', 'Without anyone asking, it '],
    use: ['A run starts by ', 'Then it ', 'The last step: ', 'After that, it ', 'Before it finishes, it '],
  },
  extension: {
    feature: ['Someone can now ', 'It no longer ', 'When …, it now ', 'From now on, it ', 'It still … but also '],
    use: ['The part of the code that ', 'Where … happens today: ', 'The file where ', 'Wherever it ', 'The place that already '],
  },
};

/**
 * The frames of a coding problem: what goes in and what must come out, a small case by hand, ways, steps,
 * cases, what it keeps. None names a method — not a structure to keep things in, not an order to go in.
 */
const PROBLEM_OPENERS: Frames = {
  observation: ['The input is ', 'The answer must ', 'The limits mean ', 'The input can be ', 'Nothing says whether '],
  person: ['The answer is for ', 'It would come up when ', 'Someone needs this when ', 'It matters most to ', 'Whoever asks for it wants '],
  problem: ['Given …, return …', 'Given …, say whether …', 'For any …, find …', 'Take … and give back …', 'Work out … from …'],
  today: ['Take the small case …: first ', 'By hand, I would ', 'For …, I looked at … first, then ', 'With … I get …, because ', 'On paper, for …, I '],
  signal: ['It is right when ', 'It is fast enough when ', 'It matches my answers for ', 'A wrong answer would ', 'On the largest input, it '],
  approach: ['One way: ', 'The simplest way: ', 'Another way: ', 'The obvious way: ', 'A way I could check by hand: '],
  feature: ['First, ', 'Then, for each …, ', 'At the end, ', 'Before anything else, ', 'After that, '],
  cut: ['It does not handle ', 'It takes for granted that ', 'The problem rules out ', 'It will not check ', 'Nobody will hand it '],
  use: ['An ordinary input: ', 'The smallest input: ', 'An input where ', 'An input at the limit: ', 'An input with no '],
  data: ['It keeps … in a ', 'While it runs, it keeps ', 'At each step it still needs ', 'It has to remember ', 'So far, it has '],
  rule: ['It must never ', 'It always ', 'However large the input, it ', 'On the largest input, it ', 'It leaves the input '],
};

/** The frames for one line of a sheet of this project. */
function framesFor(project: ProjectType, kind: CardKind): Frame[] {
  if (project === 'problem') return has(PROBLEM_OPENERS, kind) ? PROBLEM_OPENERS[kind] ?? [] : [];
  const own = has(OPENERS_BY_PROJECT, project) ? OPENERS_BY_PROJECT[project as BuiltProject] : {};
  if (has(own, kind)) return own[kind] ?? [];
  return has(OPENERS, kind) ? OPENERS[kind] ?? [] : [];
}

/**
 * Every frame a line of this project can be opened with, in order — the plain form of each and, where a
 * frame calls for someone, the form that carries them too (`{person}` / `{Person}` left as written).
 * `stuckOpeners` picks from these; the tests hold every one of them to the rule that an opener is never an idea.
 */
export function openerFrames(project: ProjectType, kind: CardKind): string[] {
  try {
    return framesFor(projectDef(project).id, kind).flatMap((f) => (typeof f === 'string' ? [f] : [f.plain, f.named]));
  } catch {
    return [];
  }
}

/** The student's own words inside an opener are at most this long. */
const NAMED_MAX = 40;
/** Words a name does not end on once it has been cut short. */
const DANGLING = /\s+(?:a|an|the|of|in|on|at|to|by|for|from|with|and|or|but|who|whom|whose|that|which|their|our|my|his|her|its|all|some|any|each|every|both)$/i;
/** How a name commonly begins when it is not a proper name: these lose their capital mid-sentence. */
const COMMON_LEADS = new Set([
  'the', 'a', 'an', 'my', 'our', 'their', 'his', 'her', 'its', 'your', 'this', 'that', 'these', 'those', 'some', 'any', 'all', 'both',
  'each', 'every', 'most', 'many', 'few', 'several', 'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'people', 'anyone', 'anybody', 'everyone', 'everybody', 'someone', 'somebody', 'whoever', 'students', 'teachers',
  'parents', 'staff', 'members', 'volunteers', 'new', 'first', 'me', 'we', 'us',
]);

/**
 * Who the student named, in their own words and short enough to sit inside an opener: the first clause of
 * the mark — cut at a relative clause if that is still too long, then at a word — and never ending on a
 * dangling "the" or "of". '' when there is nothing usable.
 */
function named(c: Card | undefined): string {
  if (!c) return '';
  const tidy = (t: string): string => t.replace(/^[\s.,;:!?'’]+/, '').replace(/[\s.,;:!?…'’\-–—]+$/, '');
  let t = tidy(firstSentence(clean(c.text)).split(/[,;:(—–]|\s-\s/)[0]);
  if (t.length > NAMED_MAX) t = tidy(t.split(/\s(?:who|whom|whose|that|which|because|when|while|where)\s/i)[0]);
  if (t.length > NAMED_MAX) {
    const cut = t.slice(0, NAMED_MAX + 1);
    const space = cut.lastIndexOf(' ');
    if (space < 1) return '';
    t = tidy(cut.slice(0, space));
    // Cut mid-phrase ("the nurses on the fourth"): go back to before the phrase that was cut into.
    const whole = t.match(/^(\S+\s+\S.*\S)\s+(?:on|in|at|of|for|from|with|by|near|to)\s+\S.*$/i);
    if (whole) t = tidy(whole[1]);
  }
  while (DANGLING.test(t)) t = tidy(t.replace(DANGLING, ''));
  return /[a-z]/i.test(t) ? t : '';
}

/** A name as it reads in the middle of a sentence: "The four flatmates" → "the four flatmates"; "Noor" stays. */
function midSentence(name: string): string {
  const first = name.split(/\s/)[0];
  return COMMON_LEADS.has(first.toLowerCase()) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

/** The lens the way this page is on was grown through (CLAUDE.md §4.9), for as long as the way keeps its name. */
function lensOf(s: TreeState, leafId: string, stage: StageId, project: ProjectType): Lens | undefined {
  try {
    return lensNamed((ownerOf(s, leafId, stage) as Branch | undefined)?.name, project);
  } catch {
    return undefined;
  }
}

/** Two openers are one when they are the same words; an opener that says no more than the other's first words adds nothing to it. */
const saysNoMoreThan = (opener: string, other: string): boolean => {
  const a = norm(opener);
  const b = norm(other);
  return !a || a === b || b.startsWith(a + ' ');
};

/**
 * Rung 1 — openers. At most three for a stuck line: the first words of a sentence the student finishes
 * ("Every time …, ", "It is worst for ", "… keeps … even though …"), in the project's own words.
 *
 * An opener is a frame and never an idea: nothing in it says what to build or how to solve it. Where a
 * frame calls for someone, it carries the person the student named, in their own words ("Today, the four
 * flatmates "); nothing else of the page is quoted. The opener the line already shows as its placeholder
 * (`kindPrompt`, or the lens a way was grown through) is never among them.
 *
 * [] for a kind that is not a line on that page of this project.
 */
export function stuckOpeners(s: TreeState, leafId: string, stage: StageId, kind: CardKind): string[] {
  try {
    const project = projectDef(s?.project).id;
    if (!stuckKinds(stage, project).includes(kind)) return [];

    // What the empty line already says: its placeholder and, on a way grown through a lens, that lens's opener.
    const shown = [kindPrompt(kind, project)];
    const lens = kind === 'approach' ? lensOf(s, leafId, stage, project) : undefined;
    if (lens) shown.push(lens.opener);

    // The person the student named themselves — never the brief's, and never words that would read as an idea.
    const mine = pageOf(s, leafId, stage, true).of('person').find((c) => !isGiven(c));
    const name = named(mine);
    const person = name && !carriesIdea(name) ? name : '';

    const out: string[] = [];
    for (const frame of framesFor(project, kind)) {
      const fixed = typeof frame === 'string' ? frame : frame.plain;
      if (carriesIdea(fixed)) continue;
      const text = typeof frame === 'string' || !person
        ? fixed
        : frame.named.replace('{Person}', cap(person)).replace('{person}', midSentence(person));
      if (shown.some((p) => saysNoMoreThan(text, p)) || out.some((o) => norm(o) === norm(text))) continue;
      out.push(text);
      if (out.length >= 3) break;
    }
    return out;
  } catch {
    return [];
  }
}

// ───────────────────────── rung 2: what one looks like ─────────────────────────

/** The projects whose worked examples are everyday things to build: every one but a coding problem. */
export type BuiltProject = Exclude<ProjectType, 'problem'>;

/**
 * One subject, unlike anything a student is likely to be specifying, worked through line by line.
 * `P` is the projects it can be shown on: an everyday thing to build (EXAMPLES) has a Sketch mark for each
 * built project; a coding problem (PROBLEM_EXAMPLES) has one, a case, and is shown only on a `problem` sheet.
 */
export interface ExampleSubject<P extends ProjectType = BuiltProject> {
  /** "a choir's music folders" — printed after "A different project: " (or "A different problem: "). */
  subject: string;
  /** What it is about. A student whose own project uses one of these words is shown another subject. */
  words: string[];
  /** One mark of each top-level kind on the pages every project shares. */
  marks: Record<GivenKind, string>;
  /** One mark for the Sketch page, by project: a screen, a command, a call, a step, a place in the code, a case. */
  sketch: Record<P, string>;
}

/**
 * The example library. Three unrelated subjects, so that one is always left when a student's own project
 * comes close to another. None is about a rota, a shift, a lab or a bike shed — the demo assignments are.
 * These are things to build; they are never shown on a coding problem, which has a shelf of its own below.
 */
export const EXAMPLES: ExampleSubject[] = [
  {
    subject: 'a ladder and a drill lent up and down one street',
    words: ['ladder', 'drill', 'lend', 'lent', 'lending', 'loan', 'borrow', 'borrowed', 'neighbour', 'neighbor', 'street'],
    marks: {
      observation: 'The long ladder has been in three different garages this year, and each time it took an evening of knocking on doors to find it.',
      person: 'The couple at number 9, who own the ladder and the drill and lend them out without writing anything down.',
      problem: 'Once the ladder or the drill has left number 9, no one on the street can say which house has it.',
      today: 'They knock at the last house they remember lending it to and work along the street from that door.',
      signal: 'A whole summer passes with no knocking on more than one door to find the ladder.',
      approach: 'One page for the street that lists the ladder and the drill with the house each is at, which any neighbour can change from a phone.',
      feature: 'Mark the ladder as borrowed, with your house number.',
      cut: 'Booking the drill for a day next week. Whoever asks first has it.',
      data: 'Which house the ladder is at and which house the drill is at, right now.',
      rule: 'The ladder is only ever at one house at a time.',
    },
    sketch: {
      app: 'Who has it: a heading, a list with the ladder and the drill and a house number beside each, and a button that says “I have brought it back”.',
      cli: 'street lend ladder --to 14',
      library: 'lend(item, houseNumber)',
      data: 'Read the paper list by the door of number 9 into one row for each loan.',
      extension: 'saveLoan() in the lending form, where a new loan is written down.',
    },
  },
  {
    subject: "a choir's music folders",
    words: ['choir', 'folder', 'music', 'singer', 'rehearsal', 'concert', 'librarian'],
    marks: {
      observation: 'At the last rehearsal four singers shared two copies of one piece, and the count of folders came up five short at the end.',
      person: "The choir's librarian, a volunteer who hands the folders out before each rehearsal and collects them afterwards.",
      problem: 'Folders go home with singers and do not come back, so the choir cannot tell which pieces it still has enough copies of.',
      today: 'The librarian counts the folders by hand after each rehearsal and writes the missing numbers on the back of an envelope.',
      signal: 'All the folders are back on the shelf a week before the concert, with no chasing.',
      approach: 'A number on each folder, and one list of which singer holds which number.',
      feature: 'See which folders are still out, and which singer holds each one.',
      cut: 'Ordering new music. This only keeps track of the copies the choir already owns.',
      data: "Each folder's number, and the singer who holds it.",
      rule: 'Only the librarian can mark a folder as lost.',
    },
    sketch: {
      app: "Folders out: a heading, a list of folder numbers with a singer's name beside each, and a “Returned” button on each row.",
      cli: 'folders out --since last-rehearsal',
      library: 'foldersHeldBy(singerName)',
      data: 'Match the numbers on the returned folders against the numbers handed out.',
      extension: 'signIn() on the rehearsal page, where a singer is ticked as present.',
    },
  },
  {
    subject: "a swimming pool's lost property",
    words: ['swimming', 'pool', 'lost', 'property', 'found', 'towel', 'goggles', 'desk'],
    marks: {
      observation: 'The box behind the front desk was full of goggles again on Monday, and two parents asked about the same blue towel.',
      person: 'The two staff on the front desk, who are asked about lost towels all day while they sell tickets.',
      problem: 'The front desk cannot say whether a lost towel has been handed in without tipping the whole box out.',
      today: 'They tip the lost property box out on the counter and look through it while the queue waits.',
      signal: 'A parent asking about a lost towel gets a yes or a no in under a minute.',
      approach: 'A list at the front desk of what has been handed in and on which day, added to whenever an item goes into the box.',
      feature: 'Add a found item with a few words about it and the day it was handed in.',
      cut: 'Photographs of what was found. A few words about each item will do.',
      data: 'Each found item: a few words about it, the day it came in, and whether it has been collected.',
      rule: 'Nothing leaves the lost property box unclaimed before it has been there a month.',
    },
    sketch: {
      app: 'Handed in: a search box, a list of found items with the day beside each, and a “Collected” button on each row.',
      cli: 'found add "blue towel" --where "changing room"',
      library: 'findItems(description, sinceDate)',
      data: 'Drop from the list any found item handed in more than a month ago.',
      extension: 'closeDay() in the front-desk till, where the list of found items is added to the end-of-day summary.',
    },
  },
];

/**
 * The shelf for a coding problem: four small problems, each worked through line by line as a student
 * would write it on a `problem` sheet — what was noticed about the input, a small case by hand, one way to
 * solve it, a step, something it does not handle, a case to run it on, what it keeps, a limit it must hold to.
 * They are shown only on a coding problem, and the everyday subjects above never are.
 *
 * Four, and unlike one another (a stack, a single pass, two positions, a table), so that one is always left
 * when a student's own problem comes close to another. None is about finding two numbers that add up to a
 * target, the first problem many courses set. The words are Grove's own.
 */
export const PROBLEM_EXAMPLES: ExampleSubject<'problem'>[] = [
  {
    subject: 'deciding whether a string of brackets is balanced',
    words: ['bracket', 'parenthesis', 'parentheses', 'paren', 'brace', 'balanced', 'nested'],
    marks: {
      observation: 'The string holds nothing but brackets, of three kinds, and it can be 10,000 characters long.',
      person: 'Someone writing a code editor, who wants a line flagged the moment its brackets stop matching.',
      problem: 'Given a string made only of brackets, say whether each one that opens is closed by one of the same kind, in the right order.',
      today: 'For "([)]" I read from the left and kept a pile of the brackets still open: ( then [. Then ) arrived while [ was on top, so the answer is no.',
      signal: 'It gives the answers I worked out by hand for ten short strings, and a string of 10,000 brackets comes back at once.',
      approach: 'Read the string once from the left, holding on to the brackets that are still open in the order they were opened.',
      feature: 'When a closing bracket arrives, compare it with the bracket opened most recently.',
      cut: 'Other characters between the brackets. The problem says the string holds brackets and nothing else.',
      data: 'The brackets still open, in a stack, with the one opened most recently on top.',
      rule: 'It reads each character once and never goes back.',
    },
    sketch: { problem: 's = "([)]"' },
  },
  {
    subject: 'finding the longest run of one repeated letter',
    words: ['repeated', 'repeat', 'repeating', 'streak', 'consecutive', 'longest', 'letter'],
    marks: {
      observation: 'The input is a single string of small letters, up to 100,000 of them, and it may be empty.',
      person: 'Someone writing a file compressor, who needs to know how long a stretch of one letter can get before choosing how to store it.',
      problem: 'Given a string, say how long its longest unbroken run of one repeated letter is.',
      today: 'For "aabbbba" I went along it counting: a, a makes 2, then b four times makes 4, then one a. The answer is 4.',
      signal: 'It gives 4 for "aabbbba" and 0 for the empty string, and a string of 100,000 letters is answered in a blink.',
      approach: 'Walk along the string once, counting the length of the present run and remembering the longest seen so far.',
      feature: 'When the letter changes, start the count again at one.',
      cut: 'Saying which letter the longest run is made of. Only its length is asked for.',
      data: 'Two numbers: the length of the run it is in now, and the longest so far.',
      rule: 'It needs no more memory for a long string than for a short one.',
    },
    sketch: { problem: 's = "aabbbba"' },
  },
  {
    subject: 'merging two sorted lists into one',
    words: ['merge', 'merging', 'merged', 'sorted', 'interleave'],
    marks: {
      observation: 'Both lists arrive already in order, smallest first, and either of them may be empty.',
      person: 'Someone joining the logs of two servers, each already in time order, into a single log.',
      problem: 'Given two lists of numbers, each sorted smallest first, produce one sorted list holding every number from both.',
      today: 'For [1, 4, 9] and [2, 3] I kept a finger at the front of each list and wrote down the smaller of the two each time: 1, 2, 3, 4, 9.',
      signal: 'The result holds every number from both lists, none smaller than the one before it, and two lists of a million numbers take about a second.',
      approach: 'Hold one position in each list and move whichever points at the smaller number, copying that number to the result.',
      feature: 'When one list runs out, copy what is left of the other onto the end of the result.',
      cut: 'Lists that are not in order to begin with. It does not sort them first, or check that they are sorted.',
      data: 'A position in each list, and the result so far in a new list.',
      rule: 'Neither of the two lists it was handed is altered.',
    },
    sketch: { problem: 'a = [1, 4, 9], b = [2, 3]' },
  },
  {
    subject: 'paying an amount with the fewest coins',
    words: ['coin', 'amount', 'money', 'cash', 'fewest', 'denomination'],
    marks: {
      observation: 'The coin values are handed in along with the amount, and some amounts cannot be paid at all.',
      person: 'Someone programming a vending machine, which has to hand back change in as few coins as it can.',
      problem: 'Given a set of coin values and an amount, say the fewest coins that make exactly that amount.',
      today: 'For coins of 1, 3 and 4 and an amount of 6 I listed the ways: 4 + 1 + 1 is three coins and 3 + 3 is two. The answer is 2.',
      signal: 'It gives 2 for coins of 1, 3 and 4 and an amount of 6, and an amount of 10,000 is answered within a second.',
      approach: 'Work out the fewest coins for every amount from 1 upwards, each from the answers already found for smaller amounts.',
      feature: 'For one amount, look one coin back at each smaller amount already worked out, and take the best of those plus one.',
      cut: 'Listing which coins make up the answer. Only how many is asked for.',
      data: 'A table with one entry for every amount from 0 up to the one asked for, holding the fewest coins found for it.',
      rule: 'When no set of the coins makes the amount it says so. It never answers with a guess.',
    },
    sketch: { problem: 'coins = [1, 3, 4], amount = 6' },
  },
];

const FROM_INSTRUCTOR = 'From your instructor';
const DIFFERENT_PROJECT = 'A different project: ';
const DIFFERENT_PROBLEM = 'A different problem: ';

const has = (o: object, key: string): boolean => Object.prototype.hasOwnProperty.call(o, key);

/** Is this kind a line a student can be stuck on, somewhere on a sheet of this project? */
function isLine(project: ProjectType, kind: CardKind): boolean {
  return STAGE_IDS.some((stage) => stuckKinds(stage, project).includes(kind));
}

/** A subject of either shelf, as the picking reads it. */
type Shelved = Omit<ExampleSubject, 'sketch'> & { sketch: Partial<Record<ProjectType, string>> };

/** The shelf a sheet of this project is shown examples from. The two never mix. */
const shelfFor = (project: ProjectType): Shelved[] => (project === 'problem' ? PROBLEM_EXAMPLES : EXAMPLES);

function exampleText(sub: Shelved, project: ProjectType, kind: CardKind): string {
  if (kind === 'screen' || kind === 'use') return (has(sub.sketch, project) && sub.sketch[project]) || '';
  return has(sub.marks, kind) ? sub.marks[kind as GivenKind] : '';
}

/** "folders" and "folder" are one word. */
const stem = (w: string): string => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** The words of a text, at least `min` letters long. */
function wordSet(text: string, min: number): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().split(/[^a-z0-9]+/)) if (w.length >= min) out.add(stem(w));
  return out;
}

/**
 * Rung 2 — "Show me what one looks like". A worked example of this kind of mark, about a different
 * project, so the student sees the shape without being handed content. The instructor's own example for
 * the kind comes first. Otherwise the library answers; on the Sketch page the example follows the
 * project type (a screen, a command, a call, a step, a place in the code).
 *
 * A coding problem is shown a different coding problem ("A different problem: …"), from a shelf of its
 * own: its Sketch example is a case, an input written out. That shelf is never shown on another project,
 * and the everyday subjects are never shown on a coding problem.
 *
 * `avoid` is text about the student's own project (its title, the brief, the problem sentence). An example
 * that shares a word of five letters or more with it is passed over. If that passes over every one, the
 * first whose subject the student's project does not touch is shown — and failing that, the first.
 *
 * null when the kind is not a line on this project (a child kind, a question, an answer, a note; a screen
 * off an app; a use on one).
 */
export function stuckExample(
  project: ProjectType,
  kind: CardKind,
  extra?: HelpExample[],
  avoid?: string,
): { about: string; text: string; own: boolean } | null {
  try {
    const p = projectDef(project).id;
    if (!isLine(p, kind)) return null;

    for (const e of Array.isArray(extra) ? extra : []) {
      if (e && e.kind === kind && typeof e.text === 'string' && e.text.trim()) {
        return { about: FROM_INSTRUCTOR, text: e.text.trim(), own: true };
      }
    }

    const shelf = shelfFor(p).map((sub) => ({ sub, text: exampleText(sub, p, kind) })).filter((e) => e.text);
    if (!shelf.length) return null;

    let pick = shelf[0];
    if (typeof avoid === 'string' && avoid.trim()) {
      const long = wordSet(avoid, 5);
      const any = wordSet(avoid, 3);
      const sameSubject = (e: (typeof shelf)[number]): boolean => e.sub.words.some((w) => any.has(stem(w.toLowerCase())));
      const sharesWord = (e: (typeof shelf)[number]): boolean => {
        for (const w of wordSet(`${e.sub.subject} ${e.text}`, 5)) if (long.has(w)) return true;
        return false;
      };
      pick = shelf.find((e) => !sharesWord(e) && !sameSubject(e)) ?? shelf.find((e) => !sameSubject(e)) ?? shelf[0];
    }
    return { about: (p === 'problem' ? DIFFERENT_PROBLEM : DIFFERENT_PROJECT) + pick.sub.subject, text: pick.text, own: false };
  } catch {
    return null;
  }
}

// ───────────────────────── rung 3, offline: one starting idea ─────────────────────────

interface Idea { text: string; fromId: string }
type Starter = (x: Page) => (Idea | null)[];

/** One idea, said around the words of the mark it grows from. */
const grow = (from: Card | undefined, say: (words: string) => string): Idea | null =>
  from ? { text: say(q(from)), fromId: from.id } : null;

/** The smallest thing each kind of project can be: what an approach is built around. */
const SMALLEST: Record<ProjectType, string> = {
  app: 'one page that anyone can open',
  cli: 'one command that anyone can run',
  library: 'one call that other code can make',
  data: 'one job that runs on its own',
  extension: 'one small change in the place where this already happens',
  problem: 'one function that looks at every possibility in turn',
};

/**
 * The offline starter's ideas for each line it may start (STARTER_KINDS), most useful first. Each is one or
 * two plain sentences around a mark already on the student's pages. None is a cost, a "done when", an
 * example or a reason — those lines are the student's.
 */
const STARTS: Partial<Record<CardKind, Starter>> = {
  problem: (x) => {
    const [o1, o2] = x.of('observation');
    const [p] = x.of('person');
    return [
      grow(o1, (w) => `This keeps happening, and nobody sees it coming until it has gone wrong: ${w}.`),
      grow(o2 ?? o1, (w) => `Each time this happens, someone has to drop what they are doing and sort it out by hand: ${w}.`),
      grow(p, (w) => `The people it happens to — ${w} — only find out that something is wrong when it is too late to do anything about it.`),
    ];
  },
  today: (x) => {
    const [pr] = x.of('problem');
    const [p] = x.of('person');
    const [o] = x.of('observation');
    return [
      grow(pr, (w) => `Today they ask around until someone knows the answer. That is how this gets dealt with: ${w}.`),
      grow(p, (w) => `Among the people it happens to — ${w} — one keeps track by hand, and the rest have to ask them.`),
      grow(o, (w) => `Nothing is done until it has gone wrong, and then someone puts it right by hand. That is what happens today with this: ${w}.`),
    ];
  },
  signal: (x) => {
    const [pr] = x.of('problem');
    const [td] = x.of('today');
    const [p] = x.of('person');
    return [
      grow(pr, (w) => `A whole month goes by without this happening once: ${w}.`),
      grow(td, (w) => `Nobody has to do this any more: ${w}.`),
      grow(p, (w) => `A month later the people it happens to — ${w} — say they have stopped having to think about it.`),
    ];
  },
  approach: (x) => {
    const [td] = x.of('today');
    const [pr] = x.of('problem');
    const [sg] = x.of('signal');
    const [o] = x.of('observation');
    const [p] = x.of('person');
    const smallest = SMALLEST[x.project] ?? SMALLEST.app;
    return [
      grow(td, (w) => `Keep what they already do — ${w} — and add ${smallest} to show where things stand right now.`),
      grow(pr, (w) => `${cap(smallest)}, built to settle one thing only: ${w}.`),
      grow(sg, (w) => `Work back from this: ${w}. ${cap(x.noun)} does one thing, and tells the right person at the moment it matters.`),
      grow(o, (w) => `Start at the moment it goes wrong — ${w} — and build only what would have caught it.`),
      grow(p, (w) => `Something small enough to explain in one sentence, used only by the people it happens to: ${w}.`),
    ];
  },
  feature: (x) => {
    const [pr] = x.of('problem');
    const [ap] = x.of('approach');
    const [sg] = x.of('signal');
    const [td] = x.of('today');
    return [
      grow(pr, (w) => `Show the answer to this at any moment, to anyone who asks: ${w}.`),
      grow(ap, (w) => `Let one person record a change and show it to everyone else straight away. That is the first thing this needs: ${w}.`),
      grow(sg, (w) => `Tell the person who has to act, in time for this to come true: ${w}.`),
      grow(td, (w) => `Take over this step, which today is done by hand: ${w}.`),
    ];
  },
  cut: (x) => {
    const features = x.of('feature');
    const [ap] = x.of('approach');
    const [p] = x.of('person');
    return [
      grow(features[features.length - 1], (w) => `No way to undo this once it is done: ${w}. A mistake is put right by doing it again.`),
      grow(p, (w) => `Nobody outside this group is catered for yet: ${w}.`),
      grow(ap, (w) => `No settings and no choices in this: ${w}. It works one way for everyone.`),
      grow(features.length > 1 ? features[0] : undefined, (w) => `No messages are sent out about this: ${w}. People come and look when they want to know.`),
    ];
  },
  data: (x) => {
    const [f1, f2] = x.of('feature');
    const [p] = x.of('person');
    const [u] = x.of(x.sketchKind);
    return [
      grow(f1, (w) => `What has to be on record for this to work — who, what and when: ${w}.`),
      grow(p, (w) => `The people who use it — ${w} — each under a name the others would recognise.`),
      grow(u, (w) => (x.project === 'app'
        ? `Everything this screen has to show when someone opens it again: ${w}.`
        : `Everything this ${x.one} has to find already there when it is used: ${w}.`)),
      grow(f2, (w) => `Where this stands right now, kept in one place so that everyone gets the same answer: ${w}.`),
    ];
  },
  rule: (x) => {
    const [d] = x.of('data');
    const [f] = x.of('feature');
    const [pr] = x.of('problem');
    const [p] = x.of('person');
    return [
      grow(d, (w) => `Only one change at a time, and the latest one is the one that counts, for this: ${w}.`),
      grow(f, (w) => `This never fails silently: ${w}. When it does not work, the person is told so in plain words.`),
      grow(pr, (w) => `Every change shows who made it and when, so nobody is left guessing again about this: ${w}.`),
      grow(p, (w) => `Only the people it is for — ${w} — can change anything. Anyone else can only look.`),
    ];
  },
};

/**
 * The offline starter's ideas on a coding problem, line by line. The same rules hold: one or two plain
 * sentences around a mark already on the page, and never a cost in time or memory, a "done when", what a
 * case should give or the mistake it would catch — those lines are the student's. It cannot work a case by
 * hand or know the problem, so what it offers is a place to begin: the way already used by hand, the step
 * every way starts with, what a step has to keep.
 */
const PROBLEM_STARTS: Partial<Record<CardKind, Starter>> = {
  problem: (x) => {
    const [td] = x.of('today');
    const [o] = x.of('observation');
    const [p] = x.of('person');
    return [
      grow(td, (w) => `Do for any input what was done by hand for a small one: ${w}.`),
      grow(o, (w) => `Take the input as it comes and give back the one thing asked for, keeping to this: ${w}.`),
      grow(p, (w) => `Answer, for whatever input they hand over, the one question these people need answered: ${w}.`),
    ];
  },
  today: (x) => {
    const [pr] = x.of('problem');
    const [o] = x.of('observation');
    const [sg] = x.of('signal');
    return [
      grow(pr, (w) => `Take an input of three or four items and work this out for it by hand, writing down each thing you look at: ${w}.`),
      grow(o, (w) => `Choose a small input where this matters — ${w} — and write down, in order, everything you look at to get the answer.`),
      grow(sg, (w) => `Work one small input through by hand until this can be said of the answer: ${w}.`),
    ];
  },
  signal: (x) => {
    const [td] = x.of('today');
    const [pr] = x.of('problem');
    const [o] = x.of('observation');
    return [
      grow(td, (w) => `It gives the answer worked out by hand — ${w} — and the same holds for every other small input you can check yourself.`),
      grow(pr, (w) => `Its answer can be checked against the question itself, without reading the code: ${w}.`),
      grow(o, (w) => `It still answers in about a second on the largest input this allows: ${w}.`),
    ];
  },
  approach: (x) => {
    const [td] = x.of('today');
    const [pr] = x.of('problem');
    const [sg] = x.of('signal');
    const [o] = x.of('observation');
    const smallest = SMALLEST.problem;
    return [
      grow(td, (w) => `Do by machine exactly what ${td && isGiven(td) ? 'the brief does' : 'you did'} by hand: ${w}. It gives you an answer you can trust, and something to check any other way against.`),
      grow(pr, (w) => `${cap(smallest)}, keeping whatever answers this: ${w}.`),
      grow(sg, (w) => `Remember what has already been seen, so that nothing is worked out twice. Work back from this: ${w}.`),
      grow(o, (w) => `A way that leans on this — ${w} — to skip work the obvious way would do more than once.`),
    ];
  },
  feature: (x) => {
    const [ap] = x.of('approach');
    const [td] = x.of('today');
    const [pr] = x.of('problem');
    return [
      grow(ap, (w) => `Read the input and set up whatever this way needs before it begins: ${w}.`),
      grow(td, (w) => `Do for one item what was done by hand — ${w} — then move on to the next item.`),
      grow(pr, (w) => `Give the answer back in exactly the form this asks for: ${w}.`),
    ];
  },
  cut: (x) => {
    const steps = x.of('feature');
    const [pr] = x.of('problem');
    const [p] = x.of('person');
    return [
      grow(pr, (w) => `Input that the problem rules out. It is not checked for, and only this is answered: ${w}.`),
      grow(steps[steps.length - 1], (w) => `Input too large to hold in memory at once. This step takes it that everything fits: ${w}.`),
      grow(p, (w) => `Explaining the answer to the people who asked for it: ${w}. It gives the answer back and nothing more.`),
    ];
  },
  data: (x) => {
    const [f] = x.of('feature');
    const [u] = x.of('use');
    const [ap] = x.of('approach');
    const [pr] = x.of('problem');
    return [
      grow(f, (w) => `What this step needs from the items already seen, kept so that it can be found without going through them all again: ${w}.`),
      grow(u, (w) => `The answer so far, and how far through the input it has got, at each moment of a case like this: ${w}.`),
      grow(ap, (w) => `Only what this way needs from one step to the next, and nothing that can be worked out again: ${w}.`),
      grow(pr, (w) => `Whatever has to be remembered from one item of the input to the next, to answer this: ${w}.`),
    ];
  },
  rule: (x) => {
    const [sg] = x.of('signal');
    const [d] = x.of('data');
    const [pr] = x.of('problem');
    const [u] = x.of('use');
    return [
      grow(sg, (w) => `Every answer it gives passes this, on the largest input as on the smallest: ${w}.`),
      grow(d, (w) => `What it keeps never grows past the size of the input: ${w}.`),
      grow(pr, (w) => `The input is left exactly as it was handed in, whatever is done to answer this: ${w}.`),
      grow(u, (w) => `The same input always gives the same answer, as with this case: ${w}.`),
    ];
  },
};

/** The starts for a sheet of this project. */
const startsFor = (project: ProjectType): Partial<Record<CardKind, Starter>> => (project === 'problem' ? PROBLEM_STARTS : STARTS);

/**
 * The approaches already written on the other ways (CLAUDE.md §4.9): every approach in ink that this leaf
 * does not see — one given with the assignment is on every way, so it is never among them. The ways that
 * fork beside this one come first, a living way before a cut one, then in the order they were written.
 * A start on another way is told these, and never repeats one.
 */
export function otherApproaches(s: TreeState, leafId: string): Card[] {
  try {
    const path = pathTo(s, leafId);
    if (!path.length) return [];
    const onPath = new Set(path.map((b) => b.id));
    const owner = ownerOf(s, leafId, 3) as Branch | undefined;
    const beside = (c: Card): boolean => !!owner && pathTo(s, c.branchId).some(
      (b) => b.id !== owner.id && b.parentId === owner.parentId && b.fromStage === owner.fromStage,
    );
    const found: { card: Card; rank: number }[] = [];
    for (const id in s.cards) {
      const c = s.cards[id];
      if (!c || c.kind !== 'approach' || c.state !== 'ink' || isGiven(c) || onPath.has(c.branchId)) continue;
      if (!/[a-z0-9]/i.test(snippet(c.text))) continue;
      found.push({ card: c, rank: (beside(c) ? 0 : 2) + (isCut(s, c.branchId) ? 1 : 0) });
    }
    return found
      .sort((a, b) => a.rank - b.rank || a.card.createdSeq - b.card.createdSeq || (a.card.id < b.card.id ? -1 : 1))
      .map((f) => f.card);
  } catch {
    return [];
  }
}

/**
 * The ideas a lens brings (CLAUDE.md §4.9): when the way this approach line is on was grown through one —
 * Simpler, Bolder, Opposite, Nothing new; on a coding problem Simplest, Faster, Less memory — the offline
 * starter tries these before its ordinary ones. They are built the same way: one or two plain sentences
 * around a mark already on the page (or, for Opposite, around another way's approach). On a coding problem
 * they name no method. None when the way has no lens, or the lens has nothing on the page to grow from.
 */
function lensIdeas(s: TreeState, leafId: string, x: Page, owner: Branch | undefined): (Idea | null)[] {
  const lens = lensNamed(owner?.name, x.project);
  if (!lens) return [];
  const [pr] = x.of('problem');
  const [td] = x.of('today');
  const [sg] = x.of('signal');
  switch (lens.id) {
    case 'simpler':
      return [
        grow(pr, (w) => `Only the one thing: ${w}. Nothing else, and for nobody else, until that works.`),
        grow(td, (w) => `Leave most of what they do today as it is — ${w} — and take over only the one part that goes wrong.`),
      ];
    case 'nothing-new':
      return [
        grow(td, (w) => `Keep what they already do — ${w} — and change one habit, not the tools: one agreed place, one rule everyone follows.`),
        grow(pr, (w) => `Nothing new to make or to open. One person owns this, and everyone else knows who that is: ${w}.`),
      ];
    case 'bolder':
      return [
        grow(sg, (w) => `Take the whole job off people's hands, so that this comes true without anyone having to remember anything: ${w}.`),
        grow(pr, (w) => `Make this impossible, rather than easier to live with: ${w}. Nobody has to do anything for it to work.`),
      ];
    case 'opposite':
      return [
        grow(otherApproaches(s, leafId)[0], (w) => `The other way round from ${w}: the people it happens to do nothing, and it comes to them.`),
      ];
    case 'simplest':
      return [grow(pr, (w) => `For this — ${w} — check every possibility the plain way first, and only then ask what makes it slow.`)];
    case 'faster':
      return [grow(pr, (w) => `Look for work that is done more than once in answering this — ${w} — and do it once.`)];
    case 'less-memory':
      return [grow(pr, (w) => `Keep only what the next step needs, and let the rest go, while answering this: ${w}.`)];
    default:
      return [];
  }
}

/**
 * Rung 3 without a model — "Give me a start". No draft or one: a single idea for the student's own
 * project, in one or two plain sentences (at most 240 characters), around a mark already in ink on their
 * pages — their own or one the brief gave — with `fromId` naming that mark.
 *
 * Only for a line the agent may start (STARTER_KINDS), on that line's own page. With nothing on the pages
 * to grow from there is no draft. A second ask on the same line gets a different idea: the idea is picked
 * by how many starts the agent has already given on the line (in any state, anywhere on the tree), it never
 * repeats one of those or a mark already on the line, and when the ideas run out there is no draft.
 *
 * An approach on another way knows it is another way (§4.7, §4.9): it is never an approach already in ink
 * anywhere on the tree, on a living way or a cut one — and on a way grown through a lens the lens's own
 * ideas come first, each of them once, before the ordinary ones.
 */
export function startOffline(s: TreeState, leafId: string, stage: StageId, kind: CardKind): NewCard[] {
  try {
    const starts = startsFor(projectDef(s?.project).id);
    if (!canStart(kind) || !has(starts, kind) || !has(GIVEN_KIND_STAGE, kind)) return [];
    if (GIVEN_KIND_STAGE[kind as GivenKind] !== stage) return [];
    const starter = starts[kind];
    if (!starter) return [];

    // The way this line is on: the branch that owns this page on the way to this leaf.
    const owner = ownerOf(s, leafId, stage) as Branch | undefined;

    // What is already on this line: the marks of this kind on the page, and every start given here before,
    // anywhere on the tree. For an approach, every approach in ink on any way too.
    const taken = new Set<string>();
    for (const c of cardsInView(s, leafId, { stage })) if (c.kind === kind) taken.add(norm(c.text));
    let given = 0;
    for (const id in s.cards) {
      const c = s.cards[id];
      if (!c) continue;
      if (kind === 'approach' && c.kind === 'approach' && c.state === 'ink') taken.add(norm(c.text));
      if (c.aiRole !== 'starter' || c.stage !== stage || c.kind !== kind) continue;
      given += 1;
      taken.add(norm(c.text));
      taken.add(norm(c.originalText));
    }

    const x = pageOf(s, leafId, stage, false);
    const fits = (i: Idea | null): i is Idea => !!i && i.text.length <= START_MAX;
    const ordinary = starter(x).filter(fits);
    // The lens's ideas that have not been given yet come first, whatever else was asked on the line; then
    // the ordinary ones, from where the line had got to (the lens's own, once given, do not count there).
    const lensed = kind === 'approach' ? lensIdeas(s, leafId, x, owner).filter(fits) : [];
    const fresh = lensed.filter((i) => !taken.has(norm(i.text)));
    const ideas = [...fresh, ...ordinary.slice(Math.max(0, given - (lensed.length - fresh.length)))];
    for (const idea of ideas) {
      if (taken.has(norm(idea.text))) continue;
      return [{ id: newId('c_'), stage, kind, text: idea.text, fromId: idea.fromId }];
    }
    return [];
  } catch {
    return [];
  }
}
