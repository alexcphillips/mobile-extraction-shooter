import { describe, expect, it } from 'vitest';
import { makeBoard } from './board';
import type { ContentStats, Economy, Engagement, PlayerRow } from './board-types';
import { CLIENT_ERRORS, errorKey } from './client-errors';
import { vendorDef } from './content';
import { TestClient } from './test/client';
import { testEnv } from './test/d1';

async function setUp() {
  const env = testEnv();
  const ana = new TestClient(env);
  await ana.register();
  const app = makeBoard({ db: env.DB, place: 'local', log: { add: () => {}, all: () => [] } });
  const get = async <T>(path: string) => (await app.request(path)).json() as Promise<T>;
  const [row] = await get<PlayerRow[]>('/players');
  return { env, ana, app, get, id: row!.id };
}

const events = (env: ReturnType<typeof testEnv>, kind: string) =>
  env.DB.prepare('SELECT ref, n FROM events WHERE kind = ? ORDER BY id')
    .bind(kind)
    .all<{ ref: string; n: number }>()
    .then((r) => r.results);

describe('what the board records', () => {
  it('records money, XP and quests as the profile changes, with why', async () => {
    const { env, ana, app, id } = await setUp();
    const start = await events(env, 'money');
    expect(start).toEqual([{ ref: 'start', n: expect.any(Number) }]);
    await ana.editProfile((p) => (p.xp = 20_000));
    await ana.finishQuestsBefore('case-notes');
    let me = await ana.ok('GET', '/profile');
    me = await ana.ok('POST', '/quests/case-notes/accept', { version: me.version });
    // The quests before it, set done in the database, are seen as changes too: only its own.
    expect((await events(env, 'quest')).filter((e) => e.ref === 'case-notes')).toEqual([
      { ref: 'case-notes', n: 1 },
    ]);
    await app.request(`/players/${id}/edit`, {
      method: 'POST',
      body: JSON.stringify({ version: me.version, edit: { type: 'money', add: 250 } }),
    });
    await app.request(`/players/${id}/edit`, {
      method: 'POST',
      body: JSON.stringify({ version: me.version + 1, edit: { type: 'xp', set: 4000 } }),
    });
    expect((await events(env, 'money')).at(-1)).toEqual({ ref: 'board', n: 250 });
    expect((await events(env, 'xp')).at(-1)).toEqual({ ref: 'board', n: 4000 });
  });

  it('notes the days played and how a raid ran', async () => {
    const { env, ana, get } = await setUp();
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'extracted',
      gear: started.profile.gear,
      seconds: 300,
      kills: 1,
      perf: { fps: 58.37, low: 24, frames: 9000, loadMs: 4200, device: 'phone', graphics: 'low' },
      net: { dropped: 5, held: 60, merged: 0, corrections: 12, pulled: 3, snaps: 1 },
    });
    const days = await env.DB.prepare('SELECT count(*) AS n FROM active_days').first<{
      n: number;
    }>();
    expect(days!.n).toBe(1);
    const e = await get<Engagement>('/engagement');
    expect(e.active).toEqual({ day: 1, week: 1, month: 1 });
    expect(e.days.at(-1)).toMatchObject({ players: 1, joined: 1, raids: 1, minutes: 5 });
    expect(e.funnel.slice(0, 3).map((f) => f.players)).toEqual([1, 1, 1]);
    expect(e.perf.maps).toEqual([
      {
        key: 'calder',
        device: 'phone',
        raids: 1,
        fps: 58.4,
        low: 24,
        loadMs: 4200,
        choppy: 1,
        // Over its 5 minutes: 3 m put right, 2 s held (60 ticks), 5 inputs dropped.
        pulled: 0.6,
        snapped: 1,
        stalled: 0.4,
        dropped: 1,
      },
    ]);
  });

  it('keeps a raid’s NetMarks that are well-formed, for raid-lag.mjs', async () => {
    const { env, ana } = await setUp();
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 60,
      kills: 0,
      net: {
        dropped: 5,
        held: 60,
        merged: 0,
        marks: [
          { at: 900, kind: 'stall', ticks: 40, amount: 12 },
          { at: 950, kind: 'pull', ticks: 9, amount: 1.23456 },
          { at: 960, kind: 'warp', ticks: 1, amount: 1 },
          { at: -1, kind: 'jump', ticks: 1, amount: 3 },
          'nonsense',
        ],
      },
    });
    const row = await env.DB.prepare(
      "SELECT json_extract(result, '$.net.marks') AS m FROM raids",
    ).first<{ m: string }>();
    expect(JSON.parse(row!.m)).toEqual([
      { at: 900, kind: 'stall', ticks: 40, amount: 12 },
      { at: 950, kind: 'pull', ticks: 9, amount: 1.23 },
    ]);
  });

  it('keeps a raid’s shots that are well-formed, and the phone’s own count, for raid-lag.mjs', async () => {
    const { env, ana } = await setUp();
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 60,
      kills: 0,
      net: { dropped: 0, held: 0, merged: 0, shown: 4, shownHits: 3, lostHits: 2 },
      shots: {
        fired: 3,
        hit: 1,
        capped: 1,
        stale: 1,
        last: [
          { at: 900, hit: 'character', target: 'scav', dist: 13.4567, back: 6, asked: 14 },
          { at: 903, hit: 'world', dist: 20, back: 6, asked: 6, stale: true, extra: 1 },
          { at: 906, hit: 'ghost', dist: 20, back: 6, asked: 6 },
          'nonsense',
        ],
      },
    });
    const row = await env.DB.prepare(
      "SELECT json_extract(result, '$.shots') AS s, json_extract(result, '$.net') AS n FROM raids",
    ).first<{ s: string; n: string }>();
    expect(JSON.parse(row!.s)).toEqual({
      fired: 3,
      hit: 1,
      capped: 1,
      stale: 1,
      last: [
        { at: 900, hit: 'character', target: 'scav', dist: 13.5, back: 6, asked: 14 },
        { at: 903, hit: 'world', dist: 20, back: 6, asked: 6, stale: true },
      ],
    });
    expect(JSON.parse(row!.n)).toMatchObject({ shown: 4, shownHits: 3, lostHits: 2 });
  });

  it('drops a raid’s perf that is out of bounds, and keeps the raid', async () => {
    const { ana, get } = await setUp();
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 60,
      kills: 0,
      perf: { fps: -1, device: 'toaster' },
    });
    expect((await get<Engagement>('/engagement')).perf.raids).toBe(0);
  });

  it('keeps errors from devices, grouped, and a flood only up to the limit', async () => {
    const { ana, get } = await setUp();
    const report = (n: number) =>
      ana.request('POST', '/errors', {
        message: `TypeError: x is undefined (${n})`,
        stack: `TypeError\n    at fire (https://game.test/assets/index-AB12CD34.js:1:${n})`,
        device: 'phone',
        version: 'index-AB12CD34',
        screen: 'raid:port',
      });
    for (let i = 0; i < CLIENT_ERRORS.perHour + 5; i++) expect((await report(i)).status).toBe(204);
    const e = await get<Engagement>('/engagement');
    expect(e.errors.reports).toBe(CLIENT_ERRORS.perHour);
    expect(e.errors.groups).toHaveLength(1);
    expect(e.errors.groups[0]).toMatchObject({ players: 1, phone: CLIENT_ERRORS.perHour });
    expect((await new TestClient(ana.env).request('POST', '/errors', {})).status).toBe(401);
  });

  it('groups an error the same across builds and lines', () => {
    expect(errorKey('a 1', 'x\n at f (https://g/assets/index-AAAAAA11.js:1:20)')).toBe(
      errorKey('a 2', 'x\n at f (https://g/assets/index-BBBBBB22.js:3:90)'),
    );
  });
});

