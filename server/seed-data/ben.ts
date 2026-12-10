/**
 * BEN — talks his way through it and stops early, submitted anyway. A study-room finder for the library.
 * Nearly every line said aloud, quickly — his own words, so they count as his own. What is thin is the
 * follow-through: prunes with one word (→ thin-prune); rubs out every skeptic question; inks three sketched
 * screens in one burst without changing one (→ fast-ink); answers the agent with "yes" and "idk either"
 * (→ thin-answer) and leaves one open. Fails several checks.
 */
import { Script, ago, wire } from './dsl';

export function ben(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'ben', ago(4, 22, 15));

  // ── Session 1 · four days ago, late — Notice + Frame, the mic on the whole time ──
  s.stage(1);
  s.say('observation', 'Every time me and my group try to get a study room in the library theyre all taken');
  s.say('observation', 'The booking site says a room is free and then someone is in there anyway');
  s.say('observation', 'The booking site is really bad on a phone');
  s.say('observation', 'We end up walking around all three floors');
  s.say('person', 'Me and my group, and anyone else who needs a room to work in together');

  s.stage(2);
  s.title('study room finder');
  s.say('problem', 'You cant tell which rooms are actually empty right now');
  s.say('today', 'Right now we just walk around or someone goes early and sits in one to hold it');
  s.say('signal', 'It would be better if we found a room faster I guess');

  // ── Session 2 · next night — Approaches + Shape ──
  s.nextDay(23);
  s.stage(3);
  s.write('approach', 'use the booking site data to show which rooms are free');
  s.fork(3, 'QR codes on the doors', 'Booking site data');
  const qr = s.say('approach', 'Put a QR code on every door and you scan it when you go in and when you leave so the app actually knows');
  s.say('tradeoff', 'Only bad thing is people might forget to scan out', { parent: qr });
  s.prune(s.branch('Booking site data'), 'worse');

  s.stage(4);
  const fav = s.write('feature', 'save your favourite rooms');
  const fList = s.say('feature', 'You open it and theres a list of rooms and which ones are free');
  const fScan = s.say('feature', 'You scan the QR on the door when you go in and again when you leave');
  s.say('done', 'A room shows as free like a minute after someone scans out', { parent: fList });
  s.say('done', 'Scanning the door makes the room show as taken', { parent: fScan });
  const qs = s.pencils('skeptic', [
    ['question', 'What stops someone scanning in and then leaving for three hours?', { parent: fScan }],
    ['question', 'How does the list know a room is free if nobody scanned out?', { parent: fList }],
    ['question', 'Does the library allow stickers on the doors?', { parent: fScan }],
  ]);
  s.erase(qs[0]);
  s.erase(qs[1], 4);
  s.erase(qs[2], 3);

  // ── Session 3 · last night — Sketch, Hand off, hand in ──
  s.nextDay(21, 2);
  s.stage(5);
  s.write('note', 'need a list screen and a scan screen', { stage: 5 });
  // He asks the sketcher twice and inks all three screens in one go, as drawn.
  const scr = s.pencils('sketcher', [
    ['screen', 'Rooms', {
      wire: wire([
        ['heading', 'Study rooms'],
        ['tabs', 'Floor 1 · Floor 2 · Floor 3'],
        ['list', 'Rooms — free or in use'],
        ['button', 'Scan a door'],
      ]),
      shows: [fList],
      isStart: true,
    }],
    ['screen', 'Scan', {
      wire: wire([
        ['heading', 'Scan the door code'],
        ['image', 'Camera view'],
        ['text', 'Room 2.14 — checked in'],
        ['button', 'Check out'],
      ]),
      shows: [fScan],
    }],
  ]);
  const [scrFav] = s.pencils('sketcher', [
    ['screen', 'Favourites', {
      wire: wire([
        ['heading', 'Your rooms'],
        ['list', 'Saved rooms — free or in use'],
        ['button', 'Save this room'],
      ]),
      shows: [fav],
    }],
  ]);
  s.ink(scr[0], 668);
  s.ink(scr[1], 629, 2.5);
  s.ink(scrFav, 611, 2.2);

  s.stage(6);
  s.write('data', 'rooms and if they are free or not');
  s.handoff('dryrun');
  const q1 = s.agentAsks('Is a check-in tied to a signed-in student, or can anyone scan a door anonymously?', fScan);
  const q2 = s.agentAsks('What should happen to a room when someone checks in and never checks out?', fList);
  s.agentAsks('"Save your favourite rooms" has no done-when. Where do favourites appear?', fav);
  s.write('answer', 'yes', { parent: q1 });
  s.write('answer', 'idk either', { parent: q2 });
  s.wait(2);
  s.submit();
  return s;
}
