import { runChecks } from '../../../shared/checks';
import { leafOnScreen, useGrove } from '../lib/store';
import { CheckCircle, Circle, Lock } from '../ui/icons';

const GIVEN = 'Given with the assignment';

/**
 * This page's checks: "Checks", how many are met, then one row each — a status icon, the label, the points.
 * What on the page made a check pass or not is the row's `title` (and is read out). A check the assignment's
 * given marks settle on their own is set aside: a lock, no points, left out of the count.
 * The same list the instructor grades from.
 */
export function CheckStrip(p: { leafId?: string }) {
  const state = useGrove((s) => s.state);
  const stage = useGrove((s) => s.stage);
  const viewBranchId = useGrove((s) => s.viewBranchId);
  const settings = useGrove((s) => s.assignment?.settings);
  if (!state) return null;
  const leafId = p.leafId ?? leafOnScreen({ state, viewBranchId })?.leafId ?? state.tip;
  let checks: ReturnType<typeof runChecks> = [];
  try {
    checks = runChecks(state, leafId, settings).filter((c) => c.stage === stage);
  } catch {
    checks = [];
  }
  if (!checks.length) return null;
  const counted = checks.filter((c) => !c.given);
  const passed = counted.filter((c) => c.pass).length;

  return (
    <section className="panel checks" aria-label="Checks for this page">
      <header className="panel-head">
        <h2 className="panel-title">Checks</h2>
        {counted.length ? (
          <span className="num small quiet">
            <span aria-hidden="true">{passed}/{counted.length}</span>
            <span className="sr-only">{passed} of {counted.length} passed</span>
          </span>
        ) : null}
      </header>
      <ul className="checks-list">
        {checks.map((c) => c.given ? (
          <li key={c.id} className="check-row check--given" title={GIVEN}>
            <span className="check-icon"><Lock size={16} /></span>
            <span className="check-label">{c.label}</span>
            <span className="sr-only">{GIVEN}.</span>
          </li>
        ) : (
          <li key={c.id} className={`check-row${c.pass ? ' check--pass' : ''}`} title={c.detail}>
            <span className="check-icon">{c.pass ? <CheckCircle size={18} /> : <Circle size={18} />}</span>
            <span className="check-label">{c.label}</span>
            <span className="check-points num" aria-hidden="true">{c.points}</span>
            <span className="sr-only">{c.points} point{c.points === 1 ? '' : 's'}. {c.pass ? 'Passed' : 'Not yet'}: {c.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
