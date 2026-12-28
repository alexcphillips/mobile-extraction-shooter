import { describe, expect, it } from 'vitest';
import {
  BOARD_TOP,
  type BoardResponse,
  type EndRaidRequest,
  type MyRanksResponse,
  type Profile,
} from '@mes/shared';
import { loadItems } from './content';
import type { Env } from './env';
import { writeProfile } from './profiles';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';
import { profileWorth } from './worth';

const DAY = 86_400_000;

async function json<T>(client: TestClient, path: string): Promise<T> {
  const res = await client.request('GET', path);
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
  return res.json<T>();
}

/** Signed-in players on one database, by name, with their account ids. */
async function players(env: Env, ...names: string[]) {
  const out = new Map<string, { client: TestClient; id: string }>();
  for (const name of names) {
    const client = new TestClient(env);
    await client.register(name);
    const row = await env.DB.prepare('SELECT id FROM accounts WHERE username = ?')
      .bind(name)
      .first<{ id: string }>();
    out.set(name, { client, id: row!.id });
  }
  return out;
}

let nextRaid = 0;

interface Played {
  how: 'extracted' | 'killed' | 'mia' | 'wiped';
  /** Players killed outside the party. */
  players?: number;
  /** AI killed, by enemy type. */
  killed?: string[];
}

/**
 * Raids that ended at `at`, as the server writes an end: opened, then ended with an UPDATE
 * carrying the result, which is what the trigger counts.
 */
async function raids(env: Env, account: string, played: Played[], at: number) {
  for (const o of played) {
    const id = `seed-${nextRaid++}`;
    const killed = (o.killed ?? []).map((enemy) => ({ enemy }));
    const result = JSON.stringify({
      how: o.how,
      kills: killed.length + (o.players ?? 0),
      killed,
      players: o.players ?? 0,
    });
    await env.DB.prepare('INSERT INTO raids (id, account_id, raid, started_at) VALUES (?, ?, ?, ?)')
      .bind(id, account, 'calder', at - 600_000)
      .run();
    await env.DB.prepare('UPDATE raids SET ended_at = ?, outcome = ?, result = ? WHERE id = ?')
      .bind(at, o.how, result, id)
      .run();
  }
}

const times = (n: number, o: Played) => Array.from({ length: n }, () => o);

const board = (c: TestClient, id: string, q = '') =>
  json<BoardResponse>(c, `/leaderboards/${id}${q}`);

async function profileOf(env: Env, id: string) {
  const r = await env.DB.prepare('SELECT version, data, worth FROM profiles WHERE account_id = ?')
    .bind(id)
    .first<{ version: number; data: string; worth: number | null }>();
  return { version: r!.version, profile: JSON.parse(r!.data) as Profile, worth: r!.worth };
}

