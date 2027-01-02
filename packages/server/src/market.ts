import { Hono } from 'hono';
import {
  MARKET,
  MARKET_CATEGORIES,
  MARKET_SORTS,
  PROFILE,
  addItemToStash,
  foldPlates,
  isRetiredMagazine,
  isRetiredVisor,
  magazineMail,
  type MagazineRefund,
  isRetiredPlate,
  plateMail,
  plateRefunds,
  sendMail,
  takeVisors,
  visorMail,
  visorRefund,
  type PlateRefund,
  type VisorRefund,
  buyFor,
  buyListing,
  canFillOrder,
  cantOrder,
  addToStash,
  placeOrder,
  sellToOrders,
  stackSize,
  itemDef,
  type MarketBidsResponse,
  type MarketWantedGroup,
  type MarketWantedResponse,
  type MyOrder,
  fillPool,
  isPooled,
  fromEscrow,
  listItem,
  marketPrice,
  marketSearchIds,
  type Item,
  type MarketCollected,
  type MarketCollectResponse,
  type MarketItemGroup,
  type MarketItemsResponse,
  type MarketPoolResponse,
  type MarketPricesResponse,
  type PoolLevel,
  type MarketListing,
  type MarketSearchResponse,
  type MarketSort,
  type MyListing,
  type MyListingStatus,
  type MyMarketResponse,
  type Profile,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { loadItems } from './content';
import { body, fail, isObject } from './errors';
import { AT_VERSION, profileResponse, writeProfile, type Why } from './profiles';
import { parseRef } from './vendors';
import { profileWorth } from './worth';

/*
 * The player market (features/market.md; the rules are shared market.ts). Every change is
 * one D1 batch, which is one transaction, and every statement in it is guarded so they all
 * apply or none do:
 * - Listing: the listing row goes in only while the seller's profile is at the version they
 *   read, and the profile (without the item, less the fee) is written only if that row is
 *   there. The item is never in both places, nor in neither.
 * - Buying: a sale row goes in only while the listing has enough left and the buyer's
 *   profile is at the version read; the listing's count and the buyer's profile (money
 *   down, item in) change only if that sale row is there. Someone else buying first, or the
 *   buyer's stash changing on another device, makes all three match nothing.
 * - Collecting: the seller's sales and returned listings are marked with this collect's id,
 *   the profile is written, and a last check (checkStatement) rolls the whole batch back
 *   unless every one was marked.
 * The seller's profile is never written by a buyer: their money waits on the sale.
 * Buy orders mirror this (their own section below): the buyer's money is in the order from
 * the start, a fill writes only the seller's profile, and the buyer collects the items.
 */

/** The row of batch_checks: a batch's last statement, which fails (rolling it back) unless `cond`. */
function checkStatement(db: D1Database, cond: string, ...binds: (string | number)[]) {
  return db
    .prepare(`UPDATE batch_checks SET ok = (SELECT 1 WHERE ${cond}) WHERE id = 1`)
    .bind(...binds);
}

/** Runs a batch ending in a checkStatement: its results, or null if the check rolled it back. */
async function runChecked(db: D1Database, stmts: D1PreparedStatement[]) {
  try {
    return await db.batch(stmts);
  } catch (err) {
    if (/batch_checks/.test(String(err))) return null;
    throw err;
  }
}

/** Writes a profile at a version, bumping it, only while `cond` holds too. */
function writeProfileIf(
  db: D1Database,
  account: string,
  version: number,
  p: Profile,
  why: Why,
  cond: string,
  ...binds: (string | number)[]
) {
  return (
    db
      .prepare(
        `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?, why = ?, worth = ?
       WHERE account_id = ? AND version = ? AND ${cond}`,
      )
      // Its worth with it, as writeProfile does, or the money board lags a market trade.
      .bind(
        JSON.stringify(p),
        Date.now(),
        why,
        profileWorth(loadItems(), p),
        account,
        version,
        ...binds,
      )
  );
}

/** A total as an error message writes it: "$1,250". */
const formatTotal = (n: number): string => `$${n.toLocaleString('en-US')}`;

/** A listing open to buyers, as SQL over market_listings l (1 bind: now). */
const OPEN = 'l.canceled_at IS NULL AND l.remaining > 0 AND l.expires_at > ?';

const ORDER: Record<MarketSort, string> = {
  cheap: 'l.price ASC, l.created_at ASC',
  dear: 'l.price DESC, l.created_at ASC',
  new: 'l.created_at DESC',
  ending: 'l.expires_at ASC',
};

interface ListingRow {
  id: string;
  seller_id: string;
  username: string;
  item: string;
  data: string;
  count: number;
  remaining: number;
  price: number;
  fee: number;
  created_at: number;
  expires_at: number;
  canceled_at: number | null;
  returned_at: number | null;
}

/** A listing as a search shows it: the item as a buyer gets it, its count what's left. */
function toListing(row: ListingRow, account: string): MarketListing {
  return {
    id: row.id,
    item: fromEscrow(JSON.parse(row.data) as Item, row.remaining, false),
    price: row.price,
    seller: row.username,
    mine: row.seller_id === account,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

/** Where a listing stands at `now` (also the admin board's). */
export function statusOf(
  row: Pick<ListingRow, 'remaining' | 'canceled_at' | 'expires_at'>,
  now: number,
): MyListingStatus {
  if (row.remaining === 0) return 'sold';
  if (row.canceled_at !== null) return 'canceled';
  return row.expires_at <= now ? 'expired' : 'open';
}

export const market = new Hono<AppEnv>();

/**
 * The open listings a browse asks for, as SQL over market_listings l: by name, category,
 * a barter category, one item or a list of items (a gun's rounds). Null when nothing can
 * match (a search no item's name has, an empty list).
 */
function openWhere(
  q: Record<string, string>,
  now: number,
): { where: string; binds: (string | number)[] } | null {
  const where = [OPEN];
  const binds: (string | number)[] = [now];
  if (q.item) {
    where.push('l.item = ?');
    binds.push(q.item);
  }
  if (q.items !== undefined) {
    const ids = q.items.split(',').filter(Boolean).slice(0, MARKET.maxItemFilter);
    if (!ids.length) return null;
    where.push('l.item IN (SELECT value FROM json_each(?))');
    binds.push(JSON.stringify(ids));
  }
  if (q.q?.trim()) {
    const ids = marketSearchIds(loadItems(), q.q);
    if (!ids.length) return null;
    where.push('l.item IN (SELECT value FROM json_each(?))');
    binds.push(JSON.stringify(ids));
  }
  const category = MARKET_CATEGORIES.find((x) => x.id === q.category);
  if (category?.types.length) {
    where.push('l.type IN (SELECT value FROM json_each(?))');
    binds.push(JSON.stringify(category.types));
  }
  if (q.loot) {
    where.push('l.category = ?');
    binds.push(q.loot);
  }
  return { where: where.join(' AND '), binds };
}

function sortOf(q: Record<string, string>): MarketSort {
  return (MARKET_SORTS as readonly string[]).includes(q.sort ?? '')
    ? (q.sort as MarketSort)
    : 'cheap';
}

function pageOf(q: Record<string, string>): number {
  return Math.max(0, Math.min(1000, Number.parseInt(q.page ?? '0', 10) || 0));
}

/** Searches the open listings, one row per listing (an item's page); sorted; a page at a time. */
market.get('/', async (c) => {
  const q = c.req.query();
  const now = Date.now();
  const open = openWhere(q, now);
  if (!open) return c.json({ listings: [], total: 0, now } satisfies MarketSearchResponse);
  const page = pageOf(q);
  const db = c.env.DB;
  const sql = `FROM market_listings l JOIN accounts a ON a.id = l.seller_id WHERE ${open.where}`;
  const [rows, total] = await Promise.all([
    db
      .prepare(`SELECT l.*, a.username ${sql} ORDER BY ${ORDER[sortOf(q)]} LIMIT ? OFFSET ?`)
      .bind(...open.binds, MARKET.pageSize, page * MARKET.pageSize)
      .all<ListingRow>(),
    db
      .prepare(`SELECT count(*) AS n ${sql}`)
      .bind(...open.binds)
      .first<{ n: number }>(),
  ]);
  const account = c.var.account;
  return c.json({
    listings: rows.results.map((r) => toListing(r, account)),
    total: total?.n ?? 0,
    now,
  } satisfies MarketSearchResponse);
});

/** How a browse by item sorts its rows: by the cheapest, newest or soonest-ending listing. */
const GROUP_ORDER: Record<MarketSort, string> = {
  cheap: 'price ASC, l.item ASC',
  dear: 'price DESC, l.item ASC',
  new: 'max(l.created_at) DESC, l.item ASC',
  ending: 'min(l.expires_at) ASC, l.item ASC',
};

/**
 * Browses by item (MR-1): one row per item with open listings, its cheapest price and how
 * many. Your own listings are left out, as they are from a pool: the tiles show what you
 * can buy (yours are in My listings).
 */
market.get('/items', async (c) => {
  const q = c.req.query();
  const now = Date.now();
  const open = openWhere(q, now);
  if (!open) return c.json({ groups: [], total: 0, now } satisfies MarketItemsResponse);
  const page = pageOf(q);
  const db = c.env.DB;
  const sql = `FROM market_listings l WHERE ${open.where} AND l.seller_id <> ?`;
  const binds = [...open.binds, c.var.account];
  const [rows, total] = await Promise.all([
    db
      .prepare(
        `SELECT l.item, min(l.price) AS price, sum(l.remaining) AS listed, count(*) AS listings
         ${sql} GROUP BY l.item ORDER BY ${GROUP_ORDER[sortOf(q)]} LIMIT ? OFFSET ?`,
      )
      .bind(...binds, MARKET.itemsPageSize, page * MARKET.itemsPageSize)
      .all<MarketItemGroup>(),
    db
      .prepare(`SELECT count(DISTINCT l.item) AS n ${sql}`)
      .bind(...binds)
      .first<{ n: number }>(),
  ]);
  return c.json({
    groups: rows.results,
    total: total?.n ?? 0,
    now,
  } satisfies MarketItemsResponse);
});

/** Your listings (open, waiting to come back, or closed in the last two days) and what's waiting to collect. */
market.get('/mine', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const [rows, sales, returns, orderRows, bought] = await Promise.all([
    db
      .prepare(
        `SELECT l.*, a.username FROM market_listings l JOIN accounts a ON a.id = l.seller_id
         WHERE l.seller_id = ?
           AND ((${OPEN}) OR (l.returned_at IS NULL AND l.remaining > 0) OR l.created_at > ?)
         ORDER BY l.created_at DESC LIMIT 100`,
      )
      .bind(account, now, now - MARKET.historyMs)
      .all<ListingRow>(),
    db
      .prepare(
        'SELECT coalesce(sum(total), 0) AS money, count(*) AS n FROM market_sales WHERE seller_id = ? AND collected_at IS NULL',
      )
      .bind(account)
      .first<{ money: number; n: number }>(),
    db
      .prepare(
        `SELECT count(*) AS n FROM market_listings
         WHERE seller_id = ? AND returned_at IS NULL AND remaining > 0
           AND (canceled_at IS NOT NULL OR expires_at <= ?)`,
      )
      .bind(account, now)
      .first<{ n: number }>(),
    db
      .prepare(
        `SELECT l.* FROM market_orders l
         WHERE l.buyer_id = ?
           AND ((${OPEN}) OR (l.refunded_at IS NULL AND l.remaining > 0) OR l.created_at > ?)
         ORDER BY l.created_at DESC LIMIT 100`,
      )
      .bind(account, now, now - MARKET.historyMs)
      .all<OrderRow>(),
    db
      .prepare(
        'SELECT coalesce(sum(count), 0) AS n FROM market_fills WHERE buyer_id = ? AND collected_at IS NULL',
      )
      .bind(account)
      .first<{ n: number }>(),
  ]);
  const orders: MyOrder[] = orderRows.results.map((r) => {
    const status = statusOf(r, now);
    return {
      id: r.id,
      item: r.item,
      price: r.price,
      count: r.count,
      filled: r.count - r.remaining,
      fee: r.fee,
      status,
      toRefund: status !== 'open' && r.refunded_at === null ? r.remaining * r.price : 0,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
    };
  });
  // Plates' listings (ID-6) are left out: their items are gone.
  const known = loadItems();
  const listings: MyListing[] = rows.results
    .filter((r) => known.has(r.item))
    .map((r) => {
      const status = statusOf(r, now);
      return {
        ...toListing(r, account),
        count: r.count,
        sold: r.count - r.remaining,
        fee: r.fee,
        status,
        toReturn: status !== 'open' && r.returned_at === null ? r.remaining : 0,
      };
    });
  return c.json({
    listings,
    money: sales?.money ?? 0,
    sales: sales?.n ?? 0,
    returns: returns?.n ?? 0,
    orders,
    bought: bought?.n ?? 0,
    refunds: orders.reduce((n, o) => n + o.toRefund, 0),
    now,
  } satisfies MyMarketResponse);
});

/** Lists an item from the gear or the stash, paying the fee. */
market.post('/list', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number' || !Number.isInteger(raw.price))
    return fail(c, 'bad-request', 'version, from and price are required');
  const ref = parseRef(raw.from);
  if (!ref) return fail(c, 'bad-request', 'from is malformed');
  if (raw.count !== undefined && !Number.isInteger(raw.count))
    return fail(c, 'bad-request', 'count must be a whole number');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const now = Date.now();
  const up = await db
    .prepare(`SELECT count(*) AS n FROM market_listings l WHERE l.seller_id = ? AND ${OPEN}`)
    .bind(account, now)
    .first<{ n: number }>();
  if ((up?.n ?? 0) >= MARKET.maxListings)
    return fail(c, 'invalid', `you can have ${MARKET.maxListings} listings up at once`);
  const { profile, version } = current;
  const made = listItem(
    profile,
    loadItems(),
    ref,
    raw.price as number,
    raw.count as number | undefined,
  );
  if (typeof made === 'string') return fail(c, 'invalid', made);
  const id = crypto.randomUUID();
  const results = await runChecked(db, [
    db
      .prepare(
        `INSERT INTO market_listings
           (id, seller_id, item, type, category, data, count, remaining, price, fee, created_at, expires_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE ${AT_VERSION}
           AND (SELECT count(*) FROM market_listings l WHERE l.seller_id = ? AND ${OPEN}) < ?`,
      )
      .bind(
        id,
        account,
        made.def.id,
        made.def.type,
        (made.def.type === 'loot' ? made.def.category : undefined) ?? null,
        JSON.stringify(made.item),
        made.item.count,
        made.item.count,
        raw.price as number,
        made.fee,
        now,
        now + MARKET.durationMs,
        account,
        version,
        account,
        now,
        MARKET.maxListings,
      ),
    writeProfileIf(
      db,
      account,
      version,
      profile,
      'market-list',
      'EXISTS (SELECT 1 FROM market_listings WHERE id = ?)',
      id,
    ),
    checkStatement(
      db,
      `NOT EXISTS (SELECT 1 FROM market_listings WHERE id = ?)
       OR (SELECT version FROM profiles WHERE account_id = ?) = ?`,
      id,
      account,
      version + 1,
    ),
  ]);
  if (!results?.[1]?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account), 201);
});

