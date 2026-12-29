import {
  MARKET,
  MARKET_CATEGORIES,
  bidBounds,
  cantList,
  cantOrder,
  marketFee,
  orderMax,
  orderStock,
  condition,
  createItem,
  isPooled,
  poolTotal,
  itemDef,
  itemSize,
  levelOf,
  marketFloor,
  stashOwner,
  type Item,
  type ItemDb,
  type ItemRef,
  type MarketCategory,
  type MarketItemGroup,
  type MarketItemsResponse,
  type MarketBidsResponse,
  type MarketWantedGroup,
  type MarketWantedResponse,
  type MyOrder,
  type Profile,
  type MarketPoolResponse,
  type MarketListing,
  type MarketSearchResponse,
  type MarketSort,
  type MyListing,
  type MyMarketResponse,
  type ProfileResponse,
} from '@mes/shared';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccountError, call } from '../account';
import { itemPortrait } from '../render/item-portrait';
import {
  Button,
  ChipRow,
  Empty,
  Icon,
  ItemCard,
  QuantitySlider,
  ListRow,
  RowOpen,
  Money,
  NumberField,
  Pager,
  Panel,
  TabBar,
  Tag,
  Tools,
  type PageBar,
  Notice,
  ShowMore,
  Page,
} from './kit';
import { fittedParts } from './fitted-parts';
import { ListingForm } from './listing-form';
import { formatMoney } from './money';
import { colorOf } from './raid-screen';

/*
 * The player market (features/market.md), after Tarkov's flea market. Browse: every open
 * listing, with a search, category chips (and the loot categories under Loot), a sort
 * and an item's own offers a tap away. Sell: what in the stash can be listed, with the
 * vendor's price as the floor and the fee shown. My listings: yours, to cancel, and the
 * money and items waiting are collected whenever the page opens. Wanted: the buy orders
 * (market.md → Buy orders), one tile per item, opening on what the player holds that
 * buyers want; an item's page sells into its orders and places one. Each list is one panel of
 * list rows (ui.md); tapping a row opens what can be done with it under it.
 */

type Tab = 'browse' | 'wanted' | 'sell' | 'mine';

const SORTS: readonly (readonly [MarketSort, string])[] = [
  ['cheap', 'Price ↑'],
  ['dear', 'Price ↓'],
  ['new', 'Newest'],
  ['ending', 'Ending soon'],
];

/** The market's lock (ui.md, Empty and locked states): browsing is open to everyone. */
const OPENS = `Opens at level ${MARKET.level}`;

/** Item names use ×, which nobody types on a phone. */
const normalize = (text: string): string => text.toLowerCase().replaceAll('×', 'x');

