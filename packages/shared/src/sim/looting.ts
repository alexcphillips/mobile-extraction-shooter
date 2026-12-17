import { isQuestItem, pouchAdd } from './quest-pouch';
import { rollOneOfContainers } from './spawn-roll';
import type { CompiledMap } from '../content/compile';
import type { LootContainerDef } from '../content/loot-containers';
import {
  ATTACHMENT_SLOTS,
  attachmentDef,
  firesRound,
  fitsIn,
  isMagazine,
  itemDef,
  magazineFed,
  mountsOn,
  carrierOf,
  CARRIER,
  type PlateSide,
  roundOf,
  slotsTakenBy,
  stockFolds,
  weaponDef,
  type AttachmentDef,
  type AttachmentSlot,
  type ItemDb,
} from '../content/items';
import {
  addItem,
  canHold,
  holdsGrid,
  createGrid,
  dropAt,
  findSpot,
  inGrid,
  itemHeight,
  itemWidth,
  placeAt,
  removeAt,
  rotateAt,
  stackOf,
  type Grid,
  type GridItem,
  type Item,
} from '../inventory/grid';
import { placeByShifting } from '../inventory/make-room';
import {
  CARRIED_GRIDS,
  carriedGrid,
  equip,
  fitsSlot,
  gearConflict,
  heldWeapon,
  stow,
  unequip,
  type Gear,
  type GearSlot,
} from './gear';
import { createRayHit, type CollisionWorld } from '../world/collision-world';
import { isRevealed, keepSearches, revealed } from './search';
import { createItem } from './create-item';
import { dropItem, groundById, type GroundItem } from './ground';
import {
  holdsMagazine,
  packAll,
  packingTimed,
  startLoad,
  startPack,
  startUnload,
  stopPacking,
} from './packing';
import { cameOffGun } from './raid';
import { repairable } from './repair';
import { eyeHeight, eyeX, eyeZ, type Character, type EntityId, type SimState } from './state';
import { touchGround, touchLoot } from './touched';
import {
  attach,
  slotFor,
  createWeaponStats,
  detach,
  loadedAmmo,
  partIn,
  partOut,
  setFolded,
  weaponStats,
  type WeaponState,
} from './weapons';
import { hypot, hypot3 } from '../math';

/**
 * How far a body or a loot container can be from your feet to loot it, in meters:
 * across, and up or down.
 */
export const LOOT_REACH = 2;

/** A desk, cabinet or crate placed in the raid, and what's in it. */
export interface LootContainer {
  /** Its marker's path id. */
  id: string;
  /** Its kind, in content/loot-containers. */
  def: string;
  x: number;
  y: number;
  z: number;
  /** Takes rigs and backpacks. */
  grid: Grid;
  /**
   * Made of geometry (a map node's `loot`): the solids aimed at to loot it, and its
   * footprint about (x, z), turned by yaw, that reach is measured from. Absent for a
   * lootContainer marker, which is reached and aimed at as a point.
   */
  shape?: { solids: readonly number[]; hx: number; hz: number; yaw: number };
  /**
   * Someone has searched it (2026-11-03), which lasts the rest of the raid and shows its
   * searched look if it has one. Each container's own: a cabinet's drawers are two
   * containers. Missing (not searched yet, and in older saves) is false.
   */
  searched?: boolean;
}

/** A container was searched for the first time. */
export interface SearchEvent {
  type: 'search';
  by: EntityId;
  container: string;
}

/**
 * Whose items: your own, a dead body's, a loot container's, the ground's, or a rig or
 * backpack's lying on the ground (by its GroundItem.id), whose one grid is 'loot' and which
 * anyone in reach can open where it lies, with nothing to search.
 */
export type Owner =
  | { kind: 'self' }
  | { kind: 'body'; id: EntityId }
  | { kind: 'container'; id: string }
  | { kind: 'ground' }
  | { kind: 'groundBag'; id: number };

export const GROUND_OWNER: Owner = { kind: 'ground' };

/** A character's grids by name, or a loot container's one grid ("loot"). */
export type GridName = 'pockets' | 'rig' | 'backpack' | 'vault' | 'loot';

/**
 * A rig or backpack lying in a grid that takes them (a loot container, a stash page, a
 * backpack), by index; `item` is the definition id the sender saw there, as in InGrid.
 * With `inside`, a bag lying in that one's grid in turn, to any depth (2026-11-11).
 */
export interface BagRef {
  index: number;
  item: string;
  inside?: BagRef;
}

/**
 * A grid by owner and name; with `inside`, the grid inside the rig or backpack lying in
 * that grid (2026-11-01: a tap opens one), or one lying in that, and so on.
 */
export interface GridRef {
  owner: Owner;
  grid: GridName;
  inside?: BagRef;
}

/**
 * An item in a grid, by index. `item` is the definition id the sender saw there; an
 * action whose item has since moved or changed fails rather than taking something else.
 */
export interface InGrid extends GridRef {
  index: number;
  item: string;
}

export interface InSlot {
  owner: Owner;
  slot: GearSlot;
  item: string;
}

/**
 * An item on the ground, by its id (GroundItem.id), so a ref holds while the list changes
 * round it. Each must be within reach.
 */
export interface OnGround {
  owner: { kind: 'ground' };
  ground: number;
  item: string;
}

export type ItemRef = InGrid | InSlot | OnGround;

/** An attachment on a gun: `part` is the attachment id the sender saw in that slot. */
export interface PartRef {
  gun: ItemRef;
  slot: AttachmentSlot;
  part: string;
}

/** A spot in a grid: the top-left cell, and whether the item is turned. */
export type GridSpot = GridRef & { x: number; y: number; rotated: boolean };

/** Dropped at your feet. */
export interface ToGround {
  owner: { kind: 'ground' };
}

/** Where an item is dropped: a spot in a grid, a gear slot, or the ground. */
export type Target = GridSpot | Omit<InSlot, 'item'> | ToGround;

/**
 * Something done in the inventory, sent in PlayerInput.inventory and applied at the start
 * of the next tick, so it works the same when a co-op server runs the raid.
 * - move: drag and drop, to a grid spot (merging onto a stack of the same item), a gear
 *   slot (swapping with what's there if that can go where the dragged item came from;
 *   from the ground, what's there takes its place on the ground) or the ground (dropped
 *   at your feet).
 * - rotate: turns an item where it is.
 * - quick: double-tap. To yourself, into an empty gear slot it fits, else into what you
 *   carry; to a body, into its pockets, rig and backpack; to a container, into it; to the
 *   ground, dropped at your feet. With `inside`, to a rig or backpack lying in the owner's
 *   `grid` (default 'loot') instead, at any depth (2026-11-01: the one open; any owner's
 *   since 2026-11-11). A stack that only partly fits leaves the rest behind.
 *   With `count` (2026-11-01), only that many of a stack go; the rest stay where they were.
 *   Picking up with the use button is a quick move from the ground to yourself.
 * - split (2026-11-01): takes `count` off a stack in a grid into a new stack, in the
 *   first free spot of the same grid; refused with no room there, or if it isn't fewer
 *   than the stack.
 * - attach: puts an attachment on a gun, wherever each is. A loose one: what was in its
 *   slot goes where the new one was (or anywhere in that grid, or else in what you
 *   carry). One from another gun: what was in its slot goes onto that gun if it fits
 *   there (a swap), else into what you carry.
 * - detach: takes the attachment (`part`, as the sender saw it) out of a gun's slot, to a
 *   spot in a grid, or with to null into what you carry.
 * - repair (session 13b): starts repairing one of your armor pieces (worn or in a grid)
 *   with a repair kit you carry (pockets, rig or backpack), taking the kit's use time like
 *   a med (see updateMedUse). The stash does it at once, from anywhere (applyStash).
 * - unload: takes the rounds out of a gun, wherever it is, into what you carry. A
 *   reload in progress stops.
 * - In a raid, what comes off a body's or a container's gun or magazine (an unload, a strip,
 *   an attach or detach with nowhere chosen) stays theirs, never yours (keepWith).
 * - load (2026-10-30): a stack of rounds dropped on a gun that fires them (loadGun).
 *   Into a magazine (loose, or the one in a gun) it's a round at a time in a raid (MG-2,
 *   sim/packing.ts), and so is unloading one.
 * - pack (MG-2, 2026-11-12): Pack Mags: loose rounds in pockets and rig into the magazines
 *   there, the fullest first; a round at a time in a raid (sim/packing.ts), at once
 *   between raids. With stop, stops packing, keeping what's done.
 * - strip (2026-11-11, the user's call): unloads a gun and takes off every attachment
 *   (the magazine too) into c's backpack, then rig, then at its feet (between raids, the
 *   stash's pages). Refused if there's nothing to take off.
 * - plate (GZ-4, 2026-11-12): puts a plate (in a grid) into a carrier's slot (`side`, or
 *   the first empty one, else the front), what was there going where the plate was or into
 *   what you carry. Between raids at once; in a raid it takes the carrier's swap time like
 *   a med (MedUse.plate), and the plate must be carried. unplate takes one out, at once.
 * - mount (GZ-5, 2026-11-12): fits a visor or night vision goggles (in a grid) to a helmet
 *   that has the mount, wherever the helmet is; what was fitted goes where the part was,
 *   else into what you carry. unmount takes it off (`part`, as the sender saw it) to a
 *   grid spot, or with to null into what you carry.
 * - fold (WF-1, 2026-11-12): folds or unfolds a gun's stock, if it folds. The gun in c's
 *   hands takes FOLD_TIME to be ready again, as a draw does.
 * A gun lying in a grid grows where it lies (to the right, or down when turned) when a
 * stock goes on or unfolds; that's refused if the cells it needs aren't free (WF-1).
 * A magazine change hands back the rounds that no longer fit, into what you carry. What
 * has no room (those rounds, a part swapped off, a part taken off into what you carry)
 * is dropped at your feet rather than the action refused (session 11b).
 */
