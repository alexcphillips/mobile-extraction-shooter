import { describe, expect, it } from 'vitest';
import { loadContent } from './content/format';
import { STARTING_KIT_FORMAT } from './content/starting-kits';
import { noAttachments } from './content/items';
import { addItem, createGrid, isFree, joinStack, placeAt, type Item } from './inventory/grid';
import {
  PROFILE_FORMAT,
  PROFILE,
  PROFILE_FORMAT_VERSION,
  checkProfile,
  countItems,
  itemGained,
  stateGained,
  newProfile,
  parseGear,
  restGear,
  settleBags,
  settleFits,
  settleGuns,
  settlePockets,
  settleHangarSpace,
  sortToCategoryPages,
  vaultShape,
  vaultCells,
  SECURE_LOCKER,
  type Profile,
} from './profile';
import { createItem } from './sim/create-item';
import { POCKET_SECTIONS } from './sim/gear';
import { keptGear } from './sim/raid';
import { TEST_ITEMS as items } from './sim/test-items';
import { createWeapon, type WeaponState } from './sim/weapons';

const kit = loadContent(
  STARTING_KIT_FORMAT,
  {
    formatVersion: 1,
    id: 'test',
    money: 500,
    gear: { primary1: 'rifle', sidearm: 'pistol', helmet: 'helmet', rig: 'rig' },
    carried: [{ item: 'round', count: 90 }, { item: 'bandage' }],
    stash: [{ item: 'backpack' }, { item: 'cash', count: 300 }],
    loaded: { rifle: 'round', pistol: 'round' },
  },
  'test.json',
);

/** A fresh profile from the test kit, as stored and loaded again. */
function profile(): Profile {
  return loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(newProfile(items, kit))), 'p');
}

