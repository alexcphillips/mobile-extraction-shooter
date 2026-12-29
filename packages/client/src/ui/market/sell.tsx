import {
  MARKET,
  cantOrder,
  createItem,
  itemDef,
  marketFloor,
  orderStock,
  type ItemDb,
  type MarketWantedGroup,
  type Profile,
} from '@mes/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { Empty, ListRow, Money, ShowMore, Tools } from '../kit';
import { useMarketPrices } from '../market-prices';
import { formatMoney } from '../money';
import {
  Art,
  Fitted,
  ItemName,
  LockTag,
  MarketTile,
  copyKey,
  matcher,
  stashCopies,
  usePaged,
  useSettled,
  type ItemSpot,
} from './pieces';

/** What in the stash can fill buy orders: how many of each item, found in raid and plain. */
export function fillable(items: ItemDb, profile: Profile): Map<string, number> {
  const ids = new Set<string>();
  const add = (grid: Profile['stash'][number]): void => {
    for (const g of grid.items) {
      ids.add(g.item.item);
      if (g.item.grid) add(g.item.grid);
    }
  };
  profile.stash.forEach(add);
  const out = new Map<string, number>();
  for (const id of ids) {
    if (cantOrder(items, id)) continue;
    const n = orderStock(profile, items, id);
    if (n > 0) out.set(id, n);
  }
  return out;
}

type Show = 'yours' | 'wanted' | 'cant';

/**
 * Sell (features/market.md): what in the stash can go on the market, each with the best a
 * buyer offers now or else its market price. Buyers want is every buy order, one tile per
 * item, held or not. The rest of the stash says why it can't be listed.
 */
