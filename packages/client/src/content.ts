import {
  BODY_FORMAT,
  fits,
  ACTION_FORMAT,
  MED_ACTION_FORMAT,
  CLIP_FORMAT,
  SKELETON_FORMAT,
  containerMix,
  spotMix,
  ENEMY_FORMAT,
  ITEM_FORMAT,
  LOADOUT_FORMAT,
  LOOT_CONTAINER_FORMAT,
  LOOT_BLEND_FORMAT,
  LOOT_TABLE_FORMAT,
  MAP_FORMAT,
  PREFAB_FORMAT,
  QUEST_FORMAT,
  loadContent,
  type BodyDef,
  type ActionDef,
  type MedActionDef,
  type ClipDef,
  type SkeletonDef,
  RAID_FORMAT,
  SOUND_FORMAT,
  STARTING_KIT_FORMAT,
  TUTORIAL_FORMAT,
  VENDOR_FORMAT,
  HANGAR_FORMAT,
  checkHangar,
  type HangarContent,
  type HangarModuleDef,
  checkEnemies,
  checkEnemyLoot,
  checkItems,
  checkLootBlends,
  checkLootTables,
  resolveMix,
  type LootBlends,
  checkQuests,
  checkVendors,
  stockPools,
  checkProfile,
  checkSounds,
  itemSounds,
  compileMap,
  compileTutorial,
  loadById,
  newProfile,
  type CompiledMap,
  type CompiledTutorial,
  type EnemyDef,
  type ItemDb,
  type ItemDef,
  type LoadoutDef,
  type LootContainerDef,
  type LootTableDef,
  type MapFile,
  type PrefabFile,
  type QuestDef,
  type RaidDef,
  type SoundDb,
  type SoundDef,
  type StartingKitDef,
  type VendorDef,
  hotspotIndex,
  type Hotspot,
  type HotspotMap,
  objectiveMap,
  objectiveMarkers,
  objectiveZones,
} from '@mes/shared';
import type { MapOverviewDef } from 'virtual:map-index';
import { GAME_SOUNDS } from './audio/sound-ids';
import { CONTROLS } from './hud/layout';

// Every content file but the maps is bundled, and in dev, Vite reloads the page when one
// changes. A map is fetched when it's first needed (ensureMap): picked on the deploy screen
// for a moment, or its raid starting; a phone that never goes to a map never downloads it.
// Draft maps are left out of a production build (draft-maps.mjs names them in
// __DRAFT_MAPS__).
const mapLoaders = import.meta.glob<unknown>('../../../content/maps/*.json', { import: 'default' });
/** The maps fetched so far, by their file. */
const mapFiles: Record<string, unknown> = {};
declare const __DRAFT_MAPS__: string[] | undefined;
const DRAFT_MAPS = new Set(typeof __DRAFT_MAPS__ === 'undefined' ? [] : __DRAFT_MAPS__);
const mapFile = (id: string): string => `../../../content/maps/${id}.json`;
const MAP_IDS = Object.keys(mapLoaders)
  .map((path) => /([a-z0-9-]+)\.json$/.exec(path)![1]!)
  .filter((id) => !DRAFT_MAPS.has(id));
const mapsLoading = new Map<string, Promise<void>>();
// What's fetched after the app's start (a map, the map index), for the screens that show it.
const fetchWatchers = new Set<() => void>();
let fetched = 0;
function arrived(): void {
  fetched++;
  for (const fn of fetchWatchers) fn();
}

/** Whether a map has been fetched, so loadMap and the rest can read it. */
export function mapLoaded(id: string): boolean {
  return mapFile(id) in mapFiles;
}

/** Fetches a map's file if it hasn't been; loadMap(id) works once this resolves. */
export function ensureMap(id: string): Promise<void> {
  if (mapLoaded(id)) return Promise.resolve();
  const load = MAP_IDS.includes(id) ? mapLoaders[mapFile(id)] : undefined;
  if (!load) return Promise.reject(new Error(`no map "${id}" in content/maps`));
  let job = mapsLoading.get(id);
  if (!job) {
    job = load().then((doc) => {
      mapFiles[mapFile(id)] = doc;
      mapsLoading.delete(id);
      arrived();
    });
    job.catch(() => mapsLoading.delete(id));
    mapsLoading.set(id, job);
  }
  return job;
}

/** Fetches these maps (every map, if none are named): what an editor or a test needs. */
export async function ensureMaps(ids: readonly string[] = MAP_IDS): Promise<void> {
  await Promise.all(ids.map((id) => ensureMap(id)));
}

/** Calls fn whenever a map or the map index has been fetched; returns how to stop. */
export function onFetched(fn: () => void): () => void {
  fetchWatchers.add(fn);
  return () => fetchWatchers.delete(fn);
}

/** How many of those have come in: changes whenever one does (ui/use-fetched.ts). */
export function fetchedCount(): number {
  return fetched;
}
const prefabFiles = import.meta.glob<unknown>('../../../content/prefabs/*.json', {
  eager: true,
  import: 'default',
});

