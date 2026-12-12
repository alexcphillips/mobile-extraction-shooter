import { describe, expect, it } from 'vitest';
import { loadContent } from './content/format';
import { STARTING_KIT_FORMAT } from './content/starting-kits';
import { addItem, countOf, createGrid, placeAt } from './inventory/grid';
import {
  PROFILE,
  PROFILE_FORMAT,
  checkProfile,
  itemGained,
  newProfile,
  settleHangarSpace,
  stashPageHeights,
  STASH_TOP,
  STASH_MODULE,
  type Profile,
} from './profile';
import { createItem } from './sim/create-item';
import type { InventoryAction, Owner } from './sim/looting';
import { applyStash, openStash, stashGridOf, stashOwner } from './stash';
import { TEST_ITEMS as items } from './sim/test-items';

const kit = loadContent(
  STARTING_KIT_FORMAT,
  {
    formatVersion: 1,
    id: 'test',
    money: 0,
    gear: { primary1: 'rifle', helmet: 'helmet', backpack: 'backpack' },
    carried: [{ item: 'round', count: 60 }],
    stash: [{ item: 'pistol' }, { item: 'scope' }, { item: 'watch' }],
    loaded: { rifle: 'round', pistol: 'round' },
  },
  'test.json',
);

/** An ammo case (category page), as a quest reward will give one. */
function ammoCase() {
  const g = createGrid(10, 10);
  g.only = 'ammo' as const;
  return g;
}

function profile(): Profile {
  return loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(newProfile(items, kit))), 'p');
}

const self: Owner = { kind: 'self' };
const stash = { owner: stashOwner(0), grid: 'loot' } as const;
const page1 = { owner: stashOwner(1), grid: 'loot' } as const;

