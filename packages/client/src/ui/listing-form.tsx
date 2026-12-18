import {
  MARKET,
  itemDef,
  marketFee,
  marketFloor,
  type Item,
  type ItemDb,
  type MarketListing,
  type MarketSearchResponse,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { call } from '../account';
import { Button, Money, Panel, QuantitySlider } from './kit';
import { formatMoney } from './money';

/*
 * The listing screen (features/market.md → Browsing by item; roadmap MR-3): how many of
 * the stack, at what price, against the cheapest few listings now, and what the seller gets
 * after the fee next to what a vendor pays. The market's Sell tab uses it, and the item
 * panel's Sell modal (item-details.md → Sell).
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
  onCancel,
  onList,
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
  onCancel: () => void;
  onList: (price: number, count: number) => Promise<void>;
}): ReactNode {
  const def = itemDef(items, item.item);
  const floor = marketFloor(items, item);
  const [price, setPrice] = useState(floor);
  const [count, setCount] = useState(start ?? item.count);
  const [cheapest, setCheapest] = useState<MarketListing[] | null>(null);
  const [busy, setBusy] = useState(false);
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
          if (others[0]) setPrice(Math.max(floor, others[0].price - 1));
        },
        () => live && setCheapest([]),
      );
    return () => {
      live = false;
    };
  }, [item.item, floor]);
  const n = Math.min(count, item.count);
  const fee = marketFee(price, n);
  const gets = price * n - fee;
  const vendor = floor * n;
  const low = !Number.isInteger(price) || price < floor;
  const ok = !low && fee <= money && !full;
  return (
    <Panel
      className="market-panel listing-form"
      title={title}
      meta={def.name}
      foot={
        <>
          <Button onClick={onCancel}>Back</Button>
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
      <PriceChart listings={cheapest} price={price} />
      {item.count > 1 && (
        <div className="listing-row">
          <span className="listing-label">How many</span>
          <QuantitySlider value={n} min={1} max={item.count} onChange={setCount} />
          <b className="listing-qty">
            {n.toLocaleString()} / {item.count.toLocaleString()}
          </b>
        </div>
      )}
      <label className="listing-row">
        <span className="listing-label">Price{n > 1 ? ' each' : ''}</span>
        <input
          className="listing-price"
          type="number"
          inputMode="numeric"
          min={floor}
          value={price}
          onChange={(e) => setPrice(Math.floor(Number(e.target.value) || 0))}
        />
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
        <p className="listing-warn">
          {low ? `Ask at least ${formatMoney(floor)} each: a vendor pays that.` : ''}
          {full ? ` Every listing slot is in use (${MARKET.maxListings}).` : ''}
        </p>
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
