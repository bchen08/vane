/**
 * Grove — gaps an invariant audit found on 5 Dec 2026, pinned so they stay closed.
 * Each test names the invariant (CLAUDE.md §1) or rule (§4) it protects.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, GroveEvent, GroveEventBody, TreeState } from './types';
import { LIMITS, apply, emptyTree, validate } from './reducer';
import { openQuestions } from './view';
import { compileSpec, specMarkdown } from './spec';
import { exportFiles } from './exporters/index';

const TREE = 'audit1';
const events: GroveEvent[] = [];
let state: TreeState = emptyTree(TREE);

function go(body: GroveEventBody, actor: Actor = 'student'): void {
  const why = validate(state, body, actor);
  if (why !== null) throw new Error(`setup: ${actor} ${body.type} was rejected: ${why}`);
  const seq = events.length + 1;
  const e: GroveEvent = {
    treeId: TREE, seq, at: new Date(Date.parse('2026-12-01T09:00:00.000Z') + seq * 60_000).toISOString(), actor, body,
    prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
  };
  events.push(e);
  state = apply(state, e);
}
const refuses = (body: GroveEventBody, actor: Actor = 'student') => validate(state, body, actor);

// One small tree: a problem, two approaches (one cut), a feature, and an agent's question.
go({ type: 'tree.planted', title: 'Bike shed rota', trunkId: 'trunk' }, 'system');
go({ type: 'card.written', card: { id: 'pr', stage: 2, kind: 'problem', text: 'Nobody knows whose turn it is to lock the shed' } });
go({ type: 'card.written', card: { id: 'a1', stage: 3, kind: 'approach', text: 'A shared rota page' } });
go({ type: 'branch.forked', leafId: 'trunk', atStage: 3, newBranchId: 'alt', name: 'CUT_NAME_SENTINEL padlock app', splitBranchId: 'main', splitName: 'Rota page' });
go({ type: 'card.written', card: { id: 'a2', stage: 3, kind: 'approach', text: 'A padlock that texts the next person' } });
go({ type: 'branch.pruned', branchId: 'alt', reason: 'CUT_REASON_SENTINEL costs more than the bikes are worth' });
go({ type: 'card.written', card: { id: 'f1', stage: 4, kind: 'feature', text: 'See whose turn it is tonight' } });
go({ type: 'handoff.opened', handoffId: 'ho1', target: 'agent', agentName: 'Claude Code', specHash: 'x' }, 'system');
go({ type: 'agent.asked', card: { id: 'qa', stage: 6, kind: 'question', text: 'Who can change the rota once it is set?' }, handoffId: 'ho1' }, 'agent');

describe('audit — agent questions are answered, not removed (invariant 6)', () => {
  it('an agent question cannot be rubbed out', () => {
    expect(refuses({ type: 'card.erased', cardId: 'qa' })).toMatch(/agent asked this/i);
    expect(openQuestions(state, state.tip).map((c) => c.id)).toContain('qa');
  });
  it('an agent question cannot be reworded', () => {
    expect(refuses({ type: 'card.edited', cardId: 'qa', text: 'Is it fine?' })).toMatch(/own words/i);
  });
  it('answering it is still allowed, and closes it', () => {
    const body: GroveEventBody = { type: 'card.written', card: { id: 'an', stage: 6, kind: 'answer', parentId: 'qa', text: 'Only the person whose turn it is, until 6pm that day' } };
    expect(refuses(body)).toBeNull();
  });
});

describe('audit — a question is signed by whoever asked it (invariants 2, 8)', () => {
  it('a student cannot sign their own question as the skeptic', () => {
    expect(refuses({ type: 'card.written', card: { id: 'q1', stage: 4, kind: 'question', text: 'Is this enough?', qSource: 'skeptic' } })).not.toBeNull();
  });
  it('a student cannot sign their own question as an agent', () => {
    expect(refuses({ type: 'card.written', card: { id: 'q2', stage: 4, kind: 'question', text: 'Is this enough?', qSource: 'agent' } })).not.toBeNull();
  });
  it('their own question, signed as theirs or unsigned, is fine', () => {
    expect(refuses({ type: 'card.written', card: { id: 'q3', stage: 4, kind: 'question', text: 'Is this enough?', qSource: 'student' } })).toBeNull();
    expect(refuses({ type: 'card.written', card: { id: 'q4', stage: 4, kind: 'question', text: 'Is this enough?' } })).toBeNull();
  });
});

describe('audit — a cut branch is read-only, name included (§4.2)', () => {
  it('marks on a cut branch cannot be moved', () => {
    expect(refuses({ type: 'card.moved', cardId: 'a2', order: -5 })).toMatch(/has been cut/i);
  });
  it('a cut branch cannot be renamed', () => {
    expect(refuses({ type: 'branch.renamed', branchId: 'alt', name: 'Something kinder' })).toMatch(/has been cut/i);
  });
  it('a living branch can still be renamed', () => {
    expect(refuses({ type: 'branch.renamed', branchId: 'main', name: 'The rota' })).toBeNull();
  });
});

describe('audit — cut branches reach the decision record only (invariant 3)', () => {
  it('the spec text an agent reads carries no cut branch name or reason', () => {
    for (const ticks of [false, true]) {
      const md = specMarkdown(compileSpec(state), { ticks });
      expect(md).not.toContain('CUT_NAME_SENTINEL');
      expect(md).not.toContain('CUT_REASON_SENTINEL');
      expect(md).not.toMatch(/dropped approaches/i);
    }
  });
  it('every agent-facing export keeps them to DECISIONS.md and the provenance file', () => {
    for (const target of ['speckit', 'kiro', 'figma', 'markdown'] as const) {
      const files = exportFiles(target, state, events);
      for (const [name, body] of Object.entries(files)) {
        if (typeof body !== 'string') continue;
        if (/DECISIONS\.md$|grove-provenance\.json$/.test(name)) continue;
        expect(body, `${target}: ${name}`).not.toContain('CUT_NAME_SENTINEL');
        expect(body, `${target}: ${name}`).not.toContain('CUT_REASON_SENTINEL');
      }
      const decisions = Object.entries(files).find(([name]) => /DECISIONS\.md$/.test(name));
      expect(decisions, `${target} ships DECISIONS.md`).toBeDefined();
      expect(String(decisions?.[1])).toContain('CUT_REASON_SENTINEL');
    }
  });
});

describe('audit — nothing unbounded goes into an append-only record (invariant 7)', () => {
  const long = (n: number) => 'x'.repeat(n);
  it('a mark has a generous but finite length', () => {
    expect(refuses({ type: 'card.written', card: { id: 'big1', stage: 1, kind: 'observation', text: long(LIMITS.text) } })).toBeNull();
    expect(refuses({ type: 'card.written', card: { id: 'big2', stage: 1, kind: 'observation', text: long(LIMITS.text + 1) } })).toMatch(/too long/i);
    expect(refuses({ type: 'card.edited', cardId: 'f1', text: long(LIMITS.text + 1) })).toMatch(/too long/i);
  });
  it('so do titles, branch names and reasons', () => {
    expect(refuses({ type: 'tree.titled', title: long(LIMITS.title + 1) })).toMatch(/too long/i);
    expect(refuses({ type: 'branch.renamed', branchId: 'main', name: long(LIMITS.name + 1) })).toMatch(/few words/i);
    expect(refuses({ type: 'branch.regrafted', branchId: 'alt', reason: long(LIMITS.reason + 1) })).toMatch(/too long/i);
  });
  it('a sketch cannot carry an unbounded number of parts', () => {
    const els = Array.from({ length: LIMITS.parts + 1 }, (_, i) => ({ id: 'e' + i, type: 'text' as const, label: 'x' }));
    expect(refuses({ type: 'card.written', card: { id: 'scr', stage: 5, kind: 'screen', text: 'Too much', wire: { device: 'phone', els } } })).toMatch(/too many parts/i);
  });
  it('an agent cannot post an unbounded question either', () => {
    expect(refuses({ type: 'agent.asked', card: { id: 'qbig', stage: 6, kind: 'question', text: long(LIMITS.text + 1) }, handoffId: 'ho1' }, 'agent')).toMatch(/too long/i);
  });
});
