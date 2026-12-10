import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useGrove } from '../lib/store';

/** The three pages of a student's sheet, in the order the bar lists them. */
const PAGES = [
  ['sheet', 'Sheet', ''],
  ['spec', 'Spec', '/spec'],
  ['record', 'Record', '/record'],
] as const;

export type StudentPageName = (typeof PAGES)[number][0];

/**
 * The bar on top of every page of a student's sheet — the sheet itself, its spec, "Your record". The same links
 * in the same places on all three: Sheet · Spec · Record, then Course when Grove was opened from one; the page
 * being read is the pressed one. What stands beside the wordmark (the sheet's title, whether it is saved) is the
 * page's own and comes in as children.
 */
export function StudentBar(p: { treeId: string; current: StudentPageName; children?: ReactNode }) {
  const returnUrl = useGrove((s) => s.me?.launch.returnUrl);
  const base = `/sheet/${p.treeId}`;
  return (
    <header className="bar student-bar">
      <Link className="wordmark" to="/" aria-label="Grove">Grove</Link>
      {p.children ? (
        <>
          <span className="bar-sep" aria-hidden="true" />
          {p.children}
        </>
      ) : null}
      <span className="bar-spacer" />
      <nav className="bar-nav" aria-label="This sheet">
        {PAGES.map(([name, label, path]) => (
          <Link key={name} className="bar-link" to={`${base}${path}`} aria-current={name === p.current ? 'page' : undefined}>{label}</Link>
        ))}
        {returnUrl ? <a className="bar-link" href={returnUrl}>Course</a> : null}
      </nav>
    </header>
  );
}
