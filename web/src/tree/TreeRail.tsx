/**
 * The left rail of the student page: the six stages as a stepper (number, name, checks met on the living line),
 * and under it the tree — the map. Click a branch to go to it: a living one is worked on, a cut one is read.
 * No heading, no sentences, no forms: growing, cutting and regrafting happen on the page (sheet/Ways).
 * Under the drawing, only the name of the way you are on — and only when there is more than one.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageId } from '../../../shared/types';
import { runChecks } from '../../../shared/checks';
import { stagesFor } from '../../../shared/stages';
import { isCut, isLeaf, leafUnder } from '../../../shared/view';
import { useGrove } from '../lib/store';
import { Fork, Lock } from '../ui/icons';
import { TreeDrawing } from './TreeDrawing';
import './tree.css';

const TREE_HEIGHT = 264;
function safe<T>(f: () => T, fallback: T): T {
  try { return f(); } catch { return fallback; }
}

export function TreeRail() {
  const state = useGrove((s) => s.state);
  const stage = useGrove((s) => s.stage);
  const viewBranchId = useGrove((s) => s.viewBranchId);
  const canWrite = useGrove((s) => s.canWrite);
  const assignment = useGrove((s) => s.assignment);
  const goStage = useGrove((s) => s.goStage);
  const viewBranch = useGrove((s) => s.viewBranch);
  const moveTip = useGrove((s) => s.moveTip);

  // only matters on a narrow window, where the tree folds away beside the stepper
  const [treeShown, setTreeShown] = useState(false);

  // the drawing is as wide as the rail lets it be
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(208);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setWidth((prev) => (prev === w ? prev : Math.max(140, w)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state === null, treeShown]);

  // checks passed on the living line, stage by stage; what the brief set aside is not counted
  const settings = assignment?.settings;
  const tally = useMemo(() => {
    const out: Record<number, { pass: number; total: number }> = {};
    if (!state || !state.branches[state.tip]) return out;
    for (const c of safe(() => runChecks(state, state.tip, settings), [])) {
      if (c.given) continue;
      const t = (out[c.stage] ??= { pass: 0, total: 0 });
      t.total++;
      if (c.pass) t.pass++;
    }
    return out;
  }, [state, settings]);

  if (!state || !state.branches[state.tip]) return <div className="tree-rail" />;

  const viewing = viewBranchId && state.branches[viewBranchId] && isCut(state, viewBranchId) ? viewBranchId : null;
  const selectedId = viewing ?? state.tip;
  const on = state.branches[selectedId];
  const several = state.branchOrder.length > 1;

  const onSelect = (branchId: string) => {
    if (!state.branches[branchId]) return;
    if (isCut(state, branchId)) { viewBranch(branchId); return; }
    const leafId = isLeaf(state, branchId) ? branchId : leafUnder(state, branchId);
    viewBranch(null);
    if (leafId && leafId !== state.tip && canWrite) void moveTip(leafId);
  };
  const stages = stagesFor(state.project ?? 'app');

  return (
    <div className="tree-rail" data-tree={treeShown ? 'shown' : 'folded'}>
      <nav className="stepper" aria-label="Stages">
        <ol className="stepper-list">
          {stages.map((s) => {
            const t = tally[s.id];
            const current = s.id === stage;
            const done = !!t && t.total > 0 && t.pass === t.total;
            return (
              <li key={s.id}>
                <button
                  type="button" className={`step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                  aria-current={current ? 'step' : undefined} onClick={() => goStage(s.id as StageId)}
                >
                  <span className="step-num num" aria-hidden="true">{s.id}</span>
                  <span className="step-name"><span className="sr-only">Stage {s.id}, </span>{s.name}</span>
                  {t && t.total > 0 ? (
                    <span className="step-checks num">
                      <span aria-hidden="true">{t.pass}/{t.total}</span>
                      <span className="sr-only">, {t.pass} of {t.total} checks passed</span>
                    </span>
                  ) : (
                    <span className="step-checks step-checks--given" title="Given with the assignment">
                      <Lock size={12} /><span className="sr-only">, given with the assignment</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button" className="icon-btn tree-rail-fold" aria-expanded={treeShown} aria-label="Tree" title="Tree"
          onClick={() => setTreeShown((v) => !v)}
        >
          <Fork size={16} />
        </button>
      </nav>

      <section className="tree-rail-tree" aria-label="Tree">
        <div className="tree-rail-drawing" ref={boxRef} style={{ height: TREE_HEIGHT }}>
          <TreeDrawing state={state} selectedId={selectedId} onSelect={onSelect} height={TREE_HEIGHT} width={width} atStage={stage} />
        </div>
        {several && on ? (
          <p className={`tree-on${viewing ? ' is-cut' : ''}`} title={viewing ? 'Cut' : undefined}>
            {on.name}{viewing ? <span className="sr-only"> (cut)</span> : null}
          </p>
        ) : null}
      </section>
    </div>
  );
}
