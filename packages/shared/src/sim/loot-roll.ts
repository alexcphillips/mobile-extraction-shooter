import type { CompiledMap } from '../content/compile';
import type { EnemyLoot } from '../content/enemies';
import { caliberOf, itemDef, placeParts, weaponDef, type ItemDb } from '../content/items';
import type { LootContainerDef } from '../content/loot-containers';
import type { LootEntry, LootTableDef } from '../content/loot-tables';
import { resolveMix, type LootBlends } from '../content/loot-blends';
import type { LootMix, LootRef } from '../content/schema';
import { addItem, type Item } from '../inventory/grid';
import { byWeight, chance, nextFloat, nextInt, nextIntIn, type Rng } from '../rng';
import { createItem } from './create-item';
import { createWeapon, type WeaponState } from './weapons';
import { stow } from './gear';
import { oneOfPicks, unitOf } from './spawn-roll';
import { addGround } from './ground';
import type { Character, SimState } from './state';

/*
 * Loot tables rolled when the raid starts (session 11), with the raid's RNG, so a seed
 * gives the same loot. Allocating is fine here: it happens once, at raid start or spawn.
 */

export type LootTables = ReadonlyMap<string, LootTableDef>;
export type LootKinds = ReadonlyMap<string, LootContainerDef>;

function table(tables: LootTables, id: string): LootTableDef {
  const t = tables.get(id);
  if (!t) throw new Error(`no loot table "${id}"`);
  return t;
}

/** A found gun's rounds: ammo of level LOOT_GUN_MAX_LEVEL or lower, common or uncommon. */
export const LOOT_GUN_MAX_LEVEL = 2;
const LOOT_GUN_RARITIES: ReadonlySet<string> = new Set(['common', 'uncommon']);

// The rounds a found gun can be loaded with, by caliber, per item database.
const lootRoundsCache = new WeakMap<ItemDb, Map<string, string[]>>();

/** The rounds a found gun of this caliber can come loaded with (see LOOT_GUN_MAX_LEVEL). */
export function lootRounds(items: ItemDb, caliber: string): readonly string[] {
  let by = lootRoundsCache.get(items);
  if (!by) {
    by = new Map();
    for (const def of items.values()) {
      if (def.type !== 'ammo' || def.level > LOOT_GUN_MAX_LEVEL) continue;
      if (!LOOT_GUN_RARITIES.has(def.rarity)) continue;
      const list = by.get(def.caliber);
      if (list) list.push(def.id);
      else by.set(def.caliber, [def.id]);
    }
    lootRoundsCache.set(items, by);
  }
  return by.get(caliber) ?? [];
}

/**
 * A gun found in a raid (2026-11-09): one full magazine of a round picked at random from
 * lootRounds for its caliber; empty if its caliber has none. `fitted` is a kitted gun's
 * parts (a loot entry's `attachments`), each rolled by its chance and fitted one a slot, as
 * equipLoadout fits an enemy's.
 */
export function createLootGun(
  items: ItemDb,
  id: string,
  rng: Rng,
  fitted?: LootEntry['attachments'],
): WeaponState {
  const gun = weaponDef(items, id);
  const parts: string[] = [];
  for (const a of fitted ?? []) {
    if (nextFloat(rng) >= (a.chance ?? 1)) continue;
    if (placeParts(gun, items, [...parts, a.item]).at(-1) === null) continue;
    parts.push(a.item);
  }
  const rounds = lootRounds(items, caliberOf(items, gun));
  if (!rounds.length) return createWeapon(items, id, parts);
  return createWeapon(items, id, parts, rounds[nextInt(rng, rounds.length)]);
}

/** A table's entry picked by weight, or undefined when its empty weight wins. */
function pickEntry(t: LootTableDef, rng: Rng): LootEntry | undefined {
  if (!t.empty) return byWeight(rng, t.items);
  const options: { weight: number; e?: LootEntry }[] = t.items.map((e) => ({
    weight: e.weight,
    e,
  }));
  options.push({ weight: t.empty });
  return byWeight(rng, options).e;
}

/**
 * One item from a table, picked by weight, with its count rolled. A gun: createLootGun.
 * Undefined when the table's empty weight wins.
 */
