/**
 * Ways — alternatives on the page (CLAUDE.md §4.9). Growing another way and cutting one with a reason is what
 * Grove does that a question-and-answer spec tool does not, so it lives where the student is looking:
 *   · "Another way" beside the page's heading — one click on a lens, or a typed name, forks at this stage;
 *   · where ways fork, the page lays them side by side: the one you are on is written in as usual, the others
 *     are read, with "Work here", the shears ("Why?") or — when cut — the reason and "Regraft" ("What changed?").
 * No new events: this is `branch.forked`, `tip.moved`, `branch.pruned`, `branch.regrafted`, `branch.renamed`.
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Branch, StageId, TreeState } from '../../../shared/types';
import { lensesFor } from '../../../shared/stages';
import { isCut, pathTo } from '../../../shared/view';
import { useGrove } from '../lib/store';
import { saveDrafts } from '../lib/drafts';
import { OneLine, Pop } from '../ui/Pop';
import { Fork, Graft, Shears } from '../ui/icons';
import { StageBody } from './StageBody';
import { givenOnce, isGiven, layoutStage, pickMarks, withoutAgentQuestions, type StageLayout } from './layout';
import { canCut, cutOf, leafOf, lensOpener, splitNameFor, type WaysHere } from './alternatives';

const NAME_MAX = 80;

/** A lens, or a name, and the page forks here. The student lands on the new, empty way. */
function WayPicker(p: { stage: StageId; taken?: string[]; focus?: boolean; done?: () => void }) {
  const project = useGrove((s) => s.state?.project ?? 'app');
  const fork = useGrove((s) => s.fork);
  const [name, setName] = useState('');
  const taken = new Set((p.taken ?? []).map((n) => n.trim().toLowerCase()));
  const lenses = lensesFor(project).filter((l) => !taken.has(l.name.toLowerCase()));

  const grow = (called: string) => {
    const n = called.trim().slice(0, NAME_MAX);
    if (!n || !useGrove.getState().state) return;
    // what is typed on the way so far is saved to it first: the way is named from its first mark
    saveDrafts();
    const s = useGrove.getState().state;
    if (!s) return;
    p.done?.();
    setName('');
    void fork(p.stage, n, splitNameFor(s, p.stage));
  };

  return (
    <>
      {lenses.length ? (
        <div className="way-lenses">
          {lenses.map((l) => (
            <button key={l.id} type="button" className="chip" onClick={() => grow(l.name)}>{l.name}</button>
          ))}
        </div>
      ) : null}
      <form onSubmit={(e) => { e.preventDefault(); grow(name); }}>
        <input
          className="field field--sm" autoFocus={p.focus || undefined} autoComplete="off" maxLength={NAME_MAX} placeholder="Name it…" aria-label="Name it"
          value={name} onChange={(e) => setName(e.target.value)}
        />
      </form>
    </>
  );
}

/** "Another way", beside the page's heading: the lenses and a name, in a popover. */
export function AnotherWay(p: { stage: StageId; taken?: string[] }) {
  return (
    <Pop
      label="Another way" align="end" className="way-pop"
      trigger={(props) => (
        <button type="button" className="btn btn--sm btn--quiet another-way" {...props}><Fork size={14} /> Another way</button>
      )}
    >
      {(close) => <WayPicker stage={p.stage} taken={p.taken} focus done={close} />}
    </Pop>
  );
}

/**
 * The Approaches page with one way on it: the way so far as the first column, and beside it the empty place
 * for the next — the lenses and a name, on the page itself. The page asks for two ways; this is where the
 * second one goes. One click and both are real columns.
 */
export function FirstWays(p: { state: TreeState; stage: StageId; children: ReactNode }) {
  const name = splitNameFor(p.state, p.stage);
  return (
    <div className="ways ways--first" style={{ '--way-cols': 'minmax(220px, 1.5fr) minmax(168px, 1fr)' } as CSSProperties}>
      <section className="way is-on" aria-label={name ?? 'This way'} aria-current="true">
        <header className="way-head"><span className="way-name">{name ?? 'First way'}</span></header>
        <div className="way-body">{p.children}</div>
      </section>
      <section className="way way--next" aria-label="Another way">
        <header className="way-head"><span className="way-name"><Fork size={14} /> Another way</span></header>
        <div className="way-body"><WayPicker stage={p.stage} /></div>
      </section>
    </div>
  );
}

/** The shears: one field — "Why?" — and the cut. An empty reason is not sent (the server refuses it too). */
export function CutWay(p: { branch: Branch }) {
  const prune = useGrove((s) => s.prune);
  return (
    <Pop
      label={`Cut ${p.branch.name}`} align="end" className="reason-pop"
      trigger={(props) => (
        <button type="button" className="icon-btn way-cut" aria-label={`Cut ${p.branch.name}`} title="Cut" {...props}><Shears size={16} /></button>
      )}
    >
      {(close) => (
        <OneLine placeholder="Why?" go="Cut" danger onSend={(reason) => { close(); void prune(p.branch.id, reason); }} />
      )}
    </Pop>
  );
}

