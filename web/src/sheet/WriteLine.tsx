import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { CardKind, GroveEventBody, NewCard, StageId } from '../../../shared/types';
import { newId } from '../../../shared/ids';
import { mostlySpoken, spokenInto, spokenLeft } from '../../../shared/speech';
import { useGrove } from '../lib/store';
import { keepDraft } from '../lib/drafts';
import { useDictation } from '../lib/dictation';
import { MicButton } from '../ui/MicButton';
import { mostlyPasted } from './Mark';
import { projectOf, splitLines, takesLines } from './layout';
import { kindLabel } from '../../../shared/stages';
import { Stuck } from './Stuck';

/** The server takes at most 200 events in one request (LIMITS in shared/reducer.ts). */
const MOST_AT_ONCE = 200;

/** How many characters of the line a heard phrase accounts for. */
const saidLength = (heard: string): number => heard.replace(/\s+/g, ' ').trim().length;

/** Of this line, how much arrived in a paste? Each pasted piece is compared line by line. */
function pastedShare(raw: string, pastes: string[]): number {
  let covered = 0;
  for (const paste of pastes) {
    for (const piece of paste.split(/\r\n|\r|\n/)) {
      const p = piece.trim();
      if (!p) continue;
      if (raw.includes(p)) covered = Math.max(covered, p.length);
      else if (p.includes(raw)) covered = Math.max(covered, raw.length);
    }
  }
  return covered;
}

/**
 * An empty line. Its placeholder is an opener — the first words of the sentence about to be finished.
 * Type, press Enter, and the mark is on the page in ink. The line stays ready for the next.
 * Or speak: the mic at the end of the line is a second keyboard. What is said lands in the line as text, as it
 * is heard — the student's own words, to read and change like anything typed — and Enter inks it the same way,
 * as theirs (`spoken` is noted with the mark, as a paste is; it changes nothing). A phrase still being heard is in
 * the line already and may yet be put right by the browser; the moment the student takes the line in hand — Enter,
 * a key, Escape, a turned page — the words it shows are the line's. The mic keeps listening for the next line.
 * Several lines at once — pasted, or typed with Shift+Enter — become one mark per line (top-level lines only),
 * each in ink, each the student's, each noted as pasted when it arrived in a paste; a small chip counts them.
 * Nothing is printed under the line. `stuck` puts a small "Stuck?" at its end while nothing has been typed;
 * an opener picked there lands in the line, with the caret where the writing goes on.
 * A turned page keeps what was typed on it: when the page this line is on is taken away (another stage, another
 * way, the spec, the record, hand-in) whatever is in the line is saved exactly as Enter would save it (lib/drafts).
 */