export type InventoryAction =
  | { type: 'move'; from: ItemRef; to: Target }
  | { type: 'rotate'; at: InGrid }
  | { type: 'quick'; from: ItemRef; to: Owner; grid?: GridName; inside?: BagRef; count?: number }
  | { type: 'split'; at: InGrid; count: number }
  /** `slot`: which slot it goes in (a rail item's rail); left out, slotFor's choice. */
  | { type: 'attach'; gun: ItemRef; from: ItemRef | PartRef; slot?: AttachmentSlot }
  | {
      type: 'detach';
      gun: ItemRef;
      slot: AttachmentSlot;
      part: string;
      to: GridSpot | null;
    }
  | { type: 'repair'; kit: ItemRef; armor: ItemRef }
  | { type: 'unload'; gun: ItemRef }
  | { type: 'strip'; gun: ItemRef }
  | { type: 'fold'; gun: ItemRef; folded: boolean }
  | { type: 'mount'; helmet: ItemRef; from: ItemRef }
  | { type: 'plate'; carrier: ItemRef; from: ItemRef; side?: PlateSide }
  | { type: 'unplate'; carrier: ItemRef; side: PlateSide; plate: string; to: GridSpot | null }
  | { type: 'unmount'; helmet: ItemRef; part: string; to: GridSpot | null }
  | { type: 'load'; gun: ItemRef; from: ItemRef }
  | { type: 'pack'; stop?: boolean };

/** An inventory action was applied (ok) or refused. */
export interface InventoryEvent {
  type: 'inventory';
  by: EntityId;
  ok: boolean;
  /**
   * Refused because the item it names is no longer where the player saw it: someone else
   * took or moved it first, or it's out of reach or sight now (C21). The client says so.
   */
  gone?: true;
}

/** The item an action is about, as the player saw it, if it names one. */
function actionItem(action: InventoryAction): ItemRef | null {
  switch (action.type) {
    case 'move':
    case 'quick':
    case 'mount':
    case 'plate':
      return action.from;
    case 'rotate':
    case 'split':
      return action.at;
    case 'attach':
    case 'detach':
    case 'unload':
    case 'strip':
    case 'fold':
    case 'load':
      return action.gun;
    case 'repair':
      return action.armor;
    case 'unplate':
      return action.carrier;
    case 'unmount':
      return action.helmet;
    case 'pack':
      return null;
  }
}

/** Whether an action's item is no longer where it was seen, for InventoryEvent.gone. */
export function actionItemGone(
  state: SimState,
  c: Character,
  action: InventoryAction,
  world: CollisionWorld | null,
): boolean {
  const ref = actionItem(action);
  return !!ref && !find(state, c, ref, world);
}

/**
 * Puts an empty loot container at every lootContainer marker; of those that are options of
 * one copy's `oneOf`, at the one it rolls by weight, or at none.
 */
export function placeLootContainers(
  state: SimState,
  map: CompiledMap,
  defs: ReadonlyMap<string, LootContainerDef>,
): void {
  const picked = rollOneOfContainers(state.rng, map);
  for (const m of map.markers) {
    if (m.type !== 'lootContainer') continue;
    if (m.rolled && !picked.has(m.id)) continue;
    const def = defs.get(m.container);
    if (!def) throw new Error(`loot container ${m.id}: no kind "${m.container}"`);
    const l: LootContainer = {
      id: m.id,
      def: def.id,
      x: m.x,
      y: m.y,
      z: m.z,
      grid: createGrid(def.grid[0], def.grid[1], true),
    };
    if (m.solids) l.shape = { solids: m.solids, hx: m.hx!, hz: m.hz!, yaw: m.yaw };
    state.loot.push(l);
  }
}

export function lootContainerById(state: SimState, id: string): LootContainer | undefined {
  for (const l of state.loot) if (l.id === id) return l;
  return undefined;
}

function near(c: Character, x: number, y: number, z: number): boolean {
  return hypot(x - c.x, z - c.z) <= LOOT_REACH && Math.abs(y - c.y) <= LOOT_REACH;
}

/**
 * How far from its feet a body lying in any direction is covered: most of its length. The
 * use prompt finds a body anywhere it lies, so looting it reaches that far too (2026-11-10).
 */
export const BODY_RADIUS = 1.2;

/*
 * Reach and sight (C21): what's looted must be near c's feet and in sight of c's eye, so
 * nothing is looted through a wall or a closed door. Each check takes the world, or null
 * where there's none to see through (the stash, outside a raid). The sim always passes it.
 */

/**
 * Whether c's feet are near enough a body to loot it: LOOT_REACH from any of it, so
 * LOOT_REACH + BODY_RADIUS from its feet, and some of it in sight. The use prompt asks the
 * same, so it never offers a body that then says it's out of reach.
 */
export function bodyInReach(c: Character, b: Character, world: CollisionWorld | null): boolean {
  if (hypot(b.x - c.x, b.z - c.z) > LOOT_REACH + BODY_RADIUS || Math.abs(b.y - c.y) > LOOT_REACH)
    return false;
  if (!world) return true;
  // Its feet, and along it either way, as it may lie (BODY_RADIUS).
  const fx = -Math.sin(b.yaw) * BODY_RADIUS * 0.6;
  const fz = -Math.cos(b.yaw) * BODY_RADIUS * 0.6;
  const y = b.y + 0.2;
  return (
    lootInSight(world, c, b.x, y, b.z) ||
    lootInSight(world, c, b.x + fx, y, b.z + fz) ||
    lootInSight(world, c, b.x - fx, y, b.z - fz)
  );
}

/** The character whose gear an owner is, if c may reach it: c itself, or a dead body. */
export function ownerCharacter(
  state: SimState,
  c: Character,
  owner: Owner,
  world: CollisionWorld | null,
): Character | null {
  if (owner.kind === 'self') return c;
  if (owner.kind !== 'body' || owner.id === c.id) return null;
  for (const e of state.entities) {
    if (e.id === owner.id) return e.health.dead && bodyInReach(c, e, world) ? e : null;
  }
  return null;
}

/**
 * Whether c can reach an owner's items now. The ground always: each item on it is
 * checked on its own (groundInReach).
 */
export function canReach(
  state: SimState,
  c: Character,
  owner: Owner,
  world: CollisionWorld | null,
): boolean {
  if (owner.kind === 'ground') return true;
  if (owner.kind === 'groundBag') return !!groundBagOf(state, c, owner.id, world);
  if (owner.kind !== 'container') return !!ownerCharacter(state, c, owner, world);
  const l = lootContainerById(state, owner.id);
  return !!l && containerInReach(c, l, world);
}

/** A rig or backpack lying on the ground that c can reach, by its id, or null. */
export function groundBagOf(
  state: SimState,
  c: Character,
  id: number,
  world: CollisionWorld | null,
): GroundItem | null {
  const g = groundById(state, id);
  return g?.item.grid && groundInReach(c, g, world) ? g : null;
}

/**
 * Whether c's feet are within LOOT_REACH of a container (its footprint, or its point) and
 * it's in sight: its middle or a corner, the first thing seen that way being the container
 * itself, so one half behind a pillar can still be looted, as the prompt offers it.
 */
