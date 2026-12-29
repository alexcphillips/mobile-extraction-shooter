import { cantSell, itemDef, stackSize } from '@mes/shared';
import type { OwnActions, PanelButton, PanelContext } from './section';

/*
 * The button rules every type shares (features/item-details.md → The shell): whether a
 * button shows in or out of a raid, and the shared buttons themselves, so no type works
 * them out again.
 */

/** How a button shows: hidden, or in the grid (grayed when it has a reason it can't act). */
export function buttonShows(b: PanelButton, inRaid: boolean): 'hidden' | 'shown' | 'grayed' {
  if (inRaid ? b.outOfRaid : b.inRaid) return 'hidden';
  return b.why ? 'grayed' : 'shown';
}

/**
 * The buttons to draw, in the type's order: the ones that don't apply (null) or are hidden
 * here are left out and the rest close up, so the grid never holds a place for one.
 */
export function gridButtons(
  buttons: readonly (PanelButton | null)[],
  inRaid: boolean,
): PanelButton[] {
  return buttons.filter((b): b is PanelButton => !!b && buttonShows(b, inRaid) !== 'hidden');
}

/** Sell (every type): out of raid, on your own copy; opens the Sell modal. */
export function sellButton(ctx: PanelContext): PanelButton | null {
  const sell = ctx.own?.sell;
  if (!sell) return null;
  return {
    id: 'sell',
    label: 'Sell',
    icon: 'market',
    outOfRaid: true,
    why: sell.why ?? cantSell(ctx.items, ctx.item) ?? undefined,
    onPress: () => ctx.open('sell'),
  };
}

/** Split, for an item that stacks: grayed with a stack of one, or no room beside it. */
export function splitButton(ctx: PanelContext): PanelButton | null {
  const split = ctx.own?.split;
  if (!split || stackSize(itemDef(ctx.items, ctx.item.item)) < 2) return null;
  return {
    id: 'split',
    label: 'Split',
    icon: 'split',
    why: ctx.item.count < 2 ? 'A stack of one' : split.why,
    onPress: () => ctx.open('split'),
  };
}

/**
 * Repair (repair-kits.md → Repairs), on your own armor, armored rig or visor: grayed with its
 * reason ("No helmet kit", "Undamaged"); the chooser opens when there's a choice to make.
 */
export function repairButton(own: OwnActions | undefined): PanelButton | null {
  const repair = own?.repair;
  if (!repair) return null;
  return {
    id: 'repair',
    label: 'Repair',
    icon: 'repair',
    why: repair.why() ?? undefined,
    onPress: () => repair.run(),
  };
}

/** Drop, the one inventory action in the grid: in a raid only. */
export function dropButton(own: OwnActions | undefined): PanelButton | null {
  const drop = own?.drop;
  if (!drop) return null;
  return { id: 'drop', label: 'Drop', icon: 'drop', inRaid: true, onPress: drop };
}