const itemFiles = import.meta.glob<unknown>('../../../content/items/*.json', {
  eager: true,
  import: 'default',
});

const enemyFiles = import.meta.glob<unknown>('../../../content/enemies/*.json', {
  eager: true,
  import: 'default',
});
const loadoutFiles = import.meta.glob<unknown>('../../../content/loadouts/*.json', {
  eager: true,
  import: 'default',
});
const startingKitFiles = import.meta.glob<unknown>('../../../content/starting-kits/*.json', {
  eager: true,
  import: 'default',
});
const lootContainerFiles = import.meta.glob<unknown>('../../../content/loot-containers/*.json', {
  eager: true,
  import: 'default',
});
const lootBlendFiles = import.meta.glob<unknown>('../../../content/loot-blends/*.json', {
  eager: true,
  import: 'default',
});
const lootTableFiles = import.meta.glob<unknown>('../../../content/loot-tables/*.json', {
  eager: true,
  import: 'default',
});
const raidFiles = import.meta.glob<unknown>('../../../content/raids/*.json', {
  eager: true,
  import: 'default',
});

const vendorFiles = import.meta.glob<unknown>('../../../content/vendors/*.json', {
  eager: true,
  import: 'default',
});

const hangarFiles = import.meta.glob<unknown>('../../../content/hangar/*.json', {
  eager: true,
  import: 'default',
});

const questFiles = import.meta.glob<unknown>('../../../content/quests/*.json', {
  eager: true,
  import: 'default',
});

const soundFiles = import.meta.glob<unknown>('../../../content/sounds/*.json', {
  eager: true,
  import: 'default',
});

const tutorialFiles = import.meta.glob<unknown>('../../../content/tutorials/*.json', {
  eager: true,
  import: 'default',
});

const skeletonFile = import.meta.glob<unknown>('../../../content/characters/skeleton.json', {
  eager: true,
  import: 'default',
});

const clipFiles = import.meta.glob<unknown>('../../../content/animations/*.json', {
  eager: true,
  import: 'default',
});
const actionFiles = import.meta.glob<unknown>('../../../content/actions/*.json', {
  eager: true,
  import: 'default',
});
const medActionFiles = import.meta.glob<unknown>('../../../content/med-actions/*.json', {
  eager: true,
  import: 'default',
});

/** Our own character skeleton (CH-1), content/characters/skeleton.json. */
export function loadSkeleton(): SkeletonDef {
  const [path, raw] = Object.entries(skeletonFile)[0] ?? [];
  if (!path) throw new Error('content/characters/skeleton.json is missing');
  return loadContent(SKELETON_FORMAT, raw, path);
}

const bodyFile = import.meta.glob<unknown>('../../../content/characters/body.json', {
  eager: true,
  import: 'default',
});

/** Our own body (CH-2), content/characters/body.json. */
export function loadBody(): BodyDef {
  const [path, raw] = Object.entries(bodyFile)[0] ?? [];
  if (!path) throw new Error('content/characters/body.json is missing');
  return loadContent(BODY_FORMAT, raw, path);
}

/** The body file as written, for the item editor (see itemSources). */
export function bodySource(): BodyDef {
  return Object.values(bodyFile)[0] as BodyDef;
}

/** Every animation clip in content/animations, by id. */
export function loadClips(): Map<string, ClipDef> {
  return loadById(CLIP_FORMAT, clipFiles);
}

/** The gun actions (CH-6a): what the hands do while a gun is reloaded or checked. */
export function loadActions(): Map<string, ActionDef> {
  return loadById(ACTION_FORMAT, actionFiles);
}

/** The med actions (CH-6b), content/med-actions. */
export function loadMedActions(): Map<string, MedActionDef> {
  return loadById(MED_ACTION_FORMAT, medActionFiles);
}

let prefabs: Map<string, PrefabFile> | undefined;
let items: ItemDb | undefined;
const maps = new Map<string, MapFile>();
let enemies: Enemies | undefined;
let lootContainers: Map<string, LootContainerDef> | undefined;
let lootTables: Map<string, LootTableDef> | undefined;
let lootBlends: LootBlends | undefined;
let raids: Map<string, RaidDef> | undefined;
let vendors: ReadonlyMap<string, VendorDef> | undefined;
let quests: ReadonlyMap<string, QuestDef> | undefined;
let hangar: ReadonlyMap<string, HangarModuleDef> | undefined;
let sounds: SoundDb | undefined;

/** Every map's id, fetched or not. */
export function mapIds(): string[] {
  return [...MAP_IDS];
}

/**
 * The maps fetched so far, checked: each once, as it's first read. Checking one takes a phone
 * most of a second, so a map fetched later doesn't have the others checked again.
 */