export function containerInReach(
  c: Character,
  l: LootContainer,
  world: CollisionWorld | null,
): boolean {
  if (!l.shape)
    return near(c, l.x, l.y, l.z) && (!world || lootInSight(world, c, l.x, l.y + 0.3, l.z));
  if (!footprintInReach(c, l, l.shape)) return false;
  if (!world) return true;
  const { hx, hz, yaw, solids } = l.shape;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const y = l.y + CONTAINER_SIGHT_Y;
  for (let k = 0; k < 5; k++) {
    // The middle, then the corners pulled in a little.
    const ax = k === 0 ? 0 : (k & 1 ? 1 : -1) * Math.max(0, hx - 0.1);
    const az = k === 0 ? 0 : (k & 2 ? 1 : -1) * Math.max(0, hz - 0.1);
    const x = l.x + ax * cs + az * sn;
    const z = l.z - ax * sn + az * cs;
    if (seesSolid(world, c, x, y, z, solids)) return true;
  }
  return false;
}

/** How high on a container its sight test aims, over its floor: low, as crates are. */
const CONTAINER_SIGHT_Y = 0.35;
const sightHit = createRayHit();

/** Whether the first thing c's eye meets toward a point is one of these solids, or nothing. */
function seesSolid(
  world: CollisionWorld,
  c: Character,
  x: number,
  y: number,
  z: number,
  solids: readonly number[],
): boolean {
  const ex = eyeX(c);
  const ey = eyeHeight(c);
  const ez = eyeZ(c);
  const dx = x - ex;
  const dy = y - ey;
  const dz = z - ez;
  const d = hypot3(dx, dy, dz);
  if (d <= LOOT_SIGHT_SLACK) return true;
  const free = world.raycast(ex, ey, ez, dx / d, dy / d, dz / d, d, sightHit, false, true);
  if (free >= d - LOOT_SIGHT_SLACK) return true;
  return sightHit.kind === 'solid' && solids.includes(sightHit.index);
}

function footprintInReach(
  c: Character,
  l: LootContainer,
  shape: NonNullable<LootContainer['shape']>,
): boolean {
  if (Math.abs(l.y - c.y) > LOOT_REACH) return false;
  // Into its frame, then the distance to its footprint.
  const { hx, hz, yaw } = shape;
  const dx = c.x - l.x;
  const dz = c.z - l.z;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const ox = Math.max(0, Math.abs(dx * cs - dz * sn) - hx);
  const oz = Math.max(0, Math.abs(dx * sn + dz * cs) - hz);
  return hypot(ox, oz) <= LOOT_REACH;
}

/** Marks a container searched by c, if it's in reach and wasn't already. */
export function searchContainer(
  state: SimState,
  c: Character,
  id: string,
  world: CollisionWorld | null,
): void {
  const l = lootContainerById(state, id);
  if (!l || l.searched || c.health.dead || !containerInReach(c, l, world)) return;
  l.searched = true;
  touchLoot(state, id);
  state.events.push({ type: 'search', by: c.id, container: id });
}

function gearGrid(gear: Gear, name: GridName): Grid | null {
  switch (name) {
    case 'pockets':
      return gear.pockets;
    case 'rig':
      return gear.rig?.grid ?? null;
    case 'backpack':
      return gear.backpack?.grid ?? null;
    case 'vault':
      return gear.vault;
    case 'loot':
      return null;
  }
}

/** A grid c can reach, or null. */
export function gridOf(
  state: SimState,
  c: Character,
  ref: GridRef,
  world: CollisionWorld | null,
): Grid | null {
  let grid: Grid | null = null;
  if (ref.owner.kind === 'container') {
    if (ref.grid === 'loot' && canReach(state, c, ref.owner, world)) {
      grid = lootContainerById(state, ref.owner.id)?.grid ?? null;
      // Found to be changed, most likely: the sync rechecks it (touched.ts).
      if (grid) touchLoot(state, ref.owner.id);
    }
  } else if (ref.owner.kind === 'groundBag') {
    if (ref.grid === 'loot') grid = groundBagOf(state, c, ref.owner.id, world)?.item.grid ?? null;
    if (grid) touchGround(state, ref.owner.id);
  } else {
    const ch = ownerCharacter(state, c, ref.owner, world);
    grid = ch ? gearGrid(ch.gear, ref.grid) : null;
  }
  // A bag not yet searched out doesn't open; what's in one shows with it.
  const bag = ref.inside && grid?.items[ref.inside.index]?.item;
  if (bag && !isRevealed(state, c, ref.owner, bag)) return null;
  return bagGrid(grid, ref.inside);
}

/**
 * The grid inside a rig or backpack lying in a grid that takes them (a loot container, a
 * stash page, a backpack), following `inside` down as deep as it goes, checked against
 * what the sender saw at each step; with no bag, the grid itself.
 */
export function bagGrid(grid: Grid | null, inside: BagRef | undefined): Grid | null {
  if (!grid || !inside) return grid;
  if (!grid.containers && !grid.bags) return null;
  const bag = grid.items[inside.index]?.item;
  if (bag?.item !== inside.item || !bag.grid) return null;
  return bagGrid(bag.grid, inside.inside);
}

/**
 * Whether nothing solid is between c's eye and a point, so it isn't looted through a wall.
 * A hit within LOOT_SIGHT_SLACK of the point doesn't count: it's what the point rests on.
 */
export function lootInSight(
  world: CollisionWorld,
  c: Character,
  x: number,
  y: number,
  z: number,
): boolean {
  const ex = eyeX(c);
  const ey = eyeHeight(c);
  const ez = eyeZ(c);
  const dx = x - ex;
  const dy = y - ey;
  const dz = z - ez;
  const d = hypot3(dx, dy, dz);
  if (d <= LOOT_SIGHT_SLACK) return true;
  const free = world.raycast(ex, ey, ez, dx / d, dy / d, dz / d, d, undefined, false, true);
  return free >= d - LOOT_SIGHT_SLACK;
}

/** How far short of a point lootInSight's ray may hit something, in meters. */
const LOOT_SIGHT_SLACK = 0.15;

/**
 * Whether c can reach an item on the ground. With the world, it must be in sight too
 * (lootInSight).
 */
export function groundInReach(c: Character, g: GroundItem, world?: CollisionWorld | null): boolean {
  return near(c, g.x, g.y, g.z) && (!world || lootInSight(world, c, g.x, g.y + 0.1, g.z));
}

function slotOf(gear: Gear, slot: GearSlot): Item | null {
  return (gear as unknown as Record<GearSlot, Item | null>)[slot];
}

/** Where an item is now, resolved and checked against what the sender saw. */
type Found =
  | { at: 'grid'; grid: Grid; index: number; g: GridItem; item: Item }
  | { at: 'slot'; ch: Character; slot: GearSlot; item: Item }
  | { at: 'ground'; list: GroundItem[]; index: number; g: GroundItem; item: Item };

function find(
  state: SimState,
  c: Character,
  ref: ItemRef,
  world: CollisionWorld | null,
): Found | null {
  if ('ground' in ref) {
    const index = state.ground.findIndex((g) => g.id === ref.ground);
    const g = state.ground[index];
    if (!g || g.item.item !== ref.item || !groundInReach(c, g, world)) return null;
    touchGround(state, g.id);
    return { at: 'ground', list: state.ground, index, g, item: g.item };
  }
  if ('slot' in ref) {
    const ch = ownerCharacter(state, c, ref.owner, world);
    const item = ch && slotOf(ch.gear, ref.slot);
    return ch && item?.item === ref.item ? { at: 'slot', ch, slot: ref.slot, item } : null;
  }
  const grid = gridOf(state, c, ref, world);
  const g = grid?.items[ref.index];
  if (!grid || g?.item.item !== ref.item) return null;
  // Not yet searched out (search.ts): as good as not there. A bag's inside shows with it.
  if (!ref.inside && !isRevealed(state, c, ref.owner, g.item)) return null;
  return { at: 'grid', grid, index: ref.index, g, item: g.item };
}

/**
 * A quest item picked up goes into the quest pouch whatever it was dropped on, and only
 * a player has one. A quest item anywhere else (an old save's grid) can only go there too.
 */
function pouchFromGround(c: Character, f: Found): boolean {
  if (!c.gear.vault) return false;
  takeOut(f);
  pouchAdd(c.gear, f.item.item, f.item.count);
  return true;
}

