import type { ReactNode } from 'react';

/**
 * A list row's picture (ui.md, List row): an item on its rarity's color with its count, or,
 * for a row that isn't an item, a sign (an icon, a $) on a plain cell so the names line up.
 */
export function RowArt({
  art,
  rarity,
  count = 1,
  children,
}: {
  /** The picture, as a data URL. */
  art?: string | null | undefined;
  /** The rarity's color (RARITY_COLORS); left out, a plain cell. */
  rarity?: string | undefined;
  /** A stack's size, shown from 2. */
  count?: number;
  /** The sign, in place of a picture. */
  children?: ReactNode;
}): ReactNode {
  return (
    <span className="ui-row-art" style={rarity ? { ['--rarity' as string]: rarity } : undefined}>
      {art && <img src={art} alt="" draggable={false} />}
      {children}
      {count > 1 && <span className="ui-row-art-count">×{count.toLocaleString('en-US')}</span>}
    </span>
  );
}
