import {
  MARKET,
  MARKET_CATEGORIES,
  cantList,
  condition,
  itemDef,
  itemSize,
  levelOf,
  marketFee,
  marketFloor,
  stashOwner,
  type Item,
  type ItemDb,
  type ItemRef,
  type MarketCategory,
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
  ListRow,
  RowOpen,
  Money,
  Panel,
  TabBar,
  Tag,
  Tools,
  TopBar,
  type PageBar,
} from './kit';
import { formatMoney } from './money';
import { colorOf } from './raid-screen';

/*
 * The player market (features/market.md), after Tarkov's flea market. Browse: every open
 * listing, with a search, category chips (and the barter categories under Barter), a sort
 * and an item's own offers a tap away. Sell: what in the stash can be listed, with the
 * vendor's price as the floor and the fee shown. My listings: yours, to cancel, and the
 * money and items waiting are collected whenever the page opens. Each list is one panel of
 * list rows (ui.md); tapping a row opens what can be done with it under it.
 */

type Tab = 'browse' | 'sell' | 'mine';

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

export function MarketPage({
  items,
  me,
  notice,
  onBack,
  bar,
  onList,
  onBuy,
  onCollect,
}: {
  items: ItemDb;
  me: ProfileResponse;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  /** Each resolves when done or refused (the notice says which). */
  onList: (from: ItemRef, price: number) => Promise<void>;
  onBuy: (listing: MarketListing, count: number) => Promise<void>;
  onCollect: () => Promise<void>;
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
        if ((m.sales > 0 || m.returns > 0) && !me.raid) void onCollect();
      },
      (err: unknown) => live && setError(err instanceof AccountError ? err.message : String(err)),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.version, refresh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  const open = mine?.listings.filter((l) => l.status === 'open').length ?? 0;
  return (
    <div className="raid stash vendors market" role="dialog" aria-label="Market">
      <TopBar title="Market" onBack={onBack} current="market" {...bar} />
      <TabBar
        tabs={[
          { id: 'browse', label: 'Browse' },
          { id: 'sell', label: 'Sell' },
          { id: 'mine', label: 'My listings' },
        ]}
        value={tab}
        onChange={(t) => setTab(t as Tab)}
      />
      {notice && <p className="menu-notice">{notice}</p>}
      {error && <p className="menu-notice">{error}</p>}
      <section className="market-main">
        {tab === 'browse' && <Browse items={items} me={me} locked={locked} onBuy={onBuy} />}
        {tab === 'sell' && (
          <Sell
            items={items}
            me={me}
            locked={locked}
            slotsLeft={MARKET.maxListings - open}
            onList={onList}
          />
        )}
        {tab === 'mine' && (
          <Mine
            items={items}
            mine={mine}
            open={open}
            onCancel={async (l) => {
              try {
                await call('POST', `/market/${encodeURIComponent(l.id)}/cancel`);
              } catch (err) {
                if (!(err instanceof AccountError)) throw err;
                setError(err.message);
              }
              // Collecting brings the items back; the listings are read afresh.
              setRefresh((n) => n + 1);
            }}
          />
        )}
      </section>
    </div>
  );
}

