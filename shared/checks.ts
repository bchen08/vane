import type { AiStagePolicy, AssignmentSettings, Card, CardKind, CheckResult, GivenMark, HelpExample, StageId, TreeState } from './types';
import { GIVEN_KIND_STAGE, KIND_LABELS, checkLabel, featureWords, isProjectType, projectDef } from './stages';
import { childrenOf, forks, inkInView, isGiven, livingLeaves, openQuestions, pathTo } from './view';

/** The rubric: every check is a deterministic function of what is on the page (CLAUDE.md §6). */
export const CHECKS: { id: string; stage: StageId; label: string; defaultPoints: number }[] = [
  { id: 's1.three-noticed', stage: 1, label: 'Three things noticed', defaultPoints: 5 },
  { id: 's1.someone', stage: 1, label: 'Someone it happens to', defaultPoints: 5 },
  { id: 's2.problem', stage: 2, label: 'The problem, in one sentence', defaultPoints: 5 },
  { id: 's2.today', stage: 2, label: 'How they cope today', defaultPoints: 5 },
  { id: 's2.signal', stage: 2, label: 'How you’d know it got better', defaultPoints: 5 },
  { id: 's3.two-approaches', stage: 3, label: 'Two approaches considered', defaultPoints: 10 },
  { id: 's3.costs', stage: 3, label: 'Each approach has a cost named', defaultPoints: 5 },
  { id: 's3.one-standing', stage: 3, label: 'One approach left standing', defaultPoints: 5 },
  { id: 's4.features', stage: 4, label: 'At least three features', defaultPoints: 5 },
  { id: 's4.done-when', stage: 4, label: 'Every feature has a “done when”', defaultPoints: 10 },
  { id: 's4.left-out', stage: 4, label: 'Something left out on purpose', defaultPoints: 5 },
  { id: 's5.every-feature-shown', stage: 5, label: 'Every feature shows up on a screen', defaultPoints: 5 },
  { id: 's5.start', stage: 5, label: 'One screen marked as the start', defaultPoints: 5 },
  { id: 's5.screens-real', stage: 5, label: 'Every screen has at least three parts', defaultPoints: 5 },
  { id: 's6.data', stage: 6, label: 'What the app remembers is named', defaultPoints: 5 },
  { id: 's6.agent-read', stage: 6, label: 'A coding agent has read the spec', defaultPoints: 5 },
  { id: 's6.no-open-questions', stage: 6, label: 'No open questions left', defaultPoints: 10 },
];

/**
 * May a stuck student ask the pencil for a starting idea on this stage, unless the instructor says otherwise?
 * Off on Notice and Frame — nobody can notice or name the problem for you — and on from Approaches (CLAUDE.md §4.7).
 */
const starterByDefault = (stage: StageId): boolean => stage >= 3;

export function defaultSettings(): AssignmentSettings {
  const all = (stage: StageId): AiStagePolicy => ({ skeptic: true, sketcher: true, starter: starterByDefault(stage) });
  const points: Record<string, number> = {};
  for (const c of CHECKS) points[c.id] = c.defaultPoints;
  return {
    ai: { enabled: true, stages: { 1: all(1), 2: all(2), 3: all(3), 4: all(4), 5: all(5), 6: all(6) } },
    points,
    thinReasonWords: 4,
    requireReasonWords: 1,
    project: 'app',
    given: [],
    help: { questions: true, examples: true, extra: [] },
    defencePoints: 0,
    readOneIn: READ_ONE_IN,
  };
}

/**
 * The follow-through preset (CLAUDE.md §6): a second set of points, still 100 in all, that moves points off
 * the counting checks and onto the ones that ask the student to follow a decision through. The rules do not
 * change; only what each is worth.
 */
