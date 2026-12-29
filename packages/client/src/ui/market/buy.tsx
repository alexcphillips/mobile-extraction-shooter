import {
  MARKET,
  MARKET_CATEGORIES,
  cantOrder,
  type ItemDb,
  type MarketCategory,
  type MarketItemGroup,
  type MarketSort,
} from '@mes/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, ChipRow, Empty, Money, ShowMore, Tools } from '../kit';
import { formatMoney } from '../money';
import { LockTag, MarketTile, matcher, usePaged, useSettled, type ItemSpot } from './pieces';

const SORTS: readonly (readonly [MarketSort, string])[] = [
  ['cheap', 'Price ↑'],
  ['dear', 'Price ↓'],
  ['new', 'Newest'],
  ['ending', 'Ending soon'],
];

/**
 * Buy (features/market.md → Browsing by item): one tile per item for sale, with its cheapest
 * price and how many are listed. Items nobody lists can be shown after them, to look one up
 * or place a buy order for it.
 */
export function Buy({
  items,
  version,
  locked,
  start,
  onOpen,
}: {
  items: ItemDb;
  version: number;
  locked: boolean;
  /** A set of items to show alone (a gun's rounds, a slot's parts), named by its label. */
  start: { ids: readonly string[]; label: string } | null;
  onOpen: (spot: ItemSpot) => void;
}): ReactNode {
  const [typed, setTyped] = useState('');
  const query = useSettled(typed).trim();
  const [category, setCategory] = useState<MarketCategory>('all');
  const [loot, setLoot] = useState('');
  const [within, setWithin] = useState(start);
  const [sort, setSort] = useState<MarketSort>('cheap');
  const [listedOnly, setListedOnly] = useState(true);
  const [pages, setPages] = useState(1);

  const path = useMemo(() => {
    const q = new URLSearchParams({ sort });
    if (query) q.set('q', query);
    if (category !== 'all') q.set('category', category);
    if (category === 'loot' && loot) q.set('loot', loot);
    if (within) q.set('items', within.ids.join(','));
    return `/market/items?${q}`;
  }, [query, category, loot, sort, within]);
  const got = usePaged<MarketItemGroup>(path, 'groups', MARKET.itemsPageSize, pages, version);

  // The loot categories, from the items' own ('' is all of them).
  const lootChips = useMemo(() => {
    const set = new Set<string>();
    for (const def of items.values())
      if (def.type === 'loot' && def.category) set.add(def.category);
    return [{ id: '', label: 'All loot' }, ...[...set].sort().map((c) => ({ id: c, label: c }))];
  }, [items]);

  // Every item the filters allow, by name: a search never shows an older one's results.
  const allowed = useMemo(() => {
    const match = matcher(items, typed, category, category === 'loot' ? loot : '');
    const ids = within && new Set(within.ids);
    return new Map(
      [...items.values()]
        .filter((d) => match(d.id) && (!ids || ids.has(d.id)) && !cantOrder(items, d.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((d) => [d.id, d]),
    );
  }, [items, typed, category, loot, within]);
  const tiles = (got?.rows ?? []).filter((g) => allowed.has(g.item));
  // What nobody lists comes after the last listed item, so only once every one of those is in.
  const whole = !!got && got.path === path && got.rows.length >= got.total;
  const unlisted = useMemo(() => {
    if (listedOnly || !whole) return [];
    const listed = new Set(got.rows.map((g) => g.item));
    return [...allowed.keys()].filter((id) => !listed.has(id));
  }, [listedOnly, whole, got, allowed]);
  const room = Math.max(0, pages * MARKET.itemsPageSize - (got?.rows.length ?? 0));
  const extra = unlisted.slice(0, room);
  const left = got
    ? listedOnly
      ? got.total - got.rows.length
      : Math.max(0, allowed.size - tiles.length - extra.length)
    : 0;
  const filtered = typed.trim() !== '' || category !== 'all' || !!within;
  const narrow = (change: () => void): void => {
    change();
    setPages(1);
  };

  return (
    <>
      <Tools
        search={{
          value: typed,
          onChange: (text) => narrow(() => setTyped(text)),
          label: 'Search the market',
        }}
        chips={{
          chips: MARKET_CATEGORIES,
          on: category,
          onPick: (id) =>
            narrow(() => {
              setCategory(id as MarketCategory);
              setLoot('');
              setWithin(null);
            }),
          label: 'Show',
        }}
        sort={{ options: SORTS, value: sort, onChange: (s) => narrow(() => setSort(s)) }}
        toggle={{
          on: listedOnly,
          onChange: (on) => narrow(() => setListedOnly(on)),
          label: 'Only items for sale',
          button: listedOnly ? 'Show unlisted' : 'Hide unlisted',
          title: 'Items nobody is selling now, to look up or place a buy order for',
        }}
      />
      {category === 'loot' && (
        <div className="market-sub">
          <ChipRow
            chips={lootChips}
            on={loot}
            onPick={(id) => narrow(() => setLoot(id))}
            label="Loot category"
          />
        </div>
      )}
      {(within || locked) && (
        <div className="market-sub market-sub-act">
          <b>{within?.label}</b>
          {locked && <LockTag />}
          {within && <Button onClick={() => narrow(() => setWithin(null))}>All items</Button>}
        </div>
      )}
      {!got ? (
        <Empty>Loading…</Empty>
      ) : !tiles.length && !extra.length ? (
        <div className="market-empty">
          <Empty>
            {!listedOnly
              ? 'No item matches. Try another search or category.'
              : filtered
                ? 'None of these are for sale now.'
                : 'Nothing is for sale yet. Items show here as players list what they find.'}
          </Empty>
          {listedOnly && allowed.size > 0 && (
            <Button onClick={() => narrow(() => setListedOnly(false))}>Show unlisted items</Button>
          )}
        </div>
      ) : (
        <>
          <ul className="vendors-grid market-tiles">
            {tiles.map((g) => (
              <MarketTile
                key={g.item}
                items={items}
                id={g.item}
                price={<Money amount={g.price} />}
                note={`${g.listed.toLocaleString()} listed`}
                label={`from ${formatMoney(g.price)}, ${g.listed.toLocaleString()} listed`}
                onClick={() => onOpen({ item: g.item })}
              />
            ))}
            {extra.map((id) => (
              <MarketTile
                key={id}
                items={items}
                id={id}
                note="None listed"
                label="none listed"
                onClick={() => onOpen({ item: id })}
              />
            ))}
          </ul>
          <ShowMore left={left} onClick={() => setPages(pages + 1)} />
        </>
      )}
    </>
  );
}
