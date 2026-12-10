/**
 * Grove → plain Markdown: the spec, and the same spec with its ticks in the margin.
 */
import type { FileMap, Spec } from '../types';
import { specMarkdown } from '../spec';

export function markdownFiles(spec: Spec): FileMap {
  return {
    'SPEC.md': specMarkdown(spec),
    'SPEC.ticked.md': specMarkdown(spec, { ticks: true }),
  };
}