export function Sell({
  items,
  profile,
  version,
  locked,
  slotsLeft,
  have,
  onOpen,
}: {
  items: ItemDb;
  profile: Profile;
  version: number;
  locked: boolean;
  slotsLeft: number;
  /** What the stash holds that can fill buy orders. */
  have: ReadonlyMap<string, number>;
  onOpen: (spot: ItemSpot) => void;
}): ReactNode {
  const [typed, setTyped] = useState('');
  const query = useSettled(typed).trim();
  const [show, setShow] = useState<Show>('yours');
  const [pages, setPages] = useState(1);
  const prices = useMarketPrices();

  const copies = useMemo(() => stashCopies(items, profile), [items, profile]);
  const can = copies.filter((c) => !c.why);
  const cant = copies.filter((c) => c.why);

  // The bids on what the stash holds, whichever part of it shows.
  const heldPath = have.size
    ? `/market/wanted?${new URLSearchParams({ items: [...have.keys()].slice(0, MARKET.maxItemFilter).join(',') })}`
    : null;
  const held = usePaged<MarketWantedGroup>(heldPath, 'groups', MARKET.itemsPageSize, 2, version);
  const bids = new Map((held?.rows ?? []).map((g) => [g.item, g]));
  const wantedPath =
    show === 'wanted' ? `/market/wanted?${new URLSearchParams(query ? { q: query } : {})}` : null;
  const wanted = usePaged<MarketWantedGroup>(
    wantedPath,
    'groups',
    MARKET.itemsPageSize,
    pages,
    version,
  );

  const match = matcher(items, typed);
  const rows = (show === 'cant' ? cant : can).filter((c) => match(c.item.item));
  // Buyers want these too, but the stash's only copies are inside a case or a bag.
  const onPage = new Set(can.map((c) => c.item.item));
  const inside =
    show === 'yours' ? [...bids.values()].filter((g) => !onPage.has(g.item) && match(g.item)) : [];
  const tiles = (wanted?.rows ?? []).filter((g) => match(g.item));

  return (
    <>
      <Tools
        search={{
          value: typed,
          onChange: (text) => {
            setTyped(text);
            setPages(1);
          },
          label: 'Search',
        }}
        chips={{
          chips: [
            { id: 'yours', label: `You can list ${can.length}` },
            { id: 'wanted', label: 'Buyers want' },
            { id: 'cant', label: `Can't list ${cant.length}` },
          ],
          on: show,
          onPick: (id) => {
            setShow(id as Show);
            setPages(1);
          },
          label: 'Show',
        }}
      />
      {locked && (
        <div className="market-sub">
          <LockTag />
        </div>
      )}
      {show === 'wanted' ? (
        !wanted ? (
          <Empty>Loading…</Empty>
        ) : !tiles.length ? (
          <Empty>
            {typed.trim()
              ? 'No buy orders match.'
              : 'No buy orders are up now. Place one from an item in Buy.'}
          </Empty>
        ) : (
          <>
            <ul className="vendors-grid market-tiles">
              {tiles.map((g) => {
                const n = have.get(g.item) ?? 0;
                const note = `${g.wanted.toLocaleString()} wanted${n ? ` · have ${n.toLocaleString()}` : ''}`;
                return (
                  <MarketTile
                    key={g.item}
                    items={items}
                    id={g.item}
                    price={<Money amount={g.price} />}
                    note={note}
                    label={`best bid ${formatMoney(g.price)}, ${note}`}
                    onClick={() => onOpen({ item: g.item, view: 'orders' })}
                  />
                );
              })}
            </ul>
            <ShowMore
              left={wanted.total - wanted.rows.length}
              onClick={() => setPages(pages + 1)}
            />
          </>
        )
      ) : !rows.length && !inside.length ? (
        <Empty>
          {typed.trim()
            ? 'Nothing in your stash matches.'
            : show === 'cant'
              ? 'Everything in your stash can be listed.'
              : 'Nothing in your stash can be listed. Items you find in raid can be.'}
        </Empty>
      ) : (
        <ul className="market-rows">
          {inside.map((g) => (
            <li key={g.item}>
              <ListRow
                lead={<Art items={items} item={createItem(items, g.item, 1)} />}
                name={itemDef(items, g.item).name}
                meta={`${(have.get(g.item) ?? 0).toLocaleString()} inside a container`}
                value={<Offer amount={g.price} by="buyers pay" />}
                onClick={() => onOpen({ item: g.item, view: 'orders' })}
              />
            </li>
          ))}
          {rows.map((c) => {
            const id = c.item.item;
            const bid = have.has(id) ? bids.get(id) : undefined;
            const price = prices[id];
            return (
              <li key={copyKey(c)}>
                <ListRow
                  lead={<Art items={items} item={c.item} />}
                  name={<ItemName items={items} item={c.item} />}
                  meta={
                    c.why ? (
                      `${c.why[0]!.toUpperCase()}${c.why.slice(1)}`
                    ) : (
                      <>
                        <Fitted items={items} item={c.item} />
                        Vendors pay <Money amount={marketFloor(items, c.item)} />
                        {c.item.count > 1 && ' each'}
                      </>
                    )
                  }
                  value={
                    c.why ? undefined : bid ? (
                      <Offer amount={bid.price} by="buyers pay" />
                    ) : price !== undefined ? (
                      <Offer amount={price} by="market" />
                    ) : undefined
                  }
                  dim={!!c.why}
                  onClick={() => onOpen({ item: id, view: 'yours', copy: c })}
                />
              </li>
            );
          })}
        </ul>
      )}
      <p className="market-line">
        {show === 'wanted'
          ? 'Orders are filled from your stash with items found in raid. You are paid at once, with no fee.'
          : `${slotsLeft} of ${MARKET.maxListings} listing slots free. A listing costs a ${Math.round(MARKET.feeRate * 100)}% fee and runs ${MARKET.durationMs / 86_400_000} days.`}
      </p>
    </>
  );
}

/** What one goes for, and who says so. */
function Offer({ amount, by }: { amount: number; by: string }): ReactNode {
  return (
    <>
      <Money amount={amount} />
      <span className="market-each">{by}</span>
    </>
  );
}
