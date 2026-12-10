/**
 * ELI on Project 3 — two numbers that make a target, a coding problem. Mid-way, not handed in.
 *
 * A sheet in progress, all of it in his own hand: what he noticed, a small case worked on paper, how he would
 * know an answer was right, and one way to solve it — every pair — with what it costs. He can see it is too
 * slow and cannot see a second way yet: he opened the page's openers and then the worked example on the
 * approaches line (rungs 1 and 2, both asked after his own approach was on the page) and took no start.
 * He has not branched. Nothing is on Shape, Sketch or Hand off.
 */
import { Script, ago } from './dsl';

export function eli3(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'eli3', ago(2, 15, 40));

  // ── Sitting 1 · two days ago, afternoon — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'The answer is two positions, not two numbers. And they count from 0, so the first number is at position 0.');
  s.write('observation', 'You cant use the same position twice. [3, 2, 4] with target 6 is not [0, 0] even though 3 + 3 is 6.');
  s.title('find the two that add up');
  s.write('observation', 'There is always exactly one answer, so I never have to choose between two pairs or say there isnt one.');
  s.write('observation', 'Numbers can be negative. So a number bigger than the target can still be part of the answer.');

  s.stage(2);
  s.write('today', 'Did [3, 2, 4] with target 6 by hand. 3 and 2 is 5, no. 3 and 4 is 7, no. 2 and 4 is 6, yes, so positions 1 and 2. Three tries for three numbers.');
  s.write('signal', 'I can add the two numbers at the positions it gives back and get the target, and the two positions are different.');

  // ── Sitting 2 · yesterday — Approaches: one way and what it costs, then stuck for a second ──
  s.nextDay(17);
  s.stage(3);
  const pairs = s.write('approach', 'Check every pair. Take the first number and try it with each one after it, then the second number with each one after it, and so on until a pair adds up to the target.');
  s.write('tradeoff', 'It gets slow fast. 4 numbers is 6 pairs, 100 numbers is 4,950 pairs, and 100,000 numbers is about 5 billion. It needs no extra memory though.', { parent: pairs });
  // Rungs 1 and 2, after his own: the page's openers, then a worked example about a different problem.
  s.stuck('approach');
  s.stuck('approach', 2);
  // He stopped here: one approach, no second way yet, no branch. He did not ask for a start.
  return s;
}
