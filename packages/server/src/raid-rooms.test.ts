import { describe, expect, it } from 'vitest';
import type { RaidJoiner } from '@mes/shared';
import { app } from './index';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

/** A raid namespace that records what it was asked, and lets everyone in. */
function fakeRaids() {
  const admitted: { room: string; joiner: RaidJoiner; setup: unknown }[] = [];
  const forwarded: { room: string; account: string | null }[] = [];
  const ns = {
    idFromName: (name: string) => name,
    get: (room: string) => ({
      admit: async (joiner: RaidJoiner, setup: unknown) => {
        admitted.push({ room, joiner, setup });
        return null;
      },
      fetch: async (req: Request) => {
        forwarded.push({ room, account: req.headers.get('X-Mes-Account') });
        return new Response('socket', { status: 200 });
      },
    }),
  } as unknown as DurableObjectNamespace;
  return { ns, admitted, forwarded };
}

async function socket(client: TestClient, room: string, account?: string) {
  const headers: Record<string, string> = { Upgrade: 'websocket', cookie: client.cookie };
  // A client can't say who it is: the API sets the account itself.
  if (account) headers['X-Mes-Account'] = account;
  return app.request(`http://localhost/api/raid-room/${room}`, { headers }, client.env);
}

describe('raid rooms', () => {
  it('admits a lone player to their own raid with their gear from the database', async () => {
    const raids = fakeRaids();
    const client = new TestClient(testEnv(raids.ns));
    await client.register();
    expect((await socket(client, 'solo:nope')).status).toBe(422);
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'port' });
    expect((await socket(client, 'solo:someone-else')).status).toBe(404);
    const res = await socket(client, `solo:${raid!.id}`, 'forged');
    expect(res.status).toBe(200);
    const [a] = raids.admitted;
    expect(a!.room).toBe(`solo:${raid!.id}`);
    expect(a!.joiner.gear).toEqual(profile.gear);
    expect(a!.joiner.objectives?.balance).toBe(profile.money);
    expect(a!.setup).toMatchObject({ raid: 'port', map: 'port', expected: 1 });
    expect(raids.forwarded[0]!.account).toBe(a!.joiner.account);
    expect(raids.forwarded[0]!.account).not.toBe('forged');
  });

  it('refuses a party room the player is not in, and anything but a socket', async () => {
    const raids = fakeRaids();
    const client = new TestClient(testEnv(raids.ns));
    await client.register();
    await client.ok('POST', '/raids', { raid: 'port' });
    expect((await socket(client, 'party:whatever')).status).toBe(404);
    expect((await client.request('GET', '/raid-room/party:whatever')).status).toBe(400);
    expect(raids.admitted).toEqual([]);
  });
});
