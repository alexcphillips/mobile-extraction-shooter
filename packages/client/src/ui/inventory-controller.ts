import { inventoryLayout, type InventoryLayout } from './inventory-layout';
import { toggleNightVision } from '../play/night-vision';
import {
  createItem,
  GEAR_SLOTS,
  canHold,
  canSwap,
  findSpot,
  canReach,
  firesRound,
  mountsOn,
  fits,
  fitsSlot,
  gearConflict,
  ownerCharacter,
  gridOf,
  groundById,
  groundInReach,
  isFree,
  itemAt,
  itemDef,
  repairKindOf,
  loadKind,
  repairable,
  repairPiece,
  maxDurability,
  sellPrice,
  stackSize,
  medHelps,
  type AttachmentSlot,
  type CollisionWorld,
  type BagRef,
  type Character,
  type GearSlot,
  type GridName,
  type Grid,
  type GridRef,
  type GroundItem,
  type InGrid,
  type Item,
  type ItemDef,
  type ItemRef,
  type OnGround,
  type Owner,
  type PartRef,
  type MedRef,
  MED_VAULT_GRID,
  type Target,
  fitsOn,
  whyNoFit,
  slotFor,
  slotsOfKind,
} from '@mes/shared';
import {
  DragController,
  type DragHost,
  type DragSource,
  type DropZone,
  type Into,
  type LoadOn,
  type MountOn,
  type PartSlot,
  type RepairOn,
} from './drag';
import { inputMode } from '../input/mode';
import type { InventoryContext } from './raid';

const SELF: Owner = { kind: 'self' };
const GROUND: Owner = { kind: 'ground' };
const DOUBLE_TAP_MS = 350;
const GRID_NAMES: readonly GridName[] = ['pockets', 'rig', 'backpack', 'vault', 'loot'];
/** The grids you carry, in carriedGrid's order. */
const CARRIED: readonly GridName[] = ['pockets', 'rig', 'backpack'];

/** Identifies an item's place, to compare refs. */
export function refKey(r: ItemRef): string {
  if ('ground' in r) return JSON.stringify([r.owner, r.ground]);
  if ('slot' in r) return JSON.stringify([r.owner, r.slot]);
  return JSON.stringify([r.owner, r.grid, r.index, r.inside ?? null]);
}

/** A bag path with one more bag at its deep end. */
function deeper(inside: BagRef | undefined, bag: BagRef): BagRef {
  return inside ? { ...inside, inside: deeper(inside.inside, bag) } : bag;
}

/**
 * The grid inside the bag a ref points at, as a ref (2026-11-11: at any depth). A bag lying
 * on the ground is an owner of its own (groundBag), its grid 'loot'.
 */
export function insideOf(at: InGrid | OnGround): GridRef {
  if ('ground' in at) return { owner: { kind: 'groundBag', id: at.ground }, grid: 'loot' };
  return {
    owner: at.owner,
    grid: at.grid,
    inside: deeper(at.inside, { index: at.index, item: at.item }),
  };
}

function isPart(r: ItemRef | PartRef): r is PartRef {
  return 'gun' in r;
}

/** An attachment you can reach that fits the selected gun, for the picker. */
export interface PartChoice {
  ref: ItemRef;
  def: ItemDef;
  /** Which grid it's in. */
  where: GridName;
  owner: Owner;
}

/** How many taps show where a double-tap would go, on this device (UX-2). */
const QUICK_HINTS = 5;
const HINT_KEY = 'mes-quick-hints';
/** How long the hint stays on the tile. */
const HINT_MS = 1600;

/**
 * Shades a tapped tile for a moment with where a double-tap would put it ("double-tap →
 * stash"), the first few times only (UX-2, 2026-11-08). An attribute React doesn't own, so
 * a redraw of the tile keeps it. The count is this device's: it's only a reminder.
 */
/** Shades a message over a tile for a moment, as the double-tap hint does. */
function flashHint(el: HTMLElement, text: string): void {
  if (!el.isConnected) return;
  el.dataset.hint = text;
  window.setTimeout(() => {
    if (el.dataset.hint === text) delete el.dataset.hint;
  }, HINT_MS * 1.5);
}

function showQuickHint(el: HTMLElement, to: string): void {
  try {
    const shown = Number(localStorage.getItem(HINT_KEY)) || 0;
    if (shown >= QUICK_HINTS) return;
    localStorage.setItem(HINT_KEY, String(shown + 1));
  } catch {
    // No storage (a private window): show it anyway.
  }
  if (!el.isConnected) return;
  // With a pad, □ is the double-tap (CP-3).
  el.dataset.hint = `${inputMode.gamepad ? '□' : 'double-tap'} → ${to}`;
  window.setTimeout(() => delete el.dataset.hint, HINT_MS);
}

/**
 * What the inventory tab does, outside React: the selected item (whose details are open),
 * taps and double-taps, and dragging. One per opening of the raid screen; it asks for a
 * redraw on a change.
 */
/** At most this many bags open at once (2026-11-11, the user's call). */
export const MAX_BAGS = 5;
/** How far each new bag window sits right of and below the last. */
const BAG_STEP = 16;
/** A new bag window's top, in CSS pixels. */
const BAG_TOP = 12;

interface OpenBagWindow {
  item: Item;
  x: number;
  y: number;
}

/**
 * An open rig or backpack: where it lies (in a grid, or on the ground), the grid inside (and
 * its ref), its window's spot.
 */
export interface OpenBag {
  at: InGrid | OnGround;
  gref: GridRef;
  grid: Grid;
  item: Item;
  x: number;
  y: number;
}

