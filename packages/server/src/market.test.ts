import { describe, expect, it } from 'vitest';
import {
  MARKET,
  bidBounds,
  addItem,
  canFillOrder,
  countOf,
  createItem,
  marketFee,
  marketFloor,
  poolTotal,
  marketPrice,
  stashOwner,
  xpForLevel,
  type Item,
  type MarketBidsResponse,
  type MarketCollectResponse,
  type MarketWantedResponse,
  type MarketItemsResponse,
  type MarketPoolResponse,
  type MarketPricesResponse,
  type MarketSearchResponse,
  type MyMarketResponse,
  type Profile,
} from '@mes/shared';
import { loadItems } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';
import { wipeSql } from './wipe';
import { forgetMarketPrices } from './market';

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

  it('collects listings from before plates went: plates as money, carriers without them', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const seller = await env.DB.prepare("SELECT id FROM accounts WHERE username = 'ana'").first<{
      id: string;
    }>();
    const plate = { item: 'ceramic-plate-4', count: 2, durability: 20, found: true };
    const carrier = {
      item: 'plate-carrier',
      count: 1,
      durability: 80,
      plates: { front: { item: 'ceramic-plate-4', count: 1, durability: 40 } },
    };
    for (const [id, data] of [
      ['l-plate', plate],
      ['l-carrier', carrier],
    ] as const)
      await env.DB.prepare(
        `INSERT INTO market_listings
           (id, seller_id, item, type, category, data, count, remaining, price, fee, created_at,
            expires_at, canceled_at)
         VALUES (?, ?, ?, 'armor', 'gear', ?, ?, ?, 100, 0, 1, 9e15, 2)`,
      )
        .bind(id, seller!.id, data.item, JSON.stringify(data), data.count, data.count)
        .run();
    // The plate's listing is left out of yours: its item is gone.
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.listings.map((l) => l.id)).toEqual(['l-carrier']);
    const me = await ana.ok('GET', '/profile');
    const res = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(res.collected).toMatchObject({ returned: 1, toMail: 0 });
    const back = res.profile.stash[0]!.items.map((g) => g.item);
    expect(back).toEqual([{ item: 'plate-carrier', count: 1, durability: 80 }]);
    // Half worn, a vendor paid a quarter of each plate's value.
    expect(res.profile.mail).toHaveLength(1);
    expect(res.profile.mail![0]!.money).toBe(2 * 4000);
  });

  it('collects listings from before visors went: visors as money, helmets without them', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const seller = await env.DB.prepare("SELECT id FROM accounts WHERE username = 'ana'").first<{
      id: string;
    }>();
    const visor = { item: 'heavy-visor', count: 1, durability: 35, found: true };
    const helmet = { item: 'heavy-helmet', count: 1, durability: 66, fitted: visor };
    for (const [id, data] of [
      ['l-visor', visor],
      ['l-helmet', helmet],
    ] as const)
      await env.DB.prepare(
        `INSERT INTO market_listings
           (id, seller_id, item, type, category, data, count, remaining, price, fee, created_at,
            expires_at, canceled_at)
         VALUES (?, ?, ?, 'armor', 'gear', ?, 1, 1, 100, 0, 1, 9e15, 2)`,
      )
        .bind(id, seller!.id, data.item, JSON.stringify(data))
        .run();
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.listings.map((l) => l.id)).toEqual(['l-helmet']);
    const me = await ana.ok('GET', '/profile');
    const res = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(res.collected).toMatchObject({ returned: 1, toMail: 0 });
    expect(res.profile.stash[0]!.items.map((g) => g.item)).toEqual([
      { item: 'heavy-helmet', count: 1, durability: 66 },
    ]);
    expect(res.profile.mail).toHaveLength(1);
    expect(res.profile.mail![0]!.money).toBe(2 * 14000);
  });

  it('sends returned items with no room in the stash to Mail', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 5)]);
    await list(ana, 100);
    const id = await listingId(ana);
    await ana.request('POST', `/market/${id}/cancel`);
    await edit(env, 'ana', (p) => {
      p.stash = [p.stash[0]!];
      while (!addItem(items, p.stash[0]!, createItem(items, 'ammo-338-ap', 1000)));
    });
    const me = await ana.ok('GET', '/profile');
    const res = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(res.collected).toMatchObject({ returned: 0, toMail: 1 });
    expect(countOf(res.profile.stash[0]!, AMMO)).toBe(0);
    expect(res.profile.mail).toHaveLength(1);
    expect(res.profile.mail![0]!.items).toMatchObject([{ item: AMMO, count: 5, found: true }]);
    // Marked returned: a second collect brings nothing more.
    const again = (await ana.ok('POST', '/market/collect', {
      version: res.version,
    })) as MarketCollectResponse;
    expect(again.collected).toMatchObject({ returned: 0, toMail: 0 });
    expect(again.profile.mail).toHaveLength(1);
  });

  it('lists only the found ones of a mixed stack', async () => {
    const env = testEnv();
    const mixed: Item = { ...createItem(items, AMMO, 50), marks: { found: 20 } };
    const ana = await player(env, 'ana', [mixed]);
    const me = await ana.ok('GET', '/profile');
    const from = { ...page0, index: 0, item: AMMO };
    const ask = { version: me.version, from, price: 100 };
    const bad = await ana.request('POST', '/market/list', { ...ask, count: 21 });
    expect(bad.status).toBeGreaterThanOrEqual(400);
    const listed = await ana.ok('POST', '/market/list', { ...ask, count: 15 });
    const rest = listed.profile.stash[0]!.items[0]!.item;
    expect(rest).toEqual({ item: AMMO, count: 35, marks: { found: 5 } });
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.listings[0]).toMatchObject({ count: 15 });
  });

  it('lists part of a stack, leaving the rest in the stash, with the fee on what is listed', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 50)]);
    const me = await ana.ok('GET', '/profile');
    const from = { ...page0, index: 0, item: AMMO };
    for (const count of [0, 51, 2.5]) {
      const bad = await ana.request('POST', '/market/list', {
        version: me.version,
        from,
        price: 100,
        count,
      });
      expect(bad.status).toBeGreaterThanOrEqual(400);
    }
    const listed = await ana.ok('POST', '/market/list', {
      version: me.version,
      from,
      price: 100,
      count: 20,
    });
    const rest = listed.profile.stash[0]!.items[0]!.item;
    expect(rest).toMatchObject({ item: AMMO, count: 30, found: true });
    expect(listed.profile.money).toBe(100_000 - marketFee(100, 20));
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.listings[0]).toMatchObject({ count: 20, fee: marketFee(100, 20) });
    // The rest can be listed too, as its own listing.
    const again = await ana.ok('POST', '/market/list', {
      version: listed.version,
      from,
      price: 110,
    });
    expect(countOf(again.profile.stash[0]!, AMMO)).toBe(0);
    expect(
      (await get<MyMarketResponse>(ana, '/market/mine')).listings.map((l) => l.count).sort(),
    ).toEqual([20, 30]);
  });

  it('browses by item: one row each, its cheapest price and how many, filtered', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [found(AMMO, 50), found('ammo-338', 3)]);
    const ben = await player(env, 'ben', [found(AMMO, 30)]);
    const cal = await player(env, 'cal', [found(AMMO, 10)]);
    await list(ana, 120);
    await list(ana, 5000);
    await list(ben, 90);
    await list(cal, 200);
    // An expired listing doesn't count toward its item's row.
    await env.DB.prepare('UPDATE market_listings SET expires_at = 0 WHERE price = 200').run();
    const dee = await player(env, 'dee');

    const all = await get<MarketItemsResponse>(dee, '/market/items');
    expect(all.total).toBe(2);
    expect(all.groups).toEqual([
      { item: AMMO, price: 90, listed: 80, listings: 2 },
      { item: 'ammo-338', price: 5000, listed: 3, listings: 1 },
    ]);
    // Your own listings are left out of the tiles: Ben sees only Ana's.
    const own = await get<MarketItemsResponse>(ben, '/market/items');
    expect(own.groups[0]).toEqual({ item: AMMO, price: 120, listed: 50, listings: 1 });
    const dear = await get<MarketItemsResponse>(dee, '/market/items?sort=dear');
    expect(dear.groups.map((g) => g.item)).toEqual(['ammo-338', AMMO]);

    // A gun's rounds: a list of item ids; an empty list matches nothing.
    const rounds = await get<MarketItemsResponse>(dee, `/market/items?items=ammo-338,ammo-9mm`);
    expect(rounds.groups.map((g) => g.item)).toEqual(['ammo-338']);
    expect((await get<MarketItemsResponse>(dee, '/market/items?items=')).total).toBe(0);
    // The search and categories still narrow it.
    expect((await get<MarketItemsResponse>(dee, '/market/items?q=45')).groups[0]!.item).toBe(AMMO);
    expect((await get<MarketItemsResponse>(dee, '/market/items?category=meds')).total).toBe(0);

    // The item's page lists its listings one by one, cheapest first.
    const page = await get<MarketSearchResponse>(dee, `/market?item=${AMMO}`);
    expect(page.listings.map((l) => l.price)).toEqual([90, 120]);
  });

  it('prices items by the median of their cheapest few listings, none with too few, cached', async () => {
    const env = testEnv();
    forgetMarketPrices();
    const sellers = ['ana', 'ben', 'cyd', 'dee', 'eve', 'fay'];
    const clients: TestClient[] = [];
    for (const name of sellers) clients.push(await player(env, name, [found(AMMO, 5)]));
    const prices = async () =>
      (await get<MarketPricesResponse>(clients[0]!, '/market/prices')).prices;

    // Two listings: too few for a fair price, and never the vendor's in its place.
    await list(clients[0]!, 300);
    await list(clients[1]!, 100);
    expect((await prices())[AMMO]).toBeUndefined();

    // A third: the median of 100, 200, 300. The answer is cached for minutes…
    await list(clients[2]!, 200);
    expect((await prices())[AMMO]).toBeUndefined();
    forgetMarketPrices();
    expect((await prices())[AMMO]).toBe(200);

    // …and only the cheapest few count: 50, 60, 100, 200, 300 (not 900), median 100.
    await list(clients[3]!, 50);
    await list(clients[4]!, 60);
    await list(clients[5]!, 900);
    forgetMarketPrices();
    expect((await prices())[AMMO]).toBe(100);

    // An expired listing isn't the market's.
    await env.DB.prepare('UPDATE market_listings SET expires_at = 0 WHERE price = 50').run();
    forgetMarketPrices();
    expect((await prices())[AMMO]).toBe(200);
    expect(marketPrice([10, 20, 30, 40])).toBe(25);
    forgetMarketPrices();
  });

  describe('pooled buying', () => {
    /** Ana lists 10 at 100, Ben 10 at 80, Cyd 10 at 100 after Ana: a pool of 30. */
    async function pool(env: ReturnType<typeof testEnv>) {
      const ana = await player(env, 'ana', [found(AMMO, 10)]);
      const ben = await player(env, 'ben', [found(AMMO, 10)]);
      const cyd = await player(env, 'cyd', [found(AMMO, 10)]);
      await list(ana, 100);
      await list(ben, 80);
      await list(cyd, 100);
      // Cyd's is the newer of the two at 100.
      await env.DB.prepare(
        "UPDATE market_listings SET created_at = created_at + 1000 WHERE seller_id = (SELECT id FROM accounts WHERE username = 'cyd')",
      ).run();
      const dee = await player(env, 'dee');
      return { ana, ben, cyd, dee };
    }

    async function poolBuy(client: TestClient, count: number, total: number) {
      const me = await client.ok('GET', '/profile');
      return client.request('POST', `/market/pool/${AMMO}/buy`, {
        version: me.version,
        count,
        total,
      });
    }

    const remaining = async (env: ReturnType<typeof testEnv>) =>
      (
        await env.DB.prepare(
          'SELECT a.username AS who, l.remaining AS n FROM market_listings l JOIN accounts a ON a.id = l.seller_id ORDER BY a.username',
        ).all<{ who: string; n: number }>()
      ).results.map((r) => `${r.who} ${r.n}`);

    it('quotes the pool by price, leaving out your own listings', async () => {
      const env = testEnv();
      const { ana, dee } = await pool(env);
      const seen = await get<MarketPoolResponse>(dee, `/market/pool/${AMMO}`);
      expect(seen.levels).toEqual([
        { price: 80, count: 10 },
        { price: 100, count: 20 },
      ]);
      expect(seen.available).toBe(30);
      expect(poolTotal(seen.levels, 15)).toBe(10 * 80 + 5 * 100);
      expect((await get<MarketPoolResponse>(ana, `/market/pool/${AMMO}`)).available).toBe(20);
    });

    it('fills cheapest then oldest across listings, in one stack, for the total seen', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      const total = 10 * 80 + 15 * 100;
      // Seeing more than it costs is fine: the buyer pays what it costs now.
      expect((await poolBuy(dee, 25, total + 500)).status).toBe(200);
      const me = await dee.ok('GET', '/profile');
      expect(me.profile.money).toBe(100_000 - total);
      expect(countOf(me.profile.stash[0]!, AMMO)).toBe(25);
      expect(await remaining(env)).toEqual(['ana 0', 'ben 0', 'cyd 5']);
      const sales = await env.DB.prepare(
        'SELECT count, total FROM market_sales ORDER BY total',
      ).all<{ count: number; total: number }>();
      expect(sales.results).toEqual([
        { count: 5, total: 500 },
        { count: 10, total: 800 },
        { count: 10, total: 1000 },
      ]);
    });

    it('refuses a total that rose, with the new one, and takes nothing', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      const res = await poolBuy(dee, 15, 10 * 80 + 5 * 80);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { message: string }).message).toMatch(/\$1,300/);
      expect((await dee.ok('GET', '/profile')).profile.money).toBe(100_000);
      expect(await remaining(env)).toEqual(['ana 10', 'ben 10', 'cyd 10']);
    });

    it('undoes a whole pooled buy when a listing it fills from changes under it', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      // Another buyer takes from the dearest listing between the server reading it and the batch.
      const batch = env.DB.batch.bind(env.DB);
      env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
        await env.DB.prepare(
          "UPDATE market_listings SET remaining = remaining - 1 WHERE seller_id = (SELECT id FROM accounts WHERE username = 'cyd')",
        ).run();
        return batch(stmts);
      }) as typeof env.DB.batch;
      const res = await poolBuy(dee, 25, 10 * 80 + 15 * 100);
      env.DB.batch = batch;
      expect(res.status).toBe(422);
      expect(await remaining(env)).toEqual(['ana 10', 'ben 10', 'cyd 9']);
      const me = await dee.ok('GET', '/profile');
      expect(me.profile.money).toBe(100_000);
      expect(countOf(me.profile.stash[0]!, AMMO)).toBe(0);
      const sales = await env.DB.prepare('SELECT count(*) AS n FROM market_sales').first<{
        n: number;
      }>();
      expect(sales!.n).toBe(0);
    });

    it('undoes a whole pooled buy when a seller cancels mid-buy', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      const batch = env.DB.batch.bind(env.DB);
      env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
        await env.DB.prepare(
          "UPDATE market_listings SET canceled_at = 1 WHERE seller_id = (SELECT id FROM accounts WHERE username = 'ana')",
        ).run();
        return batch(stmts);
      }) as typeof env.DB.batch;
      const res = await poolBuy(dee, 15, 10 * 80 + 5 * 100);
      env.DB.batch = batch;
      expect(res.status).toBe(422);
      expect(await remaining(env)).toEqual(['ana 10', 'ben 10', 'cyd 10']);
      expect((await dee.ok('GET', '/profile')).profile.money).toBe(100_000);
    });

    it('sells the pool once to two buyers racing for it', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      const eve = await player(env, 'eve');
      const total = 10 * 80 + 20 * 100;
      // Eve buys the whole pool between Dee's read and Dee's batch.
      const batch = env.DB.batch.bind(env.DB);
      let raced = false;
      env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
        if (!raced) {
          raced = true;
          env.DB.batch = batch;
          expect((await poolBuy(eve, 30, total)).status).toBe(200);
        }
        return batch(stmts);
      }) as typeof env.DB.batch;
      const res = await poolBuy(dee, 30, total);
      env.DB.batch = batch;
      expect(res.status).toBe(422);
      expect(await remaining(env)).toEqual(['ana 0', 'ben 0', 'cyd 0']);
      expect((await dee.ok('GET', '/profile')).profile.money).toBe(100_000);
      expect((await eve.ok('GET', '/profile')).profile.money).toBe(100_000 - total);
      const sold = await env.DB.prepare('SELECT sum(count) AS n FROM market_sales').first<{
        n: number;
      }>();
      expect(sold!.n).toBe(30);
    });

    it('refuses more than the pool holds, and items that do not stack', async () => {
      const env = testEnv();
      const { dee } = await pool(env);
      const res = await poolBuy(dee, 31, 1_000_000);
      expect(res.status).toBe(422);
      expect(((await res.json()) as { message: string }).message).toMatch(/only 30 left/);
      const me = await dee.ok('GET', '/profile');
      const gun = await dee.request('POST', '/market/pool/m416/buy', {
        version: me.version,
        count: 1,
        total: 1_000_000,
      });
      expect(gun.status).toBe(404);
    });
  });

  it('gives back canceled and expired listings, still found in raid', async () => {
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

describe('buy orders', () => {
  const { floor, cap } = bidBounds(items, AMMO);
  const low = floor * 2;
  const high = floor * 3;

  async function order(client: TestClient, price: number, count: number, item = AMMO) {
    const me = await client.ok('GET', '/profile');
    return client.request('POST', '/market/orders', { version: me.version, item, price, count });
  }

  async function fill(client: TestClient, count: number, total: number) {
    const me = await client.ok('GET', '/profile');
    return client.request('POST', `/market/wanted/${AMMO}/fill`, {
      version: me.version,
      count,
      total,
    });
  }

  const message = async (res: Response) => ((await res.json()) as { message: string }).message;

  it('holds the money, fills the best bid first, pays the seller at once, and the buyer collects', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const ben = await player(env, 'ben');
    const cyd = await player(env, 'cyd', [found(AMMO, 30), createItem(items, AMMO, 20)]);
    expect((await order(ana, low, 10)).status).toBe(201);
    expect((await order(ben, high, 4)).status).toBe(201);
    const anaPlaced = await ana.ok('GET', '/profile');
    expect(anaPlaced.profile.money).toBe(100_000 - low * 10 - marketFee(low, 10));

    const wanted = await get<MarketWantedResponse>(cyd, '/market/wanted');
    expect(wanted.groups).toEqual([{ item: AMMO, price: high, wanted: 14, orders: 2 }]);
    // Your own orders aren't in what you can sell into.
    expect((await get<MarketWantedResponse>(ana, '/market/wanted')).groups[0]!.wanted).toBe(4);
    const bids = await get<MarketBidsResponse>(cyd, `/market/wanted/${AMMO}`);
    expect(bids.levels).toEqual([
      { price: high, count: 4 },
      { price: low, count: 10 },
    ]);

    // Six: Ben's four at the high bid, then two of Ana's.
    const total = 4 * high + 2 * low;
    expect(await message(await fill(cyd, 6, total + 1))).toMatch('the total is now');
    expect((await fill(cyd, 6, total)).status).toBe(200);
    const sold = await cyd.ok('GET', '/profile');
    expect(sold.profile.money).toBe(100_000 + total);
    // Only found-in-raid ones went: the 20 that aren't are still there.
    expect(countOf(sold.profile.stash[0]!, AMMO)).toBe(44);

    // The buyers' profiles aren't touched by the fill.
    expect((await ana.ok('GET', '/profile')).version).toBe(anaPlaced.version);
    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.bought).toBe(2);
    expect(mine.orders[0]).toMatchObject({ count: 10, filled: 2, status: 'open' });
    expect((await get<MyMarketResponse>(ben, '/market/mine')).orders[0]!.status).toBe('sold');

    const got = (await ana.ok('POST', '/market/collect', {
      version: anaPlaced.version,
    })) as MarketCollectResponse;
    expect(got.collected).toMatchObject({ bought: 2, money: 0 });
    const item = got.profile.stash[0]!.items.find((g) => g.item.item === AMMO)!.item;
    expect(item.count).toBe(2);
    expect(item.found).toBeUndefined();
    // Collecting again brings nothing more.
    const again = (await ana.ok('POST', '/market/collect', {
      version: got.version,
    })) as MarketCollectResponse;
    expect(again.collected.bought).toBe(0);
  });

  it('refuses bids out of bounds, items that do not stack, a bid a listing already meets, and stock not found in raid', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [], 10_000_000);
    const ben = await player(env, 'ben', [createItem(items, AMMO, 20)]);
    expect(await message(await order(ana, floor - 1, 5))).toMatch('a vendor pays that');
    expect(await message(await order(ana, cap + 1, 5))).toMatch('bid at most');
    expect(await message(await order(ana, low, MARKET.maxOrderCount + 1))).toMatch('between 1');
    const quest = [...items.values()].find((d) => d.type === 'quest')!.id;
    expect(await message(await order(ana, cap, 1, quest))).toMatch('quest items');
    // Loot that doesn't stack can be ordered, a few at a time.
    const one = [...items.values()].find((d) => d.type === 'loot' && !d.stack && !d.money)!.id;
    const bounds = bidBounds(items, one);
    expect(await message(await order(ana, bounds.cap, MARKET.maxOrderSingles + 1, one))).toMatch(
      'between 1',
    );
    expect((await order(ana, bounds.cap, 3, one)).status).toBe(201);
    const dan = await player(env, 'dan', [found(one), found(one), createItem(items, one)]);
    const danMe = await dan.ok('GET', '/profile');
    await dan.ok('POST', `/market/wanted/${one}/fill`, {
      version: danMe.version,
      count: 2,
      total: 2 * bounds.cap,
    });
    const anaMe = await ana.ok('GET', '/profile');
    const got = (await ana.ok('POST', '/market/collect', {
      version: anaMe.version,
    })) as MarketCollectResponse;
    expect(got.collected.bought).toBe(2);
    // Each its own item in the stash, none found in raid.
    const copies = got.profile.stash[0]!.items.filter((g) => g.item.item === one);
    expect(copies.map((g) => [g.item.count, g.item.found])).toEqual([
      [1, undefined],
      [1, undefined],
    ]);
    const poor = await player(env, 'dee', [], low);
    expect(await message(await order(poor, low, 1))).toMatch('with the fee');
    const young = new TestClient(env);
    await young.register('eve');
    expect(await message(await order(young, low, 1))).toMatch('level');

    expect((await order(ana, low, 5)).status).toBe(201);
    // Ana can't fill her own, and Ben's aren't found in raid.
    expect(await message(await fill(ana, 1, low))).toMatch('nobody wants');
    expect(await message(await fill(ben, 1, low))).toMatch('none found in raid');

    // Someone lists at the bid: a new order there is pointed at the listing instead.
    const cyd = await player(env, 'cyd', [found(AMMO, 10)]);
    await list(cyd, high);
    expect(await message(await order(ana, high, 5))).toMatch('buy that instead');
    expect((await order(ana, high - 1, 5)).status).toBe(201);
  });

  it('refunds what is left of a canceled or expired order on collect, and sells into neither', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const ben = await player(env, 'ben', [found(AMMO, 30)]);
    await order(ana, low, 10);
    await order(ana, high, 10);
    expect((await fill(ben, 4, 4 * high)).status).toBe(200);
    const orders = (await get<MyMarketResponse>(ana, '/market/mine')).orders;
    const top = orders.find((o) => o.price === high)!;
    await ana.ok('POST', `/market/orders/${top.id}/cancel`);
    expect((await ana.fails('POST', `/market/orders/${top.id}/cancel`)).message).toMatch('closed');
    await env.DB.prepare('UPDATE market_orders SET expires_at = 0 WHERE id <> ?')
      .bind(top.id)
      .run();
    expect(await message(await fill(ben, 1, 1))).toMatch('nobody wants');

    const mine = await get<MyMarketResponse>(ana, '/market/mine');
    expect(mine.refunds).toBe(6 * high + 10 * low);
    const me = await ana.ok('GET', '/profile');
    const back = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(back.collected).toMatchObject({ refunded: 6 * high + 10 * low, bought: 4 });
    // All the money back but the four bought and the two fees.
    expect(back.profile.money).toBe(100_000 - 4 * high - marketFee(low, 10) - marketFee(high, 10));
    const after = await get<MyMarketResponse>(ana, '/market/mine');
    expect(after.refunds).toBe(0);
    expect(after.bought).toBe(0);
  });

  it('keeps what an order bought in the market while the stash has no room, never in Mail', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const ben = await player(env, 'ben', [found(AMMO, 30)]);
    await order(ana, low, 10);
    expect((await fill(ben, 5, 5 * low)).status).toBe(200);
    const roomy = (await ana.ok('GET', '/profile')).profile.stash;
    await edit(env, 'ana', (p) => {
      p.stash = [p.stash[0]!];
      while (!addItem(items, p.stash[0]!, createItem(items, 'ammo-338-ap', 1000)));
    });
    const me = await ana.ok('GET', '/profile');
    const full = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    expect(full.collected).toMatchObject({ bought: 0, waiting: 5, toMail: 0 });
    expect(full.profile.mail ?? []).toHaveLength(0);
    expect((await get<MyMarketResponse>(ana, '/market/mine')).bought).toBe(5);
    // With room again, the same collect brings them in.
    await edit(env, 'ana', (p) => {
      p.stash = roomy;
    });
    const later = (await ana.ok('POST', '/market/collect', {
      version: full.version,
    })) as MarketCollectResponse;
    expect(later.collected).toMatchObject({ bought: 5, waiting: 0 });
    expect(countOf(later.profile.stash[0]!, AMMO)).toBe(5);
  });

  it('takes an order while only worn copies are listed, whatever they ask', async () => {
    const env = testEnv();
    const armor = [...items.values()].find((d) => d.type === 'armor')!.id;
    const { floor } = bidBounds(items, armor);
    const ana = await player(env, 'ana', [], 10_000_000);
    const worn = { ...found(armor), durability: 1 };
    const ben = await player(env, 'ben', [worn]);
    await list(ben, marketFloor(items, worn));
    expect(marketFloor(items, worn)).toBeLessThan(floor);
    expect((await order(ana, floor + 1, 1, armor)).status).toBe(201);
    // One as good as new at the bid is the better deal.
    const cyd = await player(env, 'cyd', [found(armor)]);
    await list(cyd, floor + 1);
    expect(await message(await order(ana, floor + 1, 1, armor))).toMatch('buy that instead');
  });

  it('takes any listable item, filled only by copies in full condition, and delivers one as new', async () => {
    const env = testEnv();
    const armor = [...items.values()].find((d) => d.type === 'armor')!.id;
    const bounds = bidBounds(items, armor);
    const ana = await player(env, 'ana', [], 10_000_000);
    expect((await order(ana, bounds.cap, 2, armor)).status).toBe(201);
    const worn = { ...found(armor), durability: 1 };
    const ben = await player(env, 'ben', [worn]);
    const sell = async (client: TestClient) => {
      const me = await client.ok('GET', '/profile');
      return client.request('POST', `/market/wanted/${armor}/fill`, {
        version: me.version,
        count: 1,
        total: bounds.cap,
      });
    };
    expect(await message(await sell(ben))).toMatch('full condition');
    const cyd = await player(env, 'cyd', [found(armor)]);
    expect((await sell(cyd)).status).toBe(200);
    const me = await ana.ok('GET', '/profile');
    const got = (await ana.ok('POST', '/market/collect', {
      version: me.version,
    })) as MarketCollectResponse;
    const mine = got.profile.stash[0]!.items.find((g) => g.item.item === armor)!.item;
    expect(mine).toEqual(createItem(items, armor));
  });

  it('never counts a gun with parts on it as a copy that fills an order', () => {
    const gun = { ...createItem(items, 'm416'), found: true as const };
    const optic = [...items.values()].find((d) => d.type === 'attachment' && d.slot === 'optic')!;
    expect(canFillOrder(items, gun)).toBe(true);
    const fitted = { ...gun, attachments: { ...gun.attachments!, optic: optic.id } };
    expect(canFillOrder(items, fitted)).toBe(false);
  });

  it('rolls a fill back whole if an order changed under it', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const ben = await player(env, 'ben', [found(AMMO, 30)]);
    await order(ana, low, 10);
    const id = (await get<MyMarketResponse>(ana, '/market/mine')).orders[0]!.id;
    // Someone else fills one of it between the fill's read and its batch.
    const before = await ben.ok('GET', '/profile');
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = (async (stmts: D1PreparedStatement[]) => {
      await env.DB.prepare('UPDATE market_orders SET remaining = 9 WHERE id = ?').bind(id).run();
      return batch(stmts);
    }) as typeof env.DB.batch;
    const res = await fill(ben, 5, 5 * low);
    env.DB.batch = batch;
    expect(await message(res)).toMatch('orders changed');
    const same = await ben.ok('GET', '/profile');
    expect(same.version).toBe(before.version);
    expect(countOf(same.profile.stash[0]!, AMMO)).toBe(30);
  });

  it("caps the orders up at once, and a wipe takes a player's orders", async () => {
    const env = testEnv();
    const ana = await player(env, 'ana', [], 10_000_000);
    for (let i = 0; i < MARKET.maxOrders; i++) expect((await order(ana, low, 1)).status).toBe(201);
    expect(await message(await order(ana, low, 1))).toMatch(`${MARKET.maxOrders} buy orders`);
    await env.DB.batch(wipeSql(['ana'], Date.now()).map((sql) => env.DB.prepare(sql)));
    const n = await env.DB.prepare('SELECT count(*) AS n FROM market_orders').first<{
      n: number;
    }>();
    expect(n!.n).toBe(0);
  });
});
