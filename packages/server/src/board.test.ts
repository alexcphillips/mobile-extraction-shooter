import { describe, expect, it } from 'vitest';
import { GEAR_SLOTS } from '@mes/shared';
import { makeBoard, type LogRecord } from './board';
import type { Edit, LogEntry, Maps, PlayerDetail, PlayerRow } from './board-types';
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
    const started = await ana.ok('POST', '/raids', { raid: 'port' });
    expect((await player()).row).toMatchObject({ doing: 'raid', raid: { raid: 'port' } });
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

    const slot = GEAR_SLOTS.find((s) => s !== 'knife' && before.gear[s])!;
    const worn = { in: slot, path: [] };
    expect((await edit({ type: 'take', at: worn, item: 'wrong' })).message).toMatch(/any more/);
    expect((await edit({ type: 'take', at: worn, item: before.gear[slot]!.item })).ok).toBe(true);
    expect((await ana.ok('GET', '/profile')).profile.gear[slot]).toBeNull();
    expect((await edit({ type: 'take', at: { in: 'knife', path: [] }, item: 'knife' })).ok).toBe(
      false,
    );
  });

  it('refuses a change to a profile that has changed since', async () => {
    const { edit } = await setUp();
    expect((await edit({ type: 'money', add: 1 })).ok).toBe(true);
    expect((await edit({ type: 'money', add: 1 }, 1)).message).toMatch(/just now/);
  });

  it("leaves gear and spent money alone in a raid, and won't spoil its result", async () => {
    const { ana, edit, player, post } = await setUp();
    const given = await edit({ type: 'money', add: 100 });
    const started = await ana.ok('POST', '/raids', { raid: 'port' });
    const gear = started.profile.gear;
    const slot = GEAR_SLOTS.find((s) => s !== 'knife' && gear[s])!;
    const take: Edit = { type: 'take', at: { in: slot, path: [] }, item: gear[slot]!.item };
    expect((await edit(take)).message).toMatch(/in a raid/);
    expect((await edit({ type: 'money', add: -1 })).message).toMatch(/in a raid/);
    expect((await edit({ type: 'hangar', module: 'power-grid', level: 1 })).ok).toBe(false);
    expect((await post(`/undo/${given.entry!.id}`)).ok).toBe(false);
    expect((await edit({ type: 'money', add: 7 })).ok).toBe(true);
    const after = await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'extracted',
      gear,
      seconds: 300,
      kills: 0,
    });
    expect(after.profile.money).toBe(started.profile.money + 7);
    await ana.ok('POST', '/raids', { raid: 'port' });
    expect((await edit({ type: 'closeRaid' })).ok).toBe(true);
    expect((await player()).row.raid).toBeNull();
  });

  it('sets progress, resets a player and signs them out', async () => {
    const { ana, edit, player } = await setUp();
    expect((await edit({ type: 'xp', set: 5000 })).ok).toBe(true);
    expect((await edit({ type: 'hangar', module: 'stash', level: 1 })).ok).toBe(true);
    expect((await edit({ type: 'hangar', module: 'stash', level: 0 })).ok).toBe(false);
    expect((await edit({ type: 'rep', vendor: 'medic', rep: 2 })).ok).toBe(true);
    expect((await edit({ type: 'quest', quest: 'field-dressing', state: 'done' })).ok).toBe(true);
    const p = await ana.ok('GET', '/profile');
    expect(p.profile).toMatchObject({ xp: 5000, vendors: { medic: { rep: 2 } } });
    expect(p.profile.stash).toHaveLength(2);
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
    expect(maps.find((m) => m.id === 'port')).toMatchObject({ open: true, switched: false });
    expect((await post('/maps/port', { open: false })).ok).toBe(true);
    expect((await ana.fails('POST', '/raids', { raid: 'port' })).error).toBe('raid-closed');
    const menu = await ana.request('POST', '/presence', { device: 'pc' });
    expect((await menu.json<{ closedRaids: string[] }>()).closedRaids).toContain('port');
    expect((await post('/maps/port', { open: true })).ok).toBe(true);
    await ana.ok('POST', '/raids', { raid: 'port' });
    expect((await post('/maps/tutorial', { open: false })).ok).toBe(false);
  });

  it('survives a profile it cannot read', async () => {
    const { ana, get, player } = await setUp();
    await ana.editProfile((p) => ((p as { gear: unknown }).gear = 'nonsense'));
    // The version stays, so a fresh board reads it: this one has it from before.
    expect((await player()).profile).toBeNull();
    expect((await get<PlayerRow[]>('/players')).length).toBe(1);
  });
});
