/**
 * ScreenMark — one whole screen on the page: its name like any other mark, then the wireframe with, beside it,
 * the features it shows (as tags) and whether someone starts here (a flag).
 * Pencil — grey and dashed, with "Hold to ink" and the eraser — while it is the AI's; solid once the student
 * has inked (or drawn) it. Nothing is captioned: what a control is for is its `title`.
 */
import { useEffect, useRef, useState } from 'react';
import type { Card, TreeState, Wire } from '../../../shared/types';
import { inkInView } from '../../../shared/view';
import { useGrove } from '../lib/store';
import { Tick } from '../ui/Tick';
import { HoldToInk } from '../ui/HoldToInk';
import { Pop } from '../ui/Pop';
import { Check, Eraser, Flag, Plus } from '../ui/icons';
import { WireSketch } from './WireSketch';
import './sketch.css';

const EMPTY_WIRE: Wire = { device: 'phone', els: [] };
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * Where someone starts: a flag. On a mark the student can change it is a toggle; anywhere else it is shown
 * only when set. What it means on this project ("Start here", "Run this first") is its title. (Shared with UseMark.)
 */
export function StartFlag(p: { on: boolean; editable: boolean; ask: string; set: string; voice: 'ink' | 'pencil'; onToggle?: () => void }) {
  if (p.editable) {
    const says = cap(p.on ? p.set : p.ask);
    return (
      <button type="button" className={`icon-btn start-flag${p.on ? ' is-on' : ''}`} aria-pressed={p.on} aria-label={cap(p.ask)} title={says} onClick={p.onToggle}>
        <Flag size={16} />
      </button>
    );
  }
  if (!p.on) return null;
  return (
    <span className={`start-flag start-flag--set${p.voice === 'pencil' ? ' is-pencil' : ''}`} title={cap(p.set)}>
      <Flag size={16} /><span className="sr-only">{cap(p.set)}</span>
    </span>
  );
}

/**
 * The features a screen shows or a use covers, as tags — only the ones it does cover. On a mark the student can
 * change, a small "+" opens the list of features in ink to tick on or off; one that nothing covers yet says so
 * in its title. (Shared with UseMark.)
 */
