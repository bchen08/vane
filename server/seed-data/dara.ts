/**
 * DARA — entirely by hand (no AI events at all), submitted, complete and solid.
 * Which washer is free in the basement laundry room. Shows every stage can be done without the pencil.
 */
import { Script, ago } from './dsl';

export function dara(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'dara', ago(8, 7, 50));

  // ── Session 1 · eight days ago, before class — Notice + Frame ──
  s.stage(1);
  s.write('observation', 'Carried my basket down six floors on Saturday and all 4 washers were running. Carried it back up. Did that twice.');
  s.write('observation', 'Two of the "running" washers had actually finished. The clothes were just sitting in them and nobody came.');
  s.write('observation', 'Someone took my wet clothes out and left them on top of the dryer. I was 12 minutes late because I had no idea the cycle was 38 minutes, not 45.');
  s.write('observation', 'There is a whiteboard down there for writing your room number. The pen has been dry since October.');
  s.write('person', 'The 60 or so people in Hale House who share 4 washers and 3 dryers in the basement.');
  s.write('person', 'Especially anyone on floors 4 to 6. The lift is slow, so a wasted trip costs about ten minutes.');

  s.stage(2);
  s.write('problem', 'From your room you cannot tell whether a machine is free, and people do not know when their own load is done, so finished loads block machines.');
  s.title('Hale House laundry board');
  s.write('today', 'Walk down and look. If everything is taken, guess a time and come back.');
  s.write('today', 'Set a phone timer when you start a load, if you remember, using a cycle length you are guessing.');
  s.write('signal', 'Fewer wasted trips. I will ask 10 people on my floor how many times they went down and came back with a full basket this week, before and after.');
  s.write('signal', 'A finished load is collected within 10 minutes, most of the time.');

  // ── Session 2 · next morning — Approaches ──
  s.nextDay(8);
  s.stage(3);
  const a1 = s.write('approach', 'People check in: when you start a load you tap which machine and which cycle on your phone, and everyone can see a board of what is in use and when it finishes.');
  s.write('tradeoff', 'Only works if people actually tap. If a third of loads are not checked in the board is lying.', { parent: a1 });
  s.write('tradeoff', 'Needs nothing installed, so I could put it up this week with a sign on the wall.', { parent: a1 });
  const sensors = s.fork(3, 'Sensors on the machines', 'Tap when you start');
  const a2 = s.write('approach', 'A smart plug on each machine that measures power, so the board knows by itself when a machine is running and when it stops.');
  s.write('tradeoff', 'Always accurate, and nobody has to do anything.', { parent: a2 });
  s.write('tradeoff', '7 plugs at about 15 each, plus I do not own the machines or the sockets.', { parent: a2 });
  s.wait(7);
  s.prune(sensors, 'I cannot install anything on the machines. The building owns them, and it took facilities three weeks to fix a dryer door. Anything that needs their permission will not exist by the end of term.');

  // ── Session 3 · five days ago — Shape ──
  s.nextDay(7, 2);
  s.stage(4);
  const f1 = s.write('feature', 'Start a load: pick the machine and the cycle, and a countdown starts.');
  s.write('done', 'Starting a load is 2 taps from the board: the machine, then the cycle.', { parent: f1 });
  const d12 = s.write('done', 'Cycle lengths are the real ones I timed: wash 38 min, heavy wash 52 min, dry 45 min.', { parent: f1 });
  const f2 = s.write('feature', 'The board: all 7 machines, each one free, running with minutes left, or finished and waiting.');
  s.write('done', 'The board loads without signing in and shows all 4 washers and 3 dryers on one phone screen without scrolling.', { parent: f2 });
  s.write('done', 'Minutes left are right to within 1 minute of the machine’s own display.', { parent: f2 });
  const f3 = s.write('feature', 'Tell me when my load is nearly done and when it is done.');
  s.write('done', 'I get one notification 5 minutes before the end and one at the end. No others.', { parent: f3 });
  const f4 = s.write('feature', 'Someone waiting can nudge the owner of a finished load.');
  s.write('done', 'The nudge button only appears once a load has been finished for 10 minutes.', { parent: f4 });
  s.write('done', 'The owner gets "someone is waiting for washer 3". It does not say who, and it can be sent once per load.', { parent: f4 });
  s.write('cut', 'No reserving a machine ahead of time. People would reserve and not show up, which is the same problem with extra steps.');
  s.write('cut', 'Nothing about paying. The machines take the laundry card and that works fine.');
  s.edit(d12, { text: 'Cycle lengths are the real ones I timed with a stopwatch: wash 38 min, heavy wash 52 min, dry 45 min. They can be changed in one place if the machines are replaced.' });

  // ── Session 4 · four days ago, lunch — Sketch ──
  s.nextDay(12);
  s.stage(5);
  s.screen('The board', [
    ['heading', 'Hale House laundry'],
    ['list', 'Washers 1–4: free · 12 min left · finished 4 min ago'],
    ['list', 'Dryers 1–3: free · 31 min left'],
    ['text', 'Tap a free machine to start a load'],
    ['button', 'Someone is waiting (on loads finished 10+ min)'],
  ], [f2, f4], { isStart: true });
  s.screen('Start a load', [
    ['heading', 'Washer 2'],
    ['tabs', 'Wash 38 min · Heavy 52 min'],
    ['input', 'Your room number'],
    ['toggle', 'Tell me 5 min before and when it is done'],
    ['button', 'Start'],
  ], [f1, f3]);
  const mine = s.screen('Your load', [
    ['heading', 'Washer 2 — 14 min left'],
    ['text', 'Done at 12:46'],
    ['button', 'I have collected it'],
  ], [f3]);
  s.edit(mine, {
    wire: {
      device: 'phone',
      els: [
        { id: 'e1', type: 'heading', label: 'Washer 2 — 14 min left' },
        { id: 'e2', type: 'text', label: 'Done at 12:46' },
        { id: 'e3', type: 'text', label: 'Someone is waiting (shown after a nudge)' },
        { id: 'e4', type: 'button', label: 'I have collected it' },
        { id: 'e5', type: 'button', label: 'Started the wrong machine — cancel' },
      ],
    },
    shows: [f3, f4],
  });

  // ── Session 5 · two days ago — Hand off ──
  s.nextDay(8, 2);
  s.stage(6);
  s.write('data', 'Machine: number, washer or dryer, and its cycle lengths in minutes.');
  s.write('data', 'Load: which machine, which cycle, room number, when it started, when it was collected, whether a nudge was sent.');
  s.write('rule', 'A machine goes back to free when the owner taps "collected", or 30 minutes after the cycle ends if they never do.');
  s.write('rule', 'Room numbers are shown to nobody. The board says "finished 4 min ago", not whose it is.');
  s.handoff('dryrun');
  const q1 = s.agentAsks('What should happen if someone starts a load on a machine the board already shows as running?', f1);
  const q2 = s.agentAsks('How does a person receive notifications if the board needs no sign-in?', f3);
  s.wait(5);
  s.write('answer', 'Let them, after asking "Washer 2 shows 12 min left — replace it?". The board is only as good as what people tap, so the person standing at the machine is more likely to be right than the countdown.', { parent: q1 });
  s.write('answer', 'Looking at the board needs no sign-in. Starting a load asks for your room number and for permission to notify on that phone, and that is the only identity there is. If they say no to notifications the load still runs on the board.', { parent: q2 });
  s.wait(6);
  s.submit();
  return s;
}
