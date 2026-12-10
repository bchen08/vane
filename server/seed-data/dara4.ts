/**
 * DARA on Project 4 — Two Sum (LeetCode 1), a coding problem. Mid-way, not handed in.
 *
 * The sheet that shows the Approaches page while the thinking is still open (CLAUDE.md §4.9): three ways
 * side by side, all three living, nothing cut yet.
 *   · Notice and Frame in her own hand — among them, that a value which repeats can only be the answer as
 *     both halves of it;
 *   · "Remember what has been seen" first; then the Less memory lens, where she finds a way that really does
 *     keep less (sort the positions, not the numbers); then the Simplest lens, every pair;
 *   · each with its costs; after the third she goes back to the first and adds what the comparison showed;
 *   · a question of her own left open on the page: what is she optimising?
 * Nothing from the agent, nothing asked of "Stuck?", nothing past the Approaches page.
 */
import { Script, ago } from './dsl';

export function dara4(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'dara4', ago(2, 20, 5));

  // ── Sitting 1 · two days ago, evening — Notice and Frame ──
  s.stage(1);
  s.write('observation', 'Holding one number fixes the other: it must be target minus the one I hold. Every way of solving this is a way of finding that second number quickly.');
  s.title('Two Sum: finding the other half');
  s.write('observation', 'A value that repeats can only be in the answer as both halves of it, like [3, 3] with 6. If it paired with some other number, either copy would do, and the rules say exactly one pair is right.');
  s.write('observation', 'The answer is positions in the list as it was handed over. Anything that reorders the list has to carry the old positions along.');
  s.write('observation', 'Each number and the target are at most 1,000,000,000 either way, so a sum or a difference of two of them is at most 2,000,000,000 either way.');

  s.stage(2);
  s.write('today', 'nums = [3, 2, 4], target = 6, on paper, writing under each number what it needs: 3 needs 3, 2 needs 4, 4 needs 2. The 2 and the 4 need each other; the 3 needs only itself. So [1, 2]. The pair is the two numbers that are on each other’s lists.');
  s.write('signal', 'Right when the two positions are different and the numbers at them add up to target.');
  s.write('signal', 'Fast enough when the work grows in step with the list and not with its square. At 10,000 numbers the square is 49,995,000 pairs.');

  // ── Sitting 2 · yesterday — Approaches: three ways side by side, none cut yet ──
  s.nextDay(18);
  s.stage(3);
  const aSeen = s.write('approach', 'Remember what has been seen: go through the list once, and for each number look up target minus it among the numbers already passed, kept in a map with their positions.');
  s.write('tradeoff', 'Memory: the map can grow to 9,999 entries, each one a number and its position.', { parent: aSeen });
  s.write('tradeoff', 'Time: one pass, as long as a lookup in the map takes about the same time however full it is.', { parent: aSeen });

  s.fork(3, 'Less memory', 'Remember what has been seen');
  const aOrder = s.write('approach', 'A way that keeps less: leave nums alone and sort a list of the positions 0 to n − 1 by the number at each one. Walk that list in from both ends; when the two numbers make target, the positions are already in hand.');
  s.write('tradeoff', 'It keeps one extra whole number per entry, the list of positions, where the map keeps two and whatever room a map leaves empty. Less, but not nothing.', { parent: aOrder });
  s.write('tradeoff', 'Time: a sort of 10,000 positions, about 133,000 comparisons, before the walk can even start.', { parent: aOrder });

  s.fork(3, 'Simplest', 'Less memory');
  const aPairs = s.write('approach', 'The simplest way that works: add every pair, 49,995,000 of them at the most.');
  s.write('tradeoff', 'Time grows with the square of the list. It is the only way here that keeps nothing at all.', { parent: aPairs });

  // Back to the first column, with the other two beside it.
  s.wait(7);
  s.tip(s.branch('Remember what has been seen'));
  s.write('tradeoff', 'Beside the sorted positions: about twice the memory, and no sort. Beside every pair: all of the memory, and almost none of the work.', { parent: aSeen });
  s.write('question', 'Does memory matter at 10,000 numbers, or only time? I need to decide what I am optimising before I cut anything.', { stage: 3 });
  // She stopped here: three ways standing, one question open.
  return s;
}
