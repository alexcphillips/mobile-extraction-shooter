import {
  MARKET,
  cantOrder,
  condition,
  createItem,
  isPooled,
  poolTotal,
  type Item,
  type ItemDb,
  type MarketBidsResponse,
  type MarketListing,
  type MarketPoolResponse,
  type PoolLevel,
  type ProfileResponse,
  type QuestDef,
} from '@mes/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ItemDetails, type PlayerView } from '../item-details';
import {
  Button,
  ConfirmButton,
  Empty,
  ListRow,
  Money,
  Panel,
  QuantitySlider,
  ShowMore,
  TabBar,
} from '../kit';
import { ListingForm } from '../listing-form';
import { formatMoney } from '../money';
import { OrderForm } from './order-form';
import {
  Art,
  Fitted,
  ItemName,
  LockTag,
  copyKey,
  getJson,
  stashCopies,
  timeLeft,
  usePaged,
  type ItemSpot,
  type ItemView,
  type StashCopy,
} from './pieces';

/** What the market page can do for the player; each resolves when done or refused. */
export interface MarketActions {
  onList: (from: StashCopy['ref'], price: number, count: number) => Promise<void>;
  onBuy: (listing: MarketListing, count: number) => Promise<void>;
  /** Buys `count` of a stackable item from its pool, for no more than `total`. */
  onBuyPool: (item: string, count: number, total: number) => Promise<void>;
  /** Sells `count` of an item from the stash into its buy orders, for no less than `total`. */
  onFill: (item: string, count: number, total: number) => Promise<void>;
  /** Places a buy order for `count` of an item at `price` each. */
  onOrder: (item: string, price: number, count: number) => Promise<void>;
}

/**
 * An item's page (features/market.md → An item's page): its details on the left, for the
 * very copy picked on the right, and beside them everything the market can do with it: its
 * listings, its buy orders, and listing the player's own copies.
 */
