/**
 * A student's tree at miniature size, for a cell of the roster table. The same language as the big drawing,
 * without rungs or words: the living line in the accent colour ending in a dot, other living branches in bark,
 * a cut as a short dashed stub in the cut colour ending in a bar. `size` is its height in px.
 */
import { useMemo } from 'react';
import type { OrchardRow } from '../../../shared/types';
import { layoutTree, stubOf, type Pt } from './layout';
import './tree.css';

type Shape = OrchardRow['shape'];

export function MiniTree(p: { shape: OrchardRow['shape']; size?: number }) {
  const H = Math.max(32, Math.round(p.size ?? 48));
  const W = Math.round(H * 1.25);
  const m = useMemo(() => build(p.shape ?? [], W, H), [p.shape, W, H]);
  const bar = Math.max(3, H * 0.07);

  return (
    <svg className="mini-tree" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img"
      aria-label={`Tree with ${m.living} living ${m.living === 1 ? 'branch' : 'branches'} and ${m.cuts} cut`}>
      <path className="t-ground" d={`M${(m.seed.x - H * 0.2).toFixed(1)} ${m.seed.y + 0.5} L${(m.seed.x + H * 0.2).toFixed(1)} ${m.seed.y + 0.5}`} />
      {m.stubs.map((s) => (
        <g key={s.id} className="t-branch is-cut">
          <path className="t-stroke" d={s.d} />
          <path className="t-cutbar" d={`M${(s.end.x - bar).toFixed(1)} ${s.end.y.toFixed(1)} L${(s.end.x + bar).toFixed(1)} ${s.end.y.toFixed(1)}`} />
        </g>
      ))}
      {m.side.map((b) => (
        <g key={b.id} className="t-branch is-side">
          <path className="t-stroke" d={b.d} />
          {b.leaf ? <circle className="t-tip" cx={b.end.x} cy={b.end.y} r={2} /> : null}
        </g>
      ))}
      {m.line.map((b) => (
        <g key={b.id} className="t-branch is-line">
          <path className="t-stroke" d={b.d} />
          {b.leaf ? <circle className="t-tip" cx={b.end.x} cy={b.end.y} r={2.6} /> : null}
        </g>
      ))}
    </svg>
  );
}

function build(shape: Shape, W: number, H: number) {
  const byId = new Map(shape.map((b) => [b.id, b] as const));
  const isCut = (id: string): boolean => {
    let cur = byId.get(id);
    for (let guard = 0; cur && guard < 64; guard++) {
      if (cur.pruned) return true;
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return false;
  };
  const hasKids = new Set(shape.map((b) => b.parentId).filter((x): x is string => !!x));
  // The skeleton carries ink counts, not stages, so a leaf's height is estimated from how much ink it holds.
  const L = layoutTree(
    shape.map((b) => ({
      id: b.id, parentId: b.parentId, fromStage: b.fromStage,
      topStage: b.ink > 0 ? Math.min(6, b.fromStage + Math.floor((b.ink - 1) / 2)) : 0,
    })),
    { width: W, height: H, padLeft: 6, padRight: 6, padTop: 2, padBottom: 4, maxSlot: Math.max(10, W * 0.26) },
  );

  const stubs: { id: string; d: string; end: Pt }[] = [];
  const side: { id: string; d: string; end: Pt; leaf: boolean }[] = [];
  const line: { id: string; d: string; end: Pt; leaf: boolean }[] = [];
  let living = 0, cuts = 0;

  for (const b of shape) {
    const g = L.geoms[b.id];
    if (!g) continue;
    if (isCut(b.id)) {
      // only the pruned branch itself shows, as a stub; what grew beyond the cut is not drawn
      if (b.pruned && !(b.parentId && isCut(b.parentId))) {
        cuts++;
        stubs.push({ id: b.id, ...stubOf(g, Math.max(8, L.rung * 1.1)) });
      }
      continue;
    }
    const leaf = !hasKids.has(b.id);
    if (leaf) living++;
    (b.onLivingLine ? line : side).push({ id: b.id, d: g.d, end: g.end, leaf });
  }
  return { seed: L.seed, stubs, side, line, living, cuts };
}
