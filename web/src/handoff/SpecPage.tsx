/**
 * SpecPage — the compiled spec on its own page: what a coding agent reads, under the headings it reads them.
 * Compiled only from ink on the living line (invariant 3): no pencil, no erased marks, no cut branches.
 * A line that came with the assignment sits on a quiet strip with a lock in the gutter; it never has a tick.
 * "Provenance" puts the amber tick in the gutter beside every line that began with the helper (invariant 2)
 * and lists what was dropped along the way — that is the decision record's, never the spec's.
 * On a project without screens the Sketch page compiles to uses (commands, calls, steps, places, cases).
 */
import { createElement, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useGrove } from '../lib/store';
import { compileSpec } from '../../../shared/spec';
import { moveLabel } from '../../../shared/ledger';
import { HELPER } from '../../../shared/names';
import { featureWords, kindLabel, projectDef, specHeading } from '../../../shared/stages';
import { WireSketch } from '../sketch/WireSketch';
import { StudentBar } from '../sheet/StudentBar';
import { Lock, TickMark } from '../ui/icons';
import type { ProjectType, Spec, SpecFeature, SpecLine, SpecUse, TreeState } from '../../../shared/types';
import { ExportMenu, askedBy } from './parts';
import './handoff.css';

const capFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

type LineTag = 'p' | 'li' | 'dt' | 'dd' | 'div';
/** What every line needs to know: whether provenance is showing, and what to say on a tick. */
type Ctx = { prov: boolean; tickSays: (line: SpecLine) => string };

function Line(p: { line: SpecLine; ctx: Ctx; as?: LineTag; className?: string; before?: ReactNode; after?: ReactNode }) {
  const given = !!p.line.given;
  const ticked = !given && p.ctx.prov && p.line.tick;
  const says = ticked ? p.ctx.tickSays(p.line) : '';
  return createElement(
    p.as ?? 'p',
    { className: `spec-line${p.className ? ` ${p.className}` : ''}${given ? ' spec-line--given' : ''}` },
    given ? (
      <span className="spec-mark spec-mark--given" role="img" aria-label="Given with the assignment" title="Given with the assignment">
        <Lock size={14} />
      </span>
    ) : ticked ? (
      <span className="spec-mark spec-mark--tick" role="img" aria-label={says} title={says}><TickMark size={16} /></span>
    ) : null,
    p.before,
    p.line.text,
    ticked && p.line.reworded ? <span className="tag tag--tick spec-after">Reworded</span> : null,
    p.after,
  );
}

function Lines({ lines, ctx, className }: { lines: SpecLine[]; ctx: Ctx; className?: string }) {
  if (lines.length === 1) return <Line line={lines[0]} ctx={ctx} className={className} />;
  return (
    <ul className={className ? `spec-list ${className}` : 'spec-list'}>
      {lines.map((l) => <Line key={l.cardId} as="li" line={l} ctx={ctx} />)}
    </ul>
  );
}

function Section({ title, children, tone }: { title: string; children: ReactNode; tone?: 'cut' }) {
  return (
    <section className={tone === 'cut' ? 'spec-section is-cut' : 'spec-section'}>
      <h2 className="spec-h">{title}</h2>
      {children}
    </section>
  );
}

/** The features a screen shows or a use covers, as short tags; the whole line is in the tag's title. */
function Covers({ label, features }: { label: string; features: SpecFeature[] }) {
  return (
    <p className="spec-covers">
      <span className="label">{label}</span>
      {features.map((f) => (
        <span key={f.id} className="tag" title={f.title.text}>
          <span className="num">{f.n}.</span>
          <span className="spec-covers-what">{f.title.text.replace(/[.\s]+$/, '')}</span>
        </span>
      ))}
    </p>
  );
}

/** Uses are only on projects without screens; a spec compiled before they existed has none. */
function usesOf(spec: Spec): SpecUse[] {
  return spec.uses ?? [];
}