export function followThroughPoints(): Record<string, number> {
  return {
    's1.three-noticed': 2, 's1.someone': 3,
    's2.problem': 5, 's2.today': 3, 's2.signal': 5,
    's3.two-approaches': 8, 's3.costs': 12, 's3.one-standing': 5,
    's4.features': 2, 's4.done-when': 15, 's4.left-out': 5,
    's5.every-feature-shown': 5, 's5.start': 3, 's5.screens-real': 7,
    's6.data': 3, 's6.agent-read': 5, 's6.no-open-questions': 12,
  };
}

// ───────────────────────── The worksheet's own help (CLAUDE.md §4.7) ─────────────────────────

/** An instructor may add at most this many worked examples of their own, each at most this long. */
export const HELP_EXTRA_LIMIT = 20;
export const HELP_EXAMPLE_TEXT_LIMIT = 600;
/** A worked example shows one line of a page, so it is of a top-level kind. */
const EXAMPLE_KINDS: CardKind[] = [
  'observation', 'person', 'problem', 'today', 'signal', 'approach', 'feature', 'cut', 'screen', 'use', 'data', 'rule',
];
/** The defence line is worth a whole number of points, from none (no such line) to this many. */
export const DEFENCE_POINTS_LIMIT = 100;

/** null = one well-formed worked example; otherwise a sentence an instructor can read. */
function checkExample(e: unknown): string | null {
  if (!e || typeof e !== 'object') return 'An example is missing.';
  const x = e as Partial<HelpExample>;
  if (typeof x.kind !== 'string' || !EXAMPLE_KINDS.includes(x.kind)) return 'An example has to be of a kind of line a page asks for.';
  if (typeof x.text !== 'string' || !x.text.trim()) return 'An example cannot be empty.';
  if (x.text.length > HELP_EXAMPLE_TEXT_LIMIT) return `An example is too long. Keep it under ${HELP_EXAMPLE_TEXT_LIMIT} characters.`;
  return null;
}

/** null = well-formed `settings.help`; otherwise a sentence an instructor can read. */
export function checkHelp(help: unknown): string | null {
  if (!help || typeof help !== 'object' || Array.isArray(help)) return 'The help settings are missing.';
  const h = help as Partial<AssignmentSettings['help']>;
  if (typeof h.questions !== 'boolean') return 'Say whether openers are on or off.';
  if (typeof h.examples !== 'boolean') return 'Say whether the page may show a worked example: on or off.';
  if (!Array.isArray(h.extra)) return 'Your own examples need to be a list.';
  if (h.extra.length > HELP_EXTRA_LIMIT) return `An assignment can carry at most ${HELP_EXTRA_LIMIT} examples of your own.`;
  for (const e of h.extra) {
    const bad = checkExample(e);
    if (bad) return bad;
  }
  return null;
}

/** The draw of the read list (CLAUDE.md §4.10): one handed-in sheet in this many, unless the assignment says otherwise. */
export const READ_ONE_IN = 10;
export const READ_ONE_IN_LIMIT = 1000;
/** `settings.readOneIn` as a whole number from 0 (no draw) to the limit; the default when it is missing or malformed. */
export function readOneInOf(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= READ_ONE_IN_LIMIT ? n : READ_ONE_IN;
}

/** A whole number of points for the defence line, from 0 to 100; anything else is 0 (no such line). */
function defencePointsOf(v: unknown): number {
  if (typeof v !== 'number' && typeof v !== 'string') return 0;
  if (typeof v === 'string' && !v.trim()) return 0;
  const num = Number(v);
  if (!Number.isFinite(num)) return 0;
  return Math.min(DEFENCE_POINTS_LIMIT, Math.max(0, Math.round(num)));
}

// ───────────────────────── Given marks (CLAUDE.md §4.5) ─────────────────────────

/** An assignment may give at most this many marks. */
export const GIVEN_LIMIT = 40;
const GIVEN_TEXT_LIMIT = 4000; // same as LIMITS.text in reducer.ts (kept here to avoid a cycle)

