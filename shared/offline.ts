/**
 * Grove — the offline pencil engine. Deterministic, pure, no I/O.
 * Runs when there is no API key or Claude fails. Every function returns pencil drafts (NewCard[]),
 * and never throws.
 *
 * The same principles as the Claude engine (CLAUDE.md §9): the skeptic only asks, the sketcher only draws
 * what the student's features say. (There is no scribe: what a student says is written by them, on the line.)
 *
 * What the Sketch page holds depends on the project (CLAUDE.md §4.6): screens on an app; commands,
 * calls, steps, places in the code or cases (`use` marks) everywhere else. Every move follows `s.project`.
 * A coding problem also words the earlier pages its own way — a case worked by hand, a cost in time and
 * memory, steps — and the skeptic follows that too.
 */
import type { Card, CardKind, NewCard, ProjectType, StageId, TreeState, Wire, WireEl, WireElType } from './types';
import { newId } from './ids';
import { cardsInView, isOwn } from './view';
import { projectDef } from './stages';
import { slugify } from './spec';

const MAX_TEXT = 140;

// ───────────────────────── text helpers ─────────────────────────

export function normaliseText(t: string): string {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function capitalise(t: string): string {
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function clamp(t: string, max: number): string {
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–—]+$/, '') + '…';
}

function quote(t: string, max = 60): string {
  return `“${clamp(t.replace(/\s+/g, ' ').trim(), max)}”`;
}

function inkOf(s: TreeState, leafId: string, stage: StageId, kind?: CardKind): Card[] {
  const cards = cardsInView(s, leafId, { stage, states: ['ink'] });
  return kind ? cards.filter((c) => c.kind === kind) : cards;
}

// ───────────────────────── skeptic ─────────────────────────

// Every probe below is a question that can be answered (CLAUDE.md §4.7): one question — never two joined by
// "and" — about one quoted mark, answerable in a sentence; where the answer is one of a few known things,
// the question lists them.
const QUALITY_WORDS = ['easy', 'easier', 'easily', 'fast', 'faster', 'quick', 'quickly', 'simple', 'simpler', 'better', 'seamless', 'intuitive'];
/** Quality words whose honest answer is a length of time. */
const SPEED_WORDS = ['fast', 'faster', 'quick', 'quickly'];
const WHO_WORDS = ['users', 'everyone', 'everybody'];
const AMOUNT_WORDS = ['some'];
const VAGUE_RE = new RegExp(`\\b(${[...QUALITY_WORDS, ...WHO_WORDS, ...AMOUNT_WORDS, 'etc'].join('|')})\\b`, 'i');

const CATEGORY_PERSON = /^(?:(?:all|most|many|some|busy|new|young|older|college|university|high school|first[- ]year)\s+)*(?:students?|people|users?|everyone|everybody|anyone|someone|folks|kids|teachers?|parents?|customers?|employees?|workers?|adults|teens|teenagers|professionals|freshmen|commuters|renters|beginners|those)\b/i;
const NAMES_SOMEONE = /\bmy\b|\b(?:named|called)\b|[a-z,]\s+[A-Z][a-z]{2,}/;

const OBSERVABLE =
  /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|zero|every|each|all|none|no|within|under|seconds?|minutes?|hours?|days?|shows?|shown|appears?|displays?|displayed|sees?|visible|lists?|listed|receives?|gets? an?|opens?|saved|sent|arrives?|taps?|clicks?|without)\b/i;

const EMPTY_OR_ERROR = /\b(?:empty|error|nothing|none|no \w+(?: \w+)? yet|not found|loading|failed|try again|offline|oops|sorry)\b/i;

interface Poke { rule: string; text: string; parentId?: string }

/**
 * What the skeptic asks about a Sketch page that holds uses, in each project's own words. `q` is a quoted mark.
 * `example` — a use with nothing under it that shows it; `guard` — a use that does not say what happens when it
 * goes wrong (where no use on the page says so, it is asked of the first one); `cover` — a feature no use covers.
 */
const USE_PROBES: Record<Exclude<ProjectType, 'app'>, {
  example: (q: string) => string; guard: (q: string) => string; cover: (q: string) => string;
}> = {
  cli: {
    example: (q) => `What comes back when someone runs ${q}?`,
    guard: (q) => `What does ${q} do when it is given something it does not expect?`,
    cover: (q) => `Which command does someone run for ${q}?`,
  },
  library: {
    example: (q) => `What comes back from one call to ${q}?`,
    guard: (q) => `How does a caller find out ${q} failed?`,
    cover: (q) => `Which call gives a caller ${q}?`,
  },
  data: {
    example: (q) => `What comes out of ${q}?`,
    guard: (q) => `When ${q} goes wrong, does the run stop, skip it or start again?`,
    cover: (q) => `Which step does ${q} happen in?`,
  },
  extension: {
    example: (q) => `What exactly changes in ${q}?`,
    guard: (q) => `What already works in ${q} that this must not break?`,
    cover: (q) => `Where in the existing code does ${q} land?`,
  },
  problem: {
    example: (q) => `What exactly should come back for ${q}?`,
    guard: (q) => `What mistake would ${q} catch?`,
    cover: (q) => `Which case tries ${q}?`,
  },
};

