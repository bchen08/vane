/**
 * Small marks, the top bar and the wording helpers shared by the instructor pages (the roster, the process
 * view, "Your record", settings). Tokens only; every primitive comes from styles/ui.css.
 * Labels are project-aware: pass the tree's (or the assignment's) project so a `use` reads "command" on a
 * command-line sheet and the Sketch checks read the way that project words them.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DefenceOutcome, Flag, ProjectType, StageId, Summary, Whose } from '../../../shared/types';
import { checkLabel, kindLabel as kindLabelFor, projectDef, stageDef } from '../../../shared/stages';
import './instructor.css';

// ───────────────────────── whose a decision was ─────────────────────────

/** Whose a mark is, in a word or two. A given mark is never a decision, but its provenance still reads plainly. */
export const WHOSE_WORDS: Record<Whose, string> = {
  student: 'Own',
  reworded: 'Reworded',
  ai: 'As written',
  given: 'Given',
};

export function whoseWords(whose: Whose | string): string {
  return (WHOSE_WORDS as Record<string, string>)[whose] ?? WHOSE_WORDS.student;
}

/** Whose decision it was: a dot in the meter's colour; the words are its title and are read out. */
export function WhoseDot(p: { whose: Whose }) {
  const words = whoseWords(p.whose);
  return (
    <span className="ins-whose" title={words}>
      <i className={`ins-dot ins-dot--${p.whose}`} aria-hidden="true" />
      <span className="sr-only">{words}</span>
    </span>
  );
}

/** "25 own · 2 reworded · 2 as written" — the numbers behind the meter. */
export function decisionWords(s: Pick<Summary, 'own' | 'reworded' | 'takenFromAi'>): string {
  return `${s.own} own · ${s.reworded} reworded · ${s.takenFromAi} as written`;
}

/** The decisions meter: own / reworded / taken from the agent as written. The numbers are its title. */
export function DecisionMeter(p: { summary: Pick<Summary, 'own' | 'reworded' | 'takenFromAi'> }) {
  const { own, reworded, takenFromAi } = p.summary;
  const part = (n: number, cls: string) => (n > 0 ? <span className={cls} style={{ flex: `${n} 0 0` }} /> : null);
  const words = decisionWords(p.summary);
  return (
    <div className="meter" role="img" aria-label={words} title={words}>
      {part(own, 'meter-own')}{part(reworded, 'meter-reworded')}{part(takenFromAi, 'meter-ai')}
    </div>
  );
}

// ───────────────────────── choices ─────────────────────────

/** A few exclusive choices in one row (ui.css `.seg`); the chosen one is pressed. A third item is the choice's title. */
export function Seg<T extends string>(p: {
  label: string; value: T | null; options: [T, string, string?][]; onPick: (v: T) => void; disabled?: boolean;
}) {
  return (
    <span className="seg" role="group" aria-label={p.label}>
      {p.options.map(([v, text, title]) => (
        <button key={v} type="button" aria-pressed={p.value === v} title={title} disabled={p.disabled} onClick={() => p.onPick(v)}>{text}</button>
      ))}
    </span>
  );
}

/** A button that opens a popover under itself (never a modal). Escape or a click outside closes it. */
export function Popover(p: {
  button: ReactNode; label?: string; title?: string; className?: string; align?: 'left' | 'right';
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement | null>(null);
  const btn = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span className="ins-pop" ref={box}>
      <button ref={btn} type="button" className={p.className ?? 'btn btn--quiet btn--sm'} aria-expanded={open} aria-haspopup="dialog"
        aria-label={p.label} title={p.title} onClick={() => setOpen((v) => !v)}>{p.button}</button>
      {open && (
        <div className={`pop ins-pop-box ins-pop-box--${p.align ?? 'right'}`} role="dialog" aria-label={p.label ?? p.title}>
          {p.children(() => setOpen(false))}
        </div>
      )}
    </span>
  );
}

// ───────────────────────── flags ─────────────────────────

/** A flag in a word or two, for a chip. The flag's own sentence stays in the chip's title. */
const FLAG_WORDS: Record<Flag['kind'], string> = {
  'thin-prune': 'Thin cut',
  'thin-answer': 'Thin answer',
  'fast-ink': 'Fast ink',
  'ink-run': 'Ink run',
  'rubbed-out-questions': 'Questions erased',
  'thin-take': 'Thin take',
  'started-direction': 'Started direction',
};
export function flagWords(f: Pick<Flag, 'kind' | 'label'>): string {
  return (FLAG_WORDS as Record<string, string>)[f.kind] ?? f.label;
}

// ───────────────────────── the defence ─────────────────────────

