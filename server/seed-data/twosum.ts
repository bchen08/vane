/**
 * Project 4 — Two Sum, LeetCode problem 1, as a coding problem (CLAUDE.md §4.6, project type `problem`).
 * The instructor gives the problem, who needs the answer, the function's name and the limits; they come
 * printed on every sheet of the assignment. The limits are LeetCode's own (2 to 10,000 numbers, either
 * order back), so they differ from Project 3's — and at 10,000 numbers "every pair" is 49,995,000 additions,
 * slow but not impossible, which makes the choice between ways a real one.
 * The statement is told in Grove's own words; only the facts (the examples, the limits) are LeetCode's.
 *
 * The sheets seeded on it (ana4, ben4, chidi4, dara4, eli4) are there to show how ideas are grown on the
 * page: ways side by side through the lenses, a cut reversed with a reason, a starting idea taken and
 * compared, the simplest way kept on purpose, a sheet stopped mid-way with three ways still standing.
 * One student — Farah — has no sheet, so whoever is shown the demo can do the assignment themselves.
 */
import type { GivenMark } from '../../shared/types';

export const TWOSUM_TITLE = 'Project 4 — Two Sum (LeetCode 1)';

export const TWOSUM_BRIEF =
  'This project is LeetCode problem 1, Two Sum: the first problem most people meet there, and a favourite opening question in coding interviews.\n\n' +
  'You are given a list of whole numbers, nums, and a whole number, target. Exactly two of the numbers, at two different positions, add up to target. ' +
  'Return those two positions, counting from 0, in either order.\n\n' +
  'Three examples. nums = [2, 7, 11, 15] with target = 9 gives [0, 1], because 2 + 7 = 9. ' +
  'nums = [3, 2, 4] with target = 6 gives [1, 2] — not [0, 0], because a position cannot be used twice. ' +
  'nums = [3, 3] with target = 6 gives [0, 1].\n\n' +
  'The limits. nums holds 2 to 10,000 numbers. Each number, and the target, is between −1,000,000,000 and 1,000,000,000. ' +
  'The numbers are in no particular order, a value can appear more than once, and there is always exactly one right answer.\n\n' +
  'The stretch: find a way that does less work than adding up every pair.\n\n' +
  'You do not write the code on this sheet. A coding agent writes twoSum from what you hand off, so work it out until it could do that without asking you anything: ' +
  'what you notice, a small case worked by hand, the ways you could go at it and what each costs, the steps of the way you keep, and the cases you would try it on.\n\n' +
  'Grow more than one way before you choose. On the Approaches page, “Another way” puts a second way beside your first; when you drop one, say why. ' +
  'The ways you dropped and your reasons are part of what is assessed. ' +
  'The problem, who needs the answer, the function’s name and the limits are given: they are printed on your sheet and stay as they are.';

/** Ids of the given marks. Each becomes the id of a card on every sheet of the assignment. */
export const TWOSUM = {
  caller: 'g-caller', problem: 'g-problem', name: 'g-name', one: 'g-one-answer', order: 'g-order', limits: 'g-limits',
} as const;

export const TWOSUM_GIVEN: GivenMark[] = [
  { id: TWOSUM.caller, stage: 1, kind: 'person', text: 'Whoever calls twoSum with a list of numbers and a target, and needs two positions back.' },
  { id: TWOSUM.problem, stage: 2, kind: 'problem', text: 'Given a list of whole numbers, nums, and a whole number, target, return the positions of the two numbers that add up to target.' },
  { id: TWOSUM.name, stage: 6, kind: 'rule', text: 'The function is called twoSum. It takes nums and target, in that order, and returns the two positions.' },
  { id: TWOSUM.one, stage: 6, kind: 'rule', text: 'Exactly one pair of positions is a right answer, and a position is never used twice.' },
  { id: TWOSUM.order, stage: 6, kind: 'rule', text: 'Positions count from 0. The two may come back in either order.' },
  { id: TWOSUM.limits, stage: 6, kind: 'rule', text: 'nums holds 2 to 10,000 numbers. Each number, and the target, is between −1,000,000,000 and 1,000,000,000. The numbers are in no particular order, and a value can appear more than once.' },
];
