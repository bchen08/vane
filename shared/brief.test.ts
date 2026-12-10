/**
 * Grove — how a brief is laid out on the sheet (CLAUDE.md §8, "The brief"): a short one is a box on the page;
 * one in several parts, or a wordy one, is also offered as a pane beside the page. The rule is a pure function
 * of the brief's text, pinned here against the four briefs the demo course is seeded with.
 */
import { describe, expect, it } from 'vitest';
import { BRIEF_SHORT, briefParts, briefShape, briefWords } from './brief';
import { ROTA_BRIEF } from '../server/seed-data/rota';
import { PAIR_BRIEF } from '../server/seed-data/pairsum';
import { TWOSUM_BRIEF } from '../server/seed-data/twosum';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

describe('briefShape', () => {
  it('is none when there is no brief', () => {
    expect(briefShape('')).toBe('none');
    expect(briefShape('   \n\n  ')).toBe('none');
    expect(briefShape(null)).toBe('none');
    expect(briefShape(undefined)).toBe('none');
  });

  it('is short for a sentence, a paragraph, or two short paragraphs', () => {
    expect(briefShape('Find a small, real problem close to you.')).toBe('short');
    expect(briefShape('Find a small, real problem close to you.\n\nGrow it into a spec.')).toBe('short');
    expect(briefShape(words(BRIEF_SHORT.words))).toBe('short');
  });

  it('is long once it runs past the word limit, however it is set out', () => {
    expect(briefShape(words(BRIEF_SHORT.words + 1))).toBe('long');
    expect(briefShape(`${words(70)}\n\n${words(70)}`)).toBe('long');
  });

  it('is long in three parts or more, however few the words', () => {
    expect(briefShape('The problem.\n\nThe examples.\n\nThe limits.')).toBe('long');
    expect(briefShape('Build a tool that:\n- adds a shift\n- swaps a shift')).toBe('long');
    expect(briefShape('1. Say what is wrong.\n2. Say for whom.\n3. Say how you would know.')).toBe('long');
    expect(briefShape('Answer each: (a) what goes in, (b) what comes out, (c) the limits.')).toBe('long');
  });

  it('does not take a bracketed aside or a lone letter for a part', () => {
    expect(briefShape('Use the agent (the AI) wherever it is left on, but only what you ink counts.')).toBe('short');
    expect(briefShape('A list of whole numbers goes in. A pair of positions comes out.')).toBe('short');
    expect(briefShape('Return the positions (0 first), in either order (a) once.')).toBe('short');
  });

  it('reads the seeded briefs as the demo shows them', () => {
    // a2 — the lab rota tool: one paragraph, under the limit
    expect(briefParts(ROTA_BRIEF)).toHaveLength(1);
    expect(briefWords(ROTA_BRIEF)).toBeLessThanOrEqual(BRIEF_SHORT.words);
    expect(briefShape(ROTA_BRIEF)).toBe('short');
    // a3 and a4 — a coding problem with its statement, examples and limits
    expect(briefParts(PAIR_BRIEF).length).toBeGreaterThan(BRIEF_SHORT.parts);
    expect(briefShape(PAIR_BRIEF)).toBe('long');
    expect(briefParts(TWOSUM_BRIEF)).toHaveLength(7);
    expect(briefShape(TWOSUM_BRIEF)).toBe('long');
  });
});

describe('briefParts', () => {
  it('splits at empty lines and at list items, and keeps wrapped lines together', () => {
    expect(briefParts('One.\n\nTwo,\nstill two.\n\n\nThree.')).toEqual(['One.', 'Two,\nstill two.', 'Three.']);
    expect(briefParts('Do these:\n- first\n- second\n  carried over\n• third')).toEqual(['Do these:', '- first', '- second\n  carried over', '• third']);
    expect(briefParts('a) one\nb) two\r\n(c) three')).toEqual(['a) one', 'b) two', '(c) three']);
  });

  it('splits a paragraph that marks its parts inline, lead-in first', () => {
    expect(briefParts('Say (a) what goes in and (b) what comes out.')).toEqual(['Say', '(a) what goes in and', '(b) what comes out.']);
    expect(briefParts('(1) Notice. (2) Frame.')).toEqual(['(1) Notice.', '(2) Frame.']);
  });

  it('is empty for no brief, and never throws on odd input', () => {
    expect(briefParts('')).toEqual([]);
    expect(briefParts(null)).toEqual([]);
    expect(briefParts('\n\n- \n\n')).toEqual(['-']);
  });
});
