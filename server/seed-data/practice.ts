/**
 * The practice sheet — a small project to try Grove on (assignment a5).
 *
 * The problem is chosen already — four flatmates, eleven houseplants, nobody knows whose turn it is — so the
 * sheet can be walked in a quarter of an hour by someone who has never seen Grove, and nothing about it needs
 * inventing. Who it happens to and what is wrong are given (CLAUDE.md §4.5); everything else is the student's.
 *
 * It is an app, so the Sketch page holds screens and the sketcher draws wireframes, and every move of the
 * agent is left on wherever it can be made — a start can be asked for from page two, where the other
 * assignments wait until page three. The brief is the walk: one thing to try on each page, written as a
 * numbered list so it can be kept open beside the page (`briefShape` → long).
 *
 * One finished sheet is seeded on it (ana5) — a record with marks said aloud and with each of the agent's
 * three moves on it. Everyone else starts blank.
 */
import { HELPER } from '../../shared/names';
import type { GivenMark } from '../../shared/types';

export const PRACTICE_TITLE = 'Practice sheet — Whose turn is it to water the plants?';

export const PRACTICE_BRIEF =
  'A practice sheet: a small project with the problem already chosen, so you can try everything in Grove once before it matters. It takes about fifteen minutes.\n\n' +
  'Four people share a flat and its eleven houseplants, and nobody knows whose turn it is to water them. ' +
  'Who it happens to and what is wrong are printed on your sheet. The rest is yours: take it through all six pages, to a spec a coding agent could build from.\n\n' +
  'On the way, try each of these once:\n' +
  '1. Say a line instead of typing it. Press the mic at the end of a line, speak, and press Enter when the words are right. Spoken or typed, the mark is yours.\n' +
  `2. Ask ${HELPER.the} to poke holes in a page you have written on. Its questions arrive in pencil: hold one to ink it and answer it, and rub another out.\n` +
  '3. On an empty line, open “Stuck?”. Take an opener, look at the example, or ask for a start — and ink a start only if you can say why.\n' +
  '4. On the Approaches page, grow another way beside your first, say what each costs, and cut one with your reason.\n' +
  `5. On the Sketch page, name one screen yourself, then ask ${HELPER.the} to sketch the rest.\n` +
  `6. On the last page, run the dry run and answer what the coding agent asks. Those answers are yours alone: ${HELPER.the} does not help with them.\n\n` +
  'Then open Record to see what your instructor will see, and hand in.';

/** Ids of the given marks. Each becomes the id of a card on every sheet of the assignment. */
export const PRACTICE = { who: 'g-who', problem: 'g-problem' } as const;

export const PRACTICE_GIVEN: GivenMark[] = [
  { id: PRACTICE.who, stage: 1, kind: 'person', text: 'Four flatmates who share one flat and the eleven houseplants in it.' },
  {
    id: PRACTICE.problem, stage: 2, kind: 'problem',
    text: 'Nobody in the flat knows whose turn it is to water the plants, so some weeks they are watered twice and some weeks not at all.',
  },
];
