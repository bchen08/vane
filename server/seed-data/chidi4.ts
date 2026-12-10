/**
 * CHIDI on Project 4 — Two Sum (LeetCode 1), a coding problem. Handed in; one check missed; one flag to look at.
 *
 * The sheet that shows two versions of one idea compared, under names he typed himself (CLAUDE.md §4.9):
 *   · he worked [3, 3] on paper first, because it is the odd one, and it shapes everything after;
 *   · "Two passes" — fill a map, then look everything up — with the cost he hit on paper: a number finds itself;
 *   · "Another way", named "One pass": look before you store. Its cost is honest: it is harder to believe;
 *   · a third way through the Simplest lens, cut with two words (→ thin-prune, to look at);
 *   · "Two passes" cut with a reason that says exactly what the other way saves;
 *   · steps: one typed, two more and a "done when" said aloud — his own words, counted as his own;
 *   · three cases, each with what it would catch — the last two name the bugs of the ways he dropped;
 *   · a dry-run hand-off with three answers.
 * Nothing is left out on purpose (no "not handling" line), so that check is not met.
 */
import { Script, ago } from './dsl';

export function chidi4(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'chidi4', ago(4, 21, 5));

  // ── Sitting 1 · four days ago, late — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'It wants the indexes, not the numbers.');
  s.title('two sum');
  s.write('observation', 'You cant use the same index twice, but the same number can be in the list twice, like [3, 3].');
  s.write('observation', 'The longest list is 10,000 numbers. That is small enough that even the slow way would probably finish.');

  s.stage(2);
  s.write('today', 'Did [3, 3] with target 6 on paper since it is the weird one. The first 3 needs another 3, and there is one at index 1, so [0, 1]. If all I had written down was “3 is at index 1” I would have lost the first one.');
  s.write('signal', 'All three examples from the brief come out right, including [3, 3].');
  s.write('signal', 'It takes no longer than about a second on 10,000 numbers.');

  // ── Sitting 2 · three days ago — Approaches: two versions of the map idea, and the plain one ──
  s.nextDay(19);
  s.stage(3);
  const aTwo = s.write('approach', 'Two passes: first put every number in a map with its index, then go through the list again and look up what each number needs.');
  s.write('tradeoff', 'It walks the list twice.', { parent: aTwo });
  s.write('tradeoff', 'It has to check that the index it finds is not its own. With [3, 2, 4] and target 6 the 3 looks up 3 and finds itself.', { parent: aTwo });

  const one = s.fork(3, 'One pass', 'Two passes');
  const aOne = s.write('approach', 'Look before you store. At each number, look up what it needs among the numbers already passed, and only then put the number itself in the map.');
  s.write('tradeoff', 'Harder to see that it is right. The partner might not be in the map yet when I look. It still works because whichever of the two comes second finds the first one. I had to do [2, 7, 11, 15] on paper to believe it.', { parent: aOne });

  const simplest = s.fork(3, 'Simplest', 'One pass');
  const aAll = s.write('approach', 'The simplest way that works: two loops, check every pair.');
  s.write('tradeoff', 'About 50 million pairs on the longest list.', { parent: aAll });
  s.prune(simplest, 'obviously worse');
  s.tip(one);
  s.prune(s.branch('Two passes'), 'One pass does the same lookups without the second trip through the list, and a number cant find itself because it is not in the map yet. So the extra check goes away too.');

  // ── Sitting 3 · two days ago — Shape, mostly said aloud; Sketch ──
  s.nextDay(20);
  s.stage(4);
  const fMap = s.write('feature', 'Start with an empty map, number to index.');
  const fLook = s.say('feature', 'Go through the list one number at a time, work out what it needs, thats target minus the number, look that up in the map and if its there return the index from the map and the index Im on');
  s.say('done', 'It returned two different indexes', { parent: fLook });
  const fAdd = s.say('feature', 'If its not there add the number Im on to the map with its index');
  s.write('done', 'The map is there and it is empty.', { parent: fMap });
  s.write('done', 'The number is in the map with its index, and the loop is on the next number.', { parent: fAdd });
  // He never writes a "not handling" line.

  s.stage(5);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [fMap, fLook, fAdd]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'Returning the numbers instead of the indexes.', { parent: c1 });
  const c2 = s.use('nums = [3, 2, 4], target = 6', [fLook]);
  s.write('example', '[1, 2]', { parent: c2 });
  s.write('guard', 'The 3 finding itself. That is the bug the two-pass way had.', { parent: c2 });
  const c3 = s.use('nums = [3, 3], target = 6', [fLook, fAdd]);
  s.write('example', '[0, 1]', { parent: c3 });
  s.write('guard', 'Putting a number in the map before looking. Then the first 3 finds itself and it answers [0, 0].', { parent: c3 });

  // ── Sitting 4 · last night — Hand off, the coding agent's questions, hand in ──
  s.nextDay(21);
  s.stage(6);
  s.write('data', 'The map. Each number points to the index it was at.');
  s.write('rule', 'One time through the list.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Which language should this be written in?');
  const q2 = s.agentAsks('May it change nums in place, or must nums be left as it was?');
  const q3 = s.agentAsks('How fast does it have to be?');
  s.write('answer', 'Python 3, the LeetCode way: class Solution with def twoSum(self, nums, target).', { parent: q1 });
  s.write('answer', 'Leave it as it was. It only ever reads the list.', { parent: q2 });
  s.write('answer', 'One pass through the list, and done in about a second on 10,000 numbers.', { parent: q3 });
  s.wait(2);
  s.submit();
  return s;
}
