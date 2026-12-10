/**
 * Grove — exports as a zip. Every bundle is compiled from ink on the living line only (invariant 3);
 * that guarantee lives in shared/exporters — this route only zips what they return.
 */
import { Router } from 'express';
import { strToU8, zipSync } from 'fflate';
import { assertCanRead, requireUser } from '../auth';
import { getAssignment } from '../db';
import { GroveError, loadEvents, loadState } from '../events';
import { readReasonOf } from '../readlist';
import { exportFiles } from '../../shared/exporters/index';
import type { ExportTarget } from '../../shared/types';

export const exportRouter = Router();

const TARGETS: ExportTarget[] = ['speckit', 'kiro', 'figma', 'markdown', 'record'];

function slugify(s: string): string {
  const slug = s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return slug || 'tree';
}

exportRouter.get('/api/trees/:id/export/:target', requireUser, (req, res) => {
  const id = String(req.params.id);
  const target = String(req.params.target) as ExportTarget;
  if (!TARGETS.includes(target)) throw new GroveError(400, `Grove cannot export "${target}". Try speckit, kiro, figma, markdown or record.`);
  const row = assertCanRead(req, id);

  const state = loadState(id);
  const events = loadEvents(id);
  const assignment = getAssignment(row.assignmentId) ?? undefined;
  // Only the record (which is for people) says whether the sheet is one to read closely; a spec never does.
  const read = target === 'record' && assignment ? readReasonOf(assignment, id, row.submittedAt) : null;
  const files = exportFiles(target, state, events, assignment, { read });

  const entries: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(files)) {
    entries[path.replace(/^\/+/, '')] = strToU8(String(text ?? ''));
  }
  const zip = zipSync(entries, { level: 6 });

  const name = `grove-${slugify(state.title || row.title)}-${target}.zip`;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(Buffer.from(zip));
});
