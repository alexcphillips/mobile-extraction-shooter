import {
  CollisionWorld,
  GEAR,
  LOOT_GUN_MAX_LEVEL,
  VAULT_ITEM,
  VENDOR,
  spawnProblems,
  ammoDef,
  buyPrice,
  caliberOf,
  createLootGun,
  createState,
  createRng,
  createWeaponStats,
  itemDef,
  isFactory,
  newProfile,
  PROFILE,
  STASH_MODULE,
  equipLoadout,
  exposedSpawns,
  SCAV_WAVES,
  heldWeapon,
  loadedAmmo,
  lootRounds,
  weaponStats,
  spawnCharacter,
  armorOf,
  repairKindOf,
} from '@mes/shared';
import { describe, expect, it } from 'vitest';
import {
  checkDoorKeys,
  checkQuestMarkers,
  checkEnemySpawns,
  checkLootContainers,
  itemOrigins,
  loadEnemies,
  loadHangar,
  loadItems,
  loadLootTables,
  loadMap,
  loadQuests,
  loadRaid,
  loadStartingKit,
  loadVendors,
  mapIds,
  raidIds,
} from './content';
import { loadTestMap } from './test/test-map';

// Validates every file in content/ the way the game loads it.
describe('content', () => {
  it.each(mapIds())('map %s leaves no player spawn without an extraction', (id) => {
    expect(spawnProblems(loadMap(id))).toEqual([]);
  });

  it.each(mapIds())('map %s loads, compiles and builds a collision world', (id) => {
    const map = loadMap(id);
    expect(() => new CollisionWorld(map.world)).not.toThrow();
    // A map may go without player spawns only while it's being laid out: every raid on it
    // dev-only (the user's call for Port, 2026-12-02). A raid players get needs somewhere to start.
    if (!map.markers.some((m) => m.type === 'playerSpawn'))
      expect(raidIds().filter((r) => loadRaid(r).map === id && !loadRaid(r).dev)).toEqual([]);
    expect(new Set(map.markers.map((m) => m.id)).size).toBe(map.markers.length);
    expect(() => checkEnemySpawns(map)).not.toThrow();
    expect(() => checkDoorKeys(map)).not.toThrow();
    expect(() => checkLootContainers(map)).not.toThrow();
    // Since 2026-11-17 (the user's call) the sim keeps what starts clear of the spawns
    // players actually used (enemyClearance, out of sight; sim/waves.ts startEnemies), so a
    // map may have more spawn points than a raid uses. What's checked here: no enemy spawn
    // so close to a player spawn that it could never start (SCAV_WAVES.minDistance).
    expect(
      exposedSpawns(map.markers, new CollisionWorld(map.world), map.enemyClearance).filter(
        (e) => e.distance < SCAV_WAVES.minDistance,
      ),
    ).toEqual([]);
  });

  it('enemy types and loadouts load and their references are sound', () => {
    expect(loadEnemies().types.size).toBeGreaterThan(0);
  });

  it('Jug (AI-7): his RPK-16 holds 100 with his drum, in his mask and plates', () => {
    const items = loadItems();
    const { types, loadouts } = loadEnemies();
    const jug = types.get('jug')!;
    expect(jug.faction).toBe('boss');
    const state = createState(1);
    const world = new CollisionWorld(loadTestMap().world);
    const c = spawnCharacter(state, world, 0, 0);
    equipLoadout(c, items, loadouts.get(jug.loadout)!, createRng(1));
    const w = heldWeapon(c)!;
    expect(w.item).toBe('rpk-16');
    expect(weaponStats(items, w, createWeaponStats()).magazine).toBe(100);
    expect(w.mag).toBe(100);
    expect([c.gear.helmet?.item, c.gear.bodyArmor?.item]).toEqual(['jug-mask', 'jug-armor']);
    const mask = items.get('jug-mask');
    expect(mask?.type === 'armor' && mask.level === 6 && mask.mask?.muffle).toBeTruthy();
  });

  it('items load and their references are sound', () => {
    expect(loadItems().size).toBeGreaterThan(0);
  });

  it("a gun's own magazine is never an item: no loot table, vendor, kit, loadout or quest names one (ID-10)", () => {
    const own = new Set([...loadItems().values()].filter((d) => isFactory(d)).map((d) => d.id));
    // Every content file but the items themselves and the maps (no item ids in them).
    const files = import.meta.glob<string>(
      ['../../../content/**/*.json', '!../../../content/items/**', '!../../../content/maps/**'],
      { query: '?raw', import: 'default', eager: true },
    );
    const found: string[] = [];
    for (const [path, text] of Object.entries(files))
      for (const id of own) if (text.includes(`"${id}"`)) found.push(`${path}: ${id}`);
    expect(own.size).toBeGreaterThan(0);
    expect(found).toEqual([]);
  });

  it('every rig and backpack has a rolled model (ID-8: scripts/rolled-models.mjs writes them)', () => {
    const missing = [...loadItems().values()]
      .filter((d) => d.type === 'container' && d.slot !== 'vault' && !d.rolledModel)
      .map((d) => d.id);
    expect(missing).toEqual([]);
  });

  it("the vault's item is a vault the size of the starting vault's grid", () => {
    const def = loadItems().get(VAULT_ITEM);
    expect(def).toMatchObject({ type: 'container', slot: 'vault', grid: [...GEAR.vault] });
  });

  it('loot tables load and their items are sound', () => {
    expect(loadLootTables().size).toBeGreaterThan(0);
  });

  it('within a rarity, a pricier loot item is never likelier in a table than a cheaper one', () => {
    // Rarity is a value tier, not a drop chance: weight alone sets the chance, and inside
    // one rarity it falls as value rises (docs/features/looting.md). Gear is left out.
    const items = loadItems();
    const wrong: string[] = [];
    for (const t of loadLootTables().values()) {
      const loot = t.items
        .map((e) => ({ e, def: items.get(e.item)! }))
        .filter(({ def }) => def.type === 'loot' && !def.money);
      for (const a of loot)
        for (const b of loot)
          if (a.def.rarity === b.def.rarity && b.def.value > a.def.value && b.e.weight > a.e.weight)
            wrong.push(
              `${t.id}: ${b.e.item} (${b.e.weight}) is likelier than cheaper ${a.e.item} (${a.e.weight})`,
            );
    }
    expect(wrong).toEqual([]);
  });

  it('every gun in a loot table comes full, of a common or uncommon round of level 1 or 2', () => {
    const items = loadItems();
    const rng = createRng(1);
    for (const t of loadLootTables().values())
      for (const e of t.items) {
        const def = items.get(e.item)!;
        if (def.type !== 'weapon') continue;
        const caliber = caliberOf(items, def);
        expect(lootRounds(items, caliber), `${e.item} (${caliber})`).not.toHaveLength(0);
        for (let i = 0; i < 20; i++) {
          const gun = createLootGun(items, e.item, rng);
          const round = ammoDef(items, loadedAmmo(items, gun));
          expect(round.level).toBeLessThanOrEqual(LOOT_GUN_MAX_LEVEL);
          expect(['common', 'uncommon']).toContain(round.rarity);
          expect(round.caliber).toBe(caliber);
          expect(gun.mag).toBe(weaponStats(items, gun, createWeaponStats()).magazine);
        }
      }
  });

  it('vendors load and sell items that exist, for money', () => {
    const items = loadItems();
    expect(loadVendors().size).toBeGreaterThan(0);
    for (const v of loadVendors().values())
      for (const o of v.sells) expect(buyPrice(items, o)).toBeGreaterThan(0);
  });

  it('barters (BT-1): basic gear is for cash, and what a barter takes is easy enough to find', () => {
    /** The least share of a barter's value one kind of item may be (no filler). */
    const FILLER = 0.15;
    /** What a barter's items may be worth, as shares of the item's price. */
    const BARTER_VALUE = [0.6, 1.05] as const;
    const items = loadItems();
    // hangar.md → Where required items come from: in 3+ loot tables, or sold for cash.
    const tables = new Map<string, number>();
    for (const t of loadLootTables().values())
      for (const id of new Set(t.items.map((e) => e.item)))
        tables.set(id, (tables.get(id) ?? 0) + 1);
    const forCash = new Set<string>();
    for (const v of loadVendors().values())
      for (const o of v.sells) if (!o.barter) forCash.add(o.item);
    let barters = 0;
    for (const v of loadVendors().values())
      for (const o of v.sells) {
        // The most basic gear, everything a vendor sells at level 1, is never a barter.
        if ((o.level ?? 1) === 1) expect(o.barter, `${v.id}: ${o.item}`).toBeUndefined();
        // At most four kinds of item (docs/features/vendors-and-quests.md → Barters).
        expect((o.barter ?? []).length, `${v.id}: ${o.item}`).toBeLessThanOrEqual(4);
        // No filler: every kind of item is worth at least FILLER of what the barter takes.
        const worth = (b: { item: string; count: number }): number =>
          itemDef(items, b.item).value * b.count;
        const total = (o.barter ?? []).reduce((n, b) => n + worth(b), 0);
        for (const b of o.barter ?? []) {
          const where = `${v.id}: ${o.item} takes ${b.item}`;
          expect((tables.get(b.item) ?? 0) >= 3 || forCash.has(b.item), where).toBe(true);
          expect(worth(b) / total, `${where}: filler`).toBeGreaterThanOrEqual(FILLER);
        }
        // Worth about what it costs: between BARTER_VALUE's bounds of the price, so a repricing
        // that makes a barter a steal or a rip-off shows here.
        if (o.barter) {
          const share = total / buyPrice(items, o, v);
          expect(share, `${v.id}: ${o.item} barter is worth`).toBeGreaterThanOrEqual(
            BARTER_VALUE[0],
          );
          expect(share, `${v.id}: ${o.item} barter is worth`).toBeLessThanOrEqual(BARTER_VALUE[1]);
          barters++;
        }
      }
    expect(barters).toBeGreaterThan(0);
  });

  it('folding is an SMG identity: only a few factory stocks fold, and no fitted stock does', () => {
    // The user's call: no lmg, sniper, shotgun, pistol or `ar15` gun folds; the aks-74u is
    // the one rifle that does. A fitted stock folding (its own fold, or a gun's folding
    // mount) isn't used yet.
    const folds: string[] = [];
    for (const def of loadItems().values()) {
      if (def.type === 'attachment') expect(def.model.fold, def.id).toBeUndefined();
      if (def.type !== 'weapon') continue;
      expect(def.model.stockFold, def.id).toBeUndefined();
      if (!def.model.factoryFold) continue;
      folds.push(def.id);
      expect(def.platform, def.id).not.toBe('ar15');
      expect(def.class === 'smg' || def.id === 'aks-74u', def.id).toBe(true);
    }
    expect(folds.sort()).toEqual(['aks-74u', 'mp7', 'uzi']);
  });

  it('iron sights line up: the post tip on the sight line, level with the notch or centered in the ring', () => {
    // Aimed, the eye sits on model.sight's height looking along −z (render/viewmodel.ts).
    let guns = 0;
    for (const def of loadItems().values()) {
      if (def.type !== 'weapon') continue;
      const { parts, sight } = def.model;
      const named = (name: string) =>
        parts.filter((p) => p.name === name).flatMap((p) => (p.type === 'box' ? [p] : []));
      // A post is an upright box or an upright frustum (the MP7's trapezoid post).
      const conePosts = parts.flatMap((p) =>
        p.type === 'cylinder' && p.name === 'front sight post' && !p.pitch && !p.roll
          ? [p.pos[1] + p.height / 2]
          : [],
      );
      const posts = [...named('front sight post'), ...named('front bead')];
      if (!posts.length && !conePosts.length) continue;
      guns++;
      const top = (p: { pos: readonly number[]; size: readonly number[] }) =>
        p.pos[1]! + p.size[1]! / 2;
      for (const p of posts) expect(top(p), `${def.id} front post`).toBeCloseTo(sight[1], 3);
      for (const t of conePosts) expect(t, `${def.id} front post`).toBeCloseTo(sight[1], 3);
      for (const p of named('rear sight ear'))
        expect(top(p), `${def.id} rear notch`).toBeCloseTo(sight[1], 3);
      // A round aperture built from panels (GM-1): each face panel's pos is the ring's
      // center (the skins along its edges, rolled, sit on their segments).
      for (const p of parts.filter(
        (p) => p.type === 'panel' && p.name === 'rear sight ring' && !p.roll,
      )) {
        expect(p.pos[0], `${def.id} rear ring x`).toBeCloseTo(sight[0], 3);
        expect(p.pos[1], `${def.id} rear ring y`).toBeCloseTo(sight[1], 3);
      }
      const ring = named('rear sight ring');
      if (ring.some((p) => p.roll)) {
        // A round aperture (boxes rolled round a circle) is centered on the line.
        const mean = (i: number) => ring.reduce((s, p) => s + p.pos[i]!, 0) / ring.length;
        expect(mean(0), `${def.id} rear ring x`).toBeCloseTo(sight[0], 3);
        expect(mean(1), `${def.id} rear ring y`).toBeCloseTo(sight[1], 3);
      } else {
        // A square aperture's side bars are centered on the line.
        for (const p of ring.filter((p) => p.size[1] > p.size[0]))
          expect(p.pos[1], `${def.id} rear ring`).toBeCloseTo(sight[1], 3);
      }
    }
    expect(guns).toBeGreaterThanOrEqual(25);
  });

  it("repairing armor never makes money: a kit's points cost more than they add", () => {
    const defs = [...loadItems().values()];
    for (const kit of defs) {
      if (kit.type !== 'repair') continue;
      for (const a of defs) {
        // Every piece the kit mends (repair-kits.md → Repairs): body armor and armored rigs
        // with a vest kit, helmets and visors with a helmet kit.
        const armor = armorOf(a);
        if (!armor || repairKindOf(a) !== kit.repairs) continue;
        // What a point of durability adds to the piece's sell price, against its cost.
        expect(
          (a.value * VENDOR.sellShare * (a.type === 'container' ? VENDOR.rigArmorShare : 1)) /
            armor.durability,
          `${kit.id} on ${a.id}`,
        ).toBeLessThanOrEqual(kit.value / kit.points);
      }
    }
  });

  it('every starting kit fits the first stash page (newProfile throws if not)', () => {
    for (const id of ['new-player', 'tutorial'])
      expect(newProfile(loadItems(), loadStartingKit(id)).stash[0]!.h).toBe(PROFILE.stashRows[0]);
  });

  it('the Stash module has a level for each step of PROFILE.stashRows', () => {
    expect(loadHangar().get(STASH_MODULE)!.levels).toHaveLength(PROFILE.stashRows.length - 1);
  });

  it('quests load, and their vendors, items and markers exist', () => {
    expect(loadQuests().size).toBeGreaterThan(0);
    expect(() => checkQuestMarkers()).not.toThrow();
    // It builds every map a quest names (Port too), slow under the full suite's load.
  }, 30_000);

  it("each vendor's quests are one chain of at most six, each a sixth of level IV's rep", () => {
    // features/vendors-and-quests.md → Quest chains.
    const quests = [...loadQuests().values()];
    for (const v of loadVendors().values()) {
      const mine = quests.filter((q) => q.vendor === v.id);
      const ids = new Set(mine.map((q) => q.id));
      expect(mine.length, v.id).toBeLessThanOrEqual(6);
      const share = v.levels[v.levels.length - 1]!.rep / 6;
      for (const q of mine) {
        expect(q.rewards.rep, q.id).toBeCloseTo(share, 9);
        expect(q.rewards.repLoss ?? [], q.id).toEqual([]);
      }
      // One start, and each other quest follows exactly one of its own, none followed twice.
      const before = mine.map((q) => q.requires.filter((r) => ids.has(r)));
      expect(before.filter((b) => b.length === 0).length, v.id).toBe(mine.length ? 1 : 0);
      expect(
        before.every((b) => b.length <= 1),
        v.id,
      ).toBe(true);
      const followed = before.flat();
      expect(new Set(followed).size, v.id).toBe(followed.length);
      // PMC levels never go down along the chain.
      for (const q of mine)
        for (const r of q.requires.filter((x) => ids.has(x)))
          expect(q.minLevel ?? 1, q.id).toBeGreaterThanOrEqual(loadQuests().get(r)!.minLevel ?? 1);
    }
  });

  it('item sources (UX-2): bandages turn up in containers, loose, on enemies and at the medic', () => {
    const b = itemOrigins().get('bandage')!;
    expect(b.containers.length).toBeGreaterThan(0);
    expect(b.enemies).toEqual(expect.arrayContaining(['PMC', 'Jug']));
    expect(b.vendors.map((v) => v.vendor)).toContain('Doc');
    // Every item a vendor sells has a source; quest items have their spot.
    for (const v of loadVendors().values())
      for (const o of v.sells)
        expect(itemOrigins().get(o.item)?.vendors.length, o.item).toBeGreaterThan(0);
  });

  it.each(raidIds())('raid %s loads and names a map', (id) => {
    expect(() => loadRaid(id)).not.toThrow();
  });

  it('the test map (tests only) passes the map checks, and is no map or raid in content/', () => {
    const map = loadTestMap();
    const world = new CollisionWorld(map.world);
    expect(spawnProblems(map)).toEqual([]);
    expect(() => checkEnemySpawns(map)).not.toThrow();
    expect(() => checkDoorKeys(map)).not.toThrow();
    expect(() => checkLootContainers(map)).not.toThrow();
    expect(exposedSpawns(map.markers, world, map.enemyClearance)).toEqual([]);
    expect(map.markers.map((m) => m.type).sort()).toEqual(
      ['enemySpawn', 'lootContainer', 'playerSpawn', 'questMarker'].sort(),
    );
    expect(mapIds()).not.toContain('test-map');
    expect(raidIds()).not.toContain('test-map');
  });
});