/** Buys some of a listing into the stash, at the price the buyer saw. */
market.post('/:id/buy', async (c) => {
  const raw = await body(c);
  if (
    !isObject(raw) ||
    typeof raw.version !== 'number' ||
    !Number.isInteger(raw.count) ||
    !Number.isInteger(raw.price)
  )
    return fail(c, 'bad-request', 'version, count and price are required');
  const count = raw.count as number;
  const price = raw.price as number;
  if (count < 1) return fail(c, 'bad-request', 'count must be at least 1');
  const page = raw.page ?? 0;
  if (!Number.isInteger(page) || (page as number) < 0)
    return fail(c, 'bad-request', 'page must be a whole number');
  const db = c.env.DB;
  const account = c.var.account;
  const id = c.req.param('id');
  const row = await db
    .prepare('SELECT * FROM market_listings WHERE id = ?')
    .bind(id)
    .first<ListingRow>();
  if (!row) return fail(c, 'not-found');
  const now = Date.now();
  if (row.seller_id === account) return fail(c, 'invalid', "that's your own listing");
  if (row.canceled_at !== null || row.expires_at <= now || row.remaining === 0)
    return fail(c, 'invalid', 'that listing is gone');
  if (row.remaining < count) return fail(c, 'invalid', `only ${row.remaining} left`);
  if (row.price !== price) return fail(c, 'invalid', 'the price has changed');
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const { profile, version } = current;
  const item = JSON.parse(row.data) as Item;
  const bad = buyListing(
    profile,
    loadItems(),
    item,
    price,
    count,
    Math.min(page as number, profile.stash.length - 1),
  );
  if (bad) return fail(c, 'invalid', bad);
  const sale = crypto.randomUUID();
  const SALE = 'EXISTS (SELECT 1 FROM market_sales WHERE id = ?)';
  const results = await runChecked(db, [
    db
      .prepare(
        `INSERT INTO market_sales (id, listing_id, seller_id, buyer_id, count, total, sold_at)
         SELECT ?, l.id, l.seller_id, ?, ?, ?, ? FROM market_listings l
         WHERE l.id = ? AND l.seller_id <> ? AND ${OPEN} AND l.remaining >= ? AND l.price = ?
           AND ${AT_VERSION}`,
      )
      .bind(
        sale,
        account,
        count,
        price * count,
        now,
        id,
        account,
        now,
        count,
        price,
        account,
        version,
      ),
    db
      .prepare(`UPDATE market_listings SET remaining = remaining - ? WHERE id = ? AND ${SALE}`)
      .bind(count, id, sale),
    writeProfileIf(db, account, version, profile, 'market-buy', SALE, sale),
    checkStatement(
      db,
      `NOT ${SALE} OR (SELECT version FROM profiles WHERE account_id = ?) = ?`,
      sale,
      account,
      version + 1,
    ),
  ]);
  if (!results?.[2]?.meta.changes) {
    // Nothing happened: say whether the listing went or the profile moved on.
    const left = await db
      .prepare(`SELECT l.remaining FROM market_listings l WHERE l.id = ? AND ${OPEN}`)
      .bind(id, Date.now())
      .first<{ remaining: number }>();
    if (!left) return fail(c, 'invalid', 'someone else bought it first');
    if (left.remaining < count) return fail(c, 'invalid', `only ${left.remaining} left`);
    return fail(c, 'stale');
  }
  return c.json(await profileResponse(db, account));
});

