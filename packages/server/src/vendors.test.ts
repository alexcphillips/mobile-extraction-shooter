import { describe, expect, it } from 'vitest';
import {
  addItem,
  countOf,
  createItem,
  sellPrice,
  stashOwner,
  type EndRaidRequest,
  type Gear,
} from '@mes/shared';
import { loadItems, vendorDef } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();

async function signedIn() {
  const client = new TestClient(testEnv());
  await client.register();
  return client;
}

const page0 = { owner: stashOwner(0), grid: 'loot' } as const;

describe('vendors', () => {
  it('buy into the stash with money, once per version, and not in a raid', async () => {
    const client = await signedIn();
    const medic = vendorDef('medic')!;
    const bandage = medic.sells.findIndex((o) => o.item === 'bandage');
    await client.setMoney(0);
    const me = await client.ok('GET', '/profile');
    const broke = await client.fails('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: bandage,
    });
    expect(broke.message).toMatch(/costs/);
    await client.setMoney(1000);
    const bought = await client.ok('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: bandage,
    });
    expect(countOf(bought.profile.stash[0]!, 'bandage')).toBe(
      countOf(me.profile.stash[0]!, 'bandage') + 1,
    );
    expect(bought.profile.money).toBe(1000 - items.get('bandage')!.value);
    // A retry with the old version doesn't buy another.
    const again = { version: me.version, offer: bandage };
    expect((await client.fails('POST', '/vendors/medic/buy', again)).error).toBe('stale');
    const nobody = { version: bought.version, offer: 0 };
    expect((await client.fails('POST', '/vendors/nobody/buy', nobody)).error).toBe('not-found');
    await client.ok('POST', '/raids', { raid: 'port' });
    const v = (await client.ok('GET', '/profile')).version;
    const inRaid = { version: v, offer: bandage };
    expect((await client.fails('POST', '/vendors/medic/buy', inRaid)).error).toBe('in-raid');
  });

  it('buy several at once, count the spending, and keep locked offers locked', async () => {
    const client = await signedIn();
    const medic = vendorDef('medic')!;
    const bandage = medic.sells.findIndex((o) => o.item === 'bandage');
    const surgery = medic.sells.findIndex((o) => o.item === 'surgery-kit');
    await client.setMoney(100_000);
    let me = await client.ok('GET', '/profile');
    const had = countOf(me.profile.stash[0]!, 'bandage');
    const locked = await client.fails('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: surgery,
    });
    expect(locked.message).toMatch(`from level ${medic.sells[surgery]!.level}`);
    me = await client.ok('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: bandage,
      times: 5,
    });
    const price = items.get('bandage')!.value;
    expect(countOf(me.profile.stash[0]!, 'bandage')).toBe(had + 5);
    expect(me.profile.money).toBe(100_000 - 5 * price);
    expect(me.profile.vendors.medic).toEqual({ rep: 0, spent: 5 * price });
    const tooMany = await client.fails('POST', '/vendors/medic/buy', {
      version: me.version,
      offer: bandage,
      times: 1000,
    });
    expect(tooMany.message).toMatch(/at a time/);
    // A stash edit can't raise the standing.
    const forged = structuredClone(me.profile);
    forged.vendors.medic = { rep: 5, spent: 1e9 };
    const edit = await client.fails('PUT', '/profile', { version: me.version, profile: forged });
    expect(edit.message).toMatch(/standing/);
  });

  it('sell from the gear or the stash for money, and refuse the knife or a bad ref', async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const helmet = me.profile.gear.helmet!;
    const sold = await client.ok('POST', '/vendors/sell', {
      version: me.version,
      from: [{ owner: { kind: 'self' }, slot: 'helmet', item: helmet.item }],
    });
    expect(sold.profile.gear.helmet).toBeNull();
    expect(sold.profile.money).toBe(me.profile.money + sellPrice(items, helmet));
    const knife = await client.fails('POST', '/vendors/sell', {
      version: sold.version,
      from: [{ owner: { kind: 'self' }, slot: 'knife', item: 'knife' }],
    });
    expect(knife.message).toMatch(/knife/);
    const empty = await client.fails('POST', '/vendors/sell', {
      version: sold.version,
      from: [{ ...page0, index: 0, item: 'gold-watch' }],
    });
    expect(empty.message).toMatch(/moved/);
    const bad = await client.fails('POST', '/vendors/sell', {
      version: sold.version,
      from: [{ owner: { kind: 'self' }, slot: 'hand', item: 'x' }],
    });
    expect(bad.error).toBe('bad-request');
  });

  it('sells part of a stack, leaving the rest where it is', async () => {
    const client = await signedIn();
    await client.editProfile((p) => {
      p.stash[0]!.items = [];
      addItem(items, p.stash[0]!, createItem(items, 'ammo-45acp', 50));
    });
    const saved = await client.ok('GET', '/profile');
    const from = [{ ...page0, index: 0, item: 'ammo-45acp' }];
    for (const count of [0, 51]) {
      const bad = await client.fails('POST', '/vendors/sell', {
        version: saved.version,
        from,
        count,
      });
      expect(bad.message).toMatch(/between 1 and 50/);
    }
    const sold = await client.ok('POST', '/vendors/sell', {
      version: saved.version,
      from,
      count: 20,
    });
    expect(sold.profile.stash[0]!.items[0]!.item).toMatchObject({ item: 'ammo-45acp', count: 30 });
    expect(sold.profile.money).toBe(
      saved.profile.money + sellPrice(items, createItem(items, 'ammo-45acp', 20)),
    );
    // All of what's left sells as a whole stack does.
    const rest = await client.ok('POST', '/vendors/sell', {
      version: sold.version,
      from,
      count: 30,
    });
    expect(rest.profile.stash[0]!.items).toEqual([]);
  });

  it('sells nothing out of a bag stored on a stash page: it never opens (ID-8)', async () => {
    const client = await signedIn();
    await client.editProfile((p) => {
      const page = p.stash[0]!;
      page.items = [];
      expect(addItem(items, page, createItem(items, 'small-backpack'))).toBe(0);
      expect(addItem(items, page, createItem(items, 'bandage'))).toBe(0);
    });
    const me = await client.ok('GET', '/profile');
    const bagAt = me.profile.stash[0]!.items.findIndex((g) => g.item.item === 'small-backpack');
    const inside = { index: bagAt, item: 'small-backpack' };
    const refused = await client.fails('POST', '/vendors/sell', {
      version: me.version,
      from: [{ ...page0, index: 0, item: 'bandage', inside }],
    });
    expect(refused.error).not.toBe('bad-request');
    // A bag in a bag deeper than any stash holds is refused as malformed.
    let deep: object = { index: 0, item: 'small-backpack' };
    for (let i = 0; i < 9; i++) deep = { index: 0, item: 'small-backpack', inside: deep };
    const tooDeep = await client.fails('POST', '/vendors/sell', {
      version: me.version,
      from: [{ ...page0, index: 0, item: 'bandage', inside: deep }],
    });
    expect(tooDeep.error).toBe('bad-request');
  });

  it('sells several items in one request, or none if one is refused', async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const self = { kind: 'self' } as const;
    const helmet = { owner: self, slot: 'helmet', item: me.profile.gear.helmet!.item } as const;
    const armor = {
      owner: self,
      slot: 'bodyArmor',
      item: me.profile.gear.bodyArmor!.item,
    } as const;
    const knife = { owner: self, slot: 'knife', item: 'knife' } as const;
    const refused = await client.fails('POST', '/vendors/sell', {
      version: me.version,
      from: [helmet, armor, knife],
    });
    expect(refused.message).toMatch(/knife/);
    const sold = await client.ok('POST', '/vendors/sell', {
      version: me.version,
      from: [helmet, armor],
    });
    expect(sold.profile.gear.helmet).toBeNull();
    expect(sold.profile.gear.bodyArmor).toBeNull();
    expect(sold.profile.money).toBe(
      me.profile.money +
        sellPrice(items, me.profile.gear.helmet!) +
        sellPrice(items, me.profile.gear.bodyArmor!),
    );
  });

  it('refuses a stash edit that mends armor without spending a repair kit', async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const worn = await client.env.DB.prepare('SELECT data FROM profiles').first<{ data: string }>();
    const p = JSON.parse(worn!.data) as typeof me.profile;
    p.gear.helmet!.durability = 10;
    await client.env.DB.prepare('UPDATE profiles SET data = ?').bind(JSON.stringify(p)).run();
    const mended = structuredClone(p);
    mended.gear.helmet!.durability = 40;
    const res = await client.fails('PUT', '/profile', { version: me.version, profile: mended });
    expect(res.message).toMatch(/repair/);
    // The infinite consumables cheat's free repairs count only on the dev server.
    const cheat = { version: me.version, profile: mended, freeRepairs: true };
    expect((await client.fails('PUT', '/profile', cheat)).message).toMatch(/repair/);
    const dev = new TestClient({ ...client.env, ADMIN: '1' });
    dev.cookie = client.cookie;
    const saved = await dev.ok('PUT', '/profile', cheat);
    expect(saved.profile.gear.helmet!.durability).toBe(40);
  });
});

describe('cash from a raid', () => {
  function withCash(gear: Gear): Gear {
    const g = structuredClone(gear);
    expect(addItem(items, g.backpack!.grid!, createItem(items, 'cash', 300))).toBe(0);
    expect(addItem(items, g.vault!, createItem(items, 'cash', 1000))).toBe(0);
    return g;
  }
  const end = (gear: Gear, how: EndRaidRequest['how']): EndRaidRequest => ({
    how,
    gear,
    seconds: 300,
    kills: 0,
  });

  it('goes into the money: all of it after extracting, the vault’s after dying', async () => {
    for (const [how, money] of [
      ['extracted', 1300],
      ['killed', 1000],
    ] as const) {
      const client = await signedIn();
      const { raid, profile } = await client.ok('POST', '/raids', { raid: 'port' });
      const after = await client.ok(
        'POST',
        `/raids/${raid!.id}/end`,
        end(withCash(profile.gear), how),
      );
      expect(after.profile.money).toBe(profile.money + money); // on top of what the player came in with
      expect(countOf(after.profile.gear.vault!, 'cash')).toBe(0);
      expect(countOf(after.profile.gear.backpack?.grid ?? after.profile.gear.pockets, 'cash')).toBe(
        0,
      );
    }
  });
});
