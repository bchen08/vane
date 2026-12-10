import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref,
} from 'react';
import { spokenInto } from '../../../shared/speech';
import { useDictation } from '../lib/dictation';
import { MicButton } from './MicButton';

/** What the control that opens a popover carries: spread it on a button. */
export interface PopTrigger {
  ref: Ref<HTMLButtonElement>;
  'aria-expanded': boolean;
  'aria-haspopup': 'dialog';
  'aria-controls': string | undefined;
  onClick: () => void;
}

/** Before it has been measured: not seen, but there — a field inside can still take the keyboard. */
const UNPLACED: CSSProperties = { position: 'fixed', left: 0, top: 0, opacity: 0 };
const EDGE = 8;
const GAP = 4;

/**
 * A popover: a small panel that opens beside the control that asked for it. No modal, no overlay (§8).
 * It is laid over the page (fixed), so a scrolling column or a narrow rail never clips it, and it is kept
 * inside the window. Escape, a press anywhere else, or `close()` from its content folds it; the keyboard goes
 * back to the control. Give a field inside it `autoFocus` and the keyboard starts there; otherwise it starts
 * on the panel, one Tab from its first control.
 */
export function Pop(p: {
  trigger: (props: PopTrigger, open: boolean) => ReactNode;
  /** What the panel is, for a screen reader. */
  label: string;
  /** Which edge of the control the panel lines up with. */
  align?: 'start' | 'end';
  className?: string;
  /** A class for the span that holds the control and the panel, where the control has to be placed. */
  anchorClass?: string;
  onOpen?: () => void;
  onClose?: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>(UNPLACED);
  const btn = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const id = useId();
  const cb = useRef(p);
  cb.current = p;

  const isOpen = useRef(false);
  const close = useCallback((refocus = true) => {
    if (isOpen.current) {
      isOpen.current = false;
      setOpen(false);
      cb.current.onClose?.();
    }
    if (refocus) btn.current?.focus({ preventScroll: true });
  }, []);

  const place = useCallback(() => {
    const b = btn.current, el = panel.current;
    if (!b || !el) return;
    const r = b.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    let left = cb.current.align === 'end' ? r.right - w : r.left;
    left = Math.max(EDGE, Math.min(left, vw - w - EDGE));
    let top = r.bottom + GAP;
    if (top + h > vh - EDGE && r.top - GAP - h >= EDGE) top = r.top - GAP - h;
    setPos((was) => (was.left === left && was.top === top && was.opacity === undefined ? was : { position: 'fixed', left, top }));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const el = panel.current;
    // the keyboard starts in the panel, unless a field inside already took it
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const ro = typeof ResizeObserver === 'undefined' || !el ? null : new ResizeObserver(place);
    if (el) ro?.observe(el);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && (panel.current?.contains(t) || btn.current?.contains(t))) return;
      close(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open, close]);

  const toggle = () => {
    if (open) { close(); return; }
    setPos(UNPLACED);
    isOpen.current = true;
    setOpen(true);
    cb.current.onOpen?.();
  };

  return (
    <span className={`pop-anchor${p.anchorClass ? ` ${p.anchorClass}` : ''}`}>
      {p.trigger({ ref: btn, 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-controls': open ? id : undefined, onClick: toggle }, open)}
      {open ? (
        <div
          ref={panel} id={id} className={`pop${p.className ? ` ${p.className}` : ''}`} style={pos}
          role="dialog" aria-label={p.label} tabIndex={-1}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}
        >
          {p.children(close)}
        </div>
      ) : null}
    </span>
  );
}

/**
 * The one question a cut or a regraft asks: a field, and the button that does it. An empty answer is not sent.
 * Used wherever a branch is cut ("Why?") or brought back ("What changed?"). The answer can be said instead of
 * typed: the mic puts what it hears in the field as it hears it, and it is sent the same way — what the field
 * shows is what is sent, whether or not the browser had finished the phrase.
 */
export function OneLine(p: {
  placeholder: string; go: string; danger?: boolean; icon?: ReactNode; maxLength?: number;
  onSend: (text: string) => void;
}) {
  const [value, setValue] = useState('');
  /** What is in the field this instant — ahead of `value` until the next render. */
  const now = useRef('');
  const put = (v: string) => { now.current = v; setValue(v); };
  const [nudge, setNudge] = useState(false);
  const field = useRef<HTMLInputElement | null>(null);
  /** A phrase still being heard: the field as it was before it. */
  const phrase = useRef<{ from: string } | null>(null);
  /** The field was just filled by the mic: it is scrolled to its end, where the newest words are. */
  const heardNow = useRef(false);
  const mic = useDictation((heard, done) => {
    const from = phrase.current?.from ?? now.current;
    put(spokenInto(from, heard));
    phrase.current = done ? null : { from };
    heardNow.current = true;
    setNudge(false);
  });
  useLayoutEffect(() => {
    if (!heardNow.current) return;
    heardNow.current = false;
    const f = field.current;
    if (f) f.scrollLeft = f.scrollWidth;
  }, [value]);
  const send = () => {
    const text = now.current.trim();
    if (!text) { setNudge(true); return; }
    mic.drop();                         // what the field shows is the answer: nothing more is waited for
    p.onSend(text);
  };
  return (
    <form className="one-line" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <input
        ref={field} className="field field--sm" autoFocus autoComplete="off" maxLength={p.maxLength ?? 2000}
        placeholder={p.placeholder} aria-label={p.placeholder} aria-invalid={nudge && !value.trim() ? true : undefined}
        value={value}
        onChange={(e) => {
          // typed into while a phrase was still being heard: the words so far stay, and the mic starts afresh
          if (phrase.current) { phrase.current = null; mic.cut(); }
          put(e.target.value);
          if (nudge) setNudge(false);
        }}
      />
      {mic.supported ? <MicButton listening={mic.listening} onToggle={() => { mic.toggle(); field.current?.focus(); }} /> : null}
      <button type="submit" className={`btn btn--sm ${p.danger ? 'btn--danger' : 'btn--primary'}`}>{p.icon}{p.go}</button>
    </form>
  );
}