export const OUTCOMES: DefenceOutcome[] = ['explained', 'with-help', 'could-not'];
/** On a button: a word or two. */
export const OUTCOME_SHORT: Record<DefenceOutcome, string> = {
  explained: 'Explained',
  'with-help': 'With help',
  'could-not': 'Could not',
};
/** In full — titles, the replay line, screen readers. */
export const OUTCOME_WORDS: Record<DefenceOutcome, string> = {
  explained: 'Explained it',
  'with-help': 'Explained it with help',
  'could-not': 'Could not explain it',
};
export function outcomeWords(o: DefenceOutcome | string): string {
  return (OUTCOME_WORDS as Record<string, string>)[o] ?? String(o);
}

/** "1 explained, 1 with help" — the outcomes of the prompts marked so far, in a few words. */
export function outcomesInWords(d: { explained?: number; withHelp?: number; couldNot?: number } | null | undefined): string {
  const parts: string[] = [];
  if (d?.explained) parts.push(`${d.explained} explained`);
  if (d?.withHelp) parts.push(`${d.withHelp} with help`);
  if (d?.couldNot) parts.push(`${d.couldNot} could not`);
  return parts.join(', ');
}

// ───────────────────────── the bar ─────────────────────────

/** The slim bar on top of a page: wordmark, what this is, and a few links. `heading` makes the title the page's one heading. */
export function Bar(p: { title?: string; label: string; heading?: boolean; children?: ReactNode }) {
  return (
    <header className="bar">
      <Link className="wordmark" to="/">Grove</Link>
      {p.title && (
        <>
          <span className="bar-sep" aria-hidden="true" />
          {p.heading ? <h1 className="bar-title" title={p.title}>{p.title}</h1> : <span className="bar-title" title={p.title}>{p.title}</span>}
        </>
      )}
      <span className="bar-spacer" />
      <nav className="bar-nav ins-bar-nav" aria-label={p.label}>{p.children}</nav>
    </header>
  );
}

/** A link in the bar; `current` marks the page you are on. */
export function BarLink(p: { to?: string; href?: string; current?: boolean; quiet?: boolean; title?: string; children: ReactNode }) {
  const current = p.current ? ('page' as const) : undefined;
  const cls = `bar-link${p.quiet ? ' ins-bar-quiet' : ''}`;
  if (p.to) return <Link className={cls} to={p.to} aria-current={current} title={p.title}>{p.children}</Link>;
  return <a className={cls} href={p.href} aria-current={current} title={p.title}>{p.children}</a>;
}

/** The instructor's bar: the assignment, then Roster · Settings · Course · Gradebook. */
export function InstructorBar(p: {
  assignment: { id: string; title: string; courseTitle?: string } | null;
  current?: 'roster' | 'settings';
  courseUrl?: string | null;
  /** The assignment's name is the page's heading (the roster, settings); elsewhere the page brings its own. */
  heading?: boolean;
}) {
  const a = p.assignment;
  return (
    <Bar title={a?.title} label="Instructor pages" heading={p.heading}>
      {a && <BarLink to={`/orchard/${a.id}`} current={p.current === 'roster'}>Roster</BarLink>}
      {a && <BarLink to={`/settings/${a.id}`} current={p.current === 'settings'}>Settings</BarLink>}
      {p.courseUrl && <BarLink href={p.courseUrl} title={a?.courseTitle}>Course</BarLink>}
      <BarLink href="/lms/gradebook" quiet title="The gradebook in Schoolhouse">Gradebook</BarLink>
    </Bar>
  );
}

/** Where "Course" goes: the LMS page the launch came from, or the local Schoolhouse on a dev sign-in. */
export function courseUrlOf(launch: { via: 'lti' | 'dev'; returnUrl?: string } | null | undefined): string | null {
  if (launch?.returnUrl) return launch.returnUrl;
  return launch?.via === 'dev' ? '/lms/course' : null;
}

// ───────────────────────── wording ─────────────────────────

/** The stage's name as this project words it (today the six names are the same for every project). */
export function stageName(stage: StageId, project?: ProjectType | null): string {
  return stageDef(stage, project ?? 'app').name || `Stage ${stage}`;
}

/** The label for a kind on this project; also words the two ledger-only kinds (prune, regraft). */
export function kindLabel(kind: string, project?: ProjectType | null): string {
  if (kind === 'prune') return 'cut';
  if (kind === 'regraft') return 'regraft';
  const v = kindLabelFor(kind as Parameters<typeof kindLabelFor>[0], project ?? 'app');
  return typeof v === 'string' && v ? v.toLowerCase() : kind;
}

/** A check's label as this project words it; falls back to the label it came with. */
export function checkLabelFor(check: { id: string; label: string }, project?: ProjectType | null): string {
  return checkLabel(check.id, project ?? 'app') ?? check.label;
}

/** "A command-line tool" — how a project type is named in a sentence of its own. */
export function projectName(project?: ProjectType | null): string {
  return projectDef(project ?? 'app').name;
}

/** "a command-line tool" — the same name inside a sentence. */
export function projectNameInline(project?: ProjectType | null): string {
  const name = projectName(project);
  return /^An? /.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : many ?? one + 's'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function clock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "3 Dec, 14:02" */
export function dayAndTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${clock(iso)}`;
}

export function minSec(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function errText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong.';
}