describe('the stash', () => {
  it('moves items between the stash and the gear, editing the profile', () => {
    const p = profile();
    const before = JSON.parse(JSON.stringify(p)) as Profile;
    const s = openStash(p);
    const pistol = p.stash[0]!.items.findIndex((g) => g.item.item === 'pistol');
    // A double-tapped pistol goes in the sidearm slot.
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { ...stash, index: pistol, item: 'pistol' },
        to: self,
      }),
    ).toBe(true);
    expect(p.gear.sidearm?.item).toBe('pistol');
    // The helmet into the stash, and the scope onto the rifle, from the stash.
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, slot: 'helmet', item: 'helmet' },
        to: stashOwner(0),
      }),
    ).toBe(true);
    expect(p.gear.helmet).toBeNull();
    const scope = p.stash[0]!.items.findIndex((g) => g.item.item === 'scope');
    expect(
      applyStash(s, items, {
        type: 'attach',
        gun: { owner: self, slot: 'primary1', item: 'rifle' },
        from: { ...stash, index: scope, item: 'scope' },
      }),
    ).toBe(true);
    expect(p.gear.primary1?.attachments?.optic).toBe('scope');
    // Still a valid profile, with nothing made from nothing: the server takes it.
    expect(checkProfile(items, p)).toBeNull();
    expect(itemGained(items, before, p)).toBeNull();
  });

  it('equips a double-tapped headset into its empty slot', () => {
    const p = profile();
    const s = openStash(p);
    addItem(items, p.stash[0]!, createItem(items, 'headset'));
    const at = p.stash[0]!.items.findIndex((g) => g.item.item === 'headset');
    expect(p.gear.headset).toBeNull();
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { ...stash, index: at, item: 'headset' },
        to: self,
      }),
    ).toBe(true);
    expect(p.gear.headset?.item).toBe('headset');
  });

  it('swaps a double-tapped helmet with the one worn, the old one where the new one was', () => {
    const p = profile();
    addItem(items, p.stash[0]!, createItem(items, 'full-helmet'));
    const before = JSON.parse(JSON.stringify(p)) as Profile;
    const s = openStash(p);
    const at = p.stash[0]!.items.findIndex((g) => g.item.item === 'full-helmet');
    const { x, y } = p.stash[0]!.items[at]!;
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { ...stash, index: at, item: 'full-helmet' },
        to: self,
      }),
    ).toBe(true);
    expect(p.gear.helmet?.item).toBe('full-helmet');
    const old = p.stash[0]!.items.find((g) => g.item.item === 'helmet');
    expect([old?.x, old?.y]).toEqual([x, y]);
    expect(p.gear.backpack!.grid!.items.some((g) => g.item.item === 'helmet')).toBe(false);
    expect(itemGained(items, before, p)).toBeNull();
  });

  it('unloads a gun in the stash without making rounds', () => {
    const p = profile();
    const before = JSON.parse(JSON.stringify(p)) as Profile;
    const s = openStash(p);
    const pistol = p.stash[0]!.items.findIndex((g) => g.item.item === 'pistol');
    const loaded = p.stash[0]!.items[pistol]!.item.mag!;
    expect(
      applyStash(s, items, {
        type: 'unload',
        gun: { ...stash, index: pistol, item: 'pistol' },
      }),
    ).toBe(true);
    expect(p.stash[0]!.items[pistol]!.item.mag).toBe(0);
    expect(countOf(p.gear.pockets, 'round') + countOf(p.gear.backpack!.grid!, 'round')).toBe(
      60 + loaded,
    );
    expect(itemGained(items, before, p)).toBeNull();
  });

  it('never drops on the ground, and keeps the knife', () => {
    const p = profile();
    const s = openStash(p);
    const drop: InventoryAction = {
      type: 'quick',
      from: { owner: self, slot: 'primary1', item: 'rifle' },
      to: { kind: 'ground' },
    };
    expect(applyStash(s, items, drop)).toBe(false);
    expect(
      applyStash(s, items, {
        type: 'move',
        from: { owner: self, slot: 'helmet', item: 'helmet' },
        to: { owner: { kind: 'ground' } },
      }),
    ).toBe(false);
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, slot: 'knife', item: 'knife' },
        to: stashOwner(0),
      }),
    ).toBe(false);
    expect(p.gear.knife?.item).toBe('knife');
    expect(p.gear.primary1?.item).toBe('rifle');
    expect(p.gear.helmet?.item).toBe('helmet');
    expect(countOf(p.stash[0]!, 'knife')).toBe(0);
  });

  it("puts what the inventory would drop into the stash, or refuses if there's no room", () => {
    const p = profile();
    const s = openStash(p);
    const scope = p.stash[0]!.items.findIndex((g) => g.item.item === 'scope');
    applyStash(s, items, {
      type: 'attach',
      gun: { owner: self, slot: 'primary1', item: 'rifle' },
      from: { ...stash, index: scope, item: 'scope' },
    });
    // Pockets and backpack full: taken off "into what you carry", it lands in the stash.
    for (const grid of [p.gear.pockets, p.gear.backpack!.grid!]) {
      while (addItem(items, grid, createItem(items, 'watch')) === 0);
    }
    const off: InventoryAction = {
      type: 'detach',
      gun: { owner: self, slot: 'primary1', item: 'rifle' },
      slot: 'optic',
      part: 'scope',
      to: null,
    };
    expect(applyStash(s, items, off)).toBe(true);
    expect(countOf(p.stash[0]!, 'scope')).toBe(1);
    expect(s.sim.ground).toEqual([]);

    // With the stash full too, nothing changes.
    const again = p.stash[0]!.items.findIndex((g) => g.item.item === 'scope');
    applyStash(s, items, {
      type: 'attach',
      gun: { owner: self, slot: 'primary1', item: 'rifle' },
      from: { ...stash, index: again, item: 'scope' },
    });
    while (addItem(items, p.stash[0]!, createItem(items, 'watch')) === 0);
    const full = JSON.stringify(p);
    expect(applyStash(s, items, off)).toBe(false);
    expect(JSON.stringify(p)).toBe(full);
    expect(p.gear.primary1?.attachments?.optic).toBe('scope');
  });

  it('leaves the hand alone, but for the knife when its slot is emptied', () => {
    const p = profile();
    const s = openStash(p);
    expect(p.gear.hand).toBe('primary1');
    applyStash(s, items, {
      type: 'quick',
      from: { owner: self, slot: 'primary1', item: 'rifle' },
      to: stashOwner(0),
    });
    expect(p.gear.hand).toBe('knife');
    const pistol = p.stash[0]!.items.findIndex((g) => g.item.item === 'pistol');
    applyStash(s, items, {
      type: 'quick',
      from: { ...stash, index: pistol, item: 'pistol' },
      to: self,
    });
    // A gun put on isn't taken out for you: the knife stays in hand.
    expect(p.gear.hand).toBe('knife');
  });

  it('loads even the gun in hand at once, from rounds anywhere in the stash', () => {
    const p = profile();
    const s = openStash(p);
    addItem(items, p.stash[0]!, createItem(items, 'ap-round', 50));
    const index = p.stash[0]!.items.findIndex((g) => g.item.item === 'ap-round');
    const action: InventoryAction = {
      type: 'load',
      gun: { owner: self, slot: 'primary1', item: 'rifle' },
      from: { ...stash, index, item: 'ap-round' },
    };
    expect(applyStash(s, items, action)).toBe(true);
    expect(p.gear.primary1).toMatchObject({ mag: 30, loaded: 'ap-round', reloading: 0 });
    expect(countOf(p.stash[0]!, 'ap-round')).toBe(20);
    // The 30 rounds it had went into what's carried.
    expect(countOf(p.gear.pockets, 'round') + countOf(p.gear.backpack!.grid!, 'round')).toBe(90);
  });

  it('repairs at once, spending the kit unless the infinite consumables cheat is on', () => {
    const p = profile();
    const s = openStash(p);
    addItem(items, p.stash[0]!, createItem(items, 'repair-kit'));
    const index = p.stash[0]!.items.findIndex((g) => g.item.item === 'repair-kit');
    const action: InventoryAction = {
      type: 'repair',
      kit: { ...stash, index, item: 'repair-kit' },
      armor: { owner: self, slot: 'helmet', item: 'helmet' },
    };
    p.gear.helmet!.durability = 10;
    s.player.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: false,
      infiniteConsumables: true,
    };
    expect(applyStash(s, items, action)).toBe(true);
    expect(p.gear.helmet!.durability).toBe(30);
    expect(p.stash[0]!.items[index]!.item.left).toBe(50);
    p.gear.helmet!.durability = 10;
    delete s.player.admin;
    expect(applyStash(s, items, action)).toBe(true);
    expect(p.stash[0]!.items[index]!.item.left).toBe(30);
  });

  it('sends a double-tap to the page shown, then the others', () => {
    const p = profile();
    // The stash's one page, and an ammo case as the second tab.
    p.stash.push(ammoCase());
    const s = openStash(p);
    // The case shown and full: the helmet goes to page 1.
    while (addItem(items, p.stash[1]!, createItem(items, 'round', 100)) === 0);
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, slot: 'helmet', item: 'helmet' },
        to: stashOwner(1),
      }),
    ).toBe(true);
    expect(countOf(p.stash[0]!, 'helmet')).toBe(1);
    // A stack split across pages: room for some on the case and the rest on the page.
    p.stash[1]!.items.splice(-1, 1);
    const rounds = p.gear.pockets.items.findIndex((g) => g.item.item === 'round');
    const n = p.gear.pockets.items[rounds]!.item.count;
    p.stash[1]!.items.push({
      x: PROFILE.stash[0] - 1,
      y: p.stash[1]!.h - 1,
      rotated: false,
      item: createItem(items, 'round', 40),
    });
    const before = countOf(p.stash[1]!, 'round') + countOf(p.stash[0]!, 'round');
    applyStash(
      s,
      items,
      {
        type: 'quick',
        from: { owner: self, grid: 'pockets', index: rounds, item: 'round' },
        to: stashOwner(1),
      },
      1,
    );
    expect(countOf(p.stash[1]!, 'round') + countOf(p.stash[0]!, 'round')).toBe(before + n);
    expect(countOf(p.gear.pockets, 'round')).toBe(0);
    // And dragged from page 2 to page 1, as on any loot container.
    const at = p.stash[1]!.items.findIndex((g) => g.item.item === 'round');
    expect(
      applyStash(s, items, {
        type: 'move',
        from: { ...page1, index: at, item: 'round' },
        to: { ...stash, x: PROFILE.stash[0] - 1, y: 0, rotated: false },
      }),
    ).toBe(true);
    // Nothing unlocks cases yet (quest rewards will): only that is wrong.
    expect(checkProfile(items, p)).toMatch(/category pages/);
  });

  it('moves part of a stack by double-tap, on to the next page when one is full', () => {
    const p = profile();
    // The stash's one page, and an ammo case as the second tab.
    p.stash.push(ammoCase());
    const s = openStash(p);
    // The case full, with room for 10 more rounds on its last stack.
    while (addItem(items, p.stash[1]!, createItem(items, 'round', 100)) === 0);
    p.stash[1]!.items.splice(-1, 1);
    p.stash[1]!.items.push({
      x: PROFILE.stash[0] - 1,
      y: p.stash[1]!.h - 1,
      rotated: false,
      item: createItem(items, 'round', 90),
    });
    const inCase = countOf(p.stash[1]!, 'round');
    const rounds = p.gear.pockets.items.findIndex((g) => g.item.item === 'round');
    const from = { owner: self, grid: 'pockets', index: rounds, item: 'round' } as const;
    expect(applyStash(s, items, { type: 'quick', from, to: stashOwner(1), count: 30 }, 1)).toBe(
      true,
    );
    expect(countOf(p.gear.pockets, 'round')).toBe(30);
    expect(countOf(p.stash[1]!, 'round')).toBe(inCase + 10);
    expect(countOf(p.stash[0]!, 'round')).toBe(20);
    expect(applyStash(s, items, { type: 'split', at: from, count: 10 })).toBe(true);
    expect(countOf(p.gear.pockets, 'round')).toBe(30);
    expect(p.gear.pockets.items.filter((g) => g.item.item === 'round')).toHaveLength(2);
    // Nothing unlocks cases yet (quest rewards will): only that is wrong.
    expect(checkProfile(items, p)).toMatch(/category pages/);
  });

  it('moves items in and out of a backpack stored in the stash', () => {
    const p = profile();
    const before = JSON.parse(JSON.stringify(p)) as Profile;
    const s = openStash(p);
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, slot: 'backpack', item: 'backpack' },
        to: stashOwner(0),
      }),
    ).toBe(true);
    const at = p.stash[0]!.items.findIndex((g) => g.item.item === 'backpack');
    const inBag = { ...stash, inside: { index: at, item: 'backpack' } };
    expect(stashGridOf(p, inBag)).toBe(p.stash[0]!.items[at]!.item.grid);
    // Not if what's there isn't what the sender saw.
    expect(stashGridOf(p, { ...stash, inside: { index: at, item: 'rig' } })).toBeNull();
    const watch = p.stash[0]!.items.findIndex((g) => g.item.item === 'watch');
    expect(
      applyStash(s, items, {
        type: 'move',
        from: { ...stash, index: watch, item: 'watch' },
        to: { ...inBag, x: 0, y: 0, rotated: false },
      }),
    ).toBe(true);
    // Moving the watch out shifted the backpack down one.
    const at2 = p.stash[0]!.items.findIndex((g) => g.item.item === 'backpack');
    const bag = p.stash[0]!.items[at2]!.item.grid!;
    expect(countOf(bag, 'watch')).toBe(1);
    // A double-tap from the backpack goes into what you carry.
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { ...stash, inside: { index: at2, item: 'backpack' }, index: 0, item: 'watch' },
        to: self,
      }),
    ).toBe(true);
    expect(countOf(bag, 'watch')).toBe(0);
    expect(countOf(p.gear.pockets, 'watch')).toBe(1);
    // And a double-tap of yours into the open backpack goes into it, not the page.
    const w = p.gear.pockets.items.findIndex((g) => g.item.item === 'watch');
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, grid: 'pockets', index: w, item: 'watch' },
        to: stashOwner(0),
        inside: { index: at2, item: 'backpack' },
      }),
    ).toBe(true);
    expect(countOf(bag, 'watch')).toBe(1);
    expect(itemGained(items, before, p)).toBeNull();
    // A full backpack refuses it rather than the page taking it.
    while (addItem(items, bag, createItem(items, 'round', 60)) === 0);
    const r = p.gear.pockets.items.findIndex((g) => g.item.item === 'round');
    const n = countOf(p.stash[0]!, 'round');
    expect(
      applyStash(s, items, {
        type: 'quick',
        from: { owner: self, grid: 'pockets', index: r, item: 'round' },
        to: stashOwner(0),
        inside: { index: at2, item: 'backpack' },
      }),
    ).toBe(false);
    expect(countOf(p.stash[0]!, 'round')).toBe(n);
    expect(checkProfile(items, p)).toBeNull();
  });
});

