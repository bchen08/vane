/**
 * Grove exports. Every bundle is compiled from the Spec (ink on the living line) and carries its
 * provenance with it: DECISIONS.md, grove-provenance.json and AGENTS.md.
 *
 * DECISIONS.md and grove-provenance.json ship beside the spec to coding agents. They say whose each
 * line was and what the pencil did for it; they do not carry the ladder of help or the defence —
 * how often a student asked for help and how they did in person is for the student and the
 * instructor (the `record` export), not for whoever builds the thing.
 */
import { BUILDER, HELPER } from '../names';
import type { Assignment, ExportTarget, FileMap, GroveEvent, ProjectType, ReadReason, Spec, Summary, TreeState } from '../types';
import { compileSpec, specLines } from '../spec';
import { decisions, moveLabel, moveOf, summarize, whoseOf } from '../ledger';
import { KIND_LABELS, featureWords, projectDef, specHeading } from '../stages';
import type { SpecSection } from '../stages';
import { givenCards } from '../view';
import { sketchFileName, speckitFiles } from './speckit';
import { kiroFiles } from './kiro';
import { figmaFiles } from './figma';
import { markdownFiles } from './markdown';
import { recordFiles } from './record';

export { speckitFiles, kiroFiles, figmaFiles, markdownFiles, recordFiles };

const STAGE_NAMES = ['', 'Notice', 'Frame', 'Approaches', 'Shape', 'Sketch', 'Hand off'];
const KIND_NAMES: Record<string, string> = {
  observation: 'Noticed', person: 'Who it is for', today: 'How they cope today', signal: 'Better when',
  problem: 'Problem', approach: 'Approach', tradeoff: 'Cost accepted', feature: 'Feature', done: 'Done when',
  cut: 'Left out on purpose', screen: 'Screen', data: 'What it remembers', rule: 'Rule', answer: 'Answer',
  prune: 'Cut a branch', regraft: 'Brought a branch back',
};
const WHOSE: Record<string, string> = {
  student: 'mine', reworded: 'AI proposed, I rewrote', ai: 'taken from the AI', given: 'given with the assignment',
};
const one = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').trim();
const capFirst = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const lowerFirst = (t: string) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** Kinds whose name in the decision record is the heading of their section of the spec, where a project has its own. */
const SECTION_OF: Record<string, SpecSection> = { person: 'people', today: 'today', signal: 'signals', cut: 'outOfScope' };
/**
 * What a kind of mark is called in the decision record, in the project's words ("Command", "Fails when" —
 * and on a coding problem "Step", "Worked by hand", "Right when", "Not handling", "Case", "Should give", "Would catch").
 */
function kindName(kind: string, project: ProjectType): string {
  const p = projectDef(project);
  if (kind === 'use') return capFirst(p.sketch.one);
  if (kind === 'example' || kind === 'guard') return capFirst(p.sketch.labels[kind] ?? KIND_LABELS[kind]);
  if (kind === 'data' && p.id !== 'app') return specHeading('data', p.id);
  // a project that words the earlier pages its own way
  if (p.words) {
    if (kind === 'feature') return capFirst(featureWords(p.id).one);
    const section = SECTION_OF[kind];
    if (section && p.words.spec?.[section]) return specHeading(section, p.id);
  }
  return KIND_NAMES[kind] ?? kind;
}

