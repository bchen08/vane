/**
 * /orchard/:assignmentId — the roster: the class in one table. Four numbers, the help asked for in one small
 * row, then a row per student (tree, stage, checks, decisions, defence, grade). A row opens the process view.
 * "To read" is the read list (CLAUDE.md §4.10): every handed-in sheet whose record raises a question, and a
 * fixed-seed draw from the rest. A row on it carries one neutral mark and does not say why it is there — nor
 * how many flags it has: those are read inside the sheet, after the student's own words. Nothing here grades anybody.
 * Words are scarce on purpose (CLAUDE.md §8): what a number means is in its `title`.
 */
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { OrchardResponse, OrchardRow, PilotFeedback, StageId, Summary, TreeResponse } from '../../../shared/types';
import { HELPER } from '../../../shared/names';
import { READ_AT_LEAST } from '../../../shared/ledger';
import { replay } from '../../../shared/reducer';
import { normalizeSettings, runChecks } from '../../../shared/checks';
import { sumHelp } from '../../../shared/ledger';
import { api } from '../lib/api';
import { useGrove } from '../lib/store';
import { MiniTree } from '../tree/MiniTree';
import { Check, Speech } from '../ui/icons';
import {
  DecisionMeter, InstructorBar, Popover, Seg, courseUrlOf, stageName, checkLabelFor, outcomesInWords,
  dayAndTime, minSec, errText, plural,
} from './marks';
import './instructor.css';

type Sort = 'name' | 'furthest' | 'read' | 'handed' | 'call';
type Stuck = { id: string; label: string; stage: StageId; failing: number; of: number };

/** [value, the word on the control, what it orders by] */
const SORTS: [Sort, string, string][] = [
  ['name', 'Name', 'By name'],
  ['furthest', 'Stage', 'Furthest along first'],
  ['read', 'To read', 'Sheets to read closely first'],
  ['handed', 'Handed in', 'Handed in first'],
  ['call', 'Call order', 'The order to call them for the defence: a fixed shuffle, so being first means nothing'],
];

function Stat(p: { num: ReactNode; what: string; title?: string }) {
  return (
    <div className="stat" title={p.title}>
      <div className="stat-num">{p.num}</div>
      <div className="stat-what">{p.what}</div>
    </div>
  );
}

/** A sheet to read closely is done once its questions have been asked in person and marked. */
const asked = (r: OrchardRow) => (r.summary.defence?.asked ?? 0) >= (r.defenceToAsk ?? 0);
const hasCallOrder = (r: OrchardRow) => typeof r.callOrder === 'number';

/** Help across the class: what the server sent, else the rows' own counts added up, else nothing. */
function classHelp(data: OrchardResponse): Summary['help'] | null {
  if (data.help) return data.help;
  const parts = data.rows.map((r) => r.summary?.help).filter((h): h is Summary['help'] => !!h);
  return parts.length ? sumHelp(parts) : null;
}

