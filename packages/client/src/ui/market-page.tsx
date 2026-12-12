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
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccountError, call } from '../account';
import { itemPortrait } from '../render/item-portrait';
import { colorOf } from './raid-screen';

/*
 * The player market (features/market.md), after Tarkov's flea market. Browse: every open
 * listing, with a search, category chips (and the barter categories under Barter), a sort
 * and an item's own offers a tap away. Sell: what in the stash can be listed, with the
 * vendor's price as the floor and the fee shown. My listings: yours, to cancel, and the
 * money and items waiting are collected whenever the page opens.
 */

type Tab = 'browse' | 'sell' | 'mine';

const SORTS: readonly [MarketSort, string][] = [
  ['cheap', 'Price ↑'],
  ['dear', 'Price ↓'],
  ['new', 'Newest'],
  ['ending', 'Ending soon'],
];

/** Item names use ×, which nobody types on a phone. */
const normalize = (text: string): string => text.toLowerCase().replaceAll('×', 'x');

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
    <span className="market-art" style={{ ['--rarity' as string]: colorOf(itemDef(items, item.item)) }}>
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

export function MarketPage({
  items,
  me,
  notice,
  onBack,
  onStash,
  onList,
  onBuy,
  onCollect,
}: {
  items: ItemDb;
  me: ProfileResponse;
  notice: string | null;
  onBack: () => void;
  onStash: () => void;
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
      <header className="raid-tabs">
        <button onClick={onBack}>Back</button>
        <span className="stash-title">Market</span>
        <nav className="market-tabs" role="tablist">
          {(
            [
              ['browse', 'Browse'],
              ['sell', 'Sell'],
              ['mine', `My listings${open ? ` (${open})` : ''}`],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? 'active' : undefined}
              onClick={() => setTab(t)}
            >
              {label}
            </button>
          ))}
        </nav>
        <span className="raid-spacer" />
        <span className="vendors-money">
          <b>{profile.money.toLocaleString()}</b> money
        </span>
        <button onClick={onStash}>Stash</button>
      </header>
      {notice && <p className="menu-notice">{notice}</p>}
      {error && <p className="menu-notice">{error}</p>}
      {locked && (
        <p className="menu-notice">
          The market opens at level {MARKET.level}: you can look, but not buy or sell yet.
        </p>
      )}
      <section className="market-main">
        {tab === 'browse' && (
          <Browse items={items} me={me} locked={locked} onBuy={onBuy} />
        )}
        {tab === 'sell' && (
          <Sell items={items} me={me} locked={locked} slotsLeft={MARKET.maxListings - open} onList={onList} />
        )}
        {tab === 'mine' && (
          <Mine
            items={items}
            mine={mine}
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
  const [loot, setLoot] = useState<string | null>(null);
  const [only, setOnly] = useState<string | null>(null);
  const [sort, setSort] = useState<MarketSort>('cheap');
  const [sortOpen, setSortOpen] = useState(false);
  const [result, setResult] = useState<MarketSearchResponse | null>(null);
  const [pages, setPages] = useState(1);
  const [buying, setBuying] = useState<string | null>(null);

  // What's typed is searched a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(typed), 300);
    return () => clearTimeout(t);
  }, [typed]);

  // The barter categories, from the items' own.
  const lootCats = useMemo(() => {
    const set = new Set<string>();
    for (const def of items.values()) if (def.type === 'loot' && def.category) set.add(def.category);
    return [...set].sort();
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

  return (
    <>
      <div className="vendors-tools market-tools">
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Search"
          aria-label="Search the market"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setPages(1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && typed) {
              e.stopPropagation();
              setTyped('');
            }
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <div className="stash-chips" role="radiogroup" aria-label="Show">
          {MARKET_CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={c.id === category}
              className={c.id === category ? 'active' : undefined}
              onClick={() => {
                setCategory(c.id);
                setLoot(null);
                setPages(1);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
        {/* Not a <select> (CP-2): a pad's cursor can't open a native one. */}
        <span className="stash-sort">
          <button
            className={sortOpen ? 'active' : undefined}
            aria-expanded={sortOpen}
            aria-label="Sort by"
            onClick={() => setSortOpen(!sortOpen)}
          >
            Sort: {SORTS.find(([s]) => s === sort)![1]}
          </button>
          {sortOpen && (
            <span className="stash-sort-menu" role="menu">
              {SORTS.map(([s, label]) => (
                <button
                  key={s}
                  role="menuitemradio"
                  aria-checked={s === sort}
                  className={s === sort ? 'active' : undefined}
                  onClick={() => {
                    setSort(s);
                    setSortOpen(false);
                    setPages(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </span>
          )}
        </span>
      </div>
      {category === 'loot' && (
        <div className="stash-chips market-sub" role="radiogroup" aria-label="Barter category">
          {[null, ...lootCats].map((c) => (
            <button
              key={c ?? 'all'}
              role="radio"
              aria-checked={c === loot}
              className={c === loot ? 'active' : undefined}
              onClick={() => {
                setLoot(c);
                setPages(1);
              }}
            >
              {c ?? 'All barter'}
            </button>
          ))}
        </div>
      )}
      {only && (
        <p className="market-only">
          Offers for <b>{itemDef(items, only).name}</b>
          <button onClick={() => setOnly(null)}>Show all</button>
        </p>
      )}
      {!result ? (
        <p className="market-empty">Loading…</p>
      ) : !shown.length ? (
        <p className="market-empty">
          No listings{words.length || category !== 'all' || only ? ' match' : ' yet'}.
        </p>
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
              open={buying === l.id}
              onOpen={() => setBuying(buying === l.id ? null : l.id)}
              onItem={() => {
                setOnly(l.item.item);
                setTyped('');
                setPages(1);
              }}
              onBuy={async (n) => {
                await onBuy(l, n);
                setBuying(null);
              }}
            />
          ))}
        </ul>
      )}
      {result && result.listings.length < result.total && (
        <button className="market-more" onClick={() => setPages(pages + 1)}>
          Show more ({(result.total - result.listings.length).toLocaleString()})
        </button>
      )}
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
  onItem: () => void;
  onBuy: (count: number) => Promise<void>;
}): ReactNode {
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const max = listing.item.count;
  const total = listing.price * count;
  const vendor = marketFloor(items, { ...listing.item, count: 1 });
  return (
    <li className={`market-row${open ? ' open' : ''}`}>
      <Art items={items} item={listing.item} />
      <span className="market-info">
        <button className="market-name" onClick={onItem} title="Show only offers for this item">
          <ItemName items={items} item={listing.item} />
        </button>
        <span className="market-meta">
          {listing.mine ? 'Yours' : listing.seller} · {timeLeft(listing.expiresAt - now)} · vendor
          pays {vendor.toLocaleString()}
        </span>
      </span>
      <span className="market-price">
        <b>{listing.price.toLocaleString()}</b>
        {max > 1 && <span className="market-each">each</span>}
      </span>
      {!listing.mine && (
        <button className="market-buy" disabled={locked} onClick={onOpen}>
          {open ? 'Close' : 'Buy'}
        </button>
      )}
      {open && (
        <span className="market-confirm">
          {max > 1 && (
            <span className="market-count">
              <button onClick={() => setCount(Math.max(1, count - 1))} aria-label="Fewer">
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={max}
                value={count}
                onChange={(e) => setCount(Math.min(max, Math.max(1, Number(e.target.value) || 1)))}
              />
              <button onClick={() => setCount(Math.min(max, count + 1))} aria-label="More">
                +
              </button>
              <button onClick={() => setCount(max)}>All</button>
            </span>
          )}
          <button
            className="primary"
            disabled={busy || total > money}
            onClick={() => {
              setBusy(true);
              void onBuy(count).finally(() => setBusy(false));
            }}
          >
            {total > money ? `Need ${total.toLocaleString()}` : `Buy for ${total.toLocaleString()}`}
          </button>
        </span>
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
  const [showAll, setShowAll] = useState(false);
  const [picked, setPicked] = useState<Listable | null>(null);
  const listable = all.filter((l) => !l.why);
  const shown = showAll ? all : listable;

  if (picked) {
    return (
      <ListForm
        items={items}
        what={picked}
        money={profile.money}
        disabled={locked || slotsLeft <= 0}
        onCancel={() => setPicked(null)}
        onList={async (price) => {
          await onList(picked.ref, price);
          setPicked(null);
        }}
      />
    );
  }
  return (
    <>
      <p className="market-hint">
        Only items found in raid can be listed, empty and unloaded. You can have{' '}
        {MARKET.maxListings} listings up ({Math.max(0, slotsLeft)} left); each costs a{' '}
        {Math.round(MARKET.feeRate * 100)}% fee and runs {MARKET.durationMs / 3_600_000} hours.
        Bought items are no longer found in raid.
      </p>
      <label className="market-toggle">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />{' '}
        Show what can't be listed ({all.length - listable.length})
      </label>
      {!shown.length ? (
        <p className="market-empty">Nothing in your stash can be listed.</p>
      ) : (
        <ul className="market-list">
          {shown.map((l) => (
            <li key={`${l.ref.owner.kind === 'container' ? l.ref.owner.id : ''}:${'index' in l.ref ? l.ref.index : ''}`} className={`market-row${l.why ? ' disabled' : ''}`}>
              <Art items={items} item={l.item} />
              <span className="market-info">
                <span className="market-name">
                  <ItemName items={items} item={l.item} />
                </span>
                <span className="market-meta">
                  {l.why ?? `Vendor pays ${marketFloor(items, l.item).toLocaleString()} each`}
                </span>
              </span>
              {!l.why && (
                <button className="market-buy" disabled={locked} onClick={() => setPicked(l)}>
                  List
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ListForm({
  items,
  what,
  money,
  disabled,
  onCancel,
  onList,
}: {
  items: ItemDb;
  what: Listable;
  money: number;
  disabled: boolean;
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
  const ok = Number.isInteger(price) && price >= floor && fee <= money;
  return (
    <div className="market-form">
      <div className="market-row">
        <Art items={items} item={what.item} />
        <span className="market-info">
          <span className="market-name">
            <ItemName items={items} item={what.item} />
          </span>
          <span className="market-meta">
            Vendor pays {floor.toLocaleString()} each ·{' '}
            {cheapest === null ? 'no other offers' : `cheapest offer ${cheapest.toLocaleString()}`}
          </span>
        </span>
      </div>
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
      <p className="market-sum">
        {count > 1 && (
          <>
            {count} for <b>{(price * count).toLocaleString()}</b> ·{' '}
          </>
        )}
        Fee <b>{fee.toLocaleString()}</b>, paid now and not refunded
        {price < floor && <span className="market-warn"> · at least {floor.toLocaleString()}</span>}
        {fee > money && <span className="market-warn"> · not enough money for the fee</span>}
      </p>
      <div className="market-actions">
        <button onClick={onCancel}>Back</button>
        <button
          className="primary"
          disabled={disabled || !ok || busy}
          onClick={() => {
            setBusy(true);
            void onList(price).finally(() => setBusy(false));
          }}
        >
          List for {(price * count).toLocaleString()}
        </button>
      </div>
    </div>
  );
}

const STATUS: Record<MyListing['status'], string> = {
  open: 'Up',
  sold: 'Sold out',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

function Mine({
  items,
  mine,
  onCancel,
}: {
  items: ItemDb;
  mine: MyMarketResponse | null;
  onCancel: (listing: MyListing) => Promise<void>;
}): ReactNode {
  const [busy, setBusy] = useState<string | null>(null);
  if (!mine) return <p className="market-empty">Loading…</p>;
  return (
    <>
      {(mine.money > 0 || mine.returns > 0) && (
        <p className="market-hint">
          Waiting to collect: {mine.money.toLocaleString()} money from {mine.sales} sale
          {mine.sales === 1 ? '' : 's'}
          {mine.returns > 0 && `, items from ${mine.returns} listing${mine.returns === 1 ? '' : 's'}`}
          . Make room in your stash if they don't come in.
        </p>
      )}
      {!mine.listings.length ? (
        <p className="market-empty">You have no listings. List something from the Sell tab.</p>
      ) : (
        <ul className="market-list">
          {mine.listings.map((l) => (
            <li key={l.id} className={`market-row${l.status === 'open' ? '' : ' closed'}`}>
              <Art items={items} item={{ ...l.item, count: l.count }} />
              <span className="market-info">
                <span className="market-name">
                  <ItemName items={items} item={l.item} />
                </span>
                <span className="market-meta">
                  {STATUS[l.status]}
                  {l.status === 'open' && ` · ${timeLeft(l.expiresAt - mine.now)}`} · sold {l.sold} of{' '}
                  {l.count}
                  {l.toReturn > 0 && ` · ${l.toReturn} to come back`}
                </span>
              </span>
              <span className="market-price">
                <b>{l.price.toLocaleString()}</b>
                {l.count > 1 && <span className="market-each">each</span>}
              </span>
              {l.status === 'open' && (
                <button
                  className="market-buy"
                  disabled={busy === l.id}
                  onClick={() => {
                    setBusy(l.id);
                    void onCancel(l).finally(() => setBusy(null));
                  }}
                >
                  Cancel
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
