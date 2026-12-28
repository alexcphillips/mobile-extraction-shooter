import {
  ENEMY_FORMAT,
  HANGAR_FORMAT,
  ITEM_FORMAT,
  QUEST_FORMAT,
  RAID_FORMAT,
  STARTING_KIT_FORMAT,
  VENDOR_FORMAT,
  checkHangar,
  checkItems,
  checkQuests,
  checkVendors,
  stockPools,
  loadById,
  type EnemyDef,
  type HangarModuleDef,
  type ItemDb,
  type QuestDef,
  type RaidDef,
  type StartingKitDef,
  type VendorDef,
} from '@mes/shared';
import files from './generated/content.js';

// The content the server checks against, bundled by scripts/bundle-content.mjs. Each kind
// is loaded and checked the first time it's needed, then kept for the isolate's life.

function ofKind(kind: string): Record<string, unknown> {
  const prefix = `content/${kind}/`;
  return Object.fromEntries(Object.entries(files).filter(([path]) => path.startsWith(prefix)));
}

/** A map's extraction zones, as far as the server needs them: what leaving by one needs. */
export interface MapExit {
  id: string;
  pay?: number;
  noBackpack?: true;
}

/** A map's exits (bundle-content.mjs's map-exits), or none for a map it doesn't know. */
export function mapExits(map: string): readonly MapExit[] {
  const file = files[`content/map-exits/${map}.json`] as { exits?: MapExit[] } | undefined;
  return file?.exits ?? [];
}

/** How many player spawns a map has: the most groups in one of its raids (C18). */
export function mapSpawns(map: string): number {
  const file = files[`content/map-exits/${map}.json`] as { spawns?: number } | undefined;
  return file?.spawns ?? 1;
}

let items: ItemDb | undefined;
let raids: Map<string, RaidDef> | undefined;
let kits: Map<string, StartingKitDef> | undefined;
let vendors: Map<string, VendorDef> | undefined;
let quests: Map<string, QuestDef> | undefined;
let hangar: Map<string, HangarModuleDef> | undefined;
let enemies: Map<string, EnemyDef> | undefined;

export function loadItems(): ItemDb {
  if (!items) {
    const all = loadById(ITEM_FORMAT, ofKind('items'));
    checkItems(all);
    items = all;
  }
  return items;
}

function loadRaids(): Map<string, RaidDef> {
  raids ??= loadById(RAID_FORMAT, ofKind('raids'));
  return raids;
}

/** A raid config by id, or undefined. */
export function raidDef(id: string): RaidDef | undefined {
  return loadRaids().get(id);
}

/** Every raid config. */
export function raidDefs(): RaidDef[] {
  return [...loadRaids().values()];
}

export function startingKit(id: string): StartingKitDef {
  kits ??= loadById(STARTING_KIT_FORMAT, ofKind('starting-kits'));
  const kit = kits.get(id);
  if (!kit) throw new Error(`no starting kit "${id}" in content/starting-kits`);
  return kit;
}

export function loadVendors(): Map<string, VendorDef> {
  if (!vendors) {
    const all = loadById(VENDOR_FORMAT, ofKind('vendors'));
    stockPools(all, loadItems());
    checkVendors(all, loadItems());
    vendors = all;
  }
  return vendors;
}

/** A vendor by id, or undefined. Its offers are checked against the items. */
export function vendorDef(id: string): VendorDef | undefined {
  return loadVendors().get(id);
}

/** Every quest, checked against the vendors and items. */
export function loadQuests(): ReadonlyMap<string, QuestDef> {
  if (!quests) {
    const all = loadById(QUEST_FORMAT, ofKind('quests'));
    checkQuests(all, loadVendors(), loadItems(), loadEnemies());
    quests = all;
  }
  return quests;
}

/** A quest by id, or undefined. */
export function questDef(id: string): QuestDef | undefined {
  return loadQuests().get(id);
}

/** Every Hangar module, checked against the items. */
export function loadHangar(): ReadonlyMap<string, HangarModuleDef> {
  if (!hangar) {
    const all = loadById(HANGAR_FORMAT, ofKind('hangar'));
    checkHangar(all, loadItems());
    hangar = all;
  }
  return hangar;
}

/** A Hangar module by id, or undefined. */
export function hangarModule(id: string): HangarModuleDef | undefined {
  return loadHangar().get(id);
}

/**
 * Every enemy type, for what killing one is worth (PMC XP, 2026-11-11). Only the files'
 * shapes are checked: loadouts and looks are the client's business.
 */
export function loadEnemies(): ReadonlyMap<string, EnemyDef> {
  enemies ??= loadById(ENEMY_FORMAT, ofKind('enemies'));
  return enemies;
}