function checkedMaps(): ReadonlyMap<string, MapFile> {
  const fresh = Object.entries(mapFiles).filter(
    ([path]) => !maps.has(/([a-z0-9-]+)\.json$/.exec(path)![1]!),
  );
  if (fresh.length)
    for (const [id, map] of loadById(MAP_FORMAT, Object.fromEntries(fresh))) maps.set(id, map);
  return maps;
}

/** A map compiled. It must have been fetched (ensureMap). */
export function loadMap(id: string): CompiledMap {
  prefabs ??= loadById(PREFAB_FORMAT, prefabFiles);
  const map = checkedMaps().get(id);
  if (!map)
    throw new Error(
      MAP_IDS.includes(id)
        ? `map "${id}" isn't fetched yet: await ensureMap("${id}") first`
        : `no map "${id}" in content/maps`,
    );
  const compiled = compileMap(map, prefabs);
  asBuilt.add(compiled);
  compiledMarkers.set(id, { markers: compiled.markers, lootGroups: compiled.lootGroups });
  return compiled;
}

/** The maps compiled from the build's own files, which the map index's overviews are of. */
const asBuilt = new WeakSet<CompiledMap>();

/** Each map's markers from when it was last compiled, for the item sources (a raid's own map is). */
const compiledMarkers = new Map<string, Pick<CompiledMap, 'markers' | 'lootGroups'>>();
let hotspots: ReadonlyMap<string, Hotspot[]> | undefined;

/** The raids' maps (not the offline tutorial's or dev raids'), compiled, by their raid's name. */
function raidMaps(): HotspotMap[] {
  raids ??= loadById(RAID_FORMAT, raidFiles);
  return [...raids.values()]
    .filter((r) => !r.offline && !r.dev)
    .map((r) => ({ id: r.map, name: r.name, ...(compiledMarkers.get(r.map) ?? loadMap(r.map)) }));
}
/**
 * Each item's hotspot maps (features/item-details/usage-and-source.md → Source): the
 * finds a raid on each map holds, most first, and the area holding the most.
 */
export function itemHotspots(): ReadonlyMap<string, Hotspot[]> {
  if (hotspots) return hotspots;
  // Not worked out from the maps unless they're all here already (an editor, a test): the
  // game reads the index made at build time (warmItemHotspots), and shows none until it's in.
  raids ??= loadById(RAID_FORMAT, raidFiles);
  const online = [...raids.values()].filter((r) => !r.offline && !r.dev);
  if (!online.every((r) => mapLoaded(r.map))) return NO_HOTSPOTS;
  hotspots ??= hotspotIndex({
    items: loadItems(),
    lootTables: loadLootTables(),
    lootContainers: loadLootContainers(),
    lootBlends: loadLootBlends(),
    maps: raidMaps(),
  });
  return hotspots;
}

const NO_HOTSPOTS: ReadonlyMap<string, Hotspot[]> = new Map();
let indexLoading: Promise<void> | undefined;
let indexedRates: ReadonlyMap<string, ReadonlyMap<string, number>> | undefined;
let indexFailed = false;
let overviews: ReadonlyMap<string, MapOverviewDef> | undefined;

/**
 * Fetches the map index made at build time (map-index.mjs): the item hotspots (the same
 * hotspotIndex, over every raid's map), each raid map's loot rates and its overview, so an
 * item's Source panel and the deploy screen need no map fetched. A small script of its own, asked
 * for once the menu is up.
 */
export function warmMapIndex(): void {
  if (indexedRates || indexLoading) return;
  indexLoading = import('virtual:map-index').then(
    (index) => {
      hotspots = new Map(index.default.hotspots);
      indexedRates = new Map(index.default.rates.map(([map, r]) => [map, new Map(r)]));
      overviews = new Map(index.default.overviews);
      arrived();
    },
    (err: unknown) => {
      indexLoading = undefined;
      indexFailed = true;
      arrived();
      console.error('map index', err);
    },
  );
}

/** A raid map's loot rates from the map index (items a raid, by item id), once it's in. */
export function indexedMapRates(map: string): ReadonlyMap<string, number> | undefined {
  return indexedRates?.get(map);
}

/** A map from above, from the map index: null if it has none, undefined while it's on its way. */
export function indexedOverview(map: string): MapOverviewDef | null | undefined {
  return overviews || indexFailed ? (overviews?.get(map) ?? null) : undefined;
}

/**
 * The overview of a raid's map, as indexedOverview; null too for a map that isn't the build's
 * own (a play-test's, a replay's as it was), which its picture may not match.
 */
export function overviewOf(map: CompiledMap): MapOverviewDef | null | undefined {
  return asBuilt.has(map) ? indexedOverview(map.id) : null;
}

/**
 * The map and prefab files as written, by id, for the map editor, so what it saves keeps
 * their key order (a parsed file has its schema's order). They're checked first; one in an
 * older format comes migrated. Don't change them.
 */
