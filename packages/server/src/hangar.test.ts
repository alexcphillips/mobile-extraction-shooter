import { describe, expect, it } from 'vitest';
import {
  addItem,
  countItems,
  createItem,
  POWER_GRID,
  SECURE_LOCKER,
  type Profile,
} from '@mes/shared';
import { loadHangar, loadItems } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();
const GRID_LEVELS = loadHangar().get(POWER_GRID)!.levels.length;

/** Puts in the stash, and the profile's money, what a module's levels `from` to `to` (1 up) cost. */
function fund(p: Profile, module: string, from: number, to: number): void {
  const def = loadHangar().get(module)!;
  for (const l of def.levels.slice(from - 1, to)) {
    p.money += l.money ?? 0;
    for (const c of l.cost)
      for (let i = 0; i < c.count; i++) {
        const page = p.stash.find((g) => addItem(items, g, createItem(items, c.item)) === 0);
        if (!page) throw new Error(`no room for ${c.item}`);
      }
  }
}

async function withBandages(n: number, locker = 0, grid = 0) {
  const client = new TestClient(testEnv());
  await client.register();
  await client.editProfile((p) => {
    for (let i = 0; i < n; i++) addItem(items, p.stash[0]!, createItem(items, 'bandage'));
    if (locker) fund(p, SECURE_LOCKER, 1, locker);
    if (grid) fund(p, POWER_GRID, 1, grid);
  });
  return client;
}

/** How many of the Power grid's cost items (every level) the stash holds. */
function gridItems(p: Parameters<typeof countItems>[1]): number {
  const have = countItems(items, p);
  const ids = new Set(
    loadHangar()
      .get(POWER_GRID)!
      .levels.flatMap((l) => l.cost.map((c) => c.item)),
  );
  return [...ids].reduce((n, id) => n + (have.get(id) ?? 0), 0);
}
const gridLevelItems = (l: number) =>
  loadHangar()
    .get(POWER_GRID)!
    .levels[l - 1]!.cost.reduce((n, c) => n + c.count, 0);

