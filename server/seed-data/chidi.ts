/**
 * CHIDI — in progress at stage 4, tangled but thoughtful. Who-writes-which-section for a joint lab report.
 * Three alternatives at the stage-3 fork; prunes two, regrafts one two days later after talking to his
 * lab partner, then prunes the first survivor. One large pasted mark; the Frame page said aloud; two of the
 * skeptic's questions still in pencil.
 */
import { Script, ago, hoursAgo } from './dsl';

export function chidi(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'chidi', ago(7, 21, 5));

  // ── Session 1 · a week ago — Notice + Frame ──
  s.stage(1);
  s.write('observation', 'Every Thursday night me and Wen are both in the lab report doc at 11pm and something is missing. Last week it was the uncertainty table. The week before we both wrote the discussion.');
  s.write('observation',
    'From our chat last Thursday, 23:12 — Wen: "did you do the uncertainty table" / me: "i thought you were doing that, i did the discussion" / Wen: "i ALSO did the discussion" / me: "ok so we have two discussions and no table" / Wen: "it is due at 9" / me: "i know when it is due". I scrolled up and it is basically the same conversation as two weeks before, just with the methods section instead of the table.',
    { pasted: true });
  s.write('observation', 'We split the sections out loud walking out of the lab on Tuesday and neither of us writes it down.');
  s.write('person', 'Lab partners in PHYS 201 who hand in one joint report a week. Me and Wen, and the pair at the next bench say the same thing happens to them.');

  s.stage(2);
  s.write('problem', 'Two people writing one lab report each believe the other one is doing a section, and they find out the night it is due.');
  s.title('Whose section is it');
  // Said aloud, then the last one tidied by hand once it was on the page.
  s.say('today', 'Right now we just say it out loud on Tuesday, like you do methods I do results, and by Thursday I dont remember what I said');
  const sig = s.say('signal', "I'd know it was better if we stopped having the 11pm conversation, nothing missing and nothing doubled when we open the doc on Thursday");
  s.edit(sig, { text: 'On Thursday at 9pm every section has exactly one name on it and has text in it. Zero doubled, zero empty, four weeks running.' });

  // ── Session 2 · six days ago — three ways to go at it ──
  s.nextDay(19);
  s.stage(3);
  const aList = s.write('approach', 'A checklist for each report: one line per section, you put your name on the lines you are taking before you leave the lab.');
  s.write('tradeoff', 'It is one more place to look. We already have the doc, the chat and the lab manual open.', { parent: aList });
  const bot = s.fork(3, 'Evening chat bot', 'Claim-a-section checklist');
  const aBot = s.write('approach', 'A bot in our chat that asks each of us every evening which sections we have done and posts what is still unclaimed.');
  s.write('tradeoff', 'It lives where we already talk, so nothing new to open. But it only knows what we tell it.', { parent: aBot });
  const tmpl = s.fork(3, 'Locked template', 'Evening chat bot');
  const aTmpl = s.write('approach', 'The report doc itself: every section heading has an owner, and only the owner can type under it.');
  s.write('tradeoff', 'Hard to get wrong, because the claim and the writing are the same place.', { parent: aTmpl });
  s.write('tradeoff', 'If the TA changes the template I have to set the sections up again that week.', { parent: aTmpl });
  s.wait(5);
  s.prune(bot, 'A bot that asks every evening is nagging. We would both mute it inside a week, and a muted bot is the same as no bot.');

  // ── Session 3 · five days ago — cuts the template, starts shaping the checklist ──
  s.nextDay(22);
  s.prune(tmpl, 'Our TA gives out a slightly different template each week, so I would be rebuilding the locked sections every Tuesday.');
  s.stage(4);
  const fOld = s.write('feature', "A checklist for this week's report with one line per section.");
  s.write('done', 'Each of the 6 sections (aim, method, results, uncertainty, discussion, conclusion) has exactly one name next to it before we leave the lab on Tuesday.', { parent: fOld });

  // ── Session 4 · three days ago — changes his mind ──
  s.nextDay(18, 2);
  s.regraft(tmpl, 'talked to my lab partner — Wen says the template barely changes, only the results section does, and locking sections is the only thing here that would actually have stopped us both writing the discussion last week.');
  s.tip(tmpl);
  s.wait(3);
  s.prune(s.branch('Claim-a-section checklist'), 'A checklist still depends on us remembering to tick it, which is the exact thing we fail at. The doc is where we already are at 11pm.');
  s.stage(4);
  const f1 = s.write('feature', "Each section heading in the report doc carries one owner's name, picked on Tuesday before we leave the lab.");
  s.write('done', 'All 6 sections have exactly one owner. Until they do, the top of the doc says how many are unclaimed ("2 sections unclaimed").', { parent: f1 });
  const f2 = s.write('feature', 'Only the owner can type in a section. The other person can leave comments on it.');
  s.write('done', "If I try to type in Wen's section nothing is entered and it tells me it is hers.", { parent: f2 });

  // ── Session 5 · a few hours ago — still going ──
  s.jump(hoursAgo(5));
  const f3 = s.write('feature', 'Swap: hand a section to your partner, and they have to accept before it moves.');
  const [q1, q2, q3] = s.pencils('skeptic', [
    ['question', 'What happens at 11pm if the owner of a section is asleep and it is still empty?', { parent: f2 }],
    ['question', 'What if the TA adds or renames a section that week?', { parent: f1 }],
    ['question', 'What if a swap is offered and never accepted?', { parent: f3 }],
  ]);
  s.ink(q1);
  s.write('answer', 'Then the other person can take it over, but only after 8pm on Thursday, and the doc records that it was taken over. I do not want the lock to be the reason we hand in an empty section.', { parent: q1 });
  void q2; void q3; // still in pencil — he has not decided if they are worth answering
  return s;
}
