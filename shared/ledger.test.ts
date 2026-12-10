import { describe, it, expect } from 'vitest';
import type { Branch, Card, GroveEvent, GroveEventBody, TreeState } from './types';
import {
  callOrder, decisions, defenceMarks, defencePlan, defencePrompts, defenceSuggested, flagsFor, moveLabel, moveOf,
  sessionsOf, sumHelp, summarize,
} from './ledger';
import { compileSpec, specHash, specMarkdown } from './spec';
import { wireToSvg } from './wire';
import { exportFiles } from './exporters/index';

const T0 = Date.parse('2026-12-01T10:00:00.000Z');
const at = (seq: number) => new Date(T0 + seq * 60_000).toISOString();

function branch(id: string, parentId: string | null, fromStage: Branch['fromStage'], name: string, pruned?: { reason: string; seq: number }): Branch {
  return {
    id, parentId, fromStage, name, status: pruned ? 'pruned' : 'living',
    pruneReason: pruned?.reason, prunedSeq: pruned?.seq, prunedAt: pruned ? at(pruned.seq) : undefined,
    history: pruned ? [{ kind: 'pruned', reason: pruned.reason, seq: pruned.seq, at: at(pruned.seq) }] : [],
    createdSeq: 1, createdAt: at(1),
  };
}

let seq = 1;
let order = 0;
function card(p: Partial<Card> & Pick<Card, 'id' | 'branchId' | 'stage' | 'kind' | 'text'>): Card {
  seq += 1;
  const origin = p.origin ?? 'student';
  const state = p.state ?? 'ink';
  return {
    origin, state, tick: origin === 'ai' && p.aiRole !== 'agent' && state === 'ink', reworded: false,
    order: order++, createdSeq: seq, createdAt: at(seq),
    inkedSeq: state === 'ink' ? seq : undefined, inkedAt: state === 'ink' ? at(seq) : undefined,
    ...p,
  };
}