export function decisionsMarkdown(s: TreeState, events: GroveEvent[]): string {
  const ds = decisions(s);
  const summary = summarize(s, events, { voice: 'author' });
  const project: ProjectType = s.project ?? 'app';
  const fMany = featureWords(project).many;
  const given = givenCards(s);
  const out: string[] = [
    `# Decisions — ${s.title || 'Untitled'}`, '',
    `Project type: ${lowerFirst(projectDef(project).name)}.`, '',
    summary.sentence, '',
    'Every decision on the living line of the tree, in the order it was made, and whose it was at the moment it went into ink:',
    '**mine** (the author wrote it), **AI proposed, I rewrote** (pencilled by the AI, reworded by the author, then inked), or **taken from the AI** (inked as the AI wrote it).', '',
  ];
  // "The AI" covers three different things. Where a decision began in pencil, say which one it was.
  if (ds.some((d) => d.move)) {
    out.push(
      `Where a decision began in pencil, **What ${HELPER.the} did** says how it began: ${HELPER.the} sketched from the author's ${fMany}, or it gave one starting idea the author had asked for. A starting idea also carries the author's reason for taking it. Here "${HELPER.the}" is the AI helper inside Grove, which drafts in pencil when the author asks — not ${BUILDER.the} reading this file.`, '',
    );
  }
  // The brief is not a decision: it is listed apart, so nothing given is ever read as the author's choice.
  if (given.length) {
    out.push(
      '## Given with the assignment', '',
      `${given.length === 1 ? 'This mark' : `These ${given.length} marks`} came printed on the sheet. The author did not write ${given.length === 1 ? 'it' : 'them'} and could not change ${given.length === 1 ? 'it' : 'them'}. ${given.length === 1 ? 'It is' : 'They are'} part of the spec, and not among the decisions below.`, '',
      ...given.map((c) => `- ${kindName(c.kind, project)} (stage ${c.stage}, ${STAGE_NAMES[c.stage] ?? ''}): ${one(c.text)}`), '',
    );
  }
  out.push('## Decisions', '');
  if (ds.length === 0) out.push('No decisions on the page yet.', '');
  ds.forEach((d, i) => {
    const n = String(i + 1).padStart(3, '0');
    const card = s.cards?.[d.id];
    let text = one(d.text);
    if (d.kind === 'answer' && card?.parentId && s.cards[card.parentId]?.state === 'ink') {
      text = `${text} (in answer to: “${one(s.cards[card.parentId].text)}”)`;
    }
    // What the author wrote under a given mark is theirs; say what it hangs from.
    const parent = card?.parentId ? s.cards[card.parentId] : undefined;
    if (d.kind !== 'answer' && parent && parent.origin === 'instructor') {
      text = `${text} (under the given ${kindName(parent.kind, project).toLowerCase()}: “${one(parent.text)}”)`;
    } else if ((d.kind === 'example' || d.kind === 'guard') && parent && parent.state === 'ink') {
      text = `${text} (under the ${kindName(parent.kind, project).toLowerCase()}: “${one(parent.text)}”)`;
    }
    if (d.kind === 'prune') text = `Cut “${one(d.text)}”`;
    if (d.kind === 'regraft') text = `Brought back “${one(d.text)}”`;
    out.push(`### D-${n}: ${text}`, '');
    out.push(`- Kind: ${kindName(d.kind, project)} (stage ${d.stage}, ${STAGE_NAMES[d.stage] ?? ''})`);
    out.push(`- Whose: ${WHOSE[d.whose] ?? d.whose}`);
    const did = moveLabel(d, 'author', project);
    if (did) out.push(`- What ${HELPER.the} did: ${did}`);
    if (d.move === 'starter') out.push(`- Why it was taken, in the author's words: ${one(d.inkReason ?? '') || '(none given)'}`);
    out.push(`- Decided: ${d.at}`);
    if (d.reason !== undefined) out.push(`- Reason: ${one(d.reason) || '(none given)'}`);
    out.push('');
  });
  out.push('## Dropped alternatives', '');
  const order = s.branchOrder ?? Object.keys(s.branches ?? {});
  const cut = order.map((id) => s.branches[id]).filter((b) => b && b.status === 'pruned');
  if (cut.length === 0) out.push('No approach was dropped.', '');
  for (const b of cut) {
    out.push(`### ${one(b.name)}`, '');
    out.push(`- Cut at stage ${b.fromStage} (${STAGE_NAMES[b.fromStage] ?? ''})${b.prunedAt ? ` on ${b.prunedAt}` : ''}`);
    out.push(`- Reason, in the author's words: ${one(b.pruneReason ?? '') || '(none given)'}`);
    out.push('- Nothing from this branch is in the spec. Do not build it.', '');
  }
  return out.join('\n');
}

/**
 * The summary as it ships beside a spec: the decisions and what the pencil did. The ladder of help and
 * the defence are left out — they are in the record export, which is for people. So is how many marks were
 * said aloud: a spoken line is a line like any other, and nothing downstream should read it differently.
 */
function shippedSummary(summary: Summary): Omit<Summary, 'help' | 'defence' | 'spoken'> {
  const { help, defence, spoken, ...rest } = summary;
  void help; void defence; void spoken;
  return rest;
}

export function provenanceJson(s: TreeState, events: GroveEvent[], spec: Spec): string {
  const headHash = events?.length ? events[events.length - 1].hash : (s.headHash ?? '');
  const lines = specLines(spec).map((l) => {
    const c = s.cards?.[l.cardId];
    // What the pencil did, for a line that began with the AI: the move, the sentence the ledger uses for it,
    // and — for a starting idea — whether the author already had one of their own, and why they took it.
    const move = c ? moveOf(c) : undefined;
    return {
      cardId: l.cardId, kind: c?.kind ?? 'note', text: l.text,
      whose: c ? (c.aiRole === 'agent' ? 'agent' : whoseOf(c)) : 'student',
      ...(c && move ? { move, moveLabel: moveLabel(c, 'author', s.project) } : {}),
      ...(c && move === 'starter' ? { hadOwn: !!c.hadOwn, inkReason: c.inkReason ?? '' } : {}),
      inkedAt: c?.inkedAt ?? c?.createdAt ?? null,
    };
  });
  return JSON.stringify({
    treeId: s.treeId, title: s.title, project: spec.project ?? s.project ?? 'app',
    headHash, eventCount: events?.length ?? s.seq ?? 0,
    summary: shippedSummary(summarize(s, events, { voice: 'author' })), lines,
  }, null, 2) + '\n';
}

