import type { ReactNode } from 'react';

/**
 * How far along something is (ui.md, Progress bar): a sunk track filled from the left.
 * The screen gives it a width and, where it must, a height through `className`; the fill
 * and its colors are the kit's. `worn` is a share of the track lost for good, hatched at
 * its right end (a repaired armor's max).
 */
export function ProgressBar({
  value,
  max = 1,
  tone = 'accent',
  worn = 0,
  className = '',
}: {
  value: number;
  /** What `value` is out of; zero or less shows the bar full. */
  max?: number;
  /** The fill: accent (XP), vendor (the page's vendor color), gain (met), soft (a plain amount). */
  tone?: 'accent' | 'vendor' | 'gain' | 'soft';
  /** 0–1 of the track, from the right. */
  worn?: number;
  className?: string;
}): ReactNode {
  const share = (n: number): string => `${Math.max(0, Math.min(1, n)) * 100}%`;
  return (
    <span className={`ui-bar ui-bar-${tone} ${className}`} aria-hidden="true">
      <i className="ui-bar-fill" style={{ width: share(max <= 0 ? 1 : value / max) }} />
      {worn > 0 && <i className="ui-bar-worn" style={{ width: share(worn) }} />}
    </span>
  );
}
