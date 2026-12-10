/**
 * The process view — the page the instructor grades from, and (mode 'student') the student's own
 * mirror of it, "Your record": identical evidence, no grading controls. Decisions first, replay on demand.
 * On the left the student's page with the replay; on the right one tab at a time — Summary, Ledger, Rubric,
 * Defence — with the grade pinned beneath. Everything is computed client-side from the event log with the
 * shared pure functions: no AI judges anything here, and flags are prompts for a conversation.
 *
 * Summary is *the reading* (CLAUDE.md §4.10; shared/reading.ts): five rows, the same on every sheet and the
 * same for the student — Checks, In their words, Whose, To ask, Not recorded. The order is the design: the
 * student's own sentences are met before any count of the agent's, and a flag is shown only where it ends,
 * as a fact above the question it raises. Nothing here is a score, a colour of alarm, a comparison with the
 * class, or a measure of time.
 * Words are scarce on purpose (CLAUDE.md §8): what a number or a control means is in its `title`.
 */
import { HELPER } from '../../../shared/names';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  CheckResult, DefenceMark, DefenceOutcome, DefenceRequest, Flag, Grade, GradeRequest, GroveEvent, ProjectType,
  ReadingAsk, ReadingWords, StageId, TreeResponse, TreeState, VerifyResponse,
} from '../../../shared/types';
import { STAGE_IDS } from '../../../shared/types';
import { replay } from '../../../shared/reducer';
import { runChecks } from '../../../shared/checks';
import { isDictated, leafUnder } from '../../../shared/view';
import {
  decisions, flagsFor, sessionsOf, moveLabel, defencePlan, defenceMarks, defenceSuggested, READ_AT_LEAST,
} from '../../../shared/ledger';
import { reading } from '../../../shared/reading';
import { featureWords, projectDef } from '../../../shared/stages';
import { api } from '../lib/api';
import { saved, useGrove } from '../lib/store';
import { SheetView } from '../sheet/SheetView';
import { StudentBar } from '../sheet/StudentBar';
import { TreeDrawing } from '../tree/TreeDrawing';
import { Check, CheckCircle, ChevronLeft, ChevronRight, Circle, Clock, Download, Lock, Pause, Play, Shield } from '../ui/icons';
import { ToEnd, Unlock } from './icons';
import {
  InstructorBar, courseUrlOf, DecisionMeter, Seg, WhoseDot, flagWords,
  OUTCOMES, OUTCOME_SHORT, OUTCOME_WORDS, outcomeWords, stageName, kindLabel, checkLabelFor, projectNameInline,
  plural, clock, dayAndTime, minSec, errText,
} from './marks';
import './instructor.css';

type Overrides = Record<string, { pass: boolean; note?: string }>;
type LedgerFilter = 'all' | 'own' | 'pencil';
type Pane = 'summary' | 'ledger' | 'rubric' | 'defence';

const q = (s: string, n = 70) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  return `“${t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t}”`;
};

/** One event as a plain sentence fragment. `before` is the tree just before the event applied. Never throws. */
export function describe(e: GroveEvent, before: TreeState): string {
  try {
    return describeBody(e, before);
  } catch {
    return 'something was recorded';
  }
}

