/**
 * BEN on Project 2 — the lab rota tool, a fixed brief on a command-line project. Handed in; the defence has been held.
 *
 * The sheet that shows the ladder of help (CLAUDE.md §4.7) and the defence (§4.8) in one record:
 *   · his own marks first — what he noticed, how people cope, the sign it got better — and a cost of the
 *     given direction in his own hand;
 *   · rung 1 only, on "left out": the page's openers, and that is enough — he writes his own;
 *   · rungs 1 → 3 on the features line, asked after he had a feature of his own: taken with a real sentence
 *     and followed through with a "done when" in his own hand;
 *   · rungs 1 and 2 on the commands line: the page's openers, a worked example about another project,
 *     then commands of his own;
 *   · rungs 1 → 3 on "what it keeps", asked before he had written one: taken with two words (→ thin-take)
 *     and never built on;
 *   · three marks said aloud instead of typed — his own, like the rest; one command from the sketcher, no example;
 *   · a dry-run hand-off with a one-word answer (→ thin-answer); a hand-in note that says in a sentence
 *     what help he had outside Grove;
 *   · after hand-in, the instructor's marks for the two defence prompts the ledger wrote about his starts.
 * Two checks fail: his own feature has no "done when", and the sketched command has no example.
 */
import { Script, ago, hoursAgo } from './dsl';
import { ROTA } from './rota';

export function ben2(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ben2', ago(3, 21, 40));

  // ── Sitting 1 · three days ago, late — Notice, Frame, what the given direction costs, a first go at Shape ──
  s.stage(1);
  s.write('observation', 'our tuesday lab started 20 minutes late last week because no TA came. then a different TA turned up and said she had only just seen the swap in the chat');
  s.title('lab rota tool');
  const stale = s.write('observation', 'the rota on the course page still had the old name on it that afternoon');
  s.write('observation', 'nobody in the lab knew who to tell. someone emailed the professor in the end');

  s.stage(2);
  s.write('today', 'students just sit and wait, or someone messages a TA they happen to know');
  s.write('signal', 'no lab starts late because a TA didnt know the shift was theirs now');

  s.stage(3);
  s.write('tradeoff', 'a TA has to be logged in to the server to check anything. you cant look it up on your phone on the way to the lab', { parent: ROTA.approach });

  s.stage(4);
  const week = s.write('feature', 'show the whole week, every lab and who has it');
  s.say('done', 'The new name shows up straight away and the old one is gone', { parent: ROTA.swap });
  s.say('done', 'It gives you one name and the room, not a list of people', { parent: ROTA.cover });
  // He never comes back to say when his own feature is done.

  // ── Sitting 2 · two days ago, late — the rest of Shape, then the commands ──
  s.nextDay(22);
  s.stage(4);
  // Rung 1 only: the page's openers for what he is not going to build, and he writes his own.
  s.stuck('cut');
  s.write('cut', 'it doesnt change lab times or rooms, only who is on');
  // Rungs 1 → 3, after his own: one feature of his is on the page and he cannot think of another.
  s.stuck('feature');
  const history = s.start(
    'feature',
    'Keep a list of every swap: who handed which shift to whom, and when. Then an old name on the rota can always be explained.',
    stale,
  );
  s.take(history, 'the head TA needs to see who swapped with who, otherwise she is back to scrolling the chat');
  s.write('done', 'it shows the last ten swaps with both names and the date', { parent: history });

  s.stage(5);
  // Rungs 1 and 2: the page's openers, then what a command looks like on someone else's project.
  s.stuck('use');
  s.stuck('use', 2);
  const who = s.use('rota who <lab>', [ROTA.cover], { isStart: true });
  s.write('example', 'rota who tue-10am  ->  Tue 10:00, room B14, Priya', { parent: who });
  s.say('guard', 'If you type a lab that isnt real it should just say so and show you the real ones', { parent: who });
  const swap = s.use('rota swap <lab> <name>', [ROTA.swap]);
  s.write('example', 'rota swap tue-10am priya  ->  Tue 10:00 is now Priya (was Sam)', { parent: swap });
  const log = s.use('rota log', [history]);
  s.write('example', 'rota log  ->  Mon 21:14  Sam gave Tue 10:00 to Priya', { parent: log });
  const pWeek = s.pencil('sketcher', 'use', 'rota week', { shows: [week] });
  s.ink(pWeek, 630);
  // `rota week` is left as the sketcher wrote it: no example under it.

  // ── Sitting 3 · last night — Hand off, the agent's questions, hand in ──
  s.nextDay(20);
  s.stage(6);
  // Rungs 1 → 3, before his own: nothing of his is on this line. Taken with two words, and left at that.
  s.stuck('data');
  const kept = s.start('data', 'The rota itself: for each lab, the day, the time, the room and the TA who has it now.', week);
  s.take(kept, 'seems right');
  s.write('rule', 'only the TA who has a shift can give it away');
  s.handoff('dryrun');
  const q1 = s.agentAsks('What would I check to know “show the whole week, every lab and who has it” is done?', week);
  const q2 = s.agentAsks('What does “rota swap <lab> <name>” give back when it fails?', swap);
  const q3 = s.agentAsks('Which language should this be written in?');
  s.write('answer', 'when it prints every lab that week with one name next to each', { parent: q1 });
  s.write('answer', 'it prints the new name like in the example. if it isnt your shift it says whose it is and changes nothing', { parent: q2 });
  s.write('answer', 'python', { parent: q3 });
  s.wait(2);
  s.submit('i asked my flatmate how cron works because i thought the rota would have to update itself overnight. turns out it doesnt need to');

  // ── The defence · in person, after hand-in — the instructor marks how each prompt went ──
  // The prompts are the ones the ledger writes for this sheet; the two about his starting ideas come first.
  s.jump(hoursAgo(2));
  const prompts = s.defencePrompts();
  const about = (cardId: string, otherwise: number): string =>
    prompts.find((p) => p.includes(s.tree.cards[cardId].text)) ?? prompts[otherwise];
  s.defence(about(history, 0), 'with-help', 'Got there once I asked who would read the list of swaps.');
  s.defence(about(kept, 1), 'could-not');
  return s;
}
