/*
 * Grove's icons: clean line icons drawn on a 20 × 20 grid, one stroke weight (1.5px at any size),
 * round caps and joins, stroke = currentColor. Decorative by default (aria-hidden) — label the button,
 * not the icon. Names are stable: other screens import them; add, never rename.
 */
import type { ReactNode, SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 16, children, ...rest }: IconProps & { children: ReactNode }) {
  // keep the line 1.5px on screen whatever size the icon is drawn at
  const stroke = Math.round((1.5 * 20 / Math.max(8, size)) * 100) / 100;
  return (
    <svg
      width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}
    >
      {children}
    </svg>
  );
}

/* ── the three hands: pencil (the AI), nib (reword), eraser (rub out) ── */
export const Pencil = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 16.5l.9-3.4 9.2-9.2a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2l-9.2 9.2-3.4.9z" /><path d="M12.2 5.3l2.5 2.5" /></Svg>
);
export const Nib = (p: IconProps) => (
  <Svg {...p}><path d="M10 2.5l4 6.2-2.2 7.3H8.2L6 8.7l4-6.2z" /><path d="M10 3.5v6" /><circle cx="10" cy="10.7" r="1.2" /><path d="M7.5 18h5" /></Svg>
);
export const Eraser = (p: IconProps) => (
  <Svg {...p}><path d="M6.6 16L3.4 12.8a1.4 1.4 0 0 1 0-2L10.2 4a1.4 1.4 0 0 1 2 0l4.4 4.4a1.4 1.4 0 0 1 0 2L11 16H6.6z" /><path d="M6.8 7.4l6.4 6.4" /><path d="M11 16h6" /></Svg>
);
export const Shears = (p: IconProps) => (
  <Svg {...p}><circle cx="5.5" cy="5.5" r="2.2" /><circle cx="5.5" cy="14.5" r="2.2" /><path d="M7.3 6.9l9.2 8.1" /><path d="M7.3 13.1L16.5 5" /></Svg>
);

/* ── marks of state ── */
export const TickMark = (p: IconProps) => (
  <Svg {...p}><path d="M4 10.5l4 4 8-9" /></Svg>
);
export const Check = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 10.5l3.7 3.7 7.3-8.2" /></Svg>
);
export const Cross = (p: IconProps) => (
  <Svg {...p}><path d="M5 5l10 10" /><path d="M15 5L5 15" /></Svg>
);
export const Circle = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /></Svg>
);
export const CheckCircle = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /><path d="M6.8 10.3l2.2 2.2 4.2-4.7" /></Svg>
);
export const CrossCircle = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /><path d="M7.5 7.5l5 5" /><path d="M12.5 7.5l-5 5" /></Svg>
);
export const Dot = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="2.25" fill="currentColor" stroke="none" /></Svg>
);
export const Lock = (p: IconProps) => (
  <Svg {...p}><rect x="4.5" y="9" width="11" height="8" rx="1.5" /><path d="M7 9V6.5a3 3 0 0 1 6 0V9" /></Svg>
);
export const Info = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /><path d="M10 9.3v4.2" /><path d="M10 6.5v.1" /></Svg>
);
export const Alert = (p: IconProps) => (
  <Svg {...p}><path d="M10 3.5l7 12.5H3l7-12.5z" /><path d="M10 8.5v3.5" /><path d="M10 14v.1" /></Svg>
);
export const Question = (p: IconProps) => (
  <Svg {...p}><path d="M7.2 7.3C7.5 5.3 8.6 4.2 10.3 4.2c1.9 0 3.1 1.1 3.1 2.8 0 2.5-3.1 2.5-3.2 5.3" /><path d="M10.2 15.6v.1" /></Svg>
);
export const Help = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /><path d="M8 8.2c.2-1.3 1-2 2.1-2 1.2 0 2 .8 2 1.9 0 1.6-2 1.7-2.1 3.4" /><path d="M10 13.9v.1" /></Svg>
);