export function ItemPage({
  items,
  me,
  quests,
  player,
  spot,
  locked,
  have,
  listingsFull,
  ordersFull,
  actions,
  onShow,
  onClose,
}: {
  items: ItemDb;
  me: ProfileResponse;
  quests: readonly QuestDef[];
  /** The player and where an item's links go, for the details. */
  player: PlayerView;
  spot: ItemSpot;
  locked: boolean;
  /** How many the stash holds that can fill a buy order. */
  have: number;
  listingsFull: boolean;
  ordersFull: boolean;
  actions: MarketActions;
  /** Opens another item's page over this one. */
  onShow: (item: string) => void;
  onClose: () => void;
}): ReactNode {
  const id = spot.item;
  const money = me.profile.money;
  const pooled = isPooled(items, id);
  const [view, setView] = useState<ItemView>(spot.view ?? 'sale');
  const [ordering, setOrdering] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [from, setFrom] = useState<StashCopy | null>(spot.copy ?? null);
  const [pages, setPages] = useState(1);
  // Read again after every trade, done or refused: a refusal comes with a new total.
  const [reads, setReads] = useState(0);
  const fresh = `${me.version}:${reads}`;
  const after = (done: Promise<void>): Promise<void> =>
    done.finally(() => {
      setPicked(null);
      setReads((r) => r + 1);
    });

  const offers = usePaged<MarketListing>(
    pooled ? null : `/market?${new URLSearchParams({ item: id, sort: 'cheap' })}`,
    'listings',
    MARKET.pageSize,
    pages,
    fresh,
  );
  const pool = useAnswer<MarketPoolResponse>(
    pooled ? `/market/pool/${encodeURIComponent(id)}` : null,
    { item: id, levels: [], available: 0, now: 0 },
    fresh,
  );
  const bids = useAnswer<MarketBidsResponse>(
    `/market/wanted/${encodeURIComponent(id)}`,
    { item: id, levels: [], wanted: 0, cheapest: null, now: 0 },
    fresh,
  );

  // The player's own copies. The one picked only while that very copy is still there: the
  // profile can be replaced under the page, and another of its name can be in its place.
  const copies = useMemo(
    () => stashCopies(items, me.profile).filter((c) => c.item.item === id),
    [items, me.profile, id],
  );
  const can = copies.filter((c) => !c.why);
  const kept = from && copies.find((c) => copyKey(c) === copyKey(from));
  const own = kept ?? (can.length === 1 ? can[0]! : null);
  const hasYours = can.length > 0 || !!own;
  const at: ItemView = view === 'yours' && !hasYours ? 'sale' : view;

  const offer =
    offers?.rows.find((l) => l.id === picked) ?? offers?.rows.find((l) => !l.mine) ?? null;
  const plain = useMemo(() => createItem(items, id, 1), [items, id]);
  const shown: Item =
    ordering || at === 'orders'
      ? plain
      : at === 'yours'
        ? (own?.item ?? plain)
        : (offer?.item ?? plain);

  const tabs = (
    <TabBar
      tabs={[
        {
          id: 'sale',
          label: 'For sale',
          badge: <Count n={pooled ? pool?.available : offers?.total} />,
        },
        { id: 'orders', label: 'Buy orders', badge: <Count n={bids?.wanted} /> },
        ...(hasYours ? [{ id: 'yours', label: 'List yours' }] : []),
      ]}
      value={at}
      onChange={(v) => setView(v as ItemView)}
    />
  );
  const order = !locked && !cantOrder(items, id) && (
    <span className="market-foot-start">
      <Button onClick={() => setOrdering(true)}>Create buy order</Button>
    </span>
  );

  let trade: ReactNode;
  if (ordering)
    trade = (
      <OrderForm
        items={items}
        item={id}
        money={money}
        full={ordersFull}
        onCancel={() => setOrdering(false)}
        onOrder={(price, count) =>
          after(actions.onOrder(id, price, count)).then(() => setOrdering(false))
        }
      />
    );
  else if (at === 'yours')
    trade = own ? (
      own.why ? (
        <Panel bar={tabs}>
          <Empty>
            {own.why[0]!.toUpperCase()}
            {own.why.slice(1)}.
          </Empty>
        </Panel>
      ) : locked ? (
        <Panel bar={tabs}>
          <LockTag />
        </Panel>
      ) : (
        <ListingForm
          key={copyKey(own)}
          items={items}
          item={own.item}
          money={money}
          full={listingsFull}
          bar={tabs}
          onCancel={can.length > 1 ? () => setFrom(null) : undefined}
          onList={(price, count) => after(actions.onList(own.ref, price, count))}
          onFill={(count, total) => after(actions.onFill(id, count, total))}
        />
      )
    ) : (
      <Panel bar={tabs}>
        <ul className="market-list">
          {can.map((c) => (
            <li key={copyKey(c)}>
              <ListRow
                lead={<Art items={items} item={c.item} />}
                name={<ItemName items={items} item={c.item} />}
                meta={<Fitted items={items} item={c.item} />}
                onClick={() => setFrom(c)}
              />
            </li>
          ))}
        </ul>
      </Panel>
    );
  else if (at === 'orders')
    trade = (
      <Levels
        bar={tabs}
        levels={bids?.levels ?? null}
        most={locked ? 0 : Math.min(have, bids?.wanted ?? 0)}
        start={have}
        unit="wanted"
        verb="Sell"
        money={null}
        aside={locked ? <LockTag /> : order}
        empty="No one else has a buy order up for this now."
        note={
          have > 0
            ? 'Paid at once, with no fee.'
            : 'You have none to sell: it must be found in raid, in full condition, with nothing fitted or inside.'
        }
        onTrade={(count, total) => after(actions.onFill(id, count, total))}
      />
    );
  else if (pooled)
    trade = (
      <Levels
        bar={tabs}
        levels={pool?.levels ?? null}
        most={locked ? 0 : (pool?.available ?? 0)}
        start={1}
        unit="listed"
        verb="Buy"
        money={money}
        aside={locked ? <LockTag /> : order}
        empty="No one else is selling this now. Place a buy order and sellers can fill it."
        note="Goes to your stash, and isn't found in raid."
        onTrade={(count, total) => after(actions.onBuyPool(id, count, total))}
      />
    );
  else
    trade = (
      <Panel
        bar={tabs}
        foot={
          <>
            {locked ? <LockTag /> : order}
            {!locked && offer && !offer.mine && (
              <>
                {offer.price > money && <Short by={offer.price - money} />}
                <ConfirmButton
                  // A new button for another listing, so its question is never the last one's.
                  key={offer.id}
                  kind="main"
                  label={`Buy for ${formatMoney(offer.price)}`}
                  confirm={`Buy for ${formatMoney(offer.price)}?`}
                  disabled={offer.price > money}
                  onConfirm={() => after(actions.onBuy(offer, 1))}
                />
              </>
            )}
          </>
        }
      >
        {!offers ? (
          <Empty>Loading…</Empty>
        ) : !offers.rows.length ? (
          <Empty>No one is selling this now. Place a buy order and sellers can fill it.</Empty>
        ) : (
          <>
            <ul className="market-list">
              {offers.rows.map((l) => {
                const c = condition(items, l.item);
                return (
                  <li key={l.id}>
                    <ListRow
                      name={<Money amount={l.price} />}
                      meta={
                        <>
                          <Fitted items={items} item={l.item} />
                          {l.mine ? 'Yours: cancel it from My trades' : l.seller} ·{' '}
                          {timeLeft(l.expiresAt - offers.now)}
                        </>
                      }
                      value={
                        c < 1 ? (
                          <span className="market-cond">{Math.round(c * 100)}% condition</span>
                        ) : undefined
                      }
                      open={l === offer}
                      onClick={() => setPicked(l.id)}
                    />
                  </li>
                );
              })}
            </ul>
            <ShowMore
              left={offers.total - offers.rows.length}
              unit="listing"
              onClick={() => setPages(pages + 1)}
            />
            <p className="market-line">Goes to your stash, and isn't found in raid.</p>
          </>
        )}
      </Panel>
    );

  return (
    <div className="market-item">
      <ItemDetails
        inline
        items={items}
        item={shown}
        quests={quests}
        player={player}
        onShow={onShow}
        onClose={onClose}
      />
      {trade}
    </div>
  );
}