function build(): TreeState {
  seq = 1; order = 0;
  const cards: Card[] = [
    card({ id: 'o1', branchId: 't', stage: 1, kind: 'observation', text: 'Flatmates buy the same milk twice' }),
    card({ id: 'o2', branchId: 't', stage: 1, kind: 'observation', text: 'Nobody knows what ran out' }),
    card({ id: 'o3', branchId: 't', stage: 1, kind: 'observation', text: 'The list lives on one phone' }),
    card({ id: 'p1', branchId: 't', stage: 1, kind: 'person', text: 'Four students sharing a flat' }),
    card({ id: 'pr', branchId: 't', stage: 2, kind: 'problem', text: 'Flatmates cannot see what the flat needs before they shop.' }),
    card({ id: 'td', branchId: 't', stage: 2, kind: 'today', text: 'A group chat that scrolls away' }),
    card({ id: 'sg', branchId: 't', stage: 2, kind: 'signal', text: 'No duplicate purchases for two weeks' }),
    card({ id: 'ap', branchId: 'a', stage: 3, kind: 'approach', text: 'One shared list everyone can tick', spoken: true }),   // said aloud: the student's own
    card({ id: 'tr', branchId: 'a', stage: 3, kind: 'tradeoff', text: 'Everyone has to open it', parentId: 'ap' }),
    card({ id: 'apb', branchId: 'b', stage: 3, kind: 'approach', text: 'Paper list on the fridge PRUNEDTEXT' }),
    card({ id: 'f1', branchId: 'a', stage: 4, kind: 'feature', text: 'Add an item to the list' }),
    card({ id: 'd1', branchId: 'a', stage: 4, kind: 'done', text: 'The item shows for every flatmate within a minute', parentId: 'f1' }),
    card({ id: 'f2', branchId: 'a', stage: 4, kind: 'feature', text: 'Tick an item off when bought' }),
    card({ id: 'd2', branchId: 'a', stage: 4, kind: 'done', text: 'A ticked item moves to the bottom', parentId: 'f2' }),
    card({ id: 'f3', branchId: 'a', stage: 4, kind: 'feature', text: 'PENCILTEXT share with neighbours', origin: 'ai', aiRole: 'starter', state: 'pencil' }),
    card({ id: 'd3', branchId: 'a', stage: 4, kind: 'done', text: 'UNDERPENCIL works for neighbours', parentId: 'f3' }),
    card({ id: 'f4', branchId: 'a', stage: 4, kind: 'feature', text: 'ERASEDTEXT price tracking', state: 'erased' }),
    card({ id: 'cu', branchId: 'a', stage: 4, kind: 'cut', text: 'Splitting the bill' }),
    // two screens the sketcher pencilled: one inked as it was sketched, one the student renamed first
    card({ id: 'sc', branchId: 'a', stage: 5, kind: 'screen', text: 'The list', isStart: true, shows: ['f1', 'f2', 'f3'], origin: 'ai', aiRole: 'sketcher',
      wire: { device: 'phone', els: [{ id: 'e1', type: 'heading', label: 'Flat list <ours>' }, { id: 'e2', type: 'input', label: 'What ran out?' }, { id: 'e3', type: 'button', label: 'Add item' }, { id: 'e4', type: 'list', label: 'Items' }] } }),
    card({ id: 's2', branchId: 'a', stage: 5, kind: 'screen', text: 'Bought this week', shows: ['f2'], origin: 'ai', aiRole: 'sketcher', reworded: true, originalText: 'Ticked items ORIGINALPENCIL',
      wire: { device: 'phone', els: [{ id: 'g1', type: 'heading', label: 'Bought' }, { id: 'g2', type: 'list', label: 'Ticked items' }, { id: 'g3', type: 'button', label: 'Clear' }] } }),
    card({ id: 'da', branchId: 'a', stage: 6, kind: 'data', text: 'Items: name, who added it, bought or not' }),
    card({ id: 'ru', branchId: 'a', stage: 6, kind: 'rule', text: 'Only flatmates can see the list' }),
    card({ id: 'n1', branchId: 'a', stage: 6, kind: 'note', text: 'NOTETEXT ask Sam about this' }),
    card({ id: 'q1', branchId: 'a', stage: 6, kind: 'question', text: 'Do ticked items ever get deleted?', origin: 'ai', aiRole: 'agent', qSource: 'agent', agentName: 'Claude Code' }),
    card({ id: 'an', branchId: 'a', stage: 6, kind: 'answer', text: 'Yes weekly', parentId: 'q1' }),
    card({ id: 'q2', branchId: 'a', stage: 6, kind: 'question', text: 'What if two people add the same item?', qSource: 'student' }),
  ];
  const branches: Branch[] = [
    branch('t', null, 1, 'Trunk'),
    branch('a', 't', 3, 'Shared list'),
    branch('b', 't', 3, 'Fridge paper', { reason: 'too slow', seq: 40 }),
    branch('c', 't', 3, 'Smart fridge', { reason: 'It needs hardware none of us will pay for', seq: 41 }),
  ];
  return {
    treeId: 'tree1', title: 'Flat Shopping — shared list!',
    branches: Object.fromEntries(branches.map((b) => [b.id, b])), branchOrder: branches.map((b) => b.id),
    cards: Object.fromEntries(cards.map((c) => [c.id, c])),
    talks: [], aiRequests: [], handoffs: [], tip: 'a', stageAt: 6, submitted: null,
    seq: 50, headHash: 'abc', startedAt: at(1), lastAt: at(50), project: 'app', help: [], defence: [],
  };
}

