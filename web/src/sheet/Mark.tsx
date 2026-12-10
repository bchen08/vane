import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { Card, ProjectType, TreeState } from '../../../shared/types';
import { useGrove } from '../lib/store';
import { Tick } from '../ui/Tick';
import { HoldToInk } from '../ui/HoldToInk';
import { OneLine } from '../ui/Pop';
import { Eraser, Lock, Nib } from '../ui/icons';
import { isGiven } from './layout';

/** Did most of this text arrive in one paste? A neutral fact, recorded with the mark. */
export function mostlyPasted(pastedChars: number, text: string): boolean {
  const n = text.trim().length;
  return n > 0 && pastedChars / n >= 0.7;
}

/** A starting idea: the one mark the agent's `starter` move writes ("Start", under "Stuck?"). */
export function isStartingIdea(card: Pick<Card, 'origin' | 'aiRole'>): boolean {
  return card.origin === 'ai' && card.aiRole === 'starter';
}

const GIVEN = 'Given with the assignment';

/**
 * The bones every mark shares: a row of writing with its actions at the right, and a slot in the gutter for the
 * tick. Who wrote it is shown, not said (§8): pencil is grey, italic and dashed; given sits on a tinted strip
 * with a lock; an inked AI mark has its tick. The kind is not printed here — a group carries it once, and a
 * mark under another mark starts its own line with it (`lead`, set by whoever lays the page out).
 * `state` is only needed where the store does not hold this tree (the replay): the tick reads it.
 */
export function MarkFrame(p: {
  card: Card; depth?: number; tone: 'ink' | 'pencil' | 'erased' | 'given'; highlight?: boolean; className?: string;
  state?: TreeState; below?: ReactNode; children: ReactNode;
}) {
  const { card, depth = 0 } = p;
  const given = p.tone === 'given';
  const cls = [
    'mark', `mark--${p.tone}`,
    depth > 0 ? 'mark--child' : '',
    card.kind === 'question' ? 'mark--question' : '',
    card.kind === 'question' && card.qSource === 'agent' ? 'mark--agent' : '',
    card.kind === 'note' ? 'mark--note' : '',
    p.highlight ? 'is-highlight' : '',
    p.className ?? '',
  ].filter(Boolean).join(' ');
  return (
    <div className={cls} style={{ '--depth': depth } as CSSProperties} data-card={card.id}>
      <div className="mark-row">
        {card.tick && !isGiven(card) && p.tone !== 'erased' ? <span className="mark-gutter"><Tick card={card} state={p.state} /></span> : null}
        {p.children}
        {given ? <span className="mark-lock" title={GIVEN}><Lock size={14} /><span className="sr-only">{GIVEN}</span></span> : null}
      </div>
      {p.below}
    </div>
  );
}

/** The grey word a mark under another mark starts its line with. */
/** The kind, at the start of a line under another mark — left out when the line already opens with those words. */
function Lead(p: { word?: string; text?: string }) {
  if (!p.word || (p.text && opensWith(p.text, p.word))) return null;
  return <span className="mark-lead">{p.word}</span>;
}
const opensWith = (text: string, word: string) => text.trim().toLowerCase().startsWith(word.trim().toLowerCase());

/**
 * Read-only mark — used by the replay (SheetView), when reading another way, a cut branch or a handed-in
 * sheet, and for every given mark: what came with the assignment stays as it is.
 * `textClass` is added to the text only while it is in the ink voice (a typed command or call).
 */
export function StaticMark(p: {
  card: Card; depth?: number; highlight?: boolean; project?: ProjectType; textClass?: string; state?: TreeState; lead?: string;
}) {
  const { card } = p;
  const given = isGiven(card);
  const tone = card.state === 'erased' ? 'erased' : given ? 'given' : card.state === 'pencil' ? 'pencil' : 'ink';
  const voice = given ? 'print' : card.state === 'pencil' || (card.state === 'erased' && card.origin === 'ai' && !card.inkedSeq) ? 'pencil' : 'ink';
  return (
    <MarkFrame card={card} depth={p.depth} tone={tone} highlight={p.highlight} state={p.state}>
      <p className={`mark-text ${voice}${voice === 'ink' && p.textClass ? ` ${p.textClass}` : ''}`}>
        <Lead word={p.lead} text={card.text} />{card.text}
        {tone === 'erased' ? <span className="sr-only"> ({card.inkedSeq ? 'struck out' : 'rubbed out'})</span> : null}
        {tone === 'pencil' ? <span className="sr-only"> (in pencil)</span> : null}
      </p>
    </MarkFrame>
  );
}

function Editor(p: { initial: string; voice: 'ink' | 'pencil'; textClass?: string; onCommit: (text: string, pasted: boolean) => void; onCancel: () => void }) {
  const [value, setValue] = useState(p.initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const pasted = useRef(0);
  const settled = useRef(false);
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }, [value]);
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }, []);
  const commit = () => {
    if (settled.current) return;
    settled.current = true;
    const text = value.trim();
    if (!text || text === p.initial.trim()) p.onCancel();
    else p.onCommit(text, mostlyPasted(pasted.current, text));
  };
  return (
    <textarea
      ref={ref} className={`mark-edit ${p.voice}${p.voice === 'ink' && p.textClass ? ` ${p.textClass}` : ''}`} rows={1} value={value} aria-label="Reword"
      onChange={(e) => setValue(e.target.value)}
      onPaste={(e) => { pasted.current += e.clipboardData.getData('text').length; }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); settled.current = true; p.onCancel(); }
      }}
      onBlur={commit}
    />
  );
}