/** Takes a found item out of where it is. */
function takeOut(f: Found): void {
  if (f.at === 'grid') removeAt(f.grid, f.index);
  else if (f.at === 'ground') f.list.splice(f.index, 1);
  else unequip(f.ch, f.slot);
}

/**
 * Applies one inventory action for c. Returns whether it did anything. With the world,
 * what's dropped lands on the surface under c's feet. stash is set by the stash screen
 * (between raids), where a gun swapped off a gun slot goes where the new one was rather
 * than into the backpack, which would take it into the next raid.
 */
export function applyInventory(
  state: SimState,
  c: Character,
  items: ItemDb,
  action: InventoryAction,
  world?: CollisionWorld,
  stash = false,
): boolean {
  const ctx: Ctx = { state, c, items, world: world ?? null, stash };
  if (c.health.dead) return false;
  return keepSearches(state, c, action, () => applyAction(ctx, action));
}

function applyAction(ctx: Ctx, action: InventoryAction): boolean {
  const { state, c, items, world, stash } = ctx;
  switch (action.type) {
    case 'rotate': {
      const grid = gridOf(state, c, action.at, world);
      const g = grid?.items[action.at.index];
      return !!grid && g?.item.item === action.at.item && rotateAt(items, grid, action.at.index);
    }
    case 'move': {
      const from = find(state, c, action.from, world);
      if (from && isQuestItem(items, from.item.item)) return pouchFromGround(c, from);
      return !!from && moveTo(ctx, from, action.to);
    }
    case 'quick': {
      const from = find(state, c, action.from, world);
      if (from && isQuestItem(items, from.item.item)) return pouchFromGround(c, from);
      const count = action.count ?? from?.item.count ?? 0;
      const inside: GridRef | undefined = action.inside && {
        owner: action.to,
        grid: action.grid ?? 'loot',
        inside: action.inside,
      };
      return (
        !!from &&
        validCount(count, from.item.count) &&
        quickMove(ctx, from, action.to, inside, count, ownGrid(action.from))
      );
    }
    case 'split':
      return splitStack(ctx, action.at, action.count);
    case 'attach':
      return 'gun' in action.from
        ? movePart(ctx, action.from, action.gun, action.slot)
        : attachPart(ctx, action.gun, action.from, action.slot);
    case 'detach':
      return detachPart(ctx, action.gun, action.slot, action.part, action.to);
    case 'repair':
      return startRepair(state, c, items, action.kit, action.armor, world);
    case 'unload':
      return unload(ctx, action.gun);
    case 'strip':
      return strip(ctx, action.gun);
    case 'fold':
      return fold(ctx, action.gun, action.folded);
    case 'mount':
      return mountPart(ctx, action.helmet, action.from);
    case 'plate':
      return startPlate(ctx, action.carrier, action.from, action.side);
    case 'unplate':
      return takePlate(ctx, action.carrier, action.side, action.plate, action.to);
    case 'unmount':
      return unmountPart(ctx, action.helmet, action.part, action.to);
    case 'load':
      return loadGun(state, c, items, action.gun, action.from, stash, world);
    case 'pack':
      if (action.stop) {
        if (!c.packing) return false;
        stopPacking(c);
        return true;
      }
      return packingTimed(state, c, stash) ? startPack(c, items) : packAll(c, items);
  }
}

// Scratch for a gun's magazine size.
const loadStats = createWeaponStats();

/**
 * What dropping a stack of rounds on a gun would do (2026-10-30), or null if nothing: it
 * must be a round the gun fires, and not more of what's in it when it's full. Onto the
 * gun in c's hands in a raid ('reload'), it starts a reload with that round, so it takes
 * the reload time as a reload does; the stack must be carried (pockets, rig or backpack:
 * by hand the backpack is in reach, where R reaches only pockets and rig), and the gun drawn, off a ladder and not reloading already.
 * Onto any other gun, or with instant (between raids), it's at once ('load').
 */
export function loadKind(
  state: SimState,
  c: Character,
  items: ItemDb,
  gunRef: ItemRef,
  fromRef: ItemRef,
  instant: boolean,
  world: CollisionWorld | null,
): 'reload' | 'load' | null {
  const f = find(state, c, gunRef, world);
  const from = find(state, c, fromRef, world);
  // A loose magazine takes rounds of its caliber, one round type at a time (MG-1).
  const magDef = f && !f.item.attachments ? itemDef(items, f.item.item) : null;
  if (f && from && magDef && isMagazine(magDef)) {
    const round = roundOf(items, from.item.item);
    if (round?.type !== 'ammo' || round.caliber !== magDef.caliber) return null;
    const n = f.item.mag ?? 0;
    if (n >= magDef.capacity || (n > 0 && f.item.loaded !== round.id)) return null;
    return 'load';
  }
  const gun = f?.item.attachments ? (f.item as WeaponState) : null;
  if (!gun || !from || !firesRound(items, weaponDef(items, gun.item), from.item.item)) return null;
  if (magazineFed(weaponDef(items, gun.item))) {
    // Into the magazine in it, at once; the same rule as a loose one (MG-1).
    if (gun.attachments.magazine === null) return null;
    if (gun.mag > 0 && from.item.item !== loadedAmmo(items, gun)) return null;
    return gun.mag < weaponStats(items, gun, loadStats).magazine ? 'load' : null;
  }
  const full = gun.mag >= weaponStats(items, gun, loadStats).magazine;
  if (full && from.item.item === loadedAmmo(items, gun)) return null;
  if (instant || gun !== heldWeapon(c)) return 'load';
  if (c.draw > 0 || c.mode === 'ladder' || gun.reloading > 0 || from.at !== 'grid') return null;
  for (let i = 0; i < CARRIED_GRIDS; i++) if (carriedGrid(c.gear, i) === from.grid) return 'reload';
  return null;
}

/**
 * Loads a gun from a stack of rounds (see loadKind). At once: more of the round loaded
 * tops it up from the stack; another round takes the old rounds out (into what c carries,
 * or at its feet) and fills it from the stack. A reload in progress stops. Returns
 * whether it did anything.
 */
export function loadGun(
  state: SimState,
  c: Character,
  items: ItemDb,
  gunRef: ItemRef,
  fromRef: ItemRef,
  instant: boolean,
  world?: CollisionWorld | null,
): boolean {
  const kind = loadKind(state, c, items, gunRef, fromRef, instant, world ?? null);
  if (!kind) return false;
  const target = find(state, c, gunRef, world ?? null)!.item;
  // Into a magazine, loose or in a gun: a round at a time in a raid (MG-2).
  if (kind === 'load' && packingTimed(state, c, instant) && holdsMagazine(items, target)) {
    return startLoad(state, c, items, gunRef, fromRef, world ?? null);
  }
  const from = find(state, c, fromRef, world ?? null)!;
  const round = from.item.item;
  if (!target.attachments) {
    // A loose magazine (MG-1).
    const capacity = attachmentDef(items, target.item).capacity!;
    const n = Math.min(capacity - (target.mag ?? 0), from.item.count);
    from.item.count -= n;
    if (from.item.count === 0) takeOut(from);
    target.mag = (target.mag ?? 0) + n;
    target.loaded = round;
    return true;
  }
  const gun = target as WeaponState;
  if (kind === 'reload') {
    gun.reloading = weaponStats(items, gun, loadStats).reloadTime;
    gun.reloadWith = round;
    gun.reloadByHand = true;
    return true;
  }
  const old = loadedAmmo(items, gun);
  const out = round === old ? 0 : gun.mag;
  if (out > 0) gun.mag = 0;
  const n = Math.min(weaponStats(items, gun, loadStats).magazine - gun.mag, from.item.count);
  from.item.count -= n;
  if (from.item.count === 0) takeOut(from);
  gun.mag += n;
  gun.reloading = 0;
  delete gun.reloadWith;
  delete gun.reloadByHand;
  if (round === weaponDef(items, gun.item).ammo) delete gun.loaded;
  else gun.loaded = round;
  stowRounds({ state, c, items, world: world ?? null, stash: instant }, old, out, gunRef);
  return true;
}

/** The carried grids by name, in carriedGrid's order. */
const CARRIED_NAMES: readonly GridName[] = ['pockets', 'rig', 'backpack'];

/**
 * One of c's own items, by a ref to its own gear slots or grids (vault included), checked
 * against what the sender saw; null for anyone else's or the ground's.
 */
export function ownItem(gear: Gear, ref: ItemRef): Item | null {
  if (ref.owner.kind !== 'self' || 'ground' in ref) return null;
  const item =
    'slot' in ref ? slotOf(gear, ref.slot) : gearGrid(gear, ref.grid)?.items[ref.index]?.item;
  return item?.item === ref.item ? item : null;
}

