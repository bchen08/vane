/**
 * Grove — the spec. Compiled ONLY from ink on the living line (CLAUDE.md §1 invariant 3).
 * Pencil, erased marks, notes and pruned branches never reach it; pruned branches appear
 * only as dropped alternatives (name + the student's reason).
 */
import type { Card, CardKind, ProjectType, Spec, SpecFeature, SpecLine, SpecScreen, SpecUse, TreeState } from './types';
import { cardsInView, isGiven } from './view';
import { canonicalJson } from './canonical';
import { KIND_LABELS, featureWords, isProjectType, projectDef, specHeading } from './stages';

export function slugify(text: string, max = 40): string {
  const ascii = (text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e]/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const cut = ascii.slice(0, max).replace(/-+$/g, '');
  return cut || 'untitled';
}

/** A line of the spec. `given` is only there (and true) when the mark came with the assignment. */
function line(c: Card): SpecLine {
  const l: SpecLine = { text: (c.text ?? '').trim(), cardId: c.id, tick: !!c.tick, reworded: !!c.reworded };
  if (isGiven(c)) l.given = true;
  return l;
}

/** Every line of ink the spec carries, in reading order. */
export function specLines(spec: Spec): SpecLine[] {
  const out: SpecLine[] = [
    ...spec.problem, ...spec.people, ...spec.observations, ...spec.today, ...spec.signals,
    ...spec.approach, ...spec.tradeoffs,
  ];
  for (const f of spec.features) out.push(f.title, ...f.doneWhen);
  out.push(...spec.outOfScope);
  for (const sc of spec.screens ?? []) out.push(sc.name);
  for (const u of spec.uses ?? []) out.push(u.name, ...u.examples, ...u.guards);
  out.push(...spec.data, ...spec.rules);
  for (const c of spec.clarifications) out.push(c.q, c.a);
  out.push(...spec.openQuestions);
  return out;
}

export function compileSpec(s: TreeState, leafId: string = s.tip): Spec {
  const hasLeaf = !!leafId && !!s.branches?.[leafId];
  const ink = (hasLeaf ? cardsInView(s, leafId, { states: ['ink'] }) : []).filter((c) => c.state === 'ink' && c.kind !== 'note');
  const byId = new Map(ink.map((c) => [c.id, c]));
  const of = (k: CardKind) => ink.filter((c) => c.kind === k);
  /** A child mark only counts when the mark it hangs from is itself in ink on this line. */
  const anchored = (c: Card) => !c.parentId || byId.has(c.parentId);
  const lines = (k: CardKind) => of(k).filter(anchored).map(line);

  // An app is sketched in screens; every other project in uses (commands, calls, steps, places). Never both.
  const project = isProjectType(s.project) ? s.project : 'app';
  const hasStart = projectDef(project).sketch.hasStart;
  const featureCards = of('feature');
  const featureIds = new Set(featureCards.map((f) => f.id));
  const screenCards = project === 'app' ? of('screen') : [];
  const useCards = project === 'app' ? [] : of('use');
  const features: SpecFeature[] = featureCards.map((f, i) => ({
    id: f.id, n: i + 1, title: line(f),
    // `ink` is this line's view, so a "done when" another branch hung on a given feature is not here.
    doneWhen: of('done').filter((d) => d.parentId === f.id).map(line),
    screenIds: screenCards.filter((sc) => (sc.shows ?? []).includes(f.id)).map((sc) => sc.id),
    useIds: useCards.filter((u) => (u.shows ?? []).includes(f.id)).map((u) => u.id),
  }));
  const screens: SpecScreen[] = screenCards.map((sc) => ({
    id: sc.id, name: line(sc),
    wire: { device: sc.wire?.device ?? 'phone', els: (sc.wire?.els ?? []).map((e) => ({ id: e.id, type: e.type, label: e.label })) },
    shows: (sc.shows ?? []).filter((id) => featureIds.has(id)),
    isStart: !!sc.isStart,
  }));
  const uses: SpecUse[] = useCards.map((u) => ({
    id: u.id, name: line(u),
    examples: of('example').filter((c) => c.parentId === u.id).map(line),
    guards: of('guard').filter((c) => c.parentId === u.id).map(line),
    shows: (u.shows ?? []).filter((id) => featureIds.has(id)),
    isStart: hasStart && !!u.isStart, // a project with no start never says which one comes first
  }));

  const clarifications: Spec['clarifications'] = [];
  const openQuestions: SpecLine[] = [];
  for (const q of of('question')) {
    const answers = of('answer').filter((a) => a.parentId === q.id)
      .sort((a, b) => (a.inkedSeq ?? a.createdSeq) - (b.inkedSeq ?? b.createdSeq));
    const a = answers[answers.length - 1];
    if (!a) { openQuestions.push(line(q)); continue; }
    const source = q.qSource ?? (q.origin === 'ai' ? (q.aiRole === 'agent' ? 'agent' : 'skeptic') : 'student');
    const askedBy = source === 'agent' ? (q.agentName?.trim() || 'the coding agent') : source === 'skeptic' ? 'the skeptic' : 'you';
    clarifications.push({ q: line(q), a: line(a), askedBy });
  }

  const order = s.branchOrder ?? Object.keys(s.branches ?? {});
  const dropped = order.map((id) => s.branches[id]).filter((b) => b && b.status === 'pruned')
    .map((b) => ({ name: b.name, reason: (b.pruneReason ?? '').trim() }));

  const title = (s.title ?? '').trim() || 'Untitled';
  const spec: Spec = {
    treeId: s.treeId, title, slug: slugify(title), project,
    problem: lines('problem'), people: lines('person'), observations: lines('observation'),
    today: lines('today'), signals: lines('signal'),
    approach: lines('approach'), tradeoffs: lines('tradeoff'),
    features, outOfScope: lines('cut'), screens, uses,
    data: lines('data'), rules: lines('rule'),
    clarifications, openQuestions, dropped,
    inkCount: 0, tickCount: 0,
  };
  const all = specLines(spec);
  spec.inkCount = all.length;
  spec.tickCount = all.filter((l) => l.tick).length;
  return spec;
}

