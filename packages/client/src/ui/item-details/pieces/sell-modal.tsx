import {
  MARKET,
  cantList,
  itemDef,
  sellPrice,
  type Item,
  type ItemDb,
  type MyMarketResponse,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { call } from '../../../account';
import { Button, Money, QuantitySlider } from '../../kit';
import { ListingForm } from '../../listing-form';
import { useGoing } from '../../market-prices';
import type { OwnActions } from '../section';

/*
 * The Sell modal (features/item-details.md → Sell): the item large on the left with its
 * name and the count picked, over a dimmed backdrop (a tint, not a blur); on the right the
 * vendor's offer and its Sell, and under it the market row with the cheapest listing and
 * List, which opens the listing screen in its place. Part of a stack sells or lists
 * without a split first: the slider picks how many.
 */

async function getJson<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

/** Why the market won't take this, as the row says it, or null. */
function marketWhy(items: ItemDb, item: Item, list: OwnActions['list']): string | null {
  const why = list?.locked ?? cantList(items, item) ?? (list ? null : "the market isn't open here");
  return why && `${why[0]!.toUpperCase()}${why.slice(1)}.`;
}

export function SellModal({
  items,
  item,
  picture,
  color,
  sell,
  list,
  onClose,
}: {
  items: ItemDb;
  item: Item;
  picture: string | null;
  color: string;
  sell: NonNullable<OwnActions['sell']>;
  list: OwnActions['list'];
  onClose: () => void;
}): ReactNode {
  const def = itemDef(items, item.item);
  const [count, setCount] = useState(item.count);
  const [listing, setListing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const why = marketWhy(items, item, list);
  const going = useGoing(item.item, !!why);
  useEffect(() => {
    if (why) return;
    let live = true;
    getJson<MyMarketResponse>('/market/mine').then(
      (mine) => {
        if (live)
          setFull(mine.listings.filter((l) => l.status === 'open').length >= MARKET.maxListings);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [item.item, why]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'Escape') return;
      e.stopPropagation();
      if (listing) setListing(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listing, onClose]);
  const n = Math.min(count, item.count);
  const vendor = sellPrice(items, { ...item, count: n });
  return (
    <div
      className="ui-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="idp-sell" role="dialog" aria-modal="true" aria-label={`Sell ${def.name}`}>
        <div className="idp-sell-item">
          <div className="idp-sell-pic" style={{ background: `${color}33`, borderColor: color }}>
            {picture && <img src={picture} alt="" draggable={false} />}
          </div>
          <b className="idp-sell-name">{def.name}</b>
          <span className="idp-sell-count">
            {n.toLocaleString()} of {item.count.toLocaleString()} selected
          </span>
        </div>
        <div className="idp-sell-side">
          {item.count > 1 && !listing && (
            <QuantitySlider value={n} min={1} max={item.count} onChange={setCount} />
          )}
          {listing && list ? (
            <ListingForm
              items={items}
              item={item}
              count={n}
              money={list.money}
              full={full}
              title="List on the market"
              onCancel={() => setListing(false)}
              onList={async (price, c) => {
                await list.run(price, c);
                onClose();
              }}
              onFill={
                list.fill &&
                (async (c, total) => {
                  await list.fill!(c, total);
                  onClose();
                })
              }
            />
          ) : (
            <>
              <section className="idp-sell-row">
                <h3>Vendors</h3>
                <p>
                  Every vendor pays the same: <Money amount={vendor} />
                  {n > 1 && (
                    <span className="idp-sell-each">
                      {' '}
                      (<Money amount={Math.floor(vendor / n)} /> each)
                    </span>
                  )}
                </p>
                <Button
                  kind="main"
                  busy={busy}
                  disabled={vendor <= 0}
                  onClick={() => {
                    setBusy(true);
                    void sell.run(n).finally(() => {
                      setBusy(false);
                      onClose();
                    });
                  }}
                >
                  Sell {n > 1 ? `${n.toLocaleString()} ` : ''}for <Money amount={vendor} />
                </Button>
              </section>
              <section className="idp-sell-row">
                <h3>Market</h3>
                {why ? (
                  <p className="idp-sell-why">{why}</p>
                ) : (
                  <>
                    <p>
                      {going === undefined ? (
                        'Looking…'
                      ) : going === null ? (
                        'No one else lists it now.'
                      ) : (
                        <>
                          Cheapest <Money amount={going.price} /> each ·{' '}
                          {going.listed.toLocaleString()} listed
                        </>
                      )}
                    </p>
                    <Button onClick={() => setListing(true)}>List</Button>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