/**
 * An item c can reach now, by ref, checked against what the sender saw: c's own, a dead
 * body's, a container's in reach, or one on the ground in reach. Null if not.
 */
export function reachableItem(
  state: SimState,
  c: Character,
  ref: ItemRef,
  world: CollisionWorld | null,
): Item | null {
  return find(state, c, ref, world)?.item ?? null;
}

/**
 * Starts a repair: the kit must be carried (not in the vault, as for meds) with points
 * left, and the armor not at full durability and in reach: yours, or a body's, a
 * container's or on the ground (the user's call, 2026-11-06). A reload stops. Returns
 * whether it started.
 */
function startRepair(
  state: SimState,
  c: Character,
  items: ItemDb,
  kitRef: ItemRef,
  armorRef: ItemRef,
  world: CollisionWorld | null,
): boolean {
  if (!('grid' in kitRef)) return false;
  const grid = CARRIED_NAMES.indexOf(kitRef.grid);
  const kit = grid < 0 ? null : ownItem(c.gear, kitRef);
  const armor = reachableItem(state, c, armorRef, world);
  if (!kit || !armor || repairable(items, kit, armor) <= 0) return false;
  const def = itemDef(items, kit.item);
  if (def.type !== 'repair') return false;
  const w = heldWeapon(c);
  if (w) w.reloading = 0;
  c.using = {
    grid,
    index: kitRef.index,
    item: kit.item,
    left: def.useTime,
    full: def.useTime,
    armor: armorRef,
  };
  return true;
}

/** Who is acting, and on what. */
interface Ctx {
  state: SimState;
  c: Character;
  items: ItemDb;
  /** Null outside a raid (the stash): nothing to see through. */
  world: CollisionWorld | null;
  stash: boolean;
}

function moveTo(ctx: Ctx, from: Found, to: Target): boolean {
  const { state, c, items, world } = ctx;
  if ('slot' in to) {
    const ch = ownerCharacter(state, c, to.owner, world);
    return !!ch && toSlot(ctx, from, ch, to.slot);
  }
  if (!('grid' in to)) return toGround(ctx, from);
  const grid = gridOf(state, c, to, world);
  if (!grid) return false;
  if (!to.inside && hidesUnder(ctx, to, grid, from.item)) return false;
  if (from.at === 'grid') return dropAt(items, from.grid, from.index, grid, to.x, to.y, to.rotated);
  if (!placeAt(items, grid, from.item, to.x, to.y, to.rotated)) return false;
  takeOut(from);
  return true;
}

/** Whether dropping an item at a grid spot would land on something not yet searched out. */
function hidesUnder(
  ctx: Ctx,
  to: GridRef & { x: number; y: number; rotated: boolean },
  grid: Grid,
  item: Item,
): boolean {
  const r = revealed(ctx.state, ctx.c, to.owner);
  if (!r || r.found === r.total) return false;
  const w = itemWidth(ctx.items, item, to.rotated);
  const h = itemHeight(ctx.items, item, to.rotated);
  return grid.items.some((o) => {
    if (r.shown.has(o.item)) return false;
    const ow = itemWidth(ctx.items, o.item, o.rotated);
    const oh = itemHeight(ctx.items, o.item, o.rotated);
    return to.x < o.x + ow && o.x < to.x + w && to.y < o.y + oh && o.y < to.y + h;
  });
}

/** Drops a found item at c's feet. */
function toGround(ctx: Ctx, from: Found): boolean {
  if (from.at === 'ground') return false;
  takeOut(from);
  dropItem(ctx.state, ctx.c, from.item, ctx.world, ctx.items);
  return true;
}

/** Puts an item in what c carries; what doesn't fit is dropped at its feet. */
function stowOrDrop(ctx: Ctx, item: Item): void {
  if (stow(ctx.c, ctx.items, item) > 0) dropItem(ctx.state, ctx.c, item, ctx.world, ctx.items);
}

/**
 * Drops an item on a gear slot, swapping with what's there if that fits where it came from.
 * An empty rig or backpack dropped on a slot whose bag has things in it takes them along
 * (the user's call, 2026-11-06; any rig, armored or not, or backpack): see moveContents.
 * What doesn't fit in the new bag (2026-11-11, the user's call) is dropped at c's feet in a
 * raid, or put on the stash's pages between raids; with no room there it stays in the old
 * bag, which then swaps only where a bag with things in it may go.
 */
function toSlot(ctx: Ctx, from: Found, ch: Character, slot: GearSlot): boolean {
  const { items } = ctx;
  if (gunToBag(ctx, from, ch, slot)) return true;
  const oldBag = slotOf(ch.gear, slot)?.grid;
  const newBag = from.item.grid;
  if (!oldBag?.items.length || newBag?.items.length !== 0) return swapSlot(items, from, ch, slot);
  // An empty bag lying in the bag it would replace (at any depth): that bag would end up
  // inside itself.
  const oldItem = slotOf(ch.gear, slot);
  if (from.at === 'grid' && oldItem && holdsGrid(oldItem, from.grid)) return false;
  // What wouldn't fit, tried on copies first, and whether it has somewhere to go.
  const trialOld = copyOf(oldBag);
  moveContents(items, trialOld, copyOf(newBag));
  const spill = !trialOld.items.length || !ctx.stash || fitsStash(ctx, trialOld.items);
  if (!spill) {
    if (!swapSlot(items, from, ch, slot)) return false;
    moveContents(items, oldBag, newBag);
    return true;
  }
  // The old bag goes empty, so it may go wherever an empty one can (into a backpack too).
  const contents = oldBag.items;
  oldBag.items = [];
  const swapped = swapSlot(items, from, ch, slot);
  oldBag.items = contents;
  if (!swapped) return false;
  moveContents(items, oldBag, newBag);
  for (const g of oldBag.items.splice(0)) {
    if (ctx.stash) addToStash(ctx, g.item);
    else dropItem(ctx.state, ctx.c, g.item, ctx.world, ctx.items);
  }
  return true;
}

/** A deep copy of plain JSON data (items and grids are). */
const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** The stash's pages, between raids: the stash screen's loot containers (stash.ts). */
const stashPages = (ctx: Ctx): Grid[] => ctx.state.loot.map((l) => l.grid);

/** Whether all of these would fit on the stash's pages, tried on copies. */
function fitsStash(ctx: Ctx, left: readonly GridItem[]): boolean {
  const pages = copyOf(stashPages(ctx));
  return left.every((g) => {
    const item = copyOf(g.item);
    return pages.some((page) => addItem(ctx.items, page, item) === 0);
  });
}

/** Puts an item on the first stash pages with room (fitsStash said there is). */
function addToStash(ctx: Ctx, item: Item): void {
  for (const page of stashPages(ctx)) if (addItem(ctx.items, page, item) === 0) return;
}

/**
 * A gun dropped from a grid on a gun of yours in a gun slot (the user's call, 2026-11-06):
 * yours goes into your backpack, else rig, else pockets, and the new one is equipped. Each
 * keeps its own magazine and rounds. False, with nothing changed, if it's not that or
 * there's no room: then it's the usual swap (swapSlot). Not from the ground, which swaps
 * in place, nor in the stash (see applyInventory).
 */
function gunToBag(ctx: Ctx, from: Found, ch: Character, slot: GearSlot): boolean {
  const { c, items } = ctx;
  const old = slotOf(ch.gear, slot);
  if (ctx.stash || ch !== c || from.at !== 'grid' || slot === 'knife' || !old) return false;
  if (itemDef(items, old.item).type !== 'weapon') return false;
  if (!fitsSlot(items, slot, from.item)) return false;
  // Out first, so a gun from the backpack leaves its room for yours.
  takeOut(from);
  const bags = [c.gear.backpack?.grid, c.gear.rig?.grid, c.gear.pockets];
  if (!bags.some((grid) => grid && addItem(items, grid, old) === 0)) {
    from.grid.items.splice(from.index, 0, from.g);
    return false;
  }
  equip(c, items, slot, from.item);
  return true;
}

/**
 * Moves what's in one bag into another: each item at the same spot if it's free, then the
 * rest auto-placed. What doesn't fit stays in the old bag.
 */
function moveContents(items: ItemDb, from: Grid, to: Grid): void {
  const left = from.items.filter((g) => !placeAt(items, to, g.item, g.x, g.y, g.rotated));
  from.items = left.filter((g) => addItem(items, to, g.item) > 0);
}

