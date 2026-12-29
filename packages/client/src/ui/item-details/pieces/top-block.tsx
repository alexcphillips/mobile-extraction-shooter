import type { ReactNode } from 'react';
import { IconButton, Money } from '../../kit';
import { SizeGrid } from './size-grid';

/**
 * The panel's title row: the item's name with the favorite star and close. It sits above
 * what scrolls, so the panel can be closed from anywhere in it.
 */
export function TitleRow({
  name,
  favorite,
  onFavorite,
  onClose,
}: {
  name: string;
  favorite: boolean;
  onFavorite: () => void;
  onClose: () => void;
}): ReactNode {
  return (
    <header className="idp-top-head">
      <h2>{name}</h2>
      <button
        type="button"
        className={`idp-fav${favorite ? ' on' : ''}`}
        aria-pressed={favorite}
        aria-label="Favorite"
        title="Favorites are starred, and light up where they turn up in a body, a container or on the ground"
        onClick={onFavorite}
      >
        {favorite ? '★' : '☆'}
      </button>
      <IconButton icon="close" label="Close" onClick={onClose} />
    </header>
  );
}

/**
 * The top of every item's panel, under its title row: its picture whole across the panel at
 * its own proportions on its rarity, with what vendors pay for it in the top left corner
 * and the small size grid in the bottom right, then the market price, the category, the
 * weight and whether it was found in raid. With too few listings the market price says so;
 * it never shows the vendor's.
 */
export function TopBlock({
  vendor,
  category,
  market,
  parts,
  buyFor,
  weight,
  found,
  count,
  size,
  color,
  picture,
  first,
}: {
  /** What a vendor pays for the copy shown, the whole stack; null when none buys it. */
  vendor: number | null;
  category: string;
  /** The market's price; null with no market data. */
  market: number | null;
  /** A gun's fitted parts at their market prices, shown under the bare gun's as "+ parts". */
  parts?: number | undefined;
  /** On a vendor's offer: what it costs there. */
  buyFor?: number | undefined;
  weight: string;
  /** How many of it were found in raid, of `count`. */
  found: number;
  count: number;
  size: readonly [number, number];
  color: string;
  picture: string | null;
  /** Shown between the picture and the facts: a type's stats, where they matter most. */
  first?: ReactNode;
}): ReactNode {
  return (
    <div className="idp-top">
      <div
        className="idp-top-picture"
        style={{ background: `${color}22`, borderColor: `${color}88` }}
      >
        {picture && <img src={picture} alt="" draggable={false} />}
        {vendor !== null && (
          <span className="idp-vendor" title="What any vendor pays for it">
            <span className="idp-vendor-label">Vendors pay</span>
            <Money amount={vendor} />
            {count > 1 && (
              <span className="idp-vendor-each">
                <Money amount={Math.floor(vendor / count)} /> each
              </span>
            )}
          </span>
        )}
        <SizeGrid size={size} />
      </div>
      {first}
      <div className="idp-top-body">
        <dl className="idp-top-facts">
          {buyFor !== undefined && (
            <div>
              <dt>Costs</dt>
              <dd>
                <Money amount={buyFor} />
              </dd>
            </div>
          )}
          <div>
            <dt>Market</dt>
            <dd>{market === null ? <i>No market data</i> : <Money amount={market} />}</dd>
          </div>
          {parts !== undefined && parts > 0 && (
            <div className="idp-top-parts">
              <dt>Parts</dt>
              <dd>
                + <Money amount={parts} />
              </dd>
            </div>
          )}
          <div>
            <dt>Category</dt>
            <dd>{category}</dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd>{weight}</dd>
          </div>

          {found > 0 && (
            <span className="idp-found">
              {found < count
                ? `${found.toLocaleString()} of ${count.toLocaleString()} found in raid`
                : 'Found in raid'}
            </span>
          )}
        </dl>
      </div>
    </div>
  );
}
