/**
 * Grove → GitHub Spec Kit (v1.4.x layout). Everything here is compiled from the Spec, i.e. ink on the living line.
 */
import type { FileMap, GroveEvent, Spec, TreeState } from '../types';
import { screensMarkdown, slugify, specLines, usesMarkdown } from '../spec';
import { KIND_LABELS, featureWords, projectDef, specHeading } from '../stages';

const one = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').trim();
const noDot = (t: string) => one(t).replace(/[.。]+$/, '');
const pad3 = (n: number) => String(n).padStart(3, '0');

const capFirst = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** The file beside spec.md that holds the Sketch page: screens.md on an app, commands.md / calls.md / … elsewhere. */
export function sketchFileName(spec: Spec): string {
  return (spec.project ?? 'app') === 'app' ? 'screens.md' : `${slugify(projectDef(spec.project).sketch.section)}.md`;
}

export function exportDate(s: TreeState, events: GroveEvent[]): string {
  const at = events?.[events.length - 1]?.at ?? s.lastAt ?? s.startedAt ?? '';
  return /^\d{4}-\d{2}-\d{2}/.test(at) ? at.slice(0, 10) : 'undated';
}
function lowerFirst(t: string): string {
  if (/^[A-Z][a-z]/.test(t) && !/^I\b/.test(t)) return t[0].toLowerCase() + t.slice(1);
  return t;
}
function isGwt(t: string): boolean {
  return /\bgiven\b/i.test(t) && /\bwhen\b/i.test(t) && /\bthen\b/i.test(t);
}
function gwt(t: string): string {
  return one(t).replace(/\b(given|when|then)\b/gi, (m) => `**${m[0].toUpperCase()}${m.slice(1).toLowerCase()}**`);
}
function entity(text: string): { name: string; what: string } {
  const t = one(text);
  const m = t.match(/^(.{2,48}?)\s*(?::|—|–| - )\s*(.+)$/);
  if (m) return { name: m[1].trim(), what: m[2].trim() };
  const words = t.split(' ');
  return { name: noDot(words.slice(0, 4).join(' ')), what: t };
}

