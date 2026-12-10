import { useCallback, useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/**
 * Hold to ink: a button whose background fills left → right while it is held. The CSS custom property
 * --flow runs 0 → 1 over --ink-flow; let go early and it drains back. On completion onInk(holdMs) fires once.
 * Pointer: press and hold. Keyboard: hold Enter or Space. A short tap (released quickly) calls onTap.
 * `children` is the button's wording (default "Hold to ink"); `label` is its accessible name.
 */
export function HoldToInk(p: {
  onInk: (holdMs: number) => void;
  onTap?: () => void;
  disabled?: boolean;
  className?: string;
  label?: string;
  children?: ReactNode;
}) {
  const el = useRef<HTMLButtonElement>(null);
  const raf = useRef(0);
  const flow = useRef(0);
  const holding = useRef(false);
  const startedAt = useRef(0);
  const done = useRef(false);
  const duration = useRef(620);
  const cb = useRef(p);
  cb.current = p;

  const paint = (v: number) => {
    flow.current = v;
    const node = el.current;
    if (!node) return;
    node.style.setProperty('--flow', v.toFixed(4));
    node.classList.toggle('is-holding', holding.current);
    node.classList.toggle('is-flowing', v > 0 && v < 1);
  };

  const loop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      if (holding.current) {
        const v = Math.min(1, flow.current + dt / duration.current);
        paint(v);
        if (v >= 1) {
          holding.current = false;
          done.current = true;
          el.current?.classList.add('is-inked');
          el.current?.classList.remove('is-holding', 'is-flowing');
          cb.current.onInk(Math.round(performance.now() - startedAt.current));
          return;
        }
      } else {
        const v = Math.max(0, flow.current - dt / (duration.current * 0.45));
        paint(v);
        if (v <= 0) return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);

  const begin = () => {
    if (cb.current.disabled || done.current || holding.current) return;
    const node = el.current;
    if (node) {
      const raw = getComputedStyle(node).getPropertyValue('--ink-flow').trim();
      const n = parseFloat(raw);
      if (Number.isFinite(n) && n > 0) duration.current = raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n;
    }
    holding.current = true;
    startedAt.current = performance.now();
    loop();
  };

  const release = (tap: boolean) => {
    if (!holding.current) return;
    holding.current = false;
    const heldFor = performance.now() - startedAt.current;
    loop();
    if (tap && heldFor < 220) cb.current.onTap?.();
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    begin();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) begin();
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    release(true);
  };

  const words = p.children ?? 'Hold to ink';
  return (
    <button
      ref={el}
      type="button"
      className={`btn btn--sm hold-to-ink${p.className ? ` ${p.className}` : ''}`}
      style={{ '--flow': 0 } as CSSProperties}
      disabled={p.disabled || undefined}
      aria-label={p.label ?? 'Hold to ink this mark'}
      aria-description="Press and hold, or hold Enter, until the button has filled."
      onPointerDown={onPointerDown}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
      onLostPointerCapture={() => release(false)}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => release(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="hold-words">{words}</span>
      {/* the ink: the same words in reverse, uncovered from the left as --flow grows */}
      <span className="hold-fill" aria-hidden="true"><span className="hold-words">{words}</span></span>
    </button>
  );
}