/**
 * The checks that marks given with the assignment settle on their own. A pure function of the given
 * marks' kinds, so it can be computed from an assignment's settings or from the tree itself.
 * Giving an approach fixes the direction, so both checks about choosing between approaches are set aside.
 */
export function givenCheckIds(given: { kind: CardKind }[]): string[] {
  const count = (kind: CardKind): number => given.filter((g) => g.kind === kind).length;
  const out: string[] = [];
  if (count('observation') >= 3) out.push('s1.three-noticed');
  if (count('person') >= 1) out.push('s1.someone');
  if (count('problem') === 1) out.push('s2.problem');
  if (count('today') >= 1) out.push('s2.today');
  if (count('signal') >= 1) out.push('s2.signal');
  if (count('approach') >= 1) out.push('s3.two-approaches', 's3.one-standing');
  if (count('feature') >= 3) out.push('s4.features');
  if (count('cut') >= 1) out.push('s4.left-out');
  if (count('data') >= 1) out.push('s6.data');
  return out;
}

/** null = a well-formed list of given marks; otherwise a sentence an instructor can read. */
export function checkGiven(given: unknown): string | null {
  if (given === undefined) return null;
  if (!Array.isArray(given)) return 'Given marks need to be a list.';
  if (given.length > GIVEN_LIMIT) return `An assignment can give at most ${GIVEN_LIMIT} marks.`;
  const seen = new Set<string>();
  let problems = 0;
  for (const g of given as Partial<GivenMark>[]) {
    if (!g || typeof g !== 'object') return 'A given mark is missing.';
    if (typeof g.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(g.id)) return 'A given mark needs a short id.';
    if (seen.has(g.id)) return 'Two given marks share an id.';
    seen.add(g.id);
    if (typeof g.kind !== 'string' || !(g.kind in GIVEN_KIND_STAGE)) return 'That kind of mark cannot be given with an assignment.';
    if (g.stage !== GIVEN_KIND_STAGE[g.kind]) return 'A given mark is on the wrong page for its kind.';
    if (typeof g.text !== 'string' || !g.text.trim()) return 'A given mark cannot be empty.';
    if (g.text.length > GIVEN_TEXT_LIMIT) return `A given mark is too long. Keep it under ${GIVEN_TEXT_LIMIT} characters.`;
    if (g.kind === 'problem') problems += 1;
  }
  if (problems > 1) return 'Give one problem sentence at most — the page asks for exactly one.';
  return null;
}

/**
 * Settings as stored (possibly written before project types, given marks, the ladder of help or the defence
 * line existed) → complete settings. Never throws; anything malformed falls back to the default, and a
 * malformed example of the instructor's own is dropped.
 */