/** The market prices as last worked out, kept for MARKET.priceCacheMs (per worker isolate). */
let prices: MarketPricesResponse | null = null;

/** Forgets the cached market prices (tests). */
export function forgetMarketPrices(): void {
  prices = null;
}

/**
 * Every item's market price (MR-4): the median of its cheapest few open listings, none with
 * too few. One query over every item, cached for minutes rather than live, so the item
 * panel and Source can ask for many at once without a query each.
 */
market.get('/prices', async (c) => {
  const now = Date.now();
  if (!prices || now - prices.at >= MARKET.priceCacheMs) {
    const rows = await c.env.DB.prepare(
      `SELECT item, price FROM (
         SELECT l.item, l.price,
           row_number() OVER (PARTITION BY l.item ORDER BY l.price ASC, l.created_at ASC) AS r
         FROM market_listings l WHERE ${OPEN}
       ) WHERE r <= ? ORDER BY item, price`,
    )
      .bind(now, MARKET.priceListings)
      .all<{ item: string; price: number }>();
    const byItem = new Map<string, number[]>();
    for (const r of rows.results) {
      const list = byItem.get(r.item) ?? [];
      list.push(r.price);
      byItem.set(r.item, list);
    }
    const out: Record<string, number> = {};
    for (const [item, list] of byItem) {
      const p = marketPrice(list);
      if (p !== null) out[item] = p;
    }
    prices = { prices: out, at: now };
  }
  return c.json(prices satisfies MarketPricesResponse);
});

