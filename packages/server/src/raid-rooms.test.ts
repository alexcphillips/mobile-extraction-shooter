import { describe, expect, it } from 'vitest';
import type { FriendsResponse, PartyResponse, RaidJoiner } from '@mes/shared';
import { app } from './index';
import { endFromServer } from './raids';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

/** A raid namespace that records what it was asked, and lets in whoever's in `matched`. */
function fakeRaids(matched: Set<string>) {
  const admitted: { room: string; joiner: RaidJoiner; raid: string }[] = [];
  const forwarded: { room: string; account: string | null; watch: string | null }[] = [];
  /** The build each forwarded socket named (X-Mes-Build), in the same order. */
  const builds: (string | null)[] = [];
  const ns = {
    idFromName: (name: string) => name,
    get: (room: string) => ({
      admit: async (joiner: RaidJoiner, raid: string) => {
        if (!matched.has(joiner.account)) return 'not-yours';
        admitted.push({ room, joiner, raid });
        return null;
      },
      fetch: async (req: Request) => {
        forwarded.push({
          room,
          account: req.headers.get('X-Mes-Account'),
          watch: req.headers.get('X-Mes-Watch'),
        });
        builds.push(req.headers.get('X-Mes-Build'));
        return new Response('socket', { status: 200 });
      },
    }),
  } as unknown as DurableObjectNamespace;
  return { ns, admitted, forwarded, builds };
}

/** A queue namespace that records who was sent to which queue, and with what. */
function fakeQueues() {
  const queued: { queue: string; headers: Record<string, string | null> }[] = [];
  const ns = {
    idFromName: (name: string) => name,
    get: (queue: string) => ({
      fetch: async (req: Request) => {
        const h = (k: string) => req.headers.get(k);
        queued.push({
          queue,
          headers: {
            account: h('X-Mes-Account'),
            group: h('X-Mes-Group'),
            size: h('X-Mes-Size'),
            setup: h('X-Mes-Queue'),
          },
        });
        return new Response('socket', { status: 200 });
      },
    }),
  } as unknown as DurableObjectNamespace;
  return { ns, queued };
}

async function socket(client: TestClient, path: string, account?: string) {
  const headers: Record<string, string> = { Upgrade: 'websocket', cookie: client.cookie };
  // A client can't say who it is, or that it's watching: the API sets every X-Mes header.
  if (account) headers['X-Mes-Account'] = account;
  if (account) headers['X-Mes-Watch'] = JSON.stringify({ target: account, party: [] });
  return app.request(`http://localhost/api/${path}`, { headers }, client.env);
}

/** The only account in a test's database. */
const onlyAccount = async (c: TestClient): Promise<string> =>
  (await c.env.DB.prepare('SELECT id FROM accounts').first<{ id: string }>())!.id;