describe('stash pages', () => {
  it('grows by rows a Stash level, up to the one full page', () => {
    const p = profile();
    const heights = () => p.stash.map((g) => g.h);
    expect(heights()).toEqual([PROFILE.stashRows[0]]);
    const marker = createItem(items, 'watch');
    placeAt(items, p.stash[0]!, marker, 9, 13, false);
    for (let level = 1; level <= STASH_TOP; level++) {
      p.hangar[STASH_MODULE] = level;
      // A level's rows are missing until it's settled (the upgrade does that).
      expect(checkProfile(items, p)).toMatch(/stash page/);
      settleHangarSpace(items, p);
      expect(checkProfile(items, p)).toBeNull();
      expect(heights()).toEqual(stashPageHeights(level));
      expect(heights().reduce((a, b) => a + b, 0)).toBe(PROFILE.stashRows[level]);
    }
    // Growing moves nothing.
    expect(p.stash[0]!.items.find((g) => g.item === marker)).toMatchObject({ x: 9, y: 13 });
    expect(heights()).toEqual([40]);
    // A level past the top gives no more.
    p.hangar[STASH_MODULE] = STASH_TOP + 2;
    settleHangarSpace(items, p);
    expect(heights()).toEqual([40]);
    // One more page than the level gives is refused, as is one fewer, or a taller one.
    p.stash.unshift(createGrid(PROFILE.stash[0], PROFILE.stash[1], true));
    expect(checkProfile(items, p)).toMatch(/stash pages/);
    p.stash.splice(0, 2);
    expect(checkProfile(items, p)).toMatch(/stash pages/);
    // A page taller than the level gives.
    p.stash.push(createGrid(PROFILE.stash[0], PROFILE.stash[1], true));
    p.hangar[STASH_MODULE] = 1;
    expect(checkProfile(items, p)).toMatch(/stash page 1: must be 10×16/);
  });

  it('turns an old one-grid stash into the first page', () => {
    const old = JSON.parse(JSON.stringify(profile())) as Record<string, unknown>;
    old.formatVersion = 1;
    old.stash = (old.stash as unknown[])[0];
    const p = loadContent(PROFILE_FORMAT, old, 'old');
    expect(p.stash).toHaveLength(1);
    // Every later migration runs too: format 6 turned the pistol into an M9A3.
    expect(p.stash[0]!.items.map((g) => g.item.item)).toEqual(['m9a3', 'scope', 'watch']);
  });
});
