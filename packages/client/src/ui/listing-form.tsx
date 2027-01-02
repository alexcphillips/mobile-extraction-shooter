import {
  MARKET,
  canFillOrder,
  foundCount,
  cantOrder,
  itemDef,
  marketFee,
  marketFloor,
  poolTotal,
  type Item,
  type ItemDb,
  type MarketBidsResponse,
  type MarketListing,
  type MarketSearchResponse,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { call } from '../account';
import { fittedParts } from './fitted-parts';
import { Button, Money, NumberField, Panel, QuantitySlider, Notice } from './kit';
import { formatMoney } from './money';

/*
 * The listing screen (features/market.md → Browsing by item; roadmap MR-3): how many of
 * the stack, at what price, against the cheapest few listings now, and what the seller gets
 * after the fee next to what a vendor pays. An item's market page uses it, and the item
 * panel's Sell modal (item-details.md → Sell). Where buyers have orders up for the item
 * (market.md → Buy orders), it offers selling to them at once, above the listing's fields.
 */

/** How many of the cheapest listings the chart shows. */
const CHART = 5;

export function ListingForm({
  items,
  item,
  count: start,
  money,
  full,
  title = 'List an item',
  bar,
  onCancel,
  onList,
  onFill,
}: {
  items: ItemDb;
  /** The stack in the stash, as it is. */
  item: Item;
  /** How many to start with; all of it by default. */
  count?: number | undefined;
  money: number;
  /** Every listing slot is in use. */
  full: boolean;
  title?: string;
  /** Tabs in the title's place, on the item's market page. */
  bar?: ReactNode;
  /** Left out, there's no Back: the page around it has its own way out. */
  onCancel?: (() => void) | undefined;
  onList: (price: number, count: number) => Promise<void>;
  /** Sells `count` into the item's buy orders for `total`; left out where that can't be. */
  onFill?: ((count: number, total: number) => Promise<void>) | undefined;
}): ReactNode {
  const def = itemDef(items, item.item);
  const floor = marketFloor(items, item);
  const parts = fittedParts(items, item);
  const [price, setPrice] = useState(floor);
  // Of a mixed stack, only the found ones can go.
  const most = foundCount(item);
  const [count, setCount] = useState(start ?? most);
  const [cheapest, setCheapest] = useState<MarketListing[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [bids, setBids] = useState<MarketBidsResponse | null>(null);
  const [filling, setFilling] = useState(false);
  // What buyers pay now: the item's buy orders, if it can have any.
  // Only a copy in full condition fills an order (market.md → Buy orders).
  const canFill = !!onFill && cantOrder(items, item.item) === null && canFillOrder(items, item);
  useEffect(() => {
    if (!canFill) return;
    let live = true;
    call('GET', `/market/wanted/${encodeURIComponent(item.item)}`)
      .then((res) => res.json() as Promise<MarketBidsResponse>)
      .then(
        (r) => live && setBids(r),
        () => {},
      );
    return () => {
      live = false;
    };
  }, [item.item, canFill]);
  // The going rate: the cheapest few listings of the item by others, and a price just under.
  useEffect(() => {
    let live = true;
    call('GET', `/market?${new URLSearchParams({ item: item.item, sort: 'cheap' })}`)
      .then((res) => res.json() as Promise<MarketSearchResponse>)
      .then(
        (r) => {
          if (!live) return;
          const others = r.listings.filter((l) => !l.mine).slice(0, CHART);
          setCheapest(others);
          // Not over a price typed while this was loading.
          const under = others[0] && Math.max(floor, others[0].price - 1);
          if (under) setPrice((p) => (p === floor ? under : p));
        },
        () => live && setCheapest([]),
      );
    return () => {
      live = false;
    };
  }, [item.item, floor]);
  const n = Math.min(count, most);
  const fee = marketFee(price, n);
  const gets = price * n - fee;
  const vendor = floor * n;
  const low = !Number.isInteger(price) || price < floor;
  const ok = !low && fee <= money && !full;
  // Sold to buyers now: as many of the count as they want, best bid first.
  const sellNow = bids && bids.wanted > 0 ? Math.min(n, bids.wanted) : 0;
  const nowTotal = sellNow ? (poolTotal(bids!.levels, sellNow) ?? 0) : 0;
  return (
    <Panel
      className="market-panel listing-form"
      {...(bar ? { bar } : { title, meta: def.name })}
      foot={
        <>
          {onCancel && <Button onClick={onCancel}>Back</Button>}
          <Button
            kind="main"
            busy={busy}
            disabled={!ok}
            onClick={() => {
              setBusy(true);
              void onList(price, n).finally(() => setBusy(false));
            }}
          >
            List {n > 1 ? `${n.toLocaleString()} ` : ''}for {formatMoney(price * n)}
          </Button>
        </>
      }
    >
      {parts.length > 0 && (
        <Notice kind="warn">Sells with what's fitted to it: {parts.join(', ')}.</Notice>
      )}
      {sellNow > 0 && (
        <div className="listing-row listing-now">
          <span className="listing-label">Sell now</span>
          <span className="listing-ref">
            {bids!.wanted.toLocaleString()} wanted, best bid{' '}
            <Money amount={bids!.levels[0]!.price} /> each. No fee, paid at once.
          </span>
          <Button
            busy={filling}
            onClick={() => {
              setFilling(true);
              void onFill!(sellNow, nowTotal).finally(() => setFilling(false));
            }}
          >
            Sell {sellNow > 1 ? `${sellNow.toLocaleString()} ` : ''}now for {formatMoney(nowTotal)}
          </Button>
        </div>
      )}
      <PriceChart listings={cheapest} price={price} />
      {item.count > 1 && most > 0 && (
        <div className="listing-row">
          <span className="listing-label">How many</span>
          <QuantitySlider value={n} min={1} max={most} onChange={setCount} />
          <b className="listing-qty">
            {n.toLocaleString()} / {most.toLocaleString()}
          </b>
          {most < item.count && (
            <span className="listing-ref">
              {most.toLocaleString()} of {item.count.toLocaleString()} found in raid
            </span>
          )}
        </div>
      )}
      <label className="listing-row">
        <span className="listing-label">Price{n > 1 ? ' each' : ''}</span>
        <NumberField className="listing-price" value={price} onChange={setPrice} />
        <span className="listing-ref">
          {cheapest?.[0] ? (
            <>
              Cheapest now <Money amount={cheapest[0].price} />
            </>
          ) : (
            'No one else lists it now'
          )}
          {' · '}vendor pays <Money amount={floor} />
        </span>
      </label>
      <dl className="listing-sum">
        <div>
          <dt>Fee, paid now and not refunded</dt>
          <dd>
            <Money amount={fee} short={fee > money} />
          </dd>
        </div>
        <div>
          <dt>You get if it all sells</dt>
          <dd>
            <Money amount={gets} />
          </dd>
        </div>
        <div>
          <dt>Against a vendor</dt>
          <dd className={gets >= vendor ? 'listing-gain' : 'listing-loss'}>
            {gets >= vendor ? '+' : '−'}
            <Money amount={Math.abs(gets - vendor)} />
          </dd>
        </div>
      </dl>
      {(low || full) && (
        <Notice kind="warn">
          {low ? `Ask at least ${formatMoney(floor)} each: a vendor pays that.` : ''}
          {full ? ` Every listing slot is in use (${MARKET.maxListings}).` : ''}
        </Notice>
      )}
    </Panel>
  );
}

/**
 * The cheapest few listings now as bars, not a price history, with the seller's own price
 * among them in the accent color, so they can see where it would sit.
 */
function PriceChart({
  listings,
  price,
}: {
  listings: readonly MarketListing[] | null;
  price: number;
}): ReactNode {
  if (!listings) return <p className="listing-chart-empty">Loading the market…</p>;
  if (!listings.length)
    return <p className="listing-chart-empty">Nothing else is listed: you set the price.</p>;
  const rows = [
    ...listings.map((l) => ({ key: l.id, price: l.price, count: l.item.count, you: false })),
    { key: 'you', price, count: 0, you: true },
  ].sort((a, b) => a.price - b.price || Number(a.you) - Number(b.you));
  const top = Math.max(...rows.map((r) => r.price), 1);
  return (
    <ul className="listing-chart" aria-label="The cheapest listings now">
      {rows.map((r) => (
        <li key={r.key} className={r.you ? 'is-you' : undefined}>
          <span className="listing-bar" style={{ width: `${(r.price / top) * 100}%` }} />
          <span className="listing-bar-text">
            <Money amount={r.price} />
            {r.you ? ' yours' : ` × ${r.count.toLocaleString()}`}
          </span>
        </li>
      ))}
    </ul>
  );
}