describe('the raid queue', () => {
  it('queues a lone player alone, as themselves, with the raid and its spawns', async () => {
    const queues = fakeQueues();
    const client = new TestClient(testEnv(undefined, queues.ns));
    await client.register();
    expect((await socket(client, 'raid-queue')).status).toBe(422);
    const { raid } = await client.ok('POST', '/raids', { raid: 'calder' });
    expect((await socket(client, 'raid-queue', 'forged')).status).toBe(200);
    const [q] = queues.queued;
    expect(q!.queue).toBe('any:calder');
    expect(q!.headers).toMatchObject({ group: `solo:${raid!.id}`, size: '1' });
    expect(q!.headers.account).toBe(await onlyAccount(client));
    expect(JSON.parse(q!.headers.setup!)).toMatchObject({
      raid: 'calder',
      map: 'calder',
      spawns: 5,
    });
    expect((await client.request('GET', '/raid-queue')).status).toBe(400);
  });

  it('queues a party that started together as one group', async () => {
    const queues = fakeQueues();
    const env = testEnv(undefined, queues.ns);
    const [ana, bob] = [new TestClient(env), new TestClient(env)];
    await ana.register('ana');
    await bob.register('bob');
    const { code } = (await (await ana.request('POST', '/party')).json<PartyResponse>()).party!;
    await bob.request('POST', '/party/join', { code });
    await ana.request('POST', '/presence', { device: 'pc' });
    await bob.request('POST', '/presence', { device: 'pc' });
    await ana.request('POST', '/party/raid', { raid: 'calder' });
    await bob.request('POST', '/party/ready', { ready: true });
    const started = await (await ana.request('POST', '/party/start')).json<PartyResponse>();
    for (const c of [ana, bob]) {
      await c.ok('POST', '/raids', { raid: 'calder' });
      await socket(c, 'raid-queue');
    }
    const group = `party:${started.party!.start!.session}`;
    expect(queues.queued.map((q) => [q.queue, q.headers.group, q.headers.size])).toEqual([
      ['any:calder', group, '2'],
      ['any:calder', group, '2'],
    ]);
  });

  it('leaves out one who joins after the start: not sent in, nor waited for', async () => {
    const queues = fakeQueues();
    const env = testEnv(undefined, queues.ns);
    const [ana, bob, cat] = [new TestClient(env), new TestClient(env), new TestClient(env)];
    await ana.register('ana');
    await bob.register('bob');
    await cat.register('cat');
    const { code } = (await (await ana.request('POST', '/party')).json<PartyResponse>()).party!;
    await bob.request('POST', '/party/join', { code });
    await ana.request('POST', '/presence', { device: 'pc' });
    await bob.request('POST', '/presence', { device: 'pc' });
    await ana.request('POST', '/party/raid', { raid: 'calder' });
    await bob.request('POST', '/party/ready', { ready: true });
    await ana.request('POST', '/party/start');
    await cat.request('POST', '/party/join', { code });
    await env.DB.prepare(
      `UPDATE party_members SET joined_at = joined_at + 1000 WHERE account_id IN
       (SELECT id FROM accounts WHERE username = 'cat')`,
    ).run();
    const late = await (await cat.request('GET', '/party')).json<PartyResponse>();
    expect(late.party!.members).toHaveLength(3);
    expect(late.party!.start).toBeNull();
    await ana.ok('POST', '/raids', { raid: 'calder' });
    await socket(ana, 'raid-queue');
    expect(queues.queued.at(-1)!.headers.size).toBe('2');
    const { raid } = await cat.ok('POST', '/raids', { raid: 'calder' });
    await socket(cat, 'raid-queue');
    expect(queues.queued.at(-1)!.headers).toMatchObject({ group: `solo:${raid!.id}`, size: '1' });
  });

  it('queues alone a member back from the party raid, however soon (C21: a dead player may queue again)', async () => {
    const queues = fakeQueues();
    const env = testEnv(undefined, queues.ns);
    const [ana, bob] = [new TestClient(env), new TestClient(env)];
    await ana.register('ana');
    await bob.register('bob');
    const { code } = (await (await ana.request('POST', '/party')).json<PartyResponse>()).party!;
    await bob.request('POST', '/party/join', { code });
    await ana.request('POST', '/presence', { device: 'pc' });
    await bob.request('POST', '/presence', { device: 'pc' });
    await ana.request('POST', '/party/raid', { raid: 'calder' });
    await bob.request('POST', '/party/ready', { ready: true });
    await ana.request('POST', '/party/start');
    for (const c of [ana, bob]) {
      await c.ok('POST', '/raids', { raid: 'calder' });
      await socket(c, 'raid-queue');
    }
    // Ana dies at once, and queues the same map again inside the start's window.
    await env.DB.prepare(
      `UPDATE raids SET ended_at = ?, outcome = 'killed' WHERE account_id IN
       (SELECT id FROM accounts WHERE username = 'ana')`,
    )
      .bind(Date.now())
      .run();
    // Her menu no longer offers the start, so a reload doesn't send her in by itself.
    const after = await (await ana.request('GET', '/party')).json<PartyResponse>();
    expect(after.party!.start).toBeNull();
    const still = await (await bob.request('GET', '/party')).json<PartyResponse>();
    expect(still.party!.start).not.toBeNull();
    const { raid } = await ana.ok('POST', '/raids', { raid: 'calder' });
    await socket(ana, 'raid-queue');
    expect(queues.queued.at(-1)!.headers).toMatchObject({ group: `solo:${raid!.id}`, size: '1' });
  });

  it('calls off a raid that never got into a room, gear and all', async () => {
    const client = new TestClient(testEnv(fakeRaids(new Set()).ns));
    await client.register();
    const before = await client.ok('GET', '/profile');
    const { raid } = await client.ok('POST', '/raids', { raid: 'calder' });
    const after = await client.ok('POST', `/raids/${raid!.id}/cancel`);
    expect(after.raid).toBeNull();
    expect(after.profile.gear).toEqual(before.profile.gear);
    expect((await client.fails('POST', `/raids/${raid!.id}/cancel`)).error).toBe('invalid');
  });
});