const plural = (n: number, one: string): string =>
  `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

function timeLeft(ms: number): string {
  if (ms <= 0) return 'ended';
  const h = Math.floor(ms / 3_600_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

async function getJson<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

/** An item's picture on its rarity's color, with its count. */
function Art({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const url = itemPortrait(items, item, itemSize(items, item));
  return (
    <span
      className="market-art"
      style={{ ['--rarity' as string]: colorOf(itemDef(items, item.item)) }}
    >
      {url && <img src={url} alt="" draggable={false} />}
      {item.count > 1 && <span className="market-art-count">×{item.count.toLocaleString()}</span>}
    </span>
  );
}

/** An item's name, with its condition when it's worn. */
function ItemName({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const c = condition(items, item);
  return (
    <>
      {itemDef(items, item.item).name}
      {c < 1 && <span className="market-cond"> {Math.round(c * 100)}%</span>}
    </>
  );
}

/** What's fitted to an item, on its own line in a row's meta: two copies of a gun share a name. */
function Fitted({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const parts = fittedParts(items, item);
  return parts.length > 0 && <span className="market-fitted">With {parts.join(', ')}</span>;
}

/** A price, with "each" under it when it's per item of a stack. */
function Price({
  amount,
  each,
  short = false,
}: {
  amount: number;
  each: boolean;
  short?: boolean;
}): ReactNode {
  return (
    <>
      <Money amount={amount} short={short} />
      {each && <span className="market-each">each</span>}
    </>
  );
}

function LockTag(): ReactNode {
  return (
    <Tag kind="lock">
      <Icon name="lock" size={10} /> {OPENS}
    </Tag>
  );
}

/** Where the market opens: an item's page, or a set of items as one tile each. */
export type MarketStart = string | { ids: readonly string[]; label: string } | null | undefined;

export function MarketPage({
  items,
  me,
  notice,
  onBack,
  bar,
  onList,
  onBuy,
  onBuyPool,
  onCollect,
  onFill,
  onOrder,
  start,
}: {
  items: ItemDb;
  me: ProfileResponse;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  /** Each resolves when done or refused (the notice says which). */
  onList: (from: ItemRef, price: number, count: number) => Promise<void>;
  onBuy: (listing: MarketListing, count: number) => Promise<void>;
  /** Buys `count` of a stackable item from its pool, for no more than `total`. */
  onBuyPool: (item: string, count: number, total: number) => Promise<void>;
  onCollect: () => Promise<void>;
  /** Sells `count` of an item from the stash into its buy orders, for no less than `total`. */
  onFill: (item: string, count: number, total: number) => Promise<void>;
  /** Places a buy order for `count` of an item at `price` each. */
  onOrder: (item: string, price: number, count: number) => Promise<void>;
  /** Opens Browse on an item (an item's Source), or on a set of them (a gun's rounds). */
  start?: MarketStart;
}): ReactNode {
  const [tab, setTab] = useState<Tab>('browse');
  const [mine, setMine] = useState<MyMarketResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const profile = me.profile;
  const locked = levelOf(profile.xp) < MARKET.level;

  // Your listings afresh whenever the profile changes; anything waiting is collected.
  useEffect(() => {
    let live = true;
    getJson<MyMarketResponse>('/market/mine').then(
      (m) => {
        if (!live) return;
        setMine(m);
        if ((m.sales > 0 || m.returns > 0 || m.bought > 0 || m.refunds > 0) && !me.raid)
          void onCollect();
      },
      (err: unknown) => live && setError(err instanceof AccountError ? err.message : String(err)),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.version, refresh]);

  const open = mine?.listings.filter((l) => l.status === 'open').length ?? 0;
  // Wanted opened on its item picker, to place a buy order (My listings' button).
  const [picking, setPicking] = useState(false);
  const ordersOpen = mine?.orders.filter((o) => o.status === 'open').length ?? 0;
  const ordersFull = ordersOpen >= MARKET.maxOrders;
  /** Cancels a listing or an order; collecting brings back what was in it. */
  const cancel = async (path: string): Promise<void> => {
    try {
      await call('POST', path);
    } catch (err) {
      if (!(err instanceof AccountError)) throw err;
      setError(err.message);
    }
    setRefresh((n) => n + 1);
  };
  return (
    <Page
      title="Market"
      className="vendors market"
      onBack={onBack}
      current="market"
      bar={bar}
      notice={error ?? notice}
    >
      <TabBar
        tabs={[
          { id: 'browse', label: 'Browse' },
          { id: 'wanted', label: 'Wanted' },
          { id: 'sell', label: 'Sell' },
          { id: 'mine', label: 'My listings' },
        ]}
        value={tab}
        onChange={(t) => setTab(t as Tab)}
      />
      <section className="market-main">
        {tab === 'browse' && (
          <Browse
            items={items}
            me={me}
            locked={locked}
            start={start}
            onBuy={onBuy}
            onBuyPool={onBuyPool}
            ordersFull={ordersFull}
            onOrder={onOrder}
          />
        )}
        {tab === 'wanted' && (
          <Wanted
            items={items}
            me={me}
            locked={locked}
            ordersFull={ordersFull}
            onFill={onFill}
            onOrder={onOrder}
            picking={picking}
            setPicking={setPicking}
          />
        )}
        {tab === 'sell' && (
          <Sell
            items={items}
            me={me}
            locked={locked}
            slotsLeft={MARKET.maxListings - open}
            onList={onList}
            onFill={onFill}
          />
        )}
        {tab === 'mine' && (
          <Mine
            items={items}
            mine={mine}
            open={open}
            ordersOpen={ordersOpen}
            onCancel={(l) => cancel(`/market/${encodeURIComponent(l.id)}/cancel`)}
            onCancelOrder={(o) => cancel(`/market/orders/${encodeURIComponent(o.id)}/cancel`)}
            onCollect={async () => {
              await onCollect();
              setRefresh((n) => n + 1);
            }}
            onNewOrder={
              locked
                ? undefined
                : () => {
                    setPicking(true);
                    setTab('wanted');
                  }
            }
          />
        )}
      </section>
    </Page>
  );
}

function Browse({
  items,
  me,
  locked,
  start,
  onBuy,
  onBuyPool,
  ordersFull,
  onOrder,
}: {
  items: ItemDb;
  me: ProfileResponse;
  locked: boolean;
  start?: MarketStart;
  onBuy: (listing: MarketListing, count: number) => Promise<void>;
  onBuyPool: (item: string, count: number, total: number) => Promise<void>;
  ordersFull: boolean;
  onOrder: (item: string, price: number, count: number) => Promise<void>;
}): ReactNode {
  // The item's order form, in place of its pool.
  const [ordering, setOrdering] = useState(false);
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState<MarketCategory>('all');
  const [loot, setLoot] = useState<string>('');
  const [only, setOnly] = useState<string | null>(typeof start === 'string' ? start : null);
  // A set of items shown as one tile each (a gun's rounds, a slot's parts), named by its label.
  const [within, setWithin] = useState(start && typeof start !== 'string' ? start : null);
  const [sort, setSort] = useState<MarketSort>('cheap');
  const [result, setResult] = useState<MarketSearchResponse | null>(null);
  const [groups, setGroups] = useState<MarketItemsResponse | null>(null);
  const [pages, setPages] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);

  // A search or a category leaves the item, and its order form with it.
  useEffect(() => {
    if (!only) setOrdering(false);
  }, [only]);

  // What's typed is searched a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(typed), 300);
    return () => clearTimeout(t);
  }, [typed]);

  // The loot categories, from the items' own ('' is all of them).
  const lootChips = useMemo(() => {
    const set = new Set<string>();
    for (const def of items.values())
      if (def.type === 'loot' && def.category) set.add(def.category);
    return [{ id: '', label: 'All loot' }, ...[...set].sort().map((c) => ({ id: c, label: c }))];
  }, [items]);

  /** The filters as a query, page `page`. */
  const params = useCallback(
    (page: number): URLSearchParams => {
      const q = new URLSearchParams({ sort, page: String(page) });
      if (query.trim()) q.set('q', query.trim());
      if (category !== 'all') q.set('category', category);
      if (category === 'loot' && loot) q.set('loot', loot);
      if (within) q.set('items', within.ids.join(','));
      return q;
    },
    [query, category, loot, sort, within],
  );

  // Browsing: one tile per item (MR-1), `pages` pages of them.
  useEffect(() => {
    if (only) return;
    let live = true;
    void (async () => {
      const all: MarketItemsResponse = { groups: [], total: 0, now: Date.now() };
      for (let page = 0; page < pages; page++) {
        const r = await getJson<MarketItemsResponse>(`/market/items?${params(page)}`);
        all.groups.push(...r.groups);
        all.total = r.total;
        all.now = r.now;
        if (r.groups.length < MARKET.itemsPageSize) break;
      }
      return all;
    })().then(
      (r) => live && setGroups(r),
      () => live && setGroups({ groups: [], total: 0, now: Date.now() }),
    );
    return () => {
      live = false;
    };
    // The profile's version: a buy changes what's left.
  }, [params, pages, only, me.version]);

  // An item's page: its listings one by one, `pages` pages of them.
  useEffect(() => {
    if (!only || isPooled(items, only)) return;
    let live = true;
    void (async () => {
      const all: MarketSearchResponse = { listings: [], total: 0, now: Date.now() };
      for (let page = 0; page < pages; page++) {
        const q = new URLSearchParams({ item: only, sort, page: String(page) });
        const r = await getJson<MarketSearchResponse>(`/market?${q}`);
        all.listings.push(...r.listings);
        all.total = r.total;
        all.now = r.now;
        if (r.listings.length < MARKET.pageSize) break;
      }
      return all;
    })().then(
      (r) => live && setResult(r),
      () => live && setResult({ listings: [], total: 0, now: Date.now() }),
    );
    return () => {
      live = false;
    };
  }, [items, only, sort, pages, me.version]);

  // Typing a search shows matches only by name, never stale results for an older query.
  const words = normalize(typed).split(/\s+/).filter(Boolean);
  const named = (id: string): boolean => {
    if (!words.length) return true;
    const def = itemDef(items, id);
    const names = normalize(`${def.name} ${def.shortName ?? ''}`);
    return words.every((w) => names.includes(w));
  };
  const tiles = (groups?.groups ?? []).filter((g) => named(g.item));
  const shown = result?.listings ?? [];
  const filtered = words.length > 0 || category !== 'all' || !!within;

  return (
    <>
      <Tools
        search={{
          value: typed,
          onChange: (text) => {
            setTyped(text);
            setOnly(null);
            setPages(1);
          },
          label: 'Search the market',
        }}
        chips={{
          chips: MARKET_CATEGORIES,
          on: category,
          onPick: (id) => {
            setCategory(id as MarketCategory);
            setLoot('');
            setWithin(null);
            setOnly(null);
            setPages(1);
          },
          label: 'Show',
        }}
        sort={{
          options: SORTS,
          value: sort,
          onChange: (s) => {
            setSort(s);
            setPages(1);
          },
        }}
      />
      {category === 'loot' && (
        <div className="market-sub">
          <ChipRow
            chips={lootChips}
            on={loot}
            onPick={(id) => {
              setLoot(id);
              setOnly(null);
              setPages(1);
            }}
            label="Loot category"
          />
        </div>
      )}
      {only && ordering ? (
        <OrderForm
          key={only}
          items={items}
          item={only}
          money={me.profile.money}
          full={ordersFull}
          onCancel={() => setOrdering(false)}
          onOrder={async (price, count) => {
            await onOrder(only, price, count);
            setOrdering(false);
          }}
        />
      ) : only && isPooled(items, only) ? (
        <Pool
          key={only}
          items={items}
          item={only}
          me={me}
          locked={locked}
          onBuy={(count, total) => onBuyPool(only, count, total)}
          onOrder={cantOrder(items, only) ? undefined : () => setOrdering(true)}
          onBack={() => {
            setOnly(null);
            setPages(1);
          }}
        />
      ) : only ? (
        <Panel
          className="market-panel"
          title={itemDef(items, only).name}
          meta={
            locked ? (
              <LockTag />
            ) : result ? (
              <>
                <b>{result.total.toLocaleString()}</b> {result.total === 1 ? 'offer' : 'offers'}
              </>
            ) : undefined
          }
          foot={
            <>
              <Button
                onClick={() => {
                  setOnly(null);
                  setResult(null);
                  setPages(1);
                }}
              >
                All items
              </Button>
              {!locked && !cantOrder(items, only) && (
                <Button onClick={() => setOrdering(true)}>Create buy order</Button>
              )}
              {result && (
                <ShowMore
                  left={result.total - result.listings.length}
                  unit="offer"
                  onClick={() => setPages(pages + 1)}
                />
              )}
            </>
          }
        >
          {!result ? (
            <Empty>Loading…</Empty>
          ) : !shown.length ? (
            <Empty>Nothing of this is listed now.</Empty>
          ) : (
            <ul className="market-list">
              {shown.map((l) => (
                <ListingRow
                  key={l.id}
                  items={items}
                  listing={l}
                  now={result.now}
                  money={me.profile.money}
                  locked={locked}
                  open={opened === l.id}
                  onOpen={() => setOpened(opened === l.id ? null : l.id)}
                  onBuy={async (n) => {
                    await onBuy(l, n);
                    setOpened(null);
                  }}
                />
              ))}
            </ul>
          )}
        </Panel>
      ) : (
        <Panel
          className="market-panel"
          title={within?.label ?? 'Items'}
          meta={
            locked ? (
              <LockTag />
            ) : groups ? (
              <>
                <b>{groups.total.toLocaleString()}</b> {groups.total === 1 ? 'item' : 'items'}
              </>
            ) : undefined
          }
          foot={
            within || (groups && groups.groups.length < groups.total) ? (
              <>
                {groups && (
                  <ShowMore
                    left={groups.total - groups.groups.length}
                    onClick={() => setPages(pages + 1)}
                  />
                )}
                {within && (
                  <Button
                    onClick={() => {
                      setWithin(null);
                      setPages(1);
                    }}
                  >
                    All items
                  </Button>
                )}
              </>
            ) : undefined
          }
        >
          {!groups ? (
            <Empty>Loading…</Empty>
          ) : !tiles.length ? (
            <Empty>
              {within
                ? 'None of these are listed now.'
                : filtered
                  ? 'Nothing listed matches. Try another search or category.'
                  : 'Nothing is listed yet. Items show here as players list what they find.'}
            </Empty>
          ) : (
            <ul className="vendors-grid market-tiles">
              {tiles.map((g) => (
                <ItemTile
                  key={g.item}
                  items={items}
                  group={g}
                  onClick={() => {
                    setOnly(g.item);
                    setResult(null);
                    setPages(1);
                    setOpened(null);
                  }}
                />
              ))}
            </ul>
          )}
        </Panel>
      )}
      <p className="market-line">Bought items go to your stash and aren't found in raid.</p>
    </>
  );
}

/**
 * A stackable item's page (MR-2): its listings as one pool. The buyer picks a count on the
 * slider and the total fills cheapest first; the price levels are listed under it. Your own
 * listings are left out (cancel them from My listings).
 */
function Pool({
  items,
  item,
  me,
  locked,
  onBuy,
  onOrder,
  onBack,
}: {
  items: ItemDb;
  item: string;
  me: ProfileResponse;
  locked: boolean;
  onBuy: (count: number, total: number) => Promise<void>;
  /** Opens the item's buy-order form; left out where it can't have orders. */
  onOrder?: (() => void) | undefined;
  onBack: () => void;
}): ReactNode {
  const [pool, setPool] = useState<MarketPoolResponse | null>(null);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  // Read again after every buy, done or refused: a refusal comes with a new total.
  const [reads, setReads] = useState(0);
  useEffect(() => {
    let live = true;
    getJson<MarketPoolResponse>(`/market/pool/${encodeURIComponent(item)}`).then(
      (p) => live && setPool(p),
      () => live && setPool({ item, levels: [], available: 0, now: Date.now() }),
    );
    return () => {
      live = false;
    };
  }, [item, me.version, reads]);
  const def = itemDef(items, item);
  const available = pool?.available ?? 0;
  const n = Math.max(1, Math.min(count, available));
  const total = pool ? (poolTotal(pool.levels, n) ?? 0) : 0;
  const money = me.profile.money;
  return (
    <Panel
      className="market-panel"
      title={def.name}
      meta={
        locked ? (
          <LockTag />
        ) : pool ? (
          <>
            <b>{available.toLocaleString()}</b> available
          </>
        ) : undefined
      }
      foot={
        <>
          <Button onClick={onBack}>All items</Button>
          {!locked && onOrder && <Button onClick={onOrder}>Create buy order</Button>}
          {!locked && available > 0 && (
            <>
              {total > money && (
                <span className="market-note">
                  <Money amount={total - money} /> short
                </span>
              )}
              <Button
                kind="main"
                busy={busy}
                disabled={total > money}
                onClick={() => {
                  setBusy(true);
                  void onBuy(n, total).finally(() => {
                    setBusy(false);
                    setReads((r) => r + 1);
                  });
                }}
              >
                Buy {n.toLocaleString()} for {formatMoney(total)}
              </Button>
            </>
          )}
        </>
      }
    >
      {!pool ? (
        <Empty>Loading…</Empty>
      ) : !available ? (
        <Empty>Nothing of this is listed by anyone else now.</Empty>
      ) : (
        <>
          {!locked && (
            <div className="market-pool">
              <span className="market-pool-qty">
                {n.toLocaleString()} / {available.toLocaleString()}
              </span>
              <QuantitySlider value={n} min={1} max={available} onChange={setCount} />
              <span className="market-pool-avg">
                avg <Money amount={Math.round(total / n)} /> each
              </span>
            </div>
          )}
          <ul className="market-list">
            {pool.levels.map((l) => (
              <li key={l.price} className="market-item">
                <ListRow
                  name={
                    <>
                      <Money amount={l.price} /> each
                    </>
                  }
                  value={`${l.count.toLocaleString()} listed`}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/** One item on the market: its picture, name, cheapest price and how many are listed. */
function ItemTile({
  items,
  group,
  onClick,
}: {
  items: ItemDb;
  group: MarketItemGroup;
  onClick: () => void;
}): ReactNode {
  const def = itemDef(items, group.item);
  const art = useMemo(() => {
    const item = createItem(items, group.item, 1);
    return itemPortrait(items, item, itemSize(items, item));
  }, [items, group.item]);
  return (
    <li>
      <ItemCard
        name={def.name}
        rarity={colorOf(def)}
        art={art}
        label={`${def.name}, from ${formatMoney(group.price)}, ${group.listed.toLocaleString()} listed`}
        price={
          <>
            <Money amount={group.price} />
            <span className="market-listed">{group.listed.toLocaleString()} listed</span>
          </>
        }
        onClick={onClick}
      />
    </li>
  );
}

function ListingRow({
  items,
  listing,
  now,
  money,
  locked,
  open,
  onOpen,
  onBuy,
}: {
  items: ItemDb;
  listing: MarketListing;
  now: number;
  money: number;
  locked: boolean;
  open: boolean;
  onOpen: () => void;
  onBuy: (count: number) => Promise<void>;
}): ReactNode {
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const max = listing.item.count;
  const total = listing.price * count;
  const vendor = marketFloor(items, { ...listing.item, count: 1 });
  const short = !listing.mine && listing.price > money;
  return (
    <li className="market-item">
      <ListRow
        lead={<Art items={items} item={listing.item} />}
        name={<ItemName items={items} item={listing.item} />}
        meta={
          <>
            <Fitted items={items} item={listing.item} />
            {listing.mine ? 'Yours' : listing.seller} · {timeLeft(listing.expiresAt - now)} · vendor
            pays <Money amount={vendor} />
          </>
        }
        value={<Price amount={listing.price} each={max > 1} short={short} />}
        open={open}
        onClick={onOpen}
      />
      {open && (
        <RowOpen>
          {listing.mine ? (
            <span className="market-note">Yours: cancel it from My listings.</span>
          ) : locked ? (
            <LockTag />
          ) : (
            <>
              {max > 1 && (
                <span className="market-count">
                  <button
                    type="button"
                    onClick={() => setCount(Math.max(1, count - 1))}
                    aria-label="Fewer"
                  >
                    −
                  </button>
                  <NumberField
                    label="How many"
                    value={count}
                    max={max}
                    onChange={(n) => setCount(Math.max(1, n))}
                  />
                  <button
                    type="button"
                    onClick={() => setCount(Math.min(max, count + 1))}
                    aria-label="More"
                  >
                    +
                  </button>
                  <button type="button" onClick={() => setCount(max)}>
                    All
                  </button>
                </span>
              )}
              {total > money && (
                <span className="market-note">
                  <Money amount={total - money} /> short
                </span>
              )}
              <Button
                kind="main"
                busy={busy}
                disabled={total > money}
                onClick={() => {
                  setBusy(true);
                  void onBuy(count).finally(() => setBusy(false));
                }}
              >
                Buy {count > 1 ? `${count} ` : ''}for {formatMoney(total)}
              </Button>
            </>
          )}
        </RowOpen>
      )}
    </li>
  );
}

/** An item on a stash page that could be listed, with where it is. */
interface Listable {
  ref: ItemRef;
  item: Item;
  why: string | null;
}

function Sell({
  items,
  me,
  locked,
  slotsLeft,
  onList,
  onFill,
}: {
  items: ItemDb;
  me: ProfileResponse;
  locked: boolean;
  slotsLeft: number;
  onList: (from: ItemRef, price: number, count: number) => Promise<void>;
  onFill: (item: string, count: number, total: number) => Promise<void>;
}): ReactNode {
  const profile = me.profile;
  const all = useMemo(() => {
    const out: Listable[] = [];
    profile.stash.forEach((grid, page) =>
      grid.items.forEach((g, index) =>
        out.push({
          ref: { owner: stashOwner(page), grid: 'loot', index, item: g.item.item },
          item: g.item,
          why: cantList(items, g.item),
        }),
      ),
    );
    return out;
  }, [items, profile]);
  const [show, setShow] = useState<'can' | 'all'>('can');
  const [chosen, setPicked] = useState<Listable | null>(null);
  // Only while that very copy is still there: the profile can be replaced under the form,
  // and another gun of the same name can be in its place.
  const picked =
    chosen && all.some((l) => JSON.stringify(l) === JSON.stringify(chosen)) ? chosen : null;
  const listable = all.filter((l) => !l.why);
  const shown = show === 'all' ? all : listable;
  const full = slotsLeft <= 0;

  if (picked) {
    return (
      <ListingForm
        items={items}
        item={picked.item}
        money={profile.money}
        full={full}
        onCancel={() => setPicked(null)}
        onList={async (price, count) => {
          await onList(picked.ref, price, count);
          setPicked(null);
        }}
        onFill={async (count, total) => {
          await onFill(picked.item.item, count, total);
          setPicked(null);
        }}
      />
    );
  }
  const list = !shown.length ? (
    <Empty>
      {show === 'can'
        ? 'Nothing in your stash can be listed. Items you find in raid can be.'
        : 'Your stash is empty.'}
    </Empty>
  ) : (
    <ul className={`market-list${locked ? ' is-locked' : ''}`} inert={locked}>
      {shown.map((l) => (
        <li
          key={`${l.ref.owner.kind === 'container' ? l.ref.owner.id : ''}:${'index' in l.ref ? l.ref.index : ''}`}
        >
          <ListRow
            lead={<Art items={items} item={l.item} />}
            name={<ItemName items={items} item={l.item} />}
            meta={
              l.why ?? (
                <>
                  <Fitted items={items} item={l.item} />
                  Vendor pays <Money amount={marketFloor(items, l.item)} /> each
                </>
              )
            }
            dim={!!l.why}
            onClick={l.why || locked ? undefined : () => setPicked(l)}
          />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div className="ui-tools">
        <ChipRow
          chips={[
            { id: 'can', label: `Can list ${listable.length}` },
            { id: 'all', label: `Everything ${all.length}` },
          ]}
          on={show}
          onPick={(id) => setShow(id as 'can' | 'all')}
          label="Show"
        />
      </div>
      <Panel
        className="market-panel"
        title="Your stash"
        meta={
          locked ? (
            <LockTag />
          ) : full ? (
            'Every listing slot is in use'
          ) : (
            <>
              <b>{slotsLeft}</b> of {MARKET.maxListings} listing slots free
            </>
          )
        }
      >
        {list}
      </Panel>
      <p className="market-line">
        Only items found in raid, empty and unloaded. A listing costs a{' '}
        {Math.round(MARKET.feeRate * 100)}% fee and runs {MARKET.durationMs / 86_400_000} days.
      </p>
    </>
  );
}

const STATUS: Record<MyListing['status'], string> = {
  open: 'Up',
  sold: 'Sold out',
  canceled: 'Canceled',
  expired: 'Expired',
};

function Mine({
  items,
  mine,
  open,
  ordersOpen,
  onCancel,
  onCancelOrder,
  onNewOrder,
  onCollect,
}: {
  items: ItemDb;
  mine: MyMarketResponse | null;
  open: number;
  ordersOpen: number;
  onCancel: (listing: MyListing) => Promise<void>;
  onCancelOrder: (order: MyOrder) => Promise<void>;
  /** Opens the item picker to place a buy order; left out while the market is locked. */
  onNewOrder?: (() => void) | undefined;
  /** Tries again to bring in what's waiting (bought items the stash had no room for). */
  onCollect: () => Promise<void>;
}): ReactNode {
  const [collecting, setCollecting] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  // An order for an item retired since has nothing to show.
  const orders = mine?.orders.filter((o) => items.has(o.item)) ?? [];
  return (
    <>
      <Panel
        className="market-panel"
        title="Your listings"
        meta={
          <>
            <b>{open}</b> of {MARKET.maxListings} up
          </>
        }
      >
        {mine && (mine.money > 0 || mine.returns > 0) && (
          <p className="market-line">
            Waiting to collect: <Money amount={mine.money} /> from {plural(mine.sales, 'sale')}
            {mine.returns > 0 && `, items from ${plural(mine.returns, 'listing')}`}. Make room in
            your stash if they don't come in.
          </p>
        )}
        {!mine ? (
          <Empty>Loading…</Empty>
        ) : !mine.listings.length ? (
          <Empty>Nothing listed. What you list from Sell shows here.</Empty>
        ) : (
          <ul className="market-list">
            {mine.listings.map((l) => (
              <li key={l.id} className="market-item">
                <ListRow
                  lead={<Art items={items} item={{ ...l.item, count: l.count }} />}
                  name={<ItemName items={items} item={l.item} />}
                  meta={
                    <>
                      <Fitted items={items} item={l.item} />
                      {STATUS[l.status]}
                      {l.status === 'open' && ` · ${timeLeft(l.expiresAt - mine.now)}`} · sold{' '}
                      {l.sold} of {l.count}
                      {l.toReturn > 0 && ` · ${l.toReturn} to come back`}
                    </>
                  }
                  value={<Price amount={l.price} each={l.count > 1} />}
                  dim={l.status !== 'open'}
                  open={opened === l.id}
                  onClick={
                    l.status === 'open' ? () => setOpened(opened === l.id ? null : l.id) : undefined
                  }
                />
                {opened === l.id && (
                  <RowOpen>
                    <span className="market-note">
                      The fee isn't refunded; what hasn't sold comes back to your stash.
                    </span>
                    <Button
                      kind="danger"
                      busy={busy === l.id}
                      onClick={() => {
                        setBusy(l.id);
                        void onCancel(l).finally(() => {
                          setBusy(null);
                          setOpened(null);
                        });
                      }}
                    >
                      Cancel listing
                    </Button>
                  </RowOpen>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel
        className="market-panel"
        title="Your buy orders"
        meta={
          <>
            <b>{ordersOpen}</b> of {MARKET.maxOrders} up
          </>
        }
        foot={
          onNewOrder && (
            <Button kind="main" onClick={onNewOrder}>
              Create buy order
            </Button>
          )
        }
      >
        {mine && (mine.bought > 0 || mine.refunds > 0) && (
          <p className="market-line">
            Waiting to collect:{' '}
            {[
              mine.bought > 0 && `${plural(mine.bought, 'item')} bought`,
              mine.refunds > 0 && `${formatMoney(mine.refunds)} back from closed orders`,
            ]
              .filter(Boolean)
              .join(' and ')}
            . Bought items stay here until your stash has room for them.{' '}
            <Button
              busy={collecting}
              onClick={() => {
                setCollecting(true);
                void onCollect().finally(() => setCollecting(false));
              }}
            >
              Collect
            </Button>
          </p>
        )}
        {!mine ? (
          <Empty>Loading…</Empty>
        ) : !orders.length ? (
          <Empty>No buy orders. Create one to have other players sell you what you're after.</Empty>
        ) : (
          <ul className="market-list">
            {orders.map((o) => (
              <li key={o.id} className="market-item">
                <ListRow
                  lead={<Art items={items} item={createItem(items, o.item, o.count)} />}
                  name={itemDef(items, o.item).name}
                  meta={
                    <>
                      {o.status === 'sold' ? 'Filled' : STATUS[o.status]}
                      {o.status === 'open' && ` · ${timeLeft(o.expiresAt - mine.now)}`} · filled{' '}
                      {o.filled} of {o.count}
                      {o.toRefund > 0 && ` · ${formatMoney(o.toRefund)} to come back`}
                    </>
                  }
                  value={<Price amount={o.price} each />}
                  dim={o.status !== 'open'}
                  open={opened === o.id}
                  onClick={
                    o.status === 'open' ? () => setOpened(opened === o.id ? null : o.id) : undefined
                  }
                />
                {opened === o.id && (
                  <RowOpen>
                    <span className="market-note">
                      The fee isn't refunded; the money for what hasn't been filled comes back.
                    </span>
                    <Button
                      kind="danger"
                      busy={busy === o.id}
                      onClick={() => {
                        setBusy(o.id);
                        void onCancelOrder(o).finally(() => {
                          setBusy(null);
                          setOpened(null);
                        });
                      }}
                    >
                      Cancel order
                    </Button>
                  </RowOpen>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

/** What in the stash can fill buy orders: how many of each item, found in raid and plain. */
function fillable(items: ItemDb, profile: Profile): Map<string, number> {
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

/** How many items a search adds to Wanted that nobody has an order for yet. */
const UNWANTED = 24;

/** The space kept between the sticky toolbar and the picker's panel when a page turns, px. */
const PICK_GAP = 8;

/**
 * The buy orders (market.md → Buy orders): one tile per item with its best bid and how
 * many are wanted. It opens on what the player holds that buyers want; Everything shows
 * every order, and a search there also finds items without one, to place the first.
 */
function Wanted({
  items,
  me,
  locked,
  ordersFull,
  onFill,
  onOrder,
  picking,
  setPicking,
}: {
  items: ItemDb;
  me: ProfileResponse;
  locked: boolean;
  ordersFull: boolean;
  onFill: (item: string, count: number, total: number) => Promise<void>;
  onOrder: (item: string, price: number, count: number) => Promise<void>;
  /** Placing a buy order: every item that can be ordered shows, to pick one. */
  picking: boolean;
  setPicking: (on: boolean) => void;
}): ReactNode {
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState<MarketCategory>('all');
  const [show, setShow] = useState<'mine' | 'all'>('mine');
  // The item picked to order: its form shows in place of the lists.
  const [ordering, setOrdering] = useState<string | null>(null);
  // The picker's page; a new search or category starts it over.
  const [pickPage, setPickPage] = useState(0);
  const pickTop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setPickPage(0);
  }, [typed, category, picking]);
  const [groups, setGroups] = useState<MarketWantedResponse | null>(null);
  const [pages, setPages] = useState(1);
  const [only, setOnly] = useState<string | null>(null);
  const have = useMemo(() => fillable(items, me.profile), [items, me.profile]);

  useEffect(() => {
    const t = setTimeout(() => setQuery(typed), 300);
    return () => clearTimeout(t);
  }, [typed]);

  useEffect(() => {
    if (only) return;
    let live = true;
    const none: MarketWantedResponse = { groups: [], total: 0, now: Date.now() };
    void (async () => {
      if (show === 'mine' && !have.size) return none;
      const all: MarketWantedResponse = { groups: [], total: 0, now: Date.now() };
      for (let page = 0; page < pages; page++) {
        const q = new URLSearchParams({ page: String(page) });
        if (query.trim()) q.set('q', query.trim());
        if (category !== 'all') q.set('category', category);
        if (show === 'mine')
          q.set('items', [...have.keys()].slice(0, MARKET.maxItemFilter).join(','));
        const r = await getJson<MarketWantedResponse>(`/market/wanted?${q}`);
        all.groups.push(...r.groups);
        all.total = r.total;
        all.now = r.now;
        if (r.groups.length < MARKET.itemsPageSize) break;
      }
      return all;
    })().then(
      (r) => live && setGroups(r),
      () => live && setGroups(none),
    );
    return () => {
      live = false;
    };
    // The profile's version: a sale changes what's wanted and what's held.
  }, [query, category, show, pages, only, have, me.version]);

  const words = normalize(typed).split(/\s+/).filter(Boolean);
  const named = (id: string): boolean => {
    if (!words.length) return true;
    const def = itemDef(items, id);
    const names = normalize(`${def.name} ${def.shortName ?? ''}`);
    return words.every((w) => names.includes(w));
  };
  const tiles = (groups?.groups ?? []).filter((g) => items.has(g.item) && named(g.item));
  // A search over everything also finds items nobody has ordered yet.
  const unwanted = useMemo(() => {
    if (show !== 'all' || !words.length || !groups) return [];
    const wanted = new Set(groups.groups.map((g) => g.item));
    const out: MarketWantedGroup[] = [];
    for (const def of items.values()) {
      if (out.length >= UNWANTED) break;
      if (wanted.has(def.id) || cantOrder(items, def.id) || !named(def.id)) continue;
      out.push({ item: def.id, price: 0, wanted: 0, orders: 0 });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, groups, show, typed]);
  const all = [...tiles, ...unwanted];
  // Placing an order: every item that can be ordered, narrowed by the search and category.
  const types = MARKET_CATEGORIES.find((c) => c.id === category)?.types ?? [];
  const pickable = useMemo(() => {
    if (!picking) return [];
    const out: MarketWantedGroup[] = [];
    for (const def of items.values()) {
      if (cantOrder(items, def.id) || !named(def.id)) continue;
      if (types.length && !(types as readonly string[]).includes(def.type)) continue;
      out.push({ item: def.id, price: 0, wanted: 0, orders: 0 });
    }
    return out.sort((a, b) =>
      itemDef(items, a.item).name.localeCompare(itemDef(items, b.item).name),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, picking, typed, category]);
  const pickPages = Math.ceil(pickable.length / MARKET.itemsPageSize);
  const pickAt = Math.min(pickPage, Math.max(0, pickPages - 1));
  /** Turns the picker to a page, back at its top: the panel's head just under the sticky toolbar. */
  const flip = (page: number): void => {
    setPickPage(page);
    const top = pickTop.current;
    const scroller = top?.parentElement;
    if (!top || !scroller) return;
    const tools = scroller.querySelector('.ui-tools');
    const under = (tools ?? scroller).getBoundingClientRect();
    const edge = tools ? under.bottom + PICK_GAP : under.top;
    scroller.scrollTop += top.getBoundingClientRect().top - edge;
  };

  return (
    <>
      <Tools
        search={{
          value: typed,
          onChange: (text) => {
            setTyped(text);
            setOnly(null);
            setOrdering(null);
            setPages(1);
          },
          label: 'Search what is wanted',
        }}
        chips={{
          chips: MARKET_CATEGORIES,
          on: category,
          onPick: (id) => {
            setCategory(id as MarketCategory);
            setOnly(null);
            // Out of an order's form, back to the list or the picker the filter narrows.
            setOrdering(null);
            setPages(1);
          },
          label: 'Show',
        }}
      />
      <div className="market-sub market-sub-act">
        <ChipRow
          chips={[
            { id: 'mine', label: 'In my stash' },
            { id: 'all', label: 'Everything' },
          ]}
          on={show}
          onPick={(id) => {
            setShow(id as 'mine' | 'all');
            setGroups(null);
            setOnly(null);
            setPages(1);
            setPicking(false);
            setOrdering(null);
          }}
          label="Whose"
        />
        {!locked && !picking && !ordering && (
          <Button
            kind="main"
            onClick={() => {
              setOnly(null);
              setPicking(true);
            }}
          >
            Create buy order
          </Button>
        )}
      </div>
      {ordering ? (
        <OrderForm
          key={ordering}
          items={items}
          item={ordering}
          money={me.profile.money}
          full={ordersFull}
          onCancel={() => setOrdering(null)}
          onOrder={async (price, count) => {
            await onOrder(ordering, price, count);
            setOrdering(null);
            setPicking(false);
          }}
        />
      ) : picking ? (
        <>
          <div ref={pickTop} />
          <Panel
            className="market-panel"
            title="Pick an item to order"
            meta={
              <>
                <b>{pickable.length.toLocaleString()}</b> {pickable.length === 1 ? 'item' : 'items'}
              </>
            }
            foot={
              <>
                <span className="market-foot-start">
                  <Button onClick={() => setPicking(false)}>Back</Button>
                </span>
                <Pager page={pickAt} pages={pickPages} onChange={flip} />
              </>
            }
          >
            {!pickable.length ? (
              <Empty>Nothing matches. Try another search or category.</Empty>
            ) : (
              <ul className="vendors-grid market-tiles">
                {pickable
                  .slice(pickAt * MARKET.itemsPageSize, (pickAt + 1) * MARKET.itemsPageSize)
                  .map((g) => (
                    <WantedTile
                      key={g.item}
                      items={items}
                      group={g}
                      have={0}
                      picking
                      onClick={() => setOrdering(g.item)}
                    />
                  ))}
              </ul>
            )}
          </Panel>
        </>
      ) : only ? (
        <Bids
          key={only}
          items={items}
          item={only}
          me={me}
          locked={locked}
          have={have.get(only) ?? 0}
          ordersFull={ordersFull}
          onFill={(count, total) => onFill(only, count, total)}
          onOrder={(price, count) => onOrder(only, price, count)}
          onBack={() => setOnly(null)}
        />
      ) : (
        <Panel
          className="market-panel"
          title={show === 'mine' ? 'Wanted from your stash' : 'Wanted'}
          meta={
            locked ? (
              <LockTag />
            ) : groups ? (
              <>
                <b>{groups.total.toLocaleString()}</b> {groups.total === 1 ? 'item' : 'items'}
              </>
            ) : undefined
          }
          foot={
            groups && groups.groups.length < groups.total ? (
              <ShowMore
                left={groups.total - groups.groups.length}
                onClick={() => setPages(pages + 1)}
              />
            ) : undefined
          }
        >
          {!groups ? (
            <Empty>Loading…</Empty>
          ) : !all.length ? (
            <Empty>
              {show === 'mine'
                ? have.size
                  ? 'Nobody has a buy order up for what you hold. Everything shows what buyers want.'
                  : 'Nothing in your stash can fill a buy order. Items found in raid and in full condition can.'
                : words.length || category !== 'all'
                  ? 'No buy orders match. Try another search or category.'
                  : 'No buy orders yet. Create one to ask for what you need.'}
            </Empty>
          ) : (
            <ul className="vendors-grid market-tiles">
              {all.map((g) => (
                <WantedTile
                  key={g.item}
                  items={items}
                  group={g}
                  have={have.get(g.item) ?? 0}
                  onClick={() => setOnly(g.item)}
                />
              ))}
            </ul>
          )}
        </Panel>
      )}
      <p className="market-line">
        Buy orders are filled from your stash with items found in raid. The buyer's money is already
        held, so you're paid at once, with no fee.
      </p>
    </>
  );
}

/** One item buyers want: its picture, name, best bid, how many are wanted and how many you hold. */
function WantedTile({
  items,
  group,
  have,
  picking = false,
  onClick,
}: {
  items: ItemDb;
  group: MarketWantedGroup;
  have: number;
  /** In the order picker: the tile says what a vendor pays, the least a bid can be. */
  picking?: boolean;
  onClick: () => void;
}): ReactNode {
  const def = itemDef(items, group.item);
  const art = useMemo(() => {
    const item = createItem(items, group.item, 1);
    return itemPortrait(items, item, itemSize(items, item));
  }, [items, group.item]);
  const held = have > 0 ? ` · you have ${have.toLocaleString()}` : '';
  return (
    <li>
      <ItemCard
        name={def.name}
        rarity={colorOf(def)}
        art={art}
        label={
          group.orders
            ? `${def.name}, best bid ${formatMoney(group.price)}, ${group.wanted.toLocaleString()} wanted${held}`
            : picking
              ? `Create a buy order for ${def.name}`
              : `${def.name}, no buy orders yet`
        }
        price={
          group.orders ? (
            <>
              <Money amount={group.price} />
              <span className="market-listed">
                {group.wanted.toLocaleString()} wanted{held}
              </span>
            </>
          ) : (
            <span className="market-listed">{picking ? 'Tap to order' : 'No orders yet'}</span>
          )
        }
        onClick={onClick}
      />
    </li>
  );
}

/**
 * An item's buy orders as one pool: the seller picks a count on the slider, up to what
 * they hold and what's wanted, and the total fills the best bid first; the bid levels are
 * listed under it. Your own orders are left out (cancel them from My listings).
 */
function Bids({
  items,
  item,
  me,
  locked,
  have,
  ordersFull,
  onFill,
  onOrder,
  onBack,
}: {
  items: ItemDb;
  item: string;
  me: ProfileResponse;
  locked: boolean;
  /** How many the stash holds that can fill an order. */
  have: number;
  ordersFull: boolean;
  onFill: (count: number, total: number) => Promise<void>;
  onOrder: (price: number, count: number) => Promise<void>;
  onBack: () => void;
}): ReactNode {
  const [bids, setBids] = useState<MarketBidsResponse | null>(null);
  const [count, setCount] = useState(have);
  const [busy, setBusy] = useState(false);
  const [ordering, setOrdering] = useState(false);
  // Read again after every sale, done or refused: a refusal comes with a new total.
  const [reads, setReads] = useState(0);
  useEffect(() => {
    let live = true;
    getJson<MarketBidsResponse>(`/market/wanted/${encodeURIComponent(item)}`).then(
      (b) => live && setBids(b),
      () => live && setBids({ item, levels: [], wanted: 0, cheapest: null, now: Date.now() }),
    );
    return () => {
      live = false;
    };
  }, [item, me.version, reads]);
  const def = itemDef(items, item);
  if (ordering) {
    return (
      <OrderForm
        items={items}
        item={item}
        money={me.profile.money}
        full={ordersFull}
        onCancel={() => setOrdering(false)}
        onOrder={async (price, n) => {
          await onOrder(price, n);
          setOrdering(false);
        }}
      />
    );
  }
  const wanted = bids?.wanted ?? 0;
  const most = Math.min(have, wanted);
  const n = Math.max(1, Math.min(count, most));
  const total = bids && most > 0 ? (poolTotal(bids.levels, n) ?? 0) : 0;
  return (
    <Panel
      className="market-panel"
      title={def.name}
      meta={
        locked ? (
          <LockTag />
        ) : bids ? (
          <>
            <b>{wanted.toLocaleString()}</b> wanted
          </>
        ) : undefined
      }
      foot={
        <>
          <Button onClick={onBack}>All wanted</Button>
          {!locked && <Button onClick={() => setOrdering(true)}>Create buy order</Button>}
          {!locked && most > 0 && (
            <Button
              kind="main"
              busy={busy}
              onClick={() => {
                setBusy(true);
                void onFill(n, total).finally(() => {
                  setBusy(false);
                  setReads((r) => r + 1);
                });
              }}
            >
              Sell {n.toLocaleString()} for {formatMoney(total)}
            </Button>
          )}
        </>
      }
    >
      {!bids ? (
        <Empty>Loading…</Empty>
      ) : !wanted ? (
        <Empty>Nobody else has a buy order up for this now.</Empty>
      ) : (
        <>
          {!locked && most > 0 ? (
            <div className="market-pool">
              <span className="market-pool-qty">
                {n.toLocaleString()} / {most.toLocaleString()}
              </span>
              <QuantitySlider value={n} min={1} max={most} onChange={setCount} />
              <span className="market-pool-avg">
                avg <Money amount={Math.round(total / n)} /> each
              </span>
            </div>
          ) : (
            !locked && (
              <p className="market-line">
                You have none of this in your stash to sell: it must be found in raid and in full
                condition, with nothing fitted to it or inside it.
              </p>
            )
          )}
          <ul className="market-list">
            {bids.levels.map((l) => (
              <li key={l.price} className="market-item">
                <ListRow
                  name={
                    <>
                      <Money amount={l.price} /> each
                    </>
                  }
                  value={`${l.count.toLocaleString()} wanted`}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/**
 * The buy-order form (market.md → Buy orders): how many, at what bid, between what a
 * vendor pays and the cap, and under the cheapest listing (buying that is the better
 * deal). The whole cost is held with the order, and the fee is paid on top.
 */
function OrderForm({
  items,
  item,
  money,
  full,
  onCancel,
  onOrder,
}: {
  items: ItemDb;
  item: string;
  money: number;
  /** Every order slot is in use. */
  full: boolean;
  onCancel: () => void;
  onOrder: (price: number, count: number) => Promise<void>;
}): ReactNode {
  const def = itemDef(items, item);
  const { floor, cap } = bidBounds(items, item);
  const [bids, setBids] = useState<MarketBidsResponse | null>(null);
  const [price, setPrice] = useState(floor);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  // The bids now and the cheapest listing: the bid starts just over the best one.
  useEffect(() => {
    let live = true;
    getJson<MarketBidsResponse>(`/market/wanted/${encodeURIComponent(item)}`).then(
      (b) => {
        if (!live) return;
        setBids(b);
        const most = b.cheapest === null ? cap : Math.min(cap, b.cheapest - 1);
        const best = b.levels[0]?.price;
        if (best !== undefined) setPrice(Math.max(floor, Math.min(most, best + 1)));
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [item, floor, cap]);
  const cheapest = bids?.cheapest ?? null;
  const most = cheapest === null ? cap : Math.min(cap, cheapest - 1);
  const max = orderMax(items, item);
  const n = Math.max(1, Math.min(count, max));
  const held = price * n;
  const fee = marketFee(price, n);
  const whole = Number.isInteger(price);
  const warn =
    most < floor
      ? `One is listed at ${formatMoney(cheapest!)}, what a vendor pays: buy that instead.`
      : !whole || price < floor
        ? `Bid at least ${formatMoney(floor)} each: a vendor pays that.`
        : price > most
          ? cheapest !== null && most < cap
            ? `One is listed at ${formatMoney(cheapest)}: bid under that, or buy it.`
            : `Bid at most ${formatMoney(cap)} each.`
          : held + fee > money
            ? `That takes ${formatMoney(held + fee)}, and you have ${formatMoney(money)}.`
            : full
              ? `Every buy order slot is in use (${MARKET.maxOrders}).`
              : null;
  return (
    <Panel
      className="market-panel listing-form"
      title="Create a buy order"
      meta={def.name}
      foot={
        <>
          <Button onClick={onCancel}>Back</Button>
          <Button
            kind="main"
            busy={busy}
            disabled={!!warn}
            onClick={() => {
              setBusy(true);
              void onOrder(price, n).finally(() => setBusy(false));
            }}
          >
            Order {n.toLocaleString()} for {formatMoney(held)}
          </Button>
        </>
      }
    >
      <label className="listing-row">
        <span className="listing-label">How many</span>
        <NumberField className="listing-price" value={n} max={max} onChange={setCount} />
        <span className="listing-ref">Up to {max.toLocaleString()}</span>
      </label>
      <label className="listing-row">
        <span className="listing-label">Bid each</span>
        <NumberField className="listing-price" value={price} onChange={setPrice} />
        <span className="listing-ref">
          {bids?.levels[0] ? (
            <>
              Best bid now <Money amount={bids.levels[0].price} />
            </>
          ) : (
            'No one else has an order up'
          )}
          {cheapest !== null && (
            <>
              {' · '}cheapest listed <Money amount={cheapest} />
            </>
          )}
          {' · '}vendor pays <Money amount={floor} />
        </span>
      </label>
      <dl className="listing-sum">
        <div>
          <dt>Held for the order, back for what isn't filled</dt>
          <dd>
            <Money amount={held} />
          </dd>
        </div>
        <div>
          <dt>Fee, paid now and not refunded</dt>
          <dd>
            <Money amount={fee} />
          </dd>
        </div>
        <div>
          <dt>You pay now</dt>
          <dd>
            <Money amount={held + fee} short={held + fee > money} />
          </dd>
        </div>
      </dl>
      {warn && <Notice kind="warn">{warn}</Notice>}
      <p className="market-line">
        Runs {MARKET.durationMs / 86_400_000} days. What sellers fill waits for you to collect and
        isn't found in raid.
      </p>
    </Panel>
  );
}