export function mapSources(): {
  maps: ReadonlyMap<string, MapFile>;
  prefabs: ReadonlyMap<string, PrefabFile>;
} {
  prefabs ??= loadById(PREFAB_FORMAT, prefabFiles);
  return { maps: asWritten(mapFiles, checkedMaps()), prefabs: asWritten(prefabFiles, prefabs) };
}

function asWritten<T extends { id: string; formatVersion: number }>(
  files: Record<string, unknown>,
  loaded: ReadonlyMap<string, T>,
): Map<string, T> {
  const raw = new Map<string, T>();
  for (const file of Object.values(files)) {
    const doc = file as T;
    const parsed = loaded.get(doc.id);
    if (parsed) raw.set(doc.id, doc.formatVersion === parsed.formatVersion ? doc : parsed);
  }
  return raw;
}

/**
 * The item files as written, by id, for the item editor (session 18), so what it saves keeps
 * their key order. Like mapSources: checked first, migrated if older. Don't change them.
 */
export function itemSources(): ReadonlyMap<string, ItemDef> {
  return asWritten(itemFiles, loadById(ITEM_FORMAT, itemFiles));
}

/** Every item in content/items, with references between them checked. */
export function loadItems(): ItemDb {
  if (!items) {
    const all = loadById(ITEM_FORMAT, itemFiles);
    checkItems(all);
    items = all;
  }
  return items;
}

/**
 * Every sound in content/sounds, checked against the items (each sound an item names is
 * there) and the game (each sound it plays itself is there).
 */
export function loadSounds(): SoundDb {
  if (!sounds) {
    const all = loadById(SOUND_FORMAT, soundFiles);
    checkSounds(all, loadItems(), gameSounds());
    sounds = all;
  }
  return sounds;
}

/** The sound files as written, for the sound editor (see itemSources). */
export function soundSources(): ReadonlyMap<string, SoundDef> {
  return asWritten(soundFiles, loadById(SOUND_FORMAT, soundFiles));
}

