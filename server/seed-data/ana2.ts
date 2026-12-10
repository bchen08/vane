/**
 * ANA on Project 2 — the lab rota tool, a fixed brief on a command-line project. Mid-way, not handed in.
 *
 * The problem, the people, the direction and two features came printed on her sheet (given marks, planted by
 * plantTree). What is hers: what she noticed, what the given direction costs, a third feature, every
 * "done when", what is left out, the commands with their examples and what goes wrong. Two of her marks she
 * said aloud instead of typing — they are hers like the rest. She uses the agent a little: the skeptic twice
 * (one question kept and answered, two left in pencil) and one command from the sketcher, renamed and inked,
 * that still has no example — which is where she stopped.
 */
import { Script, ago } from './dsl';
import { ROTA } from './rota';

export function ana2(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ana2', ago(3, 18, 10));

  // ── Session 1 · three days ago, evening — Notice, Frame, and what the given direction costs ──
  s.stage(1);
  s.write('observation', 'I TA the Thursday 2pm lab. Last week Sam and I both turned up for it, and nobody was at the Tuesday one.');
  s.title('rota — who is on, and who swapped');
  s.write('observation', 'Agreeing a swap takes a minute in the chat. It is the spreadsheet that never catches up.');
  s.say('observation', 'You cant tell if a swap is actually agreed, someone says can anyone take Thursday and three people thumbs up it and then nobody knows who is actually going');

  s.stage(2);
  s.write('today', 'A few of us screenshot the chat and pin it. That is how I ended up at the wrong lab: my screenshot was from before the second swap.');
  s.write('signal', 'A whole term with no lab left empty because of a swap nobody wrote down. This term it has happened three times.');

  s.stage(3);
  s.write('tradeoff', 'It only reaches TAs who are at home in a terminal on the course server. Two of the new TAs have only ever used the web grader.', { parent: ROTA.approach });
  s.write('tradeoff', 'A command cannot tap anyone on the shoulder. The TA who is handed a shift only finds out when they run something.', { parent: ROTA.approach });

  // ── Session 2 · two days ago — Shape: when the given features are done, one of her own, what is left out ──
  s.nextDay(17);
  s.stage(4);
  s.write('done', 'Straight after a swap, asking who is covering that lab gives the new name. Nobody edits the file by hand.', { parent: ROTA.swap });
  s.write('done', 'A swap is refused unless the person running it is the TA who has that shift.', { parent: ROTA.swap });
  s.write('done', 'It answers with the lab, the room and one name, in under a second.', { parent: ROTA.cover });
  const mine = s.write('feature', 'List my own shifts for the next two weeks, soonest first.');
  s.write('done', 'It shows only the shifts of whoever runs it, and says "no shifts" when there are none.', { parent: mine });
  s.say('cut', 'It never emails anyone or posts to the chat, it only answers when someone runs it');
  const [q1, q2] = s.pencils('skeptic', [
    ['question', 'Does the TA who is handed the shift have to agree before the rota changes?', { parent: ROTA.swap }],
    ['question', 'What does "the next two weeks" mean in the last week of term?', { parent: mine }],
  ]);
  s.ink(q1);
  s.write('answer', 'No. They agreed in the chat already, and a confirm step in the tool is the step people would skip. The rota says who made each swap, so a wrong one is easy to see and swap back, which is also why there is no undo.', { parent: q1 });
  void q2; // still sitting in pencil

  // ── Session 3 · yesterday — Sketch: the commands, an example of each, what goes wrong ──
  s.nextDay(16);
  s.stage(5);
  const who = s.use('rota who <lab>', [ROTA.cover], { isStart: true });
  s.write('example', '`rota who thu-2pm` prints `Thu 14:00 · Gates B12 · Ana Ribeiro (took it from Sam on Tuesday)`', { parent: who });
  s.write('guard', 'A lab name it does not know: it prints the lab names it does know and stops. It never guesses the nearest one.', { parent: who });
  const swap = s.use('rota swap <lab> <to>', [ROTA.swap]);
  s.write('example', "`rota swap thu-2pm sam` prints `Thu 14:00 is Sam's now (was Ana's).`", { parent: swap });
  s.write('guard', 'Run by someone who does not have that shift: it changes nothing and says whose shift it is.', { parent: swap });
  const pmine = s.pencil('sketcher', 'use', 'rota my-shifts', { shows: [mine] });
  s.edit(pmine, { text: 'rota mine' });   // her name for it, before she inks it: the tick stays, with "reworded"
  s.ink(pmine);
  s.pencil('skeptic', 'question', 'What does `rota swap` do when two TAs run it for the same shift at the same moment?', { parent: swap });
  // She stopped here: `rota mine` has no example yet, and nothing is on the Hand off page.
  return s;
}
