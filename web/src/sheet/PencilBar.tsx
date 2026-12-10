import { HELPER } from '../../../shared/names';
import { useEffect, useState, type ReactNode } from 'react';
import type { AiStagePolicy, ProjectType } from '../../../shared/types';
import { projectDef } from '../../../shared/stages';
import { useGrove } from '../lib/store';
import { Help, Lock, Pencil } from '../ui/icons';

type Role = 'skeptic' | 'sketcher';
/** An icon and a word each. What the word stands for is the button's `title`; the second is only on the Sketch page. */
function movesFor(project: ProjectType): { role: Role; word: string; title: string; icon: ReactNode; only?: number }[] {
  return [
    { role: 'skeptic', word: 'Poke holes', title: 'Ask hard questions about this page, in pencil', icon: <Help size={14} /> },
    { role: 'sketcher', word: 'Sketch', title: projectDef(project).sketch.pencil, icon: <Pencil size={14} />, only: 5 },
  ];
}

/**
 * The agent (§8): a panel with up to two moves — only when asked, and whatever it writes arrives in pencil,
 * on the page. Afterwards nothing is said unless nothing came, or it was refused. Turned off for the stage:
 * the title with a lock, and no buttons. (Its third move, a starting idea, is "Start" under "Stuck?" on a line.)
 *
 * Speaking is not here. What a student says is their own writing — the mic is on every line (WriteLine), beside
 * the keyboard, and works whether or not the agent is turned on.
 */
export function PencilBar() {
  const assignment = useGrove((s) => s.assignment);
  const me = useGrove((s) => s.me);
  const project = useGrove((s) => s.state?.project ?? 'app');
  const stage = useGrove((s) => s.stage);
  const canWrite = useGrove((s) => s.canWrite);
  const reading = useGrove((s) => s.viewBranchId);
  const busy = useGrove((s) => s.busy.ai);
  const askAi = useGrove((s) => s.askAi);

  const [note, setNote] = useState<{ text: string; refusal: boolean } | null>(null);
  /** which of this panel's moves is running — the agent may also be busy with a start asked for on the page */
  const [asking, setAsking] = useState<Role | null>(null);

  useEffect(() => { setNote(null); }, [stage]);

  if (!canWrite || reading) return null;

  const ai = assignment?.settings.ai;
  const policy: Pick<AiStagePolicy, Role> = ai?.stages?.[stage] ?? { skeptic: true, sketcher: true };
  const off = ai ? !ai.enabled : false;
  const allowed = off ? [] : movesFor(project).filter((m) => (!m.only || m.only === stage) && policy[m.role]);
  const offline = me?.ai.engine === 'offline';
  /** Said only in the title's tooltip: which agent answers, and why it is the built-in one. */
  const offlineWhy = me?.ai.why === 'refused' ? 'the AI key was refused' : me?.ai.why === 'off' ? 'AI is set to offline' : 'no AI key is set';

  const ask = async (role: Role) => {
    setNote(null);
    setAsking(role);
    try {
      const res = await askAi({ role, stage });
      const n = (res.events ?? []).filter((e) => e.body.type === 'card.pencilled').length;
      // the pencilled marks are on the page: nothing more to say, unless nothing came
      if (n === 0) setNote({ text: 'Nothing to add.', refusal: false });
    } catch (e) {
      setNote({ text: e instanceof Error && e.message ? e.message : 'That did not go through.', refusal: true });
    } finally {
      setAsking(null);
    }
  };

  if (allowed.length === 0) {
    return (
      <section className="panel pencilbar pencilbar--off" aria-label={`${HELPER.The}: turned off for this stage`}>
        <header className="panel-head" title="Turned off for this stage">
          <h2 className="panel-title">{HELPER.name}</h2>
          <span className="pencil-lock"><Lock size={14} /></span>
        </header>
      </section>
    );
  }

  return (
    <section className="panel pencilbar" aria-label={HELPER.The}>
      <header className="panel-head">
        <h2 className="panel-title" title={offline ? `The built-in ${HELPER.offline} answers: ${offlineWhy}.` : undefined}>{HELPER.name}</h2>
      </header>
      <div className="panel-body">
        <div className="pencil-moves">
          {allowed.map((m) => (
            <button
              key={m.role} type="button" className="btn btn--sm" title={m.title} disabled={busy}
              aria-busy={asking === m.role || undefined}
              onClick={() => void ask(m.role)}
            >
              {m.icon} {m.word}
            </button>
          ))}
        </div>
        <div className="pencil-status" role="status">
          {!asking && note ? <p className={`pencil-note${note.refusal ? ' pencil-note--refusal' : ''}`}>{note.text}</p> : null}
        </div>
      </div>
    </section>
  );
}
