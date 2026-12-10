import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { briefShape, type BriefShape } from '../../../shared/brief';
import { useGrove } from '../lib/store';
import { ChevronDown, ChevronUp, Cross, Lock, PanelRight } from '../ui/icons';

/**
 * The assignment's brief on the desk (CLAUDE.md §8, "The brief"), in the printed voice — the same voice as the
 * marks that came with the assignment. It is a box at the top of the sheet: folded to one line, unfolded where
 * it is. A brief in several parts, or a wordy one (`briefShape` — shared/brief.ts), can also be moved into a
 * pane beside the page, so it stays open while the student writes.
 * Nothing is recorded when it is folded, unfolded or moved: it is only something to read. Where the student
 * left it is remembered in this browser alone, per sheet, and is never sent anywhere.
 */

/** Folded to one line on the page · unfolded on the page · in the pane beside the page. */
export type BriefMode = 'folded' | 'open' | 'beside';

export interface BriefOnDesk {
  /** The brief, trimmed; '' when the assignment has none. */
  text: string;
  shape: BriefShape;
  mode: BriefMode;
  /** The pane can be asked for: the brief is long, and the window has a column beside the page. */
  canBeside: boolean;
  /** The brief is in the pane right now, so it is not on the page. */
  beside: boolean;
  set: (mode: BriefMode) => void;
  /** True once, right after the brief moved between the page and the pane: whoever shows it next takes the keyboard. */
  arrived: () => boolean;
}

const GIVEN = 'Given with the assignment';

/** The frame has a column beside the page from here up (base.css drops it below the page under this width). */
const ROOM_BESIDE = '(min-width: 1101px)';

function useRoomBeside(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(ROOM_BESIDE);
      m.addEventListener('change', onChange);
      return () => m.removeEventListener('change', onChange);
    },
    () => window.matchMedia(ROOM_BESIDE).matches,
    () => true,
  );
}

const keyFor = (treeId: string) => `grove.brief.${treeId}`;

function remembered(treeId: string | undefined): BriefMode {
  if (!treeId) return 'folded';
  try {
    const was = window.localStorage.getItem(keyFor(treeId));
    return was === 'open' || was === 'beside' ? was : 'folded';
  } catch {
    return 'folded';
  }
}

function remember(treeId: string | undefined, mode: BriefMode) {
  if (!treeId) return;
  try {
    if (mode === 'folded') window.localStorage.removeItem(keyFor(treeId));
    else window.localStorage.setItem(keyFor(treeId), mode);
  } catch {
    /* a private window: the brief just starts folded next time */
  }
}

/** The brief of the sheet on screen, and where the student has put it. One of these per frame; hand it to `Brief` and `BriefPane`. */
export function useBrief(treeId: string | undefined): BriefOnDesk {
  const text = useGrove((s) => s.assignment?.brief?.trim() ?? '');
  const room = useRoomBeside();
  const [mode, setMode] = useState<BriefMode>(() => remembered(treeId));
  const moved = useRef(false);
  // another sheet has its own place for its brief
  useEffect(() => { setMode(remembered(treeId)); }, [treeId]);

  const shape = briefShape(text);
  const canBeside = shape === 'long' && room;
  const set = (next: BriefMode) => {
    if ((mode === 'beside') !== (next === 'beside')) moved.current = true;
    setMode(next);
    remember(treeId, next);
  };
  const arrived = useCallback(() => {
    const was = moved.current;
    moved.current = false;
    return was;
  }, []);
  return { text, shape, mode, canBeside, beside: canBeside && mode === 'beside', set, arrived };
}

/**
 * The brief on the page: a strip at the top of the sheet. Folded, it is one line — a lock, "Brief", and as much
 * of the brief as fits; the line unfolds it and folds it again (Escape folds it too). A brief of one line that
 * fits whole has nothing to unfold and is simply there. A long brief also offers the pane beside the page.
 */
export function Brief(p: { brief: BriefOnDesk }) {
  const { text, mode, canBeside, set, arrived } = p.brief;
  const open = mode !== 'folded';
  const id = useId();
  const toggle = useRef<HTMLButtonElement | null>(null);
  /** Folded, every word of it is already on the line. */
  const [fits, setFits] = useState(false);

  // the one line is measured where it is laid out, and again whenever the page gives it more or less room
  const peek = useCallback((el: HTMLSpanElement | null) => {
    if (!el) return;
    const measure = () => setFits(el.scrollWidth <= el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (arrived()) toggle.current?.focus({ preventScroll: true });
  }, [arrived]);

  if (!text) return null;
  const line = text.replace(/\s+/g, ' ');
  /** Nothing to unfold: one line of brief, all of it showing. */
  const whole = !open && fits && !text.includes('\n');
  const lead = (
    <>
      <span className="brief-lock" title={GIVEN}><Lock size={14} /></span>
      <span className="brief-label">Brief</span>
    </>
  );

  return (
    <section
      className={`brief print${open ? ' is-open' : ''}`} aria-label="The brief"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation();
        set('folded');
        toggle.current?.focus({ preventScroll: true });
      }}
    >
      <div className="brief-head">
        {whole ? (
          <p className="brief-toggle">
            {lead}
            <span key={line} ref={peek} className="brief-peek brief-peek--whole">{line}</span>
          </p>
        ) : (
          <button
            ref={toggle} type="button" className="brief-toggle" aria-expanded={open} aria-controls={open ? id : undefined}
            title={open ? 'Fold' : 'Unfold'} onClick={() => set(open ? 'folded' : 'open')}
          >
            {lead}
            {open ? null : <span key={line} ref={peek} className="brief-peek" aria-hidden="true">{line}</span>}
            <span className="brief-chevron">{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
          </button>
        )}
        {canBeside ? (
          <button type="button" className="icon-btn" aria-label="Read the brief beside the page" title="Beside the page" onClick={() => set('beside')}>
            <PanelRight size={16} />
          </button>
        ) : null}
      </div>
      {open ? <p id={id} className="brief-text">{text}</p> : null}
    </section>
  );
}

/**
 * The brief beside the page: a pane of its own in the frame's right column, as tall as the window allows and
 * scrolling by itself, so a long brief stays in sight while the page is written. Its one control puts the brief
 * back on the page, folded (Escape does the same).
 */
export function BriefPane(p: { brief: BriefOnDesk }) {
  const { text, set, arrived } = p.brief;
  const back = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (arrived()) back.current?.focus({ preventScroll: true });
  }, [arrived]);
  if (!text) return null;
  return (
    <section
      className="panel brief-pane print" aria-label="The brief"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        set('folded');
      }}
    >
      <header className="panel-head">
        <h2 className="panel-title brief-pane-title">
          <span className="brief-lock" title={GIVEN}><Lock size={14} /></span>
          Brief
        </h2>
        <button ref={back} type="button" className="icon-btn" aria-label="Put the brief back on the page" title="Back on the page" onClick={() => set('folded')}>
          <Cross size={16} />
        </button>
      </header>
      <div className="brief-pane-body" tabIndex={0}>
        <p className="brief-text">{text}</p>
      </div>
    </section>
  );
}
