import type { Card, CardKind, MarkState, ProjectType, StageDef, StageId, TreeState } from '../../../shared/types';
import { cardsInView, isGiven } from '../../../shared/view';
import {
  CHILD_OF, GIVEN_LABEL, hasFixedDirection, kindLabel, kindPrompt, kindsForStage, stageDef as sharedStageDef,
} from '../../../shared/stages';

export { CHILD_OF, GIVEN_LABEL, isGiven };

export interface MarkNode { card: Card; kids: MarkNode[] }
export interface StageLayout {
  groups: { kind: CardKind; nodes: MarkNode[] }[];
  questions: MarkNode[];
  notes: MarkNode[];
  loose: MarkNode[];
}

/** The project type of a sheet. Trees planted before project types existed are apps. */
export function projectOf(state: { project?: ProjectType } | null | undefined): ProjectType {
  return state?.project ?? 'app';
}

/** Where the text of a use is literally typed (a command, a call, the input of a case) it is set in the mono face. */
export function isTyped(project: ProjectType): boolean {
  return project === 'cli' || project === 'library' || project === 'problem';
}
/** The class that sets a typed use in the mono face, inside the ink voice. */
export const TYPED_CLASS = 'mark-text--typed';
/** The extra class for the text of a mark of this kind on this project, if any. */
export function textClassFor(kind: CardKind, project: ProjectType): string | undefined {
  return kind === 'use' && isTyped(project) ? TYPED_CLASS : undefined;
}

/** What can be written under a mark of this kind, in the order the lines are offered (a use: examples, then guards). */
export function childKindsOf(kind: CardKind): CardKind[] {
  return (Object.keys(CHILD_OF) as CardKind[]).filter((k) => CHILD_OF[k] === kind);
}

/** The opener an empty line of this kind starts with, in the project's words. */
export function promptFor(kind: CardKind, project: ProjectType = 'app'): string {
  return kindPrompt(kind, project) || '…';
}

/** A line under a mark opens the same way as any other line of its kind. */
export function childPromptFor(kind: CardKind, project: ProjectType = 'app'): string {
  return promptFor(kind, project);
}

export function stageDef(stage: StageId, project: ProjectType = 'app', o: { fixedDirection?: boolean } = {}): StageDef {
  return sharedStageDef(stage, project, o);
}

/** A stage as this sheet words it: the project's wording, and stage 3 reworded when the approach was given. */
export function stageDefFor(state: TreeState, stage: StageId): StageDef {
  const fixedDirection = stage === 3 && hasFixedDirection(Object.values(state.cards).filter((c) => c.origin === 'instructor'));
  return sharedStageDef(stage, projectOf(state), { fixedDirection });
}

/**
 * The grey word for a mark, in the project's words: its kind. A group of marks carries it once, above them;
 * a mark under another mark carries it at the start of its own line. An agent's question is signed with the
 * agent's name. Who else wrote a mark is shown, not said: pencil is grey and dashed, given sits on a strip
 * with a lock, an inked AI mark has its tick.
 */
export function labelFor(card: Card, project: ProjectType = 'app'): string {
  if (card.kind === 'question') return card.qSource === 'agent' ? (card.agentName || 'coding agent') : 'question';
  return kindLabel(card.kind, project) || card.kind;
}

/** The one label a group of marks sits under. */
export function groupLabel(kind: CardKind, project: ProjectType = 'app'): string {
  if (kind === 'question') return 'questions';
  if (kind === 'note') return 'notes';
  return kindLabel(kind, project) || kind;
}

/** A leading list marker — "- ", "* ", "•", "1." or "1)" — as it arrives when a list is pasted. */
const LIST_MARKER = /^(?:[-*]\s+|•\s*|\d{1,3}[.)]\s+)/;

/**
 * Lines, plural (CLAUDE.md §3.2 item 20): several lines written or pasted at once are one mark each.
 * Returns the non-empty lines, trimmed. When there is more than one, a leading list marker is taken off each;
 * a single line comes back exactly as it was written (trimmed), marker and all.
 */
export function splitLines(text: string): { text: string; raw: string }[] {
  const raws = text.split(/\r\n|\r|\n/).map((l) => l.trim()).filter(Boolean);
  if (raws.length <= 1) return raws.map((raw) => ({ text: raw, raw }));
  return raws
    .map((raw) => ({ text: raw.replace(LIST_MARKER, '').trim(), raw }))
    .filter((l) => l.text.length > 0);
}

/** Kinds whose empty line takes several lines at once. A screen is a sketch and a note is free writing: each stays one mark. */
export function takesLines(kind: CardKind, parentId?: string): boolean {
  return !parentId && kind !== 'screen' && kind !== 'note';
}