/**
 * One mark on the page, with everything the student can do to it.
 * A given mark offers nothing: no reword, no eraser, no hold — only the lines the page puts under it.
 * A pencil mark offers its two actions, always in sight: hold to ink, rub out. There is no other way to ink it.
 */
export function Mark(p: { card: Card; depth?: number; readOnly?: boolean; project?: ProjectType; textClass?: string; lead?: string }) {
  const { card, depth = 0, project, textClass, lead } = p;
  const ink = useGrove((s) => s.ink);
  const erase = useGrove((s) => s.erase);
  const edit = useGrove((s) => s.edit);
  const [editing, setEditing] = useState(false);
  const [striking, setStriking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** A starting idea whose hold has completed: waiting for the reason. The number is how long it was held. */
  const [taking, setTaking] = useState<number | null>(null);
  /** Re-arms the hold button after a hold that did not end in ink. */
  const [arm, setArm] = useState(0);
  // an armed eraser does not stay armed
  useEffect(() => {
    if (!striking) return;
    const t = window.setTimeout(() => setStriking(false), 4000);
    return () => window.clearTimeout(t);
  }, [striking]);

  const agentQ = card.kind === 'question' && card.qSource === 'agent';
  if (p.readOnly || card.state === 'erased' || isGiven(card)) {
    return <StaticMark card={card} depth={depth} project={project} textClass={textClass} lead={lead} />;
  }

  const saveEdit = (text: string, pasted: boolean) => {
    setEditing(false);
    void edit(card.id, pasted ? { text, pasted: true } : { text });
  };
  const rubOut = () => {
    setLeaving(true);
    window.setTimeout(() => { void erase(card.id); }, 140);
  };
  const rearm = () => { setTaking(null); setArm((n) => n + 1); };
  /** Escape from the reason: back in pencil, and the keyboard is back on the hold button. */
  const putBack = () => {
    rearm();
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-card="${CSS.escape(card.id)}"] .hold-to-ink`)?.focus();
    });
  };
  const openEditor = { onClick: () => setEditing(true), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditing(true); } } };

  if (card.state === 'pencil') {
    const start = isStartingIdea(card);
    // a starting idea is inked with a reason: the hold has completed, nothing is in ink yet, and one field asks why
    const below = taking !== null ? (
      <div className="mark-reason" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); putBack(); } }}>
        <OneLine placeholder="Why this one?" go="Ink" onSend={(reason) => { void ink(card.id, taking, reason).then(rearm); }} />
      </div>
    ) : null;
    return (
      <MarkFrame card={card} depth={depth} tone="pencil" className={leaving ? 'is-leaving' : undefined} below={below}>
        {editing ? (
          <><Lead word={lead} /><Editor initial={card.text} voice="pencil" onCommit={saveEdit} onCancel={() => setEditing(false)} /></>
        ) : (
          <p
            className="mark-text pencil mark-text--editable" tabIndex={0} role="button"
            aria-label={`In pencil: ${card.text}. Reword.`} title="Reword" {...openEditor}
          >
            <Lead word={lead} text={card.text} />{card.text}
          </p>
        )}
        {!editing && taking === null ? (
          <span className="mark-actions">
            <HoldToInk
              key={arm}
              label={`Hold to ink: ${card.text}`}
              onInk={(ms) => { if (start) setTaking(ms); else void ink(card.id, ms).then(rearm); }}
            />
            <button type="button" className="icon-btn" aria-label={`Rub out: ${card.text}`} title="Rub out" onClick={rubOut}><Eraser size={16} /></button>
          </span>
        ) : null}
      </MarkFrame>
    );
  }

  // ink
  return (
    <MarkFrame card={card} depth={depth} tone="ink" className={leaving ? 'is-leaving' : undefined}>
      {editing ? (
        <><Lead word={lead} /><Editor initial={card.text} voice="ink" textClass={textClass} onCommit={saveEdit} onCancel={() => setEditing(false)} /></>
      ) : agentQ ? (
        <p className="mark-text ink"><Lead word={lead} text={card.text} />{card.text}</p>
      ) : (
        <>
          <p
            className={`mark-text ink mark-text--editable${textClass ? ` ${textClass}` : ''}`} tabIndex={0} role="button"
            aria-label={`${lead ? `${lead}: ` : ''}${card.text}. Reword.`} {...openEditor}
          >
            <Lead word={lead} text={card.text} />{card.text}
          </p>
          <span className={`mark-tools${striking ? ' is-open' : ''}`} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setStriking(false); }}>
            {striking ? (
              <button
                type="button" className="btn btn--sm btn--danger" autoFocus onClick={rubOut}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setStriking(false); } }}
              >
                <Eraser size={14} /> Strike out
              </button>
            ) : (
              <>
                <button type="button" className="icon-btn" aria-label="Reword" title="Reword" onClick={() => setEditing(true)}><Nib size={16} /></button>
                <button type="button" className="icon-btn" aria-label="Strike out" title="Strike out" onClick={() => setStriking(true)}><Eraser size={16} /></button>
              </>
            )}
          </span>
        </>
      )}
    </MarkFrame>
  );
}
