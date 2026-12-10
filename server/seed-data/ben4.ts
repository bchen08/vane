/**
 * BEN on Project 4 — Two Sum (LeetCode 1), a coding problem. Handed in; every check passes; the defence has been held.
 *
 * The sheet that shows a mind changed on the record (CLAUDE.md §3.2 regraft, §4.9):
 *   · his first way is one he already knew — sort, then two fingers walking inwards;
 *   · "Another way" through the Simplest lens (every pair), written down to compare against, and cut;
 *   · "Another way" through the Faster lens, where he is stuck: the page's openers, then a start (rungs 1 → 3).
 *     The start is the look-behind idea, built on his own by-hand mark. He inks it with a real reason, writes
 *     its cost himself — and then cuts it, because "sorting needs no extra memory";
 *   · on the Shape page, three steps into the sorted way, the skeptic asks where each number started. His
 *     answer is the moment the sheet turns: the sorted way has to carry every position through the sort;
 *   · back on the Approaches page he regrafts the cut way ("my reason for cutting this was wrong"), moves
 *     onto it, and cuts the sorted way instead. Both cuts and the regraft stay in the history, and the
 *     sorted way keeps the steps he got as far as writing;
 *   · steps and cases on the way left standing, in his own hand; one case from the sketcher for the step no
 *     case tried, inked and finished by him;
 *   · a hand-in note about help from outside Grove; afterwards the instructor's marks for two defence prompts.
 * One flag, to note: the approach on his living line began as a starting idea.
 */
import { Script, ago, hoursAgo } from './dsl';

