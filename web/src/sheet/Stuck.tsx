import { useEffect, useRef, useState } from 'react';
import type { CardKind, HelpResponse, StageId } from '../../../shared/types';
import { canStart, stuckKinds } from '../../../shared/stages';
import { useGrove } from '../lib/store';
import { Pop } from '../ui/Pop';
import { Eye, Pencil } from '../ui/icons';

type Example = NonNullable<HelpResponse['example']>;

const RECORDED = 'Recorded on your sheet. It does not lower your grade.';
const sentence = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/**
 * "Stuck?" at the end of an empty line (CLAUDE.md §4.7, §8): a small popover with three things and no sentences.
 *   · up to three openers as chips — the first words of a sentence; tap one and it is in the line;
 *   · "Example" — one printed line about a different project;
 *   · "Start" — the agent pencils one idea on the page (its words arrive here first, in pencil).
 * Nothing is gated behind anything else, and what cannot be had is not offered. Opening the popover asks for
 * the openers once per line per page visit; every ask is recorded by the server, which has the last word —
 * if it refuses, its sentence is shown in place. Nothing here is a mark.
 */
export function Stuck(p: {
  stage: StageId; kind: CardKind;
  /** the line has writing in it: the offer steps back unless the popover is open */
  typing?: boolean;
  /** an opener was picked: put it in the line */
  onOpener?: (text: string) => void;
}) {
  const { stage, kind } = p;
  const canWrite = useGrove((s) => s.canWrite);
  const reading = useGrove((s) => s.viewBranchId);
  const project = useGrove((s) => s.state?.project ?? 'app');
  const settings = useGrove((s) => s.assignment?.settings);
  const askHelp = useGrove((s) => s.askHelp);
  const askStart = useGrove((s) => s.askStart);

  /** null = not asked for yet on this visit */
  const [openers, setOpeners] = useState<string[] | null>(null);
  const [example, setExample] = useState<Example | null>(null);
  const [idea, setIdea] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'openers' | 'example' | 'start'>(null);
  const [open, setOpen] = useState(false);
  const asked = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  if (!canWrite || reading || !stuckKinds(stage, project).includes(kind)) return null;

  const openersOn = settings?.help?.questions !== false;
  const examplesOn = settings?.help?.examples !== false;
  const startOn = canStart(kind) && !!settings?.ai?.enabled && !!settings.ai.stages?.[stage]?.starter;
  if (!openersOn && !examplesOn && !startOn) return null;

  const askOpeners = () => {
    if (!openersOn || asked.current) return;
    asked.current = true;
    setBusy((b) => b ?? 'openers');
    askHelp(stage, kind, 1).then((res) => {
      if (!alive.current) return;
      const list = Array.isArray(res.openers) ? res.openers.filter((o) => typeof o === 'string' && o.trim()) : [];
      setOpeners(list.slice(0, 3));
    }).catch((e: unknown) => {
      if (!alive.current) return;
      asked.current = false;
      setOpeners([]);
      setRefusal(sentence(e, 'That did not go through.'));
    }).finally(() => { if (alive.current) setBusy((b) => (b === 'openers' ? null : b)); });
  };

  const showExample = () => {
    if (busy === 'example') return;
    setRefusal(null);
    setBusy('example');
    askHelp(stage, kind, 2).then((res) => {
      if (alive.current) setExample(res.example ?? null);
    }).catch((e: unknown) => {
      if (alive.current) setRefusal(sentence(e, 'That did not go through.'));
    }).finally(() => { if (alive.current) setBusy((b) => (b === 'example' ? null : b)); });
  };

  const giveStart = (close: () => void) => {
    if (busy === 'start') return;
    setRefusal(null); setSaid(null); setIdea('');
    setBusy('start');
    askStart(stage, kind, (delta) => { if (alive.current) setIdea((t) => (t ?? '') + delta); }).then((res) => {
      if (!alive.current) return;
      setIdea(null);
      if (res.message) { setSaid(res.message); return; }
      close();   // the idea is on the page now, in pencil
    }).catch((e: unknown) => {
      if (alive.current) { setIdea(null); setRefusal(sentence(e, 'That did not go through.')); }
    }).finally(() => { if (alive.current) setBusy((b) => (b === 'start' ? null : b)); });
  };

  const nothing = openersOn && !examplesOn && !startOn && openers !== null && openers.length === 0 && !refusal;

  return (
    <Pop
      label="Help with this line" align="end" className="stuck-pop" anchorClass="stuck-anchor"
      onOpen={() => { setOpen(true); askOpeners(); }}
      onClose={() => setOpen(false)}
      trigger={(props) => (
        <button type="button" className="stuck-btn" hidden={!!p.typing && !open} {...props}>Stuck?</button>
      )}
    >
      {(close) => (
        <>
          {openersOn && openers && openers.length ? (
            <div className="stuck-openers">
              {openers.map((o, i) => (
                <button key={i} type="button" className="chip" onClick={() => { p.onOpener?.(o); close(); }}>{o.trim()}</button>
              ))}
            </div>
          ) : openersOn && openers === null ? (
            <p className="stuck-wait quiet" aria-hidden="true">…</p>
          ) : null}

          {examplesOn || startOn ? (
            <div className="stuck-more">
              {examplesOn ? (
                <button type="button" className="btn btn--sm btn--quiet" disabled={busy === 'example'} onClick={showExample}>
                  <Eye size={14} /> Example
                </button>
              ) : null}
              {startOn ? (
                <button type="button" className="btn btn--sm btn--quiet" title={RECORDED} disabled={busy === 'start'} onClick={() => giveStart(close)}>
                  <Pencil size={14} /> Start
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="stuck-said" aria-live="polite">
            {example ? <p className="stuck-example print" title={example.about}>{example.text}</p> : null}
            {idea !== null ? <p className="stuck-idea pencil">{idea || '…'}</p> : said ? <p className="stuck-idea pencil">{said}</p> : null}
            {refusal ? <p className="stuck-refusal" role="alert">{refusal}</p> : null}
            {nothing ? <p className="quiet">Nothing here.</p> : null}
          </div>
        </>
      )}
    </Pop>
  );
}
