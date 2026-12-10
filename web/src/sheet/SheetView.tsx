import type { CSSProperties } from 'react';
import type { Card, MarkState, ProjectType, StageId, TreeState } from '../../../shared/types';
import { projectDef } from '../../../shared/stages';
import { pathTo } from '../../../shared/view';
import { Boundary } from '../ui/Boundary';
import { ScreenMark } from '../sketch/ScreenMark';
import { UseMark } from '../sketch/UseMark';
import { StaticMark } from './Mark';
import { givenOnce, groupLabel, labelFor, layoutStage, pickMarks, projectOf, stageDefFor, type MarkNode, type StageLayout } from './layout';
import { cutOf, leafOf, waysAt } from './alternatives';

function touched(card: Card, seq?: number): boolean {
  if (seq === undefined) return false;
  return card.createdSeq === seq || card.inkedSeq === seq || card.erasedSeq === seq || card.editedSeq === seq;
}

function Node(p: { node: MarkNode; depth: number; state: TreeState; leafId: string; project: ProjectType; highlightSeq?: number; loose?: boolean }) {
  const { node, depth, state, leafId, project, highlightSeq } = p;
  const { card } = node;
  const hl = touched(card, highlightSeq);
  const agentQ = card.kind === 'question' && card.qSource === 'agent';
  const lead = depth > 0 || p.loose || agentQ ? labelFor(card, project) : undefined;
  return (
    <div className={`mark-node${depth === 0 ? ' mark-node--top' : ''}`}>
      {card.kind === 'screen' && card.state !== 'erased' ? (
        <div className={hl ? 'is-highlight' : undefined}>
          <Boundary quiet what="This screen">
            <ScreenMark card={card} state={state} leafId={leafId} readOnly />
          </Boundary>
        </div>
      ) : card.kind === 'use' ? (
        <Boundary quiet what={`This ${projectDef(project).sketch.one}`}>
          <UseMark card={card} state={state} leafId={leafId} readOnly highlight={hl} />
        </Boundary>
      ) : (
        <StaticMark card={card} depth={depth} highlight={hl} project={project} state={state} lead={lead} />
      )}
      {node.kids.length ? (
        <div className="mark-kids">
          {node.kids.map((k) => <Node key={k.card.id} node={k} depth={depth + 1} state={state} leafId={leafId} project={project} highlightSeq={highlightSeq} />)}
        </div>
      ) : null}
    </div>
  );
}

type Common = { state: TreeState; leafId: string; project: ProjectType; highlightSeq?: number };

/** The marks of one page (or of one way's column of it): each kind under its one label. */
function Groups(p: { layout: StageLayout; common: Common }) {
  const { layout, common } = p;
  const groups = [
    ...layout.groups.map((g) => ({ key: g.kind as string, label: groupLabel(g.kind, common.project) as string | null, nodes: g.nodes })),
    { key: 'loose', label: null, nodes: layout.loose },
    { key: 'questions', label: groupLabel('question', common.project), nodes: layout.questions },
    { key: 'notes', label: groupLabel('note', common.project), nodes: layout.notes },
  ].filter((g) => g.nodes.length > 0);
  return (
    <>
      {groups.map((g) => (
        <section key={g.key} className={`kind-group kind-group--${g.key}`}>
          {g.label ? <h3 className="group-label label">{g.label}</h3> : null}
          {g.nodes.map((n) => <Node key={n.card.id} node={n} depth={0} loose={g.key === 'loose'} {...common} />)}
        </section>
      ))}
    </>
  );
}

const SHOWN: MarkState[] = ['pencil', 'ink', 'erased'];

/**
 * A stage's page as it stood — read-only and store-free, for the replay and the process view.
 * Same marks as the live sheet (ink, pencil, ticks in the gutter, and what came with the assignment), each kind
 * under its one label; rubbed-out marks stay visible, struck through. Where ways fork on this stage they are
 * side by side, as on the live sheet: the one being read under the accent rule, a cut one struck through with
 * its reason. The wording follows the tree's project type.
 * It brings its own gutter and a white ground but no border: whoever shows it frames it.
 */
export function SheetView(p: { state: TreeState; leafId: string; stage: StageId; highlightSeq?: number }) {
  const { state, stage, highlightSeq } = p;
  const leafId = state.branches[p.leafId] ? p.leafId : state.tip;
  const project = projectOf(state);
  const def = stageDefFor(state, stage);
  const ways = waysAt(state, leafId, stage);

  let body;
  if (ways) {
    const line = new Set(pathTo(state, leafId).map((b) => b.id));
    const cols = ways.alternatives.map((alt) => {
      const leaf = line.has(alt.id) ? leafId : leafOf(state, alt.id);
      return { alt, leaf, on: line.has(alt.id), cut: cutOf(state, alt.id), layout: layoutStage(state, leaf, stage, SHOWN) };
    });
    const once = givenOnce(cols.map((c) => c.layout));
    const template = cols.map((c) => (c.cut ? 'minmax(150px, 1fr)' : 'minmax(190px, 1.5fr)')).join(' ');
    body = (
      <>
        {once.size ? (
          <div className="ways-shared">
            <Groups layout={pickMarks(cols[0].layout, (n) => once.has(n.card.id), false)} common={{ state, leafId, project, highlightSeq }} />
          </div>
        ) : null}
        <div className="ways" style={{ '--way-cols': template } as CSSProperties}>
          {cols.map(({ alt, leaf, on, cut, layout }) => (
            <section key={alt.id} className={`way${on ? ' is-on' : ''}${cut ? ' is-cut' : ''}`} aria-label={`${alt.name || 'Unnamed'}${cut ? ' (cut)' : ''}`}>
              <header className="way-head"><span className="way-name">{alt.name || 'Unnamed'}</span></header>
              {cut?.pruneReason?.trim() ? <p className="way-reason">“{cut.pruneReason.trim()}”</p> : null}
              <div className="way-body">
                <Groups layout={pickMarks(layout, (n) => !once.has(n.card.id))} common={{ state, leafId: leaf, project, highlightSeq }} />
              </div>
            </section>
          ))}
        </div>
      </>
    );
  } else {
    body = <Groups layout={layoutStage(state, leafId, stage, SHOWN)} common={{ state, leafId, project, highlightSeq }} />;
  }

  return (
    <div className="sheet-page sheet-page--view">
      <header className="sheet-head">
        <h2 className="sheet-question">{def.question}</h2>
      </header>
      <div className="sheet-marks">{body}</div>
    </div>
  );
}