/** What the skeptic asks on the other pages, where a project words them its own way. `q` is a quoted mark. */
interface PageProbes { person: (q: string) => string; cost: (q: string) => string; data: string }
const PAGE_PROBES: PageProbes = {
  person: (q) => `Who is one real person among ${q}?`,
  cost: (q) => `What does ${q} make harder?`,
  data: 'What does it read, write or have to keep?',
};
const PAGE_PROBES_FOR: Partial<Record<ProjectType, PageProbes>> = {
  app: { ...PAGE_PROBES, data: 'What does the app have to remember between visits?' },
  problem: {
    person: (q) => `Who is one real person among ${q} who needs this answered?`,
    cost: (q) => `What does ${q} cost in time and memory?`,
    data: 'What does it keep while it runs?',
  },
};

/**
 * The first two pages hold plain sentences, and a careful one trips none of the probes above — so a student who
 * asks there would be told the agent has nothing to add, on the two pages they meet first. When nothing else is
 * found the skeptic asks one question more, about one mark, and only one to an ask: how often a thing noticed
 * was seen, what goes wrong with how people cope today, what could be counted to show a signal.
 * A mark that already says so (a frequency, a number) is not asked. On a coding problem a thing noticed is
 * about the input, so it is asked for an input that shows it, and the case worked by hand is left alone.
 */
const SAYS_HOW_OFTEN = /\b(?:every|each|always|never|often|usually|daily|weekly|monthly|\d+ times|(?:two|three|four|five|six|seven|eight|nine|ten|many|several) times)\b/i;
const SAYS_A_NUMBER = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|zero|none|no|half|twice|every|each|all|never|always)\b/i;

function plainProbes(native: Card[], stage: StageId, project: ProjectType): Poke[] {
  const out: Poke[] = [];
  for (const c of native) {
    const q = quote(c.text, 48);
    if (stage === 1 && c.kind === 'observation') {
      if (project === 'problem') out.push({ rule: 'plain', text: `What input would show ${q}?`, parentId: c.id });
      else if (!SAYS_HOW_OFTEN.test(c.text)) out.push({ rule: 'plain', text: `How many times have you seen ${q}?`, parentId: c.id });
    }
    if (stage === 2 && c.kind === 'today' && project !== 'problem') {
      out.push({ rule: 'plain', text: `What goes wrong with ${q}?`, parentId: c.id });
    }
    if (stage === 2 && c.kind === 'signal' && !SAYS_A_NUMBER.test(c.text)) {
      out.push({ rule: 'plain', text: `What would you count to show ${q}?`, parentId: c.id });
    }
  }
  return out;
}