/** A pool's open listings, not the buyer's own (binds: item, account, now). */
const POOL = `FROM market_listings l WHERE l.item = ? AND l.seller_id <> ? AND ${OPEN}`;

/** A stackable item's pool (MR-2): its price levels, cheapest first, without your own listings. */
market.get('/pool/:item', async (c) => {
  const item = c.req.param('item');
  const now = Date.now();
  if (!isPooled(loadItems(), item)) return fail(c, 'not-found');
  const rows = await c.env.DB.prepare(
    `SELECT l.price AS price, sum(l.remaining) AS count ${POOL} GROUP BY l.price ORDER BY l.price ASC`,
  )
    .bind(item, c.var.account, now)
    .all<PoolLevel>();
  return c.json({
    item,
    levels: rows.results,
    available: rows.results.reduce((n, l) => n + l.count, 0),
    now,
  } satisfies MarketPoolResponse);
});

/**
 * Buys `count` from a stackable item's pool (MR-2), filling cheapest then oldest, for no
 * more than the total the buyer saw. One batch: a sale per listing it takes from, each
 * guarded by that listing's count left as read; the buyer's profile written only if every
 * sale went in; and a last check rolls it all back if only some did.
 */
market.post('/pool/:item/buy', async (c) => {
  const raw = await body(c);
  if (
    !isObject(raw) ||
    typeof raw.version !== 'number' ||
    !Number.isInteger(raw.count) ||
    !Number.isInteger(raw.total)
  )
    return fail(c, 'bad-request', 'version, count and total are required');
  const count = raw.count as number;
  const seen = raw.total as number;
  if (count < 1) return fail(c, 'bad-request', 'count must be at least 1');
  const page = raw.page ?? 0;
  if (!Number.isInteger(page) || (page as number) < 0)
    return fail(c, 'bad-request', 'page must be a whole number');
  const items = loadItems();
  const id = c.req.param('item');
  if (!isPooled(items, id)) return fail(c, 'not-found');
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const rows = await db
    .prepare(`SELECT l.* ${POOL} ORDER BY l.price ASC, l.created_at ASC, l.id ASC`)
    .bind(id, account, now)
    .all<ListingRow>();
  const fills = fillPool(rows.results, count);
  if (!fills) {
    const left = rows.results.reduce((n, r) => n + r.remaining, 0);
    return fail(c, 'invalid', left ? `only ${left} left` : 'none are listed now');
  }
  const total = fills.reduce((n, f) => n + f.take * f.listing.price, 0);
  if (total > seen)
    return fail(c, 'invalid', `the total is now ${formatTotal(total)}: check it and buy again`);
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const { profile, version } = current;
  const item = JSON.parse(fills[0]!.listing.data) as Item;
  const bad = buyFor(
    profile,
    items,
    item,
    count,
    total,
    Math.min(page as number, profile.stash.length - 1),
  );
  if (bad) return fail(c, 'invalid', bad);
  const sales = JSON.stringify(fills.map(() => crypto.randomUUID()));
  const ids = JSON.parse(sales) as string[];
  const MADE = 'SELECT count(*) FROM market_sales WHERE id IN (SELECT value FROM json_each(?))';
  const results = await runChecked(db, [
    ...fills.flatMap(({ listing, take }, i) => [
      db
        .prepare(
          `INSERT INTO market_sales (id, listing_id, seller_id, buyer_id, count, total, sold_at)
           SELECT ?, l.id, l.seller_id, ?, ?, ?, ? FROM market_listings l
           WHERE l.id = ? AND l.seller_id <> ? AND ${OPEN} AND l.remaining = ? AND l.price = ?
             AND ${AT_VERSION}`,
        )
        .bind(
          ids[i]!,
          account,
          take,
          take * listing.price,
          now,
          listing.id,
          account,
          now,
          listing.remaining,
          listing.price,
          account,
          version,
        ),
      db
        .prepare(
          'UPDATE market_listings SET remaining = remaining - ? WHERE id = ? AND EXISTS (SELECT 1 FROM market_sales WHERE id = ?)',
        )
        .bind(take, listing.id, ids[i]!),
    ]),
    writeProfileIf(db, account, version, profile, 'market-buy', `(${MADE}) = ?`, sales, ids.length),
    // Every sale and the profile, or none: a listing that changed under the batch undoes it all.
    checkStatement(
      db,
      `(${MADE}) = 0 OR ((${MADE}) = ? AND (SELECT version FROM profiles WHERE account_id = ?) = ?)`,
      sales,
      sales,
      ids.length,
      account,
      version + 1,
    ),
  ]);
  if (!results?.[fills.length * 2]?.meta.changes) {
    // Nothing happened: the pool changed under it, or the profile moved on.
    const still = await db
      .prepare(`SELECT l.id, l.remaining ${POOL}`)
      .bind(id, account, Date.now())
      .all<{ id: string; remaining: number }>();
    const changed = fills.some(
      ({ listing }) =>
        still.results.find((r) => r.id === listing.id)?.remaining !== listing.remaining,
    );
    return changed
      ? fail(c, 'invalid', 'the listings changed as you bought: check the total and buy again')
      : fail(c, 'stale');
  }
  return c.json(await profileResponse(db, account));
});