function describeBody(e: GroveEvent, before: TreeState): string {
  const b = e.body;
  const project: ProjectType | undefined = before?.project;
  const cards = before?.cards ?? {};
  const cardText = (id: string) => cards[id]?.text ?? 'a mark';
  const branchName = (id: string) => before?.branches?.[id]?.name || 'a branch';
  const label = (kind: string) => kindLabel(kind, project);
  /** "the screen", "the command", "the call" … for the stage-5 mark an edit touched. */
  const thing = (id: string) => (cards[id]?.kind === 'use' ? `the ${projectDef(project).sketch.one}` : 'the screen');
  switch (b.type) {
    case 'tree.planted': {
      const what = b.project && b.project !== 'app' ? ` — ${projectNameInline(b.project)}` : '';
      return `started the sheet ${q(b.title)}${what}`;
    }
    case 'tree.titled': return `named the sheet ${q(b.title)}`;
    case 'stage.entered': return `turned to the ${stageName(b.stage, project)} page`;
    case 'tip.moved': return `went back to work on ${q(branchName(b.branchId))}`;
    case 'card.written':
      // said or typed, it is the student's own writing: the verb is the only difference
      return `${b.card.spoken ? 'said' : 'wrote'} under “${label(b.card.kind)}”: ${q(b.card.text)}${b.card.pasted ? ' — it arrived in one piece' : ''}`;
    case 'card.given':
      return `the instructor gave, under “${label(b.card.kind)}”: ${q(b.card.text)} — it came with the assignment`;
    case 'card.pencilled':
      if (b.role === 'starter') return `${HELPER.the} offered a starting idea under “${label(b.card.kind)}”: ${q(b.card.text)}`;
      // an older record: what the student had just said, written down for them to ink
      if (b.role === 'scribe') return `their words were written down under “${label(b.card.kind)}”: ${q(b.card.text)}`;
      return b.card.kind === 'question'
        ? `the ${b.role} pencilled a question: ${q(b.card.text)}`
        : `the ${b.role} pencilled under “${label(b.card.kind)}”: ${q(b.card.text)}`;
    case 'card.inked': {
      const c = cards[b.cardId];
      const held = b.holdMs != null ? ` after holding ${(b.holdMs / 1000).toFixed(1)} s` : '';
      const why = b.reason?.trim() ? `, saying ${q(b.reason, 120)}` : '';
      if (c?.origin === 'ai' && c.aiRole === 'starter') return `inked the starting idea ${q(cardText(b.cardId))}${held}${why}`;
      return c?.origin === 'ai' && !isDictated(c) ? `inked ${HELPER.its} ${q(cardText(b.cardId))}${held}` : `inked ${q(cardText(b.cardId))}${held}`;
    }
    case 'card.erased': {
      const c = cards[b.cardId];
      if (c?.state === 'pencil') return isDictated(c) ? `rubbed out ${q(cardText(b.cardId))}` : `rubbed out ${HELPER.its} ${q(cardText(b.cardId))}`;
      return `struck out ${q(cardText(b.cardId))}`;
    }
    case 'card.edited': {
      const c = cards[b.cardId];
      if (b.text !== undefined) {
        return c?.origin === 'ai' && !isDictated(c)
          ? `reworded ${HELPER.its} ${q(cardText(b.cardId), 44)} to ${q(b.text, 44)}`
          : `changed ${q(cardText(b.cardId), 44)} to ${q(b.text, 44)}`;
      }
      if (b.wire) return `redrew the screen ${q(cardText(b.cardId))} — ${plural(b.wire.els?.length ?? 0, 'part')}`;
      if (b.shows) {
        return c?.kind === 'use'
          ? `said ${thing(b.cardId)} ${q(cardText(b.cardId))} ${project === 'problem' ? 'tries' : 'covers'} ${plural(b.shows.length, featureWords(project).one)}`
          : `said the screen ${q(cardText(b.cardId))} shows ${plural(b.shows.length, 'feature')}`;
      }
      if (b.isStart !== undefined) {
        if (c?.kind === 'use') {
          return b.isStart
            ? `marked ${thing(b.cardId)} ${q(cardText(b.cardId))} as where someone starts`
            : `unmarked ${thing(b.cardId)} ${q(cardText(b.cardId))} as where someone starts`;
        }
        return b.isStart ? `marked ${q(cardText(b.cardId))} as the start screen` : `unmarked ${q(cardText(b.cardId))} as the start screen`;
      }
      return `touched ${q(cardText(b.cardId))}`;
    }
    case 'card.moved': return `moved ${q(cardText(b.cardId))} on the page`;
    case 'talk.said': return `${b.viaVoice ? 'said aloud' : 'said'}: ${q(b.text, 90)}`;
    case 'ai.asked':
      if (b.role === 'scribe') return `had what they said written down on ${stageName(b.stage, project)} — ${plural(b.produced, 'mark')}, in pencil`;
      if (b.role === 'starter') return `${HELPER.the} was asked for a starting idea on ${stageName(b.stage, project)}${b.engine === 'offline' ? ` (${HELPER.offline})` : ''}`;
      return `asked the ${b.role} on ${stageName(b.stage, project)}; it pencilled ${plural(b.produced, 'mark')}${b.engine === 'offline' ? ` (${HELPER.offline})` : ''}`;
    case 'help.asked': {
      const line = `the “${label(b.kind)}” line on ${stageName(b.stage, project)}`;
      if (b.rung === 1) return `was stuck on ${line} and asked for openers`;
      if (b.rung === 2) return `asked to see a worked example for ${line}`;
      return `asked for a starting idea on ${line} — ${b.hadOwn ? 'after' : 'before'} writing one of their own`;
    }
    case 'defence.recorded':
      return `the instructor marked a defence prompt: ${outcomeWords(b.outcome).toLowerCase()}${b.note?.trim() ? ` — ${q(b.note, 120)}` : ''}`;
    case 'branch.forked': return `branched at ${stageName(b.atStage, project)} to try it another way: ${q(b.name)}`;
    case 'branch.renamed': return `renamed ${q(branchName(b.branchId))} to ${q(b.name)}`;
    case 'branch.pruned': return `cut ${q(branchName(b.branchId))}: ${q(b.reason, 120)}`;
    case 'branch.regrafted': return `regrafted ${q(branchName(b.branchId))}: ${q(b.reason, 120)}`;
    case 'handoff.opened':
      return b.target === 'dryrun' ? 'gave the spec to the dry-run agent to read' : `opened the spec to ${b.agentName ?? 'a coding agent'}`;
    case 'agent.asked': return `${b.card.agentName ?? 'the coding agent'} asked: ${q(b.card.text, 100)}`;
    case 'tree.submitted': return `handed it in${b.note ? ` with a note: ${q(b.note)}` : ''}`;
    case 'tree.reopened': return `the instructor reopened it${b.reason ? `: ${q(b.reason)}` : ''}`;
    default: return 'something was recorded';
  }
}

/** The page an event happened on, so the replay can turn to it. `at` is the tree just after the event. */
function stageOfMoment(e: GroveEvent | null, at: TreeState): StageId {
  const b = e?.body;
  if (b) {
    switch (b.type) {
      case 'card.written': case 'card.given': case 'card.pencilled': case 'agent.asked':
        return b.card.stage;
      case 'card.inked': case 'card.erased': case 'card.edited': case 'card.moved':
        return at.cards[b.cardId]?.stage ?? at.stageAt;
      case 'stage.entered': case 'talk.said': case 'ai.asked': case 'help.asked':
        return b.stage;
      case 'branch.forked': return b.atStage;
      case 'branch.pruned': case 'branch.regrafted':
        return at.branches[b.branchId]?.fromStage ?? at.stageAt;
      default: break;
    }
  }
  return at.stageAt;
}


const N = (p: { children: ReactNode }) => <span className="num">{p.children}</span>;

/** One number of the summary with its one- or two-word label; what it counts is its title. */
function Num(p: { label: string; title?: string; children: ReactNode }) {
  return (
    <div className="pv-num" title={p.title}>
      <dt>{p.label}</dt>
      <dd>{p.children}</dd>
    </div>
  );
}

const NONE = <span className="quiet" aria-label="none">–</span>;

/** What one of the student's own sentences was said about: two words and the thing itself. */
const WORDS_ABOUT: Record<ReadingWords['kind'], string> = { cut: 'Cut', regraft: 'Regrafted', take: 'Took', answer: 'Answered' };
function aboutWords(w: ReadingWords): string {
  return `${WORDS_ABOUT[w.kind]} · ${w.kind === 'cut' || w.kind === 'regraft' ? w.about : q(w.about)}`;
}

