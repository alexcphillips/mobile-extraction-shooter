import type { AttachmentSlot, Item, ItemDb, ItemDef, QuestDef } from '@mes/shared';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { IconName } from '../kit';
import type { PlayerView } from './sources';

/*
 * What an item type plugs into the shared panel (features/item-details.md → The shell):
 * its buttons, in grid order, and its rows under them. A type file (types/) only picks and
 * orders pieces (pieces/) and feeds them data; the shell draws the rest.
 */

/** One button in the grid. */
export interface PanelButton {
  id: string;
  label: string;
  icon: IconName;
  /** Never works in a raid (Sell, Equip, a gun's Ammo) or leaves it (the market): hidden there. */
  outOfRaid?: true;
  /** Only works in a raid (Drop): hidden out of one. */
  inRaid?: true;
  /** Can't act right now: grayed out, saying why. */
  why?: string | undefined;
  /** A line under the label when it can act (what a Swap takes off). */
  note?: string | undefined;
  onPress?: () => void;
}

/**
 * What opens from a button or tile: the split section in the grid's place, the Sell modal,
 * the Details overlay, or an attached panel (Usage, Source, a gun's slot).
 */
export type PanelView =
  'split' | 'sell' | 'details' | 'usage' | 'source' | 'mount' | `part:${AttachmentSlot}`;

/** The views an attached panel shows. */
export type AttachedView = Exclude<PanelView, 'split' | 'sell' | 'details'>;

/** A loose part that fits a gun's slot, and putting it on. */
export interface PartChoice {
  id: string;
  /** Where it is: "your rig", "stash". */
  where: string;
  run: () => void;
}

/** What can be done to the player's own gun. */
export interface GunActions {
  /** Equip onto you from the stash, or Unequip back into it; null where neither applies. */
  wear: { label: 'Equip' | 'Unequip'; why?: string | undefined; run: () => void } | null;
  /** Takes its rounds out; null when it has none or can't be unloaded here. */
  unload: (() => void) | null;
  /** Folds or unfolds its stock; null when it has no folding stock. */
  fold: { folded: boolean; run: () => void } | null;
  /** Takes a part off: into your own inventory, or into the open stash. */
  detach: (slot: AttachmentSlot, part: string, toStash: boolean) => void;
  /** A press on a fitted part's tile: held (or moved, with a mouse) it drags the part off. */
  press: (slot: AttachmentSlot, part: string, e: ReactPointerEvent<HTMLElement>) => void;
  /** Whether a part taken off can go into an open stash (a double-tap's target). */
  stashOpen: boolean;
  /** The loose parts within reach that fit a slot. */
  choices: (slot: AttachmentSlot) => PartChoice[];
}

/** What can be done to the player's own armor (armor.md). */
export interface ArmorActions {
  /**
   * Equip (or Swap, when the slot's worn) from a grid, or Unequip back into the stash, out
   * of raid; null where neither applies. `off` names what a Swap takes off.
   */
  wear: {
    label: 'Equip' | 'Swap' | 'Unequip';
    off: readonly string[];
    why?: string | undefined;
    run: () => void;
  } | null;
  /** Night vision on or off, in a raid with goggles fitted; null otherwise. */
  nightVision: { on: boolean; run: () => void } | null;
  /** A helmet's mount: the loose visors or goggles within reach that fit it. */
  mountChoices: PartChoice[];
  /** Takes the fitted visor or goggles off: into your own inventory, or the open stash. */
  takeOff: (part: string, toStash: boolean) => void;
  /** Whether a part taken off can go into an open stash (a double-tap's target). */
  stashOpen: boolean;
}

/** What the player can do to the copy shown, when it's their own (not a vendor's offer). */
export interface OwnActions {
  /** Splits the stack in its grid; null when it isn't in a grid. */
  split: { why?: string | undefined; run: (count: number) => void } | null;
  /** Drops it at your feet; null where it can't be (the ground, the stash). */
  drop: (() => void) | null;
  /** Sells `count` of it to the vendors, out of raid; null where it can't be. */
  sell: { why?: string | undefined; run: (count: number) => Promise<void> } | null;
  /** Lists `count` of it on the market at `price` each, out of raid; null where it can't be. */
  list: {
    money: number;
    /** Why the market is shut for the player, if it is. */
    locked: string | null;
    run: (price: number, count: number) => Promise<void>;
    /** Sells `count` into the item's buy orders for `total`; left out where it can't be (worn gear). */
    fill?: ((count: number, total: number) => Promise<void>) | undefined;
  } | null;
  /**
   * Repair (repair-kits.md → Repairs), on armor, an armored rig or a visor: `only` limits it
   * to the item or its fitted visor; `why` grays the button. Null where nothing repairs.
   */
  repair?: {
    why: (only?: 'self' | 'fitted') => string | null;
    run: (only?: 'self' | 'fitted') => void;
  } | null;
  /** On a gun of the player's own. */
  gun?: GunActions | undefined;
  /** On armor of the player's own. */
  armor?: ArmorActions | undefined;
}

/** What a type's section is given. */
export interface PanelContext {
  items: ItemDb;
  item: Item;
  def: ItemDef;
  quests: readonly QuestDef[];
  /** In a raid: out-of-raid buttons hide. */
  inRaid: boolean;
  /** The player's own copy; undefined on an offer. */
  own: OwnActions | undefined;
  /** The player, out of raid: Usage hides built levels and marks short and locked barters. */
  player: PlayerView | undefined;
  /** What's open beside or over the panel, if anything. */
  view: PanelView | null;
  open: (view: PanelView) => void;
  /** Closes what's open. */
  close: () => void;
  /** Opens another item's panel in this one's place (a gun that fires this round); closing it comes back. */
  show: (item: string) => void;
}

/** A type's part of the panel. A null button doesn't apply: the rest close up over it. */
export interface Section {
  buttons: readonly (PanelButton | null)[];
  rows?: ReactNode;
  /** The attached panel for a view this type offers. */
  attached?: (view: AttachedView) => { title: string; body: ReactNode } | null;
  /** The Details overlay, for a type that has one. */
  details?: () => { title: string; body: ReactNode };
}
