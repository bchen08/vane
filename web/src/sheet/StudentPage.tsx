import { HELPER } from '../../../shared/names';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { leafOnScreen, useGrove } from '../lib/store';
import { saveDrafts } from '../lib/drafts';
import { Boundary, DeskNote } from '../ui/Boundary';
import { Cross } from '../ui/icons';
import { shortWhen } from '../ui/Tick';
import { TreeRail } from '../tree/TreeRail';
import { Sheet } from './Sheet';
import { Brief, BriefPane, useBrief } from './Brief';
import { StudentBar } from './StudentBar';
import { CheckStrip } from './CheckStrip';
import { PencilBar } from './PencilBar';
import { waysAt } from './alternatives';

function SheetTitle() {
  const title = useGrove((s) => s.state?.title ?? s.meta?.title ?? '');
  const canWrite = useGrove((s) => s.canWrite);
  const act = useGrove((s) => s.act);
  const [draft, setDraft] = useState<string | null>(null);
  if (!canWrite) return <span className="bar-title">{title || 'Untitled sheet'}</span>;
  const commit = () => {
    const next = (draft ?? '').trim();
    setDraft(null);
    if (next && next !== title) void act({ type: 'tree.titled', title: next });
  };
  return (
    <input
      className="bar-title sheet-title" aria-label="Title" placeholder="Title…" spellCheck={false}
      value={draft ?? title} maxLength={200}
      size={Math.max(12, Math.min(46, (draft ?? title).length + 1))}
      onFocus={() => setDraft(title)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === 'Escape') { setDraft(null); window.setTimeout(() => (document.activeElement as HTMLElement | null)?.blur(), 0); }
      }}
    />
  );
}

/** Saved or saving: a dot. Handed in: a tag, with when in its title. */
function SheetStatus(p: { submitted: string | null; canWrite: boolean; saving: boolean }) {
  if (p.submitted) return <span className="tag frame-status" title={shortWhen(p.submitted)}>Handed in</span>;
  if (!p.canWrite) return <span className="tag frame-status">Read-only</span>;
  const said = p.saving ? 'Saving…' : 'Saved';
  return (
    <span className={`save-dot${p.saving ? ' is-saving' : ''}`} title={said} role="status">
      <span className="sr-only">{said}</span>
    </span>
  );
}

/**
 * The student's frame: a bar on top; the stages and the tree in the left rail; the page in the middle, the
 * assignment's brief folded at its top; this page's checks and the agent in the right panel — and above them
 * the brief, when the student has moved it beside the page.
 */
export default function StudentPage() {
  const { treeId } = useParams();
  const loaded = useGrove((s) => !!s.state && s.meta?.id === treeId);
  const submitted = useGrove((s) => s.state?.submitted?.at ?? s.meta?.submittedAt ?? null);
  const canWrite = useGrove((s) => s.canWrite);
  const error = useGrove((s) => s.error);
  const saving = useGrove((s) => s.busy.saving);
  const loadTree = useGrove((s) => s.loadTree);
  const loadMe = useGrove((s) => s.loadMe);
  /** ways fork on the page being shown: it is laid out in columns, and may grow wider */
  const wide = useGrove((s) => {
    const on = leafOnScreen(s);
    return !!(s.state && on && waysAt(s.state, on.leafId, s.stage));
  });
  const brief = useBrief(treeId);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!treeId) return;
    setFailed(null);
    loadTree(treeId).catch((e: unknown) => setFailed(e instanceof Error ? e.message : 'This sheet could not be opened.'));
    if (!useGrove.getState().me) loadMe().catch(() => undefined);
  }, [treeId, loadTree, loadMe]);

  // Leaving the sheet — for the spec, the record, the browser's back — is a turned page too: what is typed on it is
  // saved first. A layout effect, because it is cleaned up while the lines are still there to be asked.
  useLayoutEffect(() => () => saveDrafts(), []);

  if (failed) {
    return (
      <DeskNote>
        <p className="desk-note-line">{failed}</p>
        <p><a className="btn" href="/">Back to the start</a></p>
      </DeskNote>
    );
  }
  if (!loaded) return <DeskNote><p className="desk-note-line">Opening your sheet…</p></DeskNote>;

  return (
    <div className="frame">
      <StudentBar treeId={treeId ?? ''} current="sheet">
        <SheetTitle />
        <SheetStatus submitted={submitted} canWrite={canWrite} saving={saving} />
      </StudentBar>

      <div className={`frame-body${brief.beside ? ' frame-body--brief' : ''}`}>
        <aside className="rail" aria-label="Stages and tree">
          <Boundary quiet what="The tree"><TreeRail /></Boundary>
        </aside>

        <main className="frame-main">
          <article className={`sheet${wide ? ' sheet--ways' : ''}`}>
            {error ? (
              <p className="note note--error sheet-error" role="alert">
                <span>{error}</span>
                <button type="button" className="icon-btn" aria-label="Dismiss" title="Dismiss" onClick={() => useGrove.setState({ error: null })}><Cross size={14} /></button>
              </p>
            ) : null}
            {brief.text && !brief.beside ? <Boundary quiet what="The brief"><Brief brief={brief} /></Boundary> : null}
            <Boundary what="This page"><Sheet /></Boundary>
          </article>
        </main>

        <aside className={`side${brief.beside ? ' side--brief' : ''}`} aria-label={brief.beside ? `The brief, checks and ${HELPER.the}` : `Checks and ${HELPER.the}`}>
          {brief.beside ? <Boundary quiet what="The brief"><BriefPane brief={brief} /></Boundary> : null}
          <Boundary quiet what="The checks"><CheckStrip /></Boundary>
          <Boundary quiet what={HELPER.The}><PencilBar /></Boundary>
        </aside>
      </div>
    </div>
  );
}
