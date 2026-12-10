import { Fragment, useState } from 'react';
import type { CardKind, ProjectType, StageId, TreeState } from '../../../shared/types';
import { kindLabel, projectDef, stuckKinds } from '../../../shared/stages';
import { Boundary } from '../ui/Boundary';
import { Plus } from '../ui/icons';
import { ScreenMark } from '../sketch/ScreenMark';
import { UseMark } from '../sketch/UseMark';
import { Mark } from './Mark';
import { WriteLine } from './WriteLine';
import {
  childKindsOf, childPromptFor, groupLabel, isGiven, labelFor, projectOf, promptFor, textClassFor, type MarkNode, type StageLayout,
} from './layout';

/** One mark and what hangs under it: its costs, done-whens, answers, examples, guards — then any question pinned to it. */
function Node(p: {
  node: MarkNode; depth: number; state: TreeState; leafId: string; stage: StageId; readOnly: boolean; project: ProjectType;
  /** A top-level mark with no group above it says its own kind. */
  loose?: boolean;
}) {
  const { node, depth, state, leafId, stage, readOnly, project } = p;
  const { card } = node;
  /** The line for another cost (another "done when", example…) has been asked for. */
  const [more, setMore] = useState(false);
  const pass = { state, leafId, stage, readOnly, project };
  const asked = childKindsOf(card.kind);
  const agentQ = card.kind === 'question' && card.qSource === 'agent';
  const answered = card.kind === 'question' && node.kids.some((k) => k.card.kind === 'answer' && k.card.state === 'ink');
  // A given mark is locked, but the page still asks what it costs, when it is done, and so on: that is the student's to write.
  const offerChild = !readOnly && card.state === 'ink' && !(card.kind === 'question' && answered);
  const pinned = node.kids.filter((k) => k.card.kind === 'question');
  const others = node.kids.filter((k) => k.card.kind !== 'question' && !asked.includes(k.card.kind));
  const under = node.kids.length > 0 || (offerChild && asked.length > 0);
  /** The kinds this mark already has one of: the line for another is not on the page until the plus is pressed. */
  const again = offerChild ? asked.filter((kind) => node.kids.some((k) => k.card.kind === kind)) : [];
  const againWords = again.map((kind) => (kindLabel(kind, project) || kind).toLowerCase()).join(' or ');
  // the kind, once: above the group for a top-level mark, at the start of its own line for a mark under another
  const lead = depth > 0 || p.loose || agentQ ? labelFor(card, project) : undefined;
  return (
    <div className={`mark-node${depth === 0 ? ' mark-node--top' : ''}`}>
      {card.kind === 'screen' ? (
        <Boundary quiet what="This screen">
          <ScreenMark card={card} state={state} leafId={leafId} readOnly={readOnly} />
        </Boundary>
      ) : card.kind === 'use' ? (
        <Boundary quiet what={`This ${projectDef(project).sketch.one}`}>
          <UseMark card={card} state={state} leafId={leafId} readOnly={readOnly} />
        </Boundary>
      ) : (
        <Mark card={card} depth={depth} readOnly={readOnly} project={project} lead={lead} />
      )}
      {under ? (
        <div className="mark-kids">
          {others.map((k) => <Node key={k.card.id} node={k} depth={depth + 1} {...pass} />)}
          {asked.map((kind) => (
            <Fragment key={kind}>
              {node.kids.filter((k) => k.card.kind === kind).map((k) => (
                <Node key={k.card.id} node={k} depth={depth + 1} {...pass} />
              ))}
              {offerChild && (more || !node.kids.some((k) => k.card.kind === kind)) ? (
                <div className="child-line">
                  <WriteLine
                    stage={card.stage} kind={kind} parentId={card.id} depth={depth + 1} placeholder={childPromptFor(kind, project)}
                    autoFocus={more && kind === again[0]}
                  />
                </div>
              ) : null}
            </Fragment>
          ))}
          {pinned.map((k) => <Node key={k.card.id} node={k} depth={depth + 1} {...pass} />)}
          {again.length && !more ? (
            // once a mark has one, the line for another waits to be asked for: a small plus on the hairline
            <button type="button" className="icon-btn child-add" aria-label={`Another ${againWords}`} title={`Another ${againWords}`} onClick={() => setMore(true)}>
              <Plus size={12} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The marks of one stage as one leaf sees them: each kind's marks together under one small grey label, with
 * the kind's empty line after them (where the page can be written). A group with nothing in it is only its line.
 * The page's own question line and note line are not there until asked for (`more`).
 */
export function StageBody(p: {
  state: TreeState; leafId: string; stage: StageId; readOnly: boolean; layout: StageLayout;
  more?: 'question' | 'note' | null;
  /** Placeholders that replace a kind's own — a lens opens its way's first approach line. */
  openers?: Partial<Record<CardKind, string>>;
}) {
  const { state, leafId, stage, readOnly, layout } = p;
  const project = projectOf(state);
  const common = { state, leafId, stage, readOnly, project };
  const stuck = stuckKinds(stage, project);
  // The page asks for one problem. When the assignment gives it, there is no second one to write.
  const problemGiven = Object.values(state.cards).some((c) => c.kind === 'problem' && c.state === 'ink' && isGiven(c));
  const extra: { kind: 'question' | 'note'; nodes: MarkNode[] }[] = [
    { kind: 'question', nodes: layout.questions },
    { kind: 'note', nodes: layout.notes },
  ];

  return (
    <>
      {layout.groups.map((g) => {
        // One approach to a way: once a way has its own approach in ink, another approach is another way.
        const oneWay = g.kind === 'approach' && g.nodes.some((n) => n.card.state === 'ink' && !isGiven(n.card));
        const line = !readOnly && !(g.kind === 'problem' && problemGiven) && !oneWay;
        if (!g.nodes.length && !line) return null;
        return (
          <section key={g.kind} className={`kind-group kind-group--${g.kind}`}>
            {g.nodes.length ? <h2 className="group-label label">{groupLabel(g.kind, project)}</h2> : null}
            {g.nodes.map((n) => <Node key={n.card.id} node={n} depth={0} {...common} />)}
            {line ? (
              <WriteLine
                stage={stage} kind={g.kind} placeholder={p.openers?.[g.kind] ?? promptFor(g.kind, project)}
                textClass={textClassFor(g.kind, project)} stuck={stuck.includes(g.kind)}
              />
            ) : null}
          </section>
        );
      })}

      {layout.loose.length ? (
        <section className="kind-group">
          {layout.loose.map((n) => <Node key={n.card.id} node={n} depth={0} loose {...common} />)}
        </section>
      ) : null}

      {extra.map((g) => {
        const line = !readOnly && p.more === g.kind;
        if (!g.nodes.length && !line) return null;
        return (
          <section key={g.kind} className={`kind-group kind-group--${g.kind}s`}>
            {g.nodes.length ? <h2 className="group-label label">{groupLabel(g.kind, project)}</h2> : null}
            {g.nodes.map((n) => <Node key={n.card.id} node={n} depth={0} {...common} />)}
            {line ? <WriteLine stage={stage} kind={g.kind} placeholder={promptFor(g.kind, project)} autoFocus /> : null}
          </section>
        );
      })}
    </>
  );
}