/** What the items and the game would find missing with these sounds, or null. */
export function soundContentProblem(all: SoundDb): string | null {
  try {
    checkSounds(all, loadItems(), gameSounds());
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return null;
}

/** Where items name a sound, for the sound editor: "pistol shot", say. */
export function soundUses(id: string): string[] {
  const out: string[] = [];
  for (const item of loadItems().values()) {
    for (const [use, sound] of Object.entries(itemSounds(item))) {
      if (sound === id) out.push(`${item.id} ${use}`);
    }
  }
  for (const [cue, sound] of Object.entries(GAME_SOUNDS))
    if (sound === id) out.push(`game: ${cue}`);
  for (const type of loadEnemies().types.values()) {
    for (const [line, sound] of Object.entries(type.voice ?? {}))
      if (sound === id) out.push(`${type.id} ${line}`);
    if (type.steps === id) out.push(`${type.id} steps`);
  }
  return out;
}

/** The sounds the game plays itself, and enemies' voice lines (AI rework session 5) and steps (AI-8). */
function gameSounds(): string[] {
  const ids: string[] = Object.values(GAME_SOUNDS);
  for (const type of loadEnemies().types.values()) {
    for (const sound of Object.values(type.voice ?? {})) if (sound) ids.push(sound);
    if (type.steps) ids.push(type.steps);
  }
  return ids;
}

export interface Enemies {
  types: ReadonlyMap<string, EnemyDef>;
  loadouts: ReadonlyMap<string, LoadoutDef>;
}

/**
 * Every enemy type and loadout, with their references checked against the items and loot
 * tables.
 */
export function loadEnemies(): Enemies {
  if (!enemies) {
    const types = loadById(ENEMY_FORMAT, enemyFiles);
    const loadouts = loadById(LOADOUT_FORMAT, loadoutFiles);
    checkEnemies(types, loadouts, loadItems());
    checkEnemyLoot(types, loadLootTables());
    enemies = { types, loadouts };
  }
  return enemies;
}

/** Checks that a map's enemy spawns name enemy types and loadouts that exist. */
export function checkEnemySpawns(map: CompiledMap): void {
  const { types, loadouts } = loadEnemies();
  for (const m of map.markers) {
    if (m.type !== 'enemySpawn') continue;
    if (!types.has(m.enemy)) throw new Error(`enemy spawn ${m.id}: no enemy type "${m.enemy}"`);
    if (m.loadout !== undefined && !loadouts.has(m.loadout))
      throw new Error(`enemy spawn ${m.id}: no loadout "${m.loadout}"`);
    for (const id of Object.keys(m.lootWeights ?? {})) {
      if (!loadLootTables().has(id)) throw new Error(`enemy spawn ${m.id}: no loot table "${id}"`);
    }
  }
  // The map's PMC squads (AI-3): an enemy type that's a PMC, so its squads are allies.
  if (map.pmcs) {
    const id = map.pmcs.enemy ?? 'pmc';
    const type = types.get(id);
    if (!type) throw new Error(`pmcs: no enemy type "${id}"`);
    if (type.faction !== 'pmc') throw new Error(`pmcs: "${id}" is not a PMC`);
  }
}

/** Checks that a map's locked doors name key items that exist. */
export function checkDoorKeys(map: CompiledMap): void {
  const items = loadItems();
  for (const d of map.doors) {
    if (d.key !== undefined && items.get(d.key)?.type !== 'key')
      throw new Error(`door ${d.id}: "${d.key}" is not a key item`);
  }
}

/** Every kind of loot container in content/loot-containers. */
export function loadLootContainers(): ReadonlyMap<string, LootContainerDef> {
  if (!lootContainers) {
    const all = loadById(LOOT_CONTAINER_FORMAT, lootContainerFiles);
    checkLootKinds(all, loadLootTables(), loadLootBlends());
    lootContainers = all;
  }
  return lootContainers;
}

/** Checks that a map's loot containers and spawns name kinds and loot tables that exist. */
export function checkLootContainers(map: CompiledMap): void {
  const kinds = loadLootContainers();
  const tables = loadLootTables();
  const blends = loadLootBlends();
  for (const m of map.markers) {
    if (m.type === 'lootContainer' && !kinds.has(m.container))
      throw new Error(
        `loot container ${m.id}: no kind "${m.container}" in content/loot-containers`,
      );
    if (m.type === 'lootSpawn')
      for (const t of Object.keys(spotMix(m, blends).tables))
        if (!tables.has(t)) throw new Error(`${m.type} ${m.id}: no loot table "${t}"`);
    if (m.type === 'lootContainer') {
      const mix = containerMix(m, kinds, blends, tables);
      if (!mix)
        throw new Error(`loot container ${m.id}: no loot, and kind "${m.container}" has none`);
      for (const t of Object.keys(mix.tables))
        if (!tables.has(t)) throw new Error(`loot container ${m.id}: no loot table "${t}"`);
    }
  }
}

/** Checks that container kinds' loot names tables that exist. */
export function checkLootKinds(
  kinds: ReadonlyMap<string, LootContainerDef>,
  tables: ReadonlyMap<string, LootTableDef>,
  blends: LootBlends,
): void {
  for (const k of kinds.values()) {
    for (const t of Object.keys(k.loot ? resolveMix(k.loot, blends).tables : {}))
      if (!tables.has(t))
        throw new Error(`content/loot-containers/${k.id}.json: no loot table "${t}"`);
  }
}

/** Every loot blend in content/loot-blends, with their tables checked. */
export function loadLootBlends(): LootBlends {
  if (!lootBlends) {
    const all = loadById(LOOT_BLEND_FORMAT, lootBlendFiles);
    checkLootBlends(all, loadLootTables());
    lootBlends = all;
  }
  return lootBlends;
}

/** Every loot table in content/loot-tables, with their items checked. */
export function loadLootTables(): ReadonlyMap<string, LootTableDef> {
  if (!lootTables) {
    const all = loadById(LOOT_TABLE_FORMAT, lootTableFiles);
    checkLootTables(all, loadItems());
    lootTables = all;
  }
  return lootTables;
}

/** The loot container files as written, for the loot editor (see itemSources). */
export function lootContainerSources(): ReadonlyMap<string, LootContainerDef> {
  return asWritten(lootContainerFiles, loadById(LOOT_CONTAINER_FORMAT, lootContainerFiles));
}

/**
 * Where a container kind is placed, for the loot editor: one line a map, like "map mall: 12
 * (3 with their own loot)".
 */
export function lootContainerUses(id: string): readonly Use[] {
  const lines: Use[] = [];
  for (const map of mapIds()) {
    let n = 0;
    let own = 0;
    for (const m of loadMap(map).markers) {
      if (m.type !== 'lootContainer' || m.container !== id) continue;
      n++;
      if (m.mix || m.lootTable !== undefined) own++;
    }
    if (n)
      lines.push({ text: `map ${map}: ${n}${own ? ` (${own} with their own loot)` : ''}`, map });
  }
  return lines;
}

/** The loot table files as written, for the loot editor (see itemSources). */
export function lootTableSources(): ReadonlyMap<string, LootTableDef> {
  return asWritten(lootTableFiles, loadById(LOOT_TABLE_FORMAT, lootTableFiles));
}

/** What the items and enemy types would find wrong with these loot tables, or null. */
export function lootTableContentProblem(tables: ReadonlyMap<string, LootTableDef>): string | null {
  try {
    checkLootTables(tables, loadItems());
    checkEnemyLoot(rawContent().enemies, tables);
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return null;
}

/**
 * A line saying where something is used, for the loot editor: with `map`, a link to that
 * map in the map editor; with `open`, a loot editor file key to open.
 */
export interface Use {
  text: string;
  map?: string;
  open?: string;
}

let lootUses: Map<string, Use[]> | undefined;

/**
 * Where a loot table is rolled, for the loot editor: one line each, like "map mall: 12
 * containers". Worked out for every table at once, as it compiles every map.
 */
export function lootTableUses(id: string): readonly Use[] {
  if (!lootUses) {
    const uses = new Map<string, Use[]>();
    const add = (table: string, text: string, link: Omit<Use, 'text'> = {}): void => {
      const line = { text, ...link };
      const lines = uses.get(table);
      if (lines) lines.push(line);
      else uses.set(table, [line]);
    };
    for (const map of mapIds()) {
      const counts = new Map<string, { containers: number; spots: number; odds: number }>();
      const count = (table: string) => {
        let c = counts.get(table);
        if (!c) counts.set(table, (c = { containers: 0, spots: 0, odds: 0 }));
        return c;
      };
      for (const m of loadMap(map).markers) {
        if (m.type === 'lootContainer') {
          for (const t of Object.keys(
            containerMix(m, loadLootContainers(), loadLootBlends(), loadLootTables())?.tables ?? {},
          ))
            count(t).containers++;
        }
        if (m.type === 'lootSpawn') {
          // A spot in a mix counts for each of its tables, at that table's share of its odds.
          const mix = spotMix(m, loadLootBlends());
          const total = Object.values(mix.tables).reduce((a, b) => a + b, 0) + (mix.empty ?? 0);
          for (const [t, w] of Object.entries(mix.tables)) {
            const c = count(t);
            c.spots++;
            c.odds += ((m.chance ?? 1) * w) / total;
          }
        }
        if (m.type === 'enemySpawn') {
          for (const [table, w] of Object.entries(m.lootWeights ?? {}))
            add(table, `enemy spawn ${m.id} on ${map}: weight ×${w}`, { map });
        }
      }
      for (const [table, c] of counts) {
        const parts = [
          c.containers && `${c.containers} container${c.containers === 1 ? '' : 's'}`,
          c.spots &&
            `${c.spots} loose spot${c.spots === 1 ? '' : 's'} (${Math.round((c.odds / c.spots) * 100)}% chance each, on average)`,
        ].filter(Boolean);
        add(table, `map ${map}: ${parts.join(', ')}`, { map });
      }
    }
    prefabs ??= loadById(PREFAB_FORMAT, prefabFiles);
    const tables = loadById(LOOT_TABLE_FORMAT, lootTableFiles);
    for (const [prefab, doc] of prefabs) {
      for (const table of tables.keys()) {
        const n = countLootTable(doc, table);
        if (n) add(table, `prefab ${prefab}: ${n} (counted in the maps above)`);
      }
    }
    for (const k of loadLootContainers().values()) {
      for (const [table, w] of Object.entries(
        k.loot ? resolveMix(k.loot, loadLootBlends()).tables : {},
      ))
        add(table, `container kind ${k.name}: weight ${w} (its containers counted above)`, {
          open: `loot-containers/${k.id}`,
        });
    }
    for (const e of rawContent().enemies.values()) {
      for (const [table, w] of Object.entries(e.loot?.tables ?? {}))
        add(table, `enemy ${e.id}: weight ${w}`);
    }
    lootUses = uses;
  }
  return lootUses.get(id) ?? [];
}

/** Whether a loot mix (as written) has a weight for a table. */
const namesTable = (mix: unknown, id: string): boolean =>
  !!mix && typeof mix === 'object' && id in ((mix as { tables?: object }).tables ?? {});

/** How many times a doc names a loot table. */
function countLootTable(value: unknown, id: string): number {
  if (Array.isArray(value)) return value.reduce((n: number, v) => n + countLootTable(v, id), 0);
  if (value === null || typeof value !== 'object') return 0;
  return Object.entries(value).reduce(
    (n, [k, v]) =>
      n +
      ((k === 'lootTable' && v === id) || (k === 'mix' && namesTable(v, id))
        ? 1
        : countLootTable(v, id)),
    0,
  );
}

/**
 * The raids the menu may list, in their `order`: not the offline ones (the tutorial's). It
 * leaves out those the server says are closed, the `dev` ones (maps still being built)
 * until it says otherwise.
 */
export function raidIds(): string[] {
  raids ??= loadById(RAID_FORMAT, raidFiles);
  const have = mapIds();
  return [...raids.values()]
    .filter((r) => !r.offline && have.includes(r.map))
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id))
    .map((r) => r.id);
}

