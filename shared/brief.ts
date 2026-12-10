/**
 * How an assignment's brief is best read on the sheet (CLAUDE.md §8, "The brief").
 * A short brief is a box on the page that unfolds where it is. A brief in several parts, or a wordy one,
 * is also offered as a pane beside the page, so it can stay open while the student writes.
 * Pure: a function of the brief's text alone. It decides only how the brief is laid out — never what it says,
 * and nothing about it is recorded.
 */

/** The most a brief may hold and still count as short: this many parts, and this many words. */
export const BRIEF_SHORT = { parts: 2, words: 120 } as const;

/** `none` — there is no brief · `short` — a box on the page · `long` — a box on the page, or a pane beside it. */
export type BriefShape = 'none' | 'short' | 'long';

/** A line that opens a part of its own: "- …", "• …", "1. …", "2) …", "(a) …", "b) …", "ii. …". */
const ITEM = /^\s*(?:[-*•–—]|\(?(?:\d{1,2}|[a-z]|[ivx]{1,4})[.)])\s+\S/i;
/** A part marked inside a paragraph: "(a) …", "(2) …", "(ii) …". */
const INLINE = /\((?:\d{1,2}|[a-h]|[ivx]{1,4})\)\s+\S/gi;

/**
 * The parts of a brief, in order: its paragraphs (set apart by an empty line), and inside a paragraph every
 * line that opens a list item. A paragraph that marks its parts inline — "(a) … (b) …" — is split at each mark.
 */
export function briefParts(brief: string | null | undefined): string[] {
  const text = (brief ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const parts: string[] = [];
  for (const block of text.split(/\n[ \t]*\n+/)) {
    let open: string[] = [];
    const close = () => {
      const part = open.join('\n').trim();
      open = [];
      if (!part) return;
      const marks = [...part.matchAll(INLINE)].map((m) => m.index);
      if (marks.length < 2) { parts.push(part); return; }
      // what stands before the first mark is the lead-in, and a part of its own
      const cuts = marks[0] > 0 ? [0, ...marks] : marks;
      cuts.forEach((at, i) => {
        const piece = part.slice(at, cuts[i + 1]).trim();
        if (piece) parts.push(piece);
      });
    };
    for (const line of block.split('\n')) {
      if (ITEM.test(line)) close();
      open.push(line);
    }
    close();
  }
  return parts;
}

/** How many words a brief runs to. */
export function briefWords(brief: string | null | undefined): number {
  return (brief ?? '').trim().split(/\s+/).filter(Boolean).length;
}

/** Short enough to sit in a box on the page, or long enough to be offered beside it (see `BRIEF_SHORT`). */
export function briefShape(brief: string | null | undefined): BriefShape {
  const words = briefWords(brief);
  if (words === 0) return 'none';
  return briefParts(brief).length > BRIEF_SHORT.parts || words > BRIEF_SHORT.words ? 'long' : 'short';
}