export function speckitFiles(spec: Spec, s: TreeState, events: GroveEvent[]): FileMap {
  const date = exportDate(s, events);
  const dir = `specs/001-${spec.slug}`;
  const problem = spec.problem.map((l) => one(l.text)).join(' ') || spec.title;
  const who = spec.people.map((l) => noDot(l.text)).join('; ');
  // An app is sketched in screens; every other project in uses (commands, calls, steps, places).
  const app = (spec.project ?? 'app') === 'app';
  const def = projectDef(spec.project);
  const sketch = def.sketch;
  const uses = spec.uses ?? [];
  const sketchFile = sketchFileName(spec);
  // What a feature is called here ("step" on a coding problem), and whether this is one: a coding problem is
  // one function, its steps are parts of one way of solving it, and its cases are its tests.
  const { one: fOne, many: fMany } = featureWords(def.id);
  const solving = def.id === 'problem';
  const exampleLabel = sketch.labels.example ?? KIND_LABELS.example;

  // ── spec.md ──
  const md: string[] = [
    `# Feature Specification: ${spec.title}`, '',
    `**Feature Branch**: \`001-${spec.slug}\``,
    `**Created**: ${date}`,
    `**Status**: Draft`,
    `**Input**: User description: "${problem.replace(/"/g, '\\"')}"`, '',
  ];

  if (spec.clarifications.length) {
    md.push('## Clarifications', '');
    const bySession = new Map<string, string[]>();
    for (const c of spec.clarifications) {
      const card = s.cards?.[c.a.cardId];
      const at = card?.inkedAt ?? card?.createdAt ?? '';
      const day = /^\d{4}-\d{2}-\d{2}/.test(at) ? at.slice(0, 10) : date;
      if (!bySession.has(day)) bySession.set(day, []);
      bySession.get(day)!.push(`- Q: ${one(c.q.text)} → A: ${one(c.a.text)}`);
    }
    for (const day of [...bySession.keys()].sort()) md.push(`### Session ${day}`, '', ...bySession.get(day)!, '');
  }

  md.push('## User Scenarios & Testing *(mandatory)*', '');
  const screenName = new Map(spec.screens.map((sc) => [sc.id, one(sc.name.text)]));
  const useName = new Map(uses.map((u) => [u.id, one(u.name.text)]));
  const frs: string[] = [];
  let fr = 0;
  if (spec.features.length === 0) md.push(`_No ${fMany} are in ink yet._`, '');
  for (const f of spec.features) {
    const title = noDot(f.title.text);
    const on = app
      ? f.screenIds.map((id) => screenName.get(id)).filter(Boolean)
      : (f.useIds ?? []).map((id) => useName.get(id)).filter(Boolean);
    const where = !on.length ? ''
      : app ? ` It shows up on: ${on.join(', ')}.`
      : ` ${capFirst(on.length === 1 ? sketch.one : sketch.many)}: ${on.join('; ')}.`;
    md.push(`### User Story ${f.n} - ${title} (Priority: P${f.n})`, '');
    // A step is not something a person does: it is one part of the function, in the order the author wrote them.
    md.push(solving
      ? `${capFirst(fOne)} ${f.n} of ${spec.features.length} of the solution: ${title}.${where}`
      : `${who ? `For ${who}: ` : ''}${title}.${where}`, '');
    md.push(`**Why this priority**: ${f.n === 1
      ? `It is the first ${fOne} on the sheet and goes straight at the problem${spec.problem.length ? ` (“${noDot(spec.problem[0].text)}”)` : ''}.`
      : `It is ${fOne} ${f.n} of ${spec.features.length}, in the order they were written on the sheet.`}`, '');
    md.push(`**Independent Test**: ${f.doneWhen.length
      ? `Can be checked on its own: ${f.doneWhen.map((d) => noDot(d.text)).join('; ')}.`
      : `[NEEDS CLARIFICATION: no “done when” was written for this ${fOne}]`}`, '');
    md.push('**Acceptance Scenarios**:', '');
    if (f.doneWhen.length === 0) md.push(`1. [NEEDS CLARIFICATION: when is “${title}” done?]`);
    f.doneWhen.forEach((d, i) => {
      md.push(isGwt(d.text)
        ? `${i + 1}. ${gwt(d.text)}`
        : solving
          ? `${i + 1}. **Given** an input within the stated limits, **When** the ${fOne} “${title}” has run, **Then** ${lowerFirst(noDot(d.text))}`
          : `${i + 1}. **Given** ${app ? 'the app is in use' : `${def.noun} is in place`}, **When** ${lowerFirst(title)}, **Then** ${lowerFirst(noDot(d.text))}`);
      frs.push(`- **FR-${pad3(++fr)}**: System MUST ensure that ${lowerFirst(noDot(d.text))}. *(User Story ${f.n})*`);
    });
    if (f.doneWhen.length === 0) frs.push(`- **FR-${pad3(++fr)}**: System MUST support “${title}” [NEEDS CLARIFICATION: no “done when” was written for this ${fOne}]`);
    md.push('', '---', '');
  }
  // On a coding problem every case is a test: what it should give is a requirement in its own right.
  if (solving) {
    for (const u of uses) {
      const name = one(u.name.text);
      if (u.examples.length === 0) frs.push(`- **FR-${pad3(++fr)}**: [NEEDS CLARIFICATION: what should come back for the ${sketch.one} “${name}”?]`);
      for (const x of u.examples) frs.push(`- **FR-${pad3(++fr)}**: Given the ${sketch.one} “${name}”, the function MUST give exactly: ${one(x.text)} *(${capFirst(sketch.one)}; see \`${sketchFile}\`)*`);
    }
  }
  for (const q of spec.openQuestions) frs.push(`- **FR-${pad3(++fr)}**: [NEEDS CLARIFICATION: ${one(q.text)}]`);

  md.push('### Edge Cases', '');
  const guardLabel = sketch.labels.guard ?? KIND_LABELS.guard;
  const edges: string[] = [
    // what the author wrote under each command / call / step / place about it going wrong
    ...uses.flatMap((u) => u.guards.map((g) => `- “${one(u.name.text)}” — ${guardLabel}: ${one(g.text)}`)),
    ...spec.rules.map((r) => `- What happens when “${noDot(r.text)}” would be broken? The rule holds; see the constitution.`),
    ...spec.outOfScope.map((c) => (solving
      ? `- What about “${noDot(c.text)}”? The solution does not handle it, on purpose; do not build it.`
      : `- What happens when someone expects “${noDot(c.text)}”? It was left out on purpose; do not build it.`)),
  ];
  md.push(...(edges.length ? edges : ['- None were written down. If you meet one, ask through the Grove channel (see AGENTS.md) instead of guessing.']), '');

  md.push('## Requirements *(mandatory)*', '', '### Functional Requirements', '');
  md.push(...(frs.length ? frs : [`- [NEEDS CLARIFICATION: no ${fOne} has a “done when” in ink yet]`]), '');

  if (spec.data.length) {
    md.push('### Key Entities *(include if feature involves data)*', '');
    for (const d of spec.data) { const e = entity(d.text); md.push(`- **${e.name}**: ${e.what}`); }
    md.push('');
  }

  md.push('## Success Criteria *(mandatory)*', '', '### Measurable Outcomes', '');
  if (spec.signals.length) spec.signals.forEach((g, i) => md.push(`- **SC-${pad3(i + 1)}**: ${one(g.text)}`));
  else md.push(solving
    ? '- [NEEDS CLARIFICATION: nothing in ink says how you would know an answer is right and fast enough]'
    : '- [NEEDS CLARIFICATION: nothing in ink says how you would know it got better]');
  md.push('');

  md.push('## Assumptions', '');
  const assumptions: string[] = [
    ...spec.approach.map((a) => `- Approach: ${one(a.text)}`),
    ...spec.tradeoffs.map((t) => `- Accepted cost: ${one(t.text)}`),
    ...spec.outOfScope.map((c) => `- Out of scope: ${one(c.text)}`),
    // "Today" is how people get by without this — or, where the project words it so, a small case worked by hand
    ...spec.today.map((t) => `- ${def.words?.spec?.today ? specHeading('today', def.id) : 'Today, without this'}: ${one(t.text)}`),
  ];
  md.push(...(assumptions.length ? assumptions : ['- None written down.']), '');

  // ── constitution.md ──
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
  const principles: { title: string; body: string }[] = [
    ...spec.rules.map((r) => ({ title: noDot(r.text), body: 'A rule written in ink by the author of this spec. It is not negotiable during planning or implementation.' })),
    { title: 'Build only what the spec says', body: 'Nothing is added because it seems useful. Things listed as out of scope stay out.' },
    ...(solving ? [{
      title: `Every ${sketch.one} is a test`,
      body: `Each ${sketch.one} in \`${sketchFile}\` names an input and says exactly what the function should give for it. Each one is a test the code must pass; the work is not finished until all of them do. A ${sketch.one} with nothing under “${capFirst(exampleLabel)}” is a question to ask.`,
    }] : []),
    { title: 'Ask, never guess', body: 'When the spec is ambiguous or silent, stop and ask through the Grove channel described in AGENTS.md. A `[NEEDS CLARIFICATION]` marker is a question to ask, not a blank to fill in.' },
  ];
  const givenLines = specLines(spec).filter((l) => l.given).length;
  const constitution: string[] = [`# ${spec.title} Constitution`, '', '## Core Principles', ''];
  principles.forEach((p, i) => constitution.push(`### ${roman[i] ?? String(i + 1)}. ${p.title}`, '', p.body, ''));
  constitution.push(
    '## How this spec was made', '',
    'This spec was grown in Grove. A student wrote it stage by stage; anything an AI proposed arrived in pencil and counted only once the student inked it.',
    `Only ink on the living line of the tree is in these files (${spec.inkCount} line${spec.inkCount === 1 ? '' : 's'}; ${spec.tickCount} first proposed by an AI${givenLines ? `; ${givenLines} given with the assignment` : ''}). Approaches that were cut are listed in DECISIONS.md with the reason they were cut.`, '',
    '## Governance', '',
    'The spec is the authority. Changes to it are made by its author in Grove and re-exported, not edited here.', '',
    `**Version**: 1.0.0 | **Ratified**: ${date} | **Last Amended**: ${date}`, '',
  );

  // ── screens.md — or, off an app, the file named after what its Sketch page holds ──
  const screens = app
    ? [`# Screens: ${spec.title}`, '',
      spec.screens.length ? screensMarkdown(spec, { level: 2 }) : '_No screens are in ink yet._', ''].join('\n')
    : [`# ${sketch.section}: ${spec.title}`, '',
      ...(solving && uses.length ? [`Each ${sketch.one} below is a test the code must pass: for the input it names, the function must give exactly what is written under “${capFirst(exampleLabel)}”.`, ''] : []),
      uses.length ? usesMarkdown(spec, { level: 2 }) : `_No ${sketch.many} are in ink yet._`, ''].join('\n');

  // ── README.md ──
  const readme = [
    `# ${spec.title} — Spec Kit bundle`, '',
    'Exported from Grove. The feature spec is already written; you start at planning.', '',
    '1. In an empty project folder run `specify init` and pick your coding agent.',
    '2. Copy this bundle over the project (it adds `.specify/memory/constitution.md` and `specs/001-' + spec.slug + '/`).',
    '3. In your agent run `/speckit-plan` (older agents: `/speckit.plan`).',
    '4. Then `/speckit-tasks`, then `/speckit-implement`.', '',
    'Files:', '',
    `- \`${dir}/spec.md\` — the feature specification`,
    `- \`${dir}/${sketchFile}\` — ${app ? 'what someone sees, screen by screen'
      : solving ? `the ${sketch.many} to try it on: what each should give, and the mistake each would catch. Every one is a test`
      : `what it does, ${sketch.one} by ${sketch.one}`}`,
    '- `.specify/memory/constitution.md` — the rules that hold throughout',
    '- `DECISIONS.md` — each decision and whose it was, and the approaches that were dropped',
    '- `AGENTS.md` — how to ask the author a question instead of guessing',
    '- `grove-provenance.json` — where each line came from', '',
  ].join('\n');

  return {
    '.specify/memory/constitution.md': constitution.join('\n'),
    [`${dir}/spec.md`]: md.join('\n').replace(/\n{3,}/g, '\n\n'),
    [`${dir}/${sketchFile}`]: screens,
    'README.md': readme,
  };
}
