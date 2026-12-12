import { describe, expect, it } from 'vitest';
import {
  MARKET,
  addItem,
  countOf,
  createItem,
  marketFee,
  marketFloor,
  stashOwner,
  xpForLevel,
  type Item,
  type MarketCollectResponse,
  type MarketSearchResponse,
  type MyMarketResponse,
  type Profile,
} from '@mes/shared';
import { loadItems } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';
import { wipeSql } from './wipe';

const items = loadItems();
const AMMO = 'ammo-45acp';
const page0 = { owner: stashOwner(0), grid: 'loot' } as const;

/** Changes one account's stored profile, straight in the database. */
async function edit(env: ReturnType<typeof testEnv>, username: string, fn: (p: Profile) => void) {
  const row = await env.DB.prepare(
    'SELECT p.account_id AS id, p.data FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE a.username = ?',
  )
    .bind(username)
    .first<{ id: string; data: string }>();
  const p = JSON.parse(row!.data) as Profile;
  fn(p);
  await env.DB.prepare('UPDATE profiles SET data = ? WHERE account_id = ?')
    .bind(JSON.stringify(p), row!.id)
    .run();
}

/** A player at the market's level with money, an empty first page, and `stock` on it found in raid. */
async function player(
  env: ReturnType<typeof testEnv>,
  username: string,
  stock: Item[] = [],
  money = 100_000,
) {
  const client = new TestClient(env);
  await client.register(username);
  await edit(env, username, (p) => {
    p.xp = xpForLevel(MARKET.level);
    p.money = money;
    p.stash[0]!.items = [];
    for (const item of stock) addItem(items, p.stash[0]!, item);
  });
  return client;
}

const found = (id: string, count = 1): Item => ({ ...createItem(items, id, count), found: true });

async function get<T>(client: TestClient, path: string): Promise<T> {
  const res = await client.request('GET', path);
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
  return res.json<T>();
}

/** Lists the first item on page 0 at `price` each. */
async function list(client: TestClient, price: number) {
  const me = await client.ok('GET', '/profile');
  const item = me.profile.stash[0]!.items[0]!.item;
  return client.ok('POST', '/market/list', {
    version: me.version,
    from: { ...page0, index: 0, item: item.item },
    price,
  });
}

async function listingId(client: TestClient): Promise<string> {
  return (await get<MyMarketResponse>(client, '/market/mine')).listings[0]!.id;
}

async function buy(client: TestClient, id: string, count: number, price: number) {
  const me = await client.ok('GET', '/profile');
  return client.request('POST', `/market/${id}/buy`, { version: me.version, count, price });
}