export default function OrchardPage() {
  const { assignmentId = '' } = useParams();
  const navigate = useNavigate();
  const me = useGrove((s) => s.me);
  const loadMe = useGrove((s) => s.loadMe);
  const [data, setData] = useState<OrchardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('name');
  const [stuck, setStuck] = useState<Stuck[] | null>(null);

  // the pilot slip
  const [showed, setShowed] = useState<PilotFeedback['showedWhatNeeded'] | null>(null);
  const [caught, setCaught] = useState<PilotFeedback['caughtSomething'] | null>(null);
  const [notes, setNotes] = useState('');
  const [slip, setSlip] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [slipError, setSlipError] = useState<string | null>(null);

  useEffect(() => { if (!me) loadMe().catch(() => undefined); }, [me, loadMe]);

  useEffect(() => {
    let live = true;
    api<OrchardResponse>(`/api/assignments/${assignmentId}/orchard`)
      .then((r) => { if (live) { setData(r); setError(null); } })
      .catch((e) => { if (live) setError(errText(e)); });
    return () => { live = false; };
  }, [assignmentId]);

  // which checks the class is stuck on — fetched lazily, one tree at a time, after the roster is drawn
  useEffect(() => {
    if (!data || !data.rows.length) return;
    let live = true;
    (async () => {
      const tally = new Map<string, Stuck>();
      let seen = 0;
      for (const row of data.rows) {
        try {
          const t = await api<TreeResponse>(`/api/trees/${row.meta.id}`);
          if (!live) return;
          if (!t.events.length) continue;
          const s = replay(t.events);
          seen += 1;
          for (const c of runChecks(s, s.tip, data.assignment.settings)) {
            if (c.given) continue; // settled by what came with the assignment — nobody can be stuck on it
            const e = tally.get(c.id) ?? { id: c.id, label: checkLabelFor(c, s.project), stage: c.stage, failing: 0, of: 0 };
            if (!c.pass) e.failing += 1;
            tally.set(c.id, e);
          }
        } catch { /* a tree we can't read just doesn't count */ }
      }
      if (!live) return;
      setStuck([...tally.values()].filter((e) => e.failing > 0).map((e) => ({ ...e, of: seen }))
        .sort((a, b) => b.failing - a.failing || a.stage - b.stage).slice(0, 3));
    })();
    return () => { live = false; };
  }, [data]);

  const canCall = !!data?.rows.some(hasCallOrder);
  const sortNow: Sort = sort === 'call' && !canCall ? 'name' : sort;

  const rows = useMemo(() => {
    const r = [...(data?.rows ?? [])];
    const byName = (a: OrchardRow, b: OrchardRow) => a.meta.studentName.localeCompare(b.meta.studentName);
    if (sortNow === 'name') r.sort(byName);
    if (sortNow === 'furthest') r.sort((a, b) => b.stageReached - a.stageReached || b.checksPassed - a.checksPassed || byName(a, b));
    if (sortNow === 'read') r.sort((a, b) => Number(!!b.read) - Number(!!a.read) || Number(asked(a)) - Number(asked(b)) || byName(a, b));
    if (sortNow === 'handed') r.sort((a, b) => Number(!!b.meta.submittedAt) - Number(!!a.meta.submittedAt) || (a.meta.submittedAt ?? '').localeCompare(b.meta.submittedAt ?? '') || byName(a, b));
    if (sortNow === 'call') r.sort((a, b) => (a.callOrder ?? Infinity) - (b.callOrder ?? Infinity) || byName(a, b));
    return r;
  }, [data, sortNow]);

  if (error || !data) {
    return (
      <div className="ins">
        <InstructorBar assignment={me?.assignment ?? null} current="roster" courseUrl={courseUrlOf(me?.launch)} heading />
        <main className="page">
          {error ? <p className="note note--error" role="alert">{error}</p> : <p className="quiet" role="status">Opening…</p>}
        </main>
      </div>
    );
  }

  const { assignment, notStarted } = data;
  const setUp = normalizeSettings(assignment.settings);
  const everyone = data.rows.length + notStarted.length;
  const handedIn = data.rows.filter((r) => r.meta.submittedAt).length;
  const gradedCount = data.rows.filter((r) => r.meta.grade).length;
  const toRead = data.rows.filter((r) => r.read);
  const readDone = toRead.filter(asked).length;
  const draw = setUp.readOneIn;
  const readTitle = `${plural(toRead.length, 'handed-in sheet')} to read closely: every one whose record raises a question`
    + (draw > 0 ? `, and ${draw === 1 ? 'every other one' : `one in ${draw} of the rest (at least ${READ_AT_LEAST}), drawn at random`}` : '')
    + `. ${readDone} asked.`;
  const timed = data.rows.filter((r) => r.meta.grade && r.meta.grade.gradingSeconds > 0);
  const avgSeconds = timed.length ? timed.reduce((n, r) => n + (r.meta.grade?.gradingSeconds ?? 0), 0) / timed.length : 0;
  const help = classHelp(data);
  const calling = sortNow === 'call';

  const sendSlip = async () => {
    if (!showed || !caught) { setSlipError('Answer both first.'); return; }
    setSlip('sending'); setSlipError(null);
    try {
      const body: PilotFeedback = { assignmentId, showedWhatNeeded: showed, caughtSomething: caught, notes };
      await api('/api/feedback', { method: 'POST', body });
      setSlip('sent');
    } catch (e) { setSlipError(errText(e)); setSlip('idle'); }
  };

  const open = (e: MouseEvent, treeId: string) => {
    // the name is a real link; a click anywhere else on the row follows it
    if ((e.target as HTMLElement).closest('a, button, input, select, textarea')) return;
    navigate(`/process/${treeId}`);
  };

  return (
    <div className="ins">
      <InstructorBar assignment={assignment} current="roster" courseUrl={courseUrlOf(me?.launch)} heading />
      <main className="page">
        <section className="stats" aria-label="The class in numbers">
          <Stat num={<>{data.rows.length}<span className="ro-of">/{everyone}</span></>} what="Started" title={`${data.rows.length} of ${everyone} have started a sheet`} />
          <Stat num={handedIn} what="Handed in" />
          <Stat num={gradedCount} what="Graded" />
          <Stat num={toRead.length ? <>{readDone}<span className="ro-of">/{toRead.length}</span></> : 0} what="To read" title={readTitle} />
        </section>

        <div className="ro-tools">
          {help ? (
            <dl className="ro-help" aria-label="Help asked for">
              <div title="Sentence openers shown on an empty line"><dt>Openers</dt><dd>{help.questions}</dd></div>
              <div title="Worked examples shown"><dt>Examples</dt><dd>{help.examples}</dd></div>
              <div title={`Starts asked for · ${help.startsInked} inked · ${help.startsFollowed} then built on`}><dt>Starts</dt><dd>{help.starts}</dd></div>
            </dl>
          ) : <span />}
          <div className="row">
            <select className="field field--sm ro-sort" aria-label="Order by" title={SORTS.find(([v]) => v === sortNow)?.[2]}
              value={sortNow} onChange={(e) => setSort(e.target.value as Sort)}>
              {SORTS.filter(([v]) => v !== 'call' || canCall).map(([v, text]) => <option key={v} value={v}>{text}</option>)}
            </select>
            <Popover className="btn btn--quiet btn--sm" title="Two questions, when you have graded a few" label="Feedback"
              button={<>{slip === 'sent' ? <Check size={14} /> : <Speech size={14} />} Feedback</>}>
              {() => (slip === 'sent' ? <p className="ro-slip-done"><Check size={14} /> Sent</p> : (
                <div className="ro-slip">
                  <div className="ro-q"><span>Did it show you what you needed?</span>
                    <Seg label="Did it show you what you needed?" value={showed} onPick={setShowed} options={[['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No']]} /></div>
                  <div className="ro-q"><span>Did it catch anything you would have missed?</span>
                    <Seg label="Did it catch anything you would have missed?" value={caught} onPick={setCaught} options={[['yes', 'Yes'], ['no', 'No']]} /></div>
                  <textarea className="field field--sm" rows={2} aria-label="Anything else?" placeholder="Anything else?" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  {slipError && <p className="note note--error" role="alert">{slipError}</p>}
                  <div className="row row--between">
                    <span className="num small quiet" title="Sheets you have graded · average time on each">
                      {timed.length ? <>{timed.length} graded · {minSec(avgSeconds)} avg</> : null}
                    </span>
                    <button type="button" className="btn btn--primary btn--sm" onClick={sendSlip} disabled={slip === 'sending'}>Send</button>
                  </div>
                </div>
              ))}
            </Popover>
          </div>
        </div>

        <section className="panel ro-panel" aria-label="Students">
          {data.rows.length > 0 ? (
            <div className="ro-scroll">
              <table className="table table--rows ro-table">
                <thead>
                  <tr>
                    {calling && <th className="is-num" scope="col" title="The order to call them in: a fixed shuffle, so being first means nothing">Call</th>}
                    <th scope="col">Student</th>
                    <th scope="col">Tree</th>
                    <th scope="col">Stage</th>
                    <th className="is-num" scope="col" title="Checks met on the page">Checks</th>
                    <th scope="col" title={`Own · reworded · taken from ${HELPER.the} as written`}>Decisions</th>
                    <th className="is-num" scope="col" title="Defence prompts marked, of those to ask">Defence</th>
                    <th className="is-num" scope="col">Grade</th>
                    <th scope="col"><span className="sr-only">Status</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const s = r.summary;
                    const marked = s.defence?.asked ?? 0;
                    const said = outcomesInWords(s.defence) || undefined;
                    return (
                      <tr key={r.meta.id} onClick={(e) => open(e, r.meta.id)}>
                        {calling && <td className="is-num">{r.callOrder ?? ''}</td>}
                        <td>
                          <Link className="ro-name" to={`/process/${r.meta.id}`}>{r.meta.studentName}</Link>
                          <div className="ro-sub quiet">{r.meta.title || 'Untitled'}</div>
                        </td>
                        <td className="ro-tree"><MiniTree shape={r.shape} size={40} /></td>
                        <td className="ro-nowrap"><span className="num quiet">{r.stageReached}</span> {stageName(r.stageReached, setUp.project)}</td>
                        <td className="is-num">{r.checksPassed}/{r.checksTotal}</td>
                        <td>{s.total > 0 && <div className="ro-dec"><DecisionMeter summary={s} /></div>}</td>
                        <td className="is-num" title={said}>
                          {typeof r.defenceToAsk === 'number' ? `${marked}/${r.defenceToAsk}` : marked > 0 ? marked : ''}
                        </td>
                        <td className="is-num">{r.meta.grade ? `${r.meta.grade.score}/${r.meta.grade.max}` : ''}</td>
                        <td>
                          <span className="ro-status">
                            {r.meta.submittedAt && <span className="tag" title={dayAndTime(r.meta.submittedAt)}>Handed in</span>}
                            {r.read && (asked(r)
                              ? <span className="tag ro-read" title="Read closely: its questions have been asked"><Check size={12} /> Read</span>
                              : <span className="tag ro-read" title="To read closely, and to ask three questions instead of one">To read</span>)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="panel-body quiet">Nobody has started.</p>
          )}
        </section>
        {notStarted.length > 0 && (
          <p className="ro-bare small quiet"><span className="label">Not started</span> {notStarted.map((u) => u.name).join(', ')}</p>
        )}

        {stuck && stuck.length > 0 && (
          <section className="ro-stuck" aria-labelledby="ro-stuck">
            <h2 className="label" id="ro-stuck" title="The checks most of the class has not met yet">Stuck on</h2>
            <ul>
              {stuck.map((s) => (
                <li key={s.id} title={`${stageName(s.stage, setUp.project)} · ${s.failing} of ${s.of} have not got it yet`}>
                  <span className="ro-stuck-what">{s.label}</span>
                  <span className="ro-stuck-bar" aria-hidden="true"><i style={{ width: `${s.of ? (s.failing / s.of) * 100 : 0}%` }} /></span>
                  <span className="num">{s.failing}/{s.of}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