/* ── growing things ── */
export const Leaf = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 15.5C4 9 8 4.5 16 4c.4 8-3.6 12.2-10 11.8" /><path d="M4.5 15.8C6.5 12 9 9.5 12 7.8" /></Svg>
);
export const Sprout = (p: IconProps) => (
  <Svg {...p}><path d="M10 17v-6.5" /><path d="M10 10.5C9.8 7.8 8 6.3 4.8 6.1c.1 3 1.9 4.6 5.2 4.4z" /><path d="M10 8.7c.3-2.8 2.1-4.2 5.2-4.4 0 3-1.9 4.6-5.2 4.4z" /><path d="M6.5 17h7" /></Svg>
);
export const Seed = (p: IconProps) => (
  <Svg {...p}><path d="M10 3.5c3.2 2.2 4.6 5 3.8 8-.6 2.4-2 4.1-3.8 5-1.9-1-3.2-2.7-3.8-5-.8-3 .6-5.8 3.8-8z" /><path d="M10 7.7V13" /></Svg>
);
/** A branch forking off a stem. */
export const Fork = (p: IconProps) => (
  <Svg {...p}><path d="M6 17V3" /><path d="M6 12c4.5 0 7.5-2.2 7.5-6" /><circle cx="13.5" cy="4.5" r="1.5" /></Svg>
);
export const Branch = Fork;
/** A cut branch bound back on. */
export const Graft = (p: IconProps) => (
  <Svg {...p}><path d="M6.8 17c.3-2.8 1.1-5 2.6-6.8" /><path d="M10.8 8.7c1.2-1.5 2.8-3.3 4.4-5.6" /><path d="M8.2 8.5l3.6 2.8" /><path d="M9 7.4l3.6 2.8" /></Svg>
);

/* ── arrows ── */
export const ArrowLeft = (p: IconProps) => (
  <Svg {...p}><path d="M16 10H4" /><path d="M9 5l-5 5 5 5" /></Svg>
);
export const ArrowRight = (p: IconProps) => (
  <Svg {...p}><path d="M4 10h12" /><path d="M11 5l5 5-5 5" /></Svg>
);
export const ArrowUp = (p: IconProps) => (
  <Svg {...p}><path d="M10 16V4" /><path d="M5 9l5-5 5 5" /></Svg>
);
export const ArrowDown = (p: IconProps) => (
  <Svg {...p}><path d="M10 4v12" /><path d="M5 11l5 5 5-5" /></Svg>
);
export const ChevronLeft = (p: IconProps) => (
  <Svg {...p}><path d="M12.5 4.5L7 10l5.5 5.5" /></Svg>
);
export const ChevronRight = (p: IconProps) => (
  <Svg {...p}><path d="M7.5 4.5L13 10l-5.5 5.5" /></Svg>
);
export const ChevronUp = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 12.5L10 7l5.5 5.5" /></Svg>
);
export const ChevronDown = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 7.5L10 13l5.5-5.5" /></Svg>
);
export const Undo = (p: IconProps) => (
  <Svg {...p}><path d="M7.5 4.5L3.8 8.2l3.7 3.7" /><path d="M4 8.2h7.8a4 4 0 0 1 0 8H8.5" /></Svg>
);
export const External = (p: IconProps) => (
  <Svg {...p}><path d="M11.5 4H16v4.5" /><path d="M16 4l-6.5 6.5" /><path d="M14 11.5V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15V7.5A1.5 1.5 0 0 1 5 6h3.5" /></Svg>
);