describe('raid rooms', () => {
  it('lets a player into the room they were matched to, with their gear from the database', async () => {
    const matched = new Set<string>();
    const raids = fakeRaids(matched);
    const client = new TestClient(testEnv(raids.ns));
    await client.register();
    expect((await socket(client, 'raid-room/match:x')).status).toBe(422);
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    // Not matched to it; not a matched room at all.
    expect((await socket(client, 'raid-room/match:x')).status).toBe(404);
    expect((await socket(client, `raid-room/solo:${raid!.id}`)).status).toBe(404);
    matched.add(await onlyAccount(client));
    const res = await socket(client, 'raid-room/match:x', 'forged');
    expect(res.status).toBe(200);
    const [a] = raids.admitted;
    expect(a!.room).toBe('match:x');
    expect(a!.raid).toBe('calder');
    expect(a!.joiner.gear).toEqual(profile.gear);
    expect(a!.joiner.objectives?.balance).toBe(profile.money);
    expect(raids.forwarded[0]!.account).toBe(a!.joiner.account);
    expect(raids.forwarded[0]!.watch).toBeNull();
    // Recorded: a reload goes back there, and nowhere else; it can't be called off now.
    expect((await client.ok('GET', '/profile')).raid?.room).toBe('match:x');
    expect((await socket(client, 'raid-room/match:y')).status).toBe(404);
    expect((await client.fails('POST', `/raids/${raid!.id}/cancel`)).error).toBe('invalid');
    expect((await client.request('GET', '/raid-room/match:x')).status).toBe(400);
  });

  it("tells the room the client's build, always when deployed and never on the dev server (C30)", async () => {
    for (const admin of [false, true]) {
      const matched = new Set<string>();
      const raids = fakeRaids(matched);
      const client = new TestClient({ ...testEnv(raids.ns), ...(admin ? { ADMIN: '1' } : {}) });
      await client.register();
      await client.ok('POST', '/raids', { raid: 'calder' });
      matched.add(await onlyAccount(client));
      // A client can't set the header itself; one that names no build is sent on as none.
      const headers = { Upgrade: 'websocket', cookie: client.cookie, 'X-Mes-Build': 'forged' };
      const at = (q: string) =>
        app.request(`http://localhost/api/raid-room/match:x${q}`, { headers }, client.env);
      expect((await at('?build=abc123')).status).toBe(200);
      expect((await at('')).status).toBe(200);
      expect(raids.builds).toEqual(admin ? [null, null] : ['abc123', '']);
    }
  });

  it("takes a raid's result from the raid server only, once", async () => {
    const matched = new Set<string>();
    const raids = fakeRaids(matched);
    const client = new TestClient(testEnv(raids.ns));
    await client.register();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const account = await onlyAccount(client);
    matched.add(account);
    await socket(client, 'raid-room/match:x');
    expect(raids.admitted[0]!.joiner.raid).toBe(raid!.id);
    const end = { how: 'extracted', gear: profile.gear, seconds: 60, kills: 0 };
    // The phone has no way to end it.
    const phone = await app.request(
      `http://localhost/api/raids/${raid!.id}/end`,
      {
        method: 'POST',
        headers: { cookie: client.cookie, 'content-type': 'application/json' },
        body: JSON.stringify(end),
      },
      client.env,
    );
    expect(phone.status).toBe(404);
    expect(await endFromServer(client.env, account, raid!.id, end)).toBeNull();
    // Sent again (a retry): taken; another result: refused.
    expect(await endFromServer(client.env, account, raid!.id, end)).toBeNull();
    expect((await endFromServer(client.env, account, raid!.id, { ...end, kills: 1 }))?.[0]).toBe(
      'raid-over',
    );
    expect((await client.ok('GET', '/profile')).raid).toBeFalsy();
  });
});

