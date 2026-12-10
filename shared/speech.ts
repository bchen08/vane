/**
 * Grove — speaking is writing. Pure helpers for the mic on a line (CLAUDE.md §3.2 item 25, §8).
 *
 * What a student says into a line is the student's own words, exactly as what they type is: it lands in the
 * line as text they can see and change, and Enter inks it — a `card.written`, never a pencil mark, never
 * the agent's. Nothing here touches a model; the words come from the browser's own speech recognition.
 */

const capFirst = (t: string): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
/** The gap an opener leaves for the student's own words ("Every time …, "). */
const GAP = '…';

/**
 * What the line holds after `heard` was said into it.
 *  · an empty line (or a fresh line of several) starts with what was heard, capital first;
 *  · a line already under way goes on, one space on, capital after a full stop;
 *  · `gap` — the line holds an opener: the first "…" in it is where the words go ("Every time …, " →
 *    "Every time I open the fridge, "); once the gaps are filled the line goes on as any other.
 *  · `keepCase` — a literally typed line (a command, a call, an input): nothing is capitalised.
 * Whitespace in what was heard is collapsed. Nothing heard, nothing changed.
 */
export function spokenInto(line: string, heard: string, o: { gap?: boolean; keepCase?: boolean } = {}): string {
  const said = (heard ?? '').replace(/\s+/g, ' ').trim();
  const was = line ?? '';
  if (!said) return was;
  const cap = (t: string) => (o.keepCase ? t : capFirst(t));

  if (o.gap) {
    const at = was.indexOf(GAP);
    if (at >= 0) {
      const before = was.slice(0, at);
      const opens = before.trim() === '' || /[.!?]\s*$/.test(before);
      return before + (opens ? cap(said) : said) + was.slice(at + GAP.length);
    }
  }

  const tail = was.replace(/[ \t]+$/, '');
  if (tail === '' || tail.endsWith('\n')) return tail + cap(said);
  if (/\s$/.test(was)) return was + (/[.!?]\s+$/.test(was) ? cap(said) : said);
  return `${was} ${/[.!?]$/.test(was) ? cap(said) : said}`;
}

/**
 * Did most of this text arrive by voice? A neutral fact, recorded with the mark (`spoken`) the way a paste is:
 * it changes no count, no check and no flag. `spokenChars` is how many characters were heard into the line.
 */
export function mostlySpoken(spokenChars: number, text: string): boolean {
  const n = (text ?? '').trim().length;
  return n > 0 && spokenChars / n >= 0.7;
}

/**
 * How much of what was heard can still be in the line, now that the student has changed it by hand (`was` → `now`):
 * never more than what the change left standing — the start and the end the two have in common. So a spoken line
 * that is selected and typed or pasted over is a typed line, and one with a word put right is still a spoken one.
 */
export function spokenLeft(spokenChars: number, was: string, now: string): number {
  const a = was ?? '', b = now ?? '';
  const most = Math.min(a.length, b.length);
  let head = 0;
  while (head < most && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < most - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return Math.max(0, Math.min(spokenChars, head + tail));
}
