/**
 * /settings/:assignmentId — the assignment, one tab at a time: Project · Given · Agent · Help · Points · Defence.
 * Plain rows, names only (CLAUDE.md §8); what a control means is in its `title`. Nothing is saved until the
 * instructor saves, and what is saved reaches sheets started from then on.
 */
import { HELPER } from '../../../shared/names';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  AiStagePolicy, Assignment, AssignmentSettings, CardKind, GivenKind, GivenMark, OrchardResponse, ProjectType, StageId,
} from '../../../shared/types';
import { STAGE_IDS } from '../../../shared/types';
import {
  CHECKS, DEFENCE_POINTS_LIMIT, GIVEN_LIMIT, HELP_EXTRA_LIMIT, READ_ONE_IN_LIMIT,
  checkGiven, checkHelp, followThroughPoints, givenCheckIds, maxPointsFor, normalizeSettings,
} from '../../../shared/checks';
import {
  CHILD_OF, GIVEN_KINDS, GIVEN_KIND_STAGE, PROJECTS, checkLabel, kindLabel, kindsForStage, projectDef, stageDef,
} from '../../../shared/stages';
import { newId } from '../../../shared/ids';
import { api } from '../lib/api';
import { useGrove } from '../lib/store';
import { Check, Cross, Lock } from '../ui/icons';
import { InstructorBar, courseUrlOf, errText } from './marks';
import './settings.css';

type Tab = 'project' | 'given' | 'agent' | 'help' | 'points' | 'defence';
const TABS: [Tab, string][] = [
  ['project', 'Project'], ['given', 'Given'], ['agent', HELPER.name], ['help', 'Help'], ['points', 'Points'], ['defence', 'Defence'],
];

/** The pages a mark can be given on (every page but Sketch), each with the kinds that live there. */
const GIVEN_PAGES: { stage: StageId; kinds: GivenKind[] }[] = STAGE_IDS
  .map((stage) => ({ stage, kinds: GIVEN_KINDS.filter((k) => GIVEN_KIND_STAGE[k] === stage) }))
  .filter((p) => p.kinds.length > 0);

const defaultPoints = (): Record<string, number> => Object.fromEntries(CHECKS.map((c) => [c.id, c.defaultPoints]));

/** The give line's placeholder: what a mark of that kind is, in a few words. */
function givePrompt(kind: GivenKind, project: ProjectType): string {
  if (project === 'problem') {
    switch (kind) {
      case 'observation': return 'Something to notice about the problem…';
      case 'person': return 'Who needs the answer…';
      case 'problem': return 'The problem, in one sentence…';
      case 'today': return 'A small case worked by hand…';
      case 'signal': return 'How they’d know it is right and fast enough…';
      case 'approach': return 'The way to solve it…';
      case 'feature': return 'A step it must take…';
      case 'cut': return 'Something it need not handle…';
      case 'data': return 'Something it keeps while it runs…';
      case 'rule': return 'A limit or a rule it must keep…';
      default: return 'A line…';
    }
  }
  switch (kind) {
    case 'observation': return 'Something that keeps happening…';
    case 'person': return 'Who it happens to…';
    case 'problem': return 'The problem, in one sentence…';
    case 'today': return 'How people get by today…';
    case 'signal': return 'How they’d know it got better…';
    case 'approach': return 'The approach to take…';
    case 'feature': return 'A feature it must have…';
    case 'cut': return 'Something it must leave out…';
    case 'data': return project === 'app' ? 'Something the app remembers…' : 'Something it reads, writes or keeps…';
    case 'rule': return 'A rule it must always keep…';
    default: return 'A line…';
  }
}

