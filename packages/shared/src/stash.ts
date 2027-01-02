import { itemDef, stackSize, type ItemDb } from './content/items';
import { addItem, foundCount, removeAt, takeStacks, type Grid, type Item } from './inventory/grid';
import type { Profile } from './profile';
import type { GearSlot } from './sim/gear';
import { settleHand } from './sim/knife';
import {
  applyInventory,
  loadGun,
  refusedForRoom,
  bagGrid,
  gridOf,
  type GridRef,
  type InventoryAction,
  type ItemRef,
  type Owner,
} from './sim/looting';
import { createItem } from './sim/create-item';
import { createWeapon } from './sim/weapons';
import { createState, type Character, type SimState } from './sim/state';
import { createHealth } from './sim/health';
import { MOVEMENT } from './sim/movement';
import { kitUsedUp, repairArmor } from './sim/repair';

/*
 * The stash screen between raids (session 13). The profile is wrapped in a tiny raid
 * state: one player wearing the profile's gear, standing at one loot container per stash
 * page, whose grids are the pages. So the raid's inventory actions, rules and screen work
 * unchanged. The state shares the profile's objects, so an action edits the profile itself.
 */

const PAGE_PREFIX = 'stash-';

/** A stash page (from 0) as a loot container, in inventory actions. */
export function stashOwner(page: number): Owner {
  return { kind: 'container', id: `${PAGE_PREFIX}${page}` };
}

/** Which stash page an owner is, or -1. */
export function stashPageOf(owner: Owner): number {
  if (owner.kind !== 'container' || !owner.id.startsWith(PAGE_PREFIX)) return -1;
  return Number(owner.id.slice(PAGE_PREFIX.length));
}

export interface StashState {
  profile: Profile;
  sim: SimState;
  player: Character;
}

/** Wraps a profile for the stash screen. Edits through applyStash change it in place. */
export function openStash(profile: Profile): StashState {
  const sim = createState(1);
  const player: Character = {
    id: sim.nextId++,
    kind: 'character',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    mode: 'ground',
    height: MOVEMENT.standHeight,
    ladder: -1,
    vaulting: null,
    jumpHeld: false,
    landingSpeed: 0,
    health: createHealth(),
    gear: profile.gear,
    marked: false,
    aim: 0,
    draw: 0,
    swing: 0,
    using: null,
    extracting: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    ai: null,
  };
  sim.entities.push(player);
  profile.stash.forEach((grid, i) => {
    sim.loot.push({ id: `${PAGE_PREFIX}${i}`, def: PAGE_PREFIX, x: 0, y: 0, z: 0, grid });
  });
  return { profile, sim, player };
}

/** The pages from `first`, then the rest in order. */
function pageOrder(s: StashState, first: number): number[] {
  const n = s.profile.stash.length;
  return Array.from({ length: n }, (_, i) => (first + i) % n);
}

/** The item a ref points at, as an object, or null. */
function itemAt(s: StashState, ref: ItemRef): Item | null {
  if ('ground' in ref) return null;
  if ('slot' in ref) {
    if (ref.owner.kind !== 'self') return null;
    return (s.profile.gear as unknown as Record<GearSlot, Item | null>)[ref.slot];
  }
  // The stash, outside a raid: nothing to see through.
  return gridOf(s.sim, s.player, ref, null)?.items[ref.index]?.item ?? null;
}

/**
 * A grid of the profile's, by a ref as the stash screen sees it: one of the gear's (a
 * rig's or backpack's inside, the vault), a stash page, or inside a rig or backpack
 * lying on a page or in a backpack, at any depth. Null if there's no such grid.
 */
export function stashGridOf(profile: Profile, ref: GridRef): Grid | null {
  const page = stashPageOf(ref.owner);
  if (page >= 0) {
    return ref.grid === 'loot' ? bagGrid(profile.stash[page] ?? null, ref.inside) : null;
  }
  if (ref.owner.kind !== 'self') return null;
  const g = profile.gear;
  // A bag lying in the backpack opens too, at any depth (2026-11-11).
  return bagGrid(gearGridOf(g, ref.grid), ref.inside);
}

function gearGridOf(g: Profile['gear'], name: GridRef['grid']): Grid | null {
  switch (name) {
    case 'pockets':
      return g.pockets;
    case 'rig':
      return g.rig?.grid ?? null;
    case 'backpack':
      return g.backpack?.grid ?? null;
    case 'vault':
      return g.vault;
    default:
      return null;
  }
}

