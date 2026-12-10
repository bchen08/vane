import type { Branch, Card, CardKind, HelpRung, MarkState, StageId, TreeState } from './types';

/** Branches from the root down to `leafId` (inclusive). Empty if the branch does not exist. */
export function pathTo(s: TreeState, leafId: string): Branch[] {
  const out: Branch[] = [];
  const seen = new Set<string>();
  let b: Branch | undefined = s.branches[leafId];
  while (b && !seen.has(b.id)) {
    out.unshift(b);
    seen.add(b.id);
    b = b.parentId ? s.branches[b.parentId] : undefined;
  }
  return out;
}

/** The branch on the path root→leaf whose range of stages covers `stage`. */
export function ownerOf(s: TreeState, leafId: string, stage: StageId): Branch {
  const path = pathTo(s, leafId);
  let owner = path[0];
  for (const b of path) if (b.fromStage <= stage) owner = b;
  return owner;
}

/** Direct children in creation order. `null` → the branches that grow from the seed. */
export function childrenOf(s: TreeState, branchId: string | null): Branch[] {
  const out: Branch[] = [];
  for (const id of s.branchOrder) {
    const b = s.branches[id];
    if (b && b.parentId === branchId) out.push(b);
  }
  return out;
}

export function isLeaf(s: TreeState, branchId: string): boolean {
  if (!s.branches[branchId]) return false;
  for (const id of s.branchOrder) if (s.branches[id]?.parentId === branchId) return false;
  return true;
}

/** A branch is cut if it or any ancestor is pruned. */
export function isCut(s: TreeState, branchId: string): boolean {
  return pathTo(s, branchId).some((b) => b.status === 'pruned');
}

/** Leaves in creation order. */
export function leaves(s: TreeState): Branch[] {
  const parents = new Set<string>();
  for (const id of s.branchOrder) {
    const p = s.branches[id]?.parentId;
    if (p) parents.add(p);
  }
  const out: Branch[] = [];
  for (const id of s.branchOrder) {
    const b = s.branches[id];
    if (b && !parents.has(id)) out.push(b);
  }
  return out;
}

export function livingLeaves(s: TreeState): Branch[] {
  return leaves(s).filter((b) => !isCut(s, b.id));
}

/** First living leaf at or under a branch (else the first leaf under it, else the branch itself). */
export function leafUnder(s: TreeState, branchId: string): string {
  const found: Branch[] = [];
  const walk = (id: string, depth: number): void => {
    const kidsOf = childrenOf(s, id);
    if (kidsOf.length === 0 || depth > 64) {
      if (s.branches[id]) found.push(s.branches[id]);
      return;
    }
    for (const k of kidsOf) walk(k.id, depth + 1);
  };
  walk(branchId, 0);
  const living = found.find((b) => !isCut(s, b.id));
  return (living ?? found[0])?.id ?? branchId;
}

const byStageOrder = (a: Card, b: Card): number =>
  a.stage - b.stage || a.order - b.order || a.createdSeq - b.createdSeq || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** A mark given with the assignment (CLAUDE.md §4.5): printed on the sheet, locked, on every branch. */
export function isGiven(c: Pick<Card, 'origin'>): boolean {
  return c.origin === 'instructor';
}

/**
 * Dictated on a record made before 9 Dec 2026: the scribe wrote down what the student said, in pencil, and the
 * student inked it. Nothing writes such a mark now — what is said on a line is a `card.written` — but the old
 * ones replay, and they are the student's own words (CLAUDE.md §4.1).
 */
export function isDictated(c: Pick<Card, 'origin' | 'aiRole'>): boolean {
  return c.origin === 'ai' && c.aiRole === 'scribe';
}

/**
 * The student's own: a mark they typed, pasted or said aloud — and one they dictated on an older record.
 * A given mark is the instructor's; anything else that began in pencil is the agent's proposal.
 */
export function isOwn(c: Pick<Card, 'origin' | 'aiRole'>): boolean {
  return c.origin === 'student' || isDictated(c);
}

/** Every mark given with the assignment, in reading order (they are all ink, and all in every view). */
export function givenCards(s: TreeState): Card[] {
  const out: Card[] = [];
  for (const id in s.cards) if (isGiven(s.cards[id])) out.push(s.cards[id]);
  return out.sort(byStageOrder);
}

/**
 * The marks someone on `leafId` sees: cards owned by every branch on the path root→leaf, plus every
 * mark given with the assignment — those are on every branch, cut ones included, whatever the leaf.
 * Default states: pencil and ink. A card whose parent (recursively) is erased, or is not in this
 * view at all, is left out; a given parent is always in view, so a child hung on a given mark is in
 * view exactly when the child's own branch is on the path. Sorted by stage, then order.
 */
