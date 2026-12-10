/**
 * CHIDI on Project 3 — two numbers that make a target, a coding problem. Handed in; the defence has been held.
 *
 * The sheet where the direction was not his, and the record says so without anyone having to guess:
 *   · Notice and Frame in his own hand, with one case worked on paper (after the page's openers: rung 1);
 *   · stuck on the Approaches page with nothing of his own there: the page's openers, then a start
 *     (rungs 1 → 3, asked before he had an approach). The start is the hash-map idea. He inks it with two
 *     words (→ thin-take), it is the approach on his living line (→ started-direction), and he never says
 *     what it costs;
 *   · a second branch that is his — every pair — with its cost in his own hand, cut with two words
 *     (→ thin-prune). The way he understood is the one he dropped;
 *   · steps: one typed; two more and a "done when" said aloud — his own words, counted as his own;
 *   · cases: the two from the brief (after rungs 1 and 2 on the cases line), then a third from the sketcher
 *     that he inked and gave an answer to, without saying what mistake it would catch;
 *   · a dry-run hand-off with a one-word answer (→ thin-answer), and a hand-in note that says he watched a
 *     video about the problem;
 *   · after hand-in, the instructor's marks for two defence prompts: the start, and the two-word cut.
 * Two checks fail: the approach he took has no cost named, and one case does not say what it would catch.
 */
import { Script, ago, hoursAgo } from './dsl';

export function chidi3(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'chidi3', ago(5, 20, 15));

  // ── Sitting 1 · five days ago, evening — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'You have to give back where the two numbers are, not the numbers. I read it wrong the first time and wrote down 2 and 7.');
  s.title('two numbers and a target');
  s.write('observation', 'The list is not sorted and it can be really long, up to 100,000 numbers.');
  s.write('observation', 'The second example is there to trip you up. 3 + 3 is 6 but there is only one 3 in the list, so it has to be the 2 and the 4.');

  s.stage(2);
  // Rung 1 only: the page's openers, and he works one out on paper.
  s.stuck('today');
  const hand = s.write('today', 'Did [2, 7, 11, 15] with target 9 on paper. 2 + 7 is 9 straight away, so the answer is 0 and 1. Then I tried 2 with 11 and 2 with 15 just to see, and both are too big.');
  s.write('signal', 'It gives the same answers as the two examples in the brief, and it does not take forever on a long list.');

  // ── Sitting 2 · four days ago, late — Approaches: stuck, a start taken, a branch of his own cut ──
  s.nextDay(22);
  s.stage(3);
  // Rungs 1 → 3, before his own: nothing of his is on this line when he asks.
  s.stuck('approach');
  s.wait(3);
  const idea = s.start(
    'approach',
    'Go through the list once, keeping each number you have passed in a hash map with its position. For each new number, look up the number that would make the target with it.',
    hand,
  );
  s.take(idea, 'seems fastest');
  // He never comes back to say what this way costs.
  const pairs = s.fork(3, 'Every pair', 'Hash map');
  const aPairs = s.write('approach', 'Two loops. Check every number against every number after it until two of them add up to the target.');
  s.write('tradeoff', 'Slow when the list is long, because it checks pairs that could never work.', { parent: aPairs });
  s.prune(pairs, 'too slow');

  // ── Sitting 3 · three days ago — Shape, mostly said aloud; Sketch: the brief's two cases and one more ──
  s.nextDay(21);
  s.stage(4);
  const fMap = s.write('feature', 'Make an empty dictionary to remember the numbers.');
  const fLoop = s.say('feature', 'Loop over the list and for each number check if target minus that number is already in the dictionary, and if it is return the two indexes');
  s.say('done', 'It has returned the two indexes, smaller one first', { parent: fLoop });
  const fAdd = s.say('feature', 'If its not in there add the number to the dictionary with its index');
  s.write('done', 'The dictionary is there and it is empty.', { parent: fMap });
  s.write('done', 'The number is in the dictionary with its index.', { parent: fAdd });
  s.write('cut', 'Empty lists. The brief says there are always at least 2 numbers.');

  s.stage(5);
  // Rungs 1 and 2: the page's openers, then what a case looks like on someone else's problem.
  s.stuck('use');
  s.stuck('use', 2);
  const c1 = s.use('nums = [2, 7, 11, 15], target = 9', [fMap, fLoop, fAdd]);
  s.write('example', '[0, 1]', { parent: c1 });
  s.write('guard', 'If it gives back the numbers and not the positions.', { parent: c1 });
  const c2 = s.use('nums = [3, 2, 4], target = 6', [fLoop]);
  s.write('example', '[1, 2]', { parent: c2 });
  s.write('guard', 'Using the 3 twice.', { parent: c2 });
  const c3 = s.pencil('sketcher', 'use', 'nums = [3, 3], target = 6', { shows: [fAdd] });
  s.ink(c3);
  s.write('example', '[0, 1]', { parent: c3 });
  // The third case is left without a "would catch".

  // ── Sitting 4 · last night — Hand off, the coding agent's questions, hand in ──
  s.nextDay(19, 2);
  s.stage(6);
  s.write('data', 'The dictionary. Each number goes to the index it was at.');
  s.write('rule', 'Only go through the list one time.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Which language should this be written in?');
  const q2 = s.agentAsks('The case “nums = [3, 3], target = 6” says what should come back but not what mistake it would catch. What is it there to catch?', c3);
  const q3 = s.agentAsks('If I reach the end of the list and no two numbers add up to the target, what should the function return?');
  s.write('answer', 'python', { parent: q1 });
  s.write('answer', 'when the same number is in the list two times', { parent: q2 });
  s.write('answer', 'the brief says there is always one answer so it doesnt matter', { parent: q3 });
  s.wait(2);
  s.submit('i watched a video about this problem before i did the approaches page');

  // ── The defence · in person, after hand-in — the instructor marks how each prompt went ──
  // The prompts are the ones the ledger writes for this sheet: the start first, then the two-word cut.
  s.jump(hoursAgo(3));
  const prompts = s.defencePrompts();
  const about = (words: string, otherwise: number): string => prompts.find((p) => p.includes(words)) ?? prompts[otherwise];
  s.defence(about('asked for a starting idea', 0), 'with-help', 'Got to trying every pair once I pointed at the branch he cut. Could not say what the map saves over it.');
  s.defence(about('too slow', 1), 'could-not', 'Could not say how slow, or how short a list would make every pair fine.');
  return s;
}