/**
 * The screen's width less what a notch's safe area takes from the page past its own
 * padding (styles/inventory.css → .raid: the larger of 12 px and the inset, each side),
 * which inventory-layout.ts counts as part of its chrome.
 */
function roomAcross(): number {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)';
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const extra =
    Math.max(0, (parseFloat(cs.paddingLeft) || 0) - 12) +
    Math.max(0, (parseFloat(cs.paddingRight) || 0) - 12);
  probe.remove();
  return window.innerWidth - extra;
}

/** A bag window's width: its grid's cells and the window's padding and border. */
export function bagWindowWidth(def: ItemDef, cell: number): number {
  return def.type === 'container' ? def.grid[0] * cell + 14 : 200;
}

export class InventoryController implements DragHost {
  /** The raid's world, for what's in sight (looting.ts); null on the stash screen. */
  private get sight(): CollisionWorld | null {
    return this.ctx.world ?? null;
  }

  /** The columns' widths and the cell size in CSS pixels (inventory-layout.ts). */
  readonly layout: InventoryLayout;
  readonly cell: number;
  readonly drag = new DragController(this);
  selected: ItemRef | null = null;
  /** Picking items to sell between raids: the picks, or null when not picking. */
  selling: ItemRef[] | null = null;
  /** The gun attachment slot whose picker is open. */
  picking: AttachmentSlot | null = null;
  /**
   * The repair chooser (repair-kits.md → Repairs), open on a piece: the item named, and
   * the kit dropped on it if a drag opened it. Null when closed.
   */
  repairing: { target: ItemRef; kit: ItemRef | null; only?: 'self' | 'fitted' } | null = null;
  target: Owner | null;
  /**
   * The rigs and backpacks whose contents are open (2026-11-01; several since 2026-11-11,
   * the user's call), each lying in a grid of yours or what's open, or in another bag, at
   * any depth (2026-11-11, the user's call), as floating windows:
   * the item itself (to follow it when its index changes) and where its window is. Oldest
   * first, the last drawn on top.
   */
  private bags: OpenBagWindow[] = [];
  /** The selected item itself, to follow it when its index changes. */
  private selectedItem: Item | null = null;
  private lastTap = { key: '', at: 0 };
  /** A tap's details waiting to open (see tap), or 0. */
  private pendingOpen = 0;

  constructor(
    readonly ctx: InventoryContext,
    target: Owner | null,
    private readonly redraw: () => void,
  ) {
    this.target = target;
    this.layout = inventoryLayout(ctx.items, roomAcross(), window.innerHeight, !!ctx.stash);
    this.cell = this.layout.cell;
  }

  /** Opens another body or container beside yours (null: just yours), with nothing selected. */
  setTarget(target: Owner | null): void {
    this.target = target;
    this.bags = [];
    this.select(null);
  }

  /**
   * The open rigs and backpacks, bottom to top: where each lies, the grid inside it and
   * its window's spot. One that has left every grid in reach (put on, dropped, out of
   * reach) closes.
   */
  openBags(): OpenBag[] {
    const out: OpenBag[] = [];
    this.bags = this.bags.filter((w) => {
      const at = this.locate(w.item);
      if (!at || 'slot' in at || !w.item.grid) return false;
      out.push({ at, gref: insideOf(at), grid: w.item.grid, item: w.item, x: w.x, y: w.y });
      return true;
    });
    return out;
  }

  /**
   * Opens a rig or backpack lying on the ground in a window of its own, or closes it if
   * open. One in a grid never opens: it's rolled up and empty (ID-8).
   * A new window goes at the top of the screen, left of center, each further one 16 px
   * right of and below the last; past MAX_BAGS the oldest closes.
   */
  toggleBag(ref: ItemRef): void {
    const found = this.find(ref);
    if (!found || found.def.type !== 'container' || !('ground' in ref)) return;
    const i = this.bags.findIndex((w) => w.item === found.item);
    if (i >= 0) this.bags.splice(i, 1);
    else {
      const last = this.bags[this.bags.length - 1];
      const w = bagWindowWidth(found.def, this.cell);
      let x = last ? last.x + BAG_STEP : window.innerWidth / 2 - w * 0.75;
      let y = last ? last.y + BAG_STEP : BAG_TOP;
      if (x + w > window.innerWidth || y > window.innerHeight / 2) {
        x = window.innerWidth / 2 - w * 0.75;
        y = BAG_TOP;
      }
      this.bags.push({ item: found.item, x: Math.max(0, x), y });
      if (this.bags.length > MAX_BAGS) this.bags.shift();
    }
    this.select(null);
  }

  /** Closes one bag's window. */
  closeBag(item: Item): void {
    this.bags = this.bags.filter((w) => w.item !== item);
    this.redraw();
  }

  /** Puts a bag's window on top of the others. */
  raiseBag(item: Item): void {
    const i = this.bags.findIndex((w) => w.item === item);
    if (i < 0 || i === this.bags.length - 1) return;
    this.bags.push(...this.bags.splice(i, 1));
    this.redraw();
  }