function allLines(spec: Spec): SpecLine[] {
  return [
    ...spec.problem, ...spec.people, ...spec.observations, ...spec.today, ...spec.signals,
    ...spec.approach, ...spec.tradeoffs,
    ...spec.features.flatMap((f) => [f.title, ...f.doneWhen]),
    ...spec.outOfScope,
    ...spec.screens.map((s) => s.name),
    ...usesOf(spec).flatMap((u) => [u.name, ...u.examples, ...u.guards]),
    ...spec.data, ...spec.rules,
    ...spec.clarifications.flatMap((c) => [c.q, c.a]),
    ...spec.openQuestions,
  ];
}

export function SpecPage() {
  const { treeId } = useParams<{ treeId: string }>();
  const state = useGrove((s) => s.state) as TreeState | null;
  const storeError = useGrove((s) => s.error);
  const loadTree = useGrove((s) => s.loadTree);
  const role = useGrove((s) => s.me?.user.role);
  const loadMe = useGrove((s) => s.loadMe);
  const [prov, setProv] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const ready = !!state && !!treeId && state.treeId === treeId;
  useEffect(() => {
    if (!treeId || ready) return;
    let gone = false;
    setLoadErr(null);
    loadTree(treeId).catch((e: unknown) => {
      if (!gone) setLoadErr(e instanceof Error ? e.message : 'This sheet could not be opened.');
    });
    return () => { gone = true; };
  }, [treeId, ready, loadTree]);
  // who is reading decides how a tick speaks ("your words" to the student, "the student's words" to anyone else)
  useEffect(() => {
    if (!useGrove.getState().me) loadMe().catch(() => undefined);
  }, [loadMe]);

  const spec = useMemo(() => (ready && state ? compileSpec(state) : null), [ready, state]);
  const lines = useMemo(() => (spec ? allLines(spec) : []), [spec]);
  // the same bar as the sheet's and the record's. The title is this page's heading, so the bar does not say it twice.
  const bar = <StudentBar treeId={treeId ?? ''} current="spec" />;

  if (!spec) {
    const problem = loadErr ?? (ready ? null : storeError);
    return (
      <div className="spec">
        {bar}
        <main className="spec-wrap">
          <article className="spec-page">
            {problem
              ? <p className="note note--error" role="alert">{problem}</p>
              : <p className="quiet" role="status">Opening…</p>}
          </article>
        </main>
      </div>
    );
  }

  const project: ProjectType = spec.project ?? state?.project ?? 'app';
  const isApp = project === 'app';
  const sketch = projectDef(project).sketch;
  const typed = project === 'cli' || project === 'library' || project === 'problem'; // a command, a call or a case's input is literally typed: mono, in ink
  const featureWord = featureWords(project);
  const uses = usesOf(spec);
  const featureById = new Map(spec.features.map((f) => [f.id, f]));
  const empty = spec.inkCount === 0 || lines.length === 0;
  const title = spec.title || 'Untitled';

  const ownLines = lines.filter((l) => !l.given);
  const tickTotal = ownLines.filter((l) => l.tick).length;
  const hasProv = tickTotal > 0 || spec.dropped.length > 0;
  const voice = role === 'instructor' ? 'student' : 'you';
  const ctx: Ctx = {
    prov,
    tickSays: (line) => {
      const move = moveLabel(state?.cards[line.cardId], voice, project) || `From ${HELPER.the}`;
      return line.reworded ? `${move}, then reworded` : move;
    },
  };
  const exampleLabel = kindLabel('example', project);
  const guardLabel = kindLabel('guard', project);

  return (
    <div className="spec">
      {bar}
      <main className="spec-wrap">
        <article className={prov ? 'spec-page shows-ticks' : 'spec-page'}>
          <header className="spec-head">
            <h1 className="spec-title">{title}</h1>
            <div className="spec-tools">
              {hasProv && (
                <button
                  type="button" className="btn btn--sm" aria-pressed={prov}
                  title={`Show which lines began with ${HELPER.the} (${tickTotal} of ${ownLines.length}) and what was dropped. None of it is in what a coding agent reads.`}
                  onClick={() => setProv((v) => !v)}
                >
                  <TickMark size={14} /> Provenance
                </button>
              )}
              <ExportMenu treeId={spec.treeId} project={project} small right />
            </div>
          </header>

          {empty ? (
            <p className="spec-empty quiet">Nothing in ink yet.</p>
          ) : (
            <>
              {spec.problem.length > 0 && (
                <Section title="Problem"><Lines lines={spec.problem} ctx={ctx} className="spec-lede" /></Section>
              )}
              {spec.people.length > 0 && (
                <Section title={specHeading('people', project)}><Lines lines={spec.people} ctx={ctx} /></Section>
              )}
              {spec.observations.length > 0 && (
                <Section title={specHeading('observations', project)}><Lines lines={spec.observations} ctx={ctx} /></Section>
              )}
              {spec.today.length > 0 && (
                <Section title={specHeading('today', project)}><Lines lines={spec.today} ctx={ctx} /></Section>
              )}
              {spec.signals.length > 0 && (
                <Section title={specHeading('signals', project)}><Lines lines={spec.signals} ctx={ctx} /></Section>
              )}

              {(spec.approach.length > 0 || spec.tradeoffs.length > 0) && (
                <Section title="Approach">
                  {spec.approach.length > 0 && <Lines lines={spec.approach} ctx={ctx} className="spec-lede" />}
                  {spec.tradeoffs.length > 0 && (
                    <div className="spec-under">
                      <p className="label">Costs</p>
                      <ul className="spec-list">
                        {spec.tradeoffs.map((l) => <Line key={l.cardId} as="li" line={l} ctx={ctx} />)}
                      </ul>
                    </div>
                  )}
                </Section>
              )}

              {spec.features.length > 0 && (
                <Section title={specHeading('features', project)}>
                  <ol className="spec-features">
                    {spec.features.map((f) => (
                      <li key={f.id} className="spec-feature">
                        <Line
                          as="div" className="spec-feature-title" line={f.title} ctx={ctx}
                          before={<span className="num spec-feature-n">{f.n}.</span>}
                        />
                        <div className="spec-under">
                          {f.doneWhen.length > 0 ? (
                            <>
                              <p className="label">Done when</p>
                              <ul className="spec-list">
                                {f.doneWhen.map((d) => <Line key={d.cardId} as="li" line={d} ctx={ctx} />)}
                              </ul>
                            </>
                          ) : (
                            <p className="spec-gap" title="A coding agent would have to guess when this is finished.">No “done when”</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </Section>
              )}

              {spec.outOfScope.length > 0 && (
                <Section title={specHeading('outOfScope', project)}><Lines lines={spec.outOfScope} ctx={ctx} /></Section>
              )}

              {spec.screens.length > 0 && (
                <Section title={sketch.section}>
                  {spec.screens.map((sc) => {
                    const shown = sc.shows.map((id) => featureById.get(id)).filter((f): f is SpecFeature => !!f);
                    return (
                      <div key={sc.id} className="spec-screen">
                        <div className="spec-screen-sketch">
                          <WireSketch wire={sc.wire} tone="ink" name={sc.name.text} width={sc.wire.device === 'desktop' ? 300 : 200} />
                        </div>
                        <div className="spec-screen-words">
                          <Line
                            as="div" className="spec-screen-name" line={sc.name} ctx={ctx}
                            after={sc.isStart ? <span className="tag tag--pass spec-after">Start</span> : null}
                          />
                          {sc.wire.els.length > 0 ? (
                            <ol className="spec-els">
                              {sc.wire.els.map((el) => (
                                <li key={el.id}>
                                  <span className="tag">{el.type}</span>
                                  <span>{el.label}</span>
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <p className="spec-gap">Nothing drawn</p>
                          )}
                          {shown.length > 0 && <Covers label="Shows" features={shown} />}
                        </div>
                      </div>
                    );
                  })}
                </Section>
              )}

              {uses.length > 0 && (
                <Section title={sketch.section}>
                  {uses.map((u) => {
                    const covered = u.shows.map((id) => featureById.get(id)).filter((f): f is SpecFeature => !!f);
                    return (
                      <div key={u.id} className="spec-use">
                        <Line
                          as="div" className={typed ? 'spec-use-name mono' : 'spec-use-name'} line={u.name} ctx={ctx}
                          after={sketch.hasStart && u.isStart ? <span className="tag tag--pass spec-after">{capFirst(sketch.startSet)}</span> : null}
                        />
                        <div className="spec-under">
                          {covered.length > 0 ? (
                            <Covers label={project === 'problem' ? 'Tries' : 'Covers'} features={covered} />
                          ) : (
                            <p className="spec-gap" title={`A coding agent would not know what this ${sketch.one} is for.`}>No {featureWord.one} named</p>
                          )}
                          {u.examples.length > 0 ? (
                            <>
                              <p className="label">{capFirst(exampleLabel)}</p>
                              <ul className="spec-list">
                                {u.examples.map((l) => <Line key={l.cardId} as="li" line={l} ctx={ctx} />)}
                              </ul>
                            </>
                          ) : (
                            <p className="spec-gap" title="A coding agent would have to guess.">
                              {exampleLabel === 'for example' ? 'No example' : `No “${exampleLabel}”`}
                            </p>
                          )}
                          {u.guards.length > 0 ? (
                            <>
                              <p className="label">{capFirst(guardLabel)}</p>
                              <ul className="spec-list">
                                {u.guards.map((l) => <Line key={l.cardId} as="li" line={l} ctx={ctx} />)}
                              </ul>
                            </>
                          ) : sketch.rules.real === 'every-guard' ? (
                            <p className="spec-gap" title="A coding agent would have to guess.">No “{guardLabel}”</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </Section>
              )}

              {spec.data.length > 0 && (
                <Section title={specHeading('data', project)}><Lines lines={spec.data} ctx={ctx} /></Section>
              )}
              {spec.rules.length > 0 && (
                <Section title="Rules"><Lines lines={spec.rules} ctx={ctx} /></Section>
              )}

              {spec.clarifications.length > 0 && (
                <Section title="Clarifications">
                  <dl className="spec-qa">
                    {spec.clarifications.map((c) => (
                      <div key={c.q.cardId} className="spec-qa-pair">
                        <Line
                          as="dt" line={c.q} ctx={ctx}
                          after={c.askedBy ? <span className="tag spec-after">{askedBy(c.askedBy)}</span> : null}
                        />
                        <Line as="dd" line={c.a} ctx={ctx} />
                      </div>
                    ))}
                  </dl>
                </Section>
              )}

              {spec.openQuestions.length > 0 && (
                <Section title="Open questions" tone="cut">
                  <ul className="spec-list">
                    {spec.openQuestions.map((l) => <Line key={l.cardId} as="li" line={l} ctx={ctx} />)}
                  </ul>
                </Section>
              )}
            </>
          )}

          {/* the decision record's, not the spec's: only with provenance showing */}
          {prov && spec.dropped.length > 0 && (
            <section className="spec-section spec-dropped" aria-label="Dropped along the way">
              <h2 className="spec-h">Dropped</h2>
              <ul>
                {spec.dropped.map((d, i) => (
                  <li key={`${d.name}-${i}`}>
                    <span className="spec-dropped-name">{d.name}</span>
                    {d.reason ? <span className="spec-dropped-why">“{d.reason}”</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </main>
    </div>
  );
}

export default SpecPage;