export function rollItem(items: ItemDb, t: LootTableDef, rng: Rng): Item | undefined {
  const e = pickEntry(t, rng);
  if (!e) return undefined;
  if (itemDef(items, e.item).type === 'weapon')
    return createLootGun(items, e.item, rng, e.attachments);
  const count = e.count ? nextIntIn(rng, e.count[0], e.count[1]) : 1;
  return createItem(items, e.item, Math.max(1, count));
}

/** A table's items for one container: `rolls` of them. */
export function rollTable(items: ItemDb, t: LootTableDef, rng: Rng): Item[] {
  const out: Item[] = [];
  const n = nextIntIn(rng, t.rolls[0], t.rolls[1]);
  for (let i = 0; i < n; i++) {
    const item = rollItem(items, t, rng);
    if (item) out.push(item);
  }
  return out;
}

/** Where a container's loot comes from (2026-11-02). */
export interface ContainerLoot {
  container: string;
  lootTable?: string | undefined;
  mix?: LootRef | undefined;
}

/**
 * A container's mix: its own (its blend's), its one table, else its kind's; undefined if
 * none. Loose-only tables (a mythic table) are left out, so one blend serves containers and
 * loose spots alike and only a loose spot can turn up its mythic share.
 */
export function containerMix(
  c: ContainerLoot,
  kinds: LootKinds,
  blends: LootBlends,
  tables: LootTables,
): LootMix | undefined {
  const kind = kinds.get(c.container);
  let mix: LootMix | undefined;
  if (c.mix) mix = resolveMix(c.mix, blends);
  else if (c.lootTable !== undefined) mix = { tables: { [c.lootTable]: 1 } };
  else mix = kind?.loot && resolveMix(kind.loot, blends);
  if (mix) mix = withoutLooseOnly(mix, tables);
  return mix && kind?.maxEmpty !== undefined ? capEmpty(mix, kind.maxEmpty) : mix;
}

/** A mix without its loose-only tables; the same mix if it has none. */
function withoutLooseOnly(mix: LootMix, tables: LootTables): LootMix {
  const ids = Object.keys(mix.tables);
  if (!ids.some((id) => tables.get(id)?.looseOnly)) return mix;
  const kept: Record<string, number> = {};
  for (const id of ids) if (!tables.get(id)?.looseOnly) kept[id] = mix.tables[id]!;
  return { ...mix, tables: kept };
}

/** A mix whose empty pick is at most `max` of its picks. */
function capEmpty(mix: LootMix, max: number): LootMix {
  if (!mix.empty) return mix;
  let sum = 0;
  for (const w of Object.values(mix.tables)) sum += w;
  const most = (sum * max) / (1 - max);
  if (mix.empty <= most) return mix;
  const { empty: _, ...rest } = mix;
  return most > 0 ? { ...rest, empty: most } : rest;
}

/** A loose spot's loot as a mix: its own (its blend's), or its one table as a mix of one. */
export function spotMix(
  m: { lootTable?: string | undefined; mix?: LootRef | undefined },
  blends: LootBlends,
): LootMix {
  if (m.mix) return resolveMix(m.mix, blends);
  return { tables: m.lootTable === undefined ? {} : { [m.lootTable]: 1 } };
}

/** The empty pick in a mix's options: no table has an empty id. */
const NOTHING = '';

/**
 * A container's items from a mix. Without `each`, one pick (a table or nothing) for the
 * whole container, then that table's rolls; with it, the mix's rolls or those of a table
 * picked by weight, then a pick for every item, so the empty weight leaves single items out. A
 * mix of one table rolls the same as that table did before mixes.
 */
export function rollMix(items: ItemDb, tables: LootTables, mix: LootMix, rng: Rng): Item[] {
  const options = Object.entries(mix.tables).map(([id, weight]) => ({ id, weight }));
  const all = mix.empty ? [...options, { id: NOTHING, weight: mix.empty }] : options;
  // A mix with every table taken out and no empty weight holds nothing.
  if (!all.length) return [];
  const pick = (): string => (all.length === 1 ? all[0]!.id : byWeight(rng, all).id);
  if (!mix.each) {
    const id = pick();
    return id === NOTHING ? [] : rollTable(items, table(tables, id), rng);
  }
  if (!options.length) return [];
  const rolls =
    mix.rolls ??
    table(tables, options.length === 1 ? options[0]!.id : byWeight(rng, options).id).rolls;
  const out: Item[] = [];
  const n = nextIntIn(rng, rolls[0], rolls[1]);
  for (let i = 0; i < n; i++) {
    const id = pick();
    const item = id === NOTHING ? undefined : rollItem(items, table(tables, id), rng);
    if (item) out.push(item);
  }
  return out;
}

