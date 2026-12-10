/*
 * The few icons the instructor pages need that ui/icons.tsx does not have. Same grid and stroke:
 * 20 × 20, 1.5px on screen, round caps and joins, stroke = currentColor, decorative by default.
 */
import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 16, children, ...rest }: IconProps & { children: ReactNode }) {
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

/** To the end of the record. */
export const ToEnd = (p: IconProps) => (
  <Svg {...p}><path d="M6 4.5l5.5 5.5L6 15.5" /><path d="M14.5 5v10" /></Svg>
);
/** Reopen a handed-in sheet: an open lock. */
export const Unlock = (p: IconProps) => (
  <Svg {...p}><rect x="4.5" y="9" width="11" height="8" rx="1.5" /><path d="M7 9V6.5a3 3 0 0 1 5.8-1" /></Svg>
);
