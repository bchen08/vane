/**
 * ANA on the practice sheet — whose turn it is to water the plants. Handed in, one sitting of about half an hour.
 *
 * The sheet that shows what a record looks like when a student used both of the things the practice sheet is
 * there to try (seed-data/practice.ts): the mic and the agent.
 *   · eight marks said aloud instead of typed — two things noticed, the signal, a "done when", what is left
 *     out, what the app remembers, and two answers. They are hers like the rest: no tick, counted as her own;
 *   · the skeptic on the Frame page: one question inked and answered, one rubbed out;
 *   · two ways on the Approaches page — her own, then "Nothing new" beside it — each with its cost, and the
 *     second cut with a reason;
 *   · a starting idea on the features line, asked for after two features of her own, inked with a real
 *     sentence and followed through with a "done when" in her own hand;
 *   · one screen of her own, then the sketcher: one screen inked as it was drawn, one renamed first (so a
 *     tick with "reworded" is on the sheet too);
 *   · a dry run, both of the coding agent's questions answered in a sentence.
 * Every check is met and nothing on the record raises a question.
 */
import { Script, ago, wire } from './dsl';
import { PRACTICE } from './practice';

export function ana5(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ana5', ago(1, 16, 10));

  // ── Notice — who it happens to came with the sheet; what she noticed is said into the lines ──
  s.stage(1);
  s.say('observation', 'The fern in the hallway was watered twice last Sunday, once by me and once by Jo, and the soil was still wet on Wednesday.');
  s.title('Whose turn to water');
  s.say('observation', 'Nobody touched the two plants on the bathroom shelf for three weeks. Each of us thought they were someone else’s.');
  s.write('observation', 'There is a cleaning rota on the fridge, but the plants were never put on it.');

  // ── Frame — the problem came with the sheet ──
  s.stage(2);
  const today = s.write('today', 'Whoever notices a drooping plant waters it, and says so in the flat group chat if they remember to.');
  const signal = s.say('signal', 'A month in which every plant is watered when it is due and nobody has to ask in the chat who did it.');
  const [qGap, qChat] = s.pencils('skeptic', [
    ['question', 'Is “when it is due” the same day for all eleven plants, or does each plant have its own?', { parent: signal }],
    ['question', 'How many of the four flatmates read the group chat on the day a message is sent?', { parent: today }],
  ]);
  s.ink(qGap);
  const gaps = s.say('answer', 'Each has its own. The two ferns want water twice a week and the cactus about once a month, and that is exactly what we keep getting wrong.', { parent: qGap });
  s.erase(qChat);

  // ── Approaches — her own way, then "Nothing new" beside it; one is cut ──
  s.stage(3);
  const app = s.write('approach', 'A small web app that everyone opens on their phone: it shows whose turn it is this week and passes the turn on by itself.');
  s.write('tradeoff', 'All four of us have to open it. If one of us stops looking, their week is a week nobody waters.', { parent: app });
  const nothingNew = s.fork(3, 'Nothing new', 'A small web app');
  const chart = s.write('approach', 'Without building anything new: a paper chart on the fridge with our four names and a peg that moves to the next name every Sunday.');
  s.write('tradeoff', 'It cannot remind anyone, and it has one rhythm for every plant: the cactus would be drowned and the ferns left dry.', { parent: chart });
  s.wait(2);
  s.tip(s.branch('A small web app'));
  s.prune(nothingNew, 'A peg on the fridge cannot tell a fern from a cactus. The plants need different gaps, and that is the thing we keep getting wrong.');

  // ── Shape — two features of her own, then a start she can say why she is taking ──
  s.stage(4);
  const turn = s.write('feature', 'Show whose turn it is this week, on one screen, for everyone in the flat.');
  s.say('done', 'Anyone who opens it sees one name and the day the turn ends, without tapping anything.', { parent: turn });
  const tickOff = s.write('feature', 'Tick off a plant when it is watered, so the others can see it is done.');
  s.write('done', 'A ticked plant shows who watered it and when, and moves to the bottom of the list.', { parent: tickOff });
  s.stuck('feature');
  const ownGap = s.start('feature', 'Give each plant its own gap between waterings, so the list only shows the plants that are due.', gaps);
  s.take(ownGap, 'This is what the paper chart could not do, and it is why the ferns and the cactus keep going wrong.');
  s.write('done', 'A plant watered today is off the list until its own gap has passed: three days for a fern, four weeks for the cactus.', { parent: ownGap });
  s.say('cut', 'No photos of the plants and no advice on how to look after them.');

  // ── Sketch — one screen of her own, then the sketcher for the two features no screen shows ──
  s.stage(5);
  s.screen('This week', [
    ['heading', 'This week: Ana'],
    ['text', 'Your turn ends on Sunday'],
    ['list', 'Plants due today'],
    ['button', 'Watered'],
  ], [turn], { isStart: true });
  const [pList, pPlant] = s.pencils('sketcher', [
    ['screen', 'Plants due', {
      wire: wire([['heading', 'Due today'], ['list', 'Plants that need water'], ['toggle', 'Watered'], ['text', 'Watered by Jo on Tuesday']]),
      shows: [tickOff],
    }],
    ['screen', 'Plant settings', {
      wire: wire([['heading', 'Hallway fern'], ['input', 'Name'], ['input', 'Water every … days'], ['button', 'Save']]),
      shows: [ownGap],
    }],
  ]);
  s.ink(pList, 820);
  s.edit(pPlant, { text: 'A plant and its gap' });
  s.ink(pPlant, 940);

  // ── Hand off — what it remembers, a rule, the dry run, her answers ──
  s.stage(6);
  s.say('data', 'The four of us by name, and whose turn it is this week.');
  s.write('data', 'Each plant: its name, where it stands, its gap in days, and who last watered it and when.');
  s.write('rule', 'The turn passes to the next name on Sunday night, whether or not everything was watered.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Is this a web app, a phone app, or both?');
  const q2 = s.agentAsks('What should “Tick off a plant when it is watered, so the others can see it is done.” do when that plant was already ticked today?', tickOff);
  s.write('answer', 'A web app, opened on a phone. Nobody in the flat wants to install anything.', { parent: q1 });
  s.say('answer', 'It stays ticked under the first name, and tells the second person it was already done.', { parent: q2 });
  s.wait(2);
  s.submit();
  return s;
}