/** Bring a cut way back: one field — "What changed?". The cut and the regraft both stay on the record. */
export function RegraftWay(p: { branch: Branch }) {
  const regraft = useGrove((s) => s.regraft);
  const viewBranch = useGrove((s) => s.viewBranch);
  return (
    <Pop
      label={`Regraft ${p.branch.name}`} align="end" className="reason-pop"
      trigger={(props) => (
        <button type="button" className="btn btn--sm" {...props}><Graft size={14} /> Regraft</button>
      )}
    >
      {(close) => (
        <OneLine
          placeholder="What changed?" go="Regraft"
          onSend={(reason) => { close(); void regraft(p.branch.id, reason).then(() => viewBranch(null)); }}
        />
      )}
    </Pop>
  );
}

/** A way's name. On a living way that can be written it is a button: click, type, Enter — `branch.renamed`. */
function WayName(p: { branch: Branch; editable: boolean }) {
  const act = useGrove((s) => s.act);
  const [draft, setDraft] = useState<string | null>(null);
  const name = p.branch.name || 'Unnamed';
  if (draft !== null) {
    const commit = () => {
      const next = draft.trim();
      setDraft(null);
      if (next && next !== p.branch.name) void act({ type: 'branch.renamed', branchId: p.branch.id, name: next });
    };
    return (
      <input
        className="field field--sm way-name-input" autoFocus aria-label="Name" maxLength={NAME_MAX} value={draft}
        onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.currentTarget.select()} onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDraft(null); }
        }}
      />
    );
  }
  return p.editable ? (
    <button type="button" className="way-name" title="Rename" aria-label={`${name}. Rename.`} onClick={() => setDraft(p.branch.name)}>{name}</button>
  ) : (
    <span className="way-name">{name}</span>
  );
}

/**
 * The page of a stage where ways fork: one column per way, in fork order.
 * Given marks are on every branch, so they are shown once, above the columns — except one the student writes
 * under (a given approach's cost, a given feature's "done when"): what is written under it belongs to a way,
 * so it stays in each column with that way's lines.
 */
export function Ways(p: {
  state: TreeState; ways: WaysHere; leafId: string; stage: StageId; canWrite: boolean; reading: string | null;
  more: 'question' | 'note' | null;
}) {
  const { state, ways, stage, canWrite, reading } = p;
  const moveTip = useGrove((s) => s.moveTip);
  const viewBranch = useGrove((s) => s.viewBranch);

  const readLine = new Set(pathTo(state, p.leafId).map((b) => b.id));
  const cols = ways.alternatives.map((alt) => {
    const on = alt.id === ways.onId;
    const leaf = on ? state.tip : readLine.has(alt.id) ? p.leafId : leafOf(state, alt.id);
    return { alt, on, leaf, cut: isCut(state, alt.id), layout: layoutStage(state, leaf, stage) };
  });

  const once = givenOnce(cols.map((c) => c.layout));
  const shared = pickMarks(cols[0].layout, (n) => once.has(n.card.id), false);

  /** A column's own marks: what is shown once above is left out, and — on page six, on the way being worked on —
   *  the coding agent's questions, which the hand-off block lists with their answer lines. */
  const column = (l: StageLayout, on: boolean): StageLayout => {
    const out = pickMarks(l, (n) => !once.has(n.card.id));
    return stage === 6 && on && !reading ? withoutAgentQuestions(out) : out;
  };

  // a living way gets more room than a cut one
  const template = cols.map((c) => (c.cut ? 'minmax(168px, 1fr)' : 'minmax(220px, 1.5fr)')).join(' ');

  return (
    <>
      {once.size ? (
        <div className="ways-shared">
          <StageBody state={state} leafId={p.leafId} stage={stage} readOnly layout={shared} />
        </div>
      ) : null}
      <div className="ways" style={{ '--way-cols': template } as CSSProperties}>
        {cols.map(({ alt, on, leaf, cut, layout }) => {
          const writable = on && canWrite && !reading;
          const pruned = alt.status === 'pruned';
          const cutAt = cut ? cutOf(state, alt.id) : undefined;
          const lens = writable && !layout.groups.some((g) => g.kind === 'approach' && g.nodes.some((n) => n.card.state === 'ink' && !isGiven(n.card)))
            ? lensOpener(state, leaf, stage) : undefined;
          return (
            <section
              key={alt.id} className={`way${on ? ' is-on' : ''}${cut ? ' is-cut' : ''}${reading && readLine.has(alt.id) ? ' is-read' : ''}`}
              aria-label={`${alt.name}${cut ? ' (cut)' : ''}`} aria-current={on && !reading ? 'true' : undefined}
            >
              <header className="way-head">
                <WayName branch={alt} editable={canWrite && !cut} />
                <span className="way-actions">
                  {canWrite && !cut && (!on || reading) ? (
                    <button
                      type="button" className="btn btn--sm btn--quiet"
                      onClick={() => { viewBranch(null); if (!on) void moveTip(leafOf(state, alt.id)); }}
                    >
                      Work here
                    </button>
                  ) : null}
                  {canWrite && !cut && canCut(state, alt.id) ? <CutWay branch={alt} /> : null}
                  {canWrite && pruned ? <RegraftWay branch={alt} /> : null}
                </span>
              </header>
              {cutAt?.pruneReason ? <p className="way-reason">“{cutAt.pruneReason.trim()}”</p> : null}
              <div className="way-body">
                <StageBody
                  state={state} leafId={leaf} stage={stage} readOnly={!writable} more={writable ? p.more : null}
                  layout={column(layout, on)}
                  openers={lens ? { approach: lens } : undefined}
                />
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