/**
 * Margin mark carried into text exports when ticks are asked for: the tick on a line the AI first
 * proposed, "(given)" on a line that came with the assignment. Without ticks the text is plain.
 */
export function tickMark(l: SpecLine, ticks?: boolean): string {
  if (!ticks) return '';
  if (l.given) return ' (given)';
  if (!l.tick) return '';
  return l.reworded ? ' ‹tick, reworded›' : ' ‹tick›';
}
function oneLine(text: string): string {
  return (text ?? '').replace(/\s*\n\s*/g, ' ').trim();
}
const capFirst = (t: string): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** The Screens section body (no heading), shared by SPEC.md and the exporters. */
export function screensMarkdown(spec: Spec, o: { ticks?: boolean; level?: number } = {}): string {
  const h = '#'.repeat(o.level ?? 3);
  const featureById = new Map(spec.features.map((f) => [f.id, f]));
  const out: string[] = [];
  for (const sc of spec.screens ?? []) {
    out.push(`${h} ${oneLine(sc.name.text)}${sc.isStart ? ' (start)' : ''}${tickMark(sc.name, o.ticks)}`, '');
    out.push(`Device: ${sc.wire.device}${sc.isStart ? ' · This is the first screen someone sees.' : ''}`, '');
    if (sc.wire.els.length === 0) out.push('_No parts drawn on this screen._');
    sc.wire.els.forEach((e, i) => out.push(`${i + 1}. [${e.type}] ${oneLine(e.label)}`.trimEnd()));
    out.push('');
    const shown = sc.shows.map((id) => featureById.get(id)).filter((f): f is SpecFeature => !!f);
    out.push(shown.length
      ? `Shows: ${shown.map((f) => `${f.n}. ${oneLine(f.title.text)}`).join('; ')}`
      : 'Shows: no feature is linked to this screen.');
    out.push('');
  }
  return out.join('\n').trimEnd();
}

/** How the line naming what a use covers begins. A case does not cover a step: it tries it. */
const COVERS: Partial<Record<ProjectType, string>> = { problem: 'Tries' };

/**
 * The body (no heading) of the section a project other than an app has where an app has Screens:
 * its commands, calls, steps, places or cases — each with the features it covers, its examples and
 * what happens when it goes wrong, in the project's own words (`projectDef(spec.project).sketch`).
 * On a coding problem that reads: the case, the steps it tries, what it should give, what it would catch.
 */
export function usesMarkdown(spec: Spec, o: { ticks?: boolean; level?: number } = {}): string {
  const h = '#'.repeat(o.level ?? 3);
  const sketch = projectDef(spec.project).sketch;
  const covers = COVERS[spec.project ?? 'app'] ?? 'Covers';
  const feature = featureWords(spec.project).one;
  const label = (kind: 'example' | 'guard') => sketch.labels[kind] ?? KIND_LABELS[kind];
  const bullets = (ls: SpecLine[]) => ls.map((l) => `- ${oneLine(l.text)}${tickMark(l, o.ticks)}`);
  const featureById = new Map(spec.features.map((f) => [f.id, f]));
  const out: string[] = [];
  for (const u of spec.uses ?? []) {
    const start = u.isStart && sketch.hasStart && sketch.startSet ? ` (${sketch.startSet})` : '';
    out.push(`${h} ${oneLine(u.name.text)}${start}${tickMark(u.name, o.ticks)}`, '');
    const covered = u.shows.map((id) => featureById.get(id)).filter((f): f is SpecFeature => !!f);
    out.push(covered.length
      ? `${covers}: ${covered.map((f) => `${f.n}. ${oneLine(f.title.text)}`).join('; ')}`
      : `${covers}: no ${feature} is linked to this ${sketch.one}.`, '');
    if (u.examples.length) out.push(`${capFirst(label('example'))}:`, '', ...bullets(u.examples), '');
    else out.push(label('example') === 'for example' ? '_No example written yet._' : `_Nothing written yet under “${label('example')}”._`, '');
    if (u.guards.length) out.push(`${capFirst(label('guard'))}:`, '', ...bullets(u.guards), '');
  }
  return out.join('\n').trimEnd();
}