const capFirst = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const stageName = (stage: StageId, project: ProjectType) => stageDef(stage, project).name || `Stage ${stage}`;
/** A kind as this project words it, as a form label: "The problem", "Command". */
const kindName = (kind: CardKind, project: ProjectType) => capFirst(kindLabel(kind, project) || kind);
const labelOfCheck = (c: { id: string; label: string }, project: ProjectType) => checkLabel(c.id, project) ?? c.label;
/** The lines of a page: its own top-level kinds — never a child kind, a question, an answer or a note. */
const linesOf = (stage: StageId, project: ProjectType): CardKind[] => kindsForStage(stage, project).filter((k) => !CHILD_OF[k]);

/** The agent's moves, a word each; what each does on this kind of project is the column's title. */
function moves(project: ProjectType): { key: keyof AiStagePolicy; name: string; does: string }[] {
  return [
    { key: 'skeptic', name: 'Skeptic', does: 'Pokes holes: pencilled questions pinned to marks' },
    { key: 'sketcher', name: 'Sketcher', does: projectDef(project).sketch.pencil },
    { key: 'starter', name: 'Start', does: 'One pencilled idea for a stuck student. It is recorded, and inked only with a reason.' },
  ];
}

/** Whether the server kept the brief, the help and the defence as they were set. */
function keptAsSet(kept: AssignmentSettings, set: AssignmentSettings): boolean {
  return kept.project === set.project
    && kept.given.length === set.given.length
    && kept.given.every((g, i) => g.id === set.given[i].id && g.kind === set.given[i].kind && g.text === set.given[i].text)
    && STAGE_IDS.every((st) => kept.ai.stages[st].starter === set.ai.stages[st].starter)
    && kept.help.questions === set.help.questions
    && kept.help.examples === set.help.examples
    && kept.help.extra.length === set.help.extra.length
    && kept.help.extra.every((e, i) => e.kind === set.help.extra[i].kind && e.text === set.help.extra[i].text)
    && kept.defencePoints === set.defencePoints
    && kept.readOneIn === set.readOneIn;
}