/** A raid config from content/raids, checked to name a map that exists. */
export function loadRaid(id: string): RaidDef {
  raids ??= loadById(RAID_FORMAT, raidFiles);
  const raid = raids.get(id);
  if (!raid) throw new Error(`no raid "${id}" in content/raids`);
  if (!mapIds().includes(raid.map))
    throw new Error(`content/raids/${id}.json: no map "${raid.map}"`);
  return raid;
}

export function tutorialIds(): string[] {
  return [...loadById(TUTORIAL_FORMAT, tutorialFiles).keys()];
}

/**
 * A tutorial from content/tutorials (TU-2, 2026-11-09), checked against the rest of content:
 * its raid (offline), its kit, the items its steps name, and the zones, doors and markers
 * in its map.
 */
export function loadTutorial(id: string): CompiledTutorial {
  const def = loadById(TUTORIAL_FORMAT, tutorialFiles).get(id);
  const source = `content/tutorials/${id}.json`;
  if (!def) throw new Error(`no tutorial "${id}" in content/tutorials`);
  const raid = loadRaid(def.raid);
  if (!raid.offline) throw new Error(`${source}: raid "${raid.id}" isn't offline`);
  loadStartingKit(def.kit);
  const items = loadItems();
  const buttons = new Set<string>(CONTROLS.map((c) => c.id));
  for (const s of def.steps) {
    if (s.trigger.type === 'carry' && !items.has(s.trigger.item))
      throw new Error(`${source}: step "${s.id}": no item "${s.trigger.item}"`);
    for (const b of s.buttons ?? [])
      if (!buttons.has(b)) throw new Error(`${source}: step "${s.id}": no HUD button "${b}"`);
  }
  return compileTutorial(def, loadMap(raid.map));
}

