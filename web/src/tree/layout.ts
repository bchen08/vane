/**
 * Pure tree layout. Stage 1 is at the bottom, stage 6 at the top; six evenly spaced bands.
 * yOf(n) is the foot of stage n's band and yMid(n) its middle — where the rung is ruled and where a dot sits.
 * A branch owning [from…end] rises from yOf(from) to yOf(end + 1). Leaves stop short: they reach into the
 * highest stage that holds a card (or half a band, so a new fork shows), which is what makes the tree
 * visibly grow as the student works.
 * Horizontal slots are allocated per leaf in depth-first order, so branches never cross.
 * A branch leaves its fork in one smooth bend and then runs straight up: no wobble, nothing random.
 */
import type { StageId } from '../../../shared/types';

export interface LayoutNode {
  id: string;
  parentId: string | null;
  fromStage: StageId;
  /** Highest stage on which this branch itself holds any card (0 / undefined = none). Only read for leaves. */
  topStage?: number;
}
export interface Pt { x: number; y: number }
export interface BranchGeom {
  id: string;
  parentId: string | null;
  fromStage: StageId;
  endStage: StageId;
  isLeaf: boolean;
  x: number;
  /** Whole branch as SVG path data: one cubic bend out of the fork, then a straight run. */
  d: string;
  /** Sampled polyline, fork → tip (y never increases). */
  poly: Pt[];
  start: Pt;
  end: Pt;
}
export interface TreeLayout {
  width: number;
  height: number;
  /** Height of one stage's band. */
  rung: number;
  cx: number;
  slot: number;
  padLeft: number;
  seed: Pt;
  yOf: (stage: number) => number;
  yMid: (stage: number) => number;
  geoms: Record<string, BranchGeom>;
  order: string[];
}
export interface LayoutOpts {
  width: number;
  height: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
  maxSlot?: number;
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

function bez(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p1.x, y: a * p0.y + b * c1.y + c * c2.y + d * p1.y };
}

