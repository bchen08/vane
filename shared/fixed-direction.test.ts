/**
 * Grove — things a browser pass over a fixed-brief, command-line sheet turned up (5 Dec 2026),
 * pinned so they stay fixed. See CLAUDE.md §4.5 and §4.6.
 */
import { describe, expect, it } from 'vitest';
import type { Actor, GroveEvent, GroveEventBody, TreeState } from './types';
import { apply, emptyTree, validate } from './reducer';
import { FIXED_DIRECTION, hasFixedDirection, stageDef } from './stages';
import { sketchOffline } from './offline';
import { runChecks } from './checks';

function grow(steps: [GroveEventBody, Actor?][]): TreeState {
  let state = emptyTree('fd1');
  let seq = 0;
  for (const [body, actor = 'student'] of steps) {
    const why = validate(state, body, actor);
    if (why !== null) throw new Error(`setup: ${actor} ${body.type} was rejected: ${why}`);
    seq += 1;
    const e: GroveEvent = {
      treeId: 'fd1', seq, at: new Date(Date.parse('2026-12-01T09:00:00.000Z') + seq * 60_000).toISOString(), actor, body,
      prev: seq === 1 ? '' : 'h' + (seq - 1), hash: 'h' + seq,
    };
    state = apply(state, e);
  }
  return state;
}

const brief: [GroveEventBody, Actor?][] = [
  [{ type: 'tree.planted', title: 'Untitled idea', trunkId: 'trunk', project: 'cli' }, 'system'],
  [{ type: 'card.given', card: { id: 'g-approach', stage: 3, kind: 'approach', text: 'A command-line tool the TAs run on the course server' } }, 'instructor'],
  [{ type: 'card.given', card: { id: 'g-swap', stage: 4, kind: 'feature', text: 'Swap a shift with another TA' } }, 'instructor'],
  [{ type: 'card.given', card: { id: 'g-cover', stage: 4, kind: 'feature', text: 'Show who is covering a lab' } }, 'instructor'],
];

describe('a fixed direction rewords the Approaches page', () => {
  it('stage 3 asks what the given way costs, not for two ways', () => {
    const fixed = stageDef(3, 'cli', { fixedDirection: true });
    expect(fixed.question).toBe(FIXED_DIRECTION.question);
    expect(fixed.hint).toBe(FIXED_DIRECTION.hint);
    expect(fixed.name).toBe('Approaches');
    expect(fixed.kinds).toEqual(['approach', 'tradeoff']);
  });
  it('without a given approach the page reads as it always did, on every project', () => {
    expect(stageDef(3).question).toBe('What are two ways to go at it?');
    expect(stageDef(3, 'library').question).toBe('What are two ways to go at it?');
    expect(stageDef(3, 'app', { fixedDirection: false }).question).toBe('What are two ways to go at it?');
  });
  it('only stage 3 is reworded', () => {
    for (const id of [1, 2, 4, 5, 6] as const) {
      expect(stageDef(id, 'cli', { fixedDirection: true })).toEqual(stageDef(id, 'cli'));
    }
  });
  it('the direction is fixed exactly when an approach was given', () => {
    const withApproach = grow(brief);
    expect(hasFixedDirection(Object.values(withApproach.cards).filter((c) => c.origin === 'instructor'))).toBe(true);
    const own = grow([
      brief[0], brief[2],
      [{ type: 'card.written', card: { id: 'a1', stage: 3, kind: 'approach', text: 'A shared spreadsheet with a form in front' } }],
    ]);
    expect(hasFixedDirection(Object.values(own.cards).filter((c) => c.origin === 'instructor'))).toBe(false);
    expect(hasFixedDirection([{ kind: 'feature' }, { kind: 'approach' }])).toBe(true); // an assignment's given marks
    expect(hasFixedDirection([{ kind: 'feature' }])).toBe(false);
  });
  it('and it is the same condition that sets the two approach checks aside', () => {
    const checks = runChecks(grow(brief), 'trunk');
    const by = (id: string) => checks.find((c) => c.id === id);
    expect(by('s3.two-approaches')?.given).toBe(true);
    expect(by('s3.one-standing')?.given).toBe(true);
    expect(by('s3.costs')?.given).toBeUndefined();
    expect(by('s3.costs')?.pass).toBe(false); // the cost of the given approach is still the student's to name
  });
});

describe('the offline sketcher on a command-line sheet', () => {
  it('starts a new command with the tool name the student already types', () => {
    const state = grow([
      ...brief,
      [{ type: 'card.written', card: { id: 'u1', stage: 5, kind: 'use', text: 'rota swap LAB3 --to maya', shows: ['g-swap'] } }],
    ]);
    const drafts = sketchOffline(state, 'trunk');
    expect(drafts.length).toBe(1);
    expect(drafts[0].kind).toBe('use');
    expect(drafts[0].shows).toEqual(['g-cover']);
    expect(drafts[0].text.startsWith('rota ')).toBe(true);
    expect(drafts[0].text).not.toContain('untitled');
  });
  it('falls back to the title when no command has been written yet', () => {
    const drafts = sketchOffline(grow(brief), 'trunk');
    expect(drafts.length).toBeGreaterThan(0);
    for (const d of drafts) expect(d.text.startsWith('untitled-idea ')).toBe(true);
  });
});