export function ProcessView(p: { treeId: string; mode: 'instructor' | 'student' }) {
  const { treeId, mode } = p;
  const grading = mode === 'instructor';
  const me = useGrove((s) => s.me);
  const loadMe = useGrove((s) => s.loadMe);
  const [data, setData] = useState<TreeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seq, setSeq] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stagePick, setStagePick] = useState<StageId | null>(null);
  const [pane, setPane] = useState<Pane>('summary');
  const [openFlag, setOpenFlag] = useState<Flag['kind'] | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [overrides, setOverrides] = useState<Overrides>({});
  const [comment, setComment] = useState('');
  const [secs, setSecs] = useState(0);
  const [sent, setSent] = useState<Grade | null>(null);
  const [sending, setSending] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  /** The defence line of the grade as typed; null = not touched, so it follows what the marks suggest. */
  const [defenceTyped, setDefenceTyped] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [marking, setMarking] = useState<string | null>(null);
  const [defenceError, setDefenceError] = useState<string | null>(null);
  const [verify, setVerify] = useState<VerifyResponse | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [integrityError, setIntegrityError] = useState<string | null>(null);
  const pageRef = useRef<HTMLElement | null>(null);
  const commentRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => { if (!me) loadMe().catch(() => undefined); }, [me, loadMe]);

  const load = useCallback(async () => {
    try {
      await saved(); // a student coming from their sheet: what it saved as the page turned is read back, not raced
      const r = await api<TreeResponse>(`/api/trees/${treeId}`);
      setData(r);
      setSeq(r.events.length ? r.events[r.events.length - 1].seq : 0);
      setStagePick(null);
      const g = r.meta.grade;
      if (g) {
        setOverrides(g.overrides ?? {}); setComment(g.comment ?? ''); setSent(g);
        setDefenceTyped(g.defence ? String(g.defence.points) : null);
      }
      setError(null);
    } catch (e) { setError(errText(e)); }
  }, [treeId]);
  useEffect(() => { void load(); }, [load]);

  // the grading timer: counts while the view is open (it does not watch whether the window is in front)
  useEffect(() => {
    if (!grading) return;
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [grading]);

  // the comment grows with what is typed in it (and is measured again when the window changes width)
  useEffect(() => {
    const fit = () => {
      const ta = commentRef.current;
      if (!ta) return;
      ta.style.height = 'auto';
      ta.style.height = `${Math.min(ta.scrollHeight + 2, 120)}px`;
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [comment, data]);

  const events = useMemo(() => data?.events ?? [], [data]);
  const lastSeq = events.length ? events[events.length - 1].seq : 0;
  const settings = data?.assignment.settings;

  const finalState = useMemo(() => (events.length ? replay(events) : null), [events]);
  // the draw is the class's, so the server says whether this sheet is on the read list, and why (§4.10)
  const onList = data?.read ?? null;
  const drawn = onList === 'draw';
  const read = useMemo(
    () => (finalState ? reading(finalState, events, settings, { voice: grading ? 'student' : 'you', drawn }) : null),
    [finalState, events, settings, grading, drawn],
  );
  const summary = read?.whose ?? null;
  const flags = useMemo<Flag[]>(() => (finalState ? flagsFor(finalState, events, settings) : []), [finalState, events, settings]);
  // a mark given with the assignment is never a decision — the ledger holds only what the student decided
  const ledger = useMemo(
    () => (finalState ? decisions(finalState).filter((d) => d.whose !== 'given').sort((a, b) => a.seq - b.seq) : []),
    [finalState],
  );
  const checks = useMemo<CheckResult[]>(() => (finalState ? runChecks(finalState, finalState.tip, settings) : []), [finalState, settings]);
  const plan = useMemo(() => (finalState ? defencePlan(finalState, events, settings, { drawn }) : { ask: [], more: [] }), [finalState, events, settings, drawn]);
  const marks = useMemo<DefenceMark[]>(() => (finalState ? defenceMarks(finalState) : []), [finalState]);
  const sessions = useMemo(() => (events.length ? sessionsOf(events) : []), [events]);

  // replay position
  const at = useMemo(() => (events.length && seq > 0 ? replay(events, seq) : null), [events, seq]);
  const before = useMemo(() => (events.length && seq > 1 ? replay(events, seq - 1) : at), [events, seq, at]);
  const current = useMemo(() => events.find((e) => e.seq === seq) ?? null, [events, seq]);

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setSeq((s) => {
        if (s >= lastSeq) { setPlaying(false); return s; }
        return s + 1;
      });
    }, 125);
    return () => window.clearInterval(t);
  }, [playing, lastSeq]);

  const gates = useMemo(() => {
    const out: { stage: StageId; seq: number }[] = [];
    for (const st of STAGE_IDS) {
      const e = events.find((ev) => ev.body.type === 'stage.entered' && ev.body.stage === st);
      if (e) out.push({ stage: st, seq: e.seq });
      else if (st === 1 && events.length) out.push({ stage: 1, seq: events[0].seq }); // the sheet opens on stage 1
    }
    return out;
  }, [events]);
  const pos = (s: number) => (lastSeq > 1 ? ((s - 1) / (lastSeq - 1)) * 100 : 0);

  /** Move the replay; the page then follows the moment again. */
  const moveTo = (s: number) => { setStagePick(null); setSeq(Math.min(Math.max(1, s), Math.max(1, lastSeq))); };
  const goTo = (s: number | undefined) => {
    if (!s) return;
    setPlaying(false);
    moveTo(s);
    pageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const step = (d: number) => { setPlaying(false); moveTo(seq + d); };
  const togglePlay = () => {
    setStagePick(null);
    if (!playing && seq >= lastSeq) setSeq(1);
    setPlaying((v) => !v);
  };

  const student = !grading;
  const studentBar = (title?: string) => (
    <StudentBar treeId={treeId} current="record">
      {title ? <span className="bar-title" title={title}>{title}</span> : null}
    </StudentBar>
  );

  if (error || !data) {
    return (
      <div className="ins">
        {student ? studentBar() : <InstructorBar assignment={me?.assignment ?? null} courseUrl={courseUrlOf(me?.launch)} />}
        <main className="page">
          {error ? <p className="note note--error" role="alert">{error}</p> : <p className="quiet" role="status">Opening…</p>}
        </main>
      </div>
    );
  }

  const { meta, assignment } = data;
  const project = finalState?.project;
  const voice = grading ? 'student' : 'you';
  const title = meta.title || finalState?.title || 'Untitled';
  const submittedAt = meta.submittedAt ?? null;
  const first = meta.studentName.split(' ')[0];

  // Checks the given marks settle on their own are set aside: no toggle, no points, not in any count.
  const graded = checks.filter((c) => !c.given);
  const counted = (c: CheckResult) => overrides[c.id]?.pass ?? c.pass;
  const checksMax = graded.reduce((n, c) => n + c.points, 0);
  const checksTotal = graded.reduce((n, c) => n + (counted(c) ? c.points : 0), 0);
  const met = graded.filter((c) => c.pass).length;
  const priorSeconds = meta.grade?.gradingSeconds ?? 0;

  // The defence line (§4.8): the instructor's judgement, 0 … settings.defencePoints. Absent when that is 0.
  const defenceMax = Math.max(0, Math.round(Number(assignment.settings.defencePoints) || 0));
  const suggested = defenceMax > 0 ? defenceSuggested(marks, defenceMax) : 0;
  const clampDefence = (v: string) => Math.min(defenceMax, Math.max(0, Math.round(Number(v) || 0)));
  const defencePts = defenceMax > 0 ? (defenceTyped === null || defenceTyped.trim() === '' ? suggested : clampDefence(defenceTyped)) : 0;
  const total = checksTotal + defencePts;
  const maxPoints = checksMax + defenceMax;

  const toggleOverride = (c: CheckResult) => {
    if (c.given) return;
    setOverrides((o) => {
      const next = { ...o };
      const now = o[c.id]?.pass ?? c.pass;
      const want = !now;
      if (want === c.pass && !o[c.id]?.note) delete next[c.id];
      else next[c.id] = { ...o[c.id], pass: want };
      return next;
    });
  };
  const setNote = (c: CheckResult, note: string) => {
    if (c.given) return;
    setOverrides((o) => ({ ...o, [c.id]: { pass: o[c.id]?.pass ?? c.pass, ...(note ? { note } : {}) } }));
  };

  const sendGrade = async () => {
    setSending(true); setGradeError(null);
    try {
      // only the checks that are graded on this sheet can be overruled — never one that came settled
      const open = new Set(graded.map((c) => c.id));
      const sendable: Overrides = {};
      for (const [id, o] of Object.entries(overrides)) if (open.has(id)) sendable[id] = o;
      const body: GradeRequest = { overrides: sendable, comment, gradingSeconds: priorSeconds + secs };
      if (defenceMax > 0) body.defencePoints = defencePts;
      const r = await api<{ grade: Grade }>(`/api/trees/${treeId}/grade`, { method: 'POST', body });
      setSent(r.grade);
      if (r.grade.defence) setDefenceTyped(String(r.grade.defence.points));
    } catch (e) { setGradeError(errText(e)); }
    setSending(false);
  };

  /** Record how a defence prompt went. The mark is an event like any other: it comes back and joins the log. */
  const mark = async (prompt: string, outcome: DefenceOutcome) => {
    setMarking(prompt); setDefenceError(null);
    try {
      const latest = marks.find((m) => m.prompt === prompt);
      const note = (noteDrafts[prompt] ?? latest?.note ?? '').trim();
      const body: DefenceRequest = { prompt, outcome, ...(note ? { note } : {}) };
      const r = await api<{ events: GroveEvent[] }>(`/api/trees/${treeId}/defence`, { method: 'POST', body });
      const more = r.events ?? [];
      const wasAtEnd = seq >= lastSeq;
      setData((d) => {
        if (!d || !more.length) return d;
        const have = new Set(d.events.map((e) => e.seq));
        const merged = [...d.events, ...more.filter((e) => !have.has(e.seq))].sort((a, b) => a.seq - b.seq);
        const head = merged[merged.length - 1];
        return { ...d, events: merged, meta: { ...d.meta, eventCount: merged.length, headHash: head.hash } };
      });
      if (wasAtEnd && more.length) setSeq(Math.max(lastSeq, ...more.map((e) => e.seq)));
      setNoteDrafts((n) => { const next = { ...n }; delete next[prompt]; return next; });
      setVerify(null);
    } catch (e) { setDefenceError(errText(e)); }
    setMarking(null);
  };

  const checkChain = async () => {
    setVerifying(true); setIntegrityError(null);
    try { setVerify(await api<VerifyResponse>(`/api/trees/${treeId}/verify`)); }
    catch (e) { setIntegrityError(errText(e)); }
    setVerifying(false);
  };
  const reopen = async () => {
    setIntegrityError(null);
    try { await api(`/api/trees/${treeId}/reopen`, { method: 'POST', body: {} }); setVerify(null); await load(); }
    catch (e) { setIntegrityError(errText(e)); }
  };

  const shownLedger = ledger.filter((d) => filter === 'all' || (filter === 'own' ? d.whose === 'student' : d.whose !== 'student'));

  // A flag worth a look is read where it ends — above the question it raises, on the Summary. What is left are
  // the notes: facts about the record, at the foot of the ledger. Notes of one kind share a chip.
  const noteGroups: { kind: Flag['kind']; list: Flag[] }[] = [];
  for (const f of flags.filter((x) => x.severity !== 'look')) {
    const g = noteGroups.find((x) => x.kind === f.kind);
    if (g) g.list.push(f); else noteGroups.push({ kind: f.kind, list: [f] });
  }
  const noteOpen = noteGroups.find((g) => g.kind === openFlag) ?? null;

  // what the left-hand page shows: the moment the replay is on, unless a stage tab was picked
  const cutNow = current?.body.type === 'branch.pruned' && at?.branches[current.body.branchId] ? current.body.branchId : null;
  const leafShown = at ? (cutNow ? leafUnder(at, cutNow) : at.tip) : '';
  const stageShown: StageId = at ? stagePick ?? stageOfMoment(current, at) : 1;

  const markOf = (prompt: string) => marks.find((m) => m.prompt === prompt);
  const planned = new Set([...plan.ask, ...plan.more]);
  const earlier = marks.filter((m) => !planned.has(m.prompt));
  const toAsk = plan.ask.filter((q0) => !markOf(q0)).length;

  /** A mark as the record holds it: how it went, when, and the instructor's note. */
  const markLine = (m: DefenceMark) => (
    <p className="pv-mark">
      <span className={`tag${m.outcome === 'explained' ? ' tag--pass' : m.outcome === 'could-not' ? ' tag--cut' : ''}`} title={outcomeWords(m.outcome)}>{OUTCOME_SHORT[m.outcome]}</span>
      <span className="num quiet">{dayAndTime(m.at)}</span>
      {m.note ? <span className="pv-mark-note">“{m.note}”</span> : null}
    </p>
  );

  /** One question to ask, with how it went. `facts` — what on the record raised it — are read before it. */
  const promptItem = (prompt: string, facts?: Flag[]) => {
    const m = markOf(prompt);
    const draft = noteDrafts[prompt];
    const noteChanged = draft !== undefined && draft.trim() !== (m?.note ?? '');
    const busy = marking === prompt;
    return (
      <li key={prompt} className="pv-prompt">
        {facts?.map((f) => (
          <p key={f.id} className="pv-fact">
            {f.detail}{' '}
            {f.seq != null && <button type="button" className="linkish" title="Show this moment in the replay" onClick={() => goTo(f.seq)}>Show</button>}
          </p>
        ))}
        <p>{prompt}</p>
        {grading ? (
          <>
            <div className="pv-prompt-ctl">
              <Seg label="How it went" value={m?.outcome ?? null} disabled={busy} onPick={(o) => void mark(prompt, o)}
                options={OUTCOMES.map((o) => [o, OUTCOME_SHORT[o], `${OUTCOME_WORDS[o]} — recorded, and the student sees it`])} />
              {m && <span className="num small quiet" title="When it was marked">{dayAndTime(m.at)}</span>}
            </div>
            {m && (
              <div className="row">
                <input className="field field--sm" type="text" maxLength={2000} placeholder="Note" aria-label="A note on how it went"
                  title="Saved with the mark; the student sees it" value={draft ?? m.note ?? ''}
                  onChange={(e) => setNoteDrafts((n) => ({ ...n, [prompt]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === 'Enter' && noteChanged && !busy) void mark(prompt, m.outcome); }} />
                {noteChanged && <button type="button" className="btn btn--sm" disabled={busy} onClick={() => void mark(prompt, m.outcome)}>Save</button>}
              </div>
            )}
          </>
        ) : m ? markLine(m) : null}
      </li>
    );
  };

  // ───────── the four panes ─────────

  // The reading (§4.10). Five rows, always these, always in this order — for the instructor and the student alike.
  const their = grading ? 'their' : 'your';
  const drawRate = Math.max(0, Math.round(Number(assignment.settings.readOneIn ?? 0)) || 0);
  const drawWords = drawRate === 0 ? '' : drawRate === 1
    ? ', and every other sheet too'
    : `, and one in ${drawRate} of the rest (at least ${READ_AT_LEAST}), drawn at random — every one of them with the same chance`;
  const askTitle = `Questions to ask in person, written from ${grading ? 'the student’s' : 'your'} own record. One is asked of every sheet. Three are asked of a sheet read closely: every handed-in sheet whose record raises a question${drawWords}.`;
  const onListWords = onList === 'draw'
    ? (grading ? 'Drawn at random' : 'Your sheet was drawn at random')
    : onList === 'flag' ? (grading ? 'The record raised a question' : 'Your record raised a question') : '';
  const askRow = (a: ReadingAsk) => promptItem(a.prompt, a.flags);
  const asking = read?.ask.filter((a) => a.asked) ?? [];
  const notAsked = read?.ask.filter((a) => !a.asked) ?? [];

  /** A row's label; where the row has a tab of its own, the label opens it. */
  const rowLabel = (text: string, title: string, to?: Pane) => (to ? (
    <button type="button" className="label pv-r-open" title={title} onClick={() => setPane(to)}>{text}<ChevronRight size={12} /></button>
  ) : <h3 className="label" title={title}>{text}</h3>);

  const summaryPane = read && summary && finalState && (
    <div className="pv-read">
      <section className="pv-r" aria-label="Checks">
        {rowLabel('Checks', 'What is on the page, against the rubric. Opens the rubric.', 'rubric')}
        <div className="pv-r-checks">
          <span className="num pv-r-num" title={`${read.checks.met} of ${plural(read.checks.of, 'check')} met on the page`}>{read.checks.met}/{read.checks.of}</span>
          {read.checks.unmet.length > 0 && (
            <ul className="pv-unmet" aria-label="Not met">
              {read.checks.unmet.map((c) => (
                <li key={c.id} title={c.detail}>
                  <Circle size={13} /> {checkLabelFor(c, project)} <span className="quiet">· {stageName(c.stage, project)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="pv-r" aria-label={`In ${their} words`}>
        {rowLabel(`In ${their} words`, `Every reason ${grading ? 'the student' : 'you'} gave for a cut, a regraft or taking a starting idea, and every answer to the coding agent — all of them, as written. ${HELPER.The} never drafts these.`)}
        {read.words.length > 0 ? (
          <ul className="pv-words">
            {read.words.map((w) => (
              <li key={`${w.kind}${w.seq}`} className={w.seq === seq ? 'is-here' : undefined}>
                <button type="button" className="pv-word" title="Show this moment in the replay" onClick={() => goTo(w.seq)}>
                  {w.text ? <span className="pv-word-text">“{w.text}”</span> : <span className="pv-word-text quiet">No reason</span>}
                  <span className="pv-row-sub">{aboutWords(w)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : NONE}
      </section>

      <section className="pv-r" aria-label="Whose">
        {rowLabel('Whose', `Who made the decisions on the page. Opens the ledger.`, 'ledger')}
        <p className="pv-sentence">{summary.sentence}</p>
        {summary.total > 0 && (
          <div className="pv-meter">
            <DecisionMeter summary={summary} />
            <ul className="pv-key">
              <li><i className="ins-dot" aria-hidden="true" />Own <N>{summary.own}</N></li>
              <li><i className="ins-dot ins-dot--reworded" aria-hidden="true" />Reworded <N>{summary.reworded}</N></li>
              <li title={`Taken from ${HELPER.the} as written`}><i className="ins-dot ins-dot--ai" aria-hidden="true" />As written <N>{summary.takenFromAi}</N></li>
            </ul>
          </div>
        )}
      </section>

      <section className="pv-r" aria-label="To ask">
        <div className="pv-r-head">
          {rowLabel('To ask', `${askTitle} Opens the defence.`, 'defence')}
          {onList && <span className="tag pv-closely" title={askTitle}>Read closely</span>}
          {onList && <span className="small quiet">{onListWords}</span>}
        </div>
        {asking.length > 0 ? <ol className="pv-prompts">{asking.map(askRow)}</ol> : NONE}
        {notAsked.length > 0 && (
          <>
            <h3 className="label pv-more" title={grading ? 'If there is time' : 'You may be asked these too'}>More</h3>
            <ol className="pv-prompts" start={asking.length + 1}>{notAsked.map(askRow)}</ol>
          </>
        )}
        {defenceError && <p className="note note--error" role="alert">{defenceError}</p>}
      </section>

      <section className="pv-r" aria-label="Not recorded">
        {rowLabel('Not recorded', `Grove records only its own agent. This is the line ${grading ? 'the student' : 'you'} wrote at hand-in about help from outside it. Never scored, never a flag.`)}
        {read.outside ? <p className="pv-said">“{read.outside}”</p> : NONE}
      </section>
    </div>
  );

  const ledgerPane = (
    <>
      <div className="pv-pane-head">
        <Seg label="Show" value={filter} onPick={setFilter}
          options={[['all', 'All'], ['own', 'Own'], ['pencil', HELPER.name, `Began as a mark from ${HELPER.the}`]]} />
        <span className="num small quiet" title="Decisions shown">{shownLedger.length}</span>
      </div>
      <ul className="pv-ledger">
        {shownLedger.map((d) => {
          const move = moveLabel(d, voice, project);
          const cut = d.kind === 'prune';
          return (
            <li key={d.id} className={d.seq === seq ? 'is-here' : undefined}>
              <button type="button" className="pv-row" title="Show this moment in the replay" onClick={() => goTo(d.seq)}>
                <WhoseDot whose={d.whose} />
                <span className="pv-row-main">
                  <span className={cut ? 'pv-row-cut' : undefined}>{d.text}</span>
                  {d.reason != null && <span className="pv-row-sub">{d.reason.trim() ? `“${d.reason.trim()}”` : 'No reason'}</span>}
                  {d.pasted && <span className="pv-row-sub" title="A long mark that arrived in one piece. Anything pasted counts as the student’s own.">Arrived in one piece</span>}
                  {move && (
                    <span className="pv-row-sub">
                      {move}{d.whose === 'reworded' ? ' · reworded' : ''}
                      {d.move === 'starter' && <> · {d.inkReason?.trim() ? `“${d.inkReason.trim()}”` : 'no reason'}</>}
                    </span>
                  )}
                </span>
                <span className="pv-row-tag">{stageName(d.stage, project)} · {kindLabel(d.kind, project)}</span>
                <span className="num pv-row-at" title={dayAndTime(d.at)}>{clock(d.at)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {summary && (
        <div className="pv-foot">
          {noteGroups.length > 0 && (
            <div className="pv-flags">
              <h3 className="label" title="Facts about the record. Not questions, and not verdicts.">Noted</h3>
              <div className="pv-chips">
                {noteGroups.map((g) => (
                  <button key={g.kind} type="button" className="chip chip--flat" aria-expanded={openFlag === g.kind}
                    title={g.list.map((f) => f.detail).join('\n')} onClick={() => setOpenFlag(openFlag === g.kind ? null : g.kind)}>
                    {flagWords(g.list[0])}{g.list.length > 1 && <span className="num">{g.list.length}</span>}
                  </button>
                ))}
              </div>
              {noteOpen && (
                <ul className="pv-flag-list">
                  {noteOpen.list.map((f) => (
                    <li key={f.id}>
                      {f.detail}{' '}
                      {f.seq != null && <button type="button" className="linkish" title="Show this moment in the replay" onClick={() => goTo(f.seq)}>Show</button>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <dl className="pv-nums">
            <Num label={HELPER.name}
              title={`${HELPER.The} offered ${plural(summary.pencilOffered, 'mark')} · ${summary.pencilInked} inked · ${summary.pencilErased} rubbed out · ${summary.pencilLeft} left in pencil`}>
              {summary.pencilOffered > 0 ? <>{summary.pencilInked}/{summary.pencilOffered}</> : NONE}
            </Num>
            <Num label="Skeptic"
              title={`Asked the skeptic ${summary.skeptic.asked === 1 ? 'once' : `${summary.skeptic.asked} times`} · it pencilled ${plural(summary.skeptic.pencilled, 'question')} · ${summary.skeptic.inked} kept as worth answering · ${summary.skeptic.answered} answered`}>
              {summary.skeptic.asked + summary.skeptic.pencilled > 0 ? <>{summary.skeptic.answered}/{summary.skeptic.pencilled}</> : NONE}
            </Num>
            <Num label="Coding agent" title={`The coding agent asked ${plural(summary.agentQuestions, 'question')} · ${summary.agentAnswered} answered`}>
              {summary.agentQuestions > 0 ? <>{summary.agentAnswered}/{summary.agentQuestions}</> : NONE}
            </Num>
            {summary.spoken > 0 ? <Num label="Spoken" title="Marks said aloud instead of typed. They count the same.">{summary.spoken}</Num> : null}
          </dl>
        </div>
      )}
    </>
  );

  const rubricPane = (
    <>
      <div className="pv-pane-head">
        <span className="small" title="Checks met on the page"><N>{met}/{graded.length}</N> <span className="quiet">met</span></span>
        {student && !meta.grade && <span className="num small" title="Points on the page so far">{checksTotal}/{checksMax}</span>}
      </div>
      <div className="pv-rubric">
        {STAGE_IDS.map((st) => {
          const list = checks.filter((c) => c.stage === st);
          if (!list.length) return null;
          return (
            <section key={st} aria-label={stageName(st, project)}>
              <h3 className="pv-rub-stage"><span className="num">{st}</span> {stageName(st, project)}</h3>
              <ul>
                {list.map((c) => {
                  const label = checkLabelFor(c, project);
                  if (c.given) {
                    // set aside by the brief: a lock, no toggle, no points, nothing to overrule
                    return (
                      <li key={c.id} className="pv-check pv-check--given" title="Given with the assignment — no points">
                        <span className="pv-check-box"><Lock size={15} /></span>
                        <span className="pv-check-label print">{label}<span className="sr-only"> — given with the assignment</span></span>
                      </li>
                    );
                  }
                  const ov = overrides[c.id];
                  const on = counted(c);
                  const changed = ov != null && ov.pass !== c.pass;
                  const onPage = `${c.pass ? 'Met' : 'Not met'} on the page: ${c.detail}`;
                  return (
                    <li key={c.id} className="pv-check" title={onPage}>
                      {grading ? (
                        <label className="pv-check-box">
                          <input type="checkbox" checked={on} onChange={() => toggleOverride(c)} aria-label={`Count it: ${label}`} />
                        </label>
                      ) : (
                        <span className={`pv-check-box${c.pass ? ' is-met' : ''}`}>
                          {c.pass ? <CheckCircle size={16} /> : <Circle size={16} />}
                          <span className="sr-only">{c.pass ? 'Met' : 'Not met'}</span>
                        </span>
                      )}
                      <span className="pv-check-label">
                        {label}
                        {changed && (
                          <span className="tag" title={grading
                            ? `${onPage} ${ov.pass ? 'Counted by you.' : 'Not counted, by you.'}`
                            : `${ov.pass ? 'Counted' : 'Not counted'} by your instructor.`}>
                            {grading ? 'Overruled' : ov.pass ? 'Counted' : 'Not counted'}
                          </span>
                        )}
                        {!grading && changed && ov.note ? <span className="pv-row-sub">“{ov.note}”</span> : null}
                        {grading && ov != null && (
                          <input className="field field--sm pv-ovnote" type="text" value={ov.note ?? ''} placeholder="Why"
                            aria-label={`Note on ${label}`} onChange={(e) => setNote(c, e.target.value)} />
                        )}
                      </span>
                      <span className={`num pv-check-pts${on ? '' : ' quiet'}`}>{on ? c.points : 0}/{c.points}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );

  const gradeDefence = meta.grade?.defence;
  const defencePane = (
    <div className="pv-defence">
      {grading && defenceMax > 0 && (
        <div className="pv-dpoints" title={`Explained their own sheet — your judgement, not a check. The marks suggest ${suggested}.`}>
          <label htmlFor="pv-defence" className="small">Points</label>
          <input id="pv-defence" className="field field--sm field--num" type="number" inputMode="numeric" min={0} max={defenceMax} step={1}
            placeholder={String(suggested)} value={defenceTyped ?? ''} onChange={(e) => setDefenceTyped(e.target.value)}
            onBlur={() => setDefenceTyped((v) => (v === null || v.trim() === '' ? null : String(clampDefence(v))))} />
          <span className="num quiet">/{defenceMax}</span>
          {defenceTyped !== null && defenceTyped.trim() !== '' && defencePts !== suggested && marks.length > 0 && (
            <button type="button" className="linkish small" title="What the marks suggest" onClick={() => setDefenceTyped(null)}>Use {suggested}</button>
          )}
        </div>
      )}
      {student && gradeDefence && (
        <p className="pv-dpoints" title="Explained your own sheet — your instructor’s judgement"><span className="small">Points</span> <N>{gradeDefence.points}/{gradeDefence.max}</N></p>
      )}
      {plan.ask.length > 0 && <ol className="pv-prompts">{plan.ask.map((q0) => promptItem(q0))}</ol>}
      {plan.more.length > 0 && (
        <>
          <h3 className="label" title={grading ? 'If there is time' : 'You may be asked these too'}>More</h3>
          <ol className="pv-prompts" start={plan.ask.length + 1}>{plan.more.map((q0) => promptItem(q0))}</ol>
        </>
      )}
      {earlier.length > 0 && (
        <>
          <h3 className="label" title="Asked earlier, on prompts the record no longer writes">Earlier</h3>
          <ul className="pv-prompts pv-prompts--plain">
            {earlier.map((m) => <li key={m.prompt} className="pv-prompt"><p>{m.prompt}</p>{markLine(m)}</li>)}
          </ul>
        </>
      )}
      {defenceError && <p className="note note--error" role="alert">{defenceError}</p>}
    </div>
  );

  const TABS: [Pane, string, number, string][] = [
    ['summary', 'Summary', 0, ''],
    ['ledger', 'Ledger', 0, ''],
    ['rubric', 'Rubric', 0, ''],
    ['defence', 'Defence', grading ? toAsk : 0, 'prompts still to ask'],
  ];

  const verifyTag = verify && (verify.ok ? (
    verify.lmsAnchoredHash && !verify.anchoredMatches ? (
      <span className="tag tag--cut" title={`${verify.count} events, unbroken — but the record as it stood at hand-in does not match the fingerprint Schoolhouse received (${verify.lmsAnchoredHash.slice(0, 16)}…).`}>Anchor differs</span>
    ) : (
      <span className="tag tag--pass"
        title={`${verify.count} events, each fingerprinted from the last. ${verify.lmsAnchoredHash ? 'Matches the fingerprint Schoolhouse received at hand-in.' : submittedAt ? 'Schoolhouse holds no fingerprint for this hand-in.' : 'Not handed in yet, so there is no fingerprint to compare.'}\n${verify.headHash}`}>
        <Check size={12} /> Unbroken <span className="num">{verify.headHash.slice(0, 8)}</span>
      </span>
    )
  ) : (
    <span className="tag tag--cut" title={`The chain breaks at event ${verify.brokenAtSeq ?? '?'} of ${verify.count}: something at or after that point was changed after it was recorded.`}>
      Broken at <span className="num">{verify.brokenAtSeq ?? '?'}</span>
    </span>
  ));

  const grade = sent ?? meta.grade ?? null;

  return (
    <div className="ins">
      {student ? studentBar(title) : <InstructorBar assignment={assignment} courseUrl={courseUrlOf(me?.launch)} />}
      <main className="pv-wrap">
        <header className="pv-head">
          <div className="pv-who">
            <h1 className="page-title">{grading ? meta.studentName : 'Your record'}</h1>
            {grading && <span className="pv-title quiet">{title}</span>}
            {submittedAt && <span className="tag" title={dayAndTime(submittedAt)}>Handed in</span>}
          </div>
          <div className="row">
            {integrityError && <span className="note note--error pv-inline-note" role="alert">{integrityError}</span>}
            {verifyTag}
            <button type="button" className="btn btn--quiet btn--sm" onClick={checkChain} disabled={verifying}
              title="Check that nothing in the record was changed after it was written"><Shield size={14} /> Verify</button>
            {grading && submittedAt && (
              <button type="button" className="btn btn--quiet btn--sm" onClick={reopen} title="Reopen the sheet so the student can change it"><Unlock size={14} /> Reopen</button>
            )}
            <a className="icon-btn" href={`/api/trees/${treeId}/export/record`} title="Download the whole record" aria-label="Download the whole record"><Download size={16} /></a>
          </div>
        </header>

        {!finalState || !summary ? null : (
          <div className="pv-cols">
            {/* left — the student's page, as it stood at the moment the replay is on */}
            <section className="panel pv-left" aria-label={grading ? 'The student’s page' : 'Your page'} ref={pageRef}>
              <div className="pv-stages tabs" role="tablist" aria-label="Pages">
                {STAGE_IDS.map((st) => (
                  <button key={st} type="button" role="tab" className="tab" aria-selected={stageShown === st}
                    onClick={() => { setPlaying(false); setStagePick(st); }}>
                    <span className="num">{st}</span> {stageName(st, project)}
                  </button>
                ))}
              </div>
              {at && at.tip && at.branches[at.tip] ? (
                <div className="pv-body">
                  <div className="pv-tree">
                    <TreeDrawing state={at} compact height={260} atStage={stageShown} selectedId={cutNow ? leafShown : undefined}
                      onStage={(st) => { setPlaying(false); setStagePick(st); }} />
                  </div>
                  <div className="pv-scroll">
                    {cutNow && <p className="pv-cutnote"><span className="tag tag--cut" title="The branch that was cut, as it stood">Cut · {at.branches[cutNow].name}</span></p>}
                    <div className="pv-sheet">
                      <SheetView state={at} leafId={leafShown} stage={stageShown} highlightSeq={seq} />
                    </div>
                  </div>
                </div>
              ) : <div className="pv-body" />}
              <div className="pv-replay">
                <div className="pv-ctl">
                  <button type="button" className="icon-btn" onClick={() => step(-1)} disabled={seq <= 1} aria-label="Step back" title="Step back"><ChevronLeft /></button>
                  <button type="button" className="icon-btn pv-play" onClick={togglePlay}
                    aria-label={playing ? 'Pause' : seq >= lastSeq ? 'Play from the start' : 'Play'} title={playing ? 'Pause' : seq >= lastSeq ? 'Play from the start' : 'Play'}>
                    {playing ? <Pause /> : <Play />}
                  </button>
                  <button type="button" className="icon-btn" onClick={() => step(1)} disabled={seq >= lastSeq} aria-label="Step on" title="Step on"><ChevronRight /></button>
                  <button type="button" className="icon-btn" onClick={() => { setPlaying(false); moveTo(lastSeq); }} disabled={seq >= lastSeq} aria-label="To the end" title="To the end"><ToEnd /></button>
                  <div className="pv-scrub" title="Numbers are the six pages; dashes are new sittings">
                    <input className="pv-range" type="range" min={1} max={Math.max(1, lastSeq)} step={1} value={seq}
                      aria-label="Position in the record" aria-valuetext={`event ${seq} of ${lastSeq}`}
                      onChange={(e) => { setPlaying(false); moveTo(Number(e.target.value)); }} />
                    <div className="pv-ticks" aria-hidden="true">
                      {sessions.slice(1).map((s) => <i key={`b${s.startSeq}`} className="pv-break" style={{ left: `${pos(s.startSeq)}%` }} />)}
                      {gates.map((g) => <i key={`g${g.stage}`} className="pv-gate" style={{ left: `${pos(g.seq)}%` }}><span className="num">{g.stage}</span></i>)}
                    </div>
                  </div>
                  <span className="num small quiet pv-count">event {seq} of {lastSeq}</span>
                </div>
                <p className="pv-now small" aria-live={playing ? 'off' : 'polite'}>
                  {current && before ? <><span className="num quiet">{dayAndTime(current.at)}</span> {describe(current, before)}</> : null}
                </p>
              </div>
            </section>

            {/* right — the record, read as decisions: one tab at a time, the grade pinned beneath */}
            <section className="panel pv-right" aria-label="The record">
              <div className="pv-tabs tabs" role="tablist" aria-label="The record">
                {TABS.map(([id, text, n, what]) => (
                  <button key={id} type="button" role="tab" id={`pv-tab-${id}`} className="tab" aria-selected={pane === id} aria-controls="pv-pane"
                    onClick={() => setPane(id)}>
                    {text}{n > 0 && <span className="pv-badge num" title={`${n} ${what}`}>{n}<span className="sr-only"> {what}</span></span>}
                  </button>
                ))}
              </div>
              <div className="pv-pane" id="pv-pane" role="tabpanel" aria-labelledby={`pv-tab-${pane}`}>
                {pane === 'summary' ? summaryPane : pane === 'ledger' ? ledgerPane : pane === 'rubric' ? rubricPane : defencePane}
              </div>

              {grading ? (
                <footer className="pv-grade" aria-label="Grade">
                  <div className="pv-grade-row">
                    <span className="pv-total num" title={`Checks you count ${checksTotal}/${checksMax}${defenceMax > 0 ? ` · explained their own sheet ${defencePts}/${defenceMax}` : ''}`}>{total}/{maxPoints}</span>
                    <span className="pv-timer num small quiet" title="Time spent grading this sheet"><Clock size={13} /> {minSec(priorSeconds + secs)}</span>
                    <textarea ref={commentRef} className="field field--sm pv-comment" rows={1} value={comment} onChange={(e) => setComment(e.target.value)}
                      aria-label={`A word to ${first}`} placeholder={`A word to ${first}`} />
                    <button type="button" className="btn btn--primary btn--sm" onClick={sendGrade} disabled={sending} title="Send the grade to the gradebook">Send</button>
                  </div>
                  {gradeError && <p className="note note--error" role="alert">{gradeError}</p>}
                  {sent && (
                    <p className={`pv-sent small${sent.passedBack ? '' : ' pv-sent--held'}`} role="status"
                      title={sent.passbackDetail || (sent.passedBack ? 'Schoolhouse accepted the score.' : 'The gradebook has not taken the score yet.')}>
                      {sent.passedBack ? <Check size={13} /> : null}
                      {sent.passedBack ? 'Sent' : 'Not in the gradebook'} <N>{sent.score}/{sent.max}</N>
                      {sent.gradedAt ? <span className="num quiet">{dayAndTime(sent.gradedAt)}</span> : null}
                    </p>
                  )}
                </footer>
              ) : grade ? (
                <footer className="pv-grade" aria-label="Grade">
                  <div className="pv-grade-row">
                    <span className="pv-total num"
                      title={grade.defence ? `Checks counted ${grade.score - grade.defence.points}/${grade.max - grade.defence.max} · explained your own sheet ${grade.defence.points}/${grade.defence.max}` : 'Your grade'}>
                      {grade.score}/{grade.max}
                    </span>
                    <span className="tag tag--pass">Graded</span>
                    {grade.comment ? <span className="pv-said small">“{grade.comment}”</span> : null}
                  </div>
                </footer>
              ) : null}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