/** One answer from the server, asked again whenever `fresh` changes; `none` when it can't be asked. */
function useAnswer<T>(path: string | null, none: T, fresh: string): T | null {
  const [got, setGot] = useState<T | null>(null);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    getJson<T>(path).then(
      (r) => live && setGot(r),
      () => live && setGot(none),
    );
    return () => {
      live = false;
    };
    // `none` is a new object every render, and only stands in for a failed answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, fresh]);
  return got;
}

/** How many are behind a tab, muted beside its label; nothing until known. */
function Count({ n }: { n: number | undefined }): ReactNode {
  return n ? <span className="market-tab-count">{n.toLocaleString()}</span> : null;
}

function Short({ by }: { by: number }): ReactNode {
  return (
    <span className="market-short">
      <Money amount={by} /> short
    </span>
  );
}

/**
 * One side of a stackable item's market, or any item's buy orders, as one pool: how many on
 * the slider, the total filled from the best price, and the price levels under it.
 */
function Levels({
  bar,
  levels,
  most,
  start,
  unit,
  verb,
  money,
  aside,
  empty,
  note,
  onTrade,
}: {
  bar: ReactNode;
  /** Best price first; null while loading. */
  levels: readonly PoolLevel[] | null;
  /** The most the player can trade; 0 shows the levels alone. */
  most: number;
  /** The count the slider starts on. */
  start: number;
  unit: string;
  verb: 'Buy' | 'Sell';
  /** What the player can spend; null when they're the one paid. */
  money: number | null;
  /** At the foot's left. */
  aside: ReactNode;
  empty: string;
  note: string;
  onTrade: (count: number, total: number) => Promise<void>;
}): ReactNode {
  const [count, setCount] = useState(start);
  const n = Math.max(1, Math.min(count, most));
  const total = levels && most > 0 ? (poolTotal(levels, n) ?? 0) : 0;
  const short = money === null ? 0 : Math.max(0, total - money);
  const what = `${verb} ${n > 1 ? `${n.toLocaleString()} ` : ''}for ${formatMoney(total)}`;
  return (
    <Panel
      bar={bar}
      foot={
        <>
          {aside}
          {short > 0 && <Short by={short} />}
          {most > 0 && (
            <ConfirmButton
              kind="main"
              label={what}
              confirm={`${what}?`}
              disabled={short > 0}
              onConfirm={() => onTrade(n, total)}
            />
          )}
        </>
      }
    >
      {!levels ? (
        <Empty>Loading…</Empty>
      ) : !levels.length ? (
        <Empty>{empty}</Empty>
      ) : (
        <>
          {most > 1 && (
            <div className="market-pool">
              <span className="market-pool-qty">
                {n.toLocaleString()} / {most.toLocaleString()}
              </span>
              <QuantitySlider value={n} min={1} max={most} onChange={setCount} />
              <span className="market-pool-avg">
                avg <Money amount={Math.round(total / n)} />
              </span>
            </div>
          )}
          <ul className="market-list">
            {levels.map((l) => (
              <li key={l.price}>
                <ListRow
                  name={
                    <>
                      <Money amount={l.price} /> each
                    </>
                  }
                  value={`${l.count.toLocaleString()} ${unit}`}
                />
              </li>
            ))}
          </ul>
          <p className="market-line">{note}</p>
        </>
      )}
    </Panel>
  );
}
