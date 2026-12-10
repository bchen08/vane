/**
 * ANA — exemplary, submitted. A shared-fridge "what's about to go off" list for a 4-person flat.
 * All her own ink, some of it said aloud rather than typed; the skeptic once, the sketcher once; forks at stage 3
 * and prunes with a real reason; answers every agent question in full sentences.
 */
import { Script, ago, wire } from './dsl';

export function ana(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ana', ago(9, 19, 40));

  // ── Session 1 · nine days ago, evening — Notice + Frame ──
  s.stage(1);
  s.write('observation', 'Threw out a full bag of spinach on Sunday. Third week in a row something of mine has gone slimy at the back of the fridge.');
  s.write('observation', 'Nobody knows whose the half tub of hummus is, so nobody eats it and nobody bins it.');
  // She turns the mic on for the next two: said aloud, read back in the line, Enter.
  s.say('observation', 'We all shop on different days, Jo does a big shop on Monday and I just grab stuff on the way home, so nobody has the whole fridge in their head');
  s.write('observation', "We bought milk twice in one week because you can't see the open one behind Sam's meal prep boxes.");
  s.say('person', 'The four of us who share the one fridge');
  s.write('person', 'Mostly Jo. She does the big shop, so she loses the most food and gets the most annoyed about it.');

  s.stage(2);
  s.write('problem', 'In our flat, food goes off before anyone eats it because nobody can see what is in the fridge or how long it has left.');
  s.title('Fridge Watch — what is about to go off');
  s.write('today', 'Priya started a sticky note on the fridge door in September. It lasted about nine days.');
  s.write('today', 'Sniff test, plus a group chat message like "whose is the chicken??" that gets answered after it is too late.');
  s.write('signal', 'We count what goes in the food bin each Sunday. Right now it is around 6 things a week. I want it under 2.');
  s.write('signal', 'Nobody buys a second milk while there is one open.');

  // ── Session 2 · next day — Approaches ──
  s.nextDay(17);
  s.stage(3);
  const a1 = s.write('approach', 'Photo the receipt: after a shop you take one photo of the receipt and the app reads the items and guesses when each one goes off.');
  s.write('tradeoff', 'Least effort for whoever shopped, which matters because Jo will not type in 30 items.', { parent: a1 });
  const unpack = s.fork(3, 'Add as you unpack', 'Photo the receipt');
  const a2 = s.write('approach', 'Add as you unpack: when you put the shopping away you add only the things that can go off, and type the date printed on the pack.');
  s.write('tradeoff', 'It is a chore at exactly the moment you are tired and want to sit down. People will skip it for small shops.', { parent: a2 });
  s.write('tradeoff', 'The date is the real printed one, so the list can be trusted.', { parent: a2 });
  const receipt = s.branch('Photo the receipt');
  s.tip(receipt);
  s.write('tradeoff', 'Receipts say things like "TSCO BRT CHKN 2PK" and never have the use-by date, so every date would be a guess. Also Sam shops online and gets no paper receipt.', { parent: a1 });
  s.tip(unpack);
  s.wait(6);
  s.prune(receipt, 'The receipt does not have the use-by date on it, and that is the one thing we actually need. I would be building a guesser, and the flat would stop trusting the list the first time it was wrong about the chicken.');

  // ── Session 3 · six days ago — Shape ──
  s.nextDay(20, 2);
  s.stage(4);
  const f1 = s.write('feature', 'Add an item while unpacking: its name, whose it is, and the date printed on the pack.');
  s.write('done', 'Adding one item takes 3 taps plus typing the name, and under 15 seconds, timed on my phone.', { parent: f1 });
  s.write('done', 'If there is no printed date (veg, leftovers) you pick "about 3 days", "about a week" or "about 2 weeks" instead.', { parent: f1 });
  const f2 = s.write('feature', 'One shared list of everything in the fridge, sorted by what goes off soonest.');
  s.write('done', 'Anything with 2 days or less left is at the top with the days left written next to it ("1 day", "today").', { parent: f2 });
  s.write('done', "All four of us see the same list. Something I add shows on Jo's phone within 10 seconds.", { parent: f2 });
  const f3 = s.write('feature', 'Mark an item as eaten or binned so it leaves the list.');
  // Thinking aloud about Sunday, the mic still on: three lines said, one after another.
  const f4 = s.say('feature', 'Everyone gets a nudge on Sunday evening with whatever is going off that week so we can plan dinners around it');
  s.say('done', "One tap on an item marks it eaten, a long press marks it binned, and it is gone from everyone's list within 10 seconds", { parent: f3 });
  s.write('done', 'The nudge arrives at 6pm on Sunday and lists every item with 3 days or less left, with whose it is.', { parent: f4 });
  s.write('done', 'If nothing is going off that week, no nudge is sent.', { parent: f4 });
  s.say('cut', "It does not turn into a shopping list, that's a different app");

  // ── Session 4 · five days ago — holes poked, then Sketch ──
  s.nextDay(16);
  const [q1, q2, q3] = s.pencils('skeptic', [
    ['question', 'What happens when two people add the same carton of milk?', { parent: f1 }],
    ['question', "Who is allowed to mark someone else's food as eaten or binned?", { parent: f3 }],
    ['question', 'Would a notification really change what people cook on a Sunday?', { parent: f4 }],
  ]);
  s.ink(q2);
  s.write('answer', 'Anyone can. The whole point is that Sam can bin my slimy spinach without asking me first. The list shows who marked it, so if someone eats my leftovers at least I know who.', { parent: q2 });
  s.ink(q1);
  s.write('answer', 'Then there are two milks on the list, which is annoying but true to what a rushed flatmate would do. Whoever notices marks one as binned. I am not building duplicate detection for four people.', { parent: q1 });
  s.erase(q3);

  s.stage(5);
  s.screen('Fridge list', [
    ['heading', 'Our fridge'],
    ['tabs', 'Everything · Mine'],
    ['list', 'Items, soonest first — days left and whose'],
    ['text', 'Tap = eaten · hold = binned'],
    ['button', '+ Add while unpacking'],
  ], [f2, f3], { isStart: true });
  s.screen('Add an item', [
    ['heading', 'Add an item'],
    ['input', 'What is it?'],
    ['tabs', 'Whose: Ana · Jo · Sam · Priya · Shared'],
    ['input', 'Date on the pack'],
    ['tabs', 'No date? ~3 days · ~1 week · ~2 weeks'],
    ['button', 'Add'],
    ['button', 'Add and do another'],
  ], [f1]);
  const sk = s.pencil('sketcher', 'screen', 'Weekly notification', {
    wire: wire([
      ['heading', 'Going off this week'],
      ['list', 'Items expiring soon'],
      ['button', 'Open list'],
      ['button', 'Dismiss'],
    ]),
    shows: [f4],
  });
  s.ink(sk);
  s.edit(sk, {
    text: 'Sunday nudge',
    wire: wire([
      ['heading', 'Going off this week'],
      ['text', 'Sunday 6pm · 5 things, 2 of them yours'],
      ['list', 'Items with 3 days or less — days left and whose'],
      ['button', 'Open the fridge list'],
    ]),
  });

  // ── Session 5 · three days ago — Hand off ──
  s.nextDay(18, 2);
  s.stage(6);
  s.write('data', 'Item: name, owner (one of the four of us or "shared"), the date it goes off, whether that date was printed or estimated, who added it and when.');
  s.write('data', 'What happened to each item: eaten or binned, by whom, on what day. Kept so we can count the Sunday bin number.');
  s.write('rule', 'An item with an estimated date shows "about" in front of the days left, so nobody treats a guess like a use-by date.');
  s.write('rule', 'Items are never removed automatically. Something 5 days past its date stays at the top until a person marks it.');
  s.handoff('dryrun');
  const aq1 = s.agentAsks('How do the four flatmates end up on the same list — accounts, an invite link, or something else?', f2);
  const aq2 = s.agentAsks('The Sunday nudge goes out at 6pm. What should happen for a flatmate who has notifications turned off?', f4);
  const aq3 = s.agentAsks('Can an item be changed after it is added, for example to fix a mistyped date?', f1);
  s.wait(4);
  s.write('answer', 'One flat, one invite link. The first person makes the flat and gets a link, the other three open it and type their name. No passwords and no email. It is four people who share a kitchen.', { parent: aq1 });
  s.write('answer', 'Nothing extra happens. The same "going off this week" list is at the top of the fridge list whenever they next open it. I do not want the app emailing or texting anyone as a fallback.', { parent: aq2 });
  s.write('answer', 'Yes. Tapping the date or the name on the fridge list lets anyone fix it, and the item shows who last changed it. Changing the owner is allowed too, because things get given away.', { parent: aq3 });
  s.wait(9);
  s.submit();
  return s;
}
