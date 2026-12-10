import { useEffect, useState } from 'react';
import type { StageId, TreeState } from '../../../shared/types';
import { hasFixedDirection, stagesFor } from '../../../shared/stages';
import { leafOnScreen, useGrove } from '../lib/store';
import { Boundary } from '../ui/Boundary';
import { ArrowLeft, ArrowRight, Note, Question } from '../ui/icons';
import { HandoffPanel } from '../handoff/HandoffPanel';
import { StageBody } from './StageBody';
import { AnotherWay, FirstWays, RegraftWay, Ways } from './Ways';
import { isGiven, layoutStage, projectOf, stageDefFor, withoutAgentQuestions } from './layout';
import { cutOf, lensOpener, waysAt } from './alternatives';

/** Reading a cut branch: one line — that it was cut, why, and the two things to do about it. */
function CutLine(p: { state: TreeState; reading: string; canWrite: boolean }) {
  const viewBranch = useGrove((s) => s.viewBranch);
  const cut = cutOf(p.state, p.reading);
  const reason = cut?.pruneReason?.trim();
  return (
    <div className="cut-line" role="note">
      <span className="tag tag--cut">Cut</span>
      {reason ? <span className="cut-reason">“{reason}”</span> : <span className="cut-reason" />}
      {p.canWrite && cut ? <RegraftWay branch={cut} /> : null}
      <button type="button" className="btn btn--sm btn--quiet" onClick={() => viewBranch(null)}>Back</button>
    </div>
  );
}

/** One page, as it is while it stays on screen: which of its two asked-for lines is open is forgotten when it turns. */
function Page(p: { state: TreeState; leafId: string; reading: string | null; stage: StageId; canWrite: boolean }) {
  const { state, leafId, reading, stage, canWrite } = p;
  const goStage = useGrove((s) => s.goStage);
  const [more, setMore] = useState<'question' | 'note' | null>(null);

  const readOnly = !canWrite || !!reading;
  const project = projectOf(state);
  const def = stageDefFor(state, stage);
  const ways = waysAt(state, leafId, stage);
  const stages = stagesFor(project);
  const prev = stages.find((s) => s.id === stage - 1);
  const next = stages.find((s) => s.id === stage + 1);
  // where the cut way is one of the columns, its own header says why it was cut and brings it back
  const cut = reading ? cutOf(state, reading) : undefined;
  const cutInColumns = !!(ways && ways.onId && cut && ways.alternatives.some((a) => a.id === cut.id));

  let body;
  /** The Approaches page shows the place for a second way itself, once the first is in ink (not when the direction was given). */
  let first = false;
  if (ways) {
    body = <Ways state={state} ways={ways} leafId={leafId} stage={stage} canWrite={canWrite} reading={reading} more={more} />;
  } else {
    // page six: the hand-off block lists every agent question with its answer line — not twice on one page
    const whole = layoutStage(state, leafId, stage);
    const layout = stage === 6 && !reading ? withoutAgentQuestions(whole) : whole;
    const started = layout.groups.some((g) => g.kind === 'approach' && g.nodes.some((n) => n.card.state === 'ink' && !isGiven(n.card)));
    const lens = !readOnly && !started ? lensOpener(state, leafId, stage) : undefined;
    const marks = (
      <StageBody
        state={state} leafId={leafId} stage={stage} readOnly={readOnly} layout={layout} more={more}
        openers={lens ? { approach: lens } : undefined}
      />
    );
    first = stage === 3 && !readOnly && started && !hasFixedDirection(Object.values(state.cards).filter((c) => c.origin === 'instructor'));
    body = first ? <FirstWays state={state} stage={stage}>{marks}</FirstWays> : marks;
  }

  return (
    <div className="sheet-page">
      {reading && !cutInColumns ? <CutLine state={state} reading={reading} canWrite={canWrite} /> : null}

      <header className="sheet-head">
        <h1 className="sheet-question">{def.question}</h1>
        {!readOnly && !first ? <AnotherWay stage={stage} taken={ways?.alternatives.map((a) => a.name)} /> : null}
      </header>

      <div className="sheet-marks">{body}</div>

      {!readOnly ? (
        <div className="sheet-more">
          <button type="button" className="btn btn--sm btn--quiet" aria-pressed={more === 'question'} onClick={() => setMore((m) => (m === 'question' ? null : 'question'))}>
            <Question size={14} /> Question
          </button>
          <button type="button" className="btn btn--sm btn--quiet" aria-pressed={more === 'note'} onClick={() => setMore((m) => (m === 'note' ? null : 'note'))}>
            <Note size={14} /> Note
          </button>
        </div>
      ) : null}

      {stage === 6 && !reading ? (
        <Boundary quiet what="The hand-off"><HandoffPanel /></Boundary>
      ) : null}

      <nav className="sheet-turn" aria-label="Pages">
        {prev ? (
          <button type="button" className="btn btn--quiet" aria-label={`Back to ${prev.name}`} onClick={() => goStage(prev.id)}>
            <ArrowLeft size={16} /> <span>{prev.name}</span>
          </button>
        ) : <span />}
        {next ? (
          <button type="button" className="btn btn--quiet" aria-label={`On to ${next.name}`} onClick={() => goStage(next.id)}>
            <span>{next.name}</span> <ArrowRight size={16} />
          </button>
        ) : <span />}
      </nav>
    </div>
  );
}

/**
 * The current stage's page: its question as the only heading, then the marks — in columns where ways fork here —
 * and one empty line for each thing the page asks for. Checks and the agent sit beside it, in the frame's right panel.
 */
export function Sheet() {
  const state = useGrove((s) => s.state);
  const stage = useGrove((s) => s.stage);
  const canWrite = useGrove((s) => s.canWrite);
  const viewBranchId = useGrove((s) => s.viewBranchId);
  const on = leafOnScreen({ state, viewBranchId });
  const leafShown = on?.leafId;
  // a turned page starts at its top
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, [stage, leafShown]);
  if (!state || !on) return null;
  return <Page key={`${stage}:${on.leafId}`} state={state} leafId={on.leafId} reading={on.reading} stage={stage} canWrite={canWrite} />;
}
