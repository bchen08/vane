/**
 * ANA on Project 4 — Two Sum (LeetCode 1), a coding problem. Handed in; every check passes; no flags.
 *
 * The sheet that shows the lenses at work (CLAUDE.md §4.9): one way of her own, then "Another way" twice.
 *   · Notice: the observation the whole sheet grows from — holding one number decides the other;
 *   · Approaches: "Try every pair" first; then the Faster lens (remember what has been seen) and the
 *     Less memory lens (sort where it stands, walk inwards), each opened by its lens and finished in her
 *     own words, each with what it costs. Writing the cost of "Less memory" is where she finds it does
 *     not keep less at all. Two ways cut, each reason saying what is given up;
 *   · the skeptic twice on the way she is leaning towards, both questions kept and answered — the first
 *     adds a cost she had not named (a map is only quick on average);
 *   · four steps with a "done when" each; two "not handling" lines said aloud instead of typed, one of
 *     them tidied by hand afterwards — both hers, like everything she typed;
 *   · five cases as literal inputs, each with what should come back and the mistake it would catch;
 *   · a dry-run hand-off: three questions from the coding agent, each answered in full.
 */
import { Script, ago } from './dsl';

export function ana4(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ana4', ago(6, 18, 40));

  // ── Sitting 1 · six days ago, evening — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'The answer is two positions, not the two numbers. For [2, 7, 11, 15] and 9 it is [0, 1], not [2, 7].');
  s.title('Two Sum, three ways');
  s.write('observation', 'The list is in no particular order, so where a number sits says nothing about how big it is.');
  s.write('observation', 'A value can repeat but a position cannot be used twice. [3, 3] with 6 has an answer; [3, 2, 4] with 6 must not answer [0, 0].');
  s.write('observation', 'Once I am holding one number the other is decided: it has to be target minus the one I hold. So the real question is “is that number here, and where?”');

  s.stage(2);
  s.write('today', 'nums = [3, 2, 4], target = 6, on paper. Holding the 3 I need a 3, and the only 3 is the one in my hand, so no. Holding the 2 I need a 4, and there is one at position 2. Answer [1, 2]. Each time I subtracted once and then went looking.');
  s.write('signal', 'Right when the two positions are different and the numbers at them add up to target. One addition checks any answer.');
  s.write('signal', 'Fast enough when the longest list allowed, 10,000 numbers, comes back with no wait I would notice.');

  // ── Sitting 2 · five days ago — Approaches: one way of her own, then the two lenses ──
  s.nextDay(17);
  s.stage(3);
  const aPairs = s.write('approach', 'Try every pair: add each number to every number after it, and stop at the pair that makes target.');
  s.write('tradeoff', 'Time: the longest list has 49,995,000 pairs (10,000 × 9,999 ÷ 2). Double the list and it is four times the work.', { parent: aPairs });
  s.write('tradeoff', 'Memory: nothing but two counters. And there is almost nothing in it to get wrong.', { parent: aPairs });

  // "Another way" → Faster. The lens names the way and opens its first line; the rest is hers.
  const faster = s.fork(3, 'Faster', 'Try every pair');
  const aSeen = s.write('approach', 'A faster way: go through the list once, remembering each number with its position. For each new number, look up target minus it among the ones remembered.');
  s.write('tradeoff', 'Time: one pass, with one lookup and at most one store per number.', { parent: aSeen });
  s.write('tradeoff', 'Memory: the remembered numbers can grow to nearly the whole list, up to 9,999 entries before the pair turns up.', { parent: aSeen });
  const [qQuick, qTwice] = s.pencils('skeptic', [
    ['question', 'Is a lookup among “the ones remembered” quick every time, or only on average?', { parent: aSeen }],
    ['question', 'What is remembered when the same number turns up at two positions?', { parent: aSeen }],
  ]);
  s.ink(qQuick);
  s.write('answer', 'Only on average. It is quick because a hash map spreads the numbers out; if many of them landed in the same slot, a lookup would turn into a walk through them and the whole thing would be no better than every pair. I am trusting the language’s own map to spread whole numbers well, and that trust is part of what this way costs.', { parent: qQuick });
  s.ink(qTwice);
  s.write('answer', 'The later position replaces the earlier one, and it cannot change the answer. A number that repeats can only be in the answer as both halves of it, like [3, 3], and then the second one finds the first before anything is replaced.', { parent: qTwice });

  // "Another way" → Less memory.
  const less = s.fork(3, 'Less memory', 'Faster');
  const aSort = s.write('approach', 'A way that keeps less: sort the list where it stands, then walk in from both ends. If the two at the ends add up to too little, move the low end up; too much, move the high end down.');
  s.write('tradeoff', 'Sorting moves the numbers, and the answer is positions. To give positions back I would have to keep every number’s starting position beside it: a second list as long as the first, which is the memory this way was meant to save.', { parent: aSort });
  s.write('tradeoff', 'Time: the sort is about n log n, roughly 133,000 comparisons for 10,000 numbers, then one walk. It also rearranges the caller’s list unless I sort a copy.', { parent: aSort });

  // Three columns side by side. She goes back to the one she will keep and cuts the other two from theirs.
  s.wait(5);
  s.tip(faster);
  s.prune(less, 'It does not keep less once the positions have to survive the sort: a copy of every number with its position is as much as the map holds, and there is a sort on top. The only way here that truly keeps nothing is every pair.');
  s.prune(s.branch('Try every pair'), 'It is the one way that keeps nothing, and I am giving that up: 49,995,000 additions at the limit against 10,000 lookups, to save a map of at most 9,999 entries. That memory is small and the work is not.');

  // ── Sitting 3 · three days ago — Shape: the steps of the way left standing; Sketch: the cases ──
  s.nextDay(16, 2);
  s.stage(4);
  const f1 = s.write('feature', 'Start with an empty map from a number to the position it was seen at.');
  s.write('done', 'Before the first number is read the map holds nothing, so nothing can be found by accident.', { parent: f1 });
  const f2 = s.write('feature', 'Go through nums once, from position 0 up. At position i, holding x, work out need = target − x.');
  s.write('done', 'Every position is visited once and in order. For the longest list that is 10,000 visits at most.', { parent: f2 });
  const f3 = s.write('feature', 'Look need up in the map. If it is there, return [the position stored for need, i] and stop.');
  s.write('done', 'The two positions returned are different, and the numbers at them add up to target.', { parent: f3 });
  const f4 = s.write('feature', 'If need is not there, store x with position i in the map and go on to the next position.');
  s.write('done', 'x goes into the map only after the lookup at its own position has failed, so a number is never paired with itself.', { parent: f4 });
  const cNone = s.say('cut', 'A list with no pair in it, the rules say there is always exactly one');
  const cOrder = s.say('cut', 'Returning the positions in any special order, smaller first just falls out of how it works but nobody asked for it');
  s.edit(cOrder, { text: 'Promising an order for the two positions. Smaller first falls out of how it works, but the rules allow either, so nothing should rely on it.' });

  s.stage(5);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [f1, f2, f3]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'The plainest mistakes: giving back the numbers [2, 7] instead of their positions, or counting from 1 and answering [1, 2].', { parent: c1 });
  const c2 = s.use('nums = [3, 2, 4], target = 6', [f3, f4]);
  s.write('example', '[1, 2]', { parent: c2 });
  s.write('guard', 'Pairing a number with itself. 3 is half of 6, so a solution that stores before it looks up answers [0, 0].', { parent: c2 });
  const c3 = s.use('nums = [3, 3], target = 6', [f3, f4]);
  s.write('example', '[0, 1]', { parent: c3 });
  s.write('guard', 'Over-correcting the case above. A rule like “skip it when need equals x” stops the 3 pairing with itself in [3, 2, 4], and then can never answer this one.', { parent: c3 });
  const c4 = s.use('nums = [5, -7, 12, -2], target = -9', [f2, f3]);
  s.write('example', '[1, 3]', { parent: c4 });
  s.write('guard', 'Getting the subtraction wrong with negatives: for −2 the need is −9 − (−2) = −7, not −11. And any shortcut that skips numbers bigger than target, because here both numbers of the answer are bigger than it.', { parent: c4 });
  const c5 = s.use('nums = [1, 2, 3, …, 10000], target = 19999', [f2, f4]);
  s.write('example', '[9998, 9999]', { parent: c5 });
  s.write('guard', 'A way that is right but slow. The only pair is the last two numbers, so trying every pair does all 49,995,000 additions before it finds them.', { parent: c5 });

  // ── Sitting 4 · two days ago — Hand off: what it keeps, the dry run, the coding agent's questions, hand in ──
  s.nextDay(18);
  s.stage(6);
  s.write('data', 'One map, from each number seen so far to the position it was last seen at. It never holds more than 9,999 entries, and it is gone when twoSum returns.');
  s.write('rule', 'One pass over nums. No position is read twice, and nums itself is never changed.');
  s.handoff('dryrun');
  const a1 = s.agentAsks('Which language should this be written in?');
  const a2 = s.agentAsks('“need = target − x” can reach 2,000,000,000 in either direction. Which integer type should hold it?', f2);
  const a3 = s.agentAsks('If the end of nums is reached and nothing has been returned, should it raise an error or return an empty list?', cNone);
  s.wait(4);
  s.write('answer', 'Python 3, in the shape LeetCode runs it: a class Solution with one method, twoSum(self, nums, target), that returns a list of the two positions. Nothing is printed and nothing is read from input.', { parent: a1 });
  s.write('answer', 'Python’s own integers, which do not overflow. If this were moved to a language with fixed sizes, a signed 32-bit integer would still do: it holds up to 2,147,483,647, and need never passes 2,000,000,000 either way.', { parent: a2 });
  s.write('answer', 'Raise ValueError("no two numbers add up to target"). It cannot happen on a list that keeps the rules, so if it does the caller has broken them, and an empty list would hide that.', { parent: a3 });
  s.wait(5);
  s.submit();
  return s;
}