function swapSlot(items: ItemDb, from: Found, ch: Character, slot: GearSlot): boolean {
  if (from.at === 'slot' && from.ch === ch && from.slot === slot) return false;
  if (!fitsSlot(items, slot, from.item)) return false;
  // Body armor and an armored rig never go on together (2026-11-11).
  if (gearConflict(items, ch.gear, slot, from.item)) return false;
  const old = slotOf(ch.gear, slot);
  if (!old) {
    takeOut(from);
    equip(ch, items, slot, from.item);
    return true;
  }
  if (from.at === 'ground') {
    // What was in the slot takes its place on the ground.
    const item = from.item;
    from.g.item = old;
    equip(ch, items, slot, item);
    return true;
  }
  if (from.at === 'slot') {
    if (!fitsSlot(items, from.slot, old)) return false;
    if (gearConflict(items, from.ch.gear, from.slot, old)) return false;
    unequip(from.ch, from.slot);
    equip(ch, items, slot, from.item);
    equip(from.ch, items, from.slot, old);
    return true;
  }
  // From a grid: the old item goes where the new one was, or anywhere else in that grid.
  if (!canHold(items, from.grid, old)) return false;
  const { x, y, rotated } = from.g;
  removeAt(from.grid, from.index);
  const placed =
    placeAt(items, from.grid, old, x, y, rotated) ||
    placeAt(items, from.grid, old, x, y, !rotated) ||
    addItem(items, from.grid, old) === 0;
  if (!placed) {
    from.grid.items.splice(from.index, 0, from.g);
    return false;
  }
  equip(ch, items, slot, from.item);
  return true;
}

/** Gun slots in the order a double-tapped gun fills them: a pistol has only the sidearm. */
const PISTOL_SLOTS: readonly GearSlot[] = ['sidearm'];
const GUN_SLOTS: readonly GearSlot[] = ['primary1', 'primary2'];
const OTHER_SLOTS: readonly GearSlot[] = [
  'knife',
  'helmet',
  'headset',
  'bodyArmor',
  'rig',
  'backpack',
];

/** Whether n of a stack of `of` is a whole number from 1 to all of it. */
function validCount(n: number, of: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= of;
}

/** Takes n off a stack in a grid into a new stack in the same grid's first free spot. */
function splitStack(ctx: Ctx, at: InGrid, n: number): boolean {
  const { state, c, items, world } = ctx;
  const grid = gridOf(state, c, at, world);
  const g = grid?.items[at.index];
  if (!grid || g?.item.item !== at.item || !validCount(n, g.item.count - 1)) return false;
  const spot = findSpot(items, grid, g.item);
  if (!spot) return false;
  g.item.count -= n;
  grid.items.push({ ...spot, item: stackOf(g.item, n) });
  return true;
}

/** Whether a ref is to an item in one of your own grids (pockets, rig, backpack, vault). */
function ownGrid(ref: ItemRef): boolean {
  return 'index' in ref && ref.owner.kind === 'self';
}

/**
 * A double-tap move of n of the found item (see InventoryAction's quick); `own` when it's
 * in one of your grids already.
 */
function quickMove(
  ctx: Ctx,
  from: Found,
  to: Owner,
  inside: GridRef | undefined,
  n: number,
  own = false,
): boolean {
  const { state, c, items, world } = ctx;
  // Part of a stack moves as a new item; the rest stays.
  const whole = n === from.item.count;
  if (to.kind === 'ground') {
    if (whole) return toGround(ctx, from);
    if (from.at === 'ground') return false;
    from.item.count -= n;
    dropItem(state, c, stackOf(from.item, n), ctx.world, ctx.items);
    return true;
  }
  if (!canReach(state, c, to, world)) return false;
  // You or a body: an empty gear slot it fits first (a body's too, so a gun taken off a
  // scav goes back on it: the user's call, 2026-11-06), then the grids.
  const ch = ownerCharacter(state, c, to, world);
  if (!inside && whole && ch && !(from.at === 'slot' && from.ch === ch)) {
    const def = itemDef(items, from.item.item);
    const slots =
      def.type !== 'weapon' ? OTHER_SLOTS : def.hold === 'pistol' ? PISTOL_SLOTS : GUN_SLOTS;
    for (const slot of slots) {
      if (slotOf(ch.gear, slot) || !fitsSlot(items, slot, from.item)) continue;
      if (gearConflict(items, ch.gear, slot, from.item)) continue;
      takeOut(from);
      equip(ch, items, slot, from.item);
      return true;
    }
  }
  // None empty: onto yourself it swaps with what you wear there, as a drop on the slot does
  // (the user's call, 2026-12-04), the gun in hand first; what came off goes where the new
  // one was. Between raids, and in a raid for what you carry already, that's the
  // double-tap's job; from a body or crate it's only when there's no room to take it, so
  // looting a body's armor or a crate's gun doesn't leave yours behind.
  // Not onto a body: its slots only take what they're missing.
  const swap = (): boolean => {
    if (inside || !whole || ch !== c || (from.at === 'slot' && from.ch === ch)) return false;
    const def = itemDef(items, from.item.item);
    const slots =
      def.type !== 'weapon' ? OTHER_SLOTS : def.hold === 'pistol' ? PISTOL_SLOTS : GUN_SLOTS;
    const hand = slots.find((slot) => slot === c.gear.hand);
    const order = hand ? [hand, ...slots.filter((slot) => slot !== hand)] : slots;
    return order.some(
      (slot) =>
        !!slotOf(c.gear, slot) && fitsSlot(items, slot, from.item) && toSlot(ctx, from, c, slot),
    );
  };
  if ((ctx.stash || own) && swap()) return true;
  const moving = whole ? from.item : stackOf(from.item, n);
  const before = moving.count;
  let left = before;
  const targets: Grid[] = [];
  const target = (grid: Grid | null): void => {
    if (grid && !(from.at === 'grid' && grid === from.grid)) targets.push(grid);
  };
  if (inside) {
    target(gridOf(state, c, inside, world));
  } else if (to.kind === 'container' || to.kind === 'groundBag') {
    target(gridOf(state, c, { owner: to, grid: 'loot' }, world));
  } else {
    for (let i = 0; ch && i < CARRIED_GRIDS; i++) target(carriedGrid(ch.gear, i));
    // Your vault last, once pockets, rig and backpack are full (the user's call, 2026-10-30).
    if (to.kind === 'self') target(c.gear.vault);
  }
  for (const grid of targets) if (left > 0) left = addItem(items, grid, moving);
  // No free spot anywhere: shift one section's items to make room, in the same order
  // (placeByShifting; the user's call, 2026-12-04). Never a sort when it already fits.
  if (left > 0 && targets.some((grid) => placeByShifting(items, grid, moving))) left = 0;
  if (!whole) from.item.count -= before - left;
  else if (left === 0) takeOut(from);
  if (left === before && !ctx.stash) return swap();
  return left < before;
}

/** A gun c can reach, by ref. */
function findGun(ctx: Ctx, ref: ItemRef): WeaponState | null {
  return findGunAt(ctx, ref)?.item ?? null;
}

/** A gun c can reach, and where it is. */
function findGunAt(ctx: Ctx, ref: ItemRef): (Found & { item: WeaponState }) | null {
  const f = find(ctx.state, ctx.c, ref, ctx.world);
  return f?.item.attachments ? (f as Found & { item: WeaponState }) : null;
}

/** Seconds the gun in hand takes to be ready after its stock folds or unfolds (WF-1). */
export const FOLD_TIME = 0.5;

/**
 * Whether a gun would still fit where it lies with `slot` holding `part` (or folded as
 * given): always outside a grid, and in one if the cells it would cover are inside the
 * grid and free of everything but itself and `skip` (WF-1).
 */
function roomAs(
  ctx: Ctx,
  f: Found,
  change: { slot?: AttachmentSlot; part?: string | null; folded?: boolean },
  skip?: Item,
): boolean {
  if (f.at !== 'grid') return true;
  const { items } = ctx;
  const gun = f.item;
  const next: Item = {
    item: gun.item,
    count: 1,
    attachments: { ...gun.attachments! },
    ...((change.folded ?? gun.folded) && { folded: true }),
  };
  if (change.slot) next.attachments![change.slot] = change.part ?? null;
  // A stock going on or off leaves the gun unfolded (AT-1b: the factory one folds too).
  if (change.slot === 'stock') delete next.folded;
  const { grid, g } = f;
  const w = itemWidth(items, next, g.rotated);
  const h = itemHeight(items, next, g.rotated);
  if (!inGrid(grid, g.x, g.y, w, h)) return false;
  return grid.items.every((o) => {
    if (o === g || o.item === skip) return true;
    const ow = itemWidth(items, o.item, o.rotated);
    const oh = itemHeight(items, o.item, o.rotated);
    return !(g.x < o.x + ow && o.x < g.x + w && g.y < o.y + oh && o.y < g.y + h);
  });
}

