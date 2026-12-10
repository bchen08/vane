/**
 * Grove — the read list of an assignment (CLAUDE.md §4.10): which handed-in sheets are read closely, and why.
 * Every sheet whose record has a flag to look at, plus a fixed-seed draw from the rest. The rule itself is
 * the pure `readList` in shared/ledger.ts; this only gathers what it needs from the database.
 */
import { listTreeRows } from './db';
import { loadEvents, loadState } from './events';
import { hasLook, readList } from '../shared/ledger';
import type { Assignment, ReadReason } from '../shared/types';

/** tree id → why it is on the list. A sheet not handed in (or reopened) is never on it. */
export function readListOf(assignment: Assignment): Record<string, ReadReason> {
  const sheets: { id: string; look: boolean }[] = [];
  for (const row of listTreeRows(assignment.id)) {
    if (!row.submittedAt) continue;
    try {
      sheets.push({ id: row.id, look: hasLook(loadState(row.id), loadEvents(row.id), assignment.settings) });
    } catch (err) {
      console.error(`[grove] could not read tree ${row.id} for the read list:`, err);
    }
  }
  return readList(assignment.id, sheets, assignment.settings);
}

/** Why this one sheet is on its assignment's read list; null when it is not (or is not handed in). */
export function readReasonOf(assignment: Assignment, treeId: string, submittedAt: string | null | undefined): ReadReason | null {
  if (!submittedAt) return null;
  return readListOf(assignment)[treeId] ?? null;
}
