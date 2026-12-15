import type { InventoryAction } from '../sim/looting';
import type { PlayerInput } from '../sim/state';

// A player's inputs as they reach whoever runs the raid (a raid server, or a co-op host):
// those that came since the last tick, merged into one.

/**
 * Every press in a PlayerInput (true or set for one tick), as it is when not pressed. A
 * press left out of here would be repeated each tick no input came, or lost when two did.
 */
export const PRESSES = {
  jump: false,
  reload: false,
  quickReload: false,
  magCheck: false,
  draw: null,
  throw: false,
  breathe: false,
  sight: false,
  laser: false,
  use: null,
  door: null,
  search: null,
  investigate: false,
} as const satisfies Partial<PlayerInput>;

const PRESS_KEYS = Object.keys(PRESSES) as (keyof typeof PRESSES)[];

/**
 * The inputs a guest sent since the last tick, as one: the latest stick, look and held
 * buttons, a press if any of them pressed (the last one, for a press with a value), and
 * every inventory action, in order.
 */
export function mergeInputs(queue: PlayerInput[], last: PlayerInput | null): PlayerInput | null {
  const latest = queue[queue.length - 1] ?? last;
  if (!latest) return null;
  // Nothing new: keep moving and holding as before, but don't press anything twice.
  // The use button is also held at quest spots (holdQuestSpot): a hold carries on until
  // the next input says it's let go. A tap on a done spot does nothing, so repeating is safe.
  if (!queue.length)
    return { ...latest, ...PRESSES, investigate: !!latest.investigate, inventory: [] };
  const inventory: InventoryAction[] = [];
  const merged: PlayerInput = { ...latest, ...PRESSES, inventory };
  const out = merged as unknown as Record<string, unknown>;
  for (const i of queue) {
    for (const key of PRESS_KEYS) {
      const v = i[key];
      if (v !== null && v !== undefined && v !== false) out[key] = v;
    }
    if (i.switch !== null && i.switch !== undefined) merged.switch = i.switch;
    if (i.ammo) merged.ammo = i.ammo;
    if (i.inventory) inventory.push(...i.inventory);
  }
  return merged;
}