export function normalizeSettings(raw: unknown): AssignmentSettings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<AssignmentSettings>;
  const stages = { ...d.ai.stages };
  for (const id of [1, 2, 3, 4, 5, 6] as StageId[]) {
    const was = (r.ai?.stages as Record<string, Partial<AssignmentSettings['ai']['stages'][StageId]>> | undefined)?.[String(id)] ?? {};
    // (settings stored before 9 Dec 2026 also hold `scribe`: speaking is writing now, so there is nothing to keep)
    stages[id] = {
      skeptic: typeof was.skeptic === 'boolean' ? was.skeptic : true,
      sketcher: typeof was.sketcher === 'boolean' ? was.sketcher : true,
      // settings stored before the ladder of help existed: the stage's default
      starter: typeof was.starter === 'boolean' ? was.starter : starterByDefault(id),
    };
  }
  const points = { ...d.points };
  if (r.points && typeof r.points === 'object') {
    for (const c of CHECKS) {
      const v = Number((r.points as Record<string, unknown>)[c.id]);
      if (Number.isFinite(v) && v >= 0) points[c.id] = v;
    }
  }
  const whole = (v: unknown, fallback: number): number => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.round(Number(v)) : fallback);
  const given = checkGiven(r.given) === null && Array.isArray(r.given)
    ? r.given.map((g) => ({ id: g.id, stage: g.stage, kind: g.kind, text: g.text }))
    : [];
  const wasHelp: Partial<AssignmentSettings['help']> = r.help && typeof r.help === 'object' && !Array.isArray(r.help) ? r.help : {};
  const extra: HelpExample[] = [];
  if (Array.isArray(wasHelp.extra)) {
    for (const e of wasHelp.extra as unknown[]) {
      if (extra.length >= HELP_EXTRA_LIMIT) break;
      if (checkExample(e) === null) extra.push({ kind: (e as HelpExample).kind, text: (e as HelpExample).text });
    }
  }
  return {
    ai: { enabled: typeof r.ai?.enabled === 'boolean' ? r.ai.enabled : true, stages },
    points,
    thinReasonWords: whole(r.thinReasonWords, d.thinReasonWords),
    requireReasonWords: whole(r.requireReasonWords, d.requireReasonWords),
    project: isProjectType(r.project) ? r.project : 'app',
    given,
    help: {
      questions: typeof wasHelp.questions === 'boolean' ? wasHelp.questions : d.help.questions,
      examples: typeof wasHelp.examples === 'boolean' ? wasHelp.examples : d.help.examples,
      extra,
    },
    defencePoints: defencePointsOf(r.defencePoints),
    // settings stored before the read list existed: one sheet in ten is drawn (§4.10)
    readOneIn: readOneInOf(r.readOneIn),
  };
}

/**
 * What a sheet planted with these settings is out of: every check's points, less the checks the given marks
 * settle, plus the defence line ("Explained their own sheet") when the assignment has one (CLAUDE.md §4.8).
 */
export function maxPointsFor(settings: AssignmentSettings): number {
  const aside = new Set(givenCheckIds(settings.given ?? []));
  let sum = 0;
  for (const c of CHECKS) if (!aside.has(c.id)) sum += settings.points?.[c.id] ?? c.defaultPoints;
  return sum + defencePointsOf(settings.defencePoints);
}

const n = (count: number, one: string, many = one + 's'): string => `${count} ${count === 1 ? one : many}`;
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const N = (count: number, one: string, many = one + 's'): string =>
  `${NUM[count] ?? String(count)} ${count === 1 ? one : many}`;

type Outcome = { pass: boolean; detail: string; cardIds?: string[] };

const capFirst = (t: string): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
/** "has an example" → "have an example"; "says how it can fail" → "say how it can fail". */
function plural(predicate: string): string {
  const [verb, ...rest] = predicate.split(' ');
  const many = verb === 'has' ? 'have' : verb === 'is' ? 'are' : verb.endsWith('s') ? verb.slice(0, -1) : verb;
  return [many, ...rest].join(' ');
}
/** The rule a label states about each one: "Every command has an example" → "has an example". */
function predicateOf(label: string | undefined, one: string, fallback: string): string {
  const lead = `Every ${one} `;
  return label && label.startsWith(lead) && label.length > lead.length ? label.slice(lead.length) : fallback;
}
/** What the start is called: "One step marked as where a run starts" → "where a run starts". */
function startNameOf(label: string | undefined): string {
  const at = label ? label.indexOf(' marked as ') : -1;
  return at >= 0 && label ? label.slice(at + ' marked as '.length) : 'the start';
}
/** "“rota tonight” runs first" · "A run starts at “Load the sheet”" — the project's own words for the start, once set. */
function startSentence(name: string, startSet: string): string {
  const said = startSet.trim();
  if (!said) return `“${name}” is the start`;
  if (/ here$/.test(said)) return `${capFirst(said.slice(0, -' here'.length))} at “${name}”`;
  if (/^(?:the|a|an) /.test(said)) return `“${name}” is ${said}`;
  return `“${name}” ${said}`;
}