export function specMarkdown(spec: Spec, o: { ticks?: boolean } = {}): string {
  const ticks = !!o.ticks;
  const app = (spec.project ?? 'app') === 'app';
  const def = projectDef(spec.project);
  // the project's own heading for a section: "Features" — or "Steps", on a coding problem
  const heading = (name: Parameters<typeof specHeading>[0]): string => specHeading(name, def.id);
  const uses = spec.uses ?? [];
  const out: string[] = [`# ${spec.title}`, ''];
  const bullets = (ls: SpecLine[]) => ls.map((l) => `- ${oneLine(l.text)}${tickMark(l, ticks)}`);
  const section = (heading: string, ls: SpecLine[]) => {
    if (ls.length === 0) return;
    out.push(`## ${heading}`, '', ...bullets(ls), '');
  };
  if (ticks) {
    const given = specLines(spec).filter((l) => l.given).length;
    out.push(`_${spec.inkCount} line${spec.inkCount === 1 ? '' : 's'} in ink; ${spec.tickCount} carr${spec.tickCount === 1 ? 'ies' : 'y'} a tick (first proposed by the AI, then inked by the student)${given ? `; ${given} came with the assignment (given)` : ''}._`, '');
  }
  if (spec.inkCount === 0) out.push('_Nothing in ink yet._', '');

  if (spec.problem.length === 1) out.push('## Problem', '', `${oneLine(spec.problem[0].text)}${tickMark(spec.problem[0], ticks)}`, '');
  else section('Problem', spec.problem);
  section(heading('people'), spec.people);
  section(heading('observations'), spec.observations);
  section(heading('today'), spec.today);
  section(heading('signals'), spec.signals);

  if (spec.approach.length || spec.tradeoffs.length) {
    out.push('## Approach', '', ...bullets(spec.approach), '');
    if (spec.tradeoffs.length) out.push('Costs we accept:', '', ...bullets(spec.tradeoffs), '');
  }

  if (spec.features.length) {
    out.push(`## ${heading('features')}`, '');
    const screenName = new Map((spec.screens ?? []).map((sc) => [sc.id, oneLine(sc.name.text)]));
    const useName = new Map(uses.map((u) => [u.id, oneLine(u.name.text)]));
    for (const f of spec.features) {
      out.push(`### ${f.n}. ${oneLine(f.title.text)}${tickMark(f.title, ticks)}`, '');
      if (f.doneWhen.length) out.push('Done when:', '', ...bullets(f.doneWhen), '');
      else out.push('_No “done when” written yet._', '');
      if (app) {
        const on = f.screenIds.map((id) => screenName.get(id)).filter(Boolean);
        if (on.length) out.push(`Shown on: ${on.join(', ')}`, '');
      } else {
        const by = (f.useIds ?? []).map((id) => useName.get(id)).filter(Boolean);
        if (by.length) out.push(`${capFirst(by.length === 1 ? def.sketch.one : def.sketch.many)}: ${by.join('; ')}`, '');
      }
    }
  }
  section(heading('outOfScope'), spec.outOfScope);

  if (app) {
    if ((spec.screens ?? []).length) out.push('## Screens', '', screensMarkdown(spec, { ticks, level: 3 }), '');
  } else if (uses.length) {
    out.push(`## ${def.sketch.section}`, '', usesMarkdown(spec, { ticks, level: 3 }), '');
  }
  section(heading('data'), spec.data);
  section('Rules', spec.rules);

  if (spec.clarifications.length) {
    out.push('## Clarifications', '');
    for (const c of spec.clarifications) {
      out.push(`- Q: ${oneLine(c.q.text)}${tickMark(c.q, ticks)} → A: ${oneLine(c.a.text)}${tickMark(c.a, ticks)} _(asked by ${c.askedBy})_`);
    }
    out.push('');
  }
  section('Open questions', spec.openQuestions);

  // Invariant 3: cut branches never reach the agent. `spec.dropped` feeds the decision record
  // (DECISIONS.md) only; it is deliberately not printed here.
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** Stable short hash: djb2 + FNV-1a (32-bit each) over the canonical JSON → 16 hex chars. Pure, sync. */
export function specHash(spec: Spec): string {
  const text = canonicalJson(spec);
  let djb = 5381;
  let fnv = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    djb = ((djb << 5) + djb + ch) | 0;
    fnv ^= ch;
    fnv = Math.imul(fnv, 0x01000193);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return hex(djb) + hex(fnv);
}
