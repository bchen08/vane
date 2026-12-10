/**
 * Grove → Kiro specs (.kiro/specs/<slug>/{requirements,design,tasks}.md + steering). Compiled from ink only.
 */
import type { FileMap, Spec } from '../types';
import { screensMarkdown, usesMarkdown } from '../spec';
import { KIND_LABELS, featureWords, projectDef, specHeading } from '../stages';

const one = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').trim();
const noDot = (t: string) => one(t).replace(/[.。]+$/, '');
function lowerFirst(t: string): string {
  if (/^[A-Z][a-z]/.test(t) && !/^I\b/.test(t)) return t[0].toLowerCase() + t.slice(1);
  return t;
}

const capFirst = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

export function kiroFiles(spec: Spec): FileMap {
  const dir = `.kiro/specs/${spec.slug}`;
  // An app is sketched in screens; every other project in uses (commands, calls, steps, places).
  const app = (spec.project ?? 'app') === 'app';
  const def = projectDef(spec.project);
  const sketch = def.sketch;
  const uses = spec.uses ?? [];
  // What a feature is called here ("step" on a coding problem), and whether this is one: a coding problem is
  // one function, its steps are parts of one way of solving it, and its cases are its tests.
  const { one: fOne, many: fMany } = featureWords(def.id);
  const solving = def.id === 'problem';
  const own = def.words?.spec ?? {};
  const exampleLabel = capFirst(sketch.labels.example ?? KIND_LABELS.example);
  const person = spec.people.length ? lowerFirst(noDot(spec.people[0].text)) : 'person using this';
  const soThat = spec.signals.length ? lowerFirst(noDot(spec.signals[0].text))
    : spec.problem.length ? `this is no longer true: ${lowerFirst(noDot(spec.problem[0].text))}` : 'the problem goes away';

  // requirements.md
  const req: string[] = ['# Requirements Document', '', '## Introduction', ''];
  req.push(spec.problem.length ? spec.problem.map((l) => one(l.text)).join(' ') : `${spec.title}.`);
  if (spec.people.length) req.push('', `${own.people ?? 'Who it is for'}: ${spec.people.map((l) => noDot(l.text)).join('; ')}.`);
  if (spec.today.length) req.push('', `${own.today ?? 'How they cope today'}: ${spec.today.map((l) => noDot(l.text)).join('; ')}.`);
  if (spec.approach.length) req.push('', `Approach: ${spec.approach.map((l) => noDot(l.text)).join('; ')}.`);
  req.push('', '## Requirements', '');
  if (spec.features.length === 0) req.push(`_No ${fMany} are in ink yet._`, '');
  for (const f of spec.features) {
    const title = noDot(f.title.text);
    req.push(`### Requirement ${f.n}`, '');
    // A step is something the solution does, not something a person does with it.
    req.push(solving
      ? `**User Story:** As a ${person}, I want ${def.noun} to take this ${fOne} — “${title}” — so that ${soThat}.`
      : `**User Story:** As a ${person}, I want ${lowerFirst(title)}, so that ${soThat}.`, '');
    req.push('#### Acceptance Criteria', '');
    if (f.doneWhen.length === 0) req.push(`1. [NEEDS CLARIFICATION: no “done when” was written for “${title}”. Ask; do not guess.]`);
    f.doneWhen.forEach((d, i) => req.push(solving
      ? `${i + 1}. WHEN the ${fOne} “${title}” has run THE SYSTEM SHALL ensure that ${lowerFirst(noDot(d.text))}`
      : `${i + 1}. WHEN ${lowerFirst(title)} is used THE SYSTEM SHALL ensure that ${lowerFirst(noDot(d.text))}`));
    req.push('');
  }
  if (spec.rules.length) {
    const n = spec.features.length + 1;
    req.push(`### Requirement ${n}`, '', `**User Story:** As a ${person}, I want the rules of ${app ? 'this app' : def.noun} to hold everywhere, so that I can rely on it.`, '', '#### Acceptance Criteria', '');
    spec.rules.forEach((r, i) => req.push(`${i + 1}. THE SYSTEM SHALL always respect this rule: ${noDot(r.text)}`));
    req.push('');
  }
  // On a coding problem the cases are the tests: one requirement holds them all, one criterion for each
  // thing a case should give. A case that does not say what should come back is a question, not a blank.
  const casesN = spec.features.length + (spec.rules.length ? 1 : 0) + 1;
  const caseCriteria: string[] = [];
  if (solving) {
    for (const u of uses) {
      const name = one(u.name.text);
      if (u.examples.length === 0) caseCriteria.push(`[NEEDS CLARIFICATION: what should come back for the ${sketch.one} “${name}”? Ask; do not guess.]`);
      for (const x of u.examples) caseCriteria.push(`WHEN the function is given the ${sketch.one} “${name}” THE SYSTEM SHALL give exactly: ${one(x.text)}`);
    }
    if (caseCriteria.length) {
      req.push(`### Requirement ${casesN}`, '', `**User Story:** As a ${person}, I want every ${sketch.one} to give exactly what it should, so that I can trust the answer.`, '', '#### Acceptance Criteria', '');
      caseCriteria.forEach((c, i) => req.push(`${i + 1}. ${c}`));
      req.push('');
    }
  }
  if (spec.openQuestions.length) {
    req.push('## Open Questions', '', ...spec.openQuestions.map((q) => `- [NEEDS CLARIFICATION: ${one(q.text)}]`), '');
  }
  if (spec.clarifications.length) {
    req.push('## Clarifications', '', ...spec.clarifications.map((c) => `- Q: ${one(c.q.text)} → A: ${one(c.a.text)}`), '');
  }

  // design.md
  const des: string[] = ['# Design Document', '', '## Overview', ''];
  des.push(spec.approach.length ? spec.approach.map((l) => one(l.text)).join(' ') : `${spec.title}.`);
  if (spec.tradeoffs.length) des.push('', 'Costs accepted with this approach:', '', ...spec.tradeoffs.map((t) => `- ${one(t.text)}`));
  if (spec.outOfScope.length) des.push('', `${own.outOfScope ?? 'Left out on purpose'}:`, '', ...spec.outOfScope.map((t) => `- ${one(t.text)}`));
  des.push('', '## Architecture', '',
    solving
      ? `One function. The way to solve it is the approach above, in the ${fMany} the requirements list: build that, not a different algorithm. Choose the simplest code that does it, constrained by these rules:`
      : 'Left to the agent. The spec does not choose a stack or a structure; choose the simplest that satisfies every requirement, constrained by these rules:', '',
    ...(spec.rules.length ? spec.rules.map((r) => `- ${one(r.text)}`) : ['- No rules were written. Keep it small; ask before adding anything the requirements do not need.']), '');
  des.push('## Components and Interfaces', '', app
    ? (spec.screens.length ? screensMarkdown(spec, { level: 3 }) : '_No screens are in ink yet._')
    : solving ? `One function. The ${sketch.many} to try it on are under Testing Strategy.`
    : (uses.length ? usesMarkdown(spec, { level: 3 }) : `_No ${sketch.many} are in ink yet._`), '');
  des.push('## Data Models', '', ...(spec.data.length ? spec.data.map((d) => `- ${one(d.text)}`)
    : [`_Nothing in ink says what ${def.handoff.dataSaid}._`]), '');
  const guardLabel = sketch.labels.guard ?? KIND_LABELS.guard;
  const cases = uses.flatMap((u) => u.guards.map((g) => `- “${one(u.name.text)}” — ${guardLabel}: ${one(g.text)}`));
  des.push('## Error Handling', '',
    ...(solving
      ? [...(cases.length ? [`The spec says what each ${sketch.one} would catch — the mistake that test is there to find:`, '', ...cases, ''] : []),
        'Where the spec does not say what to give back — when there is no answer, or the input is outside the stated limits — ask through the Grove channel (see AGENTS.md) rather than inventing it.']
      : cases.length
      ? ['The spec names these cases:', '', ...cases, '', 'Anywhere else that behaviour on failure is not stated, ask through the Grove channel (see AGENTS.md) rather than inventing it.']
      : ['The spec names no error cases beyond its rules. Where behaviour on failure is not stated, ask through the Grove channel (see AGENTS.md) rather than inventing it.']),
    ...(spec.openQuestions.length ? ['', 'Still open:', '', ...spec.openQuestions.map((q) => `- ${one(q.text)}`)] : []), '');
  des.push('## Testing Strategy', '');
  if (solving) {
    des.push(
      `Each ${sketch.one} is a test the code must pass: for the input it names, the function must give exactly what is written under “${exampleLabel}”. Write these tests first. The work is finished when every one of them passes:`, '',
      uses.length ? usesMarkdown(spec, { level: 3 }) : `_No ${sketch.many} are in ink yet._`, '',
      `Each “done when” is a check on one ${fOne} as well:`, '');
  } else {
    des.push('Each “done when” is a test. The work is finished when all of these hold:', '');
  }
  let any = false;
  for (const f of spec.features) for (const d of f.doneWhen) { any = true; des.push(`- [${f.n}] ${noDot(f.title.text)}: ${one(d.text)}`); }
  if (!any) des.push('- _No “done when” is in ink yet._');
  des.push('');

  // tasks.md
  const tasks: string[] = ['# Implementation Plan', ''];
  if (spec.features.length === 0) tasks.push(`_No ${fMany} are in ink yet._`);
  for (const f of spec.features) {
    tasks.push(`- [ ] ${f.n}. ${noDot(f.title.text)}`);
    f.doneWhen.forEach((d) => tasks.push(`  - ${one(d.text)}`));
    if (app && f.screenIds.length) {
      const names = spec.screens.filter((sc) => f.screenIds.includes(sc.id)).map((sc) => one(sc.name.text));
      tasks.push(`  - Shown on: ${names.join(', ')}`);
    }
    if (!app && (f.useIds ?? []).length) {
      const names = uses.filter((u) => f.useIds.includes(u.id)).map((u) => one(u.name.text));
      tasks.push(`  - ${capFirst(names.length === 1 ? sketch.one : sketch.many)}: ${names.join('; ')}`);
    }
    const refs = f.doneWhen.length ? f.doneWhen.map((_, i) => `${f.n}.${i + 1}`).join(', ') : `${f.n}`;
    tasks.push(`  - _Requirements: ${refs}_`);
  }
  if (spec.rules.length) {
    const n = spec.features.length + 1;
    tasks.push(`- [ ] ${n}. Check every rule holds`, ...spec.rules.map((r) => `  - ${one(r.text)}`),
      `  - _Requirements: ${spec.rules.map((_, i) => `${n}.${i + 1}`).join(', ')}_`);
  }
  // The cases, as tests: one task, pointing at the requirement that holds them.
  if (solving && caseCriteria.length) {
    tasks.push(`- [ ] ${casesN}. Write a test for every ${sketch.one}, and make each one pass`);
    for (const u of uses) {
      const name = one(u.name.text);
      if (u.examples.length === 0) tasks.push(`  - “${name}” — nothing is written under “${exampleLabel}”. Ask; do not guess.`);
      for (const x of u.examples) tasks.push(`  - “${name}” — ${exampleLabel.toLowerCase()}: ${one(x.text)}`);
    }
    tasks.push(`  - _Requirements: ${caseCriteria.map((_, i) => `${casesN}.${i + 1}`).join(', ')}_`);
  }
  tasks.push('');

  // steering/product.md
  const product: string[] = ['---', 'inclusion: always', '---', '', `# Product: ${spec.title}`, '', '## Problem', ''];
  product.push(...(spec.problem.length ? spec.problem.map((l) => one(l.text)) : ['_Not written yet._']), '');
  product.push('## People', '', ...(spec.people.length ? spec.people.map((l) => `- ${one(l.text)}`) : ['_Not written yet._']), '');
  if (spec.signals.length) product.push(`## ${specHeading('signals', def.id)}`, '', ...spec.signals.map((l) => `- ${one(l.text)}`), '');
  product.push(`## ${specHeading('outOfScope', def.id)}`, '', ...(spec.outOfScope.length ? spec.outOfScope.map((l) => `- ${one(l.text)}`) : ['_Nothing was left out on purpose._']), '');
  product.push('## Working agreement', '',
    `Build only what the spec says.${solving ? ` Every ${sketch.one} in the spec, with what it should give, is a test the code must pass.` : ''} If something is unclear, ask through the Grove channel in AGENTS.md; do not guess.`, '');

  return {
    [`${dir}/requirements.md`]: req.join('\n'),
    [`${dir}/design.md`]: des.join('\n'),
    [`${dir}/tasks.md`]: tasks.join('\n'),
    '.kiro/steering/product.md': product.join('\n'),
  };
}