// --- Buy orders (features/market.md → Buy orders) ---

interface OrderRow {
  id: string;
  buyer_id: string;
  item: string;
  count: number;
  remaining: number;
  price: number;
  fee: number;
  created_at: number;
  expires_at: number;
  canceled_at: number | null;
  refunded_at: number | null;
}

/** An item's open buy orders, not the seller's own (binds: item, account, now). */
const BIDS = `FROM market_orders l WHERE l.item = ? AND l.buyer_id <> ? AND ${OPEN}`;

/**
 * Browses what's wanted: one row per item with open buy orders, its best bid and how many
 * are wanted, best bid first. Your own orders are left out: the tiles show what you can
 * sell (yours are in My orders).
 */
market.get('/wanted', async (c) => {
  const q = c.req.query();
  const now = Date.now();
  const open = openWhere(q, now);
  if (!open) return c.json({ groups: [], total: 0, now } satisfies MarketWantedResponse);
  const page = pageOf(q);
  const db = c.env.DB;
  const sql = `FROM market_orders l WHERE ${open.where} AND l.buyer_id <> ?`;
  const binds = [...open.binds, c.var.account];
  const [rows, total] = await Promise.all([
    db
      .prepare(
        `SELECT l.item, max(l.price) AS price, sum(l.remaining) AS wanted, count(*) AS orders
         ${sql} GROUP BY l.item ORDER BY price DESC, l.item ASC LIMIT ? OFFSET ?`,
      )
      .bind(...binds, MARKET.itemsPageSize, page * MARKET.itemsPageSize)
      .all<MarketWantedGroup>(),
    db
      .prepare(`SELECT count(DISTINCT l.item) AS n ${sql}`)
      .bind(...binds)
      .first<{ n: number }>(),
  ]);
  return c.json({
    groups: rows.results,
    total: total?.n ?? 0,
    now,
  } satisfies MarketWantedResponse);
});

/**
 * The cheapest open listing of an item by someone else that an order's bid must stay under,
 * or null. Of an item whose copies differ, only one an order could have bought
 * (canFillOrder): a worn one going cheap isn't the better deal, and can be under any bid allowed.
 */
async function cheapestListing(
  db: D1Database,
  item: string,
  account: string,
  now: number,
): Promise<number | null> {
  const items = loadItems();
  if (!isPooled(items, item)) {
    const { results } = await db
      .prepare(`SELECT l.price, l.data ${POOL} ORDER BY l.price ASC`)
      .bind(item, account, now)
      .all<{ price: number; data: string }>();
    const asNew = results.find((r) =>
      canFillOrder(items, fromEscrow(JSON.parse(r.data) as Item, 1, true)),
    );
    return asNew?.price ?? null;
  }
  const row = await db
    .prepare(`SELECT min(l.price) AS price ${POOL}`)
    .bind(item, account, now)
    .first<{ price: number | null }>();
  return row?.price ?? null;
}