describe('market', () => {
  it('lists into escrow, sells to another player, and pays the seller only when they collect', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 50)]);
    const ben = await player(env, 'ben');
    const price = 100;
    const listed = await list(ana, price);
    expect(countOf(listed.profile.stash[0]!, AMMO)).toBe(0);
    expect(listed.profile.money).toBe(100_000 - marketFee(price, 50));

    const search = await get<MarketSearchResponse>(ben, '/market?q=45&category=ammo');
    expect(search.total).toBe(1);
    expect(search.listings[0]!.item.count).toBe(50);
    expect(search.listings[0]!.seller).toBe('ana');
    const id = search.listings[0]!.id;

    const anaBefore = await ana.ok('GET', '/profile');
    const res = await buy(ben, id, 20, price);
    expect(res.status).toBe(200);
    const bought = await ben.ok('GET', '/profile');
    expect(bought.profile.money).toBe(100_000 - 20 * price);
    const got = bought.profile.stash[0]!.items.find((g) => g.item.item === AMMO)!.item;
    expect(got.count).toBe(20);
    expect(got.found).toBeUndefined();

    // The seller's profile isn't touched by the sale: no stale save or raid for them.
    expect((await ana.ok('GET', '/profile')).version).toBe(anaBefore.version);
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.money).toBe(20 * price);
    expect(mine.listings[0]!.sold).toBe(20);
    expect(mine.listings[0]!.status).toBe('open');

    const collected = (await ana.ok('POST', '/market/collect', {
      version: anaBefore.version,
    })) as MarketCollectResponse;
    expect(collected.collected).toMatchObject({ money: 2000, sales: 1 });
    expect(collected.profile.money).toBe(anaBefore.profile.money + 2000);
    // Collecting again brings nothing more.
    const again = (await ana.ok('POST', '/market/collect', {
      version: collected.version,
    })) as MarketCollectResponse;
    expect(again.collected.money).toBe(0);
    expect(again.profile.money).toBe(collected.profile.money);
  });

  it('refuses what Tarkov would: low level, not found in raid, under the vendor price, own listing', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [createItem(items, AMMO, 10)]);
    let me = await ana.ok('GET', '/profile');
    const from = { ...page0, index: 0, item: AMMO };
    const unfound = await ana.fails('POST', '/market/list', {
      version: me.version,
      from,
      price: 50,
    });
    expect(unfound.message).toMatch(/found in raid/);

    await edit(env, 'ana', (p) => {
      p.stash[0]!.items = [];
      addItem(items, p.stash[0]!, found(AMMO, 10));
      p.xp = 0;
    });
    me = await ana.ok('GET', '/profile');
    const low = await ana.fails('POST', '/market/list', { version: me.version, from, price: 50 });
    expect(low.message).toMatch(`level ${MARKET.level}`);

    await edit(env, 'ana', (p) => (p.xp = xpForLevel(MARKET.level)));
    me = await ana.ok('GET', '/profile');
    const floor = marketFloor(items, found(AMMO, 10));
    const cheap = await ana.fails('POST', '/market/list', {
      version: me.version,
      from,
      price: floor - 1,
    });
    expect(cheap.message).toMatch(/at least/);

    await list(ana, floor);
    const id = await listingId(ana);
    const own = await buy(ana, id, 1, floor);
    expect(own.status).toBe(422);
  });

  it('sells the last one once: the second buyer keeps their money', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 5)]);
    const ben = await player(env, 'ben');
    const cy = await player(env, 'cyd');
    await list(ana, 100);
    const id = await listingId(ana);
    expect((await buy(ben, id, 5, 100)).status).toBe(200);
    const late = await buy(cy, id, 1, 100);
    expect(late.status).toBe(422);
    expect((await cy.ok('GET', '/profile')).profile.money).toBe(100_000);
    const sales = await env.DB.prepare('SELECT count(*) AS n FROM market_sales').first<{
      n: number;
    }>();
    expect(sales!.n).toBe(1);
  });

  it("takes neither the money nor the item when the buyer's profile moves on mid-purchase", async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 5)]);
    const ben = await player(env, 'ben');
    await list(ana, 100);
    const id = await listingId(ana);
    // Another device writes Ben's profile between the server reading it and the batch.
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
      await env.DB.prepare(
        "UPDATE profiles SET version = version + 1 WHERE account_id = (SELECT id FROM accounts WHERE username = 'ben')",
      ).run();
      return batch(stmts);
    }) as typeof env.DB.batch;
    const res = await buy(ben, id, 5, 100);
    env.DB.batch = batch;
    expect(res.status).toBe(409);
    const left = await env.DB.prepare('SELECT remaining FROM market_listings WHERE id = ?')
      .bind(id)
      .first<{ remaining: number }>();
    expect(left!.remaining).toBe(5);
    const sales = await env.DB.prepare('SELECT count(*) AS n FROM market_sales').first<{
      n: number;
    }>();
    expect(sales!.n).toBe(0);
    const me = await ben.ok('GET', '/profile');
    expect(me.profile.money).toBe(100_000);
    expect(countOf(me.profile.stash[0]!, AMMO)).toBe(0);
  });

  it('rolls a collect back whole if a listing changed under it', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 5)]);
    await list(ana, 100);
    const id = await listingId(ana);
    await ana.request('POST', `/market/${id}/cancel`);
    // A sale lands on the listing between the server reading it and the batch.
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
      await env.DB.prepare('UPDATE market_listings SET remaining = remaining - 1 WHERE id = ?')
        .bind(id)
        .run();
      return batch(stmts);
    }) as typeof env.DB.batch;
    const me = await ana.ok('GET', '/profile');
    const res = await ana.request('POST', '/market/collect', { version: me.version });
    env.DB.batch = batch;
    expect(res.status).toBe(409);
    const after = await ana.ok('GET', '/profile');
    expect(after.version).toBe(me.version);
    expect(countOf(after.profile.stash[0]!, AMMO)).toBe(0);
    // Read afresh, it returns what is really left.
    const ok = (await ana.ok('POST', '/market/collect', {
      version: after.version,
    })) as MarketCollectResponse;
    expect(ok.collected.returned).toBe(1);
    expect(countOf(ok.profile.stash[0]!, AMMO)).toBe(4);
  });

  it('gives back cancelled and expired listings, still found in raid', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 5), found('ammo-338', 3)]);
    await list(ana, 100);
    const first = await listingId(ana);
    await list(ana, 5000);
    expect((await ana.request('POST', `/market/${first}/cancel`)).status).toBe(200);
    expect((await ana.request('POST', `/market/${first}/cancel`)).status).toBe(422);
    await env.DB.prepare('UPDATE market_listings SET expires_at = 0 WHERE id <> ?')
      .bind(first)
      .run();
    const ben = await player(env, 'ben');
    const search = await get<MarketSearchResponse>(ben, '/market');
    expect(search.total).toBe(0);
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.returns).toBe(2);
    const me = await ana.ok('GET', '/profile');
    const back = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(back.collected.returned).toBe(2);
    const stash = back.profile.stash[0]!.items.map((g) => g.item);
    expect(stash.find((i) => i.item === AMMO)).toMatchObject({ count: 5, found: true });
    expect(stash.find((i) => i.item === 'ammo-338')).toMatchObject({ count: 3, found: true });
  });

  it("caps the listings up at once, and a wipe takes a player's listings", async () => {
    const env = testEnv();
    // An item that doesn't stack, so each is its own listing.
    const one = [...items.values()].find((d) => d.type === 'loot' && !d.stack && !d.money)!.id;
    const stock = Array.from({ length: MARKET.maxListings + 1 }, () => found(one));
    const ana = await player(env, 'ana', stock, 10_000_000);
    const price = marketFloor(items, found(one));
    for (let i = 0; i < MARKET.maxListings; i++) await list(ana, price);
    const me = await ana.ok('GET', '/profile');
    const over = await ana.fails('POST', '/market/list', {
      version: me.version,
      from: { ...page0, index: 0, item: one },
      price,
    });
    expect(over.message).toMatch(`${MARKET.maxListings} listings`);
    await env.DB.batch(wipeSql(['ana'], Date.now()).map((sql) => env.DB.prepare(sql)));
    const n = await env.DB.prepare('SELECT count(*) AS n FROM market_listings').first<{
      n: number;
    }>();
    expect(n!.n).toBe(0);
  });
});
