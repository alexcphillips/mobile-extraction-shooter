import { MARKET, type MarketItemsResponse, type MarketPricesResponse } from '@mes/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { call } from '../account';

/*
 * The market prices (features/item-details.md → Market price; roadmap MR-4): every priced
 * item at once from the server's cached summary, kept here as long as the server keeps it,
 * so the item panel and Source read them without a request each.
 */

let prices: MarketPricesResponse | null = null;
let loading = false;
const listeners = new Set<() => void>();

function load(): void {
  if (loading || (prices && Date.now() - prices.at < MARKET.priceCacheMs)) return;
  loading = true;
  call('GET', '/market/prices')
    .then((res) => res.json() as Promise<MarketPricesResponse>)
    .then(
      (p) => {
        prices = p;
        for (const l of listeners) l();
      },
      () => {},
    )
    .finally(() => {
      loading = false;
    });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Every priced item's market price by id (empty before the prices come). */
export function useMarketPrices(): Readonly<Record<string, number>> {
  const all = useSyncExternalStore(subscribe, () => prices);
  useEffect(load, []);
  return all?.prices ?? NONE;
}
const NONE: Readonly<Record<string, number>> = {};

/** An item's market price, or null with no market data (or before the prices come). */
export function useMarketPrice(id: string): number | null {
  const all = useSyncExternalStore(subscribe, () => prices);
  useEffect(load, [id]);
  return all?.prices[id] ?? null;
}

/** What the market has of an item now, by others: the cheapest each and how many. */
export interface Going {
  price: number;
  listed: number;
}

/**
 * The cheapest listing of an item by others and how many are listed: undefined while
 * asking, null when none (or the market can't be asked). Not asked when `skip`.
 */
export function useGoing(id: string, skip = false): Going | null | undefined {
  const [going, setGoing] = useState<{ id: string; at: Going | null } | undefined>(undefined);
  useEffect(() => {
    if (skip) return;
    let live = true;
    call('GET', `/market/items?${new URLSearchParams({ items: id })}`)
      .then((res) => res.json() as Promise<MarketItemsResponse>)
      .then(
        (r) => {
          const g = r.groups[0];
          if (live) setGoing({ id, at: g ? { price: g.price, listed: g.listed } : null });
        },
        () => live && setGoing({ id, at: null }),
      );
    return () => {
      live = false;
    };
  }, [id, skip]);
  return going?.id === id ? going.at : undefined;
}