describe('newProfile', () => {
  it("leaves a kit's guns empty unless it names a round for them", () => {
    const { gear, stash } = newProfile(items, {
      ...kit,
      gear: { primary1: 'rifle', sidearm: 'pistol' },
      carried: [],
      stash: [{ item: 'rifle' }, { item: 'pistol' }],
      loaded: { rifle: 'round' },
    });
    expect(gear.primary1?.mag).toBeGreaterThan(0);
    expect(gear.sidearm?.mag).toBe(0);
    const inStash = stash[0]!.items.map((g) => [g.item.item, g.item.mag! > 0]);
    expect(inStash).toEqual([
      ['rifle', true],
      ['pistol', false],
    ]);
  });

  it("fits every copy of a kit's gun with the attachments it names", () => {
    const { gear, stash } = newProfile(items, {
      ...kit,
      stash: [{ item: 'rifle' }],
      fitted: { rifle: ['scope'] },
    });
    expect(gear.primary1?.attachments?.optic).toBe('scope');
    expect(stash[0]!.items[0]!.item.attachments?.optic).toBe('scope');
    expect(gear.sidearm?.attachments?.optic).toBeNull();
  });

  it('refuses a kit fitting a gun with an attachment it cannot take', () => {
    expect(() => newProfile(items, { ...kit, fitted: { pistol: ['scope'] } })).toThrow(/pistol/);
  });

  it('refuses a kit loading a gun with a round it cannot fire', () => {
    expect(() => newProfile(items, { ...kit, loaded: { rifle: 'bandage' } })).toThrow(/rifle/);
  });

  it('wears the kit, carries its items, and fills the stash', () => {
    const p = profile();
    expect(p.money).toBe(500);
    expect(p.gear.primary1?.item).toBe('rifle');
    expect(p.gear.hand).toBe('primary1');
    expect(p.gear.vault?.items).toEqual([]);
    const counts = countItems(items, p);
    // 90 carried, 30 in the rifle and 12 in the pistol in the stash.
    expect(counts.get('round')).toBe(132);
    expect(counts.get('cash')).toBe(300);
    expect(counts.get('backpack')).toBe(1);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('refuses a kit that names an item for the wrong slot', () => {
    expect(() => newProfile(items, { ...kit, gear: { sidearm: 'rifle' } })).toThrow(/sidearm/);
  });
});

describe('PROFILE_FORMAT', () => {
  it('turns 5.56 rounds and mags into 7.62×39 ones (format 3 → 4)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 3;
    old.gear.pockets.items[0].item.item = 'ammo-556';
    old.gear.primary1.attachments = { optic: null, muzzle: null, magazine: 'mag-556-45' };
    old.stash[0].items[0].item.item = 'mag-556-45';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.formatVersion).toBe(PROFILE_FORMAT_VERSION);
    expect(p.gear.pockets.items[0]!.item.item).toBe('ammo-762x39');
    expect(p.gear.primary1!.attachments!.magazine).toBe('mag-762x39-45');
    expect(p.gear.primary1!.attachments!.optic).toBeNull();
    expect(p.stash[0]!.items[0]!.item.item).toBe('mag-762x39-45');
    expect(p.gear.primary1!.item).toBe('rifle');
  });

  it('renames reshaped rounds, loaded ones too (format 4 → 5)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 4;
    old.gear.pockets.items[0].item.item = 'ammo-45acp-match';
    old.stash[0].items[0].item.item = 'ammo-762x54r-t46m';
    old.gear.primary1.loaded = 'ammo-45acp-match';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.pockets.items[0]!.item.item).toBe('ammo-45acp');
    expect(p.stash[0]!.items[0]!.item.item).toBe('ammo-762x54r-hpbt');
    expect(p.gear.primary1!.loaded).toBe('ammo-45acp');
  });

  it('turns pistols into M9A3s, without the optic it takes no longer (format 5 → 6)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 5;
    const attachments = { optic: 'red-dot', muzzle: 'suppressor', magazine: 'mag-9mm-24' };
    old.gear.primary1 = { ...old.gear.primary1, item: 'pistol', attachments };
    old.stash[0].items[0].item.item = 'pistol';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.item).toBe('m9a3');
    expect(p.gear.primary1!.attachments).toEqual({
      ...noAttachments(),
      ...attachments,
      optic: null,
      stock: null,
    });
    expect(p.stash[0]!.items[0]!.item.item).toBe('m9a3');
  });

  it('turns sniper rifles into SV-98s on their own round (format 6 → 7)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 6;
    old.gear.primary1 = { ...old.gear.primary1, item: 'sniper-rifle', loaded: 'ammo-762-m61' };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.item).toBe('sv-98');
    // Its own round then, named since format 30.
    expect(p.gear.primary1!.loaded).toBe('ammo-762x54r-hpbt');
  });

  it('gives guns named by class their own ids, in the stash and in gear (format 8 → 9)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 8;
    old.gear.primary1 = { ...old.gear.primary1, item: 'assault-rifle' };
    old.gear.primary2 = { ...old.gear.primary1, item: 'shotgun' };
    old.stash[0].items[0].item.item = 'smg';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.item).toBe('akm');
    expect(p.gear.primary2!.item).toBe('mp-133');
    expect(p.stash[0]!.items[0]!.item.item).toBe('k10');
  });

  it('turns medkits into field first aid kits (format 9 → 10)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 9;
    old.stash[0].items[0].item.item = 'medkit';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.stash[0]!.items[0]!.item.item).toBe('field-first-aid-kit');
  });

  it('renames encrypted drives and nuclear facility blueprints (format 13 → 14)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 13;
    old.stash[0].items[0].item.item = 'encrypted-drive';
    old.stash[0].items[1].item.item = 'nuclear-facility-blueprint';
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.stash[0]!.items[0]!.item.item).toBe('encrypted-usb-drive');
    expect(p.stash[0]!.items[1]!.item.item).toBe('nuclear-facility-schematics');
  });

  it('moves rep with renamed vendors (format 14 → 15)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 14;
    old.vendors = { quartermaster: { rep: 0.2, spent: 100 }, medic: { rep: 0.1, spent: 0 } };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    // Moved to its new name, then started over with everyone's (format 31 → 32).
    expect(p.vendors).toEqual({});
  });

  it('renames the Quarters module the Stash module, keeping its level (format 16 → 17)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 16;
    old.hangar = { quarters: 2, 'power-grid': 1 };
    expect(loadContent(PROFILE_FORMAT, old, 'p').hangar).toEqual({ 'power-grid': 1, stash: 2 });
  });

  it('gives every stored gun the stock it was modeled with (format 19 → 20)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 19;
    delete old.gear.primary1.attachments.stock;
    old.gear.sidearm = { ...JSON.parse(JSON.stringify(old.gear.primary1)), item: 'akm' };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.attachments!.stock).toBeNull();
    expect(p.gear.sidearm!.attachments!.stock).toBe('akm-stock');
  });

  it('fits each stored magazine-fed gun with its magazine, rounds and all (format 20 → 21)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 20;
    old.gear.sidearm = {
      ...JSON.parse(JSON.stringify(old.gear.primary1)),
      item: 'akm',
      mag: 12,
      attachments: { optic: null, muzzle: null, magazine: null, laser: null, stock: null },
    };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    // Fitted with its own in 20 → 21, which is part of the gun since 28 → 29 (ID-10).
    expect(p.gear.sidearm!.attachments!.magazine).toBeNull();
    expect(p.gear.sidearm!.mag).toBe(12);
    expect(p.gear.primary1!.attachments!.magazine).toBeNull();
  });

  it('gives stored gear an empty headset slot (format 21 → 22)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 21;
    delete old.gear.headset;
    expect(loadContent(PROFILE_FORMAT, old, 'p').gear.headset).toBeNull();
  });

  it('gives every stored gun an empty laser slot (format 17 → 18), now its right rail', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 17;
    const {
      leftRail: _l,
      rightRail: _r,
      offsetOptic: _o,
      barrel: _b,
      foregrip: _f,
      grip: _g,
      ...a
    } = old.gear.primary1.attachments;
    old.gear.primary1.attachments = a;
    expect(loadContent(PROFILE_FORMAT, old, 'p').gear.primary1!.attachments!.rightRail).toBeNull();
  });

  it('moves a stored laser to the right rail and adds the new slots (format 23 → 24)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 23;
    const {
      leftRail: _l,
      rightRail: _r,
      offsetOptic: _o,
      barrel: _b,
      foregrip: _f,
      grip: _g,
      ...a
    } = old.gear.primary1.attachments;
    old.gear.primary1.attachments = { ...a, laser: 'laser-sight' };
    const gun = loadContent(PROFILE_FORMAT, old, 'p').gear.primary1!;
    expect(gun.attachments!.rightRail).toBe('laser-sight');
    expect(gun.attachments!.leftRail).toBeNull();
    expect(gun.attachments!.barrel).toBeNull();
    expect('laser' in gun.attachments!).toBe(false);
  });

  it('folds plates into carriers and sells loose ones into Mail (format 24 → 25)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 24;
    const plate = (item: string, durability: number) => ({ item, count: 1, durability });
    // Worn: half and all of its plates' durability left, so three quarters of its max.
    old.gear.bodyArmor = {
      item: 'plate-carrier',
      count: 1,
      durability: 80,
      max: 70,
      plates: { front: plate('ceramic-plate-4', 20), back: plate('ceramic-plate-4', 40) },
    };
    old.stash[0].items = [
      // Stored with no plates: nothing left, to repair.
      { x: 0, y: 0, rotated: false, item: { item: 'kite-lv-carrier', count: 1, durability: 65 } },
      // Loose, half worn, and a stack of two new in a bag.
      { x: 3, y: 0, rotated: false, item: plate('pe-plate-3', 27.5) },
      {
        x: 5,
        y: 0,
        rotated: false,
        item: {
          item: 'bag',
          count: 1,
          grid: {
            w: 4,
            h: 4,
            containers: false,
            items: [{ x: 0, y: 0, rotated: false, item: { item: 'steel-plate-3', count: 2 } }],
          },
        },
      },
    ];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.bodyArmor).toEqual({
      item: 'plate-carrier',
      count: 1,
      durability: 52.5,
      max: 70,
    });
    const [carrier, bag] = p.stash[0]!.items.map((g) => g.item);
    expect(carrier).toEqual({ item: 'kite-lv-carrier', count: 1, durability: 0 });
    expect(p.stash[0]!.items).toHaveLength(2);
    expect(bag!.grid!.items).toEqual([]);
    // What a vendor paid: half the value new, by wear.
    expect(p.mail).toHaveLength(1);
    expect(p.mail![0]).toMatchObject({ id: 'm-1', items: [], money: 3000 + 2 * 4500 });
    expect(p.mail![0]!.text).toContain('Polyethylene plate III ($3,000)');
    expect(p.mail![0]!.text).toContain('2 × Steel plate III ($4,500)');
  });

  it('empties stored bags into Mail, at any depth, and leaves worn ones full (format 25 → 26)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 25;
    const cell = (x: number, item: unknown) => ({ x, y: 0, rotated: false, item });
    const grid = (...items: unknown[]) => ({ w: 4, h: 4, containers: false, items });
    // A rig in the stash with a watch in it, and a bag in that rig with a bandage.
    old.stash[0].items = [
      cell(0, {
        item: 'rig',
        count: 1,
        grid: grid(
          cell(0, { item: 'watch', count: 1 }),
          cell(1, { item: 'bag', count: 1, grid: grid(cell(0, { item: 'bandage', count: 1 })) }),
        ),
      }),
    ];
    // A worn backpack keeps its own.
    old.gear.backpack = {
      item: 'bag',
      count: 1,
      grid: grid(cell(0, { item: 'pistol', count: 1 })),
    };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    const rig = p.stash[0]!.items[0]!.item;
    expect(rig.item).toBe('rig');
    expect(rig.grid!.items).toEqual([]);
    expect(p.gear.backpack!.grid.items.map((g) => g.item.item)).toEqual(['pistol']);
    expect(p.mail).toHaveLength(1);
    const sent = p.mail![0]!.items;
    expect(sent.map((i) => i.item)).toEqual(['watch', 'bag', 'bandage']);
    expect(sent[1]!.grid!.items).toEqual([]);
  });

  it('renames the armor repair kit the vest repair kit, worn, stored and in Mail (format 27 → 28)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 27;
    const kitItem = { item: 'armor-repair-kit', count: 1, left: 20 };
    old.stash[0].items = [{ x: 0, y: 0, rotated: false, item: kitItem }];
    old.mail = [{ id: 'm', at: 1, title: 't', text: '', items: [{ ...kitItem }], money: 0 }];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.stash[0]!.items[0]!.item).toEqual({ ...kitItem, item: 'vest-repair-kit' });
    expect(p.mail![0]!.items[0]!.item).toBe('vest-repair-kit');
  });

  it('renames ledx the vein finder, stored and in Mail (format 32 → 33)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 32;
    const finder = { item: 'ledx', count: 1 };
    old.stash[0].items = [{ x: 0, y: 0, rotated: false, item: finder }];
    old.mail = [{ id: 'm', at: 1, title: 't', text: '', items: [{ ...finder }], money: 0 }];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.stash[0]!.items[0]!.item.item).toBe('vein-finder');
    expect(p.mail![0]!.items[0]!.item).toBe('vein-finder');
  });

  it('holds saved vendor levels to the reputation they now take (format 34 → 35)', () => {
    const from34 = (vendors: Profile['vendors']) => {
      const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
      return loadContent(PROFILE_FORMAT, { ...old, formatVersion: 34, vendors }, 'p');
    };
    const p = from34({
      medic: { rep: 0.9, spent: 300000, level: 4 },
      armorer: { rep: 0.2, spent: 60000, level: 2 },
      fence: { rep: 1.2, spent: 100000, level: 2 },
      'guns-ammo-vendor': { rep: 0.1, spent: 0 },
    });
    expect(p.vendors).toEqual({
      medic: { rep: 0.9, spent: 300000, level: 2 },
      armorer: { rep: 0.2, spent: 60000, level: 1 },
      // Spending holds it at II; the migration never raises one.
      fence: { rep: 1.2, spent: 100000, level: 2 },
      'guns-ammo-vendor': { rep: 0.1, spent: 0 },
    });
    expect(p.mail).toHaveLength(1);
    // Nothing lost, nothing said.
    expect(from34({ medic: { rep: 0.5, spent: 20000, level: 2 } }).mail ?? []).toEqual([]);
  });

  it('renames the quests and keys of the map that was harbor (format 33 → 34)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 33;
    const key = { item: 'harbor-armory-key', count: 1 };
    old.stash[0].items = [{ x: 0, y: 0, rotated: false, item: key }];
    old.mail = [{ id: 'm', at: 1, title: 't', text: '', items: [{ ...key }], money: 0 }];
    old.quests = {
      'harbor-lights-out': { status: 'active', progress: { 'harbor-charge': 1 } },
      'case-notes': { status: 'done' },
    };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.stash[0]!.items[0]!.item.item).toBe('blackwater-armory-key');
    expect(p.mail![0]!.items[0]!.item).toBe('blackwater-armory-key');
    expect(p.quests).toEqual({
      'blackwater-lights-out': { status: 'active', progress: { 'blackwater-charge': 1 } },
      'case-notes': { status: 'done' },
    });
  });

  it('sells stored magazines and gives their rounds back through Mail (format 26 → 27)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 26;
    const cell = (x: number, item: unknown) => ({ x, y: 0, rotated: false, item });
    // A gun with no magazine fitted gets its own back, and keeps its rounds.
    const gun = {
      ...JSON.parse(JSON.stringify(createWeapon(items, 'smg'))),
      item: 'm416',
      mag: 12,
    };
    gun.attachments.magazine = null;
    old.stash[0].items = [
      cell(0, { item: 'm416-mag', count: 1, mag: 30, loaded: 'ammo-556x45' }),
      cell(1, { item: 'm9a3-mag', count: 1 }),
      // An extended magazine is still a part, but holds no rounds now.
      cell(2, { item: 'smg-drum', count: 1, mag: 10, loaded: 'round' }),
      cell(3, gun),
    ];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    const left = p.stash[0]!.items.map((g) => g.item);
    expect(left.map((i) => i.item)).toEqual(['smg-drum', 'm416']);
    expect(left[0]!.mag).toBeUndefined();
    // Its own back in 26 → 27, part of the gun since 28 → 29 (ID-10).
    expect(left[1]!.attachments!.magazine).toBeNull();
    expect(left[1]!.mag).toBe(12);
    expect(p.mail).toHaveLength(1);
    const m = p.mail![0]!;
    expect(m.money).toBe(1250 + 750);
    expect(m.items).toEqual([
      { item: 'ammo-556x45', count: 30 },
      { item: 'round', count: 10 },
    ]);
  });

  it("takes a gun's own magazine out of its slot, worn, stored and in Mail, and sells a loose one, losing no rounds (format 28 → 29)", () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 28;
    const cell = (x: number, item: unknown) => ({ x, y: 0, rotated: false, item });
    const gun = (own: string | null) => {
      const g = {
        ...JSON.parse(JSON.stringify(createWeapon(items, 'smg'))),
        item: 'm416',
        mag: 12,
        // Rare rounds in it: they're the gun's, and stay with it.
        loaded: 'ammo-556x45-m995',
      };
      g.attachments.magazine = own;
      return g;
    };
    old.gear.primary1 = gun('m416-mag');
    old.stash[0].items = [
      cell(0, gun('m416-mag')),
      // A magazine part fitted over its own stays.
      cell(4, gun('smg-drum')),
      cell(8, { item: 'm9a3-mag', count: 1 }),
      // A loose one still holding rare rounds: they come back as loose rounds, never lost.
      cell(9, { item: 'm416-mag', count: 1, mag: 25, loaded: 'ammo-556x45-m995' }),
    ];
    old.mail = [{ id: 'm-1', at: 1, title: 't', text: '', items: [gun('m416-mag')], money: 0 }];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.attachments!.magazine).toBeNull();
    expect(p.gear.primary1!.mag).toBe(12);
    expect(p.gear.primary1!.loaded).toBe('ammo-556x45-m995');
    const left = p.stash[0]!.items.map((g) => g.item);
    expect(left.map((i) => [i.item, i.attachments?.magazine])).toEqual([
      ['m416', null],
      ['m416', 'smg-drum'],
    ]);
    expect(p.mail![0]!.items[0]!.attachments!.magazine).toBeNull();
    // The loose ones are sold as in 26 → 27, their rounds attached; nothing is paid for
    // the ones in guns.
    expect(p.mail).toHaveLength(2);
    expect(p.mail![1]!.money).toBe(750 + 1250);
    expect(p.mail![1]!.items).toEqual([{ item: 'ammo-556x45-m995', count: 25 }]);
    expect(p.mail![1]!.title).toBe('Magazines are part of the gun');
    expect(p.mail![1]!.text).toMatch(/part of the gun now, not an item.*25 rounds/);
  });

  it('names the round in a gun that held its own, worn, stored and in Mail (format 29 → 30)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 29;
    const gun = (item: string, mag: number, loaded?: string) => ({
      ...JSON.parse(JSON.stringify(createWeapon(items, 'smg'))),
      item,
      mag,
      ...(loaded && { loaded }),
    });
    const cell = (x: number, item: unknown) => ({ x, y: 0, rotated: false, item });
    old.gear.primary1 = gun('sv-98', 5);
    old.stash[0].items = [
      // Another round named stays; an empty one names none (a gun has no round of its own).
      cell(0, gun('m416', 30, 'ammo-556x45-m995')),
      cell(4, gun('akm', 0)),
    ];
    old.mail = [{ id: 'm-1', at: 1, title: 't', text: '', items: [gun('glock-17', 3)], money: 0 }];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.gear.primary1!.loaded).toBe('ammo-762x54r-hpbt');
    const [m416, akm] = p.stash[0]!.items.map((g) => g.item);
    expect(m416!.loaded).toBe('ammo-556x45-m995');
    expect(akm!.loaded).toBeUndefined();
    expect(p.mail![0]!.items[0]!.loaded).toBe('ammo-9mm');
  });

  it('starts the PMC level at 0 and moves British spellings to American (format 18 → 19)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 18;
    delete old.xp;
    const { bodyArmor, ...gear } = old.gear;
    old.gear = { ...gear, bodyArmour: bodyArmor };
    old.vendors = { armourer: { rep: 0.2, spent: 5000 } };
    old.hangar = { 'armour-bench': 2 };
    old.stash[0].items[0].item = { item: 'armour-repair-kit', count: 1, left: 3 };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.xp).toBe(0);
    expect(p.gear.bodyArmor).toBeNull();
    // Started over with everyone's (format 31 → 32).
    expect(p.vendors).toEqual({});
    // Renamed to the armor bench, which format 23 then deleted.
    expect(p.hangar).toEqual({});
    // Renamed to the armor repair kit, which format 28 then named the vest repair kit (ID-13).
    expect(p.stash[0]!.items[0]!.item.item).toBe('vest-repair-kit');
  });

  it('takes out crafting and its four modules (format 22 → 23)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 22;
    old.hangar = { 'power-grid': 2, 'trauma-bay': 1, 'gun-workshop': 1, stash: 1 };
    old.crafts = { 'trauma-bay': { recipe: 'r', item: 'bandage', count: 1, done: 1 } };
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.hangar).toEqual({ 'power-grid': 2, stash: 1 });
    expect(p).not.toHaveProperty('crafts');
  });

  it('takes out the deleted Intel desk, its contracts and drives (format 15 → 16)', () => {
    const old = JSON.parse(JSON.stringify(newProfile(items, kit)));
    old.formatVersion = 15;
    old.hangar = { 'intel-desk': 2, quarters: 1 };
    old.crafts = {
      'intel-desk': { recipe: 'intel-flash-drive', vendor: 'fence', rep: 0.05, done: 1 },
      'trauma-bay': { recipe: 'r', item: 'bandage', count: 1, done: 1 },
    };
    old.contracts = { day: 3, taken: ['scav-sweep'] };
    old.stash[0].items[0].item = { item: 'flash-drive', count: 1 };
    const kept = old.stash[0].items.length - 1;
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p.hangar).toEqual({ stash: 1 });
    expect(p).not.toHaveProperty('crafts');
    expect(p).not.toHaveProperty('contracts');
    expect(p.stash[0]!.items).toHaveLength(kept);
    expect(p.stash[0]!.items.some((g) => g.item.item === 'flash-drive')).toBe(false);
  });
});

