import { describe, expect, it } from 'vitest';
import {
  RECORD_PAGE,
  RECORD_PUBLIC_AFTER,
  addItem,
  createItem,
  sellPrice,
  type RecordRaidsResponse,
  type RecordStats,
} from '@mes/shared';
import { loadItems } from './content';
import type { Env } from './env';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

async function json<T>(client: TestClient, path: string): Promise<T> {
  const res = await client.request('GET', path);
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
  return res.json<T>();
}

async function player(env: Env, name: string) {
  const client = new TestClient(env);
  await client.register(name);
  const row = await env.DB.prepare('SELECT id FROM accounts WHERE username = ?')
    .bind(name)
    .first<{ id: string }>();
  return { client, id: row!.id };
}

let next = 0;

interface Played {
  how: 'extracted' | 'killed' | 'mia' | 'wiped';
  /** Leave the result out, as the server's own missing-in-action close does. */
  noResult?: true;
  players?: number;
  playerHeads?: number;
  /** AI killed: enemy ids, `!` after one for a headshot. */
  killed?: string[];
  seconds?: number;
  detail?: string;
  /** worth_in, worth_out and gained; left out, a raid from before values. */
  value?: [number, number, number];
}

/** A raid opened at `at` and ended a minute later, as the server writes them. */
async function raid(env: Env, account: string, o: Played, at: number) {
  const id = `r-${next++}`;
  const killed = (o.killed ?? []).map((k) =>
    k.endsWith('!') ? { enemy: k.slice(0, -1), head: true } : { enemy: k },
  );
  const result = JSON.stringify({
    how: o.how,
    kills: killed.length + (o.players ?? 0),
    killed,
    players: o.players ?? 0,
    ...(o.playerHeads !== undefined ? { playerHeads: o.playerHeads } : {}),
    seconds: o.seconds ?? 60,
    ...(o.detail ? { detail: o.detail } : {}),
  });
  await env.DB.prepare(
    'INSERT INTO raids (id, account_id, raid, started_at, worth_in) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, account, 'calder', at, o.value?.[0] ?? null)
    .run();
  await env.DB.prepare(
    'UPDATE raids SET ended_at = ?, outcome = ?, result = ?, worth_out = ?, gained = ? WHERE id = ?',
  )
    .bind(
      at + 60_000,
      o.how,
      o.noResult ? null : result,
      o.value?.[1] ?? null,
      o.value?.[2] ?? null,
      id,
    )
    .run();
}

describe('the profile record', () => {
  it('totals the raids played, PMC kills, headshots and value; a wipe and others not counted', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const bob = await player(env, 'bob');
    const t = Date.now() - 10 * 3_600_000;
    // In 10,000, out with all of it and 4,000 found: nothing lost.
    await raid(
      env,
      ana.id,
      {
        how: 'extracted',
        players: 2,
        playerHeads: 1,
        killed: ['pmc!', 'scav'],
        seconds: 600,
        value: [10_000, 14_000, 4_000],
      },
      t,
    );
    // Killed: in 8,000, the vault's 500 kept.
    await raid(
      env,
      ana.id,
      { how: 'killed', killed: ['scav!'], seconds: 300, detail: 'bob', value: [8_000, 500, 0] },
      t + 1,
    );
    // From before values and the head count: no value, its player kill not in the headshot share.
    await raid(env, ana.id, { how: 'extracted', players: 1, seconds: 100 }, t + 2);
    await raid(env, ana.id, { how: 'mia', noResult: true, value: [1_000, 0, 0] }, t + 3);
    await raid(env, ana.id, { how: 'wiped', players: 9 }, t + 4);
    await raid(env, bob.id, { how: 'extracted', players: 5 }, t);

    const s = await json<RecordStats>(ana.client, '/record');
    expect(s).toEqual({
      username: 'ana',
      xp: 0,
      raids: 4,
      extracted: 2,
      killed: 1,
      mia: 1,
      seconds: 1000,
      pmcKills: 4,
      // AI: pmc, scav, scav; players: the 2 with heads recorded.
      shotKills: 5,
      headshots: 3,
      found: 4_000,
      lost: 7_500 + 1_000,
      unvalued: 1,
    });
  });

  it('lists your raids newest first, a page at a time', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const t = Date.now() - 1_000 * 3_600_000;
    for (let i = 0; i < RECORD_PAGE + 2; i++)
      await raid(
        env,
        ana.id,
        { how: 'extracted', killed: ['pmc'], players: 1, detail: 'Pier', value: [0, i, i] },
        t + i * 3_600_000,
      );
    await raid(env, ana.id, { how: 'wiped' }, t + 999 * 3_600_000);

    const first = await json<RecordRaidsResponse>(ana.client, '/record/raids');
    expect(first.raids).toHaveLength(RECORD_PAGE);
    expect(first.raids[0]).toMatchObject({
      map: 'Calder',
      outcome: 'extracted',
      detail: 'Pier',
      pmcKills: 2,
      found: RECORD_PAGE + 1,
    });
    const second = await json<RecordRaidsResponse>(
      ana.client,
      `/record/raids?before=${first.next}`,
    );
    expect(second.raids.map((r) => r.found)).toEqual([1, 0]);
    expect(second.next).toBeUndefined();

    // a raid on a map since deleted keeps its name
    await env.DB.prepare("UPDATE raids SET raid = 'port' WHERE account_id = ?").bind(ana.id).run();
    const old = await json<RecordRaidsResponse>(ana.client, '/record/raids');
    expect(old.raids[0]!.map).toBe('Port Sterling');
  });

  it('records what a raid ended by the server brought out new, not what went in found', async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const items = loadItems();
    const started = await ana.client.ok('POST', '/raids', { raid: 'calder' });
    const gear = structuredClone(started.profile.gear);
    const med = { ...createItem(items, 'bandage'), found: true as const };
    expect(addItem(items, gear.vault!, med)).toBe(0);
    await ana.client.ok('POST', `/raids/${started.raid!.id}/end`, {
      how: 'extracted',
      gear,
      seconds: 40,
      kills: 0,
      detail: 'Pier',
    });
    const { raids } = await json<RecordRaidsResponse>(ana.client, '/record/raids');
    expect(raids).toMatchObject([
      { outcome: 'extracted', found: sellPrice(items, med), seconds: 40 },
    ]);
    const s = await json<RecordStats>(ana.client, '/record');
    expect(s).toMatchObject({ raids: 1, extracted: 1, found: sellPrice(items, med), unvalued: 0 });
  });

  it("shows another player's record without the last raids, and by day only", async () => {
    const env = testEnv();
    const ana = await player(env, 'ana');
    const bob = await player(env, 'bob');
    const old = Date.UTC(2026, 11, 10, 21, 7);
    await raid(env, ana.id, { how: 'extracted', players: 1, detail: 'Pier' }, old);
    // Ended just now: Ana sees it, Bob doesn't, so he can't tell she's online.
    await raid(env, ana.id, { how: 'killed', players: 2 }, Date.now() - 120_000);

    const mine = await json<RecordStats>(ana.client, '/record');
    expect(mine).toMatchObject({ username: 'ana', raids: 2, pmcKills: 3 });
    const hers = await json<RecordStats>(bob.client, `/record?account=${ana.id}`);
    expect(hers).toMatchObject({ username: 'ana', raids: 1, pmcKills: 1 });

    const own = await json<RecordRaidsResponse>(ana.client, '/record/raids');
    expect(own.dayOnly).toBeUndefined();
    expect(own.raids.map((r) => r.endedAt)).toEqual([expect.any(Number), old + 60_000]);
    const seen = await json<RecordRaidsResponse>(bob.client, `/record/raids?account=${ana.id}`);
    expect(seen.dayOnly).toBe(true);
    expect(seen.raids).toHaveLength(1);
    // Noon UTC of the day it ended: no time of day.
    expect(seen.raids[0]!.endedAt).toBe(Date.UTC(2026, 11, 10, 12));
    expect(Date.now() - RECORD_PUBLIC_AFTER).toBeGreaterThan(old);

    const none = await ana.client.request('GET', '/record?account=nobody');
    expect(none.status).toBe(404);
  });
});