/**
 * Fills every loot container placed from the map (placeLootContainers) from its marker's
 * loot (containerMix). What doesn't fit is left out.
 */
export function fillLootContainers(
  state: SimState,
  map: CompiledMap,
  items: ItemDb,
  tables: LootTables,
  kinds: LootKinds,
  blends: LootBlends,
): void {
  const mixOf = new Map<string, LootMix>();
  for (const m of map.markers) {
    if (m.type !== 'lootContainer') continue;
    const mix = containerMix(m, kinds, blends, tables);
    if (!mix) throw new Error(`loot container ${m.id}: no loot, and its kind has none`);
    mixOf.set(m.id, mix);
  }
  for (const l of state.loot) {
    const mix = mixOf.get(l.id);
    if (mix === undefined) continue;
    for (const item of rollMix(items, tables, mix, state.rng)) addItem(items, l.grid, item);
  }
}

/**
 * Stows an enemy's loot in its pockets, rig and backpack: `rolls` items, each from a table
 * picked by its weight times the spawn's lootWeights for it (1 if not given). What doesn't
 * fit is left out. Call after its loadout, which gives it the rig and backpack.
 */
export function rollEnemyLoot(
  c: Character,
  items: ItemDb,
  tables: LootTables,
  loot: EnemyLoot | undefined,
  weights: Readonly<Record<string, number>> | undefined,
  rng: Rng,
): void {
  if (!loot) return;
  const options: { id: string; weight: number }[] = [];
  for (const [id, w] of Object.entries(loot.tables)) {
    const weight = w * (weights?.[id] ?? 1);
    if (weight > 0) options.push({ id, weight });
  }
  if (!options.length) return;
  const n = nextIntIn(rng, loot.rolls[0], loot.rolls[1]);
  for (let i = 0; i < n; i++) {
    const item = rollItem(items, table(tables, byWeight(rng, options).id), rng);
    if (item) stow(c, items, item);
  }
}

/**
 * Puts a loose item on the ground at every lootSpawn marker that rolls its chance: one
 * item from its table, or from a table its mix picks (a loose spot ignores the table's
 * rolls), lying at a random turn. Of the spots and grouped copies sharing a `oneOf` name,
 * only the map's `lootGroups` pick of them (one if not given) are used.
 */
export function rollLootSpawns(
  state: SimState,
  map: CompiledMap,
  items: ItemDb,
  tables: LootTables,
  blends: LootBlends,
): void {
  const picked = oneOfPicks(state.rng, map.markers, 'lootSpawn', map.lootGroups);
  for (const m of map.markers) {
    if (m.type !== 'lootSpawn') continue;
    if (m.oneOf !== undefined && !picked.has(unitOf(m))) continue;
    if (!chance(state.rng, m.chance ?? 1)) continue;
    const id = m.lootTable ?? spotTable(resolveMix(m.mix!, blends), state.rng);
    if (id === NOTHING) continue;
    const item = rollItem(items, table(tables, id), state.rng);
    if (!item) continue;
    // Rolled either way, so a spot with its own yaw doesn't shift the rolls after it.
    const turn = nextFloat(state.rng) * Math.PI * 2;
    addGround(
      state,
      m.placed
        ? { item, x: m.x, y: m.y, z: m.z, yaw: m.yaw, placed: true, ...(m.hold && { hold: m.hold }) }
        : { item, x: m.x, y: m.y, z: m.z, yaw: turn },
    );
  }
}

/** The table a loose spot's mix picks by weight, or NOTHING for its empty weight. */
function spotTable(mix: LootMix, rng: Rng): string {
  const options = Object.entries(mix.tables).map(([id, weight]) => ({ id, weight }));
  if (mix.empty) options.push({ id: NOTHING, weight: mix.empty });
  if (!options.length) return NOTHING;
  return options.length === 1 ? options[0]!.id : byWeight(rng, options).id;
}
