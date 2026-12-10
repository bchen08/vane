import { HELPER } from '../../../shared/names';
import { useEffect, useRef, useState } from 'react';
import type { Card, TreeState } from '../../../shared/types';
import { moveLabel } from '../../../shared/ledger';
import { useGrove } from '../lib/store';
import { TickMark } from './icons';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** "3 Dec, 14:02" */
export function shortWhen(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/**
 * The tick in the gutter. An inked AI mark carries it for good; hovering or focusing it opens the tick's ledger,
 * cut to essentials: what the agent did (the move behind the mark), "reworded" if the student changed it, when
 * it was inked — and, for a starting idea, why the student took it.
 *
 * `state` is the tree the card belongs to — pass it where the store holds no tree or another one (replay,
 * the instructor's pages); without it the tick looks in the store.
 */
export function Tick(p: { card: Card; holdMs?: number; state?: TreeState }) {
  const { card } = p;
  const heldFromLog = useGrove((s) => {
    if (p.holdMs !== undefined || card.inkedSeq === undefined) return undefined;
    const e = s.events.find((x) => x.seq === card.inkedSeq);
    return e && e.body.type === 'card.inked' && e.body.cardId === card.id ? e.body.holdMs : undefined;
  });
  // who is reading: the student sees "your", anyone else sees "the student's" (§4.3)
  const reader = useGrove((s) => s.me?.user.role);
  // what a feature is called on this sheet ("steps" on a coding problem): the tree being read, else the store's
  const storeProject = useGrove((s) => s.state?.project);
  const project = p.state?.project ?? storeProject;
  // the ledger is laid over the page: it is placed under the tick whenever the pointer or the keyboard reaches it
  const wrap = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!active) return;
    const place = () => {
      const w = wrap.current, el = pop.current;
      if (!w || !el) return;
      const r = w.getBoundingClientRect();
      const room = document.documentElement.clientWidth - (el.offsetWidth || 340) - 8;
      el.style.top = `${Math.round(r.bottom + 4)}px`;
      el.style.left = `${Math.round(Math.max(8, Math.min(r.left, room)))}px`;
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [active]);
  if (!card.tick) return null;
  const voice = reader === 'instructor' ? 'student' : 'you';
  const who = voice === 'student' ? 'the student' : 'you';

  const held = p.holdMs ?? heldFromLog;
  const when = shortWhen(card.inkedAt);
  const fresh = card.inkedAt ? Date.now() - Date.parse(card.inkedAt) < 4000 : false;
  const inkedLine = `${when || 'Inked'}${held !== undefined ? ` · held ${(held / 1000).toFixed(1)} s` : ''}`;
  const move = moveLabel(card, voice, project) || `From ${HELPER.the}`;

  return (
    <span
      ref={wrap} className={`tick${fresh ? ' tick--fresh' : ''}`}
      onMouseEnter={() => setActive(true)} onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)} onBlur={() => setActive(false)}
    >
      <button
        type="button" className="tick-btn"
        aria-label={`${move}${card.reworded ? `, reworded by ${who}` : ''}. Inked ${when}.`}
      >
        <TickMark size={16} />
      </button>
      <span ref={pop} className="pop tick-pop" role="tooltip">
        <span className="tick-move">{move}</span>
        {card.reworded ? <span className="tag tick-reworded">reworded</span> : null}
        {card.inkReason ? <span className="tick-reason">“{card.inkReason}”</span> : null}
        <span className="tick-when num">{inkedLine}</span>
      </span>
    </span>
  );
}