export function WriteLine(p: {
  stage: StageId; kind: CardKind; placeholder: string; parentId?: string; depth?: number;
  /** Added to the writing itself — a typed command or call is written in the mono face. */
  textClass?: string;
  stuck?: boolean;
  /** The line was just asked for (the page's question or note line): the keyboard starts in it. */
  autoFocus?: boolean;
}) {
  const write = useGrove((s) => s.write);
  const act = useGrove((s) => s.act);
  const project = useGrove((s) => projectOf(s.state));
  /** The placeholder is an opener ("$ …"), which is no name for a field: a screen reader hears the kind first. */
  const name = `${kindLabel(p.kind, project) || p.kind}: ${p.placeholder}`;
  const [value, setValue] = useState('');
  /**
   * What is in the line this instant — ahead of `value` until the next render. Saving reads this, so a line
   * saved twice in one breath (a page turning asks every line, and may ask again) is written once.
   */
  const now = useRef('');
  const put = (v: string) => { now.current = v; setValue(v); };
  const ref = useRef<HTMLTextAreaElement>(null);
  const pasted = useRef(0);
  const pastes = useRef<string[]>([]);
  /** How much of the line was said rather than typed. */
  const spoken = useRef(0);
  /** A phrase still being heard: the line as it was before it, and the words of it so far. */
  const phrase = useRef<{ from: string; heard: string } | null>(null);
  /** The opener the line was last filled with: on its own it is not a mark. */
  const opener = useRef('');
  const depth = p.depth ?? 0;
  const plural = takesLines(p.kind, p.parentId);
  const lines = plural ? splitLines(value) : [];
  const several = lines.length > 1;

  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }, [value]);

  const extras = (): Partial<NewCard> => ({
    ...(p.parentId ? { parentId: p.parentId } : {}),
    ...(p.kind === 'question' ? { qSource: 'student' as const } : {}),
    ...(p.kind === 'screen' ? { wire: { device: 'phone' as const, els: [] }, shows: [] } : {}),
    ...(p.kind === 'use' ? { shows: [] } : {}),
  });

  // Speaking: the phrase being heard goes into the line — into the opener's gap while it has one, else on the
  // end — and is replaced there as it grows, until it is finished.
  const mic = useDictation((heard, done) => {
    const from = phrase.current?.from ?? now.current;
    put(spokenInto(from, heard, { gap: !!opener.current, keepCase: !!p.textClass }));
    if (done) { phrase.current = null; spoken.current += saidLength(heard); }
    else phrase.current = { from, heard };
  });
  const toggleMic = () => { mic.toggle(); ref.current?.focus(); };
  /**
   * The student takes the line in hand while a phrase is still being heard: the words it shows are the line's
   * now (said, like any others), and the mic starts afresh so the rest of that phrase does not arrive on top.
   */
  const settle = () => {
    const ph = phrase.current;
    if (!ph) return;
    phrase.current = null;
    spoken.current += saidLength(ph.heard);
    mic.cut();
  };

  const clear = () => {
    settle();
    pasted.current = 0; pastes.current = []; spoken.current = 0; opener.current = ''; put('');
  };

  /** What is in the line becomes marks, in ink. False when there is nothing to save: an empty line, or an opener nobody finished. */
  const save = (): boolean => {
    settle();
    const text = now.current.trim();
    if (!text) return false;
    // an opener nobody finished is not a sentence
    if (opener.current && text === opener.current.trim()) return false;
    const said = mostlySpoken(spoken.current, text);
    const each = plural ? splitLines(now.current) : [];
    if (each.length > 1) {
      const bodies: GroveEventBody[] = each.map((l) => ({
        type: 'card.written',
        card: {
          id: newId('c_'), stage: p.stage, kind: p.kind, text: l.text, ...extras(),
          ...(mostlyPasted(pastedShare(l.raw, pastes.current), l.raw) ? { pasted: true } : {}),
          ...(said ? { spoken: true } : {}),
        },
      }));
      clear();
      for (let i = 0; i < bodies.length; i += MOST_AT_ONCE) void act(bodies.slice(i, i + MOST_AT_ONCE));
    } else {
      const wasPasted = mostlyPasted(pasted.current, text);
      clear();
      void write({ stage: p.stage, kind: p.kind, text, ...extras(), ...(wasPasted ? { pasted: true } : {}), ...(said ? { spoken: true } : {}) });
    }
    return true;
  };
  const commit = () => { if (save()) ref.current?.focus(); };

  // The page turning saves the line too — the newest `save`, with whatever has been typed since it was put on the page.
  const latest = useRef(save);
  useLayoutEffect(() => { latest.current = save; });
  useEffect(() => keepDraft(() => { latest.current(); }), []);

  /** An opener from "Stuck?": it becomes the line, and the caret goes where the writing goes on — the first "…", or the end. */
  const takeOpener = (text: string) => {
    settle();
    pasted.current = 0; pastes.current = []; spoken.current = 0;
    opener.current = text;
    put(text);
    const gap = text.indexOf('…');
    window.requestAnimationFrame(() => {
      const ta = ref.current;
      if (!ta) return;
      ta.focus();
      if (gap >= 0) ta.setSelectionRange(gap, gap + 1);
      else ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  };

  const typing = value.trim().length > 0;
  return (
    <div className={`write-line${depth > 0 ? ' write-line--child' : ''}`} style={{ '--depth': depth } as CSSProperties}>
      <div className={`write-row${mic.supported ? ' write-row--mic' : ''}`}>
        <textarea
          ref={ref} rows={1} className={`write-input ink${p.textClass ? ` ${p.textClass}` : ''}`} value={value}
          placeholder={p.placeholder} aria-label={name} autoFocus={p.autoFocus || undefined}
          onChange={(e) => { settle(); spoken.current = spokenLeft(spoken.current, now.current, e.target.value); put(e.target.value); }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            pasted.current += text.length;
            if (text.trim()) pastes.current.push(text);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); commit(); }
            else if (e.key === 'Escape' && value) { e.stopPropagation(); clear(); }
          }}
        />
        {several ? <span className="chip chip--flat write-count num" aria-live="polite">{lines.length} marks</span> : null}
        {p.stuck && !p.parentId ? <Stuck stage={p.stage} kind={p.kind} typing={typing} onOpener={takeOpener} /> : null}
        {mic.supported ? <MicButton listening={mic.listening} onToggle={toggleMic} className="write-mic" /> : null}
      </div>
    </div>
  );
}