describe('checkProfile', () => {
  it('refuses unknown items, oversized stacks and overlaps', () => {
    let p = profile();
    p.gear.pockets.items[0]!.item.item = 'gold-bar';
    expect(checkProfile(items, p)).toMatch(/no item "gold-bar"/);

    p = profile();
    p.gear.pockets.items[0]!.item.count = 1000;
    expect(checkProfile(items, p)).toMatch(/more than a stack/);

    p = profile();
    const vault = p.gear.vault!;
    placeAt(items, vault, createItem(items, 'bandage'), 0, 0, false);
    vault.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'bandage') });
    expect(checkProfile(items, p)).toMatch(/overlaps/);
  });

  it('refuses a full bag in a grid, a resized grid and gear in the wrong slot', () => {
    let p = profile();
    // An empty one is stored rolled up (ID-8): fine anywhere.
    const rig = createItem(items, 'rig');
    expect(addItem(items, p.stash[0]!, rig)).toBe(0);
    expect(checkProfile(items, p)).toBeNull();
    // A full one never is; addItem refuses it, so fill it where it lies.
    addItem(items, rig.grid!, createItem(items, 'watch'));
    expect(checkProfile(items, p)).toMatch(/"rig" can't go in/);

    p = profile();
    p.gear.vault!.w = 6;
    expect(checkProfile(items, p)).toMatch(/vault: must be 2×1/);

    p = profile();
    p.gear.sidearm = p.gear.primary1;
    expect(checkProfile(items, p)).toMatch(/sidearm/);
  });

  it('checks guns, armor and meds against their limits', () => {
    let p = profile();
    (p.gear.primary1 as WeaponState).mag = 31;
    expect(checkProfile(items, p)).toMatch(/more than its magazine/);
    (p.gear.primary1 as WeaponState).attachments.magazine = 'big-mag';
    expect(checkProfile(items, p)).toBeNull();
    (p.gear.sidearm as WeaponState).attachments.magazine = 'big-mag';
    expect(checkProfile(items, p)).toMatch(/doesn't fit/);

    p = profile();
    (p.gear.primary1 as WeaponState).loaded = 'ap-round';
    expect(checkProfile(items, p)).toBeNull();
    (p.gear.primary1 as WeaponState).loaded = 'shell';
    expect(checkProfile(items, p)).toMatch(/doesn't fire "shell"/);
    // Rounds in it are always named: a gun has no round of its own.
    (p.gear.primary1 as WeaponState).mag = 3;
    delete (p.gear.primary1 as WeaponState).loaded;
    expect(checkProfile(items, p)).toMatch(/holds rounds and names none/);

    p = profile();
    p.gear.helmet!.durability = 1e6;
    expect(checkProfile(items, p)).toMatch(/durability/);

    p = profile();
    addItem(items, p.gear.pockets, { item: 'bandage', count: 1, left: 9 });
    expect(checkProfile(items, p)).toMatch(/left/);
  });

  it('refuses money over the limit', () => {
    const p = profile();
    p.money = 9e12;
    expect(checkProfile(items, p)).toMatch(/money/);
  });
});

describe('parseGear', () => {
  it('takes gear straight from the sim and refuses junk', () => {
    const gear = profile().gear;
    expect(parseGear(JSON.parse(JSON.stringify(gear)))).toEqual(gear);
    expect(parseGear({ ...gear, pockets: 'lots' })).toBeNull();
    expect(parseGear({ ...gear, extra: 1 })).toBeNull();
  });
});

describe('itemGained', () => {
  it('lets items move and be used up, but not appear', () => {
    const before = profile();
    const after = profile();
    // Rounds out of the gun into the pockets: the same rounds, loaded rounds counted.
    const rifle = after.gear.primary1 as WeaponState;
    after.gear.pockets.items[0]!.item.count += rifle.mag;
    rifle.mag = 0;
    expect(itemGained(items, before, after)).toBeNull();
    after.gear.pockets.items[0]!.item.count += 1;
    expect(itemGained(items, before, after)).toBe('round');
    after.gear.pockets.items[0]!.item.count -= 1;
    after.gear.vault!.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'watch') });
    expect(itemGained(items, before, after)).toBe('watch');
  });

  it('counts attachments on guns', () => {
    const before = profile();
    const after = profile();
    (after.gear.primary1 as WeaponState).attachments.optic = 'scope';
    expect(itemGained(items, before, after)).toBe('scope');
  });
});