function skeptic(s: TreeState, leafId: string, stage: StageId): NewCard[] {
  const project: ProjectType = s.project ?? 'app';
  // Ink on this page as this line sees it — marks given with the assignment included, so a question
  // may be pinned to one; children another branch hung on a given mark are not here.
  const ink = inkOf(s, leafId, stage);
  const native = ink.filter((c) => c.kind !== 'question' && c.kind !== 'answer' && c.kind !== 'note');
  const asked = new Set<string>(
    Object.values(s.cards)
      .filter((c) => c.kind === 'question')
      .map((c) => normaliseText(c.text)),
  );
  const childrenOf = (id: string, kind: CardKind) => ink.filter((c) => c.parentId === id && c.kind === kind);
  const page = PAGE_PROBES_FOR[project] ?? PAGE_PROBES;

  const pokes: Poke[] = [];
  for (const c of native) {
    if (c.kind === 'person' && CATEGORY_PERSON.test(c.text.trim()) && !NAMES_SOMEONE.test(c.text)) {
      pokes.push({ rule: 'person', text: page.person(quote(c.text, 48)), parentId: c.id });
    }
    if (c.kind === 'approach' && childrenOf(c.id, 'tradeoff').length === 0) {
      pokes.push({ rule: 'cost', text: page.cost(quote(c.text)), parentId: c.id });
    }
    if (c.kind === 'feature' && childrenOf(c.id, 'done').length === 0) {
      pokes.push({ rule: 'done-when', text: `How would you know ${quote(c.text)} is finished?`, parentId: c.id });
    }
    if (c.kind === 'done' && !OBSERVABLE.test(c.text)) {
      pokes.push({ rule: 'disagree', text: `How would someone check ${quote(c.text)}?`, parentId: c.id });
    }
    if (c.kind === 'screen') {
      const labels = (c.wire?.els ?? []).map((e) => e.label).join(' · ');
      if (!EMPTY_OR_ERROR.test(labels)) {
        pokes.push({ rule: 'empty', text: `What does ${quote(c.text, 40)} show before there is anything to show?`, parentId: c.id });
      }
    }
  }
  if (stage === 5 && project !== 'app') {
    const probes = USE_PROBES[project];
    const everyGuard = projectDef(project).sketch.rules.real === 'every-guard';
    const uses = native.filter((c) => c.kind === 'use');
    for (const u of uses) {
      if (childrenOf(u.id, 'example').length === 0) pokes.push({ rule: 'example', text: probes.example(quote(u.text, 48)), parentId: u.id });
      if (everyGuard && childrenOf(u.id, 'guard').length === 0) pokes.push({ rule: 'guard', text: probes.guard(quote(u.text, 48)), parentId: u.id });
    }
    // Nothing on the page says what happens when it goes wrong: asked of the first use, so the question names something.
    if (!everyGuard && uses.length > 0 && !ink.some((c) => c.kind === 'guard')) pokes.push({ rule: 'guard', text: probes.guard(quote(uses[0].text, 48)) });
    const covered = new Set<string>(uses.flatMap((u) => u.shows ?? []));
    for (const f of inkOf(s, leafId, 4, 'feature')) {
      if (!covered.has(f.id)) pokes.push({ rule: 'cover', text: probes.cover(quote(f.text, 48)) });
    }
  }
  if (stage === 6 && !native.some((c) => c.kind === 'data')) {
    pokes.push({ rule: 'data', text: page.data });
  }
  for (const c of native) {
    if (c.kind === 'screen' || c.kind === 'use') continue; // a name, a command or a call is not prose
    const m = VAGUE_RE.exec(c.text);
    if (!m) continue;
    const w = m[1].toLowerCase();
    let text: string;
    const q = quote(c.text, 48);
    if (WHO_WORDS.includes(w)) text = `Who exactly is “${w}” in ${q}?`;
    else if (w === 'etc') text = `What does “etc” stand for in ${q}?`;
    else if (AMOUNT_WORDS.includes(w)) text = `How many is “${w}” in ${q}?`;
    else if (SPEED_WORDS.includes(w)) text = `Is “${w}” in ${q} seconds, minutes or hours?`;
    else text = `What would you measure to show “${w}” in ${q}?`;
    pokes.push({ rule: 'vague', text, parentId: c.id });
  }

  // At most three; one per card; spread across different kinds of gap before repeating one.
  const picked: Poke[] = [];
  const usedCards = new Set<string>();
  const byRule = new Map<string, Poke[]>();
  for (const p of pokes) {
    if (asked.has(normaliseText(p.text))) continue;
    const list = byRule.get(p.rule) ?? [];
    list.push(p);
    byRule.set(p.rule, list);
  }
  let progressed = true;
  while (picked.length < 3 && progressed) {
    progressed = false;
    for (const list of byRule.values()) {
      if (picked.length >= 3) break;
      while (list.length) {
        const p = list.shift()!;
        const key = normaliseText(p.text);
        if (asked.has(key) || (p.parentId && usedCards.has(p.parentId))) continue;
        asked.add(key);
        if (p.parentId) usedCards.add(p.parentId);
        picked.push(p);
        progressed = true;
        break;
      }
    }
  }
  // Nothing found on one of the first two pages: one plain question, the student's own marks before a given one.
  if (picked.length === 0 && (stage === 1 || stage === 2)) {
    const own = native.filter((c) => isOwn(c));
    const plain = plainProbes([...own, ...native.filter((c) => !isOwn(c))], stage, project)
      .find((p) => !asked.has(normaliseText(p.text)));
    if (plain) picked.push(plain);
  }
  return picked.map((p) => {
    const card: NewCard = { id: newId('c_'), stage, kind: 'question', text: p.text, qSource: 'skeptic' };
    if (p.parentId) card.parentId = p.parentId;
    return card;
  });
}

/** Up to three pencilled questions about gaps in the ink on this page. Questions only — never the fix. */
export function skepticOffline(s: TreeState, leafId: string, stage: StageId): NewCard[] {
  try {
    return skeptic(s, leafId, stage);
  } catch {
    return [];
  }
}