/** Where a plate dropped on a carrier goes (GZ-4): the side asked for, the first empty, or the front. */
export function plateSide(items: ItemDb, carrier: Item, side?: PlateSide): PlateSide | null {
  const slots = carrierOf(itemDef(items, carrier.item))?.plates ?? [];
  if (side) return slots.includes(side) ? side : null;
  return slots.find((s) => !carrier.plates?.[s]) ?? slots[0] ?? null;
}

/** Puts a plate in (see plate in InventoryAction): at once between raids, else timed. */
function startPlate(ctx: Ctx, carrierRef: ItemRef, fromRef: ItemRef, want?: PlateSide): boolean {
  const { state, c, items, world } = ctx;
  const carrier = find(state, c, carrierRef, world);
  const from = find(state, c, fromRef, world);
  if (!carrier || from?.at !== 'grid' || itemDef(items, from.item.item).type !== 'plate')
    return false;
  const side = plateSide(items, carrier.item, want);
  if (!side) return false;
  if (ctx.stash) {
    insertPlate(state, c, items, carrier.item, side, from.grid, from.index, ctx.world);
    return true;
  }
  // In a raid, from what you carry, and it takes time (canceled like a med's).
  for (let i = 0; i < CARRIED_GRIDS; i++) {
    if (carriedGrid(c.gear, i) !== from.grid) continue;
    const time = carrierOf(itemDef(items, carrier.item.item))?.swapTime ?? CARRIER.swapTime;
    c.using = {
      grid: i,
      index: from.index,
      item: from.item.item,
      left: time,
      full: time,
      plate: { carrier: carrierRef, side },
    };
    return true;
  }
  return false;
}

/**
 * Moves the plate at grid[index] into a carrier's side (GZ-4): the one there goes where
 * it was, else into what c carries, else at its feet.
 */
export function insertPlate(
  state: SimState,
  c: Character,
  items: ItemDb,
  carrier: Item,
  side: PlateSide,
  grid: Grid,
  index: number,
  world?: CollisionWorld | null,
): void {
  const g = grid.items[index];
  if (!g || itemDef(items, g.item.item).type !== 'plate') return;
  removeAt(grid, index);
  const old = carrier.plates?.[side];
  carrier.plates = { ...carrier.plates, [side]: g.item };
  if (!old) return;
  if (placeAt(items, grid, old, g.x, g.y, g.rotated) || addItem(items, grid, old) === 0) return;
  if (stow(c, items, old) > 0) dropItem(state, c, old, world, items);
}

/** Takes a plate out (see unplate in InventoryAction). */
function takePlate(
  ctx: Ctx,
  carrierRef: ItemRef,
  side: PlateSide,
  plate: string,
  to: GridSpot | null,
): boolean {
  const { state, c, items, world } = ctx;
  const carrier = find(state, c, carrierRef, world);
  const p = carrier?.item.plates?.[side];
  if (!carrier || p?.item !== plate) return false;
  if (to) {
    const grid = gridOf(state, c, to, world);
    if (!grid || !placeAt(items, grid, p, to.x, to.y, to.rotated)) return false;
  } else stowOrDrop(ctx, p);
  delete carrier.item.plates![side];
  if (!Object.keys(carrier.item.plates!).length) delete carrier.item.plates;
  return true;
}

/** Fits a visor or goggles to a helmet (see mount in InventoryAction). */
function mountPart(ctx: Ctx, helmetRef: ItemRef, fromRef: ItemRef): boolean {
  const { state, c, items, world } = ctx;
  const h = find(state, c, helmetRef, world);
  const from = find(state, c, fromRef, world);
  if (!h || from?.at !== 'grid' || h.item === from.item) return false;
  if (!mountsOn(itemDef(items, h.item.item), itemDef(items, from.item.item))) return false;
  const old = h.item.fitted;
  const { grid, index, g } = from;
  removeAt(grid, index);
  h.item.fitted = from.item;
  if (old) {
    const placed =
      placeAt(items, grid, old, g.x, g.y, g.rotated) ||
      placeAt(items, grid, old, g.x, g.y, !g.rotated) ||
      addItem(items, grid, old) === 0;
    if (!placed) stowOrDrop(ctx, old);
  }
  return true;
}

/** Takes a helmet's visor or goggles off (see unmount in InventoryAction). */
function unmountPart(ctx: Ctx, helmetRef: ItemRef, part: string, to: GridSpot | null): boolean {
  const { state, c, items, world } = ctx;
  const h = find(state, c, helmetRef, world);
  const fitted = h?.item.fitted;
  if (!h || fitted?.item !== part) return false;
  if (to) {
    const grid = gridOf(state, c, to, world);
    if (!grid || !placeAt(items, grid, fitted, to.x, to.y, to.rotated)) return false;
  } else stowOrDrop(ctx, fitted);
  delete h.item.fitted;
  return true;
}

/** Folds or unfolds a gun's stock (see fold in InventoryAction). */
function fold(ctx: Ctx, gunRef: ItemRef, folded: boolean): boolean {
  const { c, items } = ctx;
  const f = findGunAt(ctx, gunRef);
  if (!f || !stockFolds(items, f.item) || !!f.item.folded === folded) return false;
  if (!folded && !roomAs(ctx, f, { folded: false })) return false;
  setFolded(f.item, items, folded);
  // In a raid, the gun in your hands is out of action for a moment.
  if (!ctx.stash && f.at === 'slot' && f.ch === c && f.slot === c.gear.hand)
    c.draw = Math.max(c.draw, FOLD_TIME);
  return true;
}

function attachPart(ctx: Ctx, gunRef: ItemRef, fromRef: ItemRef, toSlot?: AttachmentSlot): boolean {
  const { state, c, items, world } = ctx;
  const at = findGunAt(ctx, gunRef);
  const gun = at?.item;
  const from = find(state, c, fromRef, world);
  if (!at || !gun || from?.at !== 'grid') return false;
  const def = itemDef(items, from.item.item);
  if (def.type !== 'attachment') return false;
  const slot = slotFor(gun, items, def.id, toSlot);
  if (!slot) return false;
  if (!roomAs(ctx, at, { slot, part: def.id }, from.item)) return false;
  const old = gun.attachments[slot];
  const { grid, index, g } = from;
  removeAt(grid, index);
  if (isMagazine(def)) {
    // A magazine goes in with its rounds, and the one out keeps its own (MG-1).
    const out = old !== null ? partOut(gun, items, 'magazine').part : null;
    partIn(gun, items, from.item);
    if (out) {
      const placed =
        placeAt(items, grid, out, g.x, g.y, g.rotated) ||
        placeAt(items, grid, out, g.x, g.y, !g.rotated) ||
        addItem(items, grid, out) === 0;
      if (!placed) keepWith(ctx, out, gunRef);
    }
    // Into the gun in your hands in a raid, it's out of action for as long as a reload.
    if (!ctx.stash && at.at === 'slot' && at.ch === c && at.slot === c.gear.hand)
      c.draw = Math.max(c.draw, weaponStats(items, gun, loadStats).reloadTime);
    return true;
  }
  // A stock kit takes the foregrip's slot: that foregrip comes off (keepWith).
  clearTaken(ctx, gun, def, gunRef);
  // What was on the gun goes where the new part was, else anywhere in that grid or carried.
  if (old !== null) {
    const oldPart = createItem(items, old);
    const placed =
      placeAt(items, grid, oldPart, g.x, g.y, g.rotated) ||
      placeAt(items, grid, oldPart, g.x, g.y, !g.rotated) ||
      addItem(items, grid, oldPart) === 0;
    if (!placed) keepWith(ctx, oldPart, gunRef);
  }
  stowRounds(ctx, loadedAmmo(items, gun), attach(gun, items, def.id, slot), gunRef);
  return true;
}