  /** Moves a bag's window (dragged by its title bar), kept on the screen. */
  moveBag(item: Item, x: number, y: number, w: number, h: number): void {
    const win = this.bags.find((b) => b.item === item);
    if (!win) return;
    win.x = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w));
    win.y = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - Math.min(h, 40)));
    this.redraw();
  }

  isOpenBag(ref: ItemRef): boolean {
    const item = this.find(ref)?.item;
    return !!item && this.bags.some((w) => w.item === item);
  }

  /** Whether the open body or container is in reach. */
  get reach(): boolean {
    return this.target !== null && canReach(this.ctx.sim, this.ctx.player, this.target, this.sight);
  }

  /**
   * Where a double-tap sends an item: gear of yours a slot takes, onto you; the rest of yours
   * to what's open, if anything; theirs to you.
   */
  quickTo(ref: ItemRef): Owner {
    if (this.wearable(ref)) return SELF;
    return ref.owner.kind === 'self' && this.target && this.reach ? this.target : SELF;
  }

  /**
   * The open rig or backpack a double-tap goes into: the most recent window (opened or
   * last touched) with room for it, ahead of the loadout, wherever the item is (yours, the
   * stash's, a crate's or a body's: the user's call, 2026-11-11; until then only yours).
   * Never the bag it's already in, or a bag into itself (canHold).
   */
  quickBag(ref: ItemRef): OpenBag | null {
    const found = this.find(ref);
    if (!found) return null;
    const from = 'index' in ref ? gridOf(this.ctx.sim, this.ctx.player, ref, this.sight) : null;
    // The top one with room for it.
    const open = this.openBags().reverse();
    return open.find((b) => b.grid !== from && canHold(this.ctx.items, b.grid, found.item)) ?? null;
  }

  /** A double-tap's move: of the whole item, or with count of only that many of a stack. */
  quick(ref: ItemRef, count?: number): void {
    // Gear you carry goes on you, into an empty slot or swapped with what you wear there,
    // ahead of an open bag, body or crate (the user's call, 2026-12-04).
    const wear = count === undefined && this.wearable(ref);
    const bag = wear ? null : this.quickBag(ref);
    const n = count === undefined ? {} : { count };
    this.select(null);
    this.ctx.send(
      bag
        ? {
            type: 'quick',
            from: ref,
            to: bag.gref.owner,
            grid: bag.gref.grid,
            ...(bag.gref.inside && { inside: bag.gref.inside }),
            ...n,
          }
        : { type: 'quick', from: ref, to: this.quickTo(ref), ...n },
    );
  }

  /**
   * Whether a ref is to gear in one of your grids that a gear slot of yours takes. Not a
   * bag lying in the one you wear in its only slot: it can't swap with what it's in, so
   * its double-tap goes to what's open, as any other item's.
   */
  private wearable(ref: ItemRef): boolean {
    if (!('index' in ref) || ref.owner.kind !== 'self') return false;
    const found = this.find(ref);
    if (!found) return false;
    const grid: string = ref.grid;
    return GEAR_SLOTS.some((slot) => slot !== grid && fitsSlot(this.ctx.items, slot, found.item));
  }

  /** Whether a stack in a grid can be split there: it's more than one, and there's room. */
  canSplit(ref: InGrid): boolean {
    const found = this.find(ref);
    const grid = gridOf(this.ctx.sim, this.ctx.player, ref, this.sight);
    return (
      !!found && !!grid && found.item.count > 1 && !!findSpot(this.ctx.items, grid, found.item)
    );
  }

  /** Takes count off a stack into a new stack in the same grid (2026-11-01). */
  split(ref: InGrid, count: number): void {
    this.select(null);
    this.ctx.send({ type: 'split', at: ref, count });
  }

  /** Drops an item at your feet. */
  toGround(ref: ItemRef): void {
    this.select(null);
    this.ctx.send({ type: 'quick', from: ref, to: GROUND });
  }

  /** The items on the ground within reach, for the ground panel. */
  nearby(): { ref: OnGround; g: GroundItem }[] {
    const out: { ref: OnGround; g: GroundItem }[] = [];
    this.ctx.sim.ground.forEach((g) => {
      if (groundInReach(this.ctx.player, g, this.ctx.world)) {
        out.push({ ref: { owner: { kind: 'ground' }, ground: g.id, item: g.item.item }, g });
      }
    });
    return out;
  }

  rotate(ref: ItemRef): void {
    if ('index' in ref) this.ctx.send({ type: 'rotate', at: ref });
  }

  select(ref: ItemRef | null): void {
    this.selected = ref;
    this.selectedItem = (ref && this.find(ref)?.item) ?? null;
    this.picking = null;
    this.redraw();
  }

  /**
   * Selects an item again on coming back to the screen (Back), without a redraw: only if
   * the same kind of item is still where it was, so nothing else gets picked.
   */
  reselect(ref: ItemRef): void {
    const found = this.find(ref);
    if (!found || found.item.item !== ref.item) return;
    this.selected = ref;
    this.selectedItem = found.item;
  }

  /**
   * Keeps the selection on the same item after a tick moved it to another index (an
   * attachment taken out of the grid the gun is in), or drops it if it's gone.
   */
  followSelection(): void {
    const sel = this.selected;
    const item = this.selectedItem;
    if (!sel || !item || this.find(sel)?.item === item) return;
    this.selected = this.locate(item);
    if (!this.selected) {
      this.selectedItem = null;
      this.picking = null;
    }
  }

  /** Opens or closes the picker for one of the selected gun's attachment slots. */
  togglePicker(slot: AttachmentSlot): void {
    this.picking = this.picking === slot ? null : slot;
    this.redraw();
  }

  /** Puts a loose attachment on the selected gun. */
  attach(from: ItemRef): void {
    if (!this.selected) return;
    // Into the slot whose picker it was chosen from (a rail item on that rail).
    const slot = this.picking ?? undefined;
    this.picking = null;
    this.ctx.send({ type: 'attach', gun: this.selected, from, ...(slot && { slot }) });
    this.redraw();
  }

  /** Puts a loose attachment in a slot of the selected gun (the item panel's slot panel). */
  attachTo(slot: AttachmentSlot, from: ItemRef): void {
    this.picking = slot;
    this.attach(from);
  }

  /**
   * Takes an attachment off a gun into the open stash, where there's room; into what you
   * carry if there isn't (a double-tap on its tile with the stash open: the user's call).
   */
  detachToStash(p: PartRef): void {
    const owner = this.target;
    const grid =
      owner && gridOf(this.ctx.sim, this.ctx.player, { owner, grid: 'loot' }, this.sight);
    const spot = grid && findSpot(this.ctx.items, grid, createItem(this.ctx.items, p.part));
    if (!owner || !spot) return this.detach(p);
    this.picking = null;
    this.ctx.send({
      type: 'detach',
      gun: p.gun,
      slot: p.slot,
      part: p.part,
      to: { owner, grid: 'loot', x: spot.x, y: spot.y, rotated: spot.rotated },
    });
    this.redraw();
  }

  /** Takes an attachment off a gun into what you carry. */
  detach(p: PartRef): void {
    this.picking = null;
    this.ctx.send({ type: 'detach', gun: p.gun, slot: p.slot, part: p.part, to: null });
    this.redraw();
  }

  /** Takes the rounds out of a gun or magazine into what you carry (a round at a time in a raid, MG-2). */
  unload(gun: ItemRef): void {
    this.ctx.send({ type: 'unload', gun });
    this.redraw();
  }

  /** Folds or unfolds a gun's stock (WF-1). */
  fold(gun: ItemRef, folded: boolean): void {
    this.ctx.send({ type: 'fold', gun, folded });
    this.redraw();
  }

  /** Night vision on or off (GZ-5), and the screen redrawn to say so. */
  toggleNightVision(): void {
    toggleNightVision();
    this.redraw();
  }

  /** Takes a helmet's visor or goggles off into what you carry (GZ-5). */
  unmount(helmet: ItemRef, part: string): void {
    this.ctx.send({ type: 'unmount', helmet, part, to: null });
    this.redraw();
  }

  /**
   * Takes a helmet's visor or goggles off into the open stash where there's room, into
   * what you carry where there isn't (a double-tap on its mount tile, as a gun's parts).
   */
  unmountToStash(helmet: ItemRef, part: string): void {
    const owner = this.target;
    const grid =
      owner && gridOf(this.ctx.sim, this.ctx.player, { owner, grid: 'loot' }, this.sight);
    const spot = grid && findSpot(this.ctx.items, grid, createItem(this.ctx.items, part));
    if (!owner || !spot) return this.unmount(helmet, part);
    this.ctx.send({
      type: 'unmount',
      helmet,
      part,
      to: { owner, grid: 'loot', x: spot.x, y: spot.y, rotated: spot.rotated },
    });
    this.redraw();
  }

  /** Fits a loose visor or goggles to a helmet (the item panel's mount panel). */
  mountOn(helmet: ItemRef, from: ItemRef): void {
    this.ctx.send({ type: 'mount', helmet, from });
    this.redraw();
  }

  /** Wears an item from a grid in a gear slot, taking off what it replaces (ID-7: Equip, Swap). */
  wear(from: ItemRef, slot: GearSlot): void {
    this.select(null);
    this.ctx.send({ type: 'wear', from, slot });
  }

  /** Unloads a gun and takes all its attachments off (the sim's strip). */
  strip(gun: ItemRef): void {
    this.picking = null;
    this.ctx.send({ type: 'strip', gun });
    this.redraw();
  }

  /**
   * The loose attachments you can reach that fit a slot of a gun: yours first, then the
   * open body's or container's. One of each kind.
   */
  partChoices(gun: Item, slot: AttachmentSlot): PartChoice[] {
    const { items } = this.ctx;
    const out: PartChoice[] = [];
    const seen = new Set<string>();
    const owners = this.target && this.reach ? [SELF, this.target] : [SELF];
    for (const owner of owners) {
      for (const name of GRID_NAMES) {
        const grid = gridOf(this.ctx.sim, this.ctx.player, { owner, grid: name }, this.sight);
        grid?.items.forEach((g, index) => {
          const def = itemDef(items, g.item.item);
          if (def.type !== 'attachment' || seen.has(def.id)) return;
          if (!fitsOn(items, gun, def, slot)) return;
          seen.add(def.id);
          out.push({ ref: { owner, grid: name, index, item: def.id }, def, where: name, owner });
        });
      }
    }
    return out;
  }

  /**
   * The loose visors and goggles you can reach that fit a helmet's mounts: yours first,
   * then the open body's or container's. One of each kind.
   */
  mountChoices(helmet: Item): PartChoice[] {
    const { items } = this.ctx;
    const hdef = itemDef(items, helmet.item);
    const out: PartChoice[] = [];
    const seen = new Set<string>();
    const owners = this.target && this.reach ? [SELF, this.target] : [SELF];
    for (const owner of owners) {
      for (const name of GRID_NAMES) {
        const grid = gridOf(this.ctx.sim, this.ctx.player, { owner, grid: name }, this.sight);
        grid?.items.forEach((g, index) => {
          const def = itemDef(items, g.item.item);
          if (seen.has(def.id) || !mountsOn(hdef, def)) return;
          seen.add(def.id);
          out.push({ ref: { owner, grid: name, index, item: def.id }, def, where: name, owner });
        });
      }
    }
    return out;
  }

  /**
   * Where a repair kit can be used from (session 13b): in a raid one you carry (not the
   * vault, unlike meds); in the stash one anywhere.
   */
  private kitPlaces(): GridRef[] {
    const places: GridRef[] = CARRIED.map((grid) => ({ owner: SELF, grid }));
    if (this.ctx.stash) {
      places.push({ owner: SELF, grid: 'vault' });
      for (const l of this.ctx.sim.loot)
        places.push({ owner: { kind: 'container', id: l.id }, grid: 'loot' });
    }
    return places;
  }

  /**
   * Whether a kit (where it is) can mend an armor piece now: any you can reach, yours, a
   * body's, a container's or the stash's (the user's call, 2026-11-06).
   */
  canRepair(kit: ItemRef, armor: ItemRef, fitted?: true): boolean {
    if (!('grid' in kit)) return false;
    const from = JSON.stringify([kit.owner, kit.grid]);
    if (!this.kitPlaces().some((p) => JSON.stringify([p.owner, p.grid]) === from)) return false;
    const k = this.find(kit);
    const a = repairPiece(this.find(armor)?.item, fitted);
    return !!k && !!a && repairable(this.ctx.items, k.item, a) > 0;
  }

  /** Every repair kit that can mend a piece now (the item, or the visor fitted to it). */
  kitsFor(armor: ItemRef, fitted?: true): ItemRef[] {
    const { sim, player } = this.ctx;
    const out: ItemRef[] = [];
    for (const place of this.kitPlaces()) {
      const grid = gridOf(sim, player, place, this.sight);
      if (!grid) continue;
      for (let index = 0; index < grid.items.length; index++) {
        const ref = { ...place, index, item: grid.items[index]!.item.item };
        if (this.canRepair(ref, armor, fitted)) out.push(ref);
      }
    }
    return out;
  }

  /** A repair kit that can mend an armor piece now, or null. */
  kitFor(armor: ItemRef, fitted?: true): ItemRef | null {
    return this.kitsFor(armor, fitted)[0] ?? null;
  }

  /**
   * The pieces a repair on an item can mend now: the item itself and the visor fitted to
   * it (a helmet's), each damaged and with a kit that mends it (the kit given, if any).
   */
  repairPieces(
    armor: ItemRef,
    kit: ItemRef | null = null,
    only?: 'self' | 'fitted',
  ): { fitted?: true; item: Item }[] {
    const holder = this.find(armor)?.item;
    const out: { fitted?: true; item: Item }[] = [];
    for (const fitted of [undefined, true] as const) {
      if (only && (only === 'fitted') !== !!fitted) continue;
      const item = repairPiece(holder, fitted);
      if (!item) continue;
      const ok = kit ? this.canRepair(kit, armor, fitted) : this.kitsFor(armor, fitted).length > 0;
      if (ok) out.push(fitted ? { fitted, item } : { item });
    }
    return out;
  }

  /** Why nothing can repair an item now (a Repair button grayed out), or null if something can. */
  repairWhy(armor: ItemRef, only?: 'self' | 'fitted'): string | null {
    const holder = this.find(armor)?.item;
    if (!holder) return 'Gone';
    if (this.ctx.player.using) return 'Busy';
    if (this.repairPieces(armor, null, only).length) return null;
    const pieces =
      only === 'self'
        ? [repairPiece(holder)]
        : only === 'fitted'
          ? [repairPiece(holder, true)]
          : [repairPiece(holder), repairPiece(holder, true)];
    const damaged = pieces.some(
      (p) => p && (p.durability ?? 0) < maxDurability(this.ctx.items, p) - 1e-6,
    );
    if (!damaged) return 'Undamaged';
    const kind = repairKindOf(itemDef(this.ctx.items, holder.item));
    return kind === 'helmet' ? 'No helmet kit' : 'No vest kit';
  }

  /**
   * Starts a repair on an item (repair-kits.md → Repairs): a dragged kit, or the Repair
   * button. With one piece and one kit it repairs at once; otherwise the chooser opens to
   * pick the piece (a helmet and its visor both damaged) and the kit (several).
   */
  askRepair(armor: ItemRef, kit: ItemRef | null = null, only?: 'self' | 'fitted'): void {
    const pieces = this.repairPieces(armor, kit, only);
    if (!pieces.length) return;
    const one = pieces.length === 1 ? pieces[0]! : null;
    const kits = one ? (kit ? [kit] : this.kitsFor(armor, one.fitted)) : [];
    if (one && kits.length === 1) {
      this.repair(armor, kits[0]!, one.fitted);
      return;
    }
    this.repairing = { target: armor, kit, ...(only && { only }) };
    this.redraw();
  }

  /** Closes the repair chooser. */
  cancelRepair(): void {
    this.repairing = null;
    this.redraw();
  }

  /** Mends a piece with a kit (kitFor's if not given): at once in the stash, timed in a raid. */
  repair(armor: ItemRef, kit = this.kitFor(armor), fitted?: true): void {
    this.repairing = null;
    if (kit) this.ctx.send({ type: 'repair', kit, armor, ...(fitted && { fitted }) });
    this.redraw();
  }

  /**
   * Starts using a med you carry or have in the vault (in a raid), if it would do something
   * now: the same as picking it from the heal button.
   */
  useMed(ref: ItemRef): void {
    const med = this.medRef(ref);
    if (med) this.ctx.use?.(med);
    this.redraw();
  }

  /** A carried or vault med as the heal button would use it, if it would do something now. */
  medRef(ref: ItemRef): MedRef | null {
    if (!this.ctx.use || ref.owner.kind !== 'self' || !('grid' in ref) || ref.inside) return null;
    const grid = ref.grid === 'vault' ? MED_VAULT_GRID : CARRIED.indexOf(ref.grid);
    const def = this.find(ref)?.def;
    if (grid < 0 || def?.type !== 'med') return null;
    if (!medHelps(this.ctx.player.health, def)) return null;
    return { grid, index: ref.index, item: ref.item };
  }

  /** Stops the med or repair being used. */
  stopUse(): void {
    this.ctx.use?.('cancel');
  }

  // Selling several at once, between raids (session 13b).

  /** Starts picking items to sell, with one already picked; taps pick and unpick instead of selecting. */
  startSelling(first: ItemRef | null = null): void {
    this.select(null);
    this.selling = first && this.canPick(first) ? [first] : [];
    this.redraw();
  }

  stopSelling(): void {
    this.selling = null;
    this.redraw();
  }

  isPicked(ref: ItemRef): boolean {
    const key = refKey(ref);
    return !!this.selling?.some((r) => refKey(r) === key);
  }

  /** Whether an item can be picked to sell: yours, not on the ground, worth something. */
  canPick(ref: ItemRef): boolean {
    if ('ground' in ref) return false;
    const found = this.find(ref);
    return !!found && sellPrice(this.ctx.items, found.item) > 0;
  }

  private togglePick(ref: ItemRef): void {
    if (!this.selling) return;
    const key = refKey(ref);
    const at = this.selling.findIndex((r) => refKey(r) === key);
    if (at >= 0) this.selling.splice(at, 1);
    else if (this.canPick(ref)) this.selling.push(ref);
    this.redraw();
  }

  /** The items picked to sell, as they are now. */
  picked(): Item[] {
    return (this.selling ?? []).flatMap((r) => {
      const f = this.find(r);
      return f ? [f.item] : [];
    });
  }

  isSelected(ref: ItemRef): boolean {
    return !!this.selected && refKey(this.selected) === refKey(ref);
  }

  // DragHost

  /**
   * Whether a dragged part would go on this gun now (attachments.md → Fitting by dragging):
   * it fits, and the slot it goes in is free (a gun's own magazine is part of it, ID-10).
   */
  gunTakes(src: DragSource, gun: ItemRef): boolean {
    const zone = this.gunZone(src, gun);
    if (zone?.kind !== 'part' || !this.canDrop(src, zone, 0, 0, false)) return false;
    const on = this.find(gun)?.item.attachments?.[zone.slot] ?? null;
    return !on;
  }

  gunZone(src: DragSource, gun: ItemRef): DropZone | null {
    const ref = src.ref;
    // Not back onto the gun it's on.
    if (isPart(ref) && refKey(ref.gun) === refKey(gun)) return null;
    const part = isPart(ref)
      ? this.partOn(ref)
        ? itemDef(this.ctx.items, ref.part)
        : null
      : this.find(ref)?.def;
    const target = this.find(gun)?.def;
    // Rounds the gun fires load it (grenades, for a launcher).
    if (
      !isPart(ref) &&
      (part?.type === 'ammo' || part?.type === 'grenade') &&
      target?.type === 'weapon'
    ) {
      return firesRound(this.ctx.items, target, part.id) ? { kind: 'load', gun } : null;
    }
    if (
      part?.type !== 'attachment' ||
      target?.type !== 'weapon' ||
      !fits(this.ctx.items, target, part)
    ) {
      return null;
    }
    // Dropped on the gun, it goes where the sim will put it (a free rail first).
    const gunItem = this.find(gun)!.item;
    return {
      kind: 'part',
      gun,
      slot: slotFor(gunItem, this.ctx.items, part.id) ?? slotsOfKind(part.slot)[0]!,
    };
  }

  armorZone(src: DragSource, armor: ItemRef): DropZone | null {
    if (isPart(src.ref)) return null;
    const def = this.find(src.ref)?.def;
    // A visor or goggles onto a helmet with the mount for it (GZ-5).
    const helmet = this.find(armor)?.def;
    if (def && helmet && mountsOn(helmet, def)) return { kind: 'mount', helmet: armor };
    if (def?.type !== 'repair') return null;
    return { kind: 'repair', armor };
  }

  zoneAt(el: HTMLElement): DropZone | null {
    const desc = JSON.parse(el.dataset.drop!) as
      { owner: Owner; grid: GridName } | { owner: Owner; slot: GearSlot } | PartSlot | Into;
    if ('into' in desc) return { kind: 'into', owner: desc.into };
    if ('gun' in desc) return { kind: 'part', gun: desc.gun, slot: desc.slot };
    if ('slot' in desc) return { kind: 'slot', owner: desc.owner, slot: desc.slot };
    if (desc.owner.kind === 'ground') return { kind: 'ground' };
    const grid = gridOf(this.ctx.sim, this.ctx.player, desc, this.sight);
    return grid ? { kind: 'grid', ref: desc, grid } : null;
  }

  canDrop(src: DragSource, zone: DropZone, x: number, y: number, rotated: boolean): boolean {
    const { sim, player, items } = this.ctx;
    // Picking items to sell: nothing moves.
    if (this.selling) return false;
    if (zone.kind === 'repair')
      return !isPart(src.ref) && this.repairPieces(zone.armor, src.ref).length > 0;
    if (zone.kind === 'mount') return !isPart(src.ref) && 'grid' in src.ref;
    if (zone.kind === 'load') {
      if (isPart(src.ref)) return false;
      return !!loadKind(sim, player, items, zone.gun, src.ref, !!this.ctx.stash, this.sight);
    }
    if (isPart(src.ref)) {
      // An attachment comes off a gun into a grid, or onto another gun (see gunZone).
      if (!this.partOn(src.ref)) return false;
      if (zone.kind === 'part') return refKey(zone.gun) !== refKey(src.ref.gun);
      // Not straight to the ground: off into a grid first, then drop it from there.
      if (zone.kind !== 'grid') return false;
      const loose = { item: src.ref.part, count: 1 };
      const w = rotated ? src.h : src.w;
      const h = rotated ? src.w : src.h;
      return canHold(items, zone.grid, loose) && isFree(items, zone.grid, x, y, w, h);
    }
    const found = this.find(src.ref);
    if (!found) return false;
    if (zone.kind === 'ground') return !('ground' in src.ref);
    // A full bag goes into a grid emptied (ID-8): it's judged as it will lie there, and the
    // server says whether its contents have somewhere to go.
    const stored = found.item.grid?.items.length
      ? { ...found.item, grid: { ...found.item.grid, items: [] } }
      : found.item;
    if (zone.kind === 'into') {
      // Not into where it already is; and only if that grid has room for some of it.
      if (JSON.stringify(src.ref.owner) === JSON.stringify(zone.owner)) return false;
      const grid = gridOf(sim, player, { owner: zone.owner, grid: 'loot' }, this.sight);
      if (!grid || !canHold(items, grid, stored)) return false;
      const stack = stackSize(found.def);
      return (
        !!findSpot(items, grid, stored) ||
        grid.items.some((g) => g.item.item === found.item.item && g.item.count < stack)
      );
    }
    if (zone.kind === 'part') {
      const gun = this.find(zone.gun);
      return (
        !!gun &&
        'index' in src.ref &&
        found.def.type === 'attachment' &&
        fitsOn(items, gun.item, found.def, zone.slot)
      );
    }
    if (zone.kind === 'slot') {
      if (!fitsSlot(items, zone.slot, found.item)) return false;
      // Body armor and an armored rig never go on together (2026-11-11).
      const ch = ownerCharacter(sim, player, zone.owner, this.sight);
      return !ch || !gearConflict(items, ch.gear, zone.slot, found.item);
    }
    const grid = zone.grid;
    if (!canHold(items, grid, stored)) return false;
    // No bag in the vault, even rolled up (ID-8).
    if (zone.ref.grid === 'vault' && found.def.type === 'container') return false;
    // On a stack of the same item, it tops it up.
    const under = grid.items[itemAt(items, grid, x, y)];
    const stack = stackSize(found.def);
    if (stack > 1 && under && under.item !== found.item && under.item.item === found.item.item)
      return under.item.count < stack;
    const fromGrid = 'index' in src.ref ? gridOf(sim, player, src.ref, this.sight) : null;
    const ignore = fromGrid === grid && 'index' in src.ref ? src.ref.index : -1;
    const w = rotated ? src.h : src.w;
    const h = rotated ? src.w : src.h;
    if (isFree(items, grid, x, y, w, h, ignore)) return true;
    // On other items: a swap, if they fit where it came from.
    return (
      !!fromGrid &&
      'index' in src.ref &&
      canSwap(items, fromGrid, src.ref.index, grid, x, y, rotated)
    );
  }

  /**
   * Says why on the tile: a part let go on a gun that can't take it (no such slot, not made
   * for it), or body armor over an armored rig and the like (2026-11-11).
   */
  refused(src: DragSource, zone: DropZone, gunEl?: HTMLElement): void {
    if (gunEl) {
      const gun = this.find(JSON.parse(gunEl.dataset.gun!) as ItemRef);
      const part = isPart(src.ref)
        ? itemDef(this.ctx.items, src.ref.part)
        : this.find(src.ref)?.def;
      if (gun?.def.type === 'weapon' && part?.type === 'attachment') {
        const why = whyNoFit(this.ctx.items, gun.item, part);
        if (why) flashHint(gunEl, why);
        return;
      }
    }
    if (zone.kind !== 'slot' || isPart(src.ref)) return;
    const found = this.find(src.ref);
    const ch = ownerCharacter(this.ctx.sim, this.ctx.player, zone.owner, this.sight);
    if (!found || !ch || !fitsSlot(this.ctx.items, zone.slot, found.item)) return;
    const why = gearConflict(this.ctx.items, ch.gear, zone.slot, found.item);
    if (why) flashHint(src.el, why);
  }

  drop(src: DragSource, to: Target | PartSlot | Into | RepairOn | LoadOn | MountOn): void {
    this.cancelOpen();
    const ref = src.ref;
    if ('mount' in to) {
      if (!isPart(ref)) this.ctx.send({ type: 'mount', helmet: to.mount, from: ref });
      this.redraw();
      return;
    }
    if ('load' in to) {
      if (!isPart(ref)) this.ctx.send({ type: 'load', gun: to.load, from: ref });
      this.redraw();
      return;
    }
    if ('repair' in to) {
      if (!isPart(ref)) this.askRepair(to.repair, ref);
      return;
    }
    if ('into' in to) {
      if (isPart(ref)) return;
      this.select(null);
      this.ctx.send({ type: 'quick', from: ref, to: to.into });
      return;
    }
    if (isPart(ref)) {
      this.picking = null;
      if ('gun' in to) {
        this.ctx.send({ type: 'attach', gun: to.gun, from: ref });
        this.redraw();
        return;
      }
      if (!('grid' in to)) return;
      this.ctx.send({ type: 'detach', gun: ref.gun, slot: ref.slot, part: ref.part, to });
      this.redraw();
    } else if ('gun' in to) {
      this.picking = null;
      this.ctx.send({ type: 'attach', gun: to.gun, from: ref });
      this.redraw();
    } else {
      this.select(null);
      this.ctx.send({ type: 'move', from: ref, to });
    }
  }

  /** Drops an item at once, as its Drop button would: only in a raid, and not off a gun. */
  quickDrop(src: DragSource): void {
    const ref = src.ref;
    if (this.ctx.stash || this.selling || isPart(ref) || 'ground' in ref) return;
    this.cancelOpen();
    this.lastTap = { key: '', at: 0 };
    this.toGround(ref);
  }

  tap(src: DragSource): void {
    const ref = src.ref;
    const key = isPart(ref) ? `part:${ref.slot}` : refKey(ref);
    const now = performance.now();
    const double = this.lastTap.key === key && now - this.lastTap.at < DOUBLE_TAP_MS;
    this.lastTap = double ? { key: '', at: 0 } : { key, at: now };
    if (this.selling) {
      if (!isPart(ref)) this.togglePick(ref);
      return;
    }
    if (isPart(ref)) {
      // On a gun: a tap opens its slot's picker, a double-tap takes it off.
      if (double) this.detach(ref);
      else this.togglePicker(ref.slot);
    } else if (double) {
      this.cancelOpen();
      this.quick(ref);
    } else {
      // Its details open once it's clear this isn't the first of a double-tap, unless
      // it's being dragged by then, or has gone. A rig or backpack lying in a grid opens
      // its contents instead; its details are a button there (or a right-click).
      this.cancelOpen();
      this.pendingOpen = window.setTimeout(() => {
        this.pendingOpen = 0;
        if (this.drag.busy) return;
        const found = this.find(ref);
        if (!found) return;
        // A bag on the ground opens; one in a grid is rolled up and empty (ID-8), so it's
        // selected as any item.
        if (found.def.type === 'container' && 'ground' in ref) this.toggleBag(ref);
        else {
          this.select(ref);
          showQuickHint(src.el, this.quickHint(ref));
        }
      }, DOUBLE_TAP_MS);
    }
  }

  /**
   * Where a double-tap would put an item, for the hint a tap shows (UX-2): the open bag,
   * the stash, what's open, or you.
   */
  quickHint(ref: ItemRef): string {
    const bag = this.quickBag(ref);
    if (bag) return this.find(bag.at)?.def.name ?? 'the bag';
    const to = this.quickTo(ref);
    if (to.kind !== 'self') return this.ctx.stash ? 'stash' : this.ctx.nameOf(to);
    if (ref.owner.kind !== 'self') return 'your gear';
    return 'slot' in ref ? 'your bags' : 'equip';
  }

  /** Opens an item's details at once (a right-click). */
  inspect(ref: ItemRef): void {
    if (this.selling) return;
    this.cancelOpen();
    this.drag.cancel();
    this.select(ref);
  }

  /** Stops a tap's details from opening. */
  cancelOpen(): void {
    clearTimeout(this.pendingOpen);
    this.pendingOpen = 0;
  }

  /** Whether a gun still has the part a ref saw on it. */
  private partOn(p: PartRef): boolean {
    return this.find(p.gun)?.item.attachments?.[p.slot] === p.part;
  }

  /**
   * Where an item is now, among yours and what's open, or on the ground: in a grid, or in a
   * bag lying in one, at any depth (2026-11-11). Null if nowhere in reach.
   */
  private locate(item: Item): ItemRef | null {
    const owners = this.target && this.reach ? [SELF, this.target] : [SELF];
    for (const owner of owners) {
      const ch = this.character(owner);
      if (ch) {
        const gear = ch.gear as unknown as Record<GearSlot, Item | null>;
        for (const slot of GEAR_SLOTS) {
          if (gear[slot] === item) return { owner, slot, item: item.item };
        }
      }
      for (const name of GRID_NAMES) {
        const grid = gridOf(this.ctx.sim, this.ctx.player, { owner, grid: name }, this.sight);
        const at = grid && this.locateIn(grid, owner, name, undefined, item);
        if (at) return at;
      }
    }
    // On the ground, or in a rig or backpack lying there (any deep).
    for (const g of this.ctx.sim.ground) {
      if (g.item === item) return { owner: { kind: 'ground' }, ground: g.id, item: item.item };
      if (!g.item.grid || !groundInReach(this.ctx.player, g, this.ctx.world)) continue;
      const at = this.locateIn(
        g.item.grid,
        { kind: 'groundBag', id: g.id },
        'loot',
        undefined,
        item,
      );
      if (at) return at;
    }
    return null;
  }

  /** An item in a grid, or in the bags in it (any deep), as a ref through `inside`. */
  private locateIn(
    grid: Grid,
    owner: Owner,
    name: GridName,
    inside: BagRef | undefined,
    item: Item,
  ): InGrid | null {
    const bags = grid.containers || !!grid.bags;
    for (let index = 0; index < grid.items.length; index++) {
      const g = grid.items[index]!.item;
      if (g === item) return { owner, grid: name, ...(inside && { inside }), index, item: g.item };
      if (!bags || !g.grid) continue;
      const at = this.locateIn(g.grid, owner, name, deeper(inside, { index, item: g.item }), item);
      if (at) return at;
    }
    return null;
  }

  private character(owner: Owner): Character | undefined {
    if (owner.kind === 'self') return this.ctx.player;
    return owner.kind === 'body' ? this.ctx.sim.entities.find((e) => e.id === owner.id) : undefined;
  }

  /** The item a ref points at, if it's still there. */
  find(ref: ItemRef): { item: Item; def: ItemDef } | null {
    const { sim, player, items, world } = this.ctx;
    let item: Item | null | undefined;
    if ('ground' in ref) {
      const g = groundById(sim, ref.ground);
      item = g && groundInReach(player, g, world) ? g.item : null;
    } else if ('slot' in ref) {
      const ch = this.character(ref.owner);
      item = ch && (ch.gear as unknown as Record<GearSlot, Item | null>)[ref.slot];
    } else {
      item = gridOf(sim, player, ref, this.sight)?.items[ref.index]?.item;
    }
    return item && item.item === ref.item ? { item, def: itemDef(items, item.item) } : null;
  }
}
