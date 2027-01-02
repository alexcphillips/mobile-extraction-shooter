import {
  CollisionWorld,
  LOOT_GUN_MAX_LEVEL,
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
  RETIRED_MAGAZINES,
  newProfile,
  PROFILE,
  STASH_MODULE,
  equipLoadout,
  pickLoadout,
  exposedSpawns,
  heldWeapon,
  loadedAmmo,
  lootRounds,
  weaponStats,
  spawnCharacter,
  armorOf,
  repairKindOf,
  mapItemRates,
} from '@mes/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { mapLayers, mapLayersIn } from './ui/map-layers';
import {
  checkDoorKeys,
  checkEnemySpawns,
  checkLootContainers,
  checkQuestMarkers,
  ensureMaps,
  itemHotspots,
  loadEnemies,
  loadHangar,
  loadItems,
  loadLootBlends,
  loadLootContainers,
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

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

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
    // so close to a player spawn that it could never start (under 30 m).
    expect(
      exposedSpawns(map.markers, new CollisionWorld(map.world), map.enemyClearance).filter(
        (e) => e.distance < 30,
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
    equipLoadout(c, items, loadouts.get(pickLoadout(jug.loadout, createRng(1)))!, createRng(1));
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

  it("a gun's own magazine is part of it, never an item: none is one, nothing names one, every magazine-fed gun draws its own (ID-10)", () => {
    const own = new Set(Object.keys(RETIRED_MAGAZINES));
    expect([...own].filter((id) => loadItems().has(id))).toEqual([]);
    for (const d of loadItems().values())
      if (d.type === 'weapon' && d.feed === 'magazine')
        expect(d.model.magazine?.parts.length, d.id).toBeGreaterThan(0);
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
      .filter((d) => d.type === 'container' && !d.rolledModel)
      .map((d) => d.id);
    expect(missing).toEqual([]);
  });

  it("the knife and the vault aren't items, so no list of items can show them", () => {
    for (const id of ['knife', 'small-vault']) expect(loadItems().has(id)).toBe(false);
    expect([...loadItems().values()].filter((d) => /knife|vault$/i.test(d.name))).toEqual([]);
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
          const round = ammoDef(items, loadedAmmo(gun)!);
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

  it('barters (BT-1): basic gear is for cash, and a barter is a fair trade', () => {
    /** The least share of a barter's value one kind of item may be (no filler). */
    const FILLER = 0.15;
    /** What a barter's items may be worth, as shares of the item's price. */
    const BARTER_VALUE = [0.6, 1.05] as const;
    const items = loadItems();
    // How easy the inputs are to find is loot-check's (barter-too-rare): it needs the maps.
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
        // with a vest kit, helmets with a helmet kit.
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

  it('hotspots: keys that roll in a raid name their maps, as materials do', () => {
    const keys = [...loadItems().values()].filter((d) => d.type === 'key');
    const found = keys.filter((k) => (itemHotspots().get(k.id) ?? []).length > 0);
    expect(found.length).toBeGreaterThan(0);
  });

  it('a map drawn for one area has just what the whole drawing has there', () => {
    const map = loadMap('blackwater'); // copies placed at every angle and scale, and water
    const { base, layers } = mapLayers(map);
    for (const [x, z] of [
      [60, 60],
      [300, 200],
      [480, 330],
    ] as const) {
      const near = mapLayersIn(map, -1, { x, z, w: 90, h: 60 });
      const inside = layers.on.filter(
        (f) => f.maxX >= x && f.minX <= x + 90 && f.maxZ >= z && f.minZ <= z + 60,
      );
      expect(inside.length).toBeGreaterThan(0);
      expect(near.layers.on).toEqual(inside);
      expect(near.base.ground).toEqual(base.ground);
    }
  }, 30_000);

  it('the map index made at build time holds what the maps themselves give', async () => {
    // The menu reads the index (map-index.mjs) so it needn't fetch a map: the same hotspots
    // and loot rates as the client works out here, with every map fetched.
    const index = (await import('virtual:map-index')).default;
    expect(new Map(index.hotspots)).toEqual(itemHotspots());
    const online = raidIds().filter((id) => !loadRaid(id).dev);
    expect(index.rates.map(([map]) => map).sort()).toEqual(
      [...new Set(online.map((id) => loadRaid(id).map))].sort(),
    );
    // and an overview, a picture a floor, of each map the deploy screen shows
    const overviews = new Map(index.overviews);
    for (const [map] of index.rates) {
      const o = overviews.get(map)!;
      expect(o.zones).toEqual(loadMap(map).zones);
      expect(o.pictures).toHaveLength(o.floors?.length || 1);
    }
    for (const [map, rates] of index.rates)
      expect(new Map(rates)).toEqual(
        mapItemRates(
          loadMap(map),
          loadItems(),
          loadLootContainers(),
          loadLootBlends(),
          loadLootTables(),
        ),
      );
  }, 60_000);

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