function ev(n: number, body: GroveEventBody, when = at(n)): GroveEvent {
  return { treeId: 'tree1', seq: n, at: when, actor: 'student', body, prev: n === 1 ? '' : `h${n - 1}`, hash: `h${n}` };
}
const events: GroveEvent[] = [
  ev(1, { type: 'tree.planted', title: 'Flat Shopping', trunkId: 't' }),
  ev(2, { type: 'stage.entered', stage: 1 }),
  ev(3, { type: 'card.inked', cardId: 'sc' }, new Date(T0 + 200_000).toISOString()),
  ev(4, { type: 'card.inked', cardId: 's2' }, new Date(T0 + 203_000).toISOString()),
  ev(5, { type: 'card.inked', cardId: 'sc' }, new Date(T0 + 206_000).toISOString()),
  ev(6, { type: 'branch.pruned', branchId: 'b', reason: 'too slow' }, new Date(T0 + 400_000).toISOString()),
  ev(7, { type: 'stage.entered', stage: 6 }, new Date(T0 + 3 * 3600_000).toISOString()),
];

describe('ledger', () => {
  it('classifies whose each decision was', () => {
    const ds = decisions(build());
    const by = Object.fromEntries(ds.map((d) => [d.id, d]));
    expect(by.pr.whose).toBe('student');
    expect(by.ap.whose).toBe('student');     // said aloud: theirs, exactly as the typed marks are
    expect(by.s2.whose).toBe('reworded');
    expect(by.sc.whose).toBe('ai');
    expect(by.an.whose).toBe('student');
    expect(by['prune:b:40'].whose).toBe('student');
    expect(by['prune:b:40'].reason).toBe('too slow');
    // pencil, erased, pruned-branch marks, notes and questions are not decisions
    for (const id of ['f3', 'f4', 'apb', 'n1', 'q1', 'q2', 'o1']) expect(by[id]).toBeUndefined();
    expect(ds.map((d) => d.seq)).toEqual([...ds.map((d) => d.seq)].sort((a, b) => a - b));
  });

  it('writes the summary sentence', () => {
    const sum = summarize(build(), events);
    expect(sum.total).toBe(16);
    expect(sum.takenFromAi).toBe(1);
    expect(sum.made).toBe(15);
    expect(sum).toMatchObject({ own: 14, reworded: 1, spoken: 1 });
    expect(sum.sentence).toBe('Made 15 of 16 decisions. Took 1 from the agent as written: 1 was sketched from your features. Dropped two approaches, with reasons.');
    // the breakdown explains the count of what was taken as written; it never changes it
    expect(sum.taken).toEqual({ sketched: 1, started: 0, other: 0 });
    expect(sum.taken.sketched + sum.taken.started + sum.taken.other).toBe(sum.takenFromAi);
    expect(sum.skeptic).toEqual({ asked: 0, pencilled: 0, inked: 0, answered: 0 });
    expect(sum.help).toEqual({ questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 });
    expect(sum.defence).toEqual({ asked: 0, explained: 0, withHelp: 0, couldNot: 0 });
    expect(sum.pencilOffered).toBe(3);
    expect(sum.pencilInked).toBe(2);
    expect(sum.pencilLeft).toBe(1);
    expect(sum.agentQuestions).toBe(1);
    expect(sum.agentAnswered).toBe(1);
    expect(sum.sessions).toBe(2);
  });

  it('varies the sentence', () => {
    const s = build();
    s.branches.b.pruneReason = 'meh';
    expect(summarize(s, []).sentence).toContain('Dropped two approaches; one without a real reason.');
    s.branches.b.status = 'living'; s.branches.c.status = 'living';
    s.cards.sc.reworded = true;
    // nothing taken as written: the second sentence is left out altogether
    expect(summarize(s, []).sentence).toBe('Made 16 of 16 decisions. No approach was dropped.');
    expect(summarize(s, []).taken).toEqual({ sketched: 0, started: 0, other: 0 });
    const empty: TreeState = { ...s, cards: {}, branches: { t: s.branches.t }, branchOrder: ['t'], tip: 't' };
    expect(summarize(empty, []).sentence).toBe('No decisions on the page yet.');
  });

  it('flags a thin prune, a thin answer and fast inking', () => {
    const flags = flagsFor(build(), events);
    const thin = flags.filter((f) => f.kind === 'thin-prune');
    expect(thin).toHaveLength(1);
    expect(thin[0].branchId).toBe('b');
    expect(thin[0].severity).toBe('look');
    expect(thin[0].detail).toContain('“too slow”');
    expect(thin[0].seq).toBe(40);
    expect(flags.some((f) => f.kind === 'thin-answer' && f.cardIds?.includes('an'))).toBe(true);
    expect(flags.some((f) => f.kind === 'fast-ink' && f.seq === 3)).toBe(true);
  });

  it('builds defence prompts from the record', () => {
    const ps = defencePrompts(build(), events);
    expect(ps.length).toBeGreaterThanOrEqual(3);
    expect(ps.length).toBeLessThanOrEqual(5);
    // no starting idea on this sheet: what the flags to look at raise comes first, in the order the facts
    // happened — a short answer to the coding agent, then a thin cut — then what was taken as written (§4.8)
    expect(ps[0]).toContain('The coding agent asked “Do ticked items ever get deleted?” and you answered “Yes weekly”');
    expect(ps[1]).toContain('You cut “Fridge paper” with “too slow”');
    expect(ps[2]).toContain('You kept the AI\'s wording for “The list”');
    // …and each of those two is the very question its flag carries
    const asks = flagsFor(build(), events).filter((f) => f.severity === 'look').map((f) => f.ask);
    expect(asks).toEqual([ps[0], ps[1]]);
    // what the student said aloud is put to them as their own approach, never as the AI's wording
    expect(ps.filter((p) => p.includes('One shared list everyone can tick') && p.includes('AI'))).toEqual([]);
    expect(ps.some((p) => p.includes('starting idea'))).toBe(false);
    expect(ps.join('\n')).not.toContain('PENCILTEXT');
  });

  it('says what the agent did for a decision that began in pencil', () => {
    const s = build();
    const by = Object.fromEntries(decisions(s).map((d) => [d.id, d]));
    expect(by.sc.move).toBe('sketcher');
    expect(by.s2).toMatchObject({ whose: 'reworded', move: 'sketcher' });
    expect(by.pr.move).toBeUndefined();
    expect('hadOwn' in by.sc).toBe(false);
    expect(moveOf(s.cards.sc)).toBe('sketcher');
    expect(moveOf(s.cards.pr)).toBeUndefined();
    expect(moveLabel(s.cards.sc)).toBe('Sketched from your features');
    expect(moveLabel(s.cards.q1)).toBe('A question from the coding agent');
    expect(moveLabel(s.cards.pr)).toBe('');
    // a decision carries enough to be labelled without its card
    expect(moveLabel(by.sc)).toBe(moveLabel(s.cards.sc));
    expect(moveLabel(by.pr)).toBe('');
    // said aloud: no move of the agent's is behind it, and nothing on the decision sets it apart
    expect(by.ap.move).toBeUndefined();
    expect(moveLabel(s.cards.ap)).toBe('');
    expect(Object.keys(by.ap).sort()).toEqual(Object.keys(by.pr).sort());
  });

  it('a starting idea on a hand-built sheet: the count, both flags, the prompt and the plan', () => {
    const s = build();
    // the approach on the living line began as a start, asked for before the student had written one
    Object.assign(s.cards.ap, { origin: 'ai', aiRole: 'starter', tick: true, spoken: undefined, hadOwn: false, inkReason: 'fine' });
    s.help = [
      { seq: 20, at: at(20), stage: 3, kind: 'approach', rung: 1, hadOwn: false },
      { seq: 21, at: at(21), stage: 3, kind: 'approach', rung: 3, hadOwn: false },
    ];
    const sum = summarize(s, events);
    expect(sum).toMatchObject({ total: 16, made: 14, takenFromAi: 2 });
    expect(sum.taken).toEqual({ sketched: 1, started: 1, other: 0 });
    expect(sum.sentence).toBe('Made 14 of 16 decisions. Took 2 from the agent as written: 1 was sketched from your features, 1 was a starting idea. Dropped two approaches, with reasons.');
    // the student wrote a cost under it in their own hand ('tr'): the start was built on
    expect(sum.help).toEqual({ questions: 1, examples: 0, starts: 1, startsInked: 1, startsBeforeOwn: 1, startsFollowed: 1 });
    const flags = flagsFor(s, events);
    expect(flags.find((f) => f.kind === 'thin-take')).toMatchObject({ severity: 'look', cardIds: ['ap'] });
    expect(flags.find((f) => f.kind === 'started-direction')).toMatchObject({ severity: 'note', cardIds: ['ap'] });
    const ps = defencePrompts(s, events);
    expect(ps[0]).toBe('You asked for a starting idea on the Approaches page and inked it: “One shared list everyone can tick”. What would you have tried otherwise?');
    expect(ps.filter((p) => p.includes('One shared list everyone can tick') && p.includes('kept the AI'))).toEqual([]);
    expect(defencePlan(s, events)).toEqual({ ask: ps.slice(0, 3), more: ps.slice(3) });
  });

  it('keeps the latest defence mark per prompt and proposes a whole number of points', () => {
    const s = build();
    s.defence = [
      { seq: 60, at: at(60), prompt: 'P1', outcome: 'could-not' },
      { seq: 61, at: at(61), prompt: 'P2', outcome: 'with-help', note: 'needed the page' },
      { seq: 62, at: at(62), prompt: 'P1', outcome: 'explained' },
    ];
    expect(defenceMarks(s).map((m) => [m.prompt, m.outcome])).toEqual([['P1', 'explained'], ['P2', 'with-help']]);
    expect(summarize(s, events).defence).toEqual({ asked: 2, explained: 1, withHelp: 1, couldNot: 0 });
    expect(defenceSuggested(defenceMarks(s), 10)).toBe(8); // (1 + 0.5) / 2 × 10 = 7.5 → 8
    expect(defenceSuggested([], 10)).toBe(0);
  });

  it('adds the ladder up across a class, and calls students in a fixed shuffled order', () => {
    const one = { questions: 1, examples: 2, starts: 3, startsInked: 1, startsBeforeOwn: 2, startsFollowed: 1 };
    expect(sumHelp([one, one])).toEqual({ questions: 2, examples: 4, starts: 6, startsInked: 2, startsBeforeOwn: 4, startsFollowed: 2 });
    expect(sumHelp([])).toEqual({ questions: 0, examples: 0, starts: 0, startsInked: 0, startsBeforeOwn: 0, startsFollowed: 0 });
    const ids = ['t-ada', 't-ben', 't-cy', 't-dee', 't-eli', 't-fay'];
    const order = callOrder('a1', ids);
    expect([...order].sort()).toEqual(ids);
    expect(callOrder('a1', [...ids].reverse())).toEqual(order);
    expect(order).not.toEqual(ids);
  });

  it('splits sessions on a gap over 25 minutes', () => {
    const ss = sessionsOf(events);
    expect(ss).toHaveLength(2);
    expect(ss[0].startSeq).toBe(1);
    expect(ss[0].endSeq).toBe(6);
    expect(ss[1].minutes).toBe(1);
  });
});

