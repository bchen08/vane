/**
 * Small pieces the hand-off block and the spec page share: a popover that closes itself,
 * the export menu (names only), a copy button, and what a coding agent is called in a word or two.
 */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { ExportTarget, ProjectType } from '../../../shared/types';
import { Check, Copy, Cross, Download } from '../ui/icons';

/** The server's name for its built-in agent (server/handoff.ts). On the page it is "Dry run". */
const DRY_RUN_AGENT = 'Dry-run agent';
export function askedBy(name?: string | null): string {
  if (!name) return 'Coding agent';
  return name === DRY_RUN_AGENT ? 'Dry run' : name;
}

/**
 * A popover closes on Escape or on a press outside `within` (the box that holds both the button that
 * opened it and the popover). Escape hands focus back to that button.
 */
export function useDismiss(open: boolean, close: () => void, within: RefObject<HTMLElement | null>) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (within.current && !within.current.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const opener = within.current?.querySelector<HTMLElement>('[aria-expanded]');
      closeRef.current();
      opener?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, within]);
}

/** Copies `text`. The icon says how it went; nothing else is printed. */
export function CopyButton({ text, what }: { text: string; what: string }) {
  const [went, setWent] = useState<null | 'ok' | 'no'>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    let how: 'ok' | 'no' = 'ok';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      how = 'no';
    }
    setWent(how);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setWent(null), 1800);
  };
  const said = went === 'ok' ? 'Copied' : went === 'no' ? 'Not copied. Select it and copy by hand.' : '';
  return (
    <>
      <button
        type="button" className={`icon-btn ho-copy${went ? ` is-${went}` : ''}`}
        aria-label={`Copy ${what}`} title={said || `Copy ${what}`} onClick={copy}
      >
        {went === 'ok' ? <Check size={16} /> : went === 'no' ? <Cross size={16} /> : <Copy size={16} />}
      </button>
      <span className="sr-only" role="status">{said}</span>
    </>
  );
}

/** What can be taken away. Figma is for screens, so it is offered only on an app. */
const EXPORTS: { target: ExportTarget; name: string; title: string }[] = [
  { target: 'speckit', name: 'Spec Kit', title: 'Laid out for GitHub Spec Kit' },
  { target: 'kiro', name: 'Kiro', title: 'Requirements, design and tasks for a Kiro spec folder' },
  { target: 'figma', name: 'Figma', title: 'The screens, for Figma Specs' },
  { target: 'markdown', name: 'Markdown', title: 'One file any coding agent can read' },
  { target: 'record', name: 'Full record', title: 'Every step in order, pencil included. For people, not for a coding agent.' },
];

/** "Export": one button, a menu of names, each a download. */
export function ExportMenu(p: { treeId: string; project: ProjectType; up?: boolean; right?: boolean; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), box);
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('a')?.focus();
  }, [open]);

  const items = EXPORTS.filter((x) => x.target !== 'figma' || p.project === 'app');
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const links = [...(menu.current?.querySelectorAll<HTMLElement>('a') ?? [])];
    const at = links.indexOf(document.activeElement as HTMLElement);
    const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : null;
    if (to === null || links.length === 0) return;
    e.preventDefault();
    links[(to + links.length) % links.length].focus();
  };

  return (
    <span className="ho-anchor" ref={box}>
      <button
        type="button" className={p.small ? 'btn btn--sm' : 'btn'} aria-haspopup="menu" aria-expanded={open}
        title="A coding agent gets only ink on the living line: never pencil, erased marks or cut branches."
        onClick={() => setOpen((o) => !o)}
      >
        <Download size={p.small ? 14 : 16} /> Export
      </button>
      {open && (
        <div className={`pop ho-pop ho-pop--menu${p.up ? ' ho-pop--up' : ''}${p.right ? ' ho-pop--right' : ''}`}>
          <div className="menu" role="menu" aria-label="Export" ref={menu} onKeyDown={onKey}>
            {items.map((x) => (
              <a
                key={x.target} role="menuitem" className={x.target === 'record' ? 'ho-menu-last' : undefined}
                href={`/api/trees/${p.treeId}/export/${x.target}`} download title={x.title}
                onClick={() => setOpen(false)}
              >
                {x.name}
              </a>
            ))}
          </div>
        </div>
      )}
    </span>
  );
}