function detachPart(
  ctx: Ctx,
  gunRef: ItemRef,
  slot: AttachmentSlot,
  part: string,
  to: GridSpot | null,
): boolean {
  const { state, c, items, world } = ctx;
  const gun = findGun(ctx, gunRef);
  if (!gun || gun.attachments[slot] !== part) return false;
  const ammo = loadedAmmo(items, gun);
  // Off first (a magazine takes its rounds with it, MG-1); back on if it can't go there.
  const { part: loose, rounds } = partOut(gun, items, slot);
  cameOffGun(c, loose);
  if (to) {
    // To a spot: refused if it doesn't fit there.
    const grid = gridOf(state, c, to, world);
    if (!grid || !placeAt(items, grid, loose, to.x, to.y, to.rotated)) {
      partIn(gun, items, loose);
      delete loose.brought;
      if (rounds > 0) gun.mag += rounds;
      return false;
    }
  } else {
    keepWith(ctx, loose, gunRef);
  }
  stowRounds(ctx, ammo, rounds, gunRef);
  return true;
}

/**
 * Takes off what's in the slots a part takes as it goes on (slotsTakenBy: the foregrip
 * under a stock kit, AT-7b), kept with the gun's owner (keepWith).
 */
function clearTaken(ctx: Ctx, gun: WeaponState, def: AttachmentDef, gunRef: ItemRef): void {
  for (const slot of slotsTakenBy(def)) {
    if (!gun.attachments[slot]) continue;
    const { part, rounds } = partOut(gun, ctx.items, slot);
    keepWith(ctx, cameOffGun(ctx.c, part), gunRef);
    stowRounds(ctx, loadedAmmo(ctx.items, gun), rounds, gunRef);
  }
}

/** Moves a part from one gun to another, swapping with what's there if it fits the first. */
function movePart(ctx: Ctx, from: PartRef, toRef: ItemRef, toSlot?: AttachmentSlot): boolean {
  const { items } = ctx;
  const fa = findGunAt(ctx, from.gun);
  const fb = findGunAt(ctx, toRef);
  const a = fa?.item;
  const b = fb?.item;
  if (!fa || !fb || !a || !b || a === b || a.attachments[from.slot] !== from.part) return false;
  const def = attachmentDef(items, from.part);
  const slot = slotFor(b, items, def.id, toSlot);
  if (!slot) return false;
  const old = b.attachments[slot];
  // What was there swaps onto the first gun if it goes in the slot this came out of.
  const swap =
    old !== null && fitsIn(items, weaponDef(items, a.item), attachmentDef(items, old), from.slot);
  if (!roomAs(ctx, fb, { slot, part: def.id })) return false;
  if (swap && !roomAs(ctx, fa, { slot: from.slot, part: old })) return false;
  if (isMagazine(def)) {
    // Magazines move with their rounds (MG-1).
    const moving = partOut(a, items, from.slot).part;
    const theirs = old !== null ? partOut(b, items, slot).part : null;
    partIn(b, items, moving);
    if (theirs && swap) partIn(a, items, theirs);
    else if (theirs) keepWith(ctx, cameOffGun(ctx.c, theirs), toRef);
    return true;
  }
  // A stock kit swapping onto the first gun takes its foregrip off (AT-7b).
  if (swap) clearTaken(ctx, a, attachmentDef(items, old), from.gun);
  const outA = swap ? attach(a, items, old, from.slot) : detach(a, items, from.slot);
  clearTaken(ctx, b, def, toRef);
  const outB = attach(b, items, def.id, slot);
  // What was on the second gun stays with its owner if it can't go on the first.
  if (old !== null && !swap) keepWith(ctx, cameOffGun(ctx.c, createItem(items, old)), toRef);
  stowRounds(ctx, loadedAmmo(items, a), outA, from.gun);
  stowRounds(ctx, loadedAmmo(items, b), outB, toRef);
  return true;
}

/** Empties a gun's or a loose magazine's rounds into what c carries; refused if empty. */
function unload(ctx: Ctx, gunRef: ItemRef): boolean {
  const f = find(ctx.state, ctx.c, gunRef, ctx.world);
  // A magazine, loose or in a gun: a round at a time in a raid (MG-2).
  if (f && packingTimed(ctx.state, ctx.c, ctx.stash) && holdsMagazine(ctx.items, f.item)) {
    return startUnload(ctx.state, ctx.c, ctx.items, gunRef, ctx.world);
  }
  const mag =
    f && !f.item.attachments && isMagazine(itemDef(ctx.items, f.item.item)) ? f.item : null;
  if (mag) {
    const n = mag.mag ?? 0;
    const round = mag.loaded;
    if (n <= 0 || !round) return false;
    delete mag.mag;
    delete mag.loaded;
    stowRounds(ctx, round, n, gunRef);
    return true;
  }
  const gun = findGun(ctx, gunRef);
  if (!gun || gun.mag <= 0) return false;
  const n = gun.mag;
  gun.mag = 0;
  gun.reloading = 0;
  stowRounds(ctx, loadedAmmo(ctx.items, gun), n, gunRef);
  return true;
}

/** Unloads a gun and takes every attachment off (see strip in InventoryAction). */
function strip(ctx: Ctx, gunRef: ItemRef): boolean {
  const { c, items } = ctx;
  const gun = findGun(ctx, gunRef);
  if (!gun) return false;
  const slots = ATTACHMENT_SLOTS.filter((s) => gun.attachments[s] !== null);
  if (!slots.length && gun.mag <= 0) return false;
  const ammo = loadedAmmo(items, gun);
  if (gun.mag > 0) keepWith(ctx, cameOffGun(c, createItem(items, ammo, gun.mag)), gunRef, bagOrDrop);
  gun.mag = 0;
  gun.reloading = 0;
  for (const slot of slots)
    keepWith(ctx, cameOffGun(c, partOut(gun, items, slot).part), gunRef, bagOrDrop);
  return true;
}

/** Puts an item in c's backpack, then rig; what doesn't fit is dropped at its feet. */
function bagOrDrop(ctx: Ctx, item: Item): void {
  let left = item.count;
  for (const grid of [ctx.c.gear.backpack?.grid, ctx.c.gear.rig?.grid]) {
    if (grid && left > 0) left = addItem(ctx.items, grid, item);
  }
  if (left > 0) dropItem(ctx.state, ctx.c, item, ctx.world, ctx.items);
}

/** Takes n rounds off a stack c can reach (MG-2's packing); false if it isn't there. */
export function takeRounds(
  state: SimState,
  c: Character,
  ref: ItemRef,
  n: number,
  world: CollisionWorld | null,
): boolean {
  const f = find(state, c, ref, world);
  if (!f || f.item.count < n) return false;
  f.item.count -= n;
  if (f.item.count === 0) takeOut(f);
  return true;
}

/** Puts n rounds unloaded from the magazine at `from` back with its owner (see stowRounds). */
export function stowRoundsFor(
  state: SimState,
  c: Character,
  items: ItemDb,
  world: CollisionWorld | null | undefined,
  from: ItemRef,
  ammo: string,
  n: number,
): void {
  stowRounds({ state, c, items, world: world ?? null, stash: false }, ammo, n, from);
}

/**
 * Rounds out of a magazine go into what c carries, or at its feet. In a raid, with `from`
 * (an unload, a strip, a part swapped, or rounds swapped for others), a body's or a loot
 * container's rounds and parts stay theirs: the grid the gun or magazine lies in first,
 * then a body's pockets, rig and backpack, never c's (the user's call, 2026-12-16). What
 * doesn't fit is dropped at c's feet.
 */
function stowRounds(ctx: Ctx, ammo: string, n: number, from?: ItemRef): void {
  if (n > 0) keepWith(ctx, cameOffGun(ctx.c, createItem(ctx.items, ammo, n)), from);
}

/**
 * Puts what came off the gun or magazine at `from` (rounds, parts, a magazine) back with
 * its owner, as stowRounds does; c's own, one on the ground, one with no `from`, and any
 * between raids go to `own` (into what c carries by default).
 */
function keepWith(ctx: Ctx, item: Item, from?: ItemRef, own = stowOrDrop): void {
  const owner = from?.owner;
  if (ctx.stash || !owner || owner.kind === 'self' || owner.kind === 'ground') {
    own(ctx, item);
    return;
  }
  const body = owner.kind === 'body' ? ownerCharacter(ctx.state, ctx.c, owner, ctx.world) : null;
  let left = item.count;
  const grid = from && 'grid' in from ? gridOf(ctx.state, ctx.c, from, ctx.world) : null;
  if (grid) left = addItem(ctx.items, grid, item);
  if (left > 0 && body) left = stow(body, ctx.items, item);
  if (left > 0) dropItem(ctx.state, ctx.c, item, ctx.world, ctx.items);
}