export function agentsMarkdown(spec: Spec, target: ExportTarget): string {
  const app = (spec.project ?? 'app') === 'app';
  const def = projectDef(spec.project);
  const sketch = def.sketch;
  const fMany = featureWords(def.id).many;
  // A coding problem is one function, and its cases are its tests: say so plainly, and only there.
  const solving = def.id === 'problem';
  const anyGiven = specLines(spec).some((l) => l.given);
  const where: Record<ExportTarget, string> = {
    speckit: `\`specs/001-${spec.slug}/spec.md\` (with \`${sketchFileName(spec)}\` beside it and \`.specify/memory/constitution.md\`)`,
    kiro: `\`.kiro/specs/${spec.slug}/requirements.md\`, \`design.md\` and \`tasks.md\``,
    figma: app ? '`grove-figma/SPEC.md` and the frames in `grove-figma/wireframes/`'
      : '`grove-figma/SPEC.md` (this project has no screens, so there are no frames)',
    markdown: '`SPEC.md`',
    record: '`record/RECORD.md` (this bundle is the process record for a person to read; it is not a spec, so do not build from it)',
  };
  return [
    `# AGENTS.md — ${spec.title}`, '',
    'You are a coding agent working from a spec that a person grew in Grove. Read this before you write any code.', '',
    '## What to build', '',
    `- The spec is ${where[target]}.`,
    ...(solving ? [
      `- Build only what the spec says: one function that solves the problem the way its approach and its ${fMany} say. Do not add ${fMany}, parameters, options or behaviour it does not name, and do not swap in a different algorithm.`,
      `- Every ${sketch.one} in the spec, with what it should give, is a test the code must pass. Write each one as a test before you write the function: call it with the input the ${sketch.one} names and check that it gives back exactly what is written under "${capFirst(sketch.labels.example ?? KIND_LABELS.example)}". The work is not finished until every one of them passes.`,
      `- What a ${sketch.one} says under "${capFirst(sketch.labels.guard ?? KIND_LABELS.guard)}" is the mistake that test is there to catch. Do not make it.`,
      `- A ${sketch.one} with nothing under "${capFirst(sketch.labels.example ?? KIND_LABELS.example)}" is a question to ask, not a blank to fill in.`,
      `- Anything listed under "${specHeading('outOfScope', def.id)}" or "Out of scope" stays out, even if it looks easy.`,
    ] : [
      `- Build only what the spec says. Do not add features, ${sketch.many}, settings or data it does not name.`,
      '- Anything listed under "Not doing" or "Out of scope" stays out, even if it looks easy.',
    ]),
    '- `DECISIONS.md` lists approaches that were dropped and why. Do not bring them back.', '',
    '## If anything is ambiguous, do NOT guess. Ask.', '',
    'A wrong guess costs more than a question. Whenever you would have to assume something the spec does not say (a missing "done when", an unclear rule, a `[NEEDS CLARIFICATION]` marker, two readings of one sentence), ask the author through the Grove channel and wait for the answer.', '',
    'With MCP: call the tool `grove_ask_question` with your question.', '',
    'Without MCP:', '',
    '```sh',
    "curl -X POST $GROVE_URL/agent/$GROVE_TOKEN/questions -H 'content-type: application/json' -d '{\"question\":\"…\"}'",
    '```', '',
    'Then read the answers:', '',
    '```sh',
    'curl $GROVE_URL/agent/$GROVE_TOKEN/answers',
    '```', '',
    'The response lists `answered` (id, question, answer) and `open` (id, question). Ask one clear question at a time, say which part of the spec it is about, and do not build the unclear part until its answer arrives. The latest spec is always at `$GROVE_URL/agent/$GROVE_TOKEN/spec`.', '',
    '## Provenance', '',
    '`grove-provenance.json` records, for every line of the spec, whether the author wrote it, reworded an AI proposal, or took it from the AI as written — and, for a line that began with the AI, what the AI did: wrote down the author\'s own words, sketched from their ' + fMany + ', or gave a starting idea they asked for. It is for people; it does not change what you build.', '',
    ...(anyGiven ? ['Some lines came with the assignment rather than from the author (`given` in the provenance file, listed under "Given with the assignment" in `DECISIONS.md`). They are part of the spec: build them like any other line.', ''] : []),
  ].join('\n');
}

/** `o.read` — why the sheet is on its class's read list (§4.10), when it is. Only the `record` export says so. */
export function exportFiles(
  target: ExportTarget, s: TreeState, events: GroveEvent[], assignment?: Assignment, o?: { read?: ReadReason | null },
): FileMap {
  const evs = [...(events ?? [])].sort((a, b) => a.seq - b.seq);
  const spec = compileSpec(s);
  let files: FileMap;
  switch (target) {
    case 'speckit': files = speckitFiles(spec, s, evs); break;
    case 'kiro': files = kiroFiles(spec); break;
    case 'figma': files = figmaFiles(spec); break;
    case 'record': files = recordFiles(s, evs, assignment, o); break;
    case 'markdown':
    default: files = markdownFiles(spec); break;
  }
  return {
    ...files,
    'DECISIONS.md': decisionsMarkdown(s, evs),
    'grove-provenance.json': provenanceJson(s, evs, spec),
    'AGENTS.md': agentsMarkdown(spec, target),
  };
}