// ───────────────────────── sketcher ─────────────────────────

const NAME_LEAD =
  /^(?:(?:users?|you|i|people|students?|someone|anyone|they|we) (?:can|could|should be able to|will be able to|should|will|get to)|it (?:should|can|will|lets? (?:you|them|people|users)|allows? (?:you|them|people|users) to)|the app (?:should|can|will|lets? (?:you|them|people|users)|allows? (?:you|them|people|users) to)|lets? (?:you|them|people|users)|allows? (?:you|them|people|users) to|be (?:able|easy|simple|quick|fast|possible) to|(?:easily|quickly|simply|just)|a way to|to)\s+/i;
const NAME_DROP = new Set(['a', 'an', 'the', 'my', 'your', 'their', 'his', 'her', 'our', 'its', 'all', 'any', 'every', 'each', 'some', 'new']);
const NAME_STOP = new Set(['that', 'which', 'when', 'so', 'because', 'and', 'or', 'but', 'if', 'then', 'with', 'without', 'by', 'using', 'via', 'for', 'from', 'in', 'on', 'at', 'to', 'of', 'into', 'as', 'who', 'they', 'you', 'it', 'is', 'are']);

/** The two or three words that name what a feature does: "Add an item to the list" → ["Add", "item"]. */
function nameWords(feature: string): string[] {
  let t = feature.replace(/\s+/g, ' ').trim().replace(/[.,;:!?]+$/, '');
  for (let i = 0; i < 4; i++) t = t.replace(NAME_LEAD, '');
  const words: string[] = [];
  for (const raw of t.split(' ')) {
    const w = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    if (!w) continue;
    const lw = w.toLowerCase();
    if (NAME_DROP.has(lw)) continue;
    if (NAME_STOP.has(lw)) {
      if (words.length >= 2) break;
      continue;
    }
    words.push(words.length ? lw : w);
    if (words.length >= 3) break;
  }
  return words;
}

/** "Add an item to the list" → "Add item". */
export function screenNameFor(feature: string): string {
  const name = capitalise(nameWords(feature).join(' '));
  return name || 'Screen';
}

/**
 * One plausible line for a use that covers a feature, to be reworded by the student:
 * cli → `plant-minder add <item>` · library → `addItem(…)` · data → `Add item` (a step) ·
 * extension → `Where “Add item” plugs in` · problem → `An input that makes “⟨the step⟩” matter`
 * (a case names an input; the offline agent cannot invent one, so it says which step the case is for).
 */
export function useTextFor(project: ProjectType, title: string, feature: string): string {
  const words = nameWords(feature).map((w) => w.toLowerCase().replace(/[^a-z0-9]+/g, '')).filter(Boolean);
  const name = capitalise(words.join(' '));
  switch (project) {
    case 'cli': {
      const tool = (title ?? '').trim() ? slugify(title, 24) : 'tool';
      if (!words.length) return `${tool} run`;
      return words.length === 1 ? `${tool} ${words[0]}` : `${tool} ${words[0]} <${words.slice(1).join('-')}>`;
    }
    case 'library':
      return `${words.length ? words[0] + words.slice(1).map(capitalise).join('') : 'run'}(…)`;
    case 'data':
      return name || 'Step';
    case 'extension':
      return `Where ${quote(name || feature, 60)} plugs in`;
    case 'problem':
      return feature.trim() ? `An input that makes ${quote(feature.replace(/[.!?]+$/, ''), 60)} matter` : 'An input to try it on';
    default:
      return name || 'Screen';
  }
}