describe('stateGained (T1)', () => {
  const copy = (p: Profile): Profile => JSON.parse(JSON.stringify(p)) as Profile;
  const add = (p: Profile, id: string, extra: Partial<Item> = {}) => {
    const item = { ...createItem(items, id), ...extra };
    addItem(items, p.stash[0]!, item);
    return item;
  };

  it('lets items move, be used up and lose found, but refuses found set on any item', () => {
    const before = profile();
    add(before, 'watch', { found: true });
    add(before, 'watch');
    const after = copy(before);
    expect(stateGained(items, before, after)).toBeNull();
    const watches = after.stash[0]!.items.filter((gi) => gi.item.item === 'watch');
    for (const gi of watches) delete gi.item.found;
    expect(stateGained(items, before, after)).toBeNull();
    for (const gi of watches) gi.item.found = true;
    expect(stateGained(items, before, after)).toMatch(/more "watch" found/);
  });

  it('lets found and plain stacks join, but refuses more found in one', () => {
    const before = profile();
    const page = before.stash[0]!;
    page.items.push(
      { x: 0, y: page.h - 1, rotated: false, item: { item: 'round', count: 30, found: true } },
      { x: 1, y: page.h - 1, rotated: false, item: { item: 'round', count: 20 } },
    );
    const after = copy(before);
    const [found, plain] = after.stash[0]!.items.slice(-2);
    joinStack(plain!.item, found!.item, 30);
    after.stash[0]!.items.splice(-2, 1);
    expect(plain!.item.marks).toEqual({ found: 30 });
    expect(stateGained(items, before, after)).toBeNull();
    plain!.item.marks = { found: 31 };
    expect(stateGained(items, before, after)).toMatch(/more "round" found/);
  });

  it("lets a found part go on and off a gun, but refuses a bought one's mark", () => {
    const before = profile();
    const gun = createWeapon(items, 'rifle');
    addItem(items, before.stash[0]!, gun);
    add(before, 'scope', { found: true });
    const after = copy(before);
    const page = after.stash[0]!;
    page.items = page.items.filter((g) => g.item.item !== 'scope');
    const theirs = page.items.find((g) => g.item.item === 'rifle')!.item;
    theirs.attachments!.optic = 'scope';
    theirs.partMarks = { optic: 'found' };
    expect(stateGained(items, before, after)).toBeNull();
    expect(stateGained(items, after, before)).toBeNull();
    delete before.stash[0]!.items.find((g) => g.item.item === 'scope')!.item.found;
    expect(stateGained(items, before, after)).toMatch(/more "scope" found/);
  });

  it("refuses found on what's fitted to a helmet", () => {
    const before = profile();
    const helmet = add(before, 'full-helmet');
    helmet.fitted = createItem(items, 'goggles');
    const after = copy(before);
    after.stash[0]!.items.at(-1)!.item.fitted!.found = true;
    expect(stateGained(items, before, after)).toMatch(/"goggles" found/);
  });

  it('refuses refilled meds, repair kits and keys, and uses poured from one into another', () => {
    const before = profile();
    add(before, 'medkit', { left: 40 });
    add(before, 'medkit', { left: 60 });
    add(before, 'repair-kit', { left: 10 });
    add(before, 'worn-key', { left: 1 });
    const edit = (fn: (it: Item) => void, id: string) => {
      const after = copy(before);
      fn(after.stash[0]!.items.find((gi) => gi.item.item === id)!.item);
      return stateGained(items, before, after);
    };
    expect(edit((it) => (it.left = 30), 'medkit')).toBeNull();
    expect(edit((it) => (it.left = 100), 'medkit')).toMatch(/"medkit" has more uses/);
    // 40 and 60 into 0 and 100: no more in all, but one has more than either had.
    const poured = copy(before);
    const kits = poured.stash[0]!.items.filter((gi) => gi.item.item === 'medkit');
    kits[0]!.item.left = 0;
    kits[1]!.item.left = 100;
    expect(stateGained(items, before, poured)).toMatch(/"medkit"/);
    expect(edit((it) => (it.left = 50), 'repair-kit')).toMatch(/"repair-kit"/);
    // Left out, a key has no limit.
    expect(edit((it) => delete it.left, 'worn-key')).toMatch(/"worn-key"/);
    expect(edit((it) => delete it.left, 'medkit')).toBeNull(); // 1, as the sim reads it
  });
});