describe('spec (invariant 3)', () => {
  it('compiles only ink on the living line', () => {
    const spec = compileSpec(build());
    const text = JSON.stringify(spec) + specMarkdown(spec) + specMarkdown(spec, { ticks: true });
    for (const bad of ['PENCILTEXT', 'UNDERPENCIL', 'ERASEDTEXT', 'PRUNEDTEXT', 'NOTETEXT', 'ORIGINALPENCIL']) expect(text).not.toContain(bad);
    expect(spec.slug).toBe('flat-shopping-shared-list');
    expect(spec.features.map((f) => f.n)).toEqual([1, 2]);
    expect(spec.features[0].doneWhen).toHaveLength(1);
    expect(spec.features[0].screenIds).toEqual(['sc']);
    expect(spec.features[1].screenIds).toEqual(['sc', 's2']);
    expect(spec.screens[0].shows).toEqual(['f1', 'f2']);
    expect(spec.clarifications).toHaveLength(1);
    expect(spec.clarifications[0].askedBy).toBe('Claude Code');
    expect(spec.openQuestions.map((q) => q.cardId)).toEqual(['q2']);
    expect(spec.dropped).toEqual([
      { name: 'Fridge paper', reason: 'too slow' },
      { name: 'Smart fridge', reason: 'It needs hardware none of us will pay for' },
    ]);
    expect(spec.tickCount).toBe(2);
    expect(specHash(spec)).toMatch(/^[0-9a-f]{16}$/);
    expect(specHash(spec)).toBe(specHash(compileSpec(build())));
  });

  it('keeps the tick in the ticked markdown', () => {
    const md = specMarkdown(compileSpec(build()), { ticks: true });
    expect(md).toContain('### The list (start) ‹tick›');
    expect(md).toContain('### Bought this week ‹tick, reworded›');
    // what the student wrote has no tick — and what they said aloud is what they wrote
    const lines = md.split('\n');
    expect(lines.find((l) => l.includes('One shared list everyone can tick'))).toBe('- One shared list everyone can tick');
    expect(lines.find((l) => l.includes('Tick an item off when bought') && l.startsWith('###'))).toBe('### 2. Tick an item off when bought');
    expect(specMarkdown(compileSpec(build()))).not.toContain('‹tick');
    expect(md).toContain('3. [button] Add item');
  });

  it('draws a wireframe with named layers and escaped text', () => {
    const svg = wireToSvg(build().cards.sc.wire!, { name: 'The list', tone: 'ink' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<g id="The list"');
    expect(svg).toContain('<g id="Add item"');
    expect(svg).toContain('Flat list &lt;ours&gt;');
    expect(svg).toContain('#1b2a41');
  });
});

describe('exports', () => {
  const targets = ['speckit', 'kiro', 'figma', 'markdown', 'record'] as const;

  it('every target ships its provenance', () => {
    for (const t of targets) {
      const files = exportFiles(t, build(), events);
      expect(Object.keys(files)).toEqual(expect.arrayContaining(['DECISIONS.md', 'grove-provenance.json', 'AGENTS.md']));
      expect(files['DECISIONS.md']).toContain('taken from the AI');
      expect(files['DECISIONS.md']).toContain('AI proposed, I rewrote');
      // a line that began in pencil says what the agent did — reworded or taken as written
      expect(files['DECISIONS.md'].split("- What the agent did: Sketched from the author's features")).toHaveLength(3);
      expect(files['DECISIONS.md']).not.toMatch(/written down by|said aloud|spoken/i);
      expect(files['DECISIONS.md']).toContain('Fridge paper');
      expect(files['DECISIONS.md']).toContain('too slow');
      expect(files['AGENTS.md']).toContain('grove_ask_question');
      const prov = JSON.parse(files['grove-provenance.json']);
      expect(prov.treeId).toBe('tree1');
      expect(prov.headHash).toBe('h7');
      expect(prov.lines.find((l: { cardId: string }) => l.cardId === 'sc')).toMatchObject({ whose: 'ai', move: 'sketcher', moveLabel: "Sketched from the author's features" });
      expect(prov.lines.find((l: { cardId: string }) => l.cardId === 's2')).toMatchObject({ whose: 'reworded', move: 'sketcher' });
      const said = prov.lines.find((l: { cardId: string }) => l.cardId === 'ap');
      expect(said).toMatchObject({ whose: 'student' });
      for (const key of ['move', 'moveLabel', 'spoken']) expect(key in said, key).toBe(false);
      expect(prov.lines.find((l: { cardId: string }) => l.cardId === 'q1')).toMatchObject({ whose: 'agent', move: 'agent', moveLabel: 'A question from the coding agent' });
      expect('move' in prov.lines.find((l: { cardId: string }) => l.cardId === 'f1')).toBe(false);
      // the ladder of help and the defence do not ship beside a spec
      expect('help' in prov.summary).toBe(false);
      expect('defence' in prov.summary).toBe(false);
      expect('spoken' in prov.summary).toBe(false);
      expect(prov.summary.taken).toEqual({ sketched: 1, started: 0, other: 0 });
    }
  });

  it('nothing an agent reads contains pencil, erased, pruned or note text', () => {
    for (const t of ['speckit', 'kiro', 'figma', 'markdown'] as const) {
      const all = Object.values(exportFiles(t, build(), events)).join('\n');
      for (const bad of ['PENCILTEXT', 'ERASEDTEXT', 'PRUNEDTEXT', 'NOTETEXT', 'ORIGINALPENCIL']) expect(all).not.toContain(bad);
    }
  });

  it('speckit follows the template', () => {
    const files = exportFiles('speckit', build(), events);
    const spec = files['specs/001-flat-shopping-shared-list/spec.md'];
    expect(spec).toContain('# Feature Specification: Flat Shopping — shared list!');
    expect(spec).toContain('**Feature Branch**: `001-flat-shopping-shared-list`');
    expect(spec).toContain('### User Story 1 - Add an item to the list (Priority: P1)');
    expect(spec).toContain('**FR-001**: System MUST');
    expect(spec).toContain('**Given** the app is in use, **When**');
    expect(spec).toContain('- Q: Do ticked items ever get deleted? → A: Yes weekly');
    expect(spec).toContain('[NEEDS CLARIFICATION: What if two people add the same item?]');
    expect(spec).toContain('**SC-001**: No duplicate purchases for two weeks');
    expect(spec).toContain('- Out of scope: Splitting the bill');
    expect(spec).toContain('- **Items**: name, who added it, bought or not');
    expect(files['.specify/memory/constitution.md']).toContain('Only flatmates can see the list');
    expect(files['README.md']).toContain('/speckit-plan');
  });

  it('kiro writes EARS criteria', () => {
    const files = exportFiles('kiro', build(), events);
    const req = files['.kiro/specs/flat-shopping-shared-list/requirements.md'];
    expect(req).toContain('# Requirements Document');
    expect(req).toContain('THE SYSTEM SHALL');
    expect(req).toContain('**User Story:** As a');
    expect(files['.kiro/specs/flat-shopping-shared-list/tasks.md']).toContain('- [ ] 1. Add an item to the list');
    expect(files['.kiro/specs/flat-shopping-shared-list/tasks.md']).toContain('_Requirements: 1.1_');
    expect(files['.kiro/steering/product.md'].startsWith('---\ninclusion: always\n---')).toBe(true);
  });

  it('figma and record bundles have their files', () => {
    const fig = exportFiles('figma', build(), events);
    expect(fig['grove-figma/wireframes/01-the-list.svg']).toContain('<svg');
    expect(JSON.parse(fig['grove-figma/annotations.json']).length).toBeGreaterThan(0);
    expect(fig['grove-figma/SPEC.md']).toContain('## Screen annotations');
    const rec = exportFiles('record', build(), events);
    expect(rec['record/events.jsonl'].trim().split('\n')).toHaveLength(events.length);
    expect(rec['record/RECORD.md']).toContain('Made 15 of 16 decisions.');
    expect(rec['record/RECORD.md']).toContain('- Said aloud rather than typed: 1 mark on the living line');
    expect(rec['record/RECORD.md']).toContain('## The ladder of help');
    expect(rec['record/RECORD.md']).toContain('## The defence');
    expect(rec['record/RECORD.md']).toContain('sha256(prev + "\\n" + canonicalJson({treeId,seq,at,actor,body}))');
    expect(JSON.parse(rec['record/summary.json']).summary.total).toBe(16);
    expect(JSON.parse(rec['record/summary.json']).summary.spoken).toBe(1);
  });
});
