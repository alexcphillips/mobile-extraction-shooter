import { describe, expect, it } from 'vitest';
import { GEAR_SLOTS } from '@mes/shared';
import { makeBoard, type LogRecord } from './board';
import type {
  Edit,
  LogEntry,
  Maps,
  MarketOverview,
  PlayerDetail,
  PlayerMarket,
  PlayerRow,
} from './board-types';
import { TestClient } from './test/client';
import { testEnv } from './test/d1';

async function setUp(place: 'live' | 'local' = 'local') {
  const env = testEnv();
  const ana = new TestClient(env);
  await ana.register();
  const records: LogRecord[] = [];
  const app = makeBoard({
    db: env.DB,
    place,
    log: { add: (e) => records.push(e), all: () => records },
    unreleased: (id) => id === 'bandage',
  });
  const get = async <T>(path: string) => (await app.request(path)).json() as Promise<T>;
  const post = (path: string, json: unknown = {}) =>
    app.request(path, { method: 'POST', body: JSON.stringify(json) });
  const [row] = await get<PlayerRow[]>('/players');
  const id = row!.id;
  const player = () => get<PlayerDetail>(`/players/${id}`);
  const edit = async (e: Edit, version?: number) => {
    const res = await post(`/players/${id}/edit`, {
      version: version ?? (await player()).row.version,
      edit: e,
    });
    const out = await res.json<{ message?: string; entry?: LogEntry }>();
    return { ok: res.ok, ...out };
  };
  return { env, ana, get, post, player, edit, id, records };
}

