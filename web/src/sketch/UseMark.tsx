/**
 * UseMark — one use on the Sketch page of a project without screens: a command, a call, a step, a place in
 * existing code, or — on a coding problem — a case to try the solution on. It is a row like any other mark (in
 * mono only where it is literally typed), and beneath it, with no caption: a flag where someone starts (where
 * the project has a start) and the features it covers, as tags. Its examples and guards are ordinary child
 * marks; the page hangs them underneath, each with an empty line to write another.
 * Pencil while it is the AI's; ink — and ticked — once the student has inked it. No wireframe.
 */
import type { Card, TreeState } from '../../../shared/types';
import { inkInView } from '../../../shared/view';
import { projectDef } from '../../../shared/stages';
import { useGrove } from '../lib/store';
import { Mark, StaticMark } from '../sheet/Mark';
import { projectOf, textClassFor } from '../sheet/layout';
import { Covers, StartFlag } from './ScreenMark';
import './sketch.css';

export function UseMark(p: { card: Card; state: TreeState; leafId: string; readOnly?: boolean; highlight?: boolean }) {
  const { card, state, leafId } = p;
  const storeCanWrite = useGrove((s) => s.canWrite);
  const edit = useGrove((s) => s.edit);

  const project = projectOf(state);
  const def = projectDef(project).sketch;
  const textClass = textClassFor(card.kind, project);
  // On a coding problem a case "tries" the steps it exercises (check: "Every step is tried by a case").
  const isProblem = project === 'problem';

  // Writing only ever happens on the living line's tip; anything else on screen is being read.
  const writable = !p.readOnly && storeCanWrite && leafId === state.tip;
  const isPencil = card.state === 'pencil';
  const isErased = card.state === 'erased';
  const editable = card.state === 'ink' && writable;
  const tone: 'pencil' | 'ink' = isPencil ? 'pencil' : 'ink';

  const inkCards = inkInView(state, leafId);
  const features = inkCards.filter((c) => c.kind === 'feature'); // given features are offered like any other
  const shows = card.shows ?? [];
  const coveredSomewhere = new Set<string>();
  for (const c of inkCards) if (c.kind === 'use' && c.id !== card.id) for (const id of c.shows ?? []) coveredSomewhere.add(id);
  if (card.state === 'ink') for (const id of shows) coveredSomewhere.add(id);

  const toggleCovered = (featureId: string) => {
    const live = new Set(features.map((f) => f.id));
    const kept = shows.filter((id) => live.has(id)); // drop ids of features that have since been struck
    const next = kept.includes(featureId) ? kept.filter((id) => id !== featureId) : [...kept, featureId];
    void edit(card.id, { shows: next });
  };

  const line = writable
    ? <Mark card={card} project={project} textClass={textClass} />
    : <StaticMark card={card} project={project} textClass={textClass} highlight={p.highlight} state={state} />;

  if (isErased) return <div className="use-mark" data-state="erased" data-voice="ink">{line}</div>;

  return (
    <div className="use-mark" data-state={card.state} data-voice={tone}>
      {line}
      {def.hasStart || features.length ? (
        <div className="use-notes" role="group" aria-label={`About this ${def.one}: ${card.text}`}>
          {def.hasStart ? (
            <StartFlag
              on={!!card.isStart} editable={editable} voice={tone} ask={def.startAsk} set={def.startSet}
              onToggle={() => void edit(card.id, { isStart: !card.isStart })}
            />
          ) : null}
          <Covers
            title={isProblem ? 'Tries' : 'Covers'} features={features} shows={shows} editable={editable} voice={tone}
            covered={coveredSomewhere} missing={`no ${def.one} yet`}
            onToggle={toggleCovered}
          />
        </div>
      ) : null}
    </div>
  );
}

export default UseMark;
