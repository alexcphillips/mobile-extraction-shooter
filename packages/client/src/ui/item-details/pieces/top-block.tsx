import type { ReactNode } from 'react';
import { IconButton, Money } from '../../kit';
import { SizeGrid } from './size-grid';

/**
 * The top of every item's panel: its name with the favorite star and close, then its
 * picture whole across the panel at its own proportions on its rarity, with the small
 * size grid in its bottom right corner, then the market price, the category, the weight
 * and whether it was found in raid. With too few listings the market price says so; it never shows the vendor's.
 */
export function TopBlock({
  name,
  category,
  market,
  parts,
  buyFor,
  weight,
  found,
  favorite,
  onFavorite,
  onClose,
  size,
  color,
  picture,
}: {
  name: string;
  category: string;
  /** The market's price; null with no market data. */
  market: number | null;
  /** A gun's fitted parts at their market prices, shown under the bare gun's as "+ parts". */
  parts?: number | undefined;
  /** On a vendor's offer: what it costs there. */
  buyFor?: number | undefined;
  weight: string;
  found: boolean;
  favorite: boolean;
  onFavorite: () => void;
  onClose: () => void;
  size: readonly [number, number];
  color: string;
  picture: string | null;
}): ReactNode {
  return (
    <div className="idp-top">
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
      <div
        className="idp-top-picture"
        style={{ background: `${color}22`, borderColor: `${color}88` }}
      >
        {picture && <img src={picture} alt="" draggable={false} />}
        <SizeGrid size={size} />
      </div>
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

          {found && <span className="idp-found">Found in raid</span>}
        </dl>
      </div>
    </div>
  );
}
