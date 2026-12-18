import type { Hotspot } from '@mes/shared';
import type { ReactNode } from 'react';
import { Empty, Icon, ListRow, Money, Tag } from '../../kit';
import { ROMAN } from '../../kit/parts';
import { useGoing } from '../../market-prices';
import type { SourceView, UsageView } from '../sources';
import { BarterRow } from './barter-row';
import { FactList } from './fact-list';

/*
 * The Usage and Source panels' lists (features/item-details/usage-and-source.md), each one
 * scrolling list of headed groups inside the attached panel.
 */

function Group({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <section className="idp-group">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

/** Hangar levels not yet built, then barters, then quests. */
export function UsageList({ usage }: { usage: UsageView }): ReactNode {
  const { hangar, barters, quests } = usage;
  if (!hangar.length && !barters.length && !quests.length)
    return <Empty>Nothing takes it yet.</Empty>;
  return (
    <>
      {hangar.length > 0 && (
        <Group title="Hangar construction">
          {hangar.map((h) => (
            <ListRow
              key={h.key}
              name={h.module}
              meta={`Level ${ROMAN[h.level]}`}
              value={`×${h.count.toLocaleString('en-US')}`}
            />
          ))}
        </Group>
      )}
      {barters.length > 0 && (
        <Group title="Barters">
          {barters.map((b) => (
            <BarterRow key={b.key} barter={b} />
          ))}
        </Group>
      )}
      {quests.length > 0 && (
        <Group title="Quests">
          <FactList lines={quests} />
        </Group>
      )}
    </>
  );
}

/** The market's cheapest and how many are listed; opens the market on the item. */
function MarketRow({ id, onOpen }: { id: string; onOpen?: (() => void) | undefined }): ReactNode {
  const going = useGoing(id);
  return (
    <ListRow
      name="Market"
      meta={
        going === undefined
          ? 'Looking…'
          : going === null
            ? 'None listed now'
            : `${going.listed.toLocaleString('en-US')} listed`
      }
      value={going ? <Money amount={going.price} /> : undefined}
      onClick={onOpen}
    />
  );
}

const RARITY_LABEL: Record<Hotspot['rarity'], string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
};

/** The market, vendors that sell it or barter it, then the hotspot maps. */
export function SourceList({
  id,
  source,
  inRaid,
  onMarket,
}: {
  id: string;
  source: SourceView;
  /** In a raid the market can't be asked or opened. */
  inRaid: boolean;
  onMarket?: (() => void) | undefined;
}): ReactNode {
  const { market, vendors, barters, hotspots } = source;
  const showMarket = market && !inRaid;
  if (!showMarket && !vendors.length && !barters.length && !hotspots.length)
    return <Empty>Nowhere gives it yet.</Empty>;
  return (
    <>
      {showMarket && (
        <Group title="Market">
          <MarketRow id={id} onOpen={onMarket} />
        </Group>
      )}
      {(vendors.length > 0 || barters.length > 0) && (
        <Group title="Vendors">
          {vendors.map((v) => (
            <ListRow
              key={v.key}
              name={`${v.vendor} ${ROMAN[v.level]}`}
              meta={
                v.locked ? (
                  <Tag kind="lock">
                    <Icon name="lock" size={10} /> LV {ROMAN[v.level]}
                  </Tag>
                ) : undefined
              }
              value={<Money amount={v.price} />}
              dim={v.locked}
            />
          ))}
          {barters.map((b) => (
            <BarterRow key={b.key} barter={b} />
          ))}
        </Group>
      )}
      {hotspots.length > 0 && (
        <Group title="Maps">
          {hotspots.map((h) => (
            <ListRow
              key={h.map}
              name={h.name}
              meta={h.place}
              value={<span className={`idp-rarity is-${h.rarity}`}>{RARITY_LABEL[h.rarity]}</span>}
            />
          ))}
        </Group>
      )}
    </>
  );
}
