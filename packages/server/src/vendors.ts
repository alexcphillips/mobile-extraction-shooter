import { Hono } from 'hono';
import {
  GEAR_SLOTS,
  MAX_SELL,
  buyOffer,
  sellItems,
  type BagRef,
  type ItemRef,
  type Owner,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { loadItems, vendorDef } from './content';
import { body, fail, isObject } from './errors';
import { AT_VERSION, profileResponse, writeProfile } from './profiles';
import { itemCounts } from './worth';

/*
 * Buying from and selling to vendors (session 13b): the only edits between raids that
 * change money. Each names the profile version the client read, like buying a stash page,
 * so a retry can't buy or sell twice. Refused while the gear is in a raid. See shared
 * vendors.ts for the rules and prices.
 */

const GRIDS = new Set(['pockets', 'rig', 'backpack', 'vault', 'loot']);
const SLOTS = new Set<string>(GEAR_SLOTS);

function parseOwner(raw: unknown): Owner | null {
  if (!isObject(raw)) return null;
  if (raw.kind === 'self') return { kind: 'self' };
  if (raw.kind === 'container' && typeof raw.id === 'string')
    return { kind: 'container', id: raw.id };
  return null;
}

/** The deepest bag in a bag a ref may name. */
const BAG_DEPTH = 8;

/**
 * The bag a grid ref is inside (a bag on a stash page or in the backpack, at any depth), or
 * undefined for none; null if it's malformed.
 */
function parseBag(raw: unknown, depth = 0): BagRef | undefined | null {
  if (raw === undefined) return undefined;
  if (depth >= BAG_DEPTH || !isObject(raw)) return null;
  if (typeof raw.item !== 'string' || !Number.isInteger(raw.index) || (raw.index as number) < 0)
    return null;
  const inside = parseBag(raw.inside, depth + 1);
  if (inside === null) return null;
  const bag: BagRef = { index: raw.index as number, item: raw.item };
  if (inside) bag.inside = inside;
  return bag;
}

/** An item's place in the gear or stash, or null if it's malformed. */
export function parseRef(raw: unknown): ItemRef | null {
  if (!isObject(raw) || typeof raw.item !== 'string') return null;
  const owner = parseOwner(raw.owner);
  if (!owner) return null;
  if (typeof raw.slot === 'string' && SLOTS.has(raw.slot))
    return { owner, slot: raw.slot as (typeof GEAR_SLOTS)[number], item: raw.item };
  if (typeof raw.grid === 'string' && GRIDS.has(raw.grid) && Number.isInteger(raw.index)) {
    // An item in a bag: without where the bag is, it would be looked for on the page itself.
    const inside = parseBag(raw.inside);
    if (inside === null) return null;
    return {
      owner,
      grid: raw.grid as 'pockets',
      index: raw.index as number,
      item: raw.item,
      ...(inside ? { inside } : {}),
    };
  }
  return null;
}

/**
 * An event for the admin board (migration 0008), written only if the profile write before it
 * in the batch went through: the profile is then one version on.
 */
function vendorEvent(
  db: D1Database,
  account: string,
  version: number,
  kind: 'offer' | 'sold',
  ref: string,
  n: number,
) {
  return db
    .prepare(
      `INSERT INTO events (account_id, at, kind, ref, n) SELECT ?, ?, ?, ?, ? WHERE ${AT_VERSION}`,
    )
    .bind(account, Date.now(), kind, ref, n, account, version + 1);
}

export const vendors = new Hono<AppEnv>();

/** Sells a list of items, all or none (session 13b). */
vendors.post('/sell', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number' || !Array.isArray(raw.from))
    return fail(c, 'bad-request', 'version and from are required');
  if (raw.from.length > MAX_SELL) return fail(c, 'invalid', `at most ${MAX_SELL} items at once`);
  const from: ItemRef[] = [];
  for (const r of raw.from as unknown[]) {
    const ref = parseRef(r);
    if (!ref) return fail(c, 'bad-request', 'from is malformed');
    from.push(ref);
  }
  if (raw.count !== undefined && !Number.isInteger(raw.count))
    return fail(c, 'bad-request', 'count must be a whole number');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const before = itemCounts(current.profile);
  const bad = sellItems(current.profile, loadItems(), from, raw.count as number | undefined);
  if (bad) return fail(c, 'invalid', bad);
  // What went, by item, for the board: what's fewer than before.
  const after = itemCounts(current.profile);
  const sold = [...before]
    .map(([item, n]) => [item, n - (after.get(item) ?? 0)] as const)
    .filter(([, n]) => n > 0);
  const [res] = await db.batch([
    writeProfile(db, account, current.version, current.profile, 'vendor-sell'),
    ...sold.map(([item, n]) => vendorEvent(db, account, current.version, 'sold', item, n)),
  ]);
  if (!res?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account));
});

vendors.post('/:id/buy', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number' || !Number.isInteger(raw.offer))
    return fail(c, 'bad-request', 'version and offer are required');
  const times = raw.times ?? 1;
  if (!Number.isInteger(times)) return fail(c, 'bad-request', 'times must be a whole number');
  const page = raw.page ?? 0;
  if (!Number.isInteger(page) || (page as number) < 0)
    return fail(c, 'bad-request', 'page must be a whole number');
  const vendor = vendorDef(c.req.param('id'));
  if (!vendor) return fail(c, 'not-found');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const { profile } = current;
  const bad = buyOffer(
    profile,
    loadItems(),
    vendor,
    raw.offer as number,
    Math.min(page as number, profile.stash.length - 1),
    times as number,
    Date.now(),
    current.shopper,
  );
  if (bad) return fail(c, 'invalid', bad);
  // Which offer, for the board: by vendor, its place in the list and its item, since
  // offers have no ids and a list can be reordered.
  const offer = raw.offer as number;
  const [res] = await db.batch([
    writeProfile(db, account, current.version, profile, 'vendor-buy'),
    vendorEvent(
      db,
      account,
      current.version,
      'offer',
      `${vendor.id}/${offer}/${vendor.sells[offer]!.item}`,
      times as number,
    ),
  ]);
  if (!res?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account));
});