/** Top-level kinds a stage asks for, in order (children such as done-whens hang under their parent). */
export function topKinds(stage: StageId, project: ProjectType = 'app'): CardKind[] {
  return kindsForStage(stage, project).filter((k) => !CHILD_OF[k] && k !== 'question' && k !== 'note');
}

/**
 * One page of the sheet as a tree of marks. Children always come from the view of the leaf being shown
 * (never from the parent alone): several branches can each hang their own children on the same given mark.
 */
export function layoutStage(state: TreeState, leafId: string, stage: StageId, states?: MarkState[]): StageLayout {
  const project = projectOf(state);
  const cards = cardsInView(state, leafId, states ? { stage, states } : { stage });
  const ids = new Set(cards.map((c) => c.id));
  const byParent = new Map<string, Card[]>();
  for (const c of cards) {
    if (c.parentId && ids.has(c.parentId)) {
      const list = byParent.get(c.parentId) ?? [];
      list.push(c);
      byParent.set(c.parentId, list);
    }
  }
  const seen = new Set<string>();
  const node = (card: Card): MarkNode => {
    seen.add(card.id);
    const kidCards = (byParent.get(card.id) ?? []).filter((k) => !seen.has(k.id));
    // the kinds that belong under this mark first, in the order they are asked for (examples before guards);
    // then questions pinned to the mark
    const asked = childKindsOf(card.kind);
    const rank = (k: Card): number => {
      if (k.kind === 'question') return asked.length + 1;
      const i = asked.indexOf(k.kind);
      return i < 0 ? asked.length : i;
    };
    kidCards.sort((a, b) => rank(a) - rank(b) || a.order - b.order);
    return { card, kids: kidCards.map(node) };
  };
  const roots = cards.filter((c) => !(c.parentId && ids.has(c.parentId)));
  const tops = topKinds(stage, project);
  const layout: StageLayout = { groups: tops.map((kind) => ({ kind, nodes: [] })), questions: [], notes: [], loose: [] };
  for (const c of roots) {
    const g = layout.groups.find((x) => x.kind === c.kind);
    if (g) g.nodes.push(node(c));
    else if (c.kind === 'question') layout.questions.push(node(c));
    else if (c.kind === 'note') layout.notes.push(node(c));
    else layout.loose.push(node(c));
  }
  return layout;
}

/**
 * Page six lists the coding agent's questions in the hand-off block, each with its answer line.
 * This is the same page without them — wherever they are pinned — so none is on the page twice.
 */
export function withoutAgentQuestions(l: StageLayout): StageLayout {
  const agentQ = (n: MarkNode) => n.card.kind === 'question' && n.card.qSource === 'agent';
  const strip = (n: MarkNode): MarkNode => ({ ...n, kids: n.kids.filter((k) => !agentQ(k)).map(strip) });
  const all = (ns: MarkNode[]) => ns.filter((n) => !agentQ(n)).map(strip);
  return { groups: l.groups.map((g) => ({ ...g, nodes: all(g.nodes) })), questions: all(l.questions), notes: all(l.notes), loose: all(l.loose) };
}

/** One top-level mark of a page, wherever its kind's group is. */
function topNode(l: StageLayout, id: string): MarkNode | undefined {
  for (const g of l.groups) for (const n of g.nodes) if (n.card.id === id) return n;
  return undefined;
}

/** A page with only the top-level marks `keep` lets through; its own questions, notes and loose marks stay unless `all` is false. */
export function pickMarks(l: StageLayout, keep: (n: MarkNode) => boolean, all = true): StageLayout {
  return {
    groups: l.groups.map((g) => ({ kind: g.kind, nodes: g.nodes.filter(keep) })),
    questions: all ? l.questions : [], notes: all ? l.notes : [], loose: all ? l.loose : [],
  };
}

/**
 * Where ways sit side by side, each column is the same page seen from another leaf — and a given mark is on
 * every one of them. A given mark nothing can be written under is shown once, above the columns; one the
 * student writes under (a given approach's cost, a given feature's "done when") stays in each column, with
 * that way's lines. These are the ids shown once.
 */
export function givenOnce(columns: StageLayout[]): Set<string> {
  const once = new Set<string>();
  if (!columns.length) return once;
  for (const g of columns[0].groups) {
    for (const n of g.nodes) {
      if (!isGiven(n.card) || childKindsOf(n.card.kind).length) continue;
      if (columns.every((c) => (topNode(c, n.card.id)?.kids.length ?? 0) === 0)) once.add(n.card.id);
    }
  }
  return once;
}
