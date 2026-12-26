import type { ReactNode } from 'react';
import { Button } from './button';

/**
 * Brings the next rows into a list that grows in place (ui.md, Show more): "Show 12 more
 * items" where the count is known, "Show more" where it isn't. A list turned a page at a
 * time uses Pager instead.
 */
export function ShowMore({
  left,
  unit = 'item',
  busy = false,
  onClick,
}: {
  /** How many are still to show, when the list knows. */
  left?: number;
  /** What one of them is called: "offer", "item". */
  unit?: string;
  busy?: boolean;
  onClick: () => void;
}): ReactNode {
  if (left !== undefined && left <= 0) return null;
  return (
    <Button busy={busy} onClick={onClick}>
      {left === undefined
        ? 'Show more'
        : `Show ${left.toLocaleString()} more ${unit}${left === 1 ? '' : 's'}`}
    </Button>
  );
}