describe('the Content and Economy pages', () => {
  it('counts quests, maps and the Hangar across players', async () => {
    const { ana, get } = await setUp();
    await ana.editProfile((p) => (p.xp = 20_000));
    await ana.finishQuestsBefore('case-notes');
    const me = await ana.ok('GET', '/profile');
    await ana.ok('POST', '/quests/case-notes/accept', { version: me.version });
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 120,
      kills: 2,
      detail: 'scav',
    });
    const s = await get<ContentStats>('/content-stats');
    expect(s.players).toBe(1);
    expect(s.quests.find((q) => q.id === 'case-notes')).toMatchObject({ active: 1 });
    expect(s.maps).toEqual([
      expect.objectContaining({ raid: 'calder', raids: 1, killed: 1, kills: 2, seconds: 120 }),
    ]);
    expect(s.maps[0]!.deaths).toEqual([{ detail: 'scav', n: 1 }]);
    const grid = s.hangar.find((h) => h.module === 'power-grid')!;
    expect(grid.levels[0]).toBe(1);
  });

  it('says where money came from and what items are held', async () => {
    const { get } = await setUp();
    const e = await get<Economy>('/economy');
    expect(e.ready).toBe(true);
    expect(e.reasons.map((r) => r.why)).toContain('start');
    expect(e.items.length).toBeGreaterThan(0);
    expect(e.items[0]).toMatchObject({ players: 1 });
    expect(e.held).toBeGreaterThanOrEqual(0);
  });

  it('puts raids on their map, with their spawn and what they were worth', async () => {
    const { env, ana, get } = await setUp();
    const started = await ana.ok('POST', '/raids', { raid: 'calder' });
    await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'killed',
      gear: started.profile.gear,
      seconds: 40,
      kills: 0,
      detail: 'scav',
      spawn: 'north-gate',
      at: [12.34, 1, -56.78],
    });
    const row = await env.DB.prepare('SELECT worth_in, worth_out, found_out FROM raids').first<{
      worth_in: number;
      worth_out: number;
      found_out: number;
    }>();
    expect(row!.worth_in).toBeGreaterThan(0);
    // Killed: only the vault comes out, nothing found.
    expect(row!.worth_out).toBeLessThan(row!.worth_in);
    expect(row!.found_out).toBe(0);
    const m = (await get<ContentStats>('/content-stats')).maps[0]!;
    expect(m.map).toBe('calder');
    expect(m.points).toEqual([{ x: 12.3, y: 1, z: -56.8, outcome: 'killed', seconds: 40 }]);
    expect(m.spawns).toEqual([{ spawn: 'north-gate', raids: 1, early: 1 }]);
    expect(m.value).toMatchObject({ raids: 1, extracted: null });
    expect(m.value.died).toBe(row!.worth_out - row!.worth_in);
  });

  it('keeps a death’s killing blow that is well-formed, and shows where it came from', async () => {
    const { env, ana, get } = await setUp();
    const end = async (death: unknown) => {
      const started = await ana.ok('POST', '/raids', { raid: 'calder' });
      await ana.ok('POST', `/raids/${started.raid!.id}/end`, {
        how: 'killed',
        gear: started.profile.gear,
        seconds: 40,
        kills: 0,
        at: [10, 0, 20],
        death,
      });
    };
    await end({ by: 'scav', from: [13.004, 1.5, 24], to: [10.126, 1.2, 20.3], extra: 1 });
    await end({ by: 'scav', from: [1, 2] });
    await end('nonsense');
    const rows = await env.DB.prepare(
      "SELECT json_extract(result, '$.death') AS d FROM raids ORDER BY started_at, rowid",
    ).all<{ d: string | null }>();
    expect(rows.results.map((r) => (r.d ? JSON.parse(r.d) : null))).toEqual([
      { by: 'scav', from: [13, 1.5, 24], to: [10.13, 1.2, 20.3] },
      null,
      null,
    ]);
    const m = (await get<ContentStats>('/content-stats')).maps[0]!;
    expect(m.points.filter((p) => p.from)).toEqual([
      {
        x: 10,
        y: 0,
        z: 20,
        outcome: 'killed',
        seconds: 40,
        by: 'scav',
        from: [13, 24],
        shot: true,
      },
    ]);
  });

  it('counts vendor offers bought and items sold, only when they go through', async () => {
    const { ana, get } = await setUp();
    const medic = vendorDef('medic')!;
    const bandage = medic.sells.findIndex((o) => o.item === 'bandage');
    await ana.setMoney(100_000);
    let me = await ana.ok('GET', '/profile');
    me = await ana.ok('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: bandage,
      times: 3,
    });
    // A stale retry buys nothing, and counts nothing.
    await ana.fails('POST', '/vendors/medic/buy', { version: me.version - 1, offer: bandage });
    const helmet = me.profile.gear.helmet!;
    await ana.ok('POST', '/vendors/sell', {
      version: me.version,
      from: [{ owner: { kind: 'self' }, slot: 'helmet', item: helmet.item }],
    });
    const e = await get<Economy>('/economy');
    expect(e.offers).toEqual([
      { vendor: 'medic', index: bandage, item: 'bandage', bought: 3, purchases: 1, players: 1 },
    ]);
    expect(e.sold).toContainEqual({ item: helmet.item, count: 1, players: 1 });
  });
});