function buildWire(name: string, feature: Card, dones: Card[], otherNames: string[]): Wire {
  const said = `${feature.text} ${dones.map((d) => d.text).join(' ')}`.toLowerCase();
  const els: WireEl[] = [];
  const has = (type: WireElType) => els.some((e) => e.type === type);
  const add = (type: WireElType, label: string) => {
    els.push({ id: newId('w_'), type, label: clamp(label, 60) });
  };
  const nameWords = name.split(' ');
  const thing = nameWords.length > 1 ? capitalise(nameWords.slice(1).join(' ')) : '';

  add('heading', name);
  if (/\b(?:search|find|filter|look up)\b/.test(said)) {
    add('input', 'Search');
    add('list', thing ? `${thing} found` : 'Results');
  }
  if (/\b(?:photos?|pictures?|images?|camera|snap)\b/.test(said)) add('image', 'Photo');
  if (/\b(?:add|create|new|enter|write|type|log|record)\b/.test(said)) {
    if (!has('input')) add('input', thing || 'Name');
    else add('input', thing ? `New ${thing.toLowerCase()}` : 'Name');
    add('button', name);
  }
  if (/\b(?:list|see|view|browse|show|shows|history|all)\b/.test(said) && !has('list')) add('list', thing || 'Items');
  if (/\b(?:settings?|toggle|remind|reminders?|notify|notifications?|alerts?|turn (?:on|off)|switch)\b/.test(said)) {
    add('toggle', /\bremind/.test(said) ? 'Remind me' : /\b(?:notif|alert)/.test(said) ? 'Notifications' : 'On');
  }
  // Fewer than three parts is not yet a screen: say what the student said it does, in their words.
  if (els.length < 3) add('text', dones[0]?.text ?? feature.text);
  if (els.length < 3) add('card', thing || name);

  // Always end with a primary button or tabs.
  const last = els[els.length - 1];
  if (last.type !== 'button') {
    if (has('button')) {
      const i = els.findIndex((e) => e.type === 'button');
      els.push(...els.splice(i, 1));
    } else if (has('input') && !/\b(?:search|find|filter|look up)\b/.test(said)) add('button', 'Save');
    else if (otherNames.length) add('tabs', clamp([name, ...otherNames.slice(0, 2)].join(' | '), 60));
    else add('button', 'Done');
  }
  return { device: 'phone', els: els.slice(0, 10) };
}

/**
 * Off an app there is nothing to draw: the sketcher pencils one line per feature no use covers yet, and no
 * children — on a coding problem, one case per step no case tries; what it should give and what it would
 * catch are the student's to write.
 */
function sketchUses(s: TreeState, leafId: string, project: ProjectType): NewCard[] {
  const features = inkOf(s, leafId, 4, 'feature');
  if (!features.length) return [];
  const uses = cardsInView(s, leafId, { stage: 5 }).filter((c) => c.kind === 'use');
  const covered = new Set<string>(uses.flatMap((c) => c.shows ?? []));
  const uncovered = features.filter((f) => !covered.has(f.id));
  if (!uncovered.length) return [];

  const taken = new Set<string>(uses.map((c) => normaliseText(c.text)));
  const out: NewCard[] = [];
  // On a command-line sheet, a new command starts with the tool name the student's own commands already use.
  const first = project === 'cli' ? uses.find((c) => c.state === 'ink' && isOwn(c)) : undefined;
  const tool = first ? (first.text.trim().split(/\s+/)[0] ?? '').replace(/[^A-Za-z0-9._-]/g, '') : '';
  for (const f of uncovered.slice(0, 2)) {
    const base = useTextFor(project, tool || s.title, f.text);
    let text = base;
    for (let n = 2; taken.has(normaliseText(text)) && n < 9; n++) text = `${base} ${n}`;
    taken.add(normaliseText(text));
    out.push({ id: newId('c_'), stage: 5, kind: 'use', text: clamp(text, MAX_TEXT), shows: [f.id] });
  }
  return out;
}

function sketch(s: TreeState, leafId: string): NewCard[] {
  const project: ProjectType = s.project ?? 'app';
  if (project !== 'app') return sketchUses(s, leafId, project);
  const stage4 = inkOf(s, leafId, 4);
  const features = stage4.filter((c) => c.kind === 'feature');
  if (!features.length) return [];
  const screens = cardsInView(s, leafId, { stage: 5 }).filter((c) => c.kind === 'screen');
  const shown = new Set<string>(screens.flatMap((c) => c.shows ?? []));
  const unshown = features.filter((f) => !shown.has(f.id));
  if (!unshown.length) return [];

  const taken = new Set<string>(screens.map((c) => normaliseText(c.text)));
  const allNames = features.map((f) => screenNameFor(f.text));
  const out: NewCard[] = [];
  for (const f of unshown.slice(0, 2)) {
    let name = screenNameFor(f.text);
    for (let n = 2; taken.has(normaliseText(name)) && n < 9; n++) name = `${screenNameFor(f.text)} ${n}`;
    taken.add(normaliseText(name));
    const dones = stage4.filter((c) => c.kind === 'done' && c.parentId === f.id);
    const others = allNames.filter((x) => normaliseText(x) !== normaliseText(name));
    out.push({ id: newId('c_'), stage: 5, kind: 'screen', text: name, wire: buildWire(name, f, dones, others), shows: [f.id] });
  }
  return out;
}

/** One or two pencilled screens (on an app) or uses (on any other project) for ink features nothing covers yet. */
export function sketchOffline(s: TreeState, leafId: string): NewCard[] {
  try {
    return sketch(s, leafId);
  } catch {
    return [];
  }
}