describe('watching a raid (Phase 7)', () => {
  /** Two accounts on one server, with a raid namespace that lets both into a room. */
  async function two() {
    const matched = new Set<string>();
    const raids = fakeRaids(matched);
    const env = testEnv(raids.ns);
    const ana = new TestClient(env);
    const bob = new TestClient(env);
    await ana.register('ana');
    await bob.register('bob');
    const id = async (name: string) =>
      (await env.DB.prepare('SELECT id FROM accounts WHERE username = ?')
        .bind(name)
        .first<{ id: string }>())!.id;
    const [anaId, bobId] = [await id('ana'), await id('bob')];
    matched.add(anaId).add(bobId);
    return { raids, ana, bob, anaId, bobId };
  }

  it("forwards a friend to the room of the friend's raid, naming who asks, their party and whom", async () => {
    const { raids, ana, bob, anaId, bobId } = await two();
    const path = `raid-room/friend/${bobId}/watch`;
    // Not friends: as if there were no such account.
    expect((await socket(ana, path)).status).toBe(404);
    await ana.ok('POST', '/friends/requests', { username: 'bob' });
    expect((await socket(ana, path)).status).toBe(404);
    const { incoming } = (await bob.ok('GET', '/friends')) as unknown as FriendsResponse;
    await bob.ok('POST', `/friends/requests/${incoming[0]!.id}/accept`);
    // Friends, but bob is on the menu; then in the queue, with no room yet.
    expect((await socket(ana, path)).status).toBe(422);
    await bob.ok('POST', '/raids', { raid: 'calder' });
    expect((await socket(ana, path)).status).toBe(422);
    await socket(bob, 'raid-room/match:x');
    expect((await ana.request('GET', `/${path}`)).status).toBe(400);
    // A forged account and watch are dropped for the API's own.
    expect((await socket(ana, path, 'forged')).status).toBe(200);
    expect(raids.forwarded.at(-1)).toEqual({
      room: 'match:x',
      account: anaId,
      watch: JSON.stringify({ target: bobId, party: [] }),
    });
    // In a party: the room hears of every member, to refuse a view of another side.
    await ana.ok('POST', '/party/invites', { friend: bobId });
    const mine = (await bob.ok('GET', '/party')) as unknown as PartyResponse;
    await bob.ok('POST', `/party/invites/${mine.invites[0]!.id}/accept`);
    await socket(ana, path);
    const { party } = JSON.parse(raids.forwarded.at(-1)!.watch!) as { party: string[] };
    expect(party.sort()).toEqual([anaId, bobId].sort());
  });

  it('forwards one who was let into a room back to it to watch their own party, and no one else', async () => {
    const { raids, ana, bob, bobId } = await two();
    await bob.ok('POST', '/raids', { raid: 'calder' });
    await socket(bob, 'raid-room/match:x');
    expect((await socket(ana, 'raid-room/match:x/watch')).status).toBe(404);
    expect((await socket(bob, 'raid-room/match:y/watch')).status).toBe(404);
    expect((await socket(bob, 'raid-room/match:x/watch', 'forged')).status).toBe(200);
    expect(raids.forwarded.at(-1)).toEqual({
      room: 'match:x',
      account: bobId,
      watch: JSON.stringify({ target: null, party: [] }),
    });
  });
});