/* ── plain actions ── */
export const Plus = (p: IconProps) => (
  <Svg {...p}><path d="M10 4.5v11" /><path d="M4.5 10h11" /></Svg>
);
export const Minus = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 10h11" /></Svg>
);
export const Mic = (p: IconProps) => (
  <Svg {...p}><rect x="7.5" y="3" width="5" height="9" rx="2.5" /><path d="M5 9.5a5 5 0 0 0 10 0" /><path d="M10 14.5V17" /><path d="M7.5 17h5" /></Svg>
);
export const Eye = (p: IconProps) => (
  <Svg {...p}><path d="M2.5 10C4.5 6.7 7 5.2 10 5.2s5.5 1.5 7.5 4.8c-2 3.3-4.5 4.8-7.5 4.8S4.5 13.3 2.5 10z" /><circle cx="10" cy="10" r="2.3" /></Svg>
);
export const Download = (p: IconProps) => (
  <Svg {...p}><path d="M10 3.5v9" /><path d="M6.2 9l3.8 3.8L13.8 9" /><path d="M4 16.5h12" /></Svg>
);
export const Copy = (p: IconProps) => (
  <Svg {...p}><rect x="7" y="7" width="9.5" height="9.5" rx="1.5" /><path d="M13 7V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v6.5A1.5 1.5 0 0 0 5 13h2" /></Svg>
);
export const LinkIcon = (p: IconProps) => (
  <Svg {...p}><path d="M8.5 11.5a3.2 3.2 0 0 0 4.5 0l2.6-2.6a3.2 3.2 0 0 0-4.5-4.5l-1 1" /><path d="M11.5 8.5a3.2 3.2 0 0 0-4.5 0l-2.6 2.6a3.2 3.2 0 0 0 4.5 4.5l1-1" /></Svg>
);
export const Trash = (p: IconProps) => (
  <Svg {...p}><path d="M4 5.5h12" /><path d="M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" /><path d="M5.5 5.5l.7 10a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-10" /></Svg>
);
export const Search = (p: IconProps) => (
  <Svg {...p}><circle cx="9" cy="9" r="5.25" /><path d="M13 13l3.5 3.5" /></Svg>
);
export const More = (p: IconProps) => (
  <Svg {...p}><path d="M5 10v.1" /><path d="M10 10v.1" /><path d="M15 10v.1" /></Svg>
);
export const Play = (p: IconProps) => (
  <Svg {...p}><path d="M6.5 4.5l9 5.5-9 5.5v-11z" /></Svg>
);
export const Pause = (p: IconProps) => (
  <Svg {...p}><path d="M7 4.5v11" /><path d="M13 4.5v11" /></Svg>
);
export const Sliders = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 6h13" /><path d="M3.5 14h13" /><path d="M7.5 4.2v3.6" /><path d="M12.5 12.2v3.6" /></Svg>
);
export const Settings = Sliders;

/* ── things ── */
export const Clock = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="10" r="7.25" /><path d="M10 6v4.2l2.8 1.8" /></Svg>
);
export const Flag = (p: IconProps) => (
  <Svg {...p}><path d="M5 17V3.5" /><path d="M5 4.2c3.2-1.2 5.4 1.4 9.8.2-.8 1.8-.8 4 0 5.8-4.4 1.2-6.6-1.4-9.8-.2" /></Svg>
);
export const Note = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 4h11v8.5l-4 4h-7V4z" /><path d="M11.5 16.5v-4h4" /></Svg>
);
export const Phone = (p: IconProps) => (
  <Svg {...p}><rect x="6" y="2.5" width="8" height="15" rx="1.5" /><path d="M9.2 14.8h1.6" /></Svg>
);
/** A pane at the right of the page: the brief, read beside the sheet. */
export const PanelRight = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="4" width="14" height="12" rx="1.5" /><path d="M12 4v12" /></Svg>
);
export const Desktop = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="4" width="14" height="9.5" rx="1.5" /><path d="M7 16.5h6" /><path d="M10 13.5v3" /></Svg>
);
export const Shield = (p: IconProps) => (
  <Svg {...p}><path d="M10 3c1.9 1.2 3.9 1.8 6 2 .3 5.6-1.7 9.5-6 12-4.3-2.5-6.3-6.4-6-12 2.1-.2 4.1-.8 6-2z" /><path d="M7.4 10.1l1.9 2 3.5-4.1" /></Svg>
);
export const Person = (p: IconProps) => (
  <Svg {...p}><circle cx="10" cy="6.5" r="3" /><path d="M4.2 16.5c.5-3.2 2.5-4.8 5.8-4.8s5.3 1.6 5.8 4.8" /></Svg>
);
export const Speech = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 4.5h13V13H9.5l-3.8 3v-3H3.5V4.5z" /></Svg>
);