describe('the admin board', () => {
  it('lists players with what they have, do and did', async () => {
    const { ana, get, player } = await setUp();
    let [row] = await get<PlayerRow[]>('/players');
    expect(row).toMatchObject({
      username: 'ana',
      doing: 'offline',
      lastActive: null,
      broken: null,
    });
    expect(row!.gearWorth + row!.stashWorth).toBeGreaterThan(0);
    await ana.request('POST', '/presence', { device: 'pc' });
    [row] = await get<PlayerRow[]>('/players');
    expect(row).toMatchObject({ doing: 'menu', device: 'pc' });
    expect(Date.now() - row!.lastActive!).toBeLessThan(5000);
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    expect((await player()).row).toMatchObject({ doing: 'raid', raid: { raid: 'calder' } });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 90,
      kills: 2,
      detail: 'scav',
    });
    const p = await player();
    expect(p.row.stats).toMatchObject({ raids: 1, killed: 1, kills: 2, seconds: 90 });
    expect(p.raids[0]).toMatchObject({ outcome: 'killed', detail: 'scav' });
    expect((await get<{ deaths: unknown[] }>('/overview')).deaths).toEqual([
      { detail: 'scav', n: 1 },
    ]);
  });

  it('leaves tester accounts off the list and out of every figure', async () => {
    const { env, get } = await setUp();
    const bot = new TestClient(env);
    await bot.register('bot1');
    await env.DB.prepare("UPDATE accounts SET tester = 1 WHERE username = 'bot1'").run();
    const started = await bot.ok('POST', '/raids', { raid: 'calder' });
    await bot.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 90,
      kills: 0,
      detail: 'scav',
    });
    expect((await get<PlayerRow[]>('/players')).map((r) => r.username)).toEqual(['ana']);
    const overview = await get<{ feed: unknown[]; deaths: unknown[] }>('/overview');
    expect(overview).toMatchObject({ feed: [], deaths: [] });
    const engagement = await get<{ funnel: { step: string; players: number }[] }>('/engagement');
    expect(engagement.funnel[0]).toEqual({ step: 'Signed up', players: 1 });
  });

  it('gives and takes money, items and gear, and undoes it', async () => {
    const { ana, player, edit, post } = await setUp();
    const before = (await player()).profile!;
    expect((await edit({ type: 'money', add: 500 })).ok).toBe(true);
    expect((await ana.ok('GET', '/profile')).profile.money).toBe(before.money + 500);
    expect((await edit({ type: 'money', add: -1e9 })).message).toMatch(/only have/);

    expect((await edit({ type: 'give', item: 'medkit-nope', count: 1 })).ok).toBe(false);
    const found = before.stash[0]!.items[0]!.item;
    const taken = await edit({ type: 'take', at: { in: 'stash:0', path: [0] }, item: found.item });
    expect(taken.ok).toBe(true);
    const n = (await player()).profile!.stash[0]!.items.length;
    expect(n).toBe(before.stash[0]!.items.length - 1);
    expect((await post(`/undo/${taken.entry!.id}`)).ok).toBe(true);
    expect((await player()).profile!.stash).toEqual(before.stash);
    // Only once: the profile has moved on.
    expect((await post(`/undo/${taken.entry!.id}`)).ok).toBe(false);

    const slot = GEAR_SLOTS.find((s) => before.gear[s])!;
    const worn = { in: slot, path: [] };
    expect((await edit({ type: 'take', at: worn, item: 'wrong' })).message).toMatch(/any more/);
    expect((await edit({ type: 'take', at: worn, item: before.gear[slot]!.item })).ok).toBe(true);
    expect((await ana.ok('GET', '/profile')).profile.gear[slot]).toBeNull();
    // The knife and the vault aren't items: nothing to give.
    for (const item of ['knife', 'small-vault'])
      expect((await edit({ type: 'give', item, count: 1 })).ok).toBe(false);
  });

  it('refuses a change to a profile that has changed since', async () => {
    const { edit } = await setUp();
    expect((await edit({ type: 'money', add: 1 })).ok).toBe(true);
    expect((await edit({ type: 'money', add: 1 }, 1)).message).toMatch(/just now/);
  });

  it("leaves gear and spent money alone in a raid, and won't spoil its result", async () => {
    const { ana, edit, player, post } = await setUp();
    const given = await edit({ type: 'money', add: 100 });
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    const gear = started.profile.gear;
    const slot = GEAR_SLOTS.find((s) => gear[s])!;
    const take: Edit = { type: 'take', at: { in: slot, path: [] }, item: gear[slot]!.item };
    expect((await edit(take)).message).toMatch(/in a raid/);
    expect((await edit({ type: 'money', add: -1 })).message).toMatch(/in a raid/);
    expect((await post(`/undo/${given.entry!.id}`)).ok).toBe(false);
    expect((await edit({ type: 'money', add: 7 })).ok).toBe(true);
    const after = await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'extracted',
      gear,
      seconds: 300,
      kills: 0,
    });
    expect(after.profile.money).toBe(started.profile.money + 7);
    await ana.ok('POST', '/raids', { raid: 'calder' });
    expect((await edit({ type: 'closeRaid' })).ok).toBe(true);
    expect((await player()).row.raid).toBeNull();
  });

  it('sets level and rep, resets a player and signs them out', async () => {
    const { ana, edit, player } = await setUp();
    expect((await edit({ type: 'xp', set: 5000 })).ok).toBe(true);
    expect((await edit({ type: 'rep', vendor: 'medic', rep: 2 })).ok).toBe(true);
    const p = await ana.ok('GET', '/profile');
    expect(p.profile).toMatchObject({ xp: 5000, vendors: { medic: { rep: 2 } } });
    // Quests and the Hangar are only shown, never changed, from the board.
    expect((await edit({ type: 'hangar', module: 'stash', level: 1 } as never)).ok).toBe(false);
    expect(
      (await edit({ type: 'quest', quest: 'field-dressing', state: 'done' } as never)).ok,
    ).toBe(false);
    expect((await edit({ type: 'wipe' })).ok).toBe(true);
    expect((await player()).row.xp).toBe(0);
    expect((await edit({ type: 'signOut' })).ok).toBe(true);
    expect((await ana.fails('GET', '/profile')).error).toBe('signed-out');
  });

  it('keeps things only on this machine out of the live game', async () => {
    const live = await setUp('live');
    const give: Edit = { type: 'give', item: 'bandage', count: 1 };
    expect((await live.edit(give)).message).toMatch(/deploy it first/);
    await live.ana.editProfile((p) => ((p as { formatVersion: number }).formatVersion = 23));
    expect((await live.edit({ type: 'money', add: 1 })).message).toMatch(/format 23/);
  });

  it('closes and opens maps for everyone', async () => {
    const { ana, get, post } = await setUp('live');
    const maps = (await get<Maps>('/maps')).maps;
    expect(maps.find((m) => m.id === 'calder')).toMatchObject({ open: true, switched: false });
    expect((await post('/maps/calder', { open: false })).ok).toBe(true);
    expect((await ana.fails('POST', '/raids', { raid: 'calder' })).error).toBe('raid-closed');
    const menu = await ana.request('POST', '/presence', { device: 'pc' });
    expect((await menu.json<{ closedRaids: string[] }>()).closedRaids).toContain('calder');
    expect((await post('/maps/calder', { open: true })).ok).toBe(true);
    await ana.ok('POST', '/raids', { raid: 'calder' });
    expect((await post('/maps/tutorial', { open: false })).ok).toBe(false);
  });

  it('survives a profile it cannot read', async () => {
    const { ana, get, player } = await setUp();
    await ana.editProfile((p) => ((p as { gear: unknown }).gear = 'nonsense'));
    // The version stays, so a fresh board reads it: this one has it from before.
    expect((await player()).profile).toBeNull();
    expect((await get<PlayerRow[]>('/players')).length).toBe(1);
  });

  it("adds up a player's market: listings, sales, purchases and fees", async () => {
    const { env, get, id } = await setUp();
    const bo = new TestClient(env);
    await bo.register('bob');
    const boId = (await get<PlayerRow[]>('/players')).find((r) => r.username === 'bob')!.id;
    const now = Date.now();
    const list = (lid: string, seller: string, count: number, remaining: number, more = {}) => {
      const l = { expires: now + 3_600_000, canceled: null as number | null, ...more };
      return env.DB.prepare(
        `INSERT INTO market_listings (id, seller_id, item, type, data, count, remaining, price, fee,
           created_at, expires_at, canceled_at)
         VALUES (?, ?, 'bandage', 'meds', ?, ?, ?, 100, 10, ?, ?, ?)`,
      )
        .bind(
          lid,
          seller,
          JSON.stringify({ item: 'bandage', count }),
          count,
          remaining,
          now,
          l.expires,
          l.canceled,
        )
        .run();
    };
    const sale = (
      sid: string,
      lid: string,
      seller: string,
      buyer: string,
      count: number,
      collected: number | null,
    ) =>
      env.DB.prepare(
        `INSERT INTO market_sales (id, listing_id, seller_id, buyer_id, count, total, sold_at, collected_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(sid, lid, seller, buyer, count, count * 100, now, collected)
        .run();
    await list('up', id, 3, 1);
    await list('gone', id, 2, 2, { canceled: now });
    await list('old', id, 1, 1, { expires: now - 1 });
    await list('bos', boId, 4, 3);
    await sale('s1', 'up', id, boId, 2, now);
    await sale('s2', 'bos', boId, id, 1, null);

    const m = await get<PlayerMarket>(`/players/${id}/market`);
    expect(m.ready).toBe(true);
    expect(m.stats).toMatchObject({
      listings: 3,
      up: 1,
      canceled: 1,
      expired: 1,
      soldOut: 0,
      itemsListed: 6,
      itemsSold: 2,
      fees: 30,
      earned: 200,
      waiting: 0,
      toReturn: 3,
      buyers: 1,
      purchases: 1,
      itemsBought: 1,
      spent: 100,
      sellers: 1,
    });
    expect(m.listings[0]).toMatchObject({ id: 'up', status: 'open', sold: 2, earned: 200 });
    expect(m.sold).toEqual([
      expect.objectContaining({ count: 2, other: { id: boId, username: 'bob' }, collected: true }),
    ]);
    expect(m.bought).toEqual([
      expect.objectContaining({ item: 'bandage', total: 100, collected: false }),
    ]);
    expect((await get<PlayerMarket>(`/players/${boId}/market`)).stats).toMatchObject({
      waiting: 100,
    });

    const o = await get<MarketOverview>('/market');
    expect(o).toMatchObject({
      ready: true,
      up: { listings: 2, items: 4, worth: 400, sellers: 2 },
      recent: { sales: 2, items: 3, traded: 300, fees: 40, listings: 4, sellers: 2, buyers: 2 },
      ever: { sales: 2, traded: 300, fees: 40, listings: 4 },
      waiting: 100,
      items: [{ item: 'bandage', sales: 2, count: 3, traded: 300 }],
    });
    expect(o.days.at(-1)).toMatchObject({ traded: 300, sales: 2, fees: 40 });
    expect(o.sellers[0]).toMatchObject({ id, traded: 200 });
    expect(o.feed).toHaveLength(2);
  });
});
