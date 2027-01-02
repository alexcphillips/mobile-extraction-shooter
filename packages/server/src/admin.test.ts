import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { countOf, itemDef, stackSize } from '@mes/shared';
import { MAX_GIVE_STACKS, admin } from './admin';
import { loadItems, raidDefs } from './content';
import { closedRaids } from './raid-switches';
import { readCheats } from './raid-rooms';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();

async function signedIn(admin: boolean) {
  const client = new TestClient({ ...testEnv(), ...(admin ? { ADMIN: '1' } : {}) });
  await client.register();
  return client;
}

describe('admin', () => {
  it('says which accounts are admins', async () => {
    const plain = new TestClient(testEnv());
    expect((await plain.register()).admin).toBe(false);
    expect((await plain.ok('GET', '/profile')).admin).toBe(false);
    // Named in ADMIN_USERS: an admin in the live game, but the admin routes stay hidden.
    const named = new TestClient({ ...testEnv(), ADMIN_USERS: 'bob, ana' });
    expect((await named.register()).admin).toBe(true);
    const me = await named.ok('GET', '/profile');
    expect(me.admin).toBe(true);
    const give = { version: me.version, item: 'bandage', count: 1 };
    expect((await named.fails('POST', '/admin/give', give)).error).toBe('not-found');
    expect((await named.register('carl')).admin).toBe(false);
    // Everyone on the dev server.
    expect((await (await signedIn(true)).ok('GET', '/profile')).admin).toBe(true);
  });

  it('has every route not there without ADMIN, signed in or not (T3)', async () => {
    const client = await signedIn(false);
    const out = new TestClient(testEnv());
    expect(admin.routes.length).toBeGreaterThan(0);
    for (const r of admin.routes) {
      const path = `/admin${r.path.replace(/:[^/]+/g, 'x')}`;
      for (const who of [client, out])
        expect((await who.fails(r.method, path, {})).error, `${r.method} ${path}`).toBe(
          'not-found',
        );
    }
  });

  it('keeps maps still being built closed without ADMIN (T3)', async () => {
    const env = testEnv();
    const port = raidDefs().find((r) => r.id === 'calder')!;
    const building = { ...port, id: 'building', dev: true as const };
    expect(await closedRaids(env, [port, building])).toEqual(['building']);
    expect(await closedRaids({ ...env, ADMIN: '1' }, [port, building])).toEqual([]);
  });

  it('keeps admin-only items out of every content file but their own (T3)', () => {
    const only = [...items.values()]
      .filter((d) => ('admin' in d && d.admin) || (d.type === 'weapon' && d.spawns !== undefined))
      .map((d) => d.id);
    const content = fileURLToPath(new URL('../../../content', import.meta.url));
    const named: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (path !== join(content, 'items')) walk(path);
        } else if (name.endsWith('.json')) {
          const text = readFileSync(path, 'utf8');
          for (const id of only) if (text.includes(`"${id}"`)) named.push(`${id} in ${path}`);
        }
      }
    };
    walk(content);
    expect(named).toEqual([]);
  });

  it('passes cheats into a server raid only with ADMIN (T3)', () => {
    expect(readCheats(undefined, 'fast,keepGear')).toBeNull();
    expect(readCheats('', 'fast')).toBeNull();
    expect(readCheats('1', '')).toBeNull();
    expect(readCheats('1', 'nonsense')).toBeNull();
    expect(readCheats('1', 'fast,keepGear,nonsense')).toEqual({
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: false,
      infiniteConsumables: false,
      fast: true,
      keepGear: true,
      noEnemies: false,
      atExtract: false,
      lootAtFeet: false,
      shortRaid: false,
    });
  });

  it('is not there without ADMIN', async () => {
    const client = await signedIn(false);
    const me = await client.ok('GET', '/profile');
    const give = { version: me.version, item: 'bandage', count: 1 };
    expect((await client.fails('POST', '/admin/give', give)).error).toBe('not-found');
    // Not even a hint for someone signed out.
    const out = new TestClient(testEnv());
    expect((await out.fails('POST', '/admin/give', give)).error).toBe('not-found');
  });

  it('gives items into the stash in stacks, once per version, and not in a raid', async () => {
    const client = await signedIn(true);
    const me = await client.ok('GET', '/profile');
    const before = countOf(me.profile.stash[0]!, 'ammo-9mm');
    const stack = stackSize(itemDef(items, 'ammo-9mm'));
    const given = await client.ok('POST', '/admin/give', {
      version: me.version,
      item: 'ammo-9mm',
      count: stack + 1,
    });
    expect(countOf(given.profile.stash[0]!, 'ammo-9mm')).toBe(before + stack + 1);
    expect(given.profile.money).toBe(me.profile.money);
    const again = { version: me.version, item: 'ammo-9mm', count: 1 };
    expect((await client.fails('POST', '/admin/give', again)).error).toBe('stale');
    const v = given.version;
    expect(
      (await client.fails('POST', '/admin/give', { version: v, item: 'nope', count: 1 })).error,
    ).toBe('not-found');
    const many = { version: v, item: 'm9a3', count: MAX_GIVE_STACKS + 1 };
    expect((await client.fails('POST', '/admin/give', many)).error).toBe('invalid');
    await client.ok('POST', '/raids', { raid: 'calder' });
    const inRaid = {
      version: (await client.ok('GET', '/profile')).version,
      item: 'bandage',
      count: 1,
    };
    expect((await client.fails('POST', '/admin/give', inRaid)).error).toBe('in-raid');
  });
});