/** A text field that grows with what is typed in it. Enter adds; Escape clears. */
function GrowingField(p: {
  value: string; placeholder?: string; label: string; disabled?: boolean;
  onChange: (v: string) => void; onEnter: () => void; register?: (el: HTMLTextAreaElement | null) => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight + 2}px`;
  }, [p.value]);
  return (
    <textarea
      ref={(el) => { ref.current = el; p.register?.(el); }}
      rows={1} className="field" value={p.value} placeholder={p.placeholder} aria-label={p.label} disabled={p.disabled}
      onChange={(e) => p.onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); p.onEnter(); }
        else if (e.key === 'Escape') p.onChange('');
      }}
    />
  );
}

/** Loads the assignment (and how many sheets are already started), then lays the settings out. */
export default function SettingsPage() {
  const { assignmentId = '' } = useParams();
  const [loaded, setLoaded] = useState<{ assignment: Assignment; started: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = useGrove((st) => st.me);
  const loadMe = useGrove((st) => st.loadMe);
  // the bar's way back to the course comes from how this session was launched
  useEffect(() => { if (!me) loadMe().catch(() => undefined); }, [me, loadMe]);
  const courseUrl = courseUrlOf(me?.launch);

  useEffect(() => {
    let live = true;
    setLoaded(null); setError(null);
    api<OrchardResponse>(`/api/assignments/${assignmentId}/orchard`)
      .then((r) => { if (live) setLoaded({ assignment: r.assignment, started: Array.isArray(r.rows) ? r.rows.length : null }); })
      .catch((e) => { if (live) setError(errText(e)); });
    return () => { live = false; };
  }, [assignmentId]);

  if (error || !loaded) {
    return (
      <div className="set">
        <InstructorBar assignment={me?.assignment?.id === assignmentId ? me.assignment : null} current="settings" courseUrl={courseUrl} heading />
        <main className="set-col">
          {error
            ? <p className="note note--error" role="alert">{error}</p>
            : <p className="quiet" role="status">Opening…</p>}
        </main>
      </div>
    );
  }
  return (
    <SettingsSheet key={loaded.assignment.id} assignmentId={assignmentId} assignment={loaded.assignment}
      started={loaded.started} courseUrl={courseUrl} />
  );
}

/**
 * The settings themselves. `started` is how many sheets students have already started on this assignment
 * (null when that is not known); those keep what they were started with.
 */
export function SettingsSheet(p: { assignmentId: string; assignment: Assignment; started: number | null; courseUrl?: string | null }) {
  const { assignmentId, started } = p;
  const [assignment, setAssignment] = useState<Assignment>(p.assignment);
  const [s, setS] = useState<AssignmentSettings>(() => normalizeSettings(p.assignment.settings));
  const [tab, setTab] = useState<Tab>('project');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [dirty, setDirty] = useState(false);
  const [giveDraft, setGiveDraft] = useState<{ kind: GivenKind | null; text: string }>({ kind: null, text: '' });
  const [giveError, setGiveError] = useState<string | null>(null);
  const [exDraft, setExDraft] = useState<{ kind: CardKind | null; text: string }>({ kind: null, text: '' });
  const [exError, setExError] = useState<string | null>(null);
  const giveLine = useRef<HTMLTextAreaElement | null>(null);
  const exLine = useRef<HTMLTextAreaElement | null>(null);

  const change = (next: AssignmentSettings) => { setS(next); setSaved('idle'); setDirty(true); setError(null); };

  const project = s.project;
  const def = projectDef(project);
  const MOVES = moves(project);

  // ── what comes with the assignment
  const given = s.given;
  const full = given.length >= GIVEN_LIMIT;
  const countOf = (kind: GivenKind) => given.filter((g) => g.kind === kind).length;
  /** The page asks for exactly one problem sentence, so only one can be given. */
  const oneOnly = (kind: GivenKind) => kind === 'problem' && countOf('problem') >= 1;
  const giveKind: GivenKind = giveDraft.kind && !oneOnly(giveDraft.kind) ? giveDraft.kind : GIVEN_KINDS.find((k) => !oneOnly(k)) ?? GIVEN_KINDS[0];
  const give = () => {
    const text = giveDraft.text.trim();
    if (!text || full) return;
    const mark: GivenMark = { id: newId('g'), stage: GIVEN_KIND_STAGE[giveKind], kind: giveKind, text };
    const next = [...given, mark];
    const wrong = checkGiven(next);
    if (wrong) { setGiveError(wrong); return; }
    setGiveError(null);
    setGiveDraft({ kind: giveKind, text: '' });
    change({ ...s, given: next });
    window.setTimeout(() => giveLine.current?.focus(), 0);
  };
  const takeOff = (mark: GivenMark) => {
    change({ ...s, given: given.filter((g) => g.id !== mark.id) });
    setGiveError(null);
  };

  // ── what that does to the rubric
  const aside = new Set(givenCheckIds(given));
  const asideChecks = CHECKS.filter((c) => aside.has(c.id));
  const pointsOf = (id: string, fallback: number) => s.points[id] ?? fallback;
  const allPoints = CHECKS.reduce((n, c) => n + pointsOf(c.id, c.defaultPoints), 0);
  /** What a sheet started with these settings is out of: its checks, plus the defence line when it has one. */
  const outOf = maxPointsFor(s);
  const samePoints = (preset: Record<string, number>) => CHECKS.every((c) => pointsOf(c.id, c.defaultPoints) === (preset[c.id] ?? c.defaultPoints));
  const usePoints = (preset: Record<string, number>) => change({ ...s, points: { ...s.points, ...preset } });

  const toggle = (st: StageId, move: keyof AiStagePolicy) =>
    change({ ...s, ai: { ...s.ai, stages: { ...s.ai.stages, [st]: { ...s.ai.stages[st], [move]: !s.ai.stages[st][move] } } } });
  const num = (v: string, min: number, max = Number.MAX_SAFE_INTEGER) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
  };

  // ── when a student is stuck: the worksheet's own help, and the instructor's own examples
  const help = s.help;
  const extraFull = help.extra.length >= HELP_EXTRA_LIMIT;
  const exPages = STAGE_IDS.map((stage) => ({ stage, kinds: linesOf(stage, project) })).filter((x) => x.kinds.length > 0);
  const exKinds = exPages.flatMap((x) => x.kinds);
  const exKind: CardKind = exDraft.kind && exKinds.includes(exDraft.kind) ? exDraft.kind : exKinds[0];
  const addExample = () => {
    const text = exDraft.text.trim();
    if (!text || extraFull) return;
    const next = { ...help, extra: [...help.extra, { kind: exKind, text }] };
    const wrong = checkHelp(next);
    if (wrong) { setExError(wrong); return; }
    setExError(null);
    setExDraft({ kind: exKind, text: '' });
    change({ ...s, help: next });
    window.setTimeout(() => exLine.current?.focus(), 0);
  };
  const removeExample = (at: number) => {
    setExError(null);
    change({ ...s, help: { ...help, extra: help.extra.filter((_, i) => i !== at) } });
  };

  const save = async () => {
    // a line typed but not given would be lost on save — say so rather than drop it or add it unasked
    if (!full && giveDraft.text.trim()) {
      setTab('given');
      setError(`A “${kindName(giveKind, project)}” line is typed but not given. Give it or clear it, then save.`);
      window.setTimeout(() => giveLine.current?.focus(), 0);
      return;
    }
    if (!extraFull && exDraft.text.trim()) {
      setTab('help');
      setError('An example is typed but not added. Add it or clear it, then save.');
      window.setTimeout(() => exLine.current?.focus(), 0);
      return;
    }
    setSaved('saving'); setError(null);
    try {
      const r = await api<{ assignment?: Assignment }>(`/api/assignments/${assignmentId}/settings`, { method: 'PUT', body: s });
      setSaved('saved'); setDirty(false);
      if (r?.assignment?.settings) {
        // show what the server kept, and say so if that is not what was set
        const kept = normalizeSettings(r.assignment.settings);
        setAssignment(r.assignment);
        setS(kept);
        if (!keptAsSet(kept, s)) setError('Saved, but not everything was kept as you set it. This is what was kept.');
      }
    } catch (e) { setError(errText(e)); setSaved('idle'); }
  };

  const kindSelect = (value: string, pages: { stage: StageId; kinds: CardKind[] }[], label: string, onPick: (k: string) => void, off?: (k: CardKind) => boolean) => (
    <select className="field" value={value} aria-label={label} onChange={(e) => onPick(e.target.value)}>
      {pages.map(({ stage, kinds }) => (
        <optgroup key={stage} label={`${stage} · ${stageName(stage, project)}`}>
          {kinds.map((k) => <option key={k} value={k} disabled={off?.(k)}>{kindName(k, project)}</option>)}
        </optgroup>
      ))}
    </select>
  );

  // ───────── the six tabs ─────────

  const projectTab = (
    <>
      <div className="set-choices" role="radiogroup" aria-label="What they are making">
        {PROJECTS.map((pr) => {
          const on = project === pr.id;
          return (
            <label key={pr.id} className={`set-choice${on ? ' is-on' : ''}`} title={pr.blurb}>
              <input type="radio" name="set-project" value={pr.id} checked={on} onChange={() => change({ ...s, project: pr.id })} />
              <span>{pr.name}</span>
            </label>
          );
        })}
      </div>
      <p className="set-asks quiet" aria-live="polite" title="What the Sketch page asks on this kind of project">{def.sketch.question}</p>
    </>
  );

  const givenTab = (
    <>
      <div className="set-add" role="group" aria-label="Give a mark">
        {kindSelect(giveKind, GIVEN_PAGES, 'The kind of mark', (k) => { setGiveDraft({ ...giveDraft, kind: k as GivenKind }); setGiveError(null); },
          (k) => oneOnly(k as GivenKind))}
        <GrowingField label={givePrompt(giveKind, project)} placeholder={givePrompt(giveKind, project)} value={giveDraft.text} disabled={full}
          onChange={(v) => { setGiveDraft({ ...giveDraft, text: v }); setGiveError(null); setError(null); }} onEnter={give}
          register={(el) => { giveLine.current = el; }} />
        <button type="button" className="btn" disabled={full || !giveDraft.text.trim()} onClick={give}
          title="Printed on every sheet started from now on. Students cannot reword it, rub it out or cut it away.">Give</button>
        <span className={`num small set-count${full ? ' is-full' : ''}`} title={`${given.length} of ${GIVEN_LIMIT} marks given${full ? ' — take one off to give another' : ''}`}>{given.length}/{GIVEN_LIMIT}</span>
      </div>
      {giveError && <p className="note note--error" role="alert">{giveError}</p>}
      {GIVEN_PAGES.map(({ stage, kinds }) => {
        const marks = given.filter((g) => kinds.includes(g.kind));
        if (!marks.length) return null;
        return (
          <section key={stage} className="set-group" aria-label={stageName(stage, project)}>
            <h3 className="set-stage"><span className="num">{stage}</span> {stageName(stage, project)}</h3>
            <ul className="set-list">
              {kinds.flatMap((kind) => given.filter((g) => g.kind === kind)).map((g) => (
                <li key={g.id}>
                  <span className="set-kind">{kindName(g.kind, project)}</span>
                  <span className="set-text print">{g.text}</span>
                  <button type="button" className="icon-btn" onClick={() => takeOff(g)} title="Take it off" aria-label={`Take this off: ${g.text}`}><Cross size={14} /></button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {asideChecks.length > 0 && (
        <p className="set-aside" title="Settled by what you gave, so these checks carry no points">
          {asideChecks.map((c) => <span key={c.id} className="tag tag--given"><Lock size={11} /> {labelOfCheck(c, project)}</span>)}
          <span className="tag">out of <span className="num">{outOf}</span></span>
        </p>
      )}
    </>
  );

  const agentTab = (
    <>
      <label className="check set-switch">
        <input type="checkbox" role="switch" checked={s.ai.enabled} onChange={() => change({ ...s, ai: { ...s.ai, enabled: !s.ai.enabled } })} />
        <span>{HELPER.name} on</span>
      </label>
      <div className="set-table-wrap">
        <table className={`table set-ai${s.ai.enabled ? '' : ' is-away'}`}>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Stage</span></th>
              {MOVES.map((m) => <th key={m.key} scope="col" title={m.does}>{m.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {STAGE_IDS.map((st) => (
              <tr key={st}>
                <th scope="row"><span className="num">{st}</span> {stageName(st, project)}</th>
                {MOVES.map((m) => (
                  <td key={m.key}>
                    <label className="check">
                      <input type="checkbox" checked={!!s.ai.stages[st]?.[m.key]} disabled={!s.ai.enabled}
                        aria-label={`${m.name} on ${stageName(st, project)}`} onChange={() => toggle(st, m.key)} />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );

  const helpTab = (
    <>
      <div className="set-toggles">
        <label className="check" title="Up to three sentence openers on an empty line. The worksheet’s, not the AI’s.">
          <input type="checkbox" checked={help.questions} onChange={() => change({ ...s, help: { ...help, questions: !help.questions } })} />
          <span>Openers</span>
        </label>
        <label className="check" title="A worked example from a different project. The worksheet’s, not the AI’s.">
          <input type="checkbox" checked={help.examples} onChange={() => change({ ...s, help: { ...help, examples: !help.examples } })} />
          <span>Examples</span>
        </label>
      </div>
      <section className="set-group" aria-labelledby="set-extra">
        <h3 className="set-stage" id="set-extra" title="Shown before Grove’s own on the line each is for. Write them about a different project.">Your examples</h3>
        <div className="set-add" role="group" aria-label="Add an example of your own">
          {kindSelect(exKind, exPages, 'The line this example is for', (k) => { setExDraft({ ...exDraft, kind: k as CardKind }); setExError(null); })}
          <GrowingField label="An example of your own" placeholder="About a different project…" value={exDraft.text} disabled={extraFull}
            onChange={(v) => { setExDraft({ ...exDraft, text: v }); setExError(null); setError(null); }} onEnter={addExample}
            register={(el) => { exLine.current = el; }} />
          <button type="button" className="btn" disabled={extraFull || !exDraft.text.trim()} onClick={addExample}>Add</button>
          <span className={`num small set-count${extraFull ? ' is-full' : ''}`} title={`${help.extra.length} of ${HELP_EXTRA_LIMIT} examples${extraFull ? ' — remove one to add another' : ''}`}>{help.extra.length}/{HELP_EXTRA_LIMIT}</span>
        </div>
        {exError && <p className="note note--error" role="alert">{exError}</p>}
        {help.extra.length > 0 && (
          <ul className="set-list">
            {help.extra.map((e, i) => (
              <li key={`${i}-${e.kind}-${e.text}`}>
                <span className="set-kind">{kindName(e.kind, project)}</span>
                <span className="set-text">{e.text}</span>
                <button type="button" className="icon-btn" onClick={() => removeExample(i)} title="Remove" aria-label={`Remove this example: ${e.text}`}><Cross size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );

  const preset = samePoints(defaultPoints()) ? 'default' : samePoints(followThroughPoints()) ? 'follow' : null;
  const pointsTab = (
    <>
      <div className="row row--between">
        <span className="seg" role="group" aria-label="Preset">
          <button type="button" aria-pressed={preset === 'default'} onClick={() => usePoints(defaultPoints())}>Default</button>
          <button type="button" aria-pressed={preset === 'follow'} onClick={() => usePoints(followThroughPoints())}
            title="Moves points onto follow-through: costs, done-whens, the Sketch page, the coding agent’s questions. The rules do not change.">Follow-through</button>
        </span>
      </div>
      <div className="set-table-wrap">
        <table className="table set-points">
          {STAGE_IDS.map((st) => {
            const list = CHECKS.filter((c) => c.stage === st);
            if (!list.length) return null;
            return (
              <tbody key={st}>
                <tr><th className="set-head" colSpan={2} scope="rowgroup"><span className="num">{st}</span> {stageName(st, project)}</th></tr>
                {list.map((c) => {
                  const label = labelOfCheck(c, project);
                  // set aside by what was given: the stored number is kept, just not asked for
                  if (aside.has(c.id)) {
                    return (
                      <tr key={c.id} className="is-aside" title="Set aside by what you gave — no points">
                        <th scope="row">{label}</th>
                        <td><Lock size={14} /><span className="sr-only">Set aside</span></td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={c.id}>
                      <th scope="row"><label htmlFor={`pts-${c.id}`}>{label}</label></th>
                      <td>
                        <input id={`pts-${c.id}`} className="field field--sm field--num" type="number" min={0} step={1}
                          value={pointsOf(c.id, c.defaultPoints)}
                          onChange={(e) => change({ ...s, points: { ...s.points, [c.id]: num(e.target.value, 0) } })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
          <tfoot>
            {s.defencePoints > 0 && (
              <tr className="set-plus" title="Explained their own sheet — your judgement, not a check. Set under Defence.">
                <th scope="row">Defence</th>
                <td className="num">{s.defencePoints}</td>
              </tr>
            )}
            <tr className="set-total">
              <th scope="row">
                Total
                {asideChecks.length === 0 && allPoints !== 100 && <span className="tag" title="The checks do not add up to 100. Fine if you mean it.">not 100</span>}
              </th>
              <td className="num" aria-live="polite">{outOf}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="set-row" title="A cut, an answer to the coding agent or a reason for taking a start shorter than this is flagged for a look">
        <label htmlFor="thin-words">Flag reasons under</label>
        <input id="thin-words" className="field field--sm field--num" type="number" min={1} step={1} value={s.thinReasonWords}
          onChange={(e) => change({ ...s, thinReasonWords: num(e.target.value, 1) })} />
        <span>words</span>
      </div>
    </>
  );

  const defenceTab = (
    <>
      <div className="set-row" title="A short talk in person, from questions written out of each student’s own record. With points, the grade gains one line — Explained their own sheet — which is your judgement, not a check. At 0 there is no such line.">
        <label htmlFor="defence-points">Points</label>
        <input id="defence-points" className="field field--sm field--num" type="number" min={0} max={DEFENCE_POINTS_LIMIT} step={1}
          value={s.defencePoints} onChange={(e) => change({ ...s, defencePoints: num(e.target.value, 0, DEFENCE_POINTS_LIMIT) })} />
      </div>
      <div className="set-row" title="Every handed-in sheet whose record raises a question is read closely and asked three questions instead of one. So is a random draw from the rest — at least three — so that being read closely says nothing about a student, and a sheet with nothing flagged is still looked at. 0 draws none; 1 reads every sheet. Students are told. Applies to every sheet of this assignment, at once.">
        <label htmlFor="read-one-in">Also read one in</label>
        <input id="read-one-in" className="field field--sm field--num" type="number" min={0} max={READ_ONE_IN_LIMIT} step={1}
          value={s.readOneIn} onChange={(e) => change({ ...s, readOneIn: num(e.target.value, 0, READ_ONE_IN_LIMIT) })} />
        <span>of the rest</span>
      </div>
    </>
  );

  const body = tab === 'project' ? projectTab : tab === 'given' ? givenTab : tab === 'agent' ? agentTab
    : tab === 'help' ? helpTab : tab === 'points' ? pointsTab : defenceTab;
  const fromNowOn = 'Applies to sheets started from now on.';

  return (
    <div className="set">
      <InstructorBar assignment={assignment} current="settings" courseUrl={p.courseUrl} heading />
      <main className="set-col">
        <section className="panel set-panel">
          <div className="tabs set-tabs" role="tablist" aria-label="Settings">
            {TABS.map(([id, text]) => (
              <button key={id} type="button" role="tab" id={`set-tab-${id}`} className="tab" aria-selected={tab === id} aria-controls="set-pane"
                onClick={() => setTab(id)}>
                {text}{id === 'given' && given.length > 0 && <span className="set-badge num">{given.length}</span>}
              </button>
            ))}
          </div>
          <div className="set-pane" id="set-pane" role="tabpanel" aria-labelledby={`set-tab-${tab}`}>{body}</div>
        </section>
        <div className="set-save">
          <button type="button" className="btn btn--primary" onClick={save} disabled={saved === 'saving'} title={fromNowOn}>Save</button>
          <span className="set-state" role="status">
            {saved === 'saved' ? <><Check size={14} /><span className="sr-only">Saved</span></>
              : dirty ? <><i className="set-dot" title="Not saved yet" /><span className="sr-only">Not saved yet</span></> : null}
          </span>
          {dirty && started !== null && started > 0 && (
            <span className="tag" title={`${fromNowOn} The ${started === 1 ? 'one sheet' : `${started} sheets`} already started ${started === 1 ? 'keeps' : 'keep'} what ${started === 1 ? 'it was' : 'they were'} started with.`}>
              <span className="num">{started}</span> started
            </span>
          )}
          {error && <span className="note note--error" role="alert">{error}</span>}
          <Link className="btn btn--quiet set-save-back" to={`/orchard/${assignmentId}`}>Back</Link>
        </div>
      </main>
    </div>
  );
}
