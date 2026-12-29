import {
  MARKET,
  MARKET_CATEGORIES,
  cantList,
  condition,
  createItem,
  itemDef,
  itemSize,
  stashOwner,
  type Item,
  type ItemDb,
  type ItemRef,
  type MarketCategory,
  type Profile,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { call } from '../../account';
import { itemPortrait } from '../../render/item-portrait';
import { fittedParts } from '../fitted-parts';
import { Icon, ItemCard, RowArt, Tag } from '../kit';
import { colorOf } from '../levels';

/*
 * What the market's tabs and its item page share (features/market.md): how an item reads in
 * a row or a tile, the search and category filter, and reading the server a page at a time.
 */

/** What an item's page shows on its right: its listings, its buy orders, or listing your own. */
export type ItemView = 'sale' | 'orders' | 'yours';

/** Where an item's page opens. */
export interface ItemSpot {
  item: string;
  view?: ItemView | undefined;
  /** The stash's copy it was opened from. */
  copy?: StashCopy | undefined;
}

/** An item on a stash page, with where it is and why it can't be listed, if it can't. */
export interface StashCopy {
  ref: ItemRef;
  item: Item;
  why: string | null;
}

/** Everything lying on the stash's pages. */
export function stashCopies(items: ItemDb, profile: Profile): StashCopy[] {
  return profile.stash.flatMap((grid, page) =>
    grid.items.map((g, index) => ({
      ref: { owner: stashOwner(page), grid: 'loot', index, item: g.item.item } as ItemRef,
      item: g.item,
      why: cantList(items, g.item),
    })),
  );
}

/** A copy's key: another gun of the same name in the same place isn't the same copy. */
export const copyKey = (c: StashCopy): string => JSON.stringify([c.ref, c.item]);

export async function getJson<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

export function timeLeft(ms: number): string {
  if (ms <= 0) return 'ended';
  const h = Math.floor(ms / 3_600_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

/** Item names use ×, which nobody types on a phone. */
const normalize = (text: string): string => text.toLowerCase().replaceAll('×', 'x');

/** Whether an item is in what's searched for, the category and the loot category ('' for all). */
export function matcher(
  items: ItemDb,
  typed: string,
  category: MarketCategory = 'all',
  loot = '',
): (id: string) => boolean {
  const words = normalize(typed).split(/\s+/).filter(Boolean);
  const types: readonly string[] = MARKET_CATEGORIES.find((c) => c.id === category)?.types ?? [];
  return (id) => {
    const def = items.get(id);
    if (!def || (types.length && !types.includes(def.type))) return false;
    if (loot && !(def.type === 'loot' && def.category === loot)) return false;
    const names = normalize(`${def.name} ${def.shortName ?? ''}`);
    return words.every((w) => names.includes(w));
  };
}

/** What's typed, a moment after typing stops. */
export function useSettled(typed: string): string {
  const [text, setText] = useState(typed);
  useEffect(() => {
    const t = setTimeout(() => setText(typed), 300);
    return () => clearTimeout(t);
  }, [typed]);
  return text;
}

/** The first pages of a list the server gives a page at a time. */
export interface Paged<T> {
  /** What was asked: an answer to an older question shows until the new one is in. */
  path: string;
  rows: T[];
  total: number;
  now: number;
}

/**
 * The first `pages` pages of `path` (a query with no page in it), its rows under `key`; null
 * until the first answer, and with no path. Read again whenever `version` changes (a trade
 * changes what's left). A market that can't be asked reads as an empty one.
 */
export function usePaged<T>(
  path: string | null,
  key: 'groups' | 'listings',
  size: number,
  pages: number,
  version: string | number,
): Paged<T> | null {
  const [got, setGot] = useState<Paged<T> | null>(null);
  useEffect(() => {
    if (path === null) return setGot(null);
    let live = true;
    void (async () => {
      const all: Paged<T> = { path, rows: [], total: 0, now: Date.now() };
      for (let page = 0; page < pages; page++) {
        const r = await getJson<Record<string, unknown>>(`${path}&page=${page}`);
        const rows = r[key] as T[];
        all.rows.push(...rows);
        all.total = r['total'] as number;
        all.now = r['now'] as number;
        if (rows.length < size) break;
      }
      return all;
    })().then(
      (r) => live && setGot(r),
      () => live && setGot({ path, rows: [], total: 0, now: Date.now() }),
    );
    return () => {
      live = false;
    };
  }, [path, key, size, pages, version]);
  return got;
}

/** An item's picture on its rarity's color, with its count. */
export function Art({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const url = itemPortrait(items, item, itemSize(items, item));
  return <RowArt art={url} rarity={colorOf(itemDef(items, item.item))} count={item.count} />;
}

/** An item's name, with its condition when it's worn. */
export function ItemName({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const c = condition(items, item);
  return (
    <>
      {itemDef(items, item.item).name}
      {c < 1 && <span className="market-cond"> {Math.round(c * 100)}%</span>}
    </>
  );
}

/** What's fitted to an item, on its own line in a row's meta: two copies of a gun share a name. */
export function Fitted({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const parts = fittedParts(items, item);
  return parts.length > 0 && <span className="market-fitted">With {parts.join(', ')}</span>;
}

/** An item as a tile: its picture and name over a price and a muted line. */
export function MarketTile({
  items,
  id,
  price,
  note,
  label,
  onClick,
}: {
  items: ItemDb;
  id: string;
  price?: ReactNode;
  note: string;
  /** What the price and note say, for screen readers. */
  label: string;
  onClick: () => void;
}): ReactNode {
  const def = itemDef(items, id);
  const item = createItem(items, id, 1);
  const art = itemPortrait(items, item, itemSize(items, item));
  return (
    <li>
      <ItemCard
        name={def.name}
        rarity={colorOf(def)}
        art={art}
        label={`${def.name}, ${label}`}
        price={
          <>
            {price}
            <span className="market-listed">{note}</span>
          </>
        }
        onClick={onClick}
      />
    </li>
  );
}

/** The market's lock (ui.md, Empty and locked states): browsing is open to everyone. */
export function LockTag(): ReactNode {
  return (
    <Tag kind="lock">
      <Icon name="lock" size={10} /> Opens at level {MARKET.level}
    </Tag>
  );
}
