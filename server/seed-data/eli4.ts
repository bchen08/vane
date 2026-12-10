/**
 * ELI on Project 4 — Two Sum (LeetCode 1), a coding problem. Handed in; every check passes; no flags.
 *
 * The sheet that shows the simplest way kept on purpose — the checks pay for the reasoning, not for the
 * cleverest answer (CLAUDE.md §1.5, §4.9):
 *   · he counted the pairs before anything else: 49,995,000 at the limit, and made the by-hand case harder
 *     himself until the answer was the last pair tried;
 *   · "Check every pair" first, with both costs;
 *   · "Another way" through the Faster lens, where he was stuck: the page's openers, then a worked example
 *     about a different problem (rungs 1 and 2 — no start). What he wrote is his own, and not the usual one:
 *     sort a copy, then find each number's partner by halving;
 *   · the faster way cut, with a reason that says what would have to be true to keep it;
 *   · the skeptic on the Shape page: one question kept and answered, one rubbed out;
 *   · three steps, five cases — the second is the worst case he built by hand; a dry-run hand-off.
 * The stretch in the brief is not taken, and the sheet says why.
 */
import { Script, ago } from './dsl';

export function eli4(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'eli4', ago(4, 16, 10));

  // ── Sitting 1 · four days ago, afternoon — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'It wants two positions back, counting from 0.');
  s.title('two sum, the plain way');
  s.write('observation', 'There is always exactly one answer. I dont have to deal with no answer or with two.');
  s.write('observation', 'The list is at most 10,000 numbers. That is 10,000 × 9,999 ÷ 2 = 49,995,000 different pairs at the very most.');
  s.write('observation', 'Numbers can be negative, so I cant skip a number just because it is bigger than the target.');

  s.stage(2);
  s.stuck('today');
  s.write('today', 'Did [2, 7, 11, 15] with target 9 by hand, trying pairs in order. 2 and 7 is 9 on the first try, so [0, 1]. Then I made it harder: target 26. 2+7, 2+11, 2+15, 7+11, 7+15, 11+15 = 26. Six tries for four numbers, and the answer was the last pair, [2, 3].');
  s.write('signal', 'The numbers at the two positions add up to the target, and the positions are different.');
  s.write('signal', 'It finishes on a list of 10,000 where the pair is the last two numbers. That is the worst list I can think of for it.');

  // ── Sitting 2 · three days ago — Approaches: his own way, then a faster one he worked out and cut ──
  s.nextDay(15);
  s.stage(3);
  const aPairs = s.write('approach', 'Check every pair. Take each number in turn and add it to each number after it. Stop as soon as a pair adds up to the target.');
  s.write('tradeoff', 'At most 49,995,000 additions, when the pair is the last two numbers of the longest list. Usually it stops well before that.', { parent: aPairs });
  s.write('tradeoff', 'No extra memory at all, just two counters.', { parent: aPairs });

  // "Another way" → Faster. The page's openers, then the worked example; what he writes after is his own.
  const faster = s.fork(3, 'Faster', 'Check every pair');
  s.stuck('approach');
  s.stuck('approach', 2);
  s.wait(6);
  const aHalve = s.write('approach', 'A faster way: sort a copy of the list. Then for each number, work out what it needs and find that in the sorted copy by halving: look at the middle, throw away the half it cant be in, and again.');
  s.write('tradeoff', 'The sorted copy is a second list of 10,000 numbers, and it has to remember where each number came from, because the answer is positions in the list as it was given.', { parent: aHalve });
  s.write('tradeoff', 'Much less work: each search is about 14 looks instead of up to 10,000, so around 140,000 looks plus the sort. But there are more places to slip: the halving, the positions, and finding the very number I am holding.', { parent: aHalve });
  s.wait(8);
  s.tip(s.branch('Check every pair'));
  s.prune(faster, 'It is faster, but the rules stop at 10,000 numbers and every pair gets through that. I can explain every line of every pair, and this one has three places I could get wrong. If the limit were 1,000,000 numbers I would have to keep this one instead.');

  // ── Sitting 3 · two days ago — Shape and Sketch ──
  s.nextDay(16);
  s.stage(4);
  const f1 = s.write('feature', 'Take each position i in turn, from 0 up to the one before last.');
  s.write('done', 'i has been every position except the last one, once each.', { parent: f1 });
  const f2 = s.write('feature', 'For that i, take each position j after it, from i + 1 to the end.');
  s.write('done', 'j is always bigger than i, so a position is never paired with itself and no pair is tried twice.', { parent: f2 });
  const f3 = s.write('feature', 'Add the numbers at i and j. If they make the target, give back [i, j] and stop.');
  s.write('done', 'It stops at the first pair that adds up, and i comes before j.', { parent: f3 });
  s.write('cut', 'Being fast on lists longer than 10,000 numbers. The rules say there are none.');
  const [qNone, qSort] = s.pencils('skeptic', [
    ['question', 'What comes back from “Add the numbers at i and j” if no pair ever makes the target?', { parent: f3 }],
    ['question', 'Would sorting the list first let the loops stop earlier?', { parent: f2 }],
  ]);
  s.ink(qNone);
  s.write('answer', 'Nothing sensible can. The rules say there is always exactly one pair, so the loops always stop early. If they ever ran out I would want an error, not a made-up answer.', { parent: qNone });
  s.erase(qSort);

  s.stage(5);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [f1, f2, f3]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'Counting positions from 1 and answering [1, 2].', { parent: c1 });
  const c2 = s.use('nums = [2, 7, 11, 15], target = 26', [f1, f2]);
  s.write('example', '[2, 3]', { parent: c2 });
  s.write('guard', 'Stopping the loops one short. The answer is the very last pair, so if j never reaches the end it is missed.', { parent: c2 });
  const c3 = s.use('nums = [3, 2, 4], target = 6', [f2]);
  s.write('example', '[1, 2]', { parent: c3 });
  s.write('guard', 'Letting j start at i instead of i + 1. Then the 3 gets added to itself and [0, 0] comes back.', { parent: c3 });
  const c4 = s.use('nums = [3, 3], target = 6', [f3]);
  s.write('example', '[0, 1]', { parent: c4 });
  s.write('guard', 'Treating two equal numbers as if they were the same position.', { parent: c4 });
  const c5 = s.use('nums = [-5, 20, 8, -3], target = -8', [f3]);
  s.write('example', '[0, 3]', { parent: c5 });
  s.write('guard', 'Skipping numbers that are bigger than the target. Both numbers in the answer are bigger than −8.', { parent: c5 });

  // ── Sitting 4 · yesterday — Hand off, the coding agent's questions, hand in ──
  s.nextDay(17);
  s.stage(6);
  s.write('data', 'Nothing but the two counters i and j. It keeps no list and no map.');
  s.write('rule', 'The list is only read, never changed.');
  s.write('rule', 'At most 49,995,000 additions, on the longest list the rules allow.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Which language should this be written in?');
  const q2 = s.agentAsks('Which error should it raise if both loops finish without a pair?', f3);
  s.wait(3);
  s.write('answer', 'Python 3. One function, def twoSum(nums, target), that returns a list with the two positions.', { parent: q1 });
  s.write('answer', 'ValueError, with the message "no pair adds up to target".', { parent: q2 });
  s.wait(2);
  s.submit();
  return s;
}