/** An item's buy orders as one pool: its bid levels, highest first, without your own. */
market.get('/wanted/:item', async (c) => {
  const item = c.req.param('item');
  const now = Date.now();
  if (cantOrder(loadItems(), item)) return fail(c, 'not-found');
  const db = c.env.DB;
  const [rows, cheapest] = await Promise.all([
    db
      .prepare(
        `SELECT l.price AS price, sum(l.remaining) AS count ${BIDS} GROUP BY l.price ORDER BY l.price DESC`,
      )
      .bind(item, c.var.account, now)
      .all<PoolLevel>(),
    cheapestListing(db, item, c.var.account, now),
  ]);
  return c.json({
    item,
    levels: rows.results,
    wanted: rows.results.reduce((n, l) => n + l.count, 0),
    cheapest,
    now,
  } satisfies MarketBidsResponse);
});

/**
 * Places a buy order: the order row goes in only while the buyer's profile is at the
 * version read, and the profile (less the cost and the fee) is written only if that row is
 * there. A bid at or over the cheapest listing is refused: buying that is the better deal,
 * and orders never match listings by themselves.
 */
market.post('/orders', async (c) => {
  const raw = await body(c);
  if (
    !isObject(raw) ||
    typeof raw.version !== 'number' ||
    typeof raw.item !== 'string' ||
    !Number.isInteger(raw.price) ||
    !Number.isInteger(raw.count)
  )
    return fail(c, 'bad-request', 'version, item, price and count are required');
  const price = raw.price as number;
  const count = raw.count as number;
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const now = Date.now();
  const up = await db
    .prepare(`SELECT count(*) AS n FROM market_orders l WHERE l.buyer_id = ? AND ${OPEN}`)
    .bind(account, now)
    .first<{ n: number }>();
  if ((up?.n ?? 0) >= MARKET.maxOrders)
    return fail(c, 'invalid', `you can have ${MARKET.maxOrders} buy orders up at once`);
  const { profile, version } = current;
  const made = placeOrder(profile, loadItems(), raw.item, price, count);
  if (typeof made === 'string') return fail(c, 'invalid', made);
  const cheapest = await cheapestListing(db, raw.item, account, now);
  if (cheapest !== null && price >= cheapest)
    return fail(c, 'invalid', `one is listed at ${formatTotal(cheapest)}: buy that instead`);
  const id = crypto.randomUUID();
  const results = await runChecked(db, [
    db
      .prepare(
        `INSERT INTO market_orders
           (id, buyer_id, item, type, category, count, remaining, price, fee, created_at, expires_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE ${AT_VERSION}
           AND (SELECT count(*) FROM market_orders l WHERE l.buyer_id = ? AND ${OPEN}) < ?`,
      )
      .bind(
        id,
        account,
        made.def.id,
        made.def.type,
        (made.def.type === 'loot' ? made.def.category : undefined) ?? null,
        count,
        count,
        price,
        made.fee,
        now,
        now + MARKET.durationMs,
        account,
        version,
        account,
        now,
        MARKET.maxOrders,
      ),
    writeProfileIf(
      db,
      account,
      version,
      profile,
      'market-order',
      'EXISTS (SELECT 1 FROM market_orders WHERE id = ?)',
      id,
    ),
    checkStatement(
      db,
      `NOT EXISTS (SELECT 1 FROM market_orders WHERE id = ?)
       OR (SELECT version FROM profiles WHERE account_id = ?) = ?`,
      id,
      account,
      version + 1,
    ),
  ]);
  if (!results?.[1]?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account), 201);
});

/**
 * Sells `count` of an item from the stash into its buy orders, filling the best bid first,
 * then the oldest, for no less than the total the seller saw. One batch: a fill per order
 * it sells into, each guarded by that order's count left as read; the seller's profile
 * (items out, money in) written only if every fill went in; and a last check rolls it all
 * back if only some did. The buyers' profiles aren't written: their items wait on the fills.
 */
market.post('/wanted/:item/fill', async (c) => {
  const raw = await body(c);
  if (
    !isObject(raw) ||
    typeof raw.version !== 'number' ||
    !Number.isInteger(raw.count) ||
    !Number.isInteger(raw.total)
  )
    return fail(c, 'bad-request', 'version, count and total are required');
  const count = raw.count as number;
  const seen = raw.total as number;
  if (count < 1) return fail(c, 'bad-request', 'count must be at least 1');
  const items = loadItems();
  const id = c.req.param('item');
  if (cantOrder(items, id)) return fail(c, 'not-found');
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const rows = await db
    .prepare(`SELECT l.* ${BIDS} ORDER BY l.price DESC, l.created_at ASC, l.id ASC`)
    .bind(id, account, now)
    .all<OrderRow>();
  const fills = fillPool(rows.results, count);
  if (!fills) {
    const left = rows.results.reduce((n, r) => n + r.remaining, 0);
    return fail(c, 'invalid', left ? `only ${left} wanted now` : 'nobody wants any now');
  }
  const total = fills.reduce((n, f) => n + f.take * f.listing.price, 0);
  if (total < seen)
    return fail(c, 'invalid', `the total is now ${formatTotal(total)}: check it and sell again`);
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const { profile, version } = current;
  const bad = sellToOrders(profile, items, id, count, total);
  if (bad) return fail(c, 'invalid', bad);
  const made = JSON.stringify(fills.map(() => crypto.randomUUID()));
  const ids = JSON.parse(made) as string[];
  const MADE = 'SELECT count(*) FROM market_fills WHERE id IN (SELECT value FROM json_each(?))';
  const results = await runChecked(db, [
    ...fills.flatMap(({ listing: order, take }, i) => [
      db
        .prepare(
          `INSERT INTO market_fills (id, order_id, buyer_id, seller_id, item, count, total, filled_at)
           SELECT ?, l.id, l.buyer_id, ?, l.item, ?, ?, ? FROM market_orders l
           WHERE l.id = ? AND l.buyer_id <> ? AND ${OPEN} AND l.remaining = ? AND l.price = ?
             AND ${AT_VERSION}`,
        )
        .bind(
          ids[i]!,
          account,
          take,
          take * order.price,
          now,
          order.id,
          account,
          now,
          order.remaining,
          order.price,
          account,
          version,
        ),
      db
        .prepare(
          'UPDATE market_orders SET remaining = remaining - ? WHERE id = ? AND EXISTS (SELECT 1 FROM market_fills WHERE id = ?)',
        )
        .bind(take, order.id, ids[i]!),
    ]),
    writeProfileIf(db, account, version, profile, 'market-fill', `(${MADE}) = ?`, made, ids.length),
    // Every fill and the profile, or none: an order that changed under the batch undoes it all.
    checkStatement(
      db,
      `(${MADE}) = 0 OR ((${MADE}) = ? AND (SELECT version FROM profiles WHERE account_id = ?) = ?)`,
      made,
      made,
      ids.length,
      account,
      version + 1,
    ),
  ]);
  if (!results?.[fills.length * 2]?.meta.changes) {
    // Nothing happened: the orders changed under it, or the profile moved on.
    const still = await db
      .prepare(`SELECT l.id, l.remaining ${BIDS}`)
      .bind(id, account, Date.now())
      .all<{ id: string; remaining: number }>();
    const changed = fills.some(
      ({ listing: order }) =>
        still.results.find((r) => r.id === order.id)?.remaining !== order.remaining,
    );
    return changed
      ? fail(c, 'invalid', 'the orders changed as you sold: check the total and sell again')
      : fail(c, 'stale');
  }
  return c.json(await profileResponse(db, account));
});