/** Fetches a tutorial's map, for loadTutorial. */
export function ensureTutorial(id: string): Promise<void> {
  const def = loadById(TUTORIAL_FORMAT, tutorialFiles).get(id);
  if (!def) return Promise.reject(new Error(`no tutorial "${id}" in content/tutorials`));
  return ensureMap(loadRaid(def.raid).map);
}

/**
 * A starting kit from content/starting-kits. The server gives new players theirs; the client
 * needs one only for play-testing from the map editor.
 */
export function loadStartingKit(id: string): StartingKitDef {
  const kit = loadById(STARTING_KIT_FORMAT, startingKitFiles).get(id);
  if (!kit) throw new Error(`no starting kit "${id}" in content/starting-kits`);
  return kit;
}

/** Every vendor in content/vendors, with their offers checked against the items. */
export function loadVendors(): ReadonlyMap<string, VendorDef> {
  if (!vendors) {
    const all = loadById(VENDOR_FORMAT, vendorFiles);
    stockPools(all, loadItems());
    checkVendors(all, loadItems());
    // In their order on the vendors page.
    vendors = new Map([...all].sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0)));
  }
  return vendors;
}

/** Every Hangar module (H3), checked against the items, in their order on the Hangar page. */
export function loadHangar(): ReadonlyMap<string, HangarModuleDef> {
  if (!hangar) {
    const all = loadById(HANGAR_FORMAT, hangarFiles);
    checkHangar(all, loadItems());
    hangar = new Map([...all].sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0)));
  }
  return hangar;
}

/** The Hangar's modules, for an item's uses. */
export function hangarContent(): HangarContent {
  return { modules: loadHangar() };
}

/** Every quest in content/quests, checked against the vendors and items. */
export function loadQuests(): ReadonlyMap<string, QuestDef> {
  if (!quests) {
    const all = loadById(QUEST_FORMAT, questFiles);
    checkQuests(all, loadVendors(), loadItems());
    quests = all;
  }
  return quests;
}

/**
 * Checks that every quest's investigate objectives, and its quest items' spots (session
 * 14b), name quest markers on a map.
 */
export function checkQuestMarkers(): void {
  const problem = questMarkerProblem(loadQuests(), questMarkerIds);
  if (problem) throw new Error(problem);
}

/**
 * The first quest objective naming a map or quest marker that isn't there, or null.
 * `markersOn` lists a map's quest marker ids, or undefined for no such map. The quest
 * editor (2026-11-11) passes its own index, made once, so it needn't compile maps per edit.
 */
export function questMarkerProblem(
  quests: ReadonlyMap<string, QuestDef>,
  markersOn: (map: string) => readonly string[] | undefined,
  zonesOn: (map: string) => readonly string[] | undefined = mapZoneIds,
): string | null {
  for (const q of quests.values()) {
    for (const o of q.objectives) {
      const map = objectiveMap(o);
      if (map === undefined) continue;
      const markers = markersOn(map);
      if (!markers) return `quest ${q.id}: no map "${map}"`;
      for (const id of objectiveMarkers(o)) {
        if (!markers.includes(id)) return `quest ${q.id}: no quest marker "${id}" on ${map}`;
      }
      const zones = objectiveZones(o);
      if (!zones.length) continue;
      const on = zonesOn(map) ?? [];
      for (const id of zones) {
        if (!on.includes(id)) return `quest ${q.id}: no zone "${id}" on ${map}`;
      }
    }
  }
  return null;
}

/**
 * A map's zones as drawn in the map editor (from the file, not compiled: zones are the
 * file's own), or undefined if there's no such map.
 */
export function mapZones(
  map: string,
): { id: string; name: string; extraction: boolean }[] | undefined {
  return checkedMaps().get(map)?.zones.map((z) => ({ id: z.id, name: z.name, extraction: !!z.extraction }));
}

