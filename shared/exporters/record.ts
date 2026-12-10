/**
 * Grove → the full record: every event, the summary, and a readable RECORD.md for a person.
 * This bundle is the process record (it includes pencil and erased marks as history). It is not a spec.
 * It is also the only export that says how often help was asked for (the ladder, §4.7) and how the
 * defence went (§4.8): those are for the student and the instructor, never for a coding agent.
 */
import { HELPER } from '../names';
import type { Assignment, DefenceOutcome, FileMap, GroveEvent, ReadReason, ReadingWords, TreeState } from '../types';
import { decisions, defenceMarks, defencePlan, flagsFor, moveLabel, sessionsOf, summarize } from '../ledger';
import { ownWords as studentsWords } from '../reading';
import { KIND_LABELS, featureWords, kindLabel, projectDef } from '../stages';
import { givenCards } from '../view';

const STAGE_NAMES = ['', 'Notice', 'Frame', 'Approaches', 'Shape', 'Sketch', 'Hand off'];
const OUTCOMES: Record<DefenceOutcome, string> = {
  explained: 'Explained it', 'with-help': 'Explained it with help', 'could-not': 'Could not explain it',
};
const RUNGS = ['', 'openers were shown', 'a worked example was shown', 'a starting idea was asked for'];
const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`;
const WHOSE: Record<string, string> = {
  student: 'mine', reworded: 'AI proposed, I rewrote', ai: 'taken from the AI', given: 'given with the assignment',
};
const cell = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim();
const line = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').trim();
/** What one of the student's own sentences was about, in the order the reading shows them (§4.10). */
const WORDS: Record<ReadingWords['kind'], (about: string) => string> = {
  cut: (a) => `Cutting “${a}”`,
  regraft: (a) => `Bringing back “${a}”`,
  take: (a) => `Taking the starting idea “${a}”`,
  answer: (a) => `Asked by the coding agent “${a}”`,
};
const READ: Record<ReadReason, string> = {
  flag: 'its record has something to look at, which ends in a question below',
  draw: 'it was drawn at random — every handed-in sheet has the same chance of the draw, and being drawn says nothing about the sheet',
};

/** `o.read` — why this sheet is on its class's read list (§4.10); null or left out when it is not, or is not handed in. */
export function recordFiles(s: TreeState, events: GroveEvent[], assignment?: Assignment, o?: { read?: ReadReason | null }): FileMap {
  const evs = [...(events ?? [])].sort((a, b) => a.seq - b.seq);
  const summary = summarize(s, evs, { voice: 'student' });
  const flags = flagsFor(s, evs, assignment?.settings);
  const ledger = decisions(s);
  const read = o?.read ?? null;
  const plan = defencePlan(s, evs, assignment?.settings, { drawn: read === 'draw' });
  const words = studentsWords(s);
  const pasted = ledger.filter((d) => d.pasted).length;
  const prompts = [...plan.ask, ...plan.more];
  const marks = defenceMarks(s);
  const asks = s.help ?? [];
  const sessions = sessionsOf(evs);
  const headHash = evs.length ? evs[evs.length - 1].hash : (s.headHash ?? '');
  const project = s.project ?? 'app';
  const given = givenCards(s);
  const projectName = projectDef(project).name;
  const fMany = featureWords(project).many;
  // Where a project calls its lines something of its own (a coding problem's step, case, "should give"),
  // the ledger names a decision the way the page does; elsewhere it keeps the kind as it is stored.
  const ownWords = !!projectDef(project).words;
  const decisionKind = (kind: string): string => (ownWords && kind in KIND_LABELS ? kindLabel(kind as keyof typeof KIND_LABELS, project) : kind);

  const md: string[] = [`# Record — ${s.title || 'Untitled'}`, '', summary.sentence, ''];
  if (assignment) md.push(`Assignment: ${assignment.title} (${assignment.courseTitle})`, '');
  md.push(
    `- Project type: ${projectName.charAt(0).toLowerCase()}${projectName.slice(1)}`,
    ...(given.length ? [`- Given with the assignment: ${given.length} mark${given.length === 1 ? '' : 's'} (printed on the sheet; not counted as decisions)`] : []),
    `- Decisions: ${summary.total} (own ${summary.own}, reworded from the AI ${summary.reworded}, taken from the AI as written ${summary.takenFromAi})`,
    ...(summary.takenFromAi > 0 ? [`- Taken as written, by what ${HELPER.the} did: sketched from their ${fMany} ${summary.taken.sketched}, starting ideas ${summary.taken.started}, other pencil marks ${summary.taken.other}`] : []),
    ...(summary.spoken > 0 ? [`- Said aloud rather than typed: ${summary.spoken} mark${summary.spoken === 1 ? '' : 's'} on the living line (the student's own words; they count exactly as typed ones do)`] : []),
    `- ${HELPER.The}: ${summary.pencilOffered} offered, ${summary.pencilInked} inked, ${summary.pencilErased} rubbed out, ${summary.pencilLeft} left in pencil`,
    `- The skeptic: asked ${times(summary.skeptic.asked)}; ${summary.skeptic.pencilled} question${summary.skeptic.pencilled === 1 ? '' : 's'} pencilled, ${summary.skeptic.inked} kept in ink, ${summary.skeptic.answered} answered`,
    `- Help asked for: openers ${times(summary.help.questions)}, a worked example ${times(summary.help.examples)}, a starting idea ${times(summary.help.starts)}`,
    `- The defence: ${summary.defence.asked} prompt${summary.defence.asked === 1 ? '' : 's'} marked (explained ${summary.defence.explained}, explained with help ${summary.defence.withHelp}, could not explain ${summary.defence.couldNot})`,
    `- Approaches dropped: ${summary.approachesDropped} (${summary.droppedWithReasons} with a reason); regrafts: ${summary.regrafts}`,
    `- The coding agent's questions: ${summary.agentQuestions} asked, ${summary.agentAnswered} answered`,
    `- Time: about ${summary.activeMinutes} active minute${summary.activeMinutes === 1 ? '' : 's'} over ${summary.sessions} session${summary.sessions === 1 ? '' : 's'}`,
    ...(pasted > 0 ? [`- Long marks that arrived in one piece: ${pasted} (pasted text counts the same as typed text)`] : []),
    `- Submitted: ${s.submitted ? s.submitted.at : 'not yet'}`,
    ...(read ? [`- To be read closely: yes — ${READ[read]}`] : []),
    `- Help from outside Grove, in the student's words at hand-in: ${s.submitted?.note?.trim() ? `“${line(s.submitted.note)}”` : 'nothing was written'} (Grove records only its own agent; this line is never scored)`, '',
  );

  // The sentences the agent is never allowed to draft, exactly as written, in the order they were written.
  md.push('## In the student\'s words', '', 'Every reason for a cut, a regraft or taking a starting idea, and every answer to the coding agent — as written.', '');
  if (words.length === 0) md.push('None yet.', '');
  else {
    for (const w of words) md.push(`- ${WORDS[w.kind](line(w.about))} (step ${w.seq}): ${w.text ? `“${line(w.text)}”` : '(no reason given)'}`);
    md.push('');
  }

  md.push('## Flags', '', 'Flags are prompts for a conversation, never verdicts. One to look at ends in a question to ask in person, never in a mark.', '');
  if (flags.length === 0) md.push('None.', '');
  else {
    for (const f of flags) {
      md.push(`- **${f.label}** (${f.severity === 'look' ? 'worth a look' : 'note'}${f.seq ? `, step ${f.seq}` : ''}) — ${f.detail}`);
      if (f.severity === 'look' && f.ask) md.push(`  - To ask: ${f.ask}`);
    }
    md.push('');
  }

  if (given.length) {
    md.push('## Given with the assignment', '', 'These marks came printed on the sheet. They are locked, they are on every branch, and they are not the student\'s decisions.', '');
    for (const c of given) md.push(`- ${STAGE_NAMES[c.stage] ?? ''} · ${kindLabel(c.kind, project)}: ${cell(c.text)}`);
    md.push('');
  }

  // "Reason" is the reason for a cut or a regraft — and, for a starting idea, why the student took it.
  md.push('## Ledger', '', `| Step | When | Stage | Decision | Whose | What ${HELPER.the} did | Text | Reason |`, '|---:|---|---|---|---|---|---|---|');
  for (const d of ledger) {
    md.push(`| ${d.seq} | ${cell(d.at)} | ${d.stage} ${STAGE_NAMES[d.stage] ?? ''} | ${decisionKind(d.kind)} | ${WHOSE[d.whose] ?? d.whose} | ${cell(moveLabel(d, 'student', project))} | ${cell(d.text)} | ${cell(d.reason ?? d.inkReason ?? '')} |`);
  }
  if (ledger.length === 0) md.push('| | | | | | | No decisions on the page yet. | |');
  md.push('');

  // The ladder of help: how often each rung was asked, then every ask. Nothing a rung showed is a mark;
  // only the asking is on record.
  md.push('## The ladder of help', '', 'How often help was asked for, rung by rung. Asking is recorded; it does not lower a grade.', '');
  md.push(
    `- Rung 1 · ${RUNGS[1]}: ${times(summary.help.questions)}`,
    `- Rung 2 · ${RUNGS[2]}: ${times(summary.help.examples)}`,
    `- Rung 3 · ${RUNGS[3]}: ${times(summary.help.starts)}`
      + (summary.help.starts > 0
        ? ` (${summary.help.startsBeforeOwn} before the student had a mark of that kind of their own; ${summary.help.startsInked} in ink on the living line; ${summary.help.startsFollowed} then built on in the student's own hand)`
        : ''),
    '',
  );
  if (asks.length > 0) {
    md.push('| Step | When | Page | Line | Rung | Had one of their own already |', '|---:|---|---|---|---|---|');
    for (const a of asks) {
      md.push(`| ${a.seq} | ${cell(a.at)} | ${a.stage} ${STAGE_NAMES[a.stage] ?? ''} | ${cell(kindLabel(a.kind, project))} | ${a.rung} · ${RUNGS[a.rung] ?? ''} | ${a.hadOwn ? 'yes' : 'no'} |`);
    }
    md.push('');
  }

  md.push('## Defence prompts', '', 'Questions to ask aloud, built from this record:', '');
  if (prompts.length === 0) md.push('None yet: nothing is in ink.', '');
  else {
    prompts.forEach((p, i) => md.push(`${i + 1}. ${p}`));
    md.push('', plan.more.length === 0
      ? 'All of them are to be asked.'
      : `To be asked: the first ${plan.ask.length === 1 ? 'one' : plan.ask.length}. The rest are there if the conversation wants them.`, '');
    md.push('Every sheet is asked one. A sheet to be read closely — one with something to look at, or one drawn at random — is asked three.', '');
  }

  // How it went, in person. The instructor's judgement, recorded by the instructor — the latest mark per prompt.
  md.push('## The defence', '', 'How each prompt went when it was asked in person. This is the instructor\'s judgement, recorded by the instructor.', '');
  if (marks.length === 0) md.push('Nothing has been recorded.', '');
  else {
    marks.forEach((m, i) => {
      const earlier = (s.defence ?? []).filter((x) => x.prompt === m.prompt).length - 1;
      md.push(
        `${i + 1}. ${cell(m.prompt)}`,
        `   - Outcome: ${OUTCOMES[m.outcome] ?? m.outcome}`,
        ...(m.note && m.note.trim() ? [`   - Note: ${cell(m.note)}`] : []),
        `   - Marked: ${cell(m.at)} (step ${m.seq})${earlier > 0 ? `; marked ${times(earlier)} before, and this is the latest` : ''}`,
      );
    });
    md.push('');
  }

  md.push('## Sessions', '');
  if (sessions.length === 0) md.push('None.', '');
  else { sessions.forEach((x, i) => md.push(`${i + 1}. ${x.startAt} → ${x.endAt} · steps ${x.startSeq}–${x.endSeq} · ${x.minutes} min`)); md.push(''); }

  md.push(
    '## The chain', '',
    `- Events: ${evs.length}`,
    `- Head hash: \`${headHash || '(none)'}\``,
    ...(s.submitted ? [`- Hash at hand-in (step ${s.submitted.seq}): \`${s.submitted.headHash}\``] : []), '',
    'To verify, walk `events.jsonl` in order. For each event:', '',
    '```',
    'hash = sha256(prev + "\\n" + canonicalJson({treeId,seq,at,actor,body}))',
    '```', '',
    '`canonicalJson` sorts object keys recursively and uses no whitespace. `prev` is the previous event\'s `hash` (the empty string for step 1), `seq` counts from 1 with no gaps, and the last `hash` must equal the head hash above. If any event was changed after the fact, every hash from that step on stops matching.', '',
  );

  return {
    'record/events.jsonl': evs.map((e) => JSON.stringify(e)).join('\n') + (evs.length ? '\n' : ''),
    'record/summary.json': JSON.stringify({
      treeId: s.treeId, title: s.title, project, headHash, eventCount: evs.length,
      submitted: s.submitted ?? null, summary, flags, sessions, defencePrompts: prompts, decisions: ledger,
      defencePlan: plan, defenceMarks: marks, helpAsks: asks, ownWords: words, read,
      given: given.map((c) => ({ cardId: c.id, stage: c.stage, kind: c.kind, text: c.text })),
    }, null, 2) + '\n',
    'record/RECORD.md': md.join('\n'),
  };
}
