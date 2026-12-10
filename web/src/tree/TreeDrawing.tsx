/**
 * The tree, as a clean diagram growing up. Stage 1 at the bottom, stage 6 at the top, six faint rungs.
 * The living line is the accent colour; other living branches are bark; a cut branch is dashed in the cut
 * colour and ends in a short bar. A way other than the one being read carries its name beside its end (a cut
 * one struck through); why it was cut is in its title, and on the page. A small dot sits where a branch holds
 * ink of the student's own on a stage: marks given with the assignment are not the student's growth and add
 * no dots and no height.
 * Store-free: give it a TreeState (live or replayed) and it draws.
 */
import { useMemo, type KeyboardEvent } from 'react';
import type { Branch, ProjectType, StageId, TreeState } from '../../../shared/types';
import { STAGE_IDS } from '../../../shared/types';
import { stageDef } from '../../../shared/stages';
import { isCut, pathTo } from '../../../shared/view';
import { layoutTree, xAtY, type BranchGeom, type Pt, type TreeLayout } from './layout';
import './tree.css';

const FALLBACK_NAMES = ['Notice', 'Frame', 'Approaches', 'Shape', 'Sketch', 'Hand off'];
/** The rung's title, as the tree's project words it. */
function stageName(n: StageId, project: ProjectType | undefined): string {
  return stageDef(n, project ?? 'app')?.name ?? FALLBACK_NAMES[n - 1];
}

