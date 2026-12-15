import type { ReactNode } from 'react';
import { Tag } from './badge';
import { Icon } from './icon';

/**
 * An offer or listing (ui.md, Item card): the picture on its rarity, a rarity edge under it,
 * the name (an amount such as ×30 in muted) and the price below. With onClick the card is
 * the tap target. `locked`: the requirement ("Lv II"), shown as a lock tag on a dimmed,
 * gray card that still opens, so the player can see what it needs.
 */
export function ItemCard({
  name,
  amount,
  rarity,
  art,
  price,
  locked,
  label,
  onClick,
}: {
  name: string;
  /** Shown from 2, after the name: ×30. */
  amount?: number | undefined;
  rarity: string;
  art?: string | null;
  /** Usually a <Money>, or a barter's items. */
  price: ReactNode;
  locked?: string | undefined;
  /** The whole card for screen readers, when its parts alone don't say it. */
  label?: string | undefined;
  onClick?: () => void;
}): ReactNode {
  const inside = (
    <>
      <span className="ui-card-art" style={{ ['--rarity' as string]: rarity }}>
        {art && <img src={art} alt="" draggable={false} />}
      </span>
      <span className="ui-card-name">
        {name}
        {amount !== undefined && amount > 1 && (
          <span className="ui-card-amount"> ×{amount.toLocaleString('en-US')}</span>
        )}
      </span>
      <span className="ui-card-price">{price}</span>
      {locked && (
        <Tag kind="lock">
          <Icon name="lock" size={10} /> {locked}
        </Tag>
      )}
    </>
  );
  const cls = `ui-card${locked ? ' is-locked' : ''}`;
  return onClick ? (
    <button type="button" className={cls} aria-label={label} onClick={onClick}>
      {inside}
    </button>
  ) : (
    <div className={cls} aria-label={label}>
      {inside}
    </div>
  );
}