export function runChecks(s: TreeState, leafId: string, settings?: AssignmentSettings): CheckResult[] {
  const project = s.project ?? 'app';
  const def = projectDef(project);
  // what this project calls a feature ("step" on a coding problem), and how it words two stage-2 details
  const { one: fOne, many: fMany } = featureWords(project);
  const said = def.words?.details ?? {};
  const ink = inkInView(s, leafId);
  const of = (kind: CardKind): Card[] => ink.filter((c) => c.kind === kind);
  const ids = (cs: Card[]): string[] => cs.map((c) => c.id);
  const out: Record<string, Outcome> = {};

  // ── Stage 1
  const obs = of('observation');
  out['s1.three-noticed'] = {
    pass: obs.length >= 3,
    detail: obs.length >= 3 ? `${N(obs.length, 'thing')} noticed` : obs.length === 0 ? 'Nothing noticed yet' : `${obs.length} of 3 noticed so far`,
    cardIds: ids(obs),
  };
  const people = of('person');
  out['s1.someone'] = {
    pass: people.length >= 1,
    detail: people.length >= 1 ? `${N(people.length, 'person', 'people')} named` : 'Nobody named yet',
    cardIds: ids(people),
  };

  // ── Stage 2
  const problems = of('problem');
  out['s2.problem'] = {
    pass: problems.length === 1,
    detail: problems.length === 1 ? 'One problem sentence'
      : problems.length === 0 ? 'No problem sentence yet'
      : `${n(problems.length, 'problem sentence')} — keep one`,
    cardIds: ids(problems),
  };
  const today = of('today');
  out['s2.today'] = {
    pass: today.length >= 1,
    detail: said.today
      ? (today.length >= 1 ? `${N(today.length, said.today.one, said.today.many)} ${said.today.tail}` : said.today.none)
      : today.length >= 1 ? `${N(today.length, 'way')} they cope today` : 'Nothing yet about how they cope today',
    cardIds: ids(today),
  };
  const signals = of('signal');
  out['s2.signal'] = {
    pass: signals.length >= 1,
    detail: said.signal
      ? (signals.length >= 1 ? `${N(signals.length, said.signal.one, said.signal.many)} ${said.signal.tail}` : said.signal.none)
      : signals.length >= 1 ? `${N(signals.length, 'sign')} it got better` : 'No sign yet that would tell you it got better',
    cardIds: ids(signals),
  };

  // ── Stage 3 (two of these look at the whole tree, cut branches included)
  const allInk = Object.values(s.cards).filter((c) => c.state === 'ink');
  const approachesAll = allInk.filter((c) => c.kind === 'approach');
  const holders = new Set(approachesAll.map((c) => c.branchId));
  const holds = (branchId: string, depth = 0): boolean =>
    holders.has(branchId) || (depth < 64 && childrenOf(s, branchId).some((k) => holds(k.id, depth + 1)));
  const allForks = forks(s);
  let best: { names: string[]; total: number } | null = null;
  for (const f of allForks) {
    const withApproach = f.alternatives.filter((b) => holds(b.id));
    if (!best || withApproach.length > best.names.length) {
      best = { names: withApproach.map((b) => b.name), total: f.alternatives.length };
    }
  }
  {
    let pass = false;
    let detail: string;
    if (!best) {
      detail = approachesAll.length === 0
        ? 'No approaches yet, and the tree has not branched'
        : `${N(approachesAll.length, 'approach', 'approaches')} written, but the tree has not branched — try it another way`;
    } else if (best.names.length >= 2) {
      pass = true;
      detail = `${N(best.names.length, 'branch', 'branches')} each hold an approach: ${best.names.map((x) => `“${x}”`).join(', ')}`;
    } else {
      detail = `${best.names.length} of ${best.total} branches at the fork hold an approach in ink`;
    }
    out['s3.two-approaches'] = { pass, detail, cardIds: ids(approachesAll) };
  }
  {
    const costed = new Set(allInk.filter((c) => c.kind === 'tradeoff' && c.parentId).map((c) => c.parentId as string));
    // A given approach is on every branch, and each branch can hang its own cost on it: the cost has to
    // be on this line, not on some other branch's copy of the page.
    const costedHere = new Set(of('tradeoff').filter((c) => c.parentId).map((c) => c.parentId as string));
    const missing = approachesAll.filter((a) => !(isGiven(a) ? costedHere : costed).has(a.id));
    const total = approachesAll.length;
    out['s3.costs'] = {
      pass: total > 0 && missing.length === 0,
      detail: total === 0 ? 'No approaches yet'
        : missing.length === 0 ? (total === 1 ? 'The one approach has a cost named' : `All ${total} approaches have a cost named`)
        : `${total - missing.length} of ${n(total, 'approach', 'approaches')} ${total - missing.length === 1 ? 'has' : 'have'} a cost named`,
      cardIds: ids(missing),
    };
  }
  {
    const living = livingLeaves(s);
    const pruned = s.branchOrder.map((id) => s.branches[id]).filter((b) => b && b.status === 'pruned');
    const noReason = pruned.filter((b) => !b.pruneReason || !b.pruneReason.trim());
    const standing = of('approach');
    const pass = living.length === 1 && noReason.length === 0 && standing.length > 0;
    let detail: string;
    if (standing.length === 0) {
      detail = 'No approach on the living branch yet';
    } else if (living.length !== 1) {
      detail = `${n(living.length, 'living branch', 'living branches')} — cut down to one, and say why`;
    } else if (noReason.length > 0) {
      detail = `${n(noReason.length, 'cut branch', 'cut branches')} ${noReason.length === 1 ? 'has' : 'have'} no reason`;
    } else if (pruned.length === 0) {
      detail = 'One living branch; nothing has been cut';
    } else {
      detail = `One living branch; ${pruned.length} cut, ${pruned.length === 1 ? 'with a reason' : 'each with a reason'}`;
    }
    out['s3.one-standing'] = { pass, detail };
  }

  // ── Stage 4
  const features = of('feature');
  out['s4.features'] = {
    pass: features.length >= 3,
    detail: features.length >= 3 ? `${N(features.length, fOne, fMany)}` : features.length === 0 ? `No ${fMany} yet` : `${features.length} of 3 ${fMany} so far`,
    cardIds: ids(features),
  };
  {
    const hasDone = new Set(of('done').filter((c) => c.parentId).map((c) => c.parentId as string));
    const missing = features.filter((f) => !hasDone.has(f.id));
    const total = features.length;
    const have = total - missing.length;
    out['s4.done-when'] = {
      pass: total > 0 && missing.length === 0,
      detail: total === 0 ? `No ${fMany} yet` : `${have} of ${n(total, fOne, fMany)} ${have === 1 ? 'has' : 'have'} one`,
      cardIds: ids(missing),
    };
  }
  const cuts = of('cut');
  out['s4.left-out'] = {
    pass: cuts.length >= 1,
    detail: cuts.length >= 1 ? `${N(cuts.length, 'thing')} left out on purpose` : 'Nothing left out on purpose yet',
    cardIds: ids(cuts),
  };

  // ── Stage 5 — screens on an app; on every other project the same three slots are about its uses (CLAUDE.md §4.6)
  if (project === 'app') {
    const screens = of('screen');
    {
      const shown = new Set<string>();
      for (const sc of screens) for (const id of sc.shows ?? []) shown.add(id);
      const missing = features.filter((f) => !shown.has(f.id));
      const total = features.length;
      const have = total - missing.length;
      out['s5.every-feature-shown'] = {
        pass: total > 0 && missing.length === 0,
        detail: total === 0 ? 'No features to show yet'
          : screens.length === 0 ? 'No screens yet'
          : `${have} of ${n(total, 'feature')} ${have === 1 ? 'shows' : 'show'} up on a screen`,
        cardIds: ids(missing),
      };
    }
    {
      const starts = screens.filter((c) => c.isStart === true);
      out['s5.start'] = {
        pass: starts.length === 1,
        detail: starts.length === 1 ? `“${starts[0].text}” is the start`
          : screens.length === 0 ? 'No screens yet'
          : starts.length === 0 ? 'No screen is marked as the start'
          : `${starts.length} screens are marked as the start — pick one`,
        cardIds: ids(starts),
      };
    }
    {
      const thin = screens.filter((c) => (c.wire?.els?.length ?? 0) < 3);
      const total = screens.length;
      const have = total - thin.length;
      out['s5.screens-real'] = {
        pass: total > 0 && thin.length === 0,
        detail: total === 0 ? 'No screens yet' : `${have} of ${n(total, 'screen')} ${have === 1 ? 'has' : 'have'} three parts or more`,
        cardIds: ids(thin),
      };
    }
  } else {
    const { one, many, rules } = def.sketch;
    const labels = def.sketch.checks;
    const uses = of('use');
    const useIds = new Set(uses.map((u) => u.id));
    const none = `No ${many} yet`;
    /** Ink children of a kind, in this view, under a use that is itself in ink here. */
    const under = (kind: CardKind): Card[] => of(kind).filter((c) => !!c.parentId && useIds.has(c.parentId));
    const examples = under('example');
    const guards = under('guard');

    // slot A — covered: every feature appears in some use's `shows`
    {
      const covered = new Set<string>();
      for (const u of uses) for (const id of u.shows ?? []) covered.add(id);
      const missing = features.filter((f) => !covered.has(f.id));
      const total = features.length;
      const have = total - missing.length;
      // "has a command" · "lands somewhere in the code" — what the project's label says of each feature
      const predicate = predicateOf(labels['s5.every-feature-shown'], fOne, `has a ${one}`);
      out['s5.every-feature-shown'] = {
        pass: total > 0 && missing.length === 0,
        detail: total === 0 ? `No ${fMany} yet`
          : uses.length === 0 ? none
          : `${have} of ${n(total, fOne, fMany)} ${have === 1 ? predicate : plural(predicate)}`,
        cardIds: ids(missing),
      };
    }

    /** every use has at least one child of this kind */
    const everyHas = (children: Card[], label: string | undefined, fallback: string): Outcome => {
      const has = new Set(children.map((c) => c.parentId as string));
      const lacking = uses.filter((u) => !has.has(u.id));
      const total = uses.length;
      const have = total - lacking.length;
      const predicate = predicateOf(label, one, fallback);
      return {
        pass: total > 0 && lacking.length === 0,
        detail: total === 0 ? none : `${have} of ${n(total, one, many)} ${have === 1 ? predicate : plural(predicate)}`,
        cardIds: ids(lacking),
      };
    };
    const guardLabel = def.sketch.labels.guard ?? KIND_LABELS.guard;

    // slot B — one-start, or every-example where the project has no start
    if (rules.start === 'one-start') {
      const starts = uses.filter((c) => c.isStart === true);
      const what = startNameOf(labels['s5.start']);
      out['s5.start'] = {
        pass: starts.length === 1,
        detail: starts.length === 1 ? startSentence(starts[0].text, def.sketch.startSet)
          : uses.length === 0 ? none
          : starts.length === 0 ? `No ${one} is marked as ${what}`
          : `${starts.length} ${many} are marked as ${what} — pick one`,
        cardIds: ids(starts),
      };
    } else {
      out['s5.start'] = everyHas(examples, labels['s5.start'], 'has an example');
    }

    // slot C — every-example, every-guard or some-guard
    if (rules.real === 'every-guard') {
      out['s5.screens-real'] = everyHas(guards, labels['s5.screens-real'], `says what happens when it ${guardLabel.replace(/ when$/, '')}`);
    } else if (rules.real === 'some-guard') {
      out['s5.screens-real'] = {
        pass: guards.length >= 1,
        detail: guards.length >= 1 ? `${N(guards.length, 'thing')} named that ${guardLabel}` : `Nothing named yet that ${guardLabel}`,
        cardIds: ids(guards),
      };
    } else {
      // 'every-example' — and 'three-parts' has no meaning without screens, so it falls back to the same rule
      out['s5.screens-real'] = everyHas(examples, labels['s5.screens-real'], 'has an example');
    }
  }

  // ── Stage 6
  const data = of('data');
  const keeps = def.handoff.dataSaid;
  out['s6.data'] = {
    pass: data.length >= 1,
    detail: data.length >= 1 ? `${N(data.length, 'thing')} ${keeps}` : `Nothing yet about what ${keeps}`,
    cardIds: ids(data),
  };
  const open = openQuestions(s, leafId);
  {
    const onPath = new Set(pathTo(s, leafId).map((b) => b.id));
    let lastChange = 0;
    for (const id in s.cards) {
      const c = s.cards[id];
      if ((!onPath.has(c.branchId) && !isGiven(c)) || c.kind === 'note' || c.inkedSeq === undefined) continue; // never inked → never in the spec
      lastChange = Math.max(lastChange, c.inkedSeq, c.editedSeq ?? 0, c.erasedSeq ?? 0);
    }
    let lastHandoff = 0;
    for (const h of s.handoffs) lastHandoff = Math.max(lastHandoff, h.seq);
    const openAgent = open.filter((q) => q.qSource === 'agent');
    const any = s.handoffs.length > 0;
    const fresh = any && lastHandoff > lastChange;
    const pass = any && (fresh || openAgent.length === 0);
    out['s6.agent-read'] = {
      pass,
      detail: !any ? 'No coding agent has read the spec yet'
        : fresh ? 'A coding agent read the spec after your last change'
        : openAgent.length === 0 ? 'A coding agent has read the spec, and none of its questions are open'
        : `A coding agent read the spec, and ${n(openAgent.length, 'of its questions is', 'of its questions are')} still open`,
      cardIds: ids(openAgent),
    };
  }
  // An empty page earns nothing — and neither does a page that holds only the brief.
  const own = ink.filter((c) => !isGiven(c));
  out['s6.no-open-questions'] = {
    pass: open.length === 0 && features.length > 0 && own.length > 0,
    detail: features.length === 0 ? `Nothing to ask about yet — there are no ${fMany} on the page`
      : own.length === 0 ? 'Nothing of your own on the page yet'
      : open.length === 0 ? 'No open questions' : `${n(open.length, 'question')} still open`,
    cardIds: ids(open),
  };

  // A check the given marks settle on their own is set aside: shown, passed, worth nothing (CLAUDE.md §4.5).
  const aside = new Set(givenCheckIds(Object.values(s.cards).filter(isGiven)));
  return CHECKS.map((c) => {
    const label = checkLabel(c.id, project) ?? c.label;
    if (aside.has(c.id)) {
      return { id: c.id, stage: c.stage, label, pass: true, detail: 'Given with the assignment', points: 0, given: true };
    }
    const o = out[c.id];
    const r: CheckResult = {
      id: c.id, stage: c.stage, label, pass: o.pass, detail: o.detail,
      points: settings?.points?.[c.id] ?? c.defaultPoints,
    };
    if (o.cardIds && o.cardIds.length) r.cardIds = o.cardIds;
    return r;
  });
}

/** Highest stage with any ink of the student's own in this view (1 if the sheet holds nothing but the brief). */
export function stageReached(s: TreeState, leafId: string): StageId {
  let top: StageId = 1;
  for (const c of inkInView(s, leafId)) if (!isGiven(c) && c.stage > top) top = c.stage;
  return top;
}