/** A stack for addToStash: an item and how many. */
export interface NewStack {
  item: string;
  count?: number | undefined;
  /** For a gun: the attachments it comes fitted with. */
  attachments?: readonly string[] | undefined;
  /** For a key: its uses left, if fewer than a new one's (a quest's reward). */
  left?: number | undefined;
}

/**
 * A new item for the stash, from a vendor (13b) or a quest's rewards (14): a gun comes
 * empty (the user's call, 2026-11-01), with its own magazine but no rounds, and only the
 * attachments the offer fits (the AUG A3's optic, 2026-11-05). Rounds are always got separately, so buying a gun and selling it back
 * can't pay out for rounds it never cost.
 */
export function newStashItem(items: ItemDb, s: NewStack): Item {
  if (itemDef(items, s.item).type !== 'weapon') {
    const item = createItem(items, s.item, s.count ?? 1);
    if (s.left !== undefined && item.left !== undefined) item.left = Math.min(item.left, s.left);
    return item;
  }
  return createWeapon(items, s.item, s.attachments);
}

/**
 * Puts new items into the stash, page `page` first, then the others, all or none: a
 * vendor's offer (13b) or a quest's rewards (14). Each stack is a whole number of items
 * up to its stack size, made by `make` (createItem unless given). Returns whether it all
 * fitted; if not, nothing changes.
 */
export function addToStash(
  profile: Profile,
  items: ItemDb,
  stacks: readonly NewStack[],
  page = 0,
  make: (items: ItemDb, s: NewStack) => Item = (items, s) => createItem(items, s.item, s.count),
): boolean {
  // Into copies of the pages, kept only if all of it fits: a stack can top up others.
  const pages = JSON.parse(JSON.stringify(profile.stash)) as Grid[];
  const n = pages.length;
  for (const s of stacks) {
    const item = make(items, {
      item: s.item,
      count: Math.min(s.count ?? 1, stackSize(itemDef(items, s.item))),
      attachments: s.attachments,
      left: s.left,
    });
    let left = item.count;
    for (let i = 0; i < n && left > 0; i++) left = addItem(items, pages[(page + i) % n]!, item);
    if (left > 0) return false;
  }
  profile.stash = pages;
  return true;
}

/**
 * A repair between raids: at once, with a kit and armor anywhere in the gear or stash.
 * A kit with no points left is removed. The infinite consumables cheat (on s.player)
 * gives the points back.
 */
function repairNow(s: StashState, items: ItemDb, kitRef: ItemRef, armorRef: ItemRef): boolean {
  const kit = itemAt(s, kitRef);
  const armor = itemAt(s, armorRef);
  if (!kit || !armor || kit.item !== kitRef.item || armor.item !== armorRef.item) return false;
  const points = kit.left ?? 0;
  if (repairArmor(items, kit, armor) <= 0) return false;
  if (s.player.admin?.infiniteConsumables) kit.left = points;
  else if (kitUsedUp(kit) && 'index' in kitRef) {
    const grid = stashGridOf(s.profile, kitRef);
    if (grid?.items[kitRef.index]?.item === kit) removeAt(grid, kitRef.index);
  }
  return true;
}

/** Applies the action; a double-tap into a page without room for all of it tries the others. */
function apply(s: StashState, items: ItemDb, action: InventoryAction): boolean {
  if (action.type === 'repair') return repairNow(s, items, action.kit, action.armor);
  if (action.type === 'load') return loadGun(s.sim, s.player, items, action.gun, action.from, true);
  // Into a stored bag: that one only.
  const page = action.type === 'quick' && !action.inside ? stashPageOf(action.to) : -1;
  if (action.type !== 'quick' || page < 0) {
    return applyInventory(s.sim, s.player, items, action, undefined, true);
  }
  let changed = false;
  // Part of a stack: what's still to go.
  let count = action.count;
  for (const p of pageOrder(s, page)) {
    const item = itemAt(s, action.from);
    if (!item) break;
    const had = item.count;
    const next = { ...action, to: stashOwner(p), ...(count !== undefined && { count }) };
    if (applyInventory(s.sim, s.player, items, next, undefined, true)) changed = true;
    // Gone from where it was: all of it went in.
    if (itemAt(s, action.from) !== item) break;
    if (count !== undefined && (count -= had - item.count) <= 0) break;
  }
  return changed;
}

