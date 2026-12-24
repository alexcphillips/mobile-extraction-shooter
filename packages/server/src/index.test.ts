import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION, type HelloResponse } from '@mes/shared';
import { PUBLIC, app } from './index';
import { testEnv } from './test/d1';

describe('GET /api/hello', () => {
  it('responds with the protocol version', async () => {
    const res = await app.request('/api/hello');
    expect(res.status).toBe(200);
    const body = await res.json<HelloResponse>();
    expect(body.protocolVersion).toBe(PROTOCOL_VERSION);
  });

  it('404s unknown API routes', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
  });
});

describe('sign-in by default', () => {
  /** Every route the app serves, a path parameter filled in. */
  const routes = app.routes
    .filter((r) => r.method !== 'ALL')
    .map((r) => ({ method: r.method, path: r.path.replace(/:[^/]+/g, 'x') }));
  const call = (env: object, r: { method: string; path: string }) =>
    app.request(
      r.path,
      {
        method: r.method,
        ...(r.method === 'GET'
          ? {}
          : { body: '{}', headers: { 'Content-Type': 'application/json' } }),
      },
      env,
    );

  it('refuses every route but the public ones signed out, before it does anything', async () => {
    const env = { ...testEnv(), ADMIN: '1' };
    const guarded = routes.filter((r) => !PUBLIC.has(`${r.method} ${r.path}`));
    // The walk is over the real table: the routes that matter are in it.
    for (const path of ['/api/profile', '/api/market', '/api/admin/give', '/api/raid-queue'])
      expect(guarded.some((r) => r.path === path)).toBe(true);
    for (const r of guarded) {
      const res = await call(env, r);
      expect([r.method, r.path, res.status]).toEqual([r.method, r.path, 401]);
      expect(((await res.json()) as { error: string }).error).toBe('signed-out');
    }
  });

  it('names only routes that exist as public', () => {
    const served = new Set(routes.map((r) => `${r.method} ${r.path}`));
    for (const p of PUBLIC) expect(served.has(p)).toBe(true);
  });

  it('answers not-found for admin routes off the dev server, signed out or not', async () => {
    const env = testEnv();
    for (const r of routes.filter((x) => x.path.startsWith('/api/admin/')))
      expect((await call(env, r)).status).toBe(404);
  });
});