/** A map's zone ids, or undefined if there's no such map. */
export function mapZoneIds(map: string): string[] | undefined {
  return mapZones(map)?.map((z) => z.id);
}

/** A map's quest marker ids, or undefined if there's no such map. */
export function questMarkerIds(map: string): string[] | undefined {
  if (!mapIds().includes(map)) return undefined;
  return loadMap(map)
    .markers.filter((m) => m.type === 'questMarker')
    .map((m) => m.id);
}

/** Every quest file as written, unchecked and without the schema's defaults, for the quest editor. */
export function questDocs(): ReadonlyMap<string, unknown> {
  return new Map(
    Object.entries(questFiles).map(([path, doc]) => [
      path.slice(path.lastIndexOf('/') + 1, -'.json'.length),
      doc,
    ]),
  );
}

// The item editor (session 18) checks everything that names items against the items as
// edited, so these are loaded without the checks against content/items that the game runs.
let raw:
  | {
      enemies: ReadonlyMap<string, EnemyDef>;
      loadouts: ReadonlyMap<string, LoadoutDef>;
      lootTables: ReadonlyMap<string, LootTableDef>;
      vendors: ReadonlyMap<string, VendorDef>;
      quests: ReadonlyMap<string, QuestDef>;
      kits: ReadonlyMap<string, StartingKitDef>;
      doors: { map: string; id: string; key: string }[];
    }
  | undefined;

function rawContent(): NonNullable<typeof raw> {
  if (!raw) {
    const doors = mapIds().flatMap((map) =>
      loadMap(map).doors.flatMap((d) =>
        d.key === undefined ? [] : [{ map, id: d.id, key: d.key }],
      ),
    );
    raw = {
      enemies: loadById(ENEMY_FORMAT, enemyFiles),
      loadouts: loadById(LOADOUT_FORMAT, loadoutFiles),
      lootTables: loadById(LOOT_TABLE_FORMAT, lootTableFiles),
      vendors: loadById(VENDOR_FORMAT, vendorFiles),
      quests: loadById(QUEST_FORMAT, questFiles),
      kits: loadById(STARTING_KIT_FORMAT, startingKitFiles),
      doors,
    };
  }
  return raw;
}

/**
 * What the rest of content/ would have wrong with these items, as the game and server load
 * it: references between the items, enemy loadouts, loot tables, vendors, quests, maps'
 * door keys, and each starting kit making a new player's profile that passes the server's
 * checks. The first problem, or null.
 */
export function itemContentProblem(items: ItemDb): string | null {
  const c = rawContent();
  try {
    checkItems(items);
    checkEnemies(c.enemies, c.loadouts, items);
    checkLootTables(c.lootTables, items);
    stockPools(c.vendors, items);
    checkVendors(c.vendors, items);
    checkQuests(c.quests, c.vendors, items);
    checkSounds(loadById(SOUND_FORMAT, soundFiles), items, []);
    for (const d of c.doors) {
      if (items.get(d.key)?.type !== 'key')
        return `door ${d.id} on ${d.map}: "${d.key}" is not a key item`;
    }
    for (const kit of c.kits.values()) {
      const bad = checkProfile(items, newProfile(items, kit));
      if (bad) return `content/starting-kits/${kit.id}.json: ${bad}`;
    }
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return null;
}

/**
 * Where the rest of content/ names an item, for the item editor: one line each, like
 * "loot table household". Items naming it (a gun its round fits, an attachment's guns) come from
 * the items given, as edited.
 */
export function itemUses(id: string, items: ItemDb): string[] {
  const c = rawContent();
  const out: string[] = [];
  for (const def of items.values()) {
    const gun = items.get(id);
    if (def.type === 'weapon' && gun?.type === 'ammo' && def.caliber === gun.caliber)
      out.push(`${def.id} fires it`);
    if (
      def.type === 'attachment' &&
      (def.weapons || def.platforms) &&
      gun?.type === 'weapon' &&
      fits(items, gun, def)
    )
      out.push(`${def.id} fits it`);
  }
  const kinds: [string, ReadonlyMap<string, unknown>][] = [
    ['loadout', c.loadouts],
    ['loot table', c.lootTables],
    ['vendor', c.vendors],
    ['quest', c.quests],
    ['starting kit', c.kits],
  ];
  for (const [kind, docs] of kinds) {
    for (const [docId, doc] of docs) if (names(doc, id)) out.push(`${kind} ${docId}`);
  }
  for (const d of c.doors) if (d.key === id) out.push(`door ${d.id} on ${d.map}`);
  return out;
}

/** Whether a content doc names an item: as an `item`, or in a starting kit's gear. */
function names(value: unknown, id: string, key = ''): boolean {
  if (Array.isArray(value)) return value.some((v) => names(v, id, key));
  if (value === null || typeof value !== 'object') return key === 'item' && value === id;
  return Object.entries(value).some(([k, v]) => (key === 'gear' ? v === id : names(v, id, k)));
}