export function layoutTree(nodes: LayoutNode[], o: LayoutOpts): TreeLayout {
  const padLeft = o.padLeft ?? 12, padRight = o.padRight ?? 12, padTop = o.padTop ?? 12, padBottom = o.padBottom ?? 12;
  const bottom = o.height - padBottom;
  const rung = Math.max(4, (bottom - padTop) / 6);
  const yOf = (stage: number) => bottom - (stage - 1) * rung;
  const yMid = (stage: number) => yOf(stage) - rung / 2;

  const byId = new Map(nodes.map((n) => [n.id, n] as const));
  const kids = new Map<string | null, LayoutNode[]>();
  for (const n of nodes) {
    const p = n.parentId !== null && byId.has(n.parentId) && n.parentId !== n.id ? n.parentId : null;
    const list = kids.get(p);
    if (list) list.push(n); else kids.set(p, [n]);
  }
  const roots = kids.get(null) ?? [];

  // one horizontal slot per leaf, depth-first
  const span = new Map<string, [number, number]>();
  let nLeaves = 0;
  const seen = new Set<string>();
  const walk = (n: LayoutNode) => {
    if (seen.has(n.id)) return;
    seen.add(n.id);
    const ch = kids.get(n.id) ?? [];
    const lo = nLeaves;
    if (!ch.length) nLeaves++;
    else for (const c of ch) walk(c);
    span.set(n.id, [lo, Math.max(lo, nLeaves - 1)]);
  };
  roots.forEach(walk);

  const avail = Math.max(10, o.width - padLeft - padRight);
  const cx = padLeft + avail / 2;
  const slot = nLeaves > 1 ? Math.min(o.maxSlot ?? 56, avail / nLeaves) : 0;
  const slotX = (i: number) => cx + (i - (nLeaves - 1) / 2) * slot;
  const xOf = (id: string) => {
    const s = span.get(id) ?? [0, 0];
    return slotX((s[0] + s[1]) / 2);
  };

  const seed: Pt = {
    x: roots.length ? roots.reduce((a, r) => a + xOf(r.id), 0) / roots.length : cx,
    y: yOf(1),
  };

  const geoms: Record<string, BranchGeom> = {};
  const order: string[] = [];
  const built = new Set<string>();
  const build = (n: LayoutNode, start: Pt) => {
    if (built.has(n.id)) return;
    built.add(n.id);
    const ch = kids.get(n.id) ?? [];
    const isLeaf = ch.length === 0;
    const endStage = (isLeaf ? 6 : clamp(Math.min(...ch.map((c) => c.fromStage)) - 1, n.fromStage, 6)) as StageId;
    const x = xOf(n.id);
    const y0 = start.y;

    let yEnd: number;
    if (!isLeaf) yEnd = yOf(endStage + 1);
    else {
      const top = n.topStage && n.topStage >= n.fromStage ? Math.min(6, n.topStage) : 0;
      yEnd = top ? yOf(top) - rung * 0.8 : yOf(n.fromStage) - rung * 0.5;
    }
    yEnd = Math.min(yEnd, y0 - rung * 0.3); // a branch always rises
    const end: Pt = { x, y: yEnd };
    const poly: Pt[] = [start];
    let d = `M${f1(start.x)} ${f1(y0)}`;

    if (Math.abs(x - start.x) < 0.5) {
      d += ` L${f1(x)} ${f1(yEnd)}`;
    } else {
      // leave the fork upright, arrive upright: one bend, no longer than most of a band
      const k = Math.min(y0 - yEnd, rung * 0.8);
      const p1: Pt = { x, y: y0 - k };
      const c1: Pt = { x: start.x, y: y0 - k * 0.55 };
      const c2: Pt = { x, y: y0 - k * 0.45 };
      d += ` C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p1.x)} ${f1(p1.y)}`;
      for (let i = 1; i <= 12; i++) poly.push(bez(start, c1, c2, p1, i / 12));
      if (p1.y - yEnd > 0.5) d += ` L${f1(x)} ${f1(yEnd)}`;
    }
    if (poly[poly.length - 1].y - yEnd > 0.5 || poly.length === 1) poly.push(end);

    geoms[n.id] = { id: n.id, parentId: n.parentId, fromStage: n.fromStage, endStage, isLeaf, x, d, poly, start, end };
    order.push(n.id);
    for (const c of ch) build(c, end);
  };
  for (const r of roots) build(r, seed);

  return { width: o.width, height: o.height, rung, cx, slot, padLeft, seed, yOf, yMid, geoms, order };
}

/** x of the branch at height y (clamped to the branch's extent). */
export function xAtY(g: BranchGeom, y: number): number {
  const p = g.poly;
  if (y >= p[0].y) return p[0].x;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (y <= a.y && y >= b.y) {
      const t = a.y === b.y ? 0 : (a.y - y) / (a.y - b.y);
      return a.x + (b.x - a.x) * t;
    }
  }
  return p[p.length - 1].x;
}

/** The first `maxLen` px of a branch as a polyline path — the stub a cut leaves at miniature size. */
export function stubOf(g: BranchGeom, maxLen: number): { d: string; end: Pt } {
  const p = g.poly;
  let d = `M${f1(p[0].x)} ${f1(p[0].y)}`;
  let run = 0;
  let end = p[0];
  for (let i = 1; i < p.length; i++) {
    const step = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    if (run + step > maxLen) {
      // stop exactly at maxLen, part-way along this step
      const t = step > 0 ? (maxLen - run) / step : 0;
      if (t > 0.05) {
        end = { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, y: p[i - 1].y + (p[i].y - p[i - 1].y) * t };
        d += ` L${f1(end.x)} ${f1(end.y)}`;
      }
      break;
    }
    run += step;
    end = p[i];
    d += ` L${f1(end.x)} ${f1(end.y)}`;
  }
  return { d, end };
}
