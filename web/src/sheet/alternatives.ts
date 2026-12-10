/**
 * Ways (CLAUDE.md §4.9): a way is a branch seen from the stage where it forks. Nothing here is new state —
 * these are readings of the tree, for putting alternatives on the page.
 */
import type { Branch, Card, StageId, TreeState } from '../../../shared/types';
import { cardsInView, forks, isCut, isLeaf, isOwn, leafUnder, livingLeaves, ownerOf, pathTo } from '../../../shared/view';
import { lensNamed } from '../../../shared/stages';

/** What the first branch is called when a sheet is started (`tree.planted`): not a name the student chose. */
const TRUNK = 'trunk';

export interface WaysHere {
  atStage: StageId;
  /** In fork order. */
  alternatives: Branch[];
  /** The alternative the living line runs through, if it runs through this fork. */
  onId: string | null;
}

/** The alternatives that fork at this stage on the line being read — two or more, or there are no columns. */
export function waysAt(state: TreeState, leafId: string, stage: StageId): WaysHere | null {
  if (!state.branches[leafId]) return null;
  let owner: Branch | undefined;
  try { owner = ownerOf(state, leafId, stage); } catch { owner = undefined; }
  if (!owner || owner.fromStage !== stage) return null;
  const fork = forks(state).find((f) => f.atStage === stage && f.alternatives.some((a) => a.id === owner!.id));
  if (!fork || fork.alternatives.length < 2) return null;
  const line = new Set(state.branches[state.tip] ? pathTo(state, state.tip).map((b) => b.id) : []);
  return { atStage: stage, alternatives: fork.alternatives, onId: fork.alternatives.find((a) => line.has(a.id))?.id ?? null };
}

/** The leaf a way is read through: itself when it has not forked again, else its first living leaf. */
export function leafOf(state: TreeState, branchId: string): string {
  return isLeaf(state, branchId) ? branchId : leafUnder(state, branchId);
}

/** The cut that makes a branch a cut branch (nearest the root), or undefined on a living one. */
export function cutOf(state: TreeState, branchId: string): Branch | undefined {
  return state.branches[branchId] ? pathTo(state, branchId).find((b) => b.status === 'pruned') : undefined;
}

/** Could this living branch be cut and still leave a living leaf? (The reducer refuses the last one.) */
export function canCut(state: TreeState, branchId: string): boolean {
  const b = state.branches[branchId];
  if (!b || b.status !== 'living' || isCut(state, branchId)) return false;
  return livingLeaves(state).some((l) => !pathTo(state, l.id).some((x) => x.id === branchId));
}

/** Words a name should not end on, when a clause had to be clipped mid-way. */
const TRAILING = /\s+(?:a|an|the|of|on|in|at|to|for|and|or|with|by|from|that|which|is|are|as)$/i;

/** The first clause of a mark: up to the first of `: , . —`, at most 32 characters, cut at a word. */
export function firstClause(text: string, max = 32): string {
  let t = text.trim().replace(/\s+/g, ' ');
  const stop = t.search(/[:,.—]/);
  if (stop > 0) t = t.slice(0, stop).trim();
  if (t.length > max) {
    const clipped = t.slice(0, max + 1);
    const space = clipped.lastIndexOf(' ');
    t = (space > 8 ? clipped.slice(0, space) : t.slice(0, max)).trim();
    // a clipped clause does not end on "on the"
    for (let i = 0; i < 3 && TRAILING.test(t) && t.replace(TRAILING, '').length > 8; i++) t = t.replace(TRAILING, '');
  }
  return t.replace(/[\s:,.—-]+$/, '');
}

/**
 * When "another way" will split the branch the student is on, the way they already have needs a name:
 * its own, if it has one; else the first clause of the first mark they inked on this stage; else "First way".
 * Undefined when nothing is split (the new way is a sibling of ways already there).
 */
export function splitNameFor(state: TreeState, stage: StageId): string | undefined {
  if (!state.branches[state.tip]) return undefined;
  const owner = ownerOf(state, state.tip, stage);
  if (!owner || owner.fromStage >= stage) return undefined;
  const own = owner.name.trim();
  if (own && own.toLowerCase() !== TRUNK) return own;
  const first = cardsInView(state, state.tip, { stage, states: ['ink'] })
    .find((c: Card) => isOwn(c) && !c.parentId && c.kind !== 'note' && c.kind !== 'question' && c.text.trim());
  return (first && firstClause(first.text)) || 'First way';
}

/** The words a lens opens a way's first approach line with ("A simpler way: …"), while the way keeps the lens's name. */
export function lensOpener(state: TreeState, leafId: string, stage: StageId): string | undefined {
  if (!state.branches[leafId]) return undefined;
  const owner = ownerOf(state, leafId, stage);
  const lens = lensNamed(owner?.name, state.project ?? 'app');
  return lens ? `${lens.opener.trimEnd()} …` : undefined;
}