export function ben4(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ben4', ago(5, 19, 30));

  // ── Sitting 1 · five days ago, evening — Notice and Frame ──
  s.stage(1);
  s.stuck('observation');
  s.write('observation', 'It wants where the two numbers are, not what they are.');
  s.write('observation', 'The list is not sorted. In the first example it happens to be, but the second one is [3, 2, 4].');
  s.title('Two Sum');
  s.write('observation', 'There is always exactly one answer, so I never have to pick between two pairs or say there is none.');

  s.stage(2);
  const hand = s.write('today', 'Did [2, 7, 11, 15] with 9 by eye: I looked at the 2, thought “that needs a 7”, and there it was. Then [3, 2, 4] with 6. I said 3 and 3 first, but there is only one 3. It is the 2 and the 4, positions 1 and 2.');
  s.write('signal', 'It gives [0, 1], [1, 2] and [0, 1] on the three examples in the brief.');
  s.write('signal', 'It still comes back straight away on a list of 10,000 numbers.');

  // ── Sitting 2 · four days ago — Approaches: the way he knew, one to compare against, and a start ──
  s.nextDay(20);
  s.stage(3);
  const aSort = s.write('approach', 'Sort the list, then put one finger on the smallest number and one on the biggest. If the two add up to too little, move the small finger up. Too much, move the big finger down.');
  s.write('tradeoff', 'The sort has to finish before I can even start looking. About n log n steps, which for 10,000 numbers is somewhere around 130,000.', { parent: aSort });

  const simplest = s.fork(3, 'Simplest', 'Sort the list');
  const aPairs = s.write('approach', 'The simplest way that works: two loops. Try every number with every number after it.');
  s.write('tradeoff', 'For 10,000 numbers that is about 50 million pairs. Slow, but there is nothing in it to get wrong.', { parent: aPairs });
  s.prune(simplest, 'About 50 million pairs when sorting first gets it down to one walk along the list. I wrote this one down to have something to compare against.');
  const sorted = s.branch('Sort the list');

  // "Another way" → Faster, and nothing comes: the page's openers, then a start. Nothing of his is on this way yet.
  const faster = s.fork(3, 'Faster', 'Sort the list');
  s.stuck('approach');
  s.wait(2);
  const idea = s.start(
    'approach',
    'You found the 7 by asking what the 2 needed. Do that for every number, but look behind instead of ahead: keep each number you pass in a hash map with its position, and check the map for target minus the number you are on.',
    hand,
  );
  s.take(idea, 'I had only thought about looking forwards from each number. Looking back at the ones already passed is a different idea, and I want it on the page beside sorting so I can see what each one costs.');
  s.write('tradeoff', 'The map can end up holding nearly all 10,000 numbers and where each one was.', { parent: idea });
  s.wait(4);
  s.tip(sorted);
  s.prune(faster, 'Sorting needs no extra memory, and the map needs room for up to 10,000 numbers. I would rather sort.');

  // ── Sitting 3 · three days ago — Shape on the sorted way, until the skeptic's question turns the sheet ──
  s.nextDay(17);
  s.stage(4);
  const st1 = s.write('feature', 'Sort the numbers from smallest to biggest.');
  s.write('done', 'No number is bigger than the one after it.', { parent: st1 });
  s.write('feature', 'Put a low finger on the first number and a high finger on the last one, and add the two.');
  const st3 = s.write('feature', 'Too little: move the low finger up one. Too much: move the high finger down one. Equal to target: stop.');
  const [qWhere] = s.pencils('skeptic', [
    ['question', 'After “Sort the numbers from smallest to biggest”, how do you know which position each number started at?', { parent: st1 }],
    ['question', 'Can the two fingers meet before the pair is found?', { parent: st3 }],
  ]);
  s.ink(qWhere);
  s.write('answer', 'I don’t. The answer has to be where the numbers were before the sort, so I would have to sort pairs of (number, where it was) instead of plain numbers. That is a second list of 10,000 pairs.', { parent: qWhere });
  // The second question is left in pencil: he has stopped working on this way.

  // Back to the Approaches page. The cut way comes back with what changed; the sorted way goes instead.
  s.wait(3);
  s.stage(3);
  s.regraft(faster, 'To hand back the starting positions, the sorted way has to carry every number’s position through the sort, which is a second list as long as the first. So sorting does need extra memory, as much as the map. My reason for cutting this was wrong.');
  s.tip(faster);
  s.write('tradeoff', 'Next to sorting: about the same memory, one pass instead of a sort and then a walk, and the positions never move.', { parent: idea });
  s.prune(sorted, 'It has to keep a copy of every number with its position, so it saves no memory over the map, and it sorts on top of that. I got as far as writing its steps before I saw it.');

  // Shape again, on the way left standing — all of it his own.
  s.stage(4);
  const f1 = s.write('feature', 'Make an empty map: number → the position it was at.');
  s.write('done', 'It is empty before the first number is looked at.', { parent: f1 });
  const f2 = s.write('feature', 'Go along the list from the start. For the number at position i, work out need = target − that number, and check the map for need.');
  s.write('done', 'Every number gets checked against the map exactly once, in order.', { parent: f2 });
  const f3 = s.write('feature', 'If need is in the map, give back [the position the map has for it, i] and stop.');
  s.write('done', 'It stops at the pair and does not look at the rest of the list.', { parent: f3 });
  const f4 = s.write('feature', 'If it is not, put this number and i into the map and move on.');
  s.write('done', 'The number only goes in after its own check, so it can never be matched with itself.', { parent: f4 });
  const cNone = s.write('cut', 'A list where nothing adds up to target. The rules say there is always exactly one pair.');

  // ── Sitting 4 · two days ago — Sketch: two cases of his own, one from the sketcher, one more of his ──
  s.nextDay(18);
  s.stage(5);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [f1, f2, f3]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'Giving back 2 and 7 instead of where they are.', { parent: c1 });
  const c2 = s.use('nums = [3, 2, 4], target = 6', [f2, f3]);
  s.write('example', '[1, 2]', { parent: c2 });
  s.write('guard', 'Using the 3 twice. This is the one I got wrong by eye.', { parent: c2 });
  // No case tries the step that puts a number into the map: the sketcher pencils one, and he finishes it.
  const c3 = s.pencil('sketcher', 'use', 'nums = [3, 3], target = 6', { shows: [f4] });
  s.ink(c3);
  s.write('example', '[0, 1]', { parent: c3 });
  s.write('guard', 'A map the first 3 never got put into. The second 3 would look for it and find nothing.', { parent: c3 });
  const c4 = s.use('nums = [4, -9, 6, 1], target = -8', [f2, f3]);
  s.write('example', '[1, 3]', { parent: c4 });
  s.write('guard', 'Skipping numbers that are bigger than target. 1 is bigger than −8 and it is half of the answer.', { parent: c4 });

  // ── Sitting 5 · last night — Hand off, the coding agent's questions, hand in ──
  s.nextDay(20);
  s.stage(6);
  const map = s.write('data', 'The map of number → position. One entry for each number passed so far, so never more than 10,000.');
  s.write('rule', 'The list is walked once, front to back, and is not changed.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Which language should this be written in?');
  const q2 = s.agentAsks('How much memory may it use?', map);
  const q3 = s.agentAsks('If the end of the list is reached without a pair, should it throw or return something empty?', cNone);
  s.wait(3);
  s.write('answer', 'Java, because that is what we use in section: public int[] twoSum(int[] nums, int target) inside a class Solution, the way LeetCode has it.', { parent: q1 });
  s.write('answer', 'As much as the list itself: up to 10,000 entries in the map. That is the cost I accepted on the Approaches page, and the sorted way would have needed the same.', { parent: q2 });
  s.write('answer', 'Throw an IllegalArgumentException that says no pair was found. The rules say it cannot happen, so if it does I want to hear about it.', { parent: q3 });
  s.wait(2);
  s.submit('I already knew the two-finger trick for sorted lists from a problem we did in section.');

  // ── The defence · in person, after hand-in — the instructor marks how each prompt went ──
  s.jump(hoursAgo(4));
  const prompts = s.defencePrompts();
  const about = (words: string, otherwise: number): string => prompts.find((p) => p.includes(words)) ?? prompts[otherwise];
  // His sheet is on the read list (§4.10 — in a class this small the draw takes every sheet), so three prompts are
  // asked; the inked start decides which comes first. Two are marked here — the start, and the way he dropped.
  s.defence(about('asked for a starting idea', 0), 'explained', 'Said he would have handed in the sorted way, and showed on the page where it stopped saving memory.');
  s.defence(about('dropped “Sort the list”', 2), 'explained', 'It needs no hash map, and it would win if the list arrived already sorted. Clear on both.');
  return s;
}
