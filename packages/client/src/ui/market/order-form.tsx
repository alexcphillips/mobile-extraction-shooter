import {
  MARKET,
  bidBounds,
  itemDef,
  marketFee,
  orderMax,
  type ItemDb,
  type MarketBidsResponse,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Money, Notice, NumberField, Panel } from '../kit';
import { formatMoney } from '../money';
import { getJson } from './pieces';

/**
 * The buy-order form (market.md → Buy orders): how many, at what bid, between what a
 * vendor pays and the cap, and under the cheapest listing (buying that is the better
 * deal). The whole cost is held with the order, and the fee is paid on top.
 */
export function OrderForm({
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
        // Not over a bid typed while this was loading.
        const over = best !== undefined && Math.max(floor, Math.min(most, best + 1));
        if (over) setPrice((p) => (p === floor ? over : p));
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