function Browse({
  items,
  me,
  locked,
  onBuy,
}: {
  items: ItemDb;
  me: ProfileResponse;
  locked: boolean;
  onBuy: (listing: MarketListing, count: number) => Promise<void>;
}): ReactNode {
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [category, setCategory] = useState<MarketCategory>('all');
  const [loot, setLoot] = useState<string>('');
  const [only, setOnly] = useState<string | null>(null);
  const [sort, setSort] = useState<MarketSort>('cheap');
  const [result, setResult] = useState<MarketSearchResponse | null>(null);
  const [pages, setPages] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);

  // What's typed is searched a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(typed), 300);
    return () => clearTimeout(t);
  }, [typed]);

  // The barter categories, from the items' own ('' is all of them).
  const lootChips = useMemo(() => {
    const set = new Set<string>();
    for (const def of items.values())
      if (def.type === 'loot' && def.category) set.add(def.category);
    return [{ id: '', label: 'All barter' }, ...[...set].sort().map((c) => ({ id: c, label: c }))];
  }, [items]);

  const search = useCallback(
    async (n: number): Promise<MarketSearchResponse> => {
      const all: MarketSearchResponse = { listings: [], total: 0, now: Date.now() };
      for (let page = 0; page < n; page++) {
        const q = new URLSearchParams({ sort, page: String(page) });
        if (query.trim()) q.set('q', query.trim());
        if (category !== 'all') q.set('category', category);
        if (category === 'loot' && loot) q.set('loot', loot);
        if (only) q.set('item', only);
        const r = await getJson<MarketSearchResponse>(`/market?${q}`);
        all.listings.push(...r.listings);
        all.total = r.total;
        all.now = r.now;
        if (r.listings.length < MARKET.pageSize) break;
      }
      return all;
    },
    [query, category, loot, only, sort],
  );

  useEffect(() => {
    let live = true;
    search(pages).then(
      (r) => live && setResult(r),
      () => live && setResult({ listings: [], total: 0, now: Date.now() }),
    );
    return () => {
      live = false;
    };
    // The profile's version: a buy changes what's left.
  }, [search, pages, me.version]);

  // Typing a search shows matches only by name, never stale results for an older query.
  const words = normalize(typed).split(/\s+/).filter(Boolean);
  const shown = (result?.listings ?? []).filter((l) => {
    if (!words.length) return true;
    const def = itemDef(items, l.item.item);
    const names = normalize(`${def.name} ${def.shortName ?? ''}`);
    return words.every((w) => names.includes(w));
  });
  const filtered = words.length > 0 || category !== 'all' || only !== null;

  return (
    <>
      <Tools
        search={{
          value: typed,
          onChange: (text) => {
            setTyped(text);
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
              setPages(1);
            }}
            label="Barter category"
          />
        </div>
      )}
      <Panel
        className="market-panel"
        title={only ? itemDef(items, only).name : 'Offers'}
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
          only || (result && result.listings.length < result.total) ? (
            <>
              {only && <Button onClick={() => setOnly(null)}>All items</Button>}
              {result && result.listings.length < result.total && (
                <Button onClick={() => setPages(pages + 1)}>
                  Show {plural(result.total - result.listings.length, 'more offer')}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {!result ? (
          <Empty>Loading…</Empty>
        ) : !shown.length ? (
          <Empty>
            {filtered
              ? 'No offers match. Try another search or category.'
              : 'Nothing is listed yet. Offers show here as players list what they find.'}
          </Empty>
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
                onItem={
                  only
                    ? undefined
                    : () => {
                        setOnly(l.item.item);
                        setTyped('');
                        setPages(1);
                        setOpened(null);
                      }
                }
                onBuy={async (n) => {
                  await onBuy(l, n);
                  setOpened(null);
                }}
              />
            ))}
          </ul>
        )}
      </Panel>
      <p className="market-line">Bought items go to your stash and aren't found in raid.</p>
    </>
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
  onItem,
  onBuy,
}: {
  items: ItemDb;
  listing: MarketListing;
  now: number;
  money: number;
  locked: boolean;
  open: boolean;
  onOpen: () => void;
  /** Shows only this item's offers; none when they already are. */
  onItem?: (() => void) | undefined;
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
          {onItem && (
            <span className="market-all">
              <Button onClick={onItem}>All offers for this</Button>
            </span>
          )}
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
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label="How many"
                    min={1}
                    max={max}
                    value={count}
                    onChange={(e) =>
                      setCount(Math.min(max, Math.max(1, Number(e.target.value) || 1)))
                    }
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
}: {
  items: ItemDb;
  me: ProfileResponse;
  locked: boolean;
  slotsLeft: number;
  onList: (from: ItemRef, price: number) => Promise<void>;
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
  const [picked, setPicked] = useState<Listable | null>(null);
  const listable = all.filter((l) => !l.why);
  const shown = show === 'all' ? all : listable;
  const full = slotsLeft <= 0;

  if (picked) {
    return (
      <ListForm
        items={items}
        what={picked}
        money={profile.money}
        full={full}
        onCancel={() => setPicked(null)}
        onList={async (price) => {
          await onList(picked.ref, price);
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
        {Math.round(MARKET.feeRate * 100)}% fee and runs {MARKET.durationMs / 3_600_000} hours.
      </p>
    </>
  );
}

function ListForm({
  items,
  what,
  money,
  full,
  onCancel,
  onList,
}: {
  items: ItemDb;
  what: Listable;
  money: number;
  full: boolean;
  onCancel: () => void;
  onList: (price: number) => Promise<void>;
}): ReactNode {
  const floor = marketFloor(items, what.item);
  const [price, setPrice] = useState(floor);
  const [cheapest, setCheapest] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // The going rate: the cheapest offer for the same item.
  useEffect(() => {
    let live = true;
    getJson<MarketSearchResponse>(
      `/market?${new URLSearchParams({ item: what.item.item, sort: 'cheap' })}`,
    ).then(
      (r) => {
        if (!live) return;
        const best = r.listings[0]?.price ?? null;
        setCheapest(best);
        if (best !== null) setPrice(Math.max(floor, best - 1));
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [what.item.item, floor]);
  const count = what.item.count;
  const fee = marketFee(price, count);
  const low = !Number.isInteger(price) || price < floor;
  const ok = !low && fee <= money && !full;
  return (
    <Panel
      className="market-panel market-form"
      title="List an item"
      foot={
        <>
          <Button onClick={onCancel}>Back</Button>
          <Button
            kind="main"
            busy={busy}
            disabled={!ok}
            onClick={() => {
              setBusy(true);
              void onList(price).finally(() => setBusy(false));
            }}
          >
            List for {formatMoney(price * count)}
          </Button>
        </>
      }
    >
      <ListRow
        lead={<Art items={items} item={what.item} />}
        name={<ItemName items={items} item={what.item} />}
        meta={
          <>
            Vendor pays <Money amount={floor} /> each ·{' '}
            {cheapest === null ? (
              'no other offers'
            ) : (
              <>
                cheapest offer <Money amount={cheapest} />
              </>
            )}
          </>
        }
      />
      <label className="market-field">
        Price{count > 1 ? ' each' : ''}
        <input
          type="number"
          inputMode="numeric"
          min={floor}
          value={price}
          onChange={(e) => setPrice(Math.floor(Number(e.target.value) || 0))}
        />
      </label>
      {/* One line by the action that says whether it can go ahead (ui.md, What's still needed). */}
      <p className="market-sum">
        {count > 1 && (
          <>
            {count} for <Money amount={price * count} /> ·{' '}
          </>
        )}
        Fee <Money amount={fee} short={fee > money} />, paid now and not refunded
        {low && (
          <span className="market-warn">
            {' '}
            · at least <Money amount={floor} />
          </span>
        )}
        {full && ' · every listing slot is in use'}
      </p>
    </Panel>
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
  onCancel,
}: {
  items: ItemDb;
  mine: MyMarketResponse | null;
  open: number;
  onCancel: (listing: MyListing) => Promise<void>;
}): ReactNode {
  const [busy, setBusy] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  return (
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
          {mine.returns > 0 && `, items from ${plural(mine.returns, 'listing')}`}. Make room in your
          stash if they don't come in.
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
  );
}