describe('leaderboards', () => {
  it('ranks player kills best first, ties sharing a rank, and lists no one with none', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bob', 'cyd', 'dee', 'eve');
    const now = Date.now();
    await raids(env, p.get('ana')!.id, times(3, { how: 'extracted', players: 1 }), now);
    await raids(env, p.get('bob')!.id, times(2, { how: 'killed', players: 1 }), now);
    await raids(env, p.get('cyd')!.id, times(1, { how: 'extracted', players: 2 }), now);
    await raids(env, p.get('dee')!.id, times(3, { how: 'extracted', players: 1 }), now);
    // AI kills aren't player kills.
    await raids(env, p.get('eve')!.id, times(4, { how: 'extracted', killed: ['scav'] }), now);

    const kills = await board(p.get('eve')!.client, 'kills');
    expect(kills.rows.map((r) => [r.rank, r.username, r.value, r.raids])).toEqual([
      [1, 'ana', 3, 3],
      [1, 'dee', 3, 3],
      [3, 'bob', 2, 2],
      [3, 'cyd', 2, 1],
    ]);
    expect(kills.listed).toBe(4);
    expect(kills.you).toEqual({ listed: false, raids: 4, minRaids: 0 });
  });

  it('counts AI PMCs with players as PMC kills, from raids before the change too', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bob');
    const now = Date.now();
    await raids(
      env,
      p.get('ana')!.id,
      [{ how: 'extracted', players: 1, killed: ['pmc', 'pmc', 'scav'] }],
      now,
    );
    await raids(env, p.get('bob')!.id, [{ how: 'killed', killed: ['pmc'] }], now);
    const kills = await board(p.get('bob')!.client, 'kills');
    expect(kills.rows.map((r) => [r.rank, r.username, r.value])).toEqual([
      [1, 'ana', 3],
      [2, 'bob', 1],
    ]);
    expect(kills.you).toMatchObject({ listed: true, row: { rank: 2, value: 1 } });
  });

  it('ranks money as it stands now, dropping you as you spend, over all time', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bob', 'cyd');
    const now = Date.now();
    // Cyd hasn't played a raid: not listed until one.
    for (const name of ['ana', 'bob'])
      await raids(env, p.get(name)!.id, [{ how: 'extracted' }], now - 40 * DAY);
    const items = loadItems();
    const ana = await profileOf(env, p.get('ana')!.id);
    const bob = await profileOf(env, p.get('bob')!.id);
    // Ana richer than Bob (their raids were long ago).
    await writeProfile(
      env.DB,
      p.get('ana')!.id,
      ana.version,
      { ...ana.profile, money: 50_000 },
      'cheat',
    ).run();
    await writeProfile(
      env.DB,
      p.get('bob')!.id,
      bob.version,
      { ...bob.profile, money: 20_000 },
      'cheat',
    ).run();
    const before = await board(p.get('ana')!.client, 'money');
    expect(before.rows.map((r) => [r.rank, r.username])).toEqual([
      [1, 'ana'],
      [2, 'bob'],
    ]);
    expect(before.rows[0]!.value).toBe(profileWorth(items, { ...ana.profile, money: 50_000 }));
    expect(before.you).toMatchObject({ listed: true, row: { rank: 1, raids: 1 } });

    // Ana spends: she drops below Bob.
    const spent = await profileOf(env, p.get('ana')!.id);
    await writeProfile(
      env.DB,
      p.get('ana')!.id,
      spent.version,
      { ...spent.profile, money: 0 },
      'vendor-buy',
    ).run();
    const after = await board(p.get('cyd')!.client, 'money');
    expect(after.rows.map((r) => r.username)).toEqual(['bob', 'ana']);
    expect(after.you).toEqual({ listed: false, raids: 0, minRaids: 1 });
  });

  it("works out a worth a write didn't set, so money is never stale", async () => {
    const env = testEnv();
    const p = await players(env, 'ana');
    const id = p.get('ana')!.id;
    await raids(env, id, [{ how: 'extracted' }], Date.now());
    const a = await profileOf(env, id);
    await writeProfile(env.DB, id, a.version, { ...a.profile, money: 1000 }, 'cheat').run();
    // A write that doesn't set worth (the market, a wipe, the admin board) clears it.
    const b = await profileOf(env, id);
    await env.DB.prepare('UPDATE profiles SET version = version + 1, data = ? WHERE account_id = ?')
      .bind(JSON.stringify({ ...b.profile, money: 9000 }), id)
      .run();
    expect((await profileOf(env, id)).worth).toBeNull();
    const m = await board(p.get('ana')!.client, 'money');
    const want = profileWorth(loadItems(), { ...b.profile, money: 9000 });
    expect(m.rows[0]!.value).toBe(want);
    expect((await profileOf(env, id)).worth).toBe(want);
  });

  it('ranks boss kills, all bosses and one tab per boss, never their guards', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bob');
    const now = Date.now();
    await raids(
      env,
      p.get('ana')!.id,
      [{ how: 'extracted', killed: ['captain', 'ship-crew', 'ship-crew'] }],
      now,
    );
    await raids(env, p.get('bob')!.id, [{ how: 'killed', killed: ['jug', 'scav'] }], now);
    await raids(env, p.get('bob')!.id, [{ how: 'extracted', killed: ['jug'] }], now);
    const c = p.get('ana')!.client;
    const all = await board(c, 'bosses');
    expect(all.tabs?.map((t) => t.id)).toEqual(['all', 'captain', 'jug', 'marshal']);
    expect(all.tab).toBe('all');
    expect(all.rows.map((r) => [r.username, r.value])).toEqual([
      ['bob', 2],
      ['ana', 1],
    ]);
    const captain = await board(c, 'bosses', '?tab=captain');
    expect(captain.rows.map((r) => [r.username, r.value])).toEqual([['ana', 1]]);
    expect((await c.fails('GET', '/leaderboards/bosses?tab=ship-crew')).error).toBe('bad-request');
  });

  it('sends the top rows and pins your own below them', async () => {
    const env = testEnv();
    const names = Array.from({ length: BOARD_TOP + 2 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const p = await players(env, ...names);
    const now = Date.now();
    for (const [i, name] of names.entries())
      await raids(env, p.get(name)!.id, [{ how: 'extracted', players: names.length - i }], now);
    const last = names.at(-1)!;
    const b = await board(p.get(last)!.client, 'kills');
    expect(b.rows).toHaveLength(BOARD_TOP);
    expect(b.listed).toBe(names.length);
    expect(b.rows.some((r) => r.username === last)).toBe(false);
    expect(b.you).toMatchObject({ listed: true, row: { rank: names.length, username: last } });
  });

  it('narrows to you and your friends', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bob', 'cyd');
    const now = Date.now();
    for (const name of ['ana', 'bob', 'cyd'])
      await raids(env, p.get(name)!.id, [{ how: 'extracted', players: 1 }], now);
    const ana = p.get('ana')!.client;
    await ana.request('POST', '/friends/requests', { username: 'bob' });
    const bob = p.get('bob')!.client;
    const req = (await json<{ incoming: { id: string }[] }>(bob, '/friends')).incoming[0]!;
    await bob.request('POST', `/friends/requests/${req.id}/accept`);
    const b = await board(ana, 'kills', '?scope=friends');
    expect(b.rows.map((r) => r.username)).toEqual(['ana', 'bob']);
    expect(b.listed).toBe(2);
  });

  it('ranks every board over all time, filing a raid under all time alone', async () => {
    const env = testEnv();
    const p = await players(env, 'ana');
    const now = Date.now();
    const one: Played[] = [{ how: 'extracted', players: 1, killed: ['jug'] }];
    // Today, and long ago: both count.
    await raids(env, p.get('ana')!.id, one, now);
    await raids(env, p.get('ana')!.id, one, now - 400 * DAY);
    const c = p.get('ana')!.client;
    for (const id of ['kills', 'bosses']) expect((await board(c, id)).rows[0]?.value).toBe(2);
    for (const table of ['board_stats', 'enemy_kills']) {
      const other = await env.DB.prepare(`SELECT 1 FROM ${table} WHERE period <> 'all'`).first();
      expect(other, table).toBeNull();
    }
  });

  it("doesn't count a wipe's close of an open raid", async () => {
    const env = testEnv();
    const p = await players(env, 'ana');
    await raids(env, p.get('ana')!.id, [{ how: 'wiped', players: 1, killed: ['jug'] }], Date.now());
    for (const table of ['board_stats', 'enemy_kills']) {
      const rows = await env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).first<{
        n: number;
      }>();
      expect(rows!.n, table).toBe(0);
    }
  });

  it('counts a raid the raid server ended, and ranks you on every board at once', async () => {
    const env = testEnv();
    const p = await players(env, 'ana');
    const c = p.get('ana')!.client;
    const { raid, profile } = await c.ok('POST', '/raids', { raid: 'calder' });
    const end: EndRaidRequest = {
      how: 'extracted',
      gear: profile.gear,
      seconds: 300,
      kills: 2,
      killed: [{ enemy: 'captain' }],
      players: 1,
    };
    await c.ok('POST', `/raids/${raid!.id}/end`, end);
    const mine = await json<MyRanksResponse>(c, '/leaderboards');
    expect(mine.ranks.kills).toMatchObject({ listed: true, row: { rank: 1, value: 1 } });
    expect(mine.ranks.bosses).toMatchObject({ listed: true, row: { rank: 1, value: 1 } });
    expect(mine.ranks.money).toMatchObject({ listed: true, row: { rank: 1 } });
    // Someone with no raids sees nothing for boards nobody else is on; money needs a raid.
    const other = (await players(env, 'bob')).get('bob')!.client;
    const theirs = await json<MyRanksResponse>(other, '/leaderboards');
    expect(theirs.ranks.kills).toEqual({ listed: false, raids: 0, minRaids: 0 });
    expect(theirs.ranks.money).toEqual({ listed: false, raids: 0, minRaids: 1 });
  });

  it('never lists a tester account, on any board or among friends', async () => {
    const env = testEnv();
    const p = await players(env, 'ana', 'bot1');
    const now = Date.now();
    await raids(env, p.get('ana')!.id, times(1, { how: 'extracted', players: 1 }), now);
    await raids(env, p.get('bot1')!.id, times(5, { how: 'extracted', players: 2 }), now);
    await env.DB.prepare("UPDATE accounts SET tester = 1 WHERE username = 'bot1'").run();

    const kills = await board(p.get('ana')!.client, 'kills');
    expect(kills.rows.map((r) => r.username)).toEqual(['ana']);
    expect(kills.listed).toBe(1);
    const money = await board(p.get('ana')!.client, 'money');
    expect(money.rows.map((r) => r.username)).toEqual(['ana']);
  });

  it('refuses players killed beyond the kills', async () => {
    const env = testEnv();
    const c = (await players(env, 'ana')).get('ana')!.client;
    const { raid, profile } = await c.ok('POST', '/raids', { raid: 'calder' });
    const end = { how: 'extracted', gear: profile.gear, seconds: 300, kills: 1, players: 2 };
    expect((await c.fails('POST', `/raids/${raid!.id}/end`, end)).error).toBe('bad-request');
  });

  it('refuses an unknown board or scope', async () => {
    const env = testEnv();
    const c = (await players(env, 'ana')).get('ana')!.client;
    expect((await c.fails('GET', '/leaderboards/richest')).error).toBe('not-found');
    expect((await c.fails('GET', '/leaderboards?scope=world')).error).toBe('bad-request');
    expect((await new TestClient(env).fails('GET', '/leaderboards')).status).toBe(401);
  });
});
