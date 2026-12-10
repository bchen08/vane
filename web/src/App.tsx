import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { useGrove } from './lib/store';
import { ApiError } from './lib/api';
import { Boundary, DeskNote } from './ui/Boundary';
import StudentPage from './sheet/StudentPage';

// Lazy, so one broken page can never take the sheet down with it.
const SpecPage = lazy(() => import('./handoff/SpecPage').then((m) => ({ default: m.SpecPage })));
const RecordPage = lazy(() => import('./instructor/RecordPage'));
const OrchardPage = lazy(() => import('./instructor/OrchardPage'));
const ProcessPage = lazy(() => import('./instructor/ProcessPage'));
const SettingsPage = lazy(() => import('./instructor/SettingsPage'));

function Home() {
  const navigate = useNavigate();
  const loadMe = useGrove((s) => s.loadMe);
  const [note, setNote] = useState<'waiting' | 'signed-out' | 'no-tree' | string>('waiting');

  useEffect(() => {
    let alive = true;
    loadMe().then((me) => {
      if (!alive) return;
      if (me.user.role === 'instructor' && me.assignment) navigate(`/orchard/${me.assignment.id}`, { replace: true });
      else if (me.user.role === 'student' && me.treeId) navigate(`/sheet/${me.treeId}`, { replace: true });
      else setNote('no-tree');
    }).catch((e: unknown) => {
      if (!alive) return;
      setNote(e instanceof ApiError && e.status === 401 ? 'signed-out' : e instanceof Error ? e.message : 'signed-out');
    });
    return () => { alive = false; };
  }, [loadMe, navigate]);

  if (note === 'waiting') return <DeskNote><p className="desk-note-line">Opening Grove…</p></DeskNote>;
  return (
    <DeskNote>
      <p className="wordmark">Grove</p>
      <p className="desk-note-line">
        {note === 'signed-out' ? 'Grove opens from your course.'
          : note === 'no-tree' ? 'Grove opens from an assignment in your course.'
          : note}
      </p>
      <p><a className="btn btn--primary" href="/lms">Go to Schoolhouse (local LMS)</a></p>
    </DeskNote>
  );
}

function NotFound() {
  return (
    <DeskNote>
      <p className="desk-note-line">There is no page here.</p>
      <p><a className="btn" href="/">Back to the start</a></p>
    </DeskNote>
  );
}

export default function App() {
  return (
    <Boundary what="Grove">
      <Suspense fallback={<DeskNote><p className="desk-note-line">Opening…</p></DeskNote>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/sheet/:treeId" element={<StudentPage />} />
          <Route path="/sheet/:treeId/spec" element={<Boundary what="The spec"><SpecPage /></Boundary>} />
          <Route path="/sheet/:treeId/record" element={<Boundary what="Your record"><RecordPage /></Boundary>} />
          <Route path="/orchard/:assignmentId" element={<Boundary what="The roster"><OrchardPage /></Boundary>} />
          <Route path="/process/:treeId" element={<Boundary what="The process view"><ProcessPage /></Boundary>} />
          <Route path="/settings/:assignmentId" element={<Boundary what="The settings page"><SettingsPage /></Boundary>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Boundary>
  );
}
