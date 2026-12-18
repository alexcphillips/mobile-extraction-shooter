import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { tileText } from './parts';

/**
 * The inventory tile (ui.md, Item tile): its rarity's fill and edge, the name top-left and
 * the count bottom-right in fixed corners that never overlap (tileText decides how many
 * lines of name fit), the short name on a tile one cell wide, an accent strip down a
 * favorite's left edge and a check in the bottom-right corner for found in raid, the count
 * moving left of it. Sized from
 * `cell`; the grids place it, a slot stretches it, and the rest of a div's attributes
 * (data-ref, the drag's pointer handlers) pass through.
 */
export function InventoryTile({
  name,
  shortName,
  count,
  sub,
  big = false,
  w,
  h,
  cell = 48,
  rarity,
  art,
  favorite = false,
  found = false,
  className,
  style,
  children,
  ...rest
}: {
  name: string;
  shortName?: string | undefined;
  /** A stack's size (shown from 2), or a badge's text such as rounds loaded "17/30". */
  count?: number | string | undefined;
  /** A line under the name in muted, where there's room: the caliber a gun takes. */
  sub?: string | undefined;
  /** A gun's rounds: larger where the tile has room. */
  big?: boolean | undefined;
  w: number;
  h: number;
  /** The grid's cell in pixels. */
  cell?: number | undefined;
  /** The rarity's color (RARITY_COLORS). */
  rarity: string;
  /** The picture, as a data URL; or pass the picture as children. */
  art?: string | null | undefined;
  favorite?: boolean | undefined;
  found?: boolean | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className' | 'style'>): ReactNode {
  const label = w === 1 ? (shortName ?? name) : name;
  const shown =
    typeof count === 'number' ? (count > 1 ? count.toLocaleString('en-US') : '') : (count ?? '');
  const t = tileText({ w, h, cell, count: shown, big, found });
  return (
    <div
      title={name}
      {...rest}
      className={`ui-tile${t.size < 10 ? ' tight' : ''}${favorite ? ' favorite' : ''}${found ? (t.stacked ? ' found stacked' : ' found') : ''}${className ? ` ${className}` : ''}`}
      style={{
        ['--w' as string]: w,
        ['--h' as string]: h,
        ['--cell' as string]: `${cell}px`,
        ['--rarity' as string]: rarity,
        ['--lines' as string]: t.lines,
        ['--clear' as string]: `${t.clear}px`,
        ['--badge' as string]: `${t.badge}px`,
        ['--count-row' as string]: `${t.countSize + 1}px`,
        ...style,
      }}
    >
      {art && <img className="ui-tile-art" src={art} alt="" draggable={false} />}
      {children}
      <span className="ui-tile-name">
        {label}
        {sub && t.lines >= 2 && <span className="ui-tile-sub">{sub}</span>}
      </span>
      {shown && (
        <span className={`ui-tile-count${t.countSize > t.size ? ' big' : ''}`}>{shown}</span>
      )}
      {found && (
        <span className="ui-tile-found" role="img" aria-label="Found in raid">
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2.2 5.2 4.2 7.2 7.8 3" />
          </svg>
        </span>
      )}
    </div>
  );
}
