import { Hono } from 'hono';
import {
  MARKET,
  MARKET_CATEGORIES,
  MARKET_SORTS,
  PROFILE,
  addItemToStash,
  buyListing,
  fromEscrow,
  listItem,
  marketSearchIds,
  type Item,
  type MarketCollected,
  type MarketCollectResponse,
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
  return db
    .prepare(
      `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?, why = ?
       WHERE account_id = ? AND version = ? AND ${cond}`,
    )
    .bind(JSON.stringify(p), Date.now(), why, account, version, ...binds);
}

/** A listing open to buyers, as SQL over market_listings l (1 bind: now). */
const OPEN = 'l.cancelled_at IS NULL AND l.remaining > 0 AND l.expires_at > ?';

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
  cancelled_at: number | null;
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
  row: Pick<ListingRow, 'remaining' | 'cancelled_at' | 'expires_at'>,
  now: number,
): MyListingStatus {
  if (row.remaining === 0) return 'sold';
  if (row.cancelled_at !== null) return 'cancelled';
  return row.expires_at <= now ? 'expired' : 'open';
}

export const market = new Hono<AppEnv>();

/** Searches the open listings: by name, category, a barter category or one item; sorted; a page at a time. */
market.get('/', async (c) => {
  const q = c.req.query();
  const now = Date.now();
  const where = [OPEN];
  const binds: (string | number)[] = [now];
  if (q.item) {
    where.push('l.item = ?');
    binds.push(q.item);
  }
  if (q.q?.trim()) {
    const ids = marketSearchIds(loadItems(), q.q);
    if (!ids.length) return c.json({ listings: [], total: 0, now } satisfies MarketSearchResponse);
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
  const sort: MarketSort = (MARKET_SORTS as readonly string[]).includes(q.sort ?? '')
    ? (q.sort as MarketSort)
    : 'cheap';
  const page = Math.max(0, Math.min(1000, Number.parseInt(q.page ?? '0', 10) || 0));
  const db = c.env.DB;
  const sql = `FROM market_listings l JOIN accounts a ON a.id = l.seller_id WHERE ${where.join(' AND ')}`;
  const [rows, total] = await Promise.all([
    db
      .prepare(`SELECT l.*, a.username ${sql} ORDER BY ${ORDER[sort]} LIMIT ? OFFSET ?`)
      .bind(...binds, MARKET.pageSize, page * MARKET.pageSize)
      .all<ListingRow>(),
    db
      .prepare(`SELECT count(*) AS n ${sql}`)
      .bind(...binds)
      .first<{ n: number }>(),
  ]);
  const account = c.var.account;
  return c.json({
    listings: rows.results.map((r) => toListing(r, account)),
    total: total?.n ?? 0,
    now,
  } satisfies MarketSearchResponse);
});

/** Your listings (open, waiting to come back, or closed in the last two days) and what's waiting to collect. */
market.get('/mine', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const [rows, sales, returns] = await Promise.all([
    db
      .prepare(
        `SELECT l.*, a.username FROM market_listings l JOIN accounts a ON a.id = l.seller_id
         WHERE l.seller_id = ?
           AND ((${OPEN}) OR (l.returned_at IS NULL AND l.remaining > 0) OR l.created_at > ?)
         ORDER BY l.created_at DESC LIMIT 100`,
      )
      .bind(account, now, now - 2 * MARKET.durationMs)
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
           AND (cancelled_at IS NOT NULL OR expires_at <= ?)`,
      )
      .bind(account, now)
      .first<{ n: number }>(),
  ]);
  const listings: MyListing[] = rows.results.map((r) => {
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
  const made = listItem(profile, loadItems(), ref, raw.price as number);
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
  if (row.cancelled_at !== null || row.expires_at <= now || row.remaining === 0)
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

/** Takes a listing down; what's left comes back with the next collect. */
market.post('/:id/cancel', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  const res = await db
    .prepare(
      `UPDATE market_listings SET cancelled_at = ?
       WHERE id = ? AND seller_id = ? AND cancelled_at IS NULL AND remaining > 0 AND expires_at > ?`,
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
 * Collects sale money and the items of cancelled or expired listings into the profile,
 * page `page` first. Money past the profile's limit, and items with no room, stay to
 * collect later.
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
  const [sales, returns] = await Promise.all([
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
           AND (cancelled_at IS NOT NULL OR expires_at <= ?)
         ORDER BY created_at`,
      )
      .bind(account, now)
      .all<{ id: string; data: string; remaining: number }>(),
  ]);
  const collected: MarketCollected = { money: 0, sales: 0, returned: 0, noRoom: 0 };
  const saleIds: string[] = [];
  for (const s of sales.results) {
    if (profile.money + s.total > PROFILE.maxMoney) break;
    profile.money += s.total;
    collected.money += s.total;
    saleIds.push(s.id);
  }
  collected.sales = saleIds.length;
  const back: [string, number][] = [];
  const items = loadItems();
  const start = Math.min(page as number, profile.stash.length - 1);
  for (const r of returns.results) {
    const item = fromEscrow(JSON.parse(r.data) as Item, r.remaining, true);
    if (addItemToStash(profile, items, item, start)) back.push([r.id, r.remaining]);
    else collected.noRoom++;
  }
  collected.returned = back.length;
  if (!saleIds.length && !back.length)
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
    writeProfile(db, account, version, profile, 'market-collect'),
    checkStatement(
      db,
      `(SELECT count(*) FROM market_sales WHERE collect_op = ?) = ?
       AND (SELECT count(*) FROM market_listings WHERE return_op = ?) = ?
       AND (SELECT version FROM profiles WHERE account_id = ?) = ?`,
      op,
      saleIds.length,
      op,
      back.length,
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