export function Covers(p: {
  /** What the tags are: "Shows", "Covers", "Tries". */
  title: string;
  features: Card[];
  shows: string[];
  editable: boolean;
  voice: 'ink' | 'pencil';
  /** Features some inked mark on the page already covers. */
  covered: Set<string>;
  /** What the title of a feature nothing covers yet adds: "not on a screen yet". */
  missing: string;
  onToggle: (featureId: string) => void;
}) {
  const on = p.features.filter((f) => p.shows.includes(f.id));
  if (!on.length && !(p.editable && p.features.length)) return null;
  return (
    <ul className="covers" aria-label={p.title}>
      {on.map((f) => (
        <li key={f.id} className="covers-item">
          <span className={`tag cover ${p.voice === 'pencil' ? 'tag--pencil' : 'tag--pass'}`} title={f.text}>
            <span className="cover-text">{f.text}</span>
          </span>
        </li>
      ))}
      {p.editable && p.features.length ? (
        <li className="covers-item">
          <Pop
            label={p.title} className="covers-pop"
            trigger={(props) => (on.length ? (
              <button type="button" className="icon-btn covers-add" aria-label={p.title} title={p.title} {...props}><Plus size={14} /></button>
            ) : (
              <button type="button" className="btn btn--sm btn--quiet covers-add" {...props}><Plus size={14} /> {p.title}</button>
            ))}
          >
            {() => (
              <div className="menu" role="menu">
                {p.features.map((f) => {
                  const ticked = p.shows.includes(f.id);
                  return (
                    <button
                      key={f.id} type="button" role="menuitemcheckbox" aria-checked={ticked}
                      title={p.covered.has(f.id) ? undefined : cap(p.missing)} onClick={() => p.onToggle(f.id)}
                    >
                      <span className="covers-tick" aria-hidden="true">{ticked ? <Check size={14} /> : null}</span>
                      <span>{f.text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Pop>
        </li>
      ) : null}
    </ul>
  );
}

export function ScreenMark(p: { card: Card; state: TreeState; leafId: string; readOnly?: boolean }) {
  const { card, state, leafId } = p;
  const storeCanWrite = useGrove((s) => s.canWrite);
  const edit = useGrove((s) => s.edit);
  const ink = useGrove((s) => s.ink);
  const erase = useGrove((s) => s.erase);

  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(card.text);
  const cancelled = useRef(false);
  const nameBtn = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!renaming && refocus.current) { refocus.current = false; nameBtn.current?.focus(); }
  }, [renaming]);

  /** Re-arms the hold button after a hold that did not end in ink (the server said no). */
  const [arm, setArm] = useState(0);

  // Writing only ever happens on the living line's tip; anything else on screen is being read.
  const writable = !p.readOnly && storeCanWrite && leafId === state.tip;
  const isPencil = card.state === 'pencil';
  const isErased = card.state === 'erased';
  const editable = card.state === 'ink' && writable;
  // A rubbed-out pencil sketch that was never inked stays pencil: it was never the student's.
  const tone: 'pencil' | 'ink' = isPencil || (isErased && card.origin === 'ai' && !card.tick) ? 'pencil' : 'ink';
  const wire = card.wire ?? EMPTY_WIRE;
  const name = card.text.trim() || 'Untitled screen';

  const inkCards = inkInView(state, leafId);
  const features = inkCards.filter((c) => c.kind === 'feature');
  const shows = card.shows ?? [];
  const shownSomewhere = new Set<string>();
  for (const c of inkCards) if (c.kind === 'screen' && c.id !== card.id) for (const id of c.shows ?? []) shownSomewhere.add(id);
  if (card.state === 'ink') for (const id of shows) shownSomewhere.add(id);

  const commitName = () => {
    const text = draft.trim();
    setRenaming(false);
    if (!cancelled.current && text && text !== card.text) void edit(card.id, { text });
  };
  const toggleShown = (featureId: string) => {
    const live = new Set(features.map((f) => f.id));
    const kept = shows.filter((id) => live.has(id)); // drop ids of features that have since been struck
    const next = kept.includes(featureId) ? kept.filter((id) => id !== featureId) : [...kept, featureId];
    void edit(card.id, { shows: next });
  };

  return (
    <section className="screen-mark" data-state={card.state} data-voice={tone} data-card={card.id} aria-label={`Screen: ${name}${isPencil ? ' (in pencil)' : isErased ? (card.inkedSeq ? ' (struck out)' : ' (rubbed out)') : ''}`}>
      <div className="mark-row screen-mark-row">
        {card.tick && !isErased ? <span className="mark-gutter"><Tick card={card} state={state} /></span> : null}
        {renaming ? (
          <input
            className="field screen-mark-name-input"
            autoFocus
            value={draft}
            aria-label="Name of this screen"
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); refocus.current = true; e.currentTarget.blur(); }
              else if (e.key === 'Escape') { e.preventDefault(); cancelled.current = true; refocus.current = true; e.currentTarget.blur(); }
            }}
          />
        ) : writable && !isErased ? (
          <button
            ref={nameBtn}
            type="button"
            className="screen-mark-name"
            title="Rename"
            aria-label={`${name}. Rename.`}
            onClick={() => { cancelled.current = false; setDraft(card.text); setRenaming(true); }}
          >
            {name}
          </button>
        ) : (
          <p className="screen-mark-name">{name}</p>
        )}
        <StartFlag
          on={!!card.isStart} editable={editable} voice={tone}
          ask="Start here" set="The start"
          onToggle={() => void edit(card.id, { isStart: !card.isStart })}
        />
      </div>

      <div className="screen-mark-body">
        <div className="screen-mark-sketch">
          <WireSketch wire={wire} tone={tone} editable={editable} onChange={editable ? (w) => void edit(card.id, { wire: w }) : undefined} />
        </div>

        <div className="screen-mark-notes">
          <Covers
            title="Shows" features={features} shows={shows} editable={editable} voice={tone}
            covered={shownSomewhere} missing="not on a screen yet"
            onToggle={toggleShown}
          />
          {isPencil && writable ? (
            <div className="mark-actions screen-mark-actions">
              <HoldToInk
                key={arm}
                label={`Hold to ink this screen: ${name}`}
                onInk={(holdMs) => { void ink(card.id, holdMs).then(() => setArm((n) => n + 1)); }}
              />
              <button type="button" className="icon-btn" aria-label={`Rub out this screen: ${name}`} title="Rub out" onClick={() => void erase(card.id)}>
                <Eraser size={16} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default ScreenMark;
