/**
 * HandoffPanel — page six, after the marks: one quiet block (CLAUDE.md §8 "Hand off").
 *
 *   Dry run · Real agent
 *   the coding agent's questions, once — open ones first, each with its answer line under it
 *   what earlier pages still lack, as short rows (only when something is)
 *   Export · Hand in — or, once handed in, one line: when, and the fingerprint
 *
 * Invariant 6: the agent's questions are answered by the student alone. Nothing here offers the helper —
 * no draft, no suggestion; a question cannot be rubbed out or reworded, only answered.
 * Invariant 3: every export is compiled server-side from ink on the living line.
 * There is no "build now" button: an agent reads and asks; the student answers.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { saved, useGrove } from '../lib/store';
import { saveDrafts } from '../lib/drafts';
import { api } from '../lib/api';
import { CheckCircle, Circle, LinkIcon, Play } from '../ui/icons';
import { WriteLine } from '../sheet/WriteLine';
import { runChecks } from '../../../shared/checks';
import { cardsInView, isCut, isGiven, openQuestions, pathTo } from '../../../shared/view';
import { stageDef } from '../../../shared/stages';
import type {
  AppendResponse, Card, CheckResult, HandoffInfo, HandoffResponse, ProjectType, StageId, TreeResponse, TreeState,
  VerifyResponse,
} from '../../../shared/types';
import { CopyButton, ExportMenu, askedBy, useDismiss } from './parts';
import './handoff.css';

/** The most a hand-in note can hold (the server keeps this many characters). */
const NOTE_LIMIT = 2000;
const HERE: StageId = 6;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function message(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'That did not go through. Try again.';
}
/** "5 Dec, 19:19" */
function when(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}
/** Agent URLs may come back relative; an agent outside the browser needs the whole address. */
function abs(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
}
function stageName(id: StageId, project: ProjectType): string {
  return stageDef(id, project)?.name ?? `Stage ${id}`;
}
/** The submit route also says how leaving the fingerprint with the LMS went: `{ events, passback: { ok, detail } }`. */
type Passback = { ok: boolean; detail: string };
function passbackOf(res: unknown): Passback | null {
  if (!res || typeof res !== 'object') return null;
  const p = (res as Record<string, unknown>).passback;
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  return { ok: o.ok !== false, detail: typeof o.detail === 'string' ? o.detail : '' };
}

/**
 * The seq of the student's last change to anything the spec is compiled from. A coding agent's own
 * questions are not the student's change; an answer to one is.
 */
function lastSpecChange(s: TreeState): number {
  const onPath = new Set(pathTo(s, s.tip).map((b) => b.id));
  let last = 0;
  for (const id in s.cards) {
    const c = s.cards[id];
    if ((!onPath.has(c.branchId) && !isGiven(c)) || c.kind === 'note' || c.inkedSeq === undefined) continue;
    if (c.kind === 'question' && c.qSource === 'agent') continue;
    last = Math.max(last, c.inkedSeq, c.editedSeq ?? 0, c.erasedSeq ?? 0);
  }
  return last;
}

/** A stage, as a tag that turns to its page. */
function StageTag(p: { stage: StageId; project: ProjectType; count?: number; title?: string; onGo: (s: StageId) => void }) {
  const name = stageName(p.stage, p.project);
  const many = p.count && p.count > 1 ? p.count : 0;
  return (
    <button
      type="button" className="tag ho-go" title={p.title ?? `Go to ${name}`}
      aria-label={`Go to ${name}${many ? ` (${many})` : ''}`} onClick={() => p.onGo(p.stage)}
    >
      {name}{many ? <span className="num">{many}</span> : null}
    </button>
  );
}

