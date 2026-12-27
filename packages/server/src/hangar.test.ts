import { describe, expect, it } from 'vitest';
import {
  addItem,
  countItems,
  createItem,
  POWER_GRID,
  SECURE_LOCKER,
  STASH_MODULE,
  stashPageHeights,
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
    // The starting kit fills most of a new stash: cleared, so the costs fit.
    p.stash[0]!.items = [];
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

  it('grows the vault with the Secure locker and adds rows and pages with Stash (H4)', async () => {
    const locker = loadHangar().get(SECURE_LOCKER)!.levels.length;
    const stashLevels = loadHangar().get(STASH_MODULE)!.levels.length;
    const client = await withBandages(0);
    await client.editProfile((p) => (p.hangar[POWER_GRID] = GRID_LEVELS));
    let me = await client.ok('GET', '/profile');
    expect(me.profile.gear.vault).toMatchObject({ w: 2, h: 1 });
    for (let l = 1; l <= stashLevels; l++) {
      await client.editProfile((p) => fund(p, STASH_MODULE, l, l));
      me = await client.ok('GET', '/profile');
      me = await client.ok('POST', '/hangar/stash/upgrade', { version: me.version });
      expect(me.profile.stash.map((g) => g.h)).toEqual(stashPageHeights(l));
    }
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
    // The one page, full, and no cases (quest rewards, later).
    expect(me.profile.stash.map((g) => [g.h, g.only ?? null])).toEqual([[40, null]]);
    // PUT can't shrink or add a page, nor shrink the vault back.
    for (const stash of [
      [{ ...me.profile.stash[0]!, h: 30 }],
      [...me.profile.stash, ...me.profile.stash],
    ]) {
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

  it('turns items in a few at a time, only for the next level, and counts them on upgrade', async () => {
    const client = await withBandages(0);
    const l1 = loadHangar().get(POWER_GRID)!.levels[0]!;
    const [first, ...rest] = l1.cost;
    const l2item = loadHangar().get(POWER_GRID)!.levels[1]!.cost[0]!.item;
    await client.editProfile((p) => {
      // One short of the first item, and one of a level 2 item.
      for (let i = 0; i < first!.count - 1; i++)
        addItem(items, p.stash[0]!, createItem(items, first!.item));
      addItem(items, p.stash[0]!, createItem(items, l2item));
    });
    let me = await client.ok('GET', '/profile');
    const later = await client.fails('POST', `/hangar/${POWER_GRID}/turn-in`, {
      version: me.version,
      item: l2item,
    });
    expect(later.message).toMatch(/next level doesn't take/);
    if (first!.count > 1) {
      me = await client.ok('POST', `/hangar/${POWER_GRID}/turn-in`, {
        version: me.version,
        item: first!.item,
      });
      expect(me.profile.turnedIn).toEqual({ [POWER_GRID]: { [first!.item]: first!.count - 1 } });
      expect(countItems(items, me.profile).get(first!.item) ?? 0).toBe(0);
    }
    const none = await client.fails('POST', `/hangar/${POWER_GRID}/turn-in`, {
      version: me.version,
      item: first!.item,
    });
    expect(none.message).toMatch(/no .+ in your stash/);
    // PUT can't forge what's turned in.
    const forged = await client.fails('PUT', '/profile', {
      version: me.version,
      profile: { ...me.profile, turnedIn: { [POWER_GRID]: { [first!.item]: first!.count } } },
    });
    expect(forged.message).toMatch(/Hangar/);
    // The rest from the stash: the upgrade takes only what isn't in yet.
    await client.editProfile((p) => {
      addItem(items, p.stash[0]!, createItem(items, first!.item));
      for (const c of rest)
        for (let i = 0; i < c.count; i++) addItem(items, p.stash[0]!, createItem(items, c.item));
    });
    me = await client.ok('GET', '/profile');
    me = await client.ok('POST', `/hangar/${POWER_GRID}/upgrade`, { version: me.version });
    expect(me.profile.hangar[POWER_GRID]).toBe(1);
    expect(me.profile.turnedIn).toBeUndefined();
    expect(gridItems(me.profile)).toBe(1); // the level 2 item stays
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
    await client.ok('POST', '/raids', { raid: 'calder' });
    me = await client.ok('GET', '/profile');
    const inRaid = await client.fails('POST', `/hangar/${POWER_GRID}/upgrade`, {
      version: me.version,
    });
    expect(inRaid.error).toBe('in-raid');
  });
});