describe('restGear and keptGear', () => {
  it('puts guns down and keeps only the vault after a death', () => {
    const p = profile();
    const gun = p.gear.primary1 as WeaponState;
    gun.reloading = 1.2;
    gun.triggerHeld = true;
    restGear(p.gear);
    expect(gun.reloading).toBe(0);
    expect(gun.triggerHeld).toBe(false);

    addItem(items, p.gear.vault!, createItem(items, 'watch'));
    expect(keptGear(p.gear, true)).toBe(p.gear);
    const kept = keptGear(p.gear, false);
    expect(kept.primary1).toBeNull();
    expect(kept.rig).toBeNull();
    expect(kept.pockets.items).toEqual([]);
    expect(kept.vault?.items.map((g) => g.item.item)).toEqual(['watch']);
    expect(kept.hand).toBe('knife');
    expect(checkProfile(items, { ...p, gear: kept })).toBeNull();
  });
});

describe('settleGuns', () => {
  it('moves a pistol out of a primary slot: to an empty sidearm, else the stash', () => {
    const p = profile();
    // As saved before pistols left the primaries.
    p.gear.primary2 = p.gear.sidearm;
    p.gear.sidearm = null;
    p.gear.hand = 'primary2';
    expect(checkProfile(items, p)).toMatch(/primary2/);
    settleGuns(items, p.gear, p.stash);
    expect(p.gear.primary2).toBeNull();
    expect((p.gear.sidearm as WeaponState | null)?.item).toBe('pistol');
    expect(p.gear.hand).toBe('sidearm');
    expect(checkProfile(items, p)).toBeNull();

    p.gear.primary2 = createItem(items, 'pistol') as WeaponState;
    p.gear.hand = 'primary2';
    settleGuns(items, p.gear, p.stash);
    expect(p.gear.primary2).toBeNull();
    expect(p.gear.hand).toBe('knife');
    expect(p.stash[0]!.items.some((gi) => gi.item.item === 'pistol')).toBe(true);
    expect(checkProfile(items, p)).toBeNull();
  });
});