/** What a real coding agent is given: two files and three addresses, each with a copy button. */
function Slip({ info }: { info: HandoffInfo }) {
  const urls: [string, string][] = [
    ['Spec', abs(info.specUrl)],
    ['Questions', abs(info.questionsUrl)],
    ['Answers', abs(info.answersUrl)],
  ];
  return (
    <>
      {([['AGENTS.md', info.agentsMd], ['.mcp.json', info.mcpConfig]] as const).map(([name, text]) => (
        <div key={name} className="ho-block">
          <div className="ho-block-head">
            <span className="ho-block-name">{name}</span>
            <CopyButton text={text} what={name} />
          </div>
          <pre className="ho-code" tabIndex={0} aria-label={name}>{text.trimEnd()}</pre>
        </div>
      ))}
      <dl className="ho-urls">
        {urls.map(([name, url]) => (
          <div key={name} className="ho-url">
            <dt className="ho-block-name">{name}</dt>
            <dd className="ho-code">{url}</dd>
            <CopyButton text={url} what={`the ${name.toLowerCase()} address`} />
          </div>
        ))}
      </dl>
    </>
  );
}

export function HandoffPanel() {
  const state = useGrove((s) => s.state) as TreeState | null;
  const meta = useGrove((s) => s.meta);
  const assignment = useGrove((s) => s.assignment);
  const events = useGrove((s) => s.events);
  const canWrite = useGrove((s) => s.canWrite);
  const viewBranchId = useGrove((s) => s.viewBranchId);
  const ingest = useGrove((s) => s.ingest);
  const goStage = useGrove((s) => s.goStage);
  const loadTree = useGrove((s) => s.loadTree);

  const treeId = meta?.id ?? state?.treeId ?? '';
  const tip = state?.tip ?? '';
  const project: ProjectType = state?.project ?? 'app';

  const [busy, setBusy] = useState<null | 'dryrun' | 'agent' | 'submit'>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dryAsked, setDryAsked] = useState<number | null>(null);
  const [pop, setPop] = useState<null | 'agent' | 'handin'>(null);
  const [slip, setSlip] = useState<HandoffInfo | null>(null);
  const [note, setNote] = useState('');
  const [passback, setPassback] = useState<Passback | null>(null);
  const [verify, setVerify] = useState<VerifyResponse | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const agentBox = useRef<HTMLDivElement>(null);
  const handinBox = useRef<HTMLSpanElement>(null);
  useDismiss(pop === 'agent', () => setPop(null), agentBox);
  useDismiss(pop === 'handin', () => setPop(null), handinBox);

  // the rubric — pure functions of the tree, never an AI judgement
  const checks: CheckResult[] = useMemo(
    () => (state && tip ? runChecks(state, tip, assignment?.settings) : []),
    [state, tip, assignment],
  );
  const failing = checks.filter((c) => !c.pass);
  // This page's own checks are in the Checks panel beside it; here, only what earlier pages still lack.
  const unmet = failing.filter((c) => c.stage !== HERE);
  // Questions of the student's own (or the skeptic's) left open on earlier pages: where they are.
  const openElsewhere = useMemo(() => {
    const m = new Map<StageId, number>();
    if (state && tip) {
      for (const q of openQuestions(state, tip)) {
        if (q.qSource !== 'agent' && q.stage !== HERE) m.set(q.stage, (m.get(q.stage) ?? 0) + 1);
      }
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [state, tip]);

  // the coding agent's questions, open ones first — read from the living line's view, like everything else on the page
  const agentQs = useMemo(() => {
    if (!state || !tip) return [] as { q: Card; answers: Card[] }[];
    const ink = cardsInView(state, tip, { states: ['ink'] });
    const rows = ink
      .filter((c) => c.kind === 'question' && c.qSource === 'agent')
      .map((q) => ({ q, answers: ink.filter((k) => k.kind === 'answer' && k.parentId === q.id) }));
    const rank = (r: { answers: Card[] }) => (r.answers.length === 0 ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || a.q.createdSeq - b.q.createdSeq);
  }, [state, tip]);
  const agentOpen = agentQs.filter((r) => r.answers.length === 0).length;
  // who asked is worth a word only when it was not the dry run, or when more than one agent has asked
  const askers = new Set(agentQs.map((r) => askedBy(r.q.agentName)));
  const sayWho = askers.size > 1 || (askers.size === 1 && !askers.has('Dry run'));

  // Has a coding agent read the spec since it last changed? Until one has, "Dry run" is the next thing to do
  // and is the primary button; once one has, "Hand in" is.
  const lastChange = useMemo(() => (state ? lastSpecChange(state) : 0), [state]);
  const lastRead = state?.handoffs.reduce((m, h) => Math.max(m, h.seq), 0) ?? 0;
  const unread = lastRead <= lastChange;

  const submittedAt = meta?.submittedAt ?? state?.submitted?.at ?? null;
  const fullHash = verify?.lmsAnchoredHash || verify?.submittedHeadHash || state?.submitted?.headHash || meta?.headHash || state?.headHash || '';
  // Only say the course has the fingerprint when it does: ask the server what the LMS was actually given.
  useEffect(() => {
    if (!treeId || !submittedAt) { setVerify(null); return; }
    let gone = false;
    api<VerifyResponse>(`/api/trees/${treeId}/verify`)
      .then((r) => { if (!gone) setVerify(r); })
      .catch(() => { /* say only what we know */ });
    return () => { gone = true; };
  }, [treeId, submittedAt]);
  const courseHasIt = passback ? passback.ok : verify ? !!verify.lmsAnchoredHash : null;

  /** The slips the server still holds for this sheet. Tokens come back only to the sheet's owner. */
  const loadSlips = useCallback(async (): Promise<HandoffInfo[]> => {
    if (!treeId) return [];
    try {
      const r = await api<{ handoffs: HandoffInfo[] }>(`/api/trees/${treeId}/handoffs`);
      return r.handoffs ?? [];
    } catch {
      return [];
    }
  }, [treeId]);

  const dryRun = async () => {
    if (!treeId || busy) return;
    setBusy('dryrun');
    setErr(null);
    setDryAsked(null);
    setPop(null);
    try {
      const res = await api<HandoffResponse>(`/api/trees/${treeId}/handoff`, { method: 'POST', body: { target: 'dryrun' } });
      ingest(res.events);
      setDryAsked(res.events.filter((e) => e.body.type === 'agent.asked').length);
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(null);
    }
  };

  /** Open the slip for a real agent: the one already made for the spec as it stands, else a new one. */
  const realAgent = async () => {
    if (pop === 'agent') { setPop(null); return; }
    if (!treeId || busy || !state) return;
    setBusy('agent');
    setErr(null);
    try {
      const current = state.handoffs.filter((h) => h.target === 'agent' && h.seq > lastChange).map((h) => h.id);
      let info = current.length ? (await loadSlips()).find((h) => current.includes(h.id) && h.token) ?? null : null;
      if (!info) {
        const res = await api<HandoffResponse>(`/api/trees/${treeId}/handoff`, { method: 'POST', body: { target: 'agent' } });
        ingest(res.events);
        info = res.handoff;
      }
      setSlip(info);
      setPop('agent');
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(null);
    }
  };

  // While a real agent holds a slip, look for its questions every 5 s and when the tab comes back.
  // A refresh only: visibility is read to save requests, never recorded or sent (invariant 8).
  const hasAgentHandoff = !!state?.handoffs.some((h) => h.target === 'agent');
  const watching = !!treeId && !submittedAt && hasAgentHandoff;
  const lastSeq = useRef(0);
  lastSeq.current = events.length ? events[events.length - 1].seq : 0;
  useEffect(() => {
    if (!watching) return;
    let stopped = false;
    let inflight = false;
    const look = async () => {
      if (stopped || inflight || document.visibilityState !== 'visible') return;
      inflight = true;
      try {
        const r = await api<TreeResponse>(`/api/trees/${treeId}`);
        const newest = r.events.length ? r.events[r.events.length - 1].seq : 0;
        if (!stopped && newest > lastSeq.current) ingest(r.events); // ingest dedupes by seq
      } catch {
        /* quiet — look again next time */
      } finally {
        inflight = false;
      }
    };
    const t = window.setInterval(look, 5000);
    const onVisible = () => { if (document.visibilityState === 'visible') void look(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [watching, treeId, ingest]);

  const handIn = async () => {
    if (!treeId || busy) return;
    setBusy('submit');
    setSubmitErr(null);
    try {
      // what is typed on the page but not yet a mark (an answer, say) is handed in with it — saved first, and on the server
      saveDrafts();
      await saved();
      const res = await api<AppendResponse>(`/api/trees/${treeId}/submit`, {
        method: 'POST',
        body: note.trim() ? { note: note.trim() } : {},
      });
      setPassback(passbackOf(res));
      ingest(res.events ?? []);
      await loadTree(treeId);
      setPop(null);
    } catch (e) {
      setSubmitErr(message(e));
    } finally {
      setBusy(null);
    }
  };

  if (!state || !treeId) return null;

  const readingCut = !!viewBranchId && !!state.branches[viewBranchId] && isCut(state, viewBranchId);
  // why a coding agent cannot be sent to read it just now — said on the buttons, not in a paragraph
  const shut = submittedAt ? 'This sheet is handed in.'
    : readingCut ? 'You are reading a cut branch. Go back to the living line first.'
    : !canWrite ? 'This sheet is read-only.'
    : null;
  const handedNote = state.submitted?.note?.trim() ?? '';
  const course = assignment?.courseTitle ?? 'your course';

  return (
    <section className="ho" aria-label="Hand off">
      {/* ── a coding agent reads it ── */}
      <div className="ho-acts" ref={agentBox}>
        {/* When a coding agent cannot be sent, the buttons stay focusable (aria-disabled) so the reason in the title can be read. */}
        <button
          type="button" className={unread && !shut ? 'btn btn--primary' : 'btn'}
          disabled={!shut && busy !== null} aria-disabled={shut ? true : undefined} aria-busy={busy === 'dryrun'}
          title={shut ?? 'A built-in coding agent reads your spec and asks what it would have to guess.'}
          onClick={shut ? undefined : dryRun}
        >
          <Play size={16} /> {busy === 'dryrun' ? 'Reading…' : 'Dry run'}
        </button>
        <button
          type="button" className="btn"
          disabled={!shut && busy !== null && pop !== 'agent'} aria-disabled={shut ? true : undefined}
          aria-haspopup="dialog" aria-expanded={pop === 'agent'}
          title={shut ?? 'Give the spec to Claude Code, Cursor, Kiro or Codex. What it asks comes back here.'}
          onClick={shut ? undefined : realAgent}
        >
          <LinkIcon size={16} /> Real agent
        </button>
        <span className="ho-status" role="status" aria-live="polite">
          {busy === null && dryAsked === 0 ? (agentQs.length > 0 ? 'Nothing new to ask.' : 'Nothing to ask.') : ''}
          {busy === null && dryAsked ? <span className="sr-only">{dryAsked === 1 ? 'It asked one question.' : `It asked ${dryAsked} questions.`}</span> : null}
        </span>
        {pop === 'agent' && slip && (
          <div className="pop ho-pop ho-pop--wide ho-slip" role="dialog" aria-label="For a real coding agent">
            <Slip info={slip} />
          </div>
        )}
      </div>
      {err && <p className="note note--error" role="alert">{err}</p>}

      {/* ── its questions, once. No helper anywhere in this list (invariant 6). ── */}
      {agentQs.length > 0 && (
        <div className="ho-part">
          <h2 className="ho-h">
            Questions
            <span className={agentOpen === 0 ? 'tag tag--pass' : 'tag'}>{agentOpen === 0 ? 'All answered' : `${agentOpen} open`}</span>
          </h2>
          <ul className="ho-qs">
            {agentQs.map(({ q, answers }) => {
              const about = q.parentId ? state.cards[q.parentId] : undefined;
              const elsewhere = q.stage !== HERE;
              return (
                <li key={q.id} className="ho-q">
                  <div className="ho-q-row">
                    <p className="ho-q-text ink">{q.text}</p>
                    {(sayWho || elsewhere) && (
                      <span className="ho-q-facts">
                        {sayWho && <span>{askedBy(q.agentName)}</span>}
                        {elsewhere && (
                          <StageTag
                            stage={q.stage} project={project} onGo={goStage}
                            title={about ? `About “${about.text}”` : undefined}
                          />
                        )}
                      </span>
                    )}
                  </div>
                  <div className="ho-a">
                    {answers.map((a) => <p key={a.id} className="ho-a-text ink">{a.text}</p>)}
                    {answers.length === 0 && (canWrite && !readingCut
                      ? <WriteLine stage={q.stage} kind="answer" parentId={q.id} placeholder="Answer…" depth={1} />
                      : <p className="ho-a-none"><span aria-hidden="true">—</span><span className="sr-only">Not answered</span></p>)}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ── what earlier pages still lack ── */}
      {(unmet.length > 0 || openElsewhere.length > 0) && (
        <div className="ho-part">
          <h2 className="ho-h">Earlier pages</h2>
          <ul className="ho-unmet">
            {unmet.map((c) => (
              <li key={c.id} title={c.detail}>
                <Circle size={16} />
                <span className="ho-unmet-what">{c.label}<span className="sr-only">: {c.detail}</span></span>
                <StageTag stage={c.stage} project={project} onGo={goStage} />
              </li>
            ))}
            {openElsewhere.length > 0 && (
              <li>
                <Circle size={16} />
                <span className="ho-unmet-what">Open questions</span>
                {openElsewhere.map(([sid, n]) => (
                  <StageTag key={sid} stage={sid} project={project} count={n} onGo={goStage} />
                ))}
              </li>
            )}
          </ul>
        </div>
      )}

      {/* ── take it away, hand it in ── */}
      <div className="ho-foot">
        <ExportMenu treeId={treeId} project={project} up />
        {submittedAt ? (
          <p className="ho-handed">
            <span className="ho-handed-when"><CheckCircle size={16} /><span>Handed in <time dateTime={submittedAt}>{when(submittedAt)}</time></span></span>
            {fullHash && (
              <span
                className="ho-hash"
                title={`Fingerprint ${fullHash}${courseHasIt === true ? `. ${course} has it.` : courseHasIt === false ? `. ${course} has not received it.` : ''}`}
              >
                {fullHash.slice(0, 12)}
              </span>
            )}
            {courseHasIt === false && (
              <span className="tag tag--cut" title={passback?.detail || `${course} has not received the fingerprint yet.`}>Not received</span>
            )}
            <Link to={`/sheet/${treeId}/record`}>Record</Link>
          </p>
        ) : canWrite && !readingCut ? (
          <span className="ho-anchor ho-handin" ref={handinBox}>
            <button
              type="button" className={unread ? 'btn' : 'btn btn--primary'} aria-haspopup="dialog" aria-expanded={pop === 'handin'}
              title={`Hand this sheet in to ${course}.`}
              onClick={() => setPop(pop === 'handin' ? null : 'handin')}
            >
              Hand in
            </button>
            {pop === 'handin' && (
              <div className="pop ho-pop ho-pop--up ho-handin-pop" role="dialog" aria-label="Hand in">
                <textarea
                  className="field" rows={2} maxLength={NOTE_LIMIT} value={note} autoFocus
                  placeholder="Help from outside Grove (optional)" aria-label="Help from outside Grove (optional)"
                  title="Optional. It goes on your record as you wrote it, and is never scored."
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="ho-handin-foot">
                  {failing.length > 0 && (
                    <span className="tag" title="You can still hand in.">{failing.length} unmet</span>
                  )}
                  <button
                    type="button" className="btn btn--primary" disabled={busy !== null}
                    title="Recorded with its fingerprint. The sheet is closed to changes unless your instructor reopens it."
                    onClick={handIn}
                  >
                    {busy === 'submit' ? 'Handing in…' : 'Hand in'}
                  </button>
                </div>
                {submitErr && <p className="note note--error" role="alert">{submitErr}</p>}
              </div>
            )}
          </span>
        ) : (
          <span className="tag">Not handed in</span>
        )}
        {submittedAt && handedNote ? <p className="ho-said ink">“{handedNote}”</p> : null}
      </div>
    </section>
  );
}

export default HandoffPanel;
