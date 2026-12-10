/**
 * What things are called on the page, in the record and in the exports. One place, so a name can change
 * without a hunt through the copy.
 *
 * HELPER — the AI inside Grove that drafts when the student asks (skeptic, sketcher, starter).
 * It has a name; what it writes still arrives *in pencil*, and "pencil" stays the word for that state of a
 * mark (CLAUDE.md §1, invariant 1). So: "the agent wrote this in pencil", never "the pencil wrote this".
 *
 * BUILDER — the coding agent that reads the spec at hand-off and asks its questions. A different thing:
 * wherever both could be meant, this one is always "the coding agent".
 *
 * To rename the helper, change HELPER here; the tests and CLAUDE.md quote the strings and need the same word.
 */
export const HELPER = {
  /** a panel title, a tag on a mark, a column head */
  name: 'Agent',
  the: 'the agent',
  The: 'The agent',
  /** possessive: "inked the agent's …" */
  its: "the agent's",
  /** the built-in engine that answers when no AI key is set */
  offline: 'offline agent',
} as const;

export const BUILDER = {
  a: 'a coding agent',
  A: 'A coding agent',
  the: 'the coding agent',
  The: 'The coding agent',
  its: "the coding agent's",
} as const;