/**
 * Applies an inventory action to the stash and gear. A double-tap into the stash goes to
 * the page it names, then the others. Anything the action would drop on the ground (no
 * room for it) goes into the stash instead, from `page` on; if the stash has no room
 * either, nothing changes. If the slot in hand was emptied, the knife is in hand instead; otherwise what's in hand is
 * the player's choice, kept as it is. A repair, and loading the gun in hand, are done at
 * once (in a raid they take time).
 * Returns whether anything changed.
 */
export function applyStash(
  s: StashState,
  items: ItemDb,
  action: InventoryAction,
  page = 0,
): boolean {
  if (action.type === 'move' && 'owner' in action.to && action.to.owner.kind === 'ground')
    return false;
  if (action.type === 'quick' && action.to.kind === 'ground') return false;
  const { profile, sim } = s;
  const pages = profile.stash;
  const before = JSON.stringify({ gear: profile.gear, stash: pages.map((g) => g.items) });
  if (!apply(s, items, action)) return false;
  let ok = true;
  for (const g of sim.ground.splice(0)) {
    let left = g.item.count;
    for (const p of pageOrder(s, page)) if (left > 0) left = addItem(items, pages[p]!, g.item);
    if (left > 0) ok = false;
  }
  if (!ok) {
    const was = JSON.parse(before) as {
      gear: Profile['gear'];
      stash: Profile['stash'][0]['items'][];
    };
    Object.assign(profile.gear, was.gear);
    pages.forEach((grid, i) => (grid.items = was.stash[i]!));
    return false;
  }
  settleHand(profile.gear);
  return true;
}

/** Whether an action applyStash just refused was refused for want of room, to say so. */
export function stashNoRoom(s: StashState, items: ItemDb, action: InventoryAction): boolean {
  return refusedForRoom(s.sim, s.player, items, action, null, true);
}

/*
 * Taking items out of the stash for something between raids: a quest's hand-over (session
 * 14) or a Hangar upgrade (H1). Only plain items count (nothing in them or fitted to
 * them), from the pages and the rigs and backpacks stored on them, never from worn gear.
 */

/** An item in the stash that can be handed over: nothing in it or fitted to it. */
export function plainItem(item: Item): boolean {
  if (item.grid?.items.length) return false;
  return !Object.values(item.attachments ?? {}).some((a) => a);
}

/** The stash's grids, each page then the rigs and backpacks in it (and rigs in those). */
function stashGrids(profile: Profile): Grid[] {
  const out: Grid[] = [];
  const add = (grid: Grid): void => {
    out.push(grid);
    for (const g of grid.items) if (g.item.grid) add(g.item.grid);
  };
  for (const page of profile.stash) add(page);
  return out;
}

/** How many plain items matching `take` the stash holds; with onlyFound, those found in raid. */
export function stashCount(
  profile: Profile,
  take: (item: Item) => boolean,
  onlyFound = false,
): number {
  let n = 0;
  for (const grid of stashGrids(profile))
    for (const g of grid.items)
      if (plainItem(g.item) && take(g.item)) n += onlyFound ? foundCount(g.item) : g.item.count;
  return n;
}

/**
 * Takes up to `count` plain items matching `take` out of the stash, the last placed
 * first, and returns how many it took. Found ones go last, or alone with onlyFound.
 */
export function takeFromStash(
  profile: Profile,
  take: (item: Item) => boolean,
  count: number,
  onlyFound = false,
): number {
  return takeStacks(stashGrids(profile), (i) => plainItem(i) && take(i), count, onlyFound);
}

/**
 * Every item in the stash matching `take`, whatever is in or fitted to it (a gun turned in
 * whole for a build objective), from the pages and the rigs and backpacks on them.
 */
export function findInStash(profile: Profile, take: (item: Item) => boolean): Item[] {
  const out: Item[] = [];
  for (const grid of stashGrids(profile))
    for (const g of grid.items) if (take(g.item)) out.push(g.item);
  return out;
}

/** Takes the first item matching `take` out of the stash whole, or returns null. */
export function takeOneFromStash(profile: Profile, take: (item: Item) => boolean): Item | null {
  for (const grid of stashGrids(profile)) {
    const i = grid.items.findIndex((g) => take(g.item));
    if (i < 0) continue;
    const item = grid.items[i]!.item;
    removeAt(grid, i);
    return item;
  }
  return null;
}