/** Takes a buy order down; the money left in it comes back with the next collect. */
market.post('/orders/:id/cancel', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const res = await db
    .prepare(
      `UPDATE market_orders SET canceled_at = ?
       WHERE id = ? AND buyer_id = ? AND canceled_at IS NULL AND remaining > 0 AND expires_at > ?`,
    )
    .bind(now, c.req.param('id'), account, now)
    .run();
  if (!res.meta.changes) {
    const mine = await db
      .prepare('SELECT 1 FROM market_orders WHERE id = ? AND buyer_id = ?')
      .bind(c.req.param('id'), account)
      .first();
    return mine ? fail(c, 'invalid', 'that order is already closed') : fail(c, 'not-found');
  }
  return c.json({ ok: true });
});

/** Takes a listing down; what's left comes back with the next collect. */
market.post('/:id/cancel', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const res = await db
    .prepare(
      `UPDATE market_listings SET canceled_at = ?
       WHERE id = ? AND seller_id = ? AND canceled_at IS NULL AND remaining > 0 AND expires_at > ?`,
    )
    .bind(now, c.req.param('id'), account, now)
    .run();
  if (!res.meta.changes) {
    const mine = await db
      .prepare('SELECT 1 FROM market_listings WHERE id = ? AND seller_id = ?')
      .bind(c.req.param('id'), account)
      .first();
    return mine ? fail(c, 'invalid', 'that listing is already closed') : fail(c, 'not-found');
  }
  return c.json({ ok: true });
});

/**
 * Collects sale money and the items of canceled or expired listings into the profile,
 * page `page` first, with what buy orders bought and closed orders' money. Money past the
 * profile's limit stays to collect later; returned listings' items with no room go into
 * one Mail message (features/mail.md), and bought items with no room stay to collect later.
 */