export function cardsInView(
  s: TreeState,
  leafId: string,
  o: { stage?: StageId; states?: MarkState[] } = {},
): Card[] {
  const states = o.states ?? ['pencil', 'ink'];
  const onPath = new Set(pathTo(s, leafId).map((b) => b.id));
  if (onPath.size === 0) return []; // no such leaf, no view
  const here = (c: Card): boolean => isGiven(c) || onPath.has(c.branchId);
  const parentOk = (c: Card, depth: number): boolean => {
    if (!c.parentId) return true;
    const p = s.cards[c.parentId];
    if (!p || p.state === 'erased' || !here(p)) return false;
    return depth > 32 ? true : parentOk(p, depth + 1);
  };
  const out: Card[] = [];
  for (const id in s.cards) {
    const c = s.cards[id];
    if (!here(c)) continue;
    if (o.stage !== undefined && c.stage !== o.stage) continue;
    if (!states.includes(c.state)) continue;
    if (!parentOk(c, 0)) continue;
    out.push(c);
  }
  return out.sort(byStageOrder);
}

/** Ink only — what counts. */
export function inkInView(s: TreeState, leafId: string, stage?: StageId): Card[] {
  return cardsInView(s, leafId, { stage, states: ['ink'] });
}

/**
 * Child cards of a card (default: pencil and ink), in order — on the whole tree, not in one view.
 * Several branches can each hang children on the same given mark, so to list what someone on a
 * leaf sees under a mark use `kidsInView`.
 */
export function kids(s: TreeState, cardId: string, states: MarkState[] = ['pencil', 'ink']): Card[] {
  const out: Card[] = [];
  for (const id in s.cards) {
    const c = s.cards[id];
    if (c.parentId === cardId && states.includes(c.state)) out.push(c);
  }
  return out.sort(byStageOrder);
}

/** Child cards of a card as someone on `leafId` sees them (default: pencil and ink), in order. */
export function kidsInView(s: TreeState, leafId: string, cardId: string, states: MarkState[] = ['pencil', 'ink']): Card[] {
  return cardsInView(s, leafId, { states }).filter((c) => c.parentId === cardId);
}

/** Places where the tree splits: groups of ≥2 branches sharing a parent and a fork stage, lowest stage first. */
export function forks(s: TreeState): { parentId: string | null; atStage: StageId; alternatives: Branch[] }[] {
  const groups = new Map<string, { parentId: string | null; atStage: StageId; alternatives: Branch[] }>();
  for (const id of s.branchOrder) {
    const b = s.branches[id];
    if (!b) continue;
    const key = (b.parentId ?? '') + '\u0000' + b.fromStage;
    let g = groups.get(key);
    if (!g) {
      g = { parentId: b.parentId, atStage: b.fromStage, alternatives: [] };
      groups.set(key, g);
    }
    g.alternatives.push(b);
  }
  // Lowest fork first (stable: creation order within a stage).
  return [...groups.values()].filter((g) => g.alternatives.length >= 2).sort((a, b) => a.atStage - b.atStage);
}

// ───────────────────────── The ladder of help (CLAUDE.md §4.7) ─────────────────────────

/**
 * Does this leaf's view already hold a mark of that kind, on that stage, in ink, that is the student's own —
 * typed, pasted or said aloud? A given mark is the instructor's and an inked pencil mark is the agent's:
 * neither counts.
 */
export function hasOwn(s: TreeState, leafId: string, stage: StageId, kind: CardKind): boolean {
  return inkInView(s, leafId, stage).some((c) => c.kind === kind && isOwn(c));
}

/** How many times help was asked for on a line (a kind on a stage) — at that rung, or at any rung. */
export function helpAsked(s: TreeState, stage: StageId, kind: CardKind, rung?: HelpRung): number {
  let count = 0;
  for (const h of s.help ?? []) {
    if (h.stage === stage && h.kind === kind && (rung === undefined || h.rung === rung)) count += 1;
  }
  return count;
}

/** Ink questions in view that have no ink answer under them. */
export function openQuestions(s: TreeState, leafId: string): Card[] {
  const ink = inkInView(s, leafId);
  const answered = new Set<string>();
  for (const c of ink) if (c.kind === 'answer' && c.parentId) answered.add(c.parentId);
  return ink.filter((c) => c.kind === 'question' && !answered.has(c.id));
}
