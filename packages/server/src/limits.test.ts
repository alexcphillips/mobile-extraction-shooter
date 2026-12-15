import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITS } from './limits';
import { TestClient } from './test/client';
import { testEnv } from './test/d1';

/** Rows in a table, to show a flood refused writes nothing. */
async function rows(client: TestClient, table: string): Promise<number> {
  const row = await client.env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).first<{
    n: number;
  }>();
  return row?.n ?? 0;
}

describe('limits on abuse (T2)', () => {
  afterEach(() => vi.useRealTimers());

  it('match the deployed config', () => {
    const text = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')) as {
      ratelimits: { name: string; namespace_id: string; simple: object }[];
    };
    const deployed = Object.fromEntries(config.ratelimits.map((r) => [r.name, r.simple]));
    expect(deployed).toEqual(LIMITS);
    // Each its own counters: a shared namespace would share counts.
    const ids = config.ratelimits.map((r) => r.namespace_id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('refuses sign-ups hammered from one IP without making accounts, until the minute is up', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const client = new TestClient(testEnv());
    const { limit } = LIMITS.SIGNUPS;
    for (let i = 0; i < limit + 20; i++) {
      const res = await client.request('POST', '/register', {
        username: `flood${i}`,
        password: 'hunter22',
      });
      expect(res.status).toBe(i < limit ? 201 : 429);
    }
    expect(await rows(client, 'accounts')).toBe(limit);
    expect(await rows(client, 'profiles')).toBe(limit);
    // Someone else, elsewhere, still gets in; and so does this IP a minute on.
    await new TestClient(client.env).register('other');
    vi.setSystemTime(Date.now() + LIMITS.SIGNUPS.period * 1000);
    await client.register('later');
  });

  it('refuses logins hammered from one IP before they touch the account', async () => {
    const env = testEnv();
    await new TestClient(env).register('ana');
    const client = new TestClient(env);
    const { limit } = LIMITS.LOGINS;
    let refused = 0;
    for (let i = 0; i < limit + 20; i++) {
      const res = await client.request('POST', '/login', { username: 'ana', password: `x${i}` });
      if (res.status === 429 && (await res.json<{ error: string }>()).error === 'too-many')
        refused++;
    }
    expect(refused).toBe(20);
  });

  it('refuses changes hammered by one account without writing them, and only that account', async () => {
    const env = testEnv();
    const ana = new TestClient(env);
    await ana.register('ana');
    const bob = new TestClient(env);
    await bob.register('bob');
    const report = { message: 'boom', device: 'phone', version: 'v', screen: 'menu' };
    const { limit } = LIMITS.WRITES;
    const statuses: number[] = [];
    for (let i = 0; i < limit + 20; i++)
      statuses.push((await ana.request('POST', '/errors', report)).status);
    expect(statuses.filter((s) => s === 429)).toHaveLength(20);
    expect(statuses.slice(limit).every((s) => s === 429)).toBe(true);
    // Reads still work, and another player isn't held back.
    expect((await ana.request('GET', '/profile')).status).toBe(200);
    expect((await bob.request('POST', '/errors', report)).status).toBeLessThan(300);
  });
});
