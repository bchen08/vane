/**
 * Project 2 — a fixed brief on a command-line project (CLAUDE.md §4.5 given marks, §4.6 project types).
 * The instructor gives the problem, the people, the direction and two features; they come printed on every
 * sheet of the assignment. Everything else — what the direction costs, when each part is done, the commands,
 * what goes wrong — is the student's.
 */
import type { GivenMark } from '../../shared/types';

export const ROTA_TITLE = 'Project 2 — The lab rota tool (fixed brief)';

export const ROTA_BRIEF =
  'This project comes with a fixed brief. The lab TAs for this course swap shifts in a group chat, the rota never catches up, ' +
  'and every few weeks a lab starts with nobody there to run it. ' +
  'The problem, the people, the direction — a command-line tool the TAs run on the course server — and two things it must do ' +
  'are given: they are printed on your sheet and stay as they are. ' +
  'The rest is yours: what that direction costs, when each part is done, the commands someone types and what comes back, ' +
  'and what the tool does when something goes wrong.';

/** Ids of the given marks. Each becomes the id of a card on every sheet of the assignment. */
export const ROTA = {
  who: 'g-who',
  problem: 'g-problem',
  today: 'g-today',
  approach: 'g-approach',
  swap: 'g-swap',
  cover: 'g-cover',
  rule: 'g-rule',
} as const;

export const ROTA_GIVEN: GivenMark[] = [
  { id: ROTA.who, stage: 1, kind: 'person', text: 'The six lab TAs of CS 147, and Noor, the head TA, who keeps the rota.' },
  {
    id: ROTA.problem, stage: 2, kind: 'problem',
    text: 'When two TAs swap a lab shift the rota does not change, so nobody can be sure who is covering a lab until someone does not turn up.',
  },
  {
    id: ROTA.today, stage: 2, kind: 'today',
    text: 'Swaps are agreed in the TA group chat. Noor copies them into the rota spreadsheet by hand when she sees them, usually a day or two later.',
  },
  {
    id: ROTA.approach, stage: 3, kind: 'approach',
    text: 'A command-line tool the lab TAs run on the course server, where they already log in to mark.',
  },
  { id: ROTA.swap, stage: 4, kind: 'feature', text: 'Swap a shift: one TA hands a lab shift to another, and the rota changes straight away.' },
  { id: ROTA.cover, stage: 4, kind: 'feature', text: 'Show who is covering a lab, so anyone can check before they set off.' },
  { id: ROTA.rule, stage: 6, kind: 'rule', text: 'The rota is one plain-text file in the course repository. The tool keeps nothing anywhere else.' },
];