describe('settleHangarSpace (H4)', () => {
  it('shrinks a vault bigger than the Secure locker gives, moving what hangs off to the stash', () => {
    const p = profile();
    // As saved when the vault was 2×2.
    const vault = p.gear.vault!;
    expect([vault.w, vault.h]).toEqual([2, 1]);
    vault.h = 2;
    placeAt(items, vault, createItem(items, 'bandage'), 0, 0, false);
    placeAt(items, vault, createItem(items, 'watch'), 0, 1, false);
    expect(checkProfile(items, p)).toMatch(/vault: must be 2×1/);
    settleHangarSpace(items, p);
    expect([vault.w, vault.h]).toEqual([2, 1]);
    expect(vault.items.map((g) => g.item.item).sort()).toEqual(['bandage', 'watch']);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('grows the vault a cell a level with the locker, moving nothing', () => {
    const p = profile();
    placeAt(items, p.gear.vault!, createItem(items, 'watch'), 1, 0, false);
    expect(vaultCells(vaultShape(p))).toBe(2);
    for (const [level, size] of [
      [1, [2, 2]],
      [2, [2, 2]],
      [3, [3, 2]],
      [4, [3, 2]],
      [5, [3, 3]],
      [6, [3, 3]],
      [7, [3, 3]],
    ] as const) {
      p.hangar[SECURE_LOCKER] = level;
      expect(checkProfile(items, p)).toMatch(/vault: must be/);
      settleHangarSpace(items, p);
      const v = vaultShape(p);
      expect(vaultCells(v)).toBe(level + 2);
      expect([p.gear.vault!.w, p.gear.vault!.h]).toEqual(size);
      expect(p.gear.vault!.locked ?? []).toEqual(v.locked);
      expect(p.gear.vault!.items[0]).toMatchObject({ x: 1, y: 0 });
      expect(checkProfile(items, p)).toBeNull();
    }
  });

  it("keeps items off the vault's locked cells", () => {
    const p = profile();
    p.hangar[SECURE_LOCKER] = 1; // ## / #.
    settleHangarSpace(items, p);
    const vault = p.gear.vault!;
    expect(isFree(items, vault, 1, 1, 1, 1)).toBe(false);
    expect(isFree(items, vault, 0, 1, 1, 1)).toBe(true);
    // A cell's worth placed on a locked cell (a forged save) is refused.
    vault.items.push({ x: 1, y: 1, rotated: false, item: createItem(items, 'watch') });
    expect(checkProfile(items, p)).toMatch(/outside the grid/);
    // Fewer locked cells than the level has is refused too.
    vault.items.pop();
    vault.locked = [];
    expect(checkProfile(items, p)).toMatch(/vault: must be 2×2 with 1 locked/);
  });

  it('takes away a category page nothing unlocks, moving its items onto the plain pages', () => {
    const p = profile();
    const ammo = createGrid(10, 10);
    ammo.only = 'ammo';
    addItem(items, ammo, createItem(items, 'round', 30));
    p.stash.push(ammo);
    expect(checkProfile(items, p)).toMatch(/category pages/);
    settleHangarSpace(items, p);
    expect(p.stash.map((g) => g.only ?? null)).toEqual([null]);
    expect(p.stash[0]!.items.some((g) => g.item.item === 'round' && g.item.count === 30)).toBe(
      true,
    );
    expect(checkProfile(items, p)).toBeNull();
  });

  it('shrinks pages saved taller than the Stash level gives, moving only what hangs off', () => {
    const p = profile();
    // As saved while page 1 was 10×20.
    const page = p.stash[0]!;
    page.h = 20;
    placeAt(items, page, createItem(items, 'watch'), 8, 5, false);
    placeAt(items, page, createItem(items, 'watch'), 0, 18, false);
    expect(checkProfile(items, p)).toMatch(/stash page 1/);
    settleHangarSpace(items, p);
    expect([page.w, page.h]).toEqual([10, PROFILE.stashRows[0]]);
    expect(page.items.filter((g) => g.item.item === 'watch')).toHaveLength(2);
    expect(page.items.find((g) => g.item.item === 'watch')).toMatchObject({ x: 8, y: 5 });
    expect(checkProfile(items, p)).toBeNull();
  });

  it('auto sort moves loose items onto their category page, topping up stacks', () => {
    const p = profile();
    // Nothing unlocks category pages yet (quest rewards will): added by hand here.
    for (const c of PROFILE.categoryPages) {
      const g = createGrid(c.size[0], c.size[1]);
      g.only = c.only;
      p.stash.push(g);
    }
    const page = p.stash[0]!;
    page.items = [];
    addItem(items, page, createItem(items, 'round', 40));
    addItem(items, page, createItem(items, 'bandage'));
    addItem(items, page, createItem(items, 'watch'));
    addItem(items, p.stash[2]!, createItem(items, 'round', 30));
    expect(sortToCategoryPages(items, p)).toBe(true);
    expect(page.items.map((g) => g.item.item)).toEqual(['watch']);
    expect(p.stash[2]!.items.reduce((n, g) => n + g.item.count, 0)).toBe(70);
    expect(p.stash[3]!.items.map((g) => [g.item.item, g.item.count])).toEqual([['bandage', 1]]);
    expect(sortToCategoryPages(items, p)).toBe(false);
  });
});

describe('settleBags', () => {
  it("gives a bag saved before its sections its def's shape, moving what crosses them", () => {
    const p = profile();
    const rig = createItem(items, 'pouch-rig');
    expect(rig.grid!.sections).toHaveLength(3);
    // As saved before it had sections: a pistol lying across two pouches.
    delete rig.grid!.sections;
    placeAt(items, rig.grid!, createItem(items, 'pistol'), 0, 0, false);
    placeAt(items, rig.grid!, createItem(items, 'bandage'), 2, 1, false);
    p.gear.rig = rig as typeof p.gear.rig;
    // And one on a stash page, with a medkit that still fits.
    const stored = createItem(items, 'pouch-rig');
    delete stored.grid!.sections;
    placeAt(items, stored.grid!, createItem(items, 'medkit'), 1, 0, false);
    addItem(items, p.stash[0]!, stored);
    expect(checkProfile(items, p)).toMatch(/must be 3×2 in 3 sections/);
    settleBags(items, p.gear, p.stash);
    expect(rig.grid!.sections).toHaveLength(3);
    // The pistol turned upright in the first free pouch; the bandage stayed.
    expect(rig.grid!.items).toMatchObject([
      { x: 2, y: 1, item: { item: 'bandage' } },
      { x: 0, y: 0, rotated: true, item: { item: 'pistol' } },
    ]);
    expect(stored.grid!.items).toMatchObject([{ x: 1, y: 0, item: { item: 'medkit' } }]);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('lets backpacks saved before 2026-11-10 take empty bags, and only backpacks', () => {
    const p = profile();
    const pack = createItem(items, 'backpack');
    expect(pack.grid!.bags).toBe(true);
    expect(createItem(items, 'rig').grid!.bags).toBeUndefined();
    delete pack.grid!.bags;
    p.gear.backpack = pack as typeof p.gear.backpack;
    expect(checkProfile(items, p)).toMatch(/must take bags/);
    settleBags(items, p.gear, p.stash);
    expect(pack.grid!.bags).toBe(true);
    expect(addItem(items, pack.grid!, createItem(items, 'rig'))).toBe(0);
    expect(checkProfile(items, p)).toBeNull();
    // A rig claiming to take bags is refused, and so are pockets.
    p.gear.rig!.grid!.bags = true;
    expect(checkProfile(items, p)).toMatch(/mustn't take bags/);
    delete p.gear.rig!.grid!.bags;
    p.gear.pockets.bags = true;
    expect(checkProfile(items, p)).toMatch(/can't take bags/);
  });
});

describe('settlePockets', () => {
  it('splits old 4×1 pockets into five slots, moving anything bigger than 1×1 to the stash', () => {
    const p = profile();
    // As saved when the pockets were one 4×1 grid: the kit's rounds and bandage, and a
    // scope (2×1) beside them.
    const pockets = p.gear.pockets;
    pockets.w = 4;
    delete pockets.sections;
    placeAt(items, pockets, createItem(items, 'scope'), 2, 0, false);
    expect(checkProfile(items, p)).toMatch(/pockets: must be 5×1 in 5 sections/);
    settlePockets(items, p.gear, p.stash);
    expect(p.gear.pockets).toMatchObject({ w: 5, h: 1, sections: POCKET_SECTIONS });
    expect(pockets.items.map((g) => g.item.item).sort()).toEqual(['bandage', 'round']);
    expect(p.stash[0]!.items.some((g) => g.item.item === 'scope')).toBe(true);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('leaves any other shape alone', () => {
    const p = profile();
    p.gear.pockets.w = 8;
    delete p.gear.pockets.sections;
    settlePockets(items, p.gear, p.stash);
    expect(p.gear.pockets.w).toBe(8);
    expect(checkProfile(items, p)).toMatch(/pockets: must be 5×1/);
  });
});

describe('settleFits', () => {
  it('moves items that grew out of their spots: in the grid, else to the stash', () => {
    const p = profile();
    const bag = createItem(items, 'backpack');
    p.gear.backpack = bag as typeof p.gear.backpack;
    const grid = bag.grid!;
    // As saved when a rifle was 4×1: one on row 0 with a watch under it (now overlapped).
    grid.items.push({ x: 0, y: 1, rotated: false, item: createItem(items, 'watch') });
    grid.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'rifle') });
    // And one in the pockets, which are 1 tall: no room there, so it goes to the stash.
    p.gear.pockets.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'rifle') });
    expect(checkProfile(items, p)).toMatch(/outside the grid or overlaps/);
    settleFits(items, p.gear, p.stash);
    expect(grid.items).toMatchObject([
      { x: 0, y: 1, item: { item: 'watch' } },
      { x: 0, y: 2, item: { item: 'rifle' } },
    ]);
    // The kit's rounds and bandage were there first: the rifle moves.
    expect(p.gear.pockets.items.some((g) => g.item.item === 'rifle')).toBe(false);
    expect(p.stash[0]!.items.filter((g) => g.item.item === 'rifle')).toHaveLength(1);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('spills what the full stash has no room for, instead of leaving it overlapped', () => {
    const p = profile();
    const page = p.stash[0]!;
    page.items = [];
    // Fill the page with watches, then lay a rifle over the first (as saved before it grew).
    for (;;) if (addItem(items, page, createItem(items, 'watch')) > 0) break;
    const rifle = createItem(items, 'rifle');
    page.items.push({ x: 0, y: 0, rotated: false, item: rifle });
    const spill: Item[] = [];
    settleFits(items, p.gear, p.stash, spill);
    expect(spill).toEqual([rifle]);
    expect(page.items.some((g) => g.item === rifle)).toBe(false);
    expect(checkProfile(items, p)).toBeNull();
  });
});

describe('retiring visors (format 35 → 36)', () => {
  const load = (p: unknown) =>
    loadContent(
      PROFILE_FORMAT,
      JSON.parse(JSON.stringify({ ...(p as object), formatVersion: 35 })),
      'profile',
    );
  const at = { x: 0, y: 0, rotated: false };

  it('pays for every visor in one Mail message, and keeps what each helmet had left', () => {
    const p = profile();
    const stored = p.stash[0]!.items.length;
    p.gear.helmet = {
      item: 'heavy-helmet',
      count: 1,
      durability: 60,
      fitted: { item: 'heavy-visor', count: 1, durability: 35 },
    };
    p.stash[0]!.items.push(
      { ...at, x: 9, y: 9, item: { item: 'face-shield', count: 1, durability: 0 } },
      // Half worn, and repaired down to a lower max.
      { ...at, x: 7, y: 9, item: { item: 'riot-helmet', count: 1, durability: 15, max: 24 } },
      {
        ...at,
        x: 5,
        y: 9,
        item: {
          item: 'combat-helmet',
          count: 1,
          durability: 50,
          fitted: { item: 'nvg-monocular', count: 1 },
        },
      },
    );
    p.mail = [
      {
        id: 'm-4',
        at: 1,
        title: 'T',
        text: '',
        money: 0,
        items: [{ item: 'heavy-visor', count: 1, durability: 35 }],
      },
    ];
    const out = load(p);
    expect(JSON.stringify([out.gear, out.stash])).not.toMatch(/visor|face-shield/);
    expect(out.gear.helmet).toEqual({ item: 'heavy-helmet', count: 1, durability: 66 });
    const [riot, combat] = out.stash[0]!.items.slice(stored).map((g) => g.item);
    expect(riot).toMatchObject({ durability: 17, max: 27.2 });
    // Goggles stay on, and a helmet without a mask is as it was.
    expect(combat).toMatchObject({ durability: 50, fitted: { item: 'nvg-monocular' } });
    expect(out.mail).toHaveLength(2);
    expect(out.mail![0]!.items).toEqual([]);
    expect(out.mail![1]).toMatchObject({ id: 'm-5', items: [], money: 14000 + 14000 + 1 });
    expect(out.mail![1]!.text).toContain('2 × Heavy visor ($14,000)');
  });

  it('says nothing to a player who had none', () => {
    const p = profile();
    const had = p.mail?.length ?? 0;
    expect(load(p).mail?.length ?? 0).toBe(had);
  });
});

describe('retireKnife (format 30 → 31)', () => {
  /** A profile as format 30 stored it: the knife in its slot, and loose ones an admin gave. */
  function old() {
    const p = profile();
    p.gear.hand = 'knife';
    const knife = { item: 'knife', count: 1 };
    const at = { x: 0, y: 0, rotated: false };
    addItem(items, p.gear.vault!, createItem(items, 'watch'));
    const watches = p.stash[0]!.items.length;
    p.stash[0]!.items.push({ ...at, x: 9, y: 9, item: { ...knife } });
    p.stash[0]!.items.push({ ...at, x: 7, y: 9, item: { item: 'small-vault', count: 1 } });
    p.mail = [
      {
        id: 'm-1',
        at: 1,
        title: 'T',
        text: '',
        money: 0,
        items: [knife, createItem(items, 'watch')],
      },
    ];
    return { raw: { ...p, formatVersion: 30, gear: { ...p.gear, knife } }, watches };
  }

  it('takes the knife out of the gear and loose ones out of the stash and Mail', () => {
    const { raw, watches } = old();
    const p = loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(raw)), 'profile');
    expect(p.gear).not.toHaveProperty('knife');
    expect(p.gear.hand).toBe('knife');
    expect(p.stash[0]!.items).toHaveLength(watches);
    expect(p.mail![0]!.items.map((i) => i.item)).toEqual(['watch']);
    // The vault is its grid, as it was.
    expect(p.gear.vault!.items.map((g) => g.item.item)).toEqual(['watch']);
    expect(JSON.stringify(p)).not.toMatch(/"item":"(knife|small-vault)"/);
    expect(checkProfile(items, p)).toBeNull();
  });

  it('reads gear a raid server on older code sends', () => {
    const gear = parseGear(old().raw.gear);
    expect(gear).not.toBeNull();
    expect(gear).not.toHaveProperty('knife');
  });

  it('starts quests and vendor standing over once (format 31), keeping everything else', () => {
    const now = newProfile(items, kit) as unknown as Record<string, unknown>;
    const old = JSON.parse(JSON.stringify(now)) as Record<string, unknown>;
    Object.assign(old, {
      formatVersion: 31,
      money: 1234,
      xp: 5678,
      hangar: { stash: 2 },
      quests: {
        'street-sweep': { status: 'done' },
        contractors: { status: 'active', progress: {} },
      },
      vendors: { fence: { rep: 0.4, spent: 500_000, level: 3 } },
    });
    (old.gear as Record<string, unknown>).quest = [{ item: 'notes', count: 1, banked: true }];
    const p = loadContent(PROFILE_FORMAT, old, 'p');
    expect(p).toMatchObject({
      money: 1234,
      xp: 5678,
      hangar: { stash: 2 },
      quests: {},
      vendors: {},
    });
    expect(p.gear.quest).toBeUndefined();
    expect(p.stash).toEqual(now.stash);
    // Saved again as this format, what's done since stays.
    p.quests['street-sweep'] = { status: 'done' };
    expect(loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(p)), 'p').quests).toEqual(
      p.quests,
    );
  });
});