describe('the Hangar', () => {
  it('has every module, each with the Power grid able to power its levels', () => {
    const modules = loadHangar();
    expect(modules.size).toBe(3);
  });

  it('upgrades a module a level for its cost, once per version, within the Power grid', async () => {
    const client = await withBandages(0, 1, 1);
    let me = await client.ok('GET', '/profile');
    expect(me.profile.hangar).toEqual({});
    const before = gridItems(me.profile);
    const noPower = await client.fails('POST', '/hangar/secure-locker/upgrade', {
      version: me.version,
    });
    expect(noPower.message).toMatch(/Power grid at level 1/);

    me = await client.ok('POST', `/hangar/${POWER_GRID}/upgrade`, { version: me.version });
    expect(me.profile.hangar).toEqual({ [POWER_GRID]: 1 });
    expect(gridItems(me.profile)).toBe(before - gridLevelItems(1));
    const retry = await client.fails('POST', `/hangar/${POWER_GRID}/upgrade`, {
      version: me.version - 1,
    });
    expect(retry.error).toBe('stale');

    me = await client.ok('POST', '/hangar/secure-locker/upgrade', { version: me.version });
    expect(me.profile.hangar['secure-locker']).toBe(1);
    const capped = await client.fails('POST', '/hangar/secure-locker/upgrade', {
      version: me.version,
    });
    expect(capped.message).toMatch(/level 2/);

    // Each level's items, funded as it comes: together they outgrow a new stash.
    for (let l = 2; l <= GRID_LEVELS; l++) {
      await client.editProfile((p) => fund(p, POWER_GRID, l, l));
      me = await client.ok('GET', '/profile');
      me = await client.ok('POST', `/hangar/${POWER_GRID}/upgrade`, { version: me.version });
    }
    const top = await client.fails('POST', `/hangar/${POWER_GRID}/upgrade`, {
      version: me.version,
    });
    expect(top.message).toMatch(/top level/);
    expect(gridItems(me.profile)).toBe(0);
  });

  it('grows the vault with the Secure locker and adds pages with Stash (H4)', async () => {
    const locker = loadHangar().get(SECURE_LOCKER)!.levels.length;
    const client = await withBandages(10);
    await client.editProfile((p) => (p.hangar[POWER_GRID] = GRID_LEVELS));
    let me = await client.ok('GET', '/profile');
    expect(me.profile.gear.vault).toMatchObject({ w: 2, h: 1 });
    for (let l = 1; l <= loadHangar().get('stash')!.levels.length; l++)
      me = await client.ok('POST', '/hangar/stash/upgrade', { version: me.version });
    // Each level's items, funded as it comes: together they outgrow a new stash.
    for (let l = 1; l <= locker; l++) {
      await client.editProfile((p) => fund(p, SECURE_LOCKER, l, l));
      me = await client.ok('GET', '/profile');
      me = await client.ok('POST', '/hangar/secure-locker/upgrade', { version: me.version });
      if (l === 1)
        expect(me.profile.gear.vault).toMatchObject({ w: 2, h: 2, locked: [{ x: 1, y: 1 }] });
    }
    expect(me.profile.gear.vault).toMatchObject({ w: 3, h: 3 });
    expect(me.profile.gear.vault!.locked).toBeUndefined();
    // A plain page for each level, then the category pages.
    expect(me.profile.stash.map((g) => g.only ?? null)).toEqual([
      null,
      null,
      null,
      null,
      'guns',
      'ammo',
      'meds',
    ]);
    // PUT can't drop a page of either kind, nor shrink the vault back.
    for (const stash of [me.profile.stash.slice(0, 6), me.profile.stash.slice(1)]) {
      const dropped = await client.fails('PUT', '/profile', {
        version: me.version,
        profile: { ...me.profile, stash },
      });
      expect(dropped.error).toBe('invalid');
    }
    const small = structuredClone(me.profile);
    small.gear.vault!.h = 2;
    expect(
      (await client.fails('PUT', '/profile', { version: me.version, profile: small })).message,
    ).toMatch(/vault: must be 3×3/);
  });

  it('refuses an upgrade without the items, and leaves the stash alone', async () => {
    const client = await withBandages(0);
    await client.editProfile((p) => {
      for (const page of p.stash) page.items = page.items.filter((g) => g.item.item !== 'bandage');
      for (const page of p.stash)
        for (const g of page.items)
          if (g.item.grid)
            g.item.grid.items = g.item.grid.items.filter((x) => x.item.item !== 'bandage');
    });
    const me = await client.ok('GET', '/profile');
    const bad = await client.fails('POST', `/hangar/${POWER_GRID}/upgrade`, {
      version: me.version,
    });
    expect(bad.message).toMatch(/not enough .+ in your stash/);
    expect((await client.ok('GET', '/profile')).version).toBe(me.version);
  });

  it('refuses unknown modules, upgrades in a raid, and PUT changing it', async () => {
    const client = await withBandages(5, 0, 1);
    let me = await client.ok('GET', '/profile');
    expect(
      (await client.fails('POST', '/hangar/nothing/upgrade', { version: me.version })).error,
    ).toBe('not-found');
    const put = await client.fails('PUT', '/profile', {
      version: me.version,
      profile: { ...me.profile, hangar: { [POWER_GRID]: 3 } },
    });
    expect(put.message).toMatch(/Hangar/);
    await client.ok('POST', `/hangar/${POWER_GRID}/upgrade`, { version: me.version });
    await client.ok('POST', '/raids', { raid: 'port' });
    me = await client.ok('GET', '/profile');
    const inRaid = await client.fails('POST', `/hangar/${POWER_GRID}/upgrade`, {
      version: me.version,
    });
    expect(inRaid.error).toBe('in-raid');
  });
});