market.post('/collect', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number')
    return fail(c, 'bad-request', 'version is required');
  const page = raw.page ?? 0;
  if (!Number.isInteger(page) || (page as number) < 0)
    return fail(c, 'bad-request', 'page must be a whole number');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const { profile, version } = current;
  const now = Date.now();
  const [sales, returns, fills, refunds] = await Promise.all([
    db
      .prepare(
        'SELECT id, total FROM market_sales WHERE seller_id = ? AND collected_at IS NULL ORDER BY sold_at',
      )
      .bind(account)
      .all<{ id: string; total: number }>(),
    db
      .prepare(
        `SELECT id, data, remaining FROM market_listings
         WHERE seller_id = ? AND returned_at IS NULL AND remaining > 0
           AND (canceled_at IS NOT NULL OR expires_at <= ?)
         ORDER BY created_at`,
      )
      .bind(account, now)
      .all<{ id: string; data: string; remaining: number }>(),
    db
      .prepare(
        'SELECT id, item, count FROM market_fills WHERE buyer_id = ? AND collected_at IS NULL ORDER BY filled_at',
      )
      .bind(account)
      .all<{ id: string; item: string; count: number }>(),
    db
      .prepare(
        `SELECT id, remaining, price FROM market_orders
         WHERE buyer_id = ? AND refunded_at IS NULL AND remaining > 0
           AND (canceled_at IS NOT NULL OR expires_at <= ?)
         ORDER BY created_at`,
      )
      .bind(account, now)
      .all<{ id: string; remaining: number; price: number }>(),
  ]);
  const collected: MarketCollected = {
    money: 0,
    sales: 0,
    returned: 0,
    toMail: 0,
    bought: 0,
    refunded: 0,
    waiting: 0,
  };
  const saleIds: string[] = [];
  for (const s of sales.results) {
    if (profile.money + s.total > PROFILE.maxMoney) break;
    profile.money += s.total;
    collected.money += s.total;
    saleIds.push(s.id);
  }
  collected.sales = saleIds.length;
  // Closed orders' money back, each only at the count read: a fill since would change it.
  const refunded: [string, number][] = [];
  for (const r of refunds.results) {
    const sum = r.remaining * r.price;
    if (profile.money + sum > PROFILE.maxMoney) break;
    profile.money += sum;
    collected.money += sum;
    collected.refunded += sum;
    refunded.push([r.id, r.remaining]);
  }
  const back: [string, number][] = [];
  const items = loadItems();
  const start = Math.min(page as number, profile.stash.length - 1);
  const mailed: Item[] = [];
  const plates: PlateRefund[] = [];
  const mags: MagazineRefund = { rounds: new Map(), sold: new Map() };
  const visors: VisorRefund[] = [];
  let soldBack = 0;
  for (const r of returns.results) {
    const listed = JSON.parse(r.data) as Item;
    // Listed before visors went: a helmet comes back without the one fitted, which is paid for.
    visors.push(...takeVisors(listed));
    const item = fromEscrow(listed, r.remaining, true);
    // Listed before plates went (ID-6): a plate comes back as money, a carrier without them.
    if (isRetiredPlate(item.item)) {
      plates.push(...plateRefunds(item));
      back.push([r.id, r.remaining]);
      soldBack++;
      continue;
    }
    // Listed before magazines went (ID-10): a magazine comes back as money.
    if (isRetiredMagazine(item.item)) {
      mags.sold.set(item.item, (mags.sold.get(item.item) ?? 0) + item.count);
      back.push([r.id, r.remaining]);
      soldBack++;
      continue;
    }
    // …and a loose one comes back as money.
    if (isRetiredVisor(item.item)) {
      for (let i = 0; i < item.count; i++) visors.push(visorRefund(item.item, item.durability));
      back.push([r.id, r.remaining]);
      soldBack++;
      continue;
    }
    foldPlates(item);
    if (!addItemToStash(profile, items, item, start)) {
      mailed.push(item);
      collected.toMail++;
    }
    back.push([r.id, r.remaining]);
  }
  collected.returned = back.length - collected.toMail - soldBack;
  // What buy orders bought: never found in raid, as anything bought.
  // A fill the stash has no room for stays in the market, to collect once there is (never
  // to Mail): each fill comes in whole or not at all.
  const fillIds: string[] = [];
  for (const f of fills.results) {
    // An item retired since it was bought has nothing to give, but a visor's price.
    if (!items.has(f.item)) {
      if (isRetiredVisor(f.item))
        for (let i = 0; i < f.count; i++) visors.push(visorRefund(f.item));
      fillIds.push(f.id);
      continue;
    }
    // As whole stacks, or one by one for an item that doesn't stack.
    const size = stackSize(itemDef(items, f.item));
    const stacks: { item: string; count: number }[] = [];
    for (let left = f.count; left > 0; left -= size)
      stacks.push({ item: f.item, count: Math.min(left, size) });
    if (addToStash(profile, items, stacks, start)) {
      fillIds.push(f.id);
      collected.bought += f.count;
    } else collected.waiting += f.count;
  }
  if (mailed.length)
    sendMail(profile, {
      at: now,
      title: 'Market items returned',
      text: `Your stash had no room for the items of ${mailed.length} canceled or expired listing${mailed.length === 1 ? '' : 's'}, so they came here.`,
      items: mailed,
    });
  if (plates.length) sendMail(profile, plateMail(plates, now));
  if (visors.length) sendMail(profile, visorMail(visors, now));
  // Listed before a gun's own magazine became part of it (ID-10).
  if (mags.sold.size) sendMail(profile, magazineMail(mags, now, true));
  if (!saleIds.length && !back.length && !fillIds.length && !refunded.length)
    return c.json({ ...current, collected } satisfies MarketCollectResponse);
  const op = crypto.randomUUID();
  const results = await runChecked(db, [
    db
      .prepare(
        `UPDATE market_sales SET collected_at = ?, collect_op = ?
         WHERE seller_id = ? AND collected_at IS NULL AND id IN (SELECT value FROM json_each(?))
           AND ${AT_VERSION}`,
      )
      .bind(now, op, account, JSON.stringify(saleIds), account, version),
    // Each listing only at the count read: a sale since would mean other items to return.
    db
      .prepare(
        `UPDATE market_listings SET returned_at = ?, return_op = ?
         WHERE seller_id = ? AND returned_at IS NULL
           AND remaining = (SELECT json_extract(j.value, '$[1]') FROM json_each(?) j
                            WHERE json_extract(j.value, '$[0]') = market_listings.id)
           AND ${AT_VERSION}`,
      )
      .bind(now, op, account, JSON.stringify(back), account, version),
    db
      .prepare(
        `UPDATE market_fills SET collected_at = ?, collect_op = ?
         WHERE buyer_id = ? AND collected_at IS NULL AND id IN (SELECT value FROM json_each(?))
           AND ${AT_VERSION}`,
      )
      .bind(now, op, account, JSON.stringify(fillIds), account, version),
    db
      .prepare(
        `UPDATE market_orders SET refunded_at = ?, refund_op = ?
         WHERE buyer_id = ? AND refunded_at IS NULL
           AND (canceled_at IS NOT NULL OR expires_at <= ?)
           AND remaining = (SELECT json_extract(j.value, '$[1]') FROM json_each(?) j
                            WHERE json_extract(j.value, '$[0]') = market_orders.id)
           AND ${AT_VERSION}`,
      )
      .bind(now, op, account, now, JSON.stringify(refunded), account, version),
    writeProfile(db, account, version, profile, 'market-collect'),
    checkStatement(
      db,
      `(SELECT count(*) FROM market_sales WHERE collect_op = ?) = ?
       AND (SELECT count(*) FROM market_listings WHERE return_op = ?) = ?
       AND (SELECT count(*) FROM market_fills WHERE collect_op = ?) = ?
       AND (SELECT count(*) FROM market_orders WHERE refund_op = ?) = ?
       AND (SELECT version FROM profiles WHERE account_id = ?) = ?`,
      op,
      saleIds.length,
      op,
      back.length,
      op,
      fillIds.length,
      op,
      refunded.length,
      account,
      version + 1,
    ),
  ]);
  if (!results) return fail(c, 'stale');
  return c.json({
    ...(await profileResponse(db, account)),
    collected,
  } satisfies MarketCollectResponse);
});
