import {
  MARKET,
  createItem,
  itemDef,
  type ItemDb,
  type MyListing,
  type MyMarketResponse,
  type MyOrder,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { Button, Empty, ListRow, Money, Panel, RowOpen } from '../kit';
import { formatMoney } from '../money';
import { Art, Fitted, ItemName, timeLeft, type ItemSpot } from './pieces';

const STATUS: Record<MyListing['status'], string> = {
  open: 'Up',
  sold: 'Sold out',
  canceled: 'Canceled',
  expired: 'Expired',
};

const plural = (n: number, one: string): string =>
  `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

/**
 * My trades (features/market.md): the player's listings and buy orders beside each other,
 * with what's waiting to be collected. A row opens on canceling it and on its item's page.
 */
export function Trades({
  items,
  mine,
  onCancel,
  onCancelOrder,
  onCollect,
  onOpen,
}: {
  items: ItemDb;
  mine: MyMarketResponse | null;
  onCancel: (listing: MyListing) => Promise<void>;
  onCancelOrder: (order: MyOrder) => Promise<void>;
  /** Tries again to bring in what's waiting (bought items the stash had no room for). */
  onCollect: () => Promise<void>;
  onOpen: (spot: ItemSpot) => void;
}): ReactNode {
  const [collecting, setCollecting] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  // One for an item retired since has nothing to show.
  const listings = mine?.listings.filter((l) => items.has(l.item.item)) ?? [];
  const orders = mine?.orders.filter((o) => items.has(o.item)) ?? [];
  const up = (all: readonly { status: string }[]): number =>
    all.filter((x) => x.status === 'open').length;
  const toggle = (id: string) => () => setOpened(opened === id ? null : id);
  const waiting = mine
    ? [
        mine.money > 0 && `${formatMoney(mine.money)} from ${plural(mine.sales, 'sale')}`,
        mine.returns > 0 && `items from ${plural(mine.returns, 'listing')}`,
        mine.bought > 0 && `${plural(mine.bought, 'item')} your orders bought`,
        mine.refunds > 0 && `${formatMoney(mine.refunds)} back from closed orders`,
      ].filter(Boolean)
    : [];
  return (
    <>
      {waiting.length > 0 && (
        <div className="market-sub market-sub-act market-waiting">
          <span>
            Waiting to collect: {waiting.join(', ')}. Items stay here until your stash has room.
          </span>
          <Button
            kind="main"
            busy={collecting}
            onClick={() => {
              setCollecting(true);
              void onCollect().finally(() => setCollecting(false));
            }}
          >
            Collect
          </Button>
        </div>
      )}
      <div className="market-trades">
        <Panel
          className="market-panel"
          title="Listings"
          meta={
            <>
              <b>{up(listings)}</b> of {MARKET.maxListings} up
            </>
          }
        >
          {!mine ? (
            <Empty>Loading…</Empty>
          ) : !listings.length ? (
            <Empty>Nothing listed. List what you find from Sell.</Empty>
          ) : (
            <ul className="market-list">
              {listings.map((l) => (
                <li key={l.id}>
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
                    onClick={toggle(l.id)}
                  />
                  {opened === l.id && (
                    <TradeActions
                      note="The fee isn't refunded; what hasn't sold comes back."
                      cancel="Cancel listing"
                      onView={() => onOpen({ item: l.item.item })}
                      onCancel={
                        l.status === 'open'
                          ? () => onCancel(l).finally(() => setOpened(null))
                          : undefined
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          className="market-panel"
          title="Buy orders"
          meta={
            <>
              <b>{up(orders)}</b> of {MARKET.maxOrders} up
            </>
          }
        >
          {!mine ? (
            <Empty>Loading…</Empty>
          ) : !orders.length ? (
            <Empty>No buy orders. Open any item in Buy to place one.</Empty>
          ) : (
            <ul className="market-list">
              {orders.map((o) => (
                <li key={o.id}>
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
                    value={<Price amount={o.price} each={o.count > 1} />}
                    dim={o.status !== 'open'}
                    open={opened === o.id}
                    onClick={toggle(o.id)}
                  />
                  {opened === o.id && (
                    <TradeActions
                      note="The fee isn't refunded; money for what isn't filled comes back."
                      cancel="Cancel order"
                      onView={() => onOpen({ item: o.item, view: 'orders' })}
                      onCancel={
                        o.status === 'open'
                          ? () => onCancelOrder(o).finally(() => setOpened(null))
                          : undefined
                      }
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

/** A price, with "each" under it when it's per item of a stack. */
function Price({ amount, each }: { amount: number; each: boolean }): ReactNode {
  return (
    <>
      <Money amount={amount} />
      {each && <span className="market-each">each</span>}
    </>
  );
}

/** What an open row can do: its item's page, and canceling it while it's up. */
function TradeActions({
  note,
  cancel,
  onView,
  onCancel,
}: {
  note: string;
  cancel: string;
  onView: () => void;
  onCancel?: (() => Promise<void>) | undefined;
}): ReactNode {
  const [busy, setBusy] = useState(false);
  return (
    <RowOpen>
      {onCancel && <span className="market-note">{note}</span>}
      <Button onClick={onView}>View item</Button>
      {onCancel && (
        <Button
          kind="danger"
          busy={busy}
          onClick={() => {
            setBusy(true);
            void onCancel().finally(() => setBusy(false));
          }}
        >
          {cancel}
        </Button>
      )}
    </RowOpen>
  );
}
