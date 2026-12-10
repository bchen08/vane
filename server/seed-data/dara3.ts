/**
 * DARA on Project 3 — two numbers that make a target, a coding problem (CLAUDE.md §4.6). Handed in; every check passes.
 *
 * The sheet that shows a coding problem worked properly, almost all of it in her own hand:
 *   · what she noticed about the problem before any solution — the list is unsorted, a value can repeat but a
 *     position cannot, the answer is positions, and 100,000 numbers is about five billion pairs;
 *   · two small cases worked on paper, and how she would know an answer was right and fast enough;
 *   · three ways on three branches — every pair, sort and walk inwards, remember what has been seen — each with
 *     what it costs in time and memory; two cut, each with a reason that says what the other way gives up;
 *   · four steps with a "done when" each, and something she is not handling;
 *   · five cases written as the literal input, each with exactly what should come back and the mistake it
 *     would catch; every step is tried by at least one of them;
 *   · one "not handling" line said aloud instead of typed — hers like the rest; the agent once: one
 *     question from the skeptic kept and answered (the other rubbed out);
 *   · a dry-run hand-off: four questions from the coding agent, each answered in full sentences.
 * No flags, and nothing asked of the ladder of help.
 */
import { Script, ago } from './dsl';

export function dara3(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'dara3', ago(6, 19, 20));

  // ── Sitting 1 · six days ago, evening — Notice and Frame: the problem read twice, two cases on paper ──
  s.stage(1);
  s.write('observation', 'The list is in no particular order. Where a number sits tells me nothing about how big it is.');
  s.title('Two numbers, one target');
  s.write('observation', 'The same value can sit at two positions. With target 6, [3, 3] has a real answer: positions 0 and 1.');
  s.write('observation', 'But one position cannot be used twice. In [3, 2, 4] with target 6 the 3 is half the target, and it must not be paired with itself.');
  s.write('observation', 'It asks for positions, not the numbers. Anything that moves the numbers around has to remember where they started.');
  s.write('observation', 'With 100,000 numbers there are about five billion different pairs (100,000 × 99,999 ÷ 2). Checking every one is a lot of additions.');

  s.stage(2);
  s.write('today', 'nums = [2, 7, 11, 15], target = 9, on paper. I took the 2 and asked what it needs: 7. I looked along the rest for a 7 and found it at position 1, so [0, 1]. I never added two numbers together. I subtracted once and went looking.');
  s.write('today', 'nums = [3, 2, 4], target = 6. The 3 needs a 3, and the only 3 is the one I am holding, so no. The 2 needs a 4, and there is one at position 2, so [1, 2].');
  s.write('signal', 'Right when the two positions are different, the numbers at them add up to the target, and the smaller position comes first. Any answer can be checked with one addition.');
  s.write('signal', 'Fast enough when doubling the list about doubles the work. If doubling it makes it take four times as long, that way will not get through 100,000 numbers.');

  // ── Sitting 2 · five days ago — Approaches: three ways, what each costs, two of them cut ──
  s.nextDay(17);
  s.stage(3);
  const aPairs = s.write('approach', 'Try every pair: for each position, add its number to every number after it, and stop at the first pair that makes the target.');
  s.write('tradeoff', 'Time grows with the square of the list. When the pair is near the end of 100,000 numbers that is close to five billion additions.', { parent: aPairs });
  s.write('tradeoff', 'Memory: nothing extra, and it is almost impossible to get wrong. That is its one real advantage.', { parent: aPairs });
  const sorted = s.fork(3, 'Sort and walk inwards', 'Try every pair');
  const aSort = s.write('approach', 'Sort the numbers, then walk in from both ends: if the two at the ends add up to too little, move the low end up; if too much, move the high end down.');
  s.write('tradeoff', 'Time: the sort is about n log n, roughly 1.7 million steps for 100,000 numbers, and the walk after it is one pass. Fast enough.', { parent: aSort });
  s.write('tradeoff', 'Sorting loses the original positions. I would have to sort pairs of (value, position) instead, which is a second copy of the whole list, and then put the two positions back in order at the end.', { parent: aSort });
  s.fork(3, 'Remember what has been seen', 'Sort and walk inwards');
  const aSeen = s.write('approach', 'Go through the list once, remembering each number and its position in a hash map. For each number x, look up target − x among the ones already seen.');
  s.write('tradeoff', 'Time: one pass, with one lookup and one store per number. Memory: the map can end up holding nearly every number, so up to 100,000 entries.', { parent: aSeen });
  s.write('tradeoff', 'It leans on a hash map being there and being quick. In a language without one, this way is not on the table.', { parent: aSeen });
  s.wait(6);
  s.prune(s.branch('Try every pair'), 'It is right, but it is the way my own “right when” mark rules out: double the list and it takes four times as long. That is five billion additions for a list the limits allow.');
  s.prune(sorted, 'Fast enough, but it carries every position through a sort only to hand two of them back, and it still needs a full copy of the list. The map costs about the same memory for one pass and no sort, and the positions never move.');

  // ── Sitting 3 · three days ago — Shape: the steps of the way left standing; Sketch: the cases ──
  s.nextDay(16, 2);
  s.stage(4);
  const f1 = s.write('feature', 'Start with an empty map from a value to the position it was seen at.');
  s.write('done', 'Before the first number is read the map holds nothing, so nothing can be found by accident.', { parent: f1 });
  const f2 = s.write('feature', 'Walk the list once, left to right. At each position i, with number x, work out need = target − x.');
  s.write('done', 'Every position is visited once, in order, and none is skipped. For 100,000 numbers that is at most 100,000 visits.', { parent: f2 });
  const f3 = s.write('feature', 'Look need up in the map. If it is there, return [the position stored for need, i] and stop.');
  s.write('done', 'The two positions come back smaller first with no sorting: the stored one was seen earlier, so it is always the smaller.', { parent: f3 });
  const f4 = s.write('feature', 'If need is not there, store x with position i in the map and move on to the next number.');
  s.write('done', 'x is stored only after the lookup at its own position has failed, so a number can never be matched with itself.', { parent: f4 });
  const [q1, q2] = s.pencils('skeptic', [
    ['question', 'What happens when need is the same value as x, as with 3 and 3 making 6?', { parent: f3 }],
    ['question', 'Would it be worth checking first whether the list is already sorted?', { parent: f2 }],
  ]);
  s.ink(q1);
  s.write('answer', 'Nothing special, and that is the point of the order. At the first 3 the map is empty, so it cannot find itself. At the second 3 the map already holds the first one at position 0, the lookup finds it, and [0, 1] comes back.', { parent: q1 });
  s.erase(q2);
  s.write('cut', 'Giving back every pair when more than one adds up. The rules say exactly one pair is right, so it stops at the first one it finds.');
  const cNone = s.say('cut', 'A list where no two numbers make the target, the problem says there is always exactly one pair so there is nothing sensible to return');

  s.stage(5);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [f1, f2, f3]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'The plainest mistakes: giving back the numbers [2, 7] instead of their positions, or counting positions from 1 and answering [1, 2].', { parent: c1 });
  const c2 = s.use('nums = [3, 2, 4], target = 6', [f3, f4]);
  s.write('example', '[1, 2]', { parent: c2 });
  s.write('guard', 'Pairing a number with itself. 3 is half of 6, so a solution that stores before it looks up answers [0, 0].', { parent: c2 });
  const c3 = s.use('nums = [3, 3], target = 6', [f3, f4]);
  s.write('example', '[0, 1]', { parent: c3 });
  s.write('guard', 'A solution that stores a number before looking it up pairs the first 3 with itself and answers [0, 0]. One that throws away repeated values never sees the second 3 at all.', { parent: c3 });
  const c4 = s.use('nums = [-4, 9, 1, -5], target = -9', [f2, f3]);
  s.write('example', '[0, 3]', { parent: c4 });
  s.write('guard', 'Getting the subtraction wrong with negatives. For −4 the need is −9 − (−4) = −5, not 5 and not −13.', { parent: c4 });
  const c5 = s.use('nums = [1, 2, 3, …, 100000], target = 199999', [f2, f4]);
  s.write('example', '[99998, 99999]', { parent: c5 });
  s.write('guard', 'A way that is right but too slow. The only pair is the last two numbers, so trying every pair does all five billion additions before it finds them. One pass finishes at once.', { parent: c5 });

  // ── Sitting 4 · two days ago — Hand off: what it keeps, the dry run, the coding agent's questions, hand in ──
  s.nextDay(18);
  s.stage(6);
  const map = s.write('data', 'One map, from each value seen so far to the position it was seen at. It never holds more entries than there are numbers, so 100,000 at most, and it is gone when the function returns.');
  s.write('rule', 'One pass over the list. No position is read twice, and nothing is sorted.');
  s.write('rule', 'The list that was passed in is never changed.');
  s.handoff('dryrun');
  const a1 = s.agentAsks('What is the function’s exact signature — name, parameters, return type?');
  const a2 = s.agentAsks('If the same value appears twice before a pair is found, do I keep the first position in the map or overwrite it with the later one?', map);
  const a3 = s.agentAsks('“need = target − x” can be as large as 3,000,000,000 in either direction, which does not fit in a signed 32-bit integer. Which integer type should I use?', f2);
  const a4 = s.agentAsks('“Not handling” says a list with no pair is out of scope. If I reach the end of the list anyway, should the function raise an error or return something?', cNone);
  s.wait(4);
  s.write('answer', 'Python 3, one function: pair_positions(nums: list[int], target: int) -> list[int]. No class around it and no reading from input. It returns a new list holding the two positions.', { parent: a1 });
  s.write('answer', 'Either, and it cannot change the answer. If a value appears twice and is not the pair itself, neither copy is used: were one of them used, the other would make a second right answer, and the rules say there is exactly one. If it is the pair, like [3, 3], the second one is found by the lookup before it is ever stored. Overwrite, because that is the shorter code.', { parent: a2 });
  s.write('answer', 'In Python, nothing special: its integers do not overflow. If this is ever moved to another language, need has to be 64-bit, because every input fits in 32 bits and target − x still might not. None of my five cases would have caught that.', { parent: a3 });
  s.write('answer', 'Raise ValueError("no two numbers add up to the target"). It cannot happen with a list that keeps the rules, so if it does the caller has broken them, and quietly returning an empty list would hide that.', { parent: a4 });
  s.wait(5);
  s.submit();
  return s;
}
