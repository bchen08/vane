/*
 * What is typed in a line but not yet a mark — and the one moment it is saved without Enter: when the page
 * it is on is taken away (another stage, another way, the spec, the record, hand-in).
 *
 * Every empty line on the page keeps its own `save` here while it is on screen. `saveDrafts()` is called
 * *before* the page turns, never after: a written mark goes to the way the tip is on, so what was typed has
 * to be on the record before the tip moves or a fork splits the branch.
 */
const lines = new Set<() => void>();

/** A line on the page: `save` makes marks of whatever is in it (nothing, when it is empty). Returns the way to take it off. */
export function keepDraft(save: () => void): () => void {
  lines.add(save);
  return () => { lines.delete(save); };
}

/** Every line on the page saves what is in it, top of the page first. One line failing does not stop the rest. */
export function saveDrafts(): void {
  for (const save of [...lines]) {
    try { save(); } catch { /* that line keeps its words; the others are still saved */ }
  }
}