/** Estimated width of one character of a label, in px (labels are set at --size-label). */
const CH = 6.4;
/** …and of the label of the branch being read, which is set heavier. */
const CH_BOLD = 6.9;
const LINE = 14;
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1)).trimEnd()}…` : s);
const onKey = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
};

interface Dot { stage: StageId; x: number; y: number }
interface Model {
  L: TreeLayout;
  order: string[];
  lineIds: Set<string>;
  cut: Set<string>;
  dots: Record<string, Dot[]>;
}

function buildModel(state: TreeState, W: number, H: number, compact: boolean): Model {
  const order = state.branchOrder.filter((id) => state.branches[id]);
  const top: Record<string, number> = {};
  const inked: Record<string, Set<StageId>> = {};
  for (const c of Object.values(state.cards)) {
    // how far a branch has grown is the student's doing: what came with the assignment does not count
    if (c.state === 'erased' || c.origin === 'instructor') continue;
    top[c.branchId] = Math.max(top[c.branchId] ?? 0, c.stage);
    if (c.state === 'ink') (inked[c.branchId] ??= new Set()).add(c.stage);
  }
  const L = layoutTree(
    order.map((id) => {
      const b = state.branches[id];
      return { id, parentId: b.parentId, fromStage: b.fromStage, topStage: top[id] };
    }),
    {
      width: W, height: H,
      padLeft: compact ? 20 : 28, padRight: compact ? 10 : 14, padTop: 8, padBottom: 8,
      maxSlot: compact ? 30 : 48,
    },
  );
  const cut = new Set(order.filter((id) => isCut(state, id)));
  const line: Branch[] = state.branches[state.tip] ? pathTo(state, state.tip) : [];
  const lineIds = new Set(line.map((b) => b.id));

  // a dot on the rung of every stage where the branch itself holds ink
  const dots: Record<string, Dot[]> = {};
  for (const id of order) {
    const g = L.geoms[id];
    const stages = inked[id];
    if (!g || !stages) continue;
    dots[id] = [...stages].sort((a, b) => a - b).map((stage) => {
      const y = Math.max(g.end.y, Math.min(g.start.y, L.yMid(stage)));
      return { stage, x: xAtY(g, y), y };
    });
  }
  return { L, order, lineIds, cut, dots };
}

interface Box { x0: number; y0: number; x1: number; y1: number }
interface Placed { x: number; y: number; anchor: 'start' | 'end'; text: string }

export function TreeDrawing(p: {
  state: TreeState;
  selectedId?: string;
  onSelect?: (branchId: string) => void;
  height?: number;
  compact?: boolean;
  atStage?: StageId;
  /** Optional extras (additive to the §7.4 contract): drawing width, and making the rung numbers turn pages. */
  width?: number;
  onStage?: (stage: StageId) => void;
}) {
  const { state, selectedId, onSelect, compact = false, atStage, onStage } = p;
  const H = Math.max(96, Math.round(p.height ?? 264));
  const W = Math.max(80, Math.round(p.width ?? (compact ? 150 : 208)));
  const { L, order, lineIds, cut, dots } = useMemo(() => buildModel(state, W, H, compact), [state, W, H, compact]);

  const selPath = useMemo(() => {
    const ids = new Set<string>();
    if (selectedId && state.branches[selectedId]) for (const b of pathTo(state, selectedId)) ids.add(b.id);
    return ids;
  }, [state, selectedId]);

  /** Where a cut is marked: the end of a cut leaf, or a little way up a cut branch that had grown on. */
  const cutPoint = (g: BranchGeom): Pt => {
    if (g.isLeaf) return g.end;
    const y = Math.max(g.end.y, g.start.y - L.rung * 0.55);
    return { x: xAtY(g, y), y };
  };

  // ── labels: beside (or over) the end of every way but the living line's own leaf, its name — whoever shows
  //    the tree says which branch you are on. A label keeps clear of the branches, the rung numbers and other
  //    labels, and is shortened to the room there is.
  const placed: Box[] = [];
  const room = (x: number, y0: number, y1: number, dir: 1 | -1): number => {
    let free = dir > 0 ? W - 2 - x : x - (L.padLeft - 4);
    const probe = [y0, (y0 + y1) / 2, y1];
    for (const id of order) {
      const g = L.geoms[id];
      if (!g || g.end.y - 5 > y1 || g.start.y < y0) continue;
      for (const y of probe) {
        if (y < g.end.y - 5 || y > g.start.y + 0.5) continue; // 5: the ring or bar at a branch's end
        const gx = xAtY(g, Math.max(y, g.end.y));
        if (dir > 0 && gx > x + 1.5) free = Math.min(free, gx - x - 9);
        if (dir < 0 && gx < x - 1.5) free = Math.min(free, x - gx - 9);
      }
    }
    for (const b of placed) {
      if (b.y1 - 1.5 < y0 || b.y0 + 1.5 > y1) continue;
      if (dir > 0 && b.x1 > x) free = Math.min(free, b.x0 - x - 4);
      if (dir < 0 && b.x0 < x) free = Math.min(free, x - b.x1 - 4);
    }
    return Math.max(0, free);
  };
  const place = (at: Pt, text: string, gap: number, over: boolean, ch: number): Placed | null => {
    const want = text.length * ch;
    const half = LINE / 2;
    const outward: 1 | -1 = at.x >= L.cx ? 1 : -1;
    type Cand = { x0: number; y: number; w: number; anchor: 'start' | 'end' };
    const cands: Cand[] = [];
    // beside the end, outward first
    for (const dir of [outward, -outward] as (1 | -1)[]) {
      const x = at.x + dir * gap;
      const w = Math.min(want, room(x, at.y - half, at.y + half, dir));
      cands.push({ x0: dir > 0 ? x : x - w, y: at.y + 4, w, anchor: dir > 0 ? 'start' : 'end' });
    }
    // over the end: nothing grows there, so the words may run either way from it
    if (over) {
      const base = at.y - 10;
      const left = room(at.x, base - 10, base + 3, -1), right = room(at.x, base - 10, base + 3, 1);
      const w = Math.min(want, left + right);
      cands.push({ x0: Math.max(at.x - left, Math.min(at.x - w / 2, at.x + right - w)), y: base, w, anchor: 'start' });
    }

    const best = cands.find((c) => c.w >= want) ?? cands.reduce((a, c) => (c.w > a.w ? c : a));
    const chars = Math.floor(best.w / ch + 0.01);
    if (chars < Math.min(5, text.length)) return null;
    placed.push({ x0: best.x0, y0: best.y - 10, x1: best.x0 + best.w, y1: best.y + 3 });
    return { x: best.anchor === 'start' ? best.x0 : best.x0 + best.w, y: best.y, anchor: best.anchor, text: short(text, chars) };
  };

  // the branch being read first, then the cuts, then the rest — the ones that matter get the room
  const labels: Record<string, Placed | null> = {};
  if (!compact) {
    const rank = (id: string) => (id === selectedId ? 0 : state.branches[id].status === 'pruned' ? 1 : 2);
    const wanted = order
      .filter((id) => L.geoms[id] && (state.branches[id].status === 'pruned' || (L.geoms[id].isLeaf && !cut.has(id) && id !== state.tip)))
      .sort((a, b) => rank(a) - rank(b));
    for (const id of wanted) {
      const b = state.branches[id];
      const g = L.geoms[id];
      labels[id] = b.status === 'pruned'
        ? place(cutPoint(g), b.name || 'Unnamed', 11, g.isLeaf, selPath.has(id) ? CH_BOLD : CH)
        : place(g.end, b.name || 'Unnamed', 9, true, CH);
    }
  }

  const renderBranch = (id: string) => {
    const b = state.branches[id];
    const g: BranchGeom | undefined = L.geoms[id];
    if (!g) return null;
    const isC = cut.has(id);
    const pruned = b.status === 'pruned';
    const onLine = lineIds.has(id) && !isC;
    const sel = selPath.has(id);
    const reason = (b.pruneReason ?? '').trim();
    const about = pruned
      ? `${b.name}, cut: ${reason || 'no reason was written'}`
      : `${b.name}, ${isC ? 'on a cut branch' : onLine ? 'the living line' : 'living'}`;
    const act = onSelect
      ? {
          role: 'button', tabIndex: 0, 'aria-label': `Branch ${about}`, 'aria-pressed': selectedId === id,
          onClick: () => onSelect(id), onKeyDown: onKey(() => onSelect(id)),
        }
      : { role: 'img', 'aria-label': `Branch ${about}` };
    const c = pruned ? cutPoint(g) : null;
    const label = labels[id];
    return (
      <g key={id} className={`t-branch${isC ? ' is-cut' : onLine ? ' is-line' : ' is-side'}${sel ? ' is-selected' : ''}${onSelect ? ' is-clickable' : ''}`} {...act}>
        <title>{pruned ? `${b.name} — cut: ${reason || 'no reason was written'}` : `${b.name}${isC ? ' — cut' : ''}`}</title>
        <path className="t-halo" d={g.d} />
        <path className="t-focus" d={g.d} />
        <path className="t-focus-gap" d={g.d} />
        <path className="t-stroke" d={g.d} />
        {(dots[id] ?? []).map((d) => <circle key={d.stage} className="t-dot" cx={d.x} cy={d.y} r={compact ? 2.4 : 2.8} />)}
        {c ? (
          <path className="t-cutbar" d={`M${(c.x - 6).toFixed(1)} ${c.y.toFixed(1)} L${(c.x + 6).toFixed(1)} ${c.y.toFixed(1)}`} />
        ) : g.isLeaf && !isC ? (
          <circle className="t-end" cx={g.end.x} cy={g.end.y} r={onLine ? 4 : 3.2} />
        ) : null}
        {label ? (
          <text className={`t-label ${pruned ? 't-label--cut' : 't-label--name'}`} x={label.x} y={label.y} textAnchor={label.anchor} aria-hidden="true">{label.text}</text>
        ) : null}
        <path className="t-hit" d={g.d} />
      </g>
    );
  };

  const cutIds = order.filter((id) => cut.has(id));
  const sideIds = order.filter((id) => !cut.has(id) && !lineIds.has(id));
  const lineOrder = order.filter((id) => lineIds.has(id) && !cut.has(id));
  const numX = compact ? 4 : 6;

  return (
    <svg
      className={`tree-drawing${compact ? ' is-compact' : ''}`}
      viewBox={`0 0 ${W} ${H}`} width={W} height={H}
      role="group" aria-label={`The tree for ${state.title || 'this idea'}`}
    >
      {/* six rungs, one through the middle of each stage */}
      {STAGE_IDS.map((n) => {
        const y = Math.round(L.yMid(n)) + 0.5;
        const on = atStage === n;
        const name = stageName(n, state.project);
        const num = <text className="t-rung-num" x={numX} y={y + 4}>{n}</text>;
        return (
          <g key={n} className={`t-rung${on ? ' is-at' : ''}`}>
            <path className="t-rung-line" d={`M${L.padLeft - 6} ${y} L${W - 2} ${y}`} />
            {onStage ? (
              <g
                className="t-rung-button" role="button" tabIndex={0}
                aria-label={`Turn to stage ${n}, ${name}`} aria-current={on ? 'step' : undefined}
                onClick={() => onStage(n)} onKeyDown={onKey(() => onStage(n))}
              >
                <title>{name}</title>
                <rect className="t-rung-hit" x={0.5} y={y - Math.min(11, L.rung / 2 - 1)} width={Math.max(16, L.padLeft - 9)} height={Math.min(22, L.rung - 2)} rx={4} />
                {num}
              </g>
            ) : (
              <g aria-hidden="true">{num}</g>
            )}
          </g>
        );
      })}

      {/* branches: cut ones underneath, the living line on top */}
      {cutIds.map(renderBranch)}
      {sideIds.map(renderBranch)}
      {lineOrder.map(renderBranch)}
    </svg>
  );
}
