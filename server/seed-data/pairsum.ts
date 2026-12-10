/**
 * Project 3 — a coding problem (CLAUDE.md §4.6, project type `problem`): two numbers that make a target.
 * The instructor gives the problem, who needs the answer and the limits; they come printed on every sheet
 * of the assignment. Everything else — what the student notices, a small case worked by hand, two ways to
 * solve it and what each costs, the steps of the one chosen, the cases to try it on — is the student's.
 * Nothing on the sheet is code: it is worked out until a coding agent could write the function unasked.
 */
import type { GivenMark } from '../../shared/types';

export const PAIR_TITLE = 'Project 3 — Two numbers that make a target (a coding problem)';

export const PAIR_BRIEF =
  'This project is one coding problem, the kind you meet in an algorithms course or a coding interview.\n\n' +
  'You are given a list of whole numbers, nums, and a whole number, target. Exactly two of the numbers, at two different positions, add up to target. ' +
  'Return those two positions, counting from 0, smaller position first.\n\n' +
  'For example, nums = [2, 7, 11, 15] and target = 9 gives [0, 1], because 2 + 7 = 9. ' +
  'And nums = [3, 2, 4] with target = 6 gives [1, 2] — not [0, 0], because a position cannot be used twice.\n\n' +
  'The list holds 2 to 100,000 numbers, each between −1,000,000,000 and 1,000,000,000, in no particular order, and a value can appear more than once.\n\n' +
  'You do not write the code on this sheet. You work out how to solve it — what you notice, two ways to go at it and what each costs, the steps of the way you choose, ' +
  'and the cases you would try it on — until a coding agent could write the function without asking you anything. ' +
  'The problem, who needs the answer and the limits are given: they are printed on your sheet and stay as they are.';

/** Ids of the given marks. Each becomes the id of a card on every sheet of the assignment. */
export const PAIR = { caller: 'g-caller', problem: 'g-problem', one: 'g-one-answer', order: 'g-order', limits: 'g-limits' } as const;

export const PAIR_GIVEN: GivenMark[] = [
  { id: PAIR.caller, stage: 1, kind: 'person', text: 'Whoever calls the function with a list of numbers and a target, and needs two positions back.' },
  { id: PAIR.problem, stage: 2, kind: 'problem', text: 'Given a list of whole numbers and a target, return the positions of the two numbers that add up to the target.' },
  { id: PAIR.one, stage: 6, kind: 'rule', text: 'Exactly one pair of positions is a right answer, and a position is never used twice.' },
  { id: PAIR.order, stage: 6, kind: 'rule', text: 'Positions count from 0 and come back smaller first.' },
  { id: PAIR.limits, stage: 6, kind: 'rule', text: 'The list holds 2 to 100,000 numbers, each between −1,000,000,000 and 1,000,000,000, in no particular order. A value can appear more than once.' },
];
