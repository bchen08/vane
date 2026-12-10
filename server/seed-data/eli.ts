/**
 * ELI — started yesterday. Stage 1–2 only, two things said aloud. The office-hours queue.
 */
import { Script, ago } from './dsl';

export function eli(assignmentId: string, studentId: string): Script {
  const s = Script.plant(assignmentId, studentId, 'eli', ago(1, 16, 30));

  s.stage(1);
  s.write('observation', 'Waited 50 minutes outside the TA room on Tuesday and office hours ended when I was next. Nobody told the line.');
  s.say('observation', 'Theres no list or anything, people just stand in the hallway and you kind of remember who was there before you');
  s.say('observation', 'Some people have like a 30 second question and theyre stuck behind someone debugging their whole project');
  s.write('person', 'People in CS 106 who go to office hours the two days before a deadline. That is when the line is 15 deep.');
  s.write('observation', 'You cannot leave to get food or you lose your place, so everyone just sits on the floor.');

  s.stage(2);
  s.write('problem', 'When you join the office hours line you have no idea if you will be seen before it ends.');
  s.write('today', 'I ask the person in front how long they have been there and guess.');
  return s;
}
