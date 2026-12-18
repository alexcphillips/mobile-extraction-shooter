import type { ReactNode } from 'react';
import { Icon, Tag } from '../../kit';
import { ROMAN } from '../../kit/parts';
import type { BarterView } from '../sources';

/** A small picture of an item on its rarity; outlined red when the stash is short of it. */
function Tile({
  name,
  picture,
  color,
  short = false,
}: {
  name: string;
  picture: string | null;
  color: string;
  short?: boolean;
}): ReactNode {
  return (
    <span
      className={`idp-barter-tile${short ? ' is-short' : ''}`}
      style={{ background: `${color}33`, borderColor: short ? undefined : color }}
      title={short ? `${name}: not enough` : name}
    >
      {picture ? <img src={picture} alt={name} draggable={false} /> : <span>{name}</span>}
    </span>
  );
}

/**
 * A barter (usage-and-source.md: one barter row for both panels): what it gives and from
 * whom, "Insufficient materials" when the stash is short, a tile for each input with no
 * counts (a short one outlined red), and a lock with the level a vendor needs. With `go`
 * the whole row opens the barter at its vendor.
 */
export function BarterRow({ barter: b }: { barter: BarterView }): ReactNode {
  const r = b.result;
  const inside = (
    <>
      <span className="idp-barter-head">
        <Tile name={r.name} picture={r.picture} color={r.color} />
        <span className="idp-barter-text">
          <span className="idp-barter-name">
            {r.name}
            {r.count > 1 && <span className="idp-barter-count"> ×{r.count}</span>}
          </span>
          <span className="idp-barter-vendor">
            {b.vendor} {ROMAN[b.level]}
          </span>
        </span>
        {b.locked && (
          <Tag kind="lock">
            <Icon name="lock" size={10} /> LV {ROMAN[b.level]}
          </Tag>
        )}
        {b.go && <Icon name="chevron" size={14} />}
      </span>
      {b.short && <span className="idp-barter-short">Insufficient materials</span>}
      <span className="idp-barter-inputs" aria-label="Takes">
        {b.inputs.map((i) => (
          <Tile key={i.id} name={i.name} picture={i.picture} color={i.color} short={i.short} />
        ))}
      </span>
    </>
  );
  const cls = `idp-barter${b.locked ? ' is-locked' : ''}`;
  return b.go ? (
    <button
      type="button"
      className={cls}
      onClick={b.go}
      aria-label={`View ${r.name} at ${b.vendor}`}
    >
      {inside}
    </button>
  ) : (
    <div className={cls}>{inside}</div>
  );
}
