import { z } from 'zod';
import { PLATE_SIDES } from '../content/items';
import { ATTACHMENT_SLOTS } from '../content/models';
import { GEAR_SLOTS, type Hand } from '../sim/gear';
import type { InventoryAction } from '../sim/looting';
import type { MedRef } from '../sim/meds';
import type { PlayerInput } from '../sim/state';

/*
 * A player's input as the raid server takes it (docs/coop.md, C16): the client is untrusted,
 * so every field is checked for its type and range, and anything else is dropped. An input
 * that isn't an object, or has no seed, is refused whole. The sim's own rules (what can be
 * reached, what fits) still decide what an action does; this only keeps it from being fed
 * shapes it was never written for.
 */

/** The most inventory actions one input may carry. */
export const MOST_ACTIONS = 8;
/** The longest id an input may name (items, containers, quest markers). */
const ID = 100;

const id = z.string().max(ID);
const index = z.number().int().min(0).max(100_000);
const owner = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('self') }),
  z.object({ kind: z.literal('body'), id: index }),
  z.object({ kind: z.literal('container'), id }),
  z.object({ kind: z.literal('ground') }),
  z.object({ kind: z.literal('groundBag'), id: index }),
]);
const gridName = z.enum(['pockets', 'rig', 'backpack', 'vault', 'loot']);
interface Bag {
  index: number;
  item: string;
  inside?: Bag | undefined;
}
// Bags in bags: a few deep at most.
const bag: z.ZodType<Bag> = z.lazy(() =>
  z.object({ index, item: id, inside: bag.optional() }).strict(),
);
const gridRef = { owner, grid: gridName, inside: bag.optional() };
const inGrid = z.object({ ...gridRef, index, item: id }).strict();
const gearSlot = z.enum(GEAR_SLOTS);
const inSlot = z.object({ owner, slot: gearSlot, item: id }).strict();
const onGround = z
  .object({ owner: z.object({ kind: z.literal('ground') }), ground: index, item: id })
  .strict();
const itemRef = z.union([inGrid, inSlot, onGround]);
const spot = z.object({ ...gridRef, x: index, y: index, rotated: z.boolean() }).strict();
const target = z.union([
  spot,
  z.object({ owner, slot: gearSlot }).strict(),
  z.object({ owner: z.object({ kind: z.literal('ground') }) }).strict(),
]);
const slot = z.enum(ATTACHMENT_SLOTS);
const partRef = z.object({ gun: itemRef, slot, part: id }).strict();
const side = z.enum(PLATE_SIDES);
const count = z.number().int().min(1).max(100_000);

const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move'), from: itemRef, to: target }).strict(),
  z.object({ type: z.literal('rotate'), at: inGrid }).strict(),
  z
    .object({
      type: z.literal('quick'),
      from: itemRef,
      to: owner,
      grid: gridName.optional(),
      inside: bag.optional(),
      count: count.optional(),
    })
    .strict(),
  z.object({ type: z.literal('split'), at: inGrid, count }).strict(),
  z
    .object({
      type: z.literal('attach'),
      gun: itemRef,
      from: z.union([itemRef, partRef]),
      slot: slot.optional(),
    })
    .strict(),
  z
    .object({ type: z.literal('detach'), gun: itemRef, slot, part: id, to: spot.nullable() })
    .strict(),
  z.object({ type: z.literal('repair'), kit: itemRef, armor: itemRef }).strict(),
  z.object({ type: z.literal('unload'), gun: itemRef }).strict(),
  z.object({ type: z.literal('strip'), gun: itemRef }).strict(),
  z.object({ type: z.literal('fold'), gun: itemRef, folded: z.boolean() }).strict(),
  z.object({ type: z.literal('mount'), helmet: itemRef, from: itemRef }).strict(),
  z
    .object({ type: z.literal('plate'), carrier: itemRef, from: itemRef, side: side.optional() })
    .strict(),
  z
    .object({ type: z.literal('unplate'), carrier: itemRef, side, plate: id, to: spot.nullable() })
    .strict(),
  z.object({ type: z.literal('unmount'), helmet: itemRef, part: id, to: spot.nullable() }).strict(),
  z.object({ type: z.literal('load'), gun: itemRef, from: itemRef }).strict(),
  z.object({ type: z.literal('pack'), stop: z.boolean().optional() }).strict(),
]);
const med = z
  .object({ grid: index, index, item: id, zone: z.number().int().min(0).max(6).optional() })
  .strict();

const HANDS = new Set<string>(['primary1', 'primary2', 'sidearm', 'knife']);

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
const bool = (v: unknown): boolean => v === true;
const str = (v: unknown): string | null => (typeof v === 'string' && v.length <= ID ? v : null);
const whole = (v: unknown): number | null =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 100_000 ? (v as number) : null;

/** A player's input checked field by field, or null if it can't be one. */
export function cleanInput(raw: unknown): PlayerInput | null {
  if (!isObj(raw)) return null;
  const seed = raw.seed;
  if (!Number.isInteger(seed) || (seed as number) < 1) return null;
  const out: PlayerInput = {
    moveX: num(raw.moveX, -1, 1),
    moveY: num(raw.moveY, -1, 1),
    // Turned as far as it likes: the loop limits how fast (limitTurn).
    yaw: num(raw.yaw, -1e6, 1e6),
    pitch: num(raw.pitch, -Math.PI, Math.PI),
    sprint: bool(raw.sprint),
    crouch: bool(raw.crouch),
    jump: bool(raw.jump),
    fire: bool(raw.fire),
    aim: bool(raw.aim),
    reload: bool(raw.reload),
    seed: seed as number,
  };
  if (raw.prone === true) out.prone = true;
  if (raw.lean !== undefined) out.lean = num(raw.lean, -1, 1);
  if (raw.slide === true) out.slide = true;
  if (raw.quickReload === true) out.quickReload = true;
  if (raw.magCheck === true) out.magCheck = true;
  if (raw.ammo !== undefined) out.ammo = str(raw.ammo);
  if (typeof raw.draw === 'string' && HANDS.has(raw.draw)) out.draw = raw.draw as Hand;
  if (raw.throw === true) out.throw = true;
  if (raw.grenade !== undefined) out.grenade = str(raw.grenade);
  if (raw.breathe === true) out.breathe = true;
  if (raw.sight === true) out.sight = true;
  if (raw.laser === true) out.laser = true;
  if (raw.use === 'cancel') out.use = 'cancel';
  else if (raw.use !== undefined && raw.use !== null) {
    const m = med.safeParse(raw.use);
    if (m.success) out.use = m.data as MedRef;
  }
  if (raw.door !== undefined) out.door = whole(raw.door);
  if (raw.switch !== undefined) out.switch = whole(raw.switch);
  if (raw.search !== undefined) out.search = str(raw.search);
  if (raw.looting !== undefined) out.looting = str(raw.looting);
  if (raw.investigate === true) out.investigate = true;
  if (raw.seen !== undefined) {
    const n = whole(raw.seen);
    if (n !== null) out.seen = n;
  }
  if (Array.isArray(raw.inventory) && raw.inventory.length) {
    const actions: InventoryAction[] = [];
    for (const a of raw.inventory.slice(0, MOST_ACTIONS)) {
      const r = action.safeParse(a);
      if (r.success) actions.push(r.data as InventoryAction);
    }
    out.inventory = actions;
  }
  return out;
}

/** How far a player may turn in one tick (radians): a flick, not a snap. */
export const TURN_PER_TICK = Math.PI / 2;

/** The yaw a player wanted, from where they faced, no further than TURN_PER_TICK. */
export function limitTurn(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  else if (d < -Math.PI) d += 2 * Math.PI;
  if (Math.abs(d) <= TURN_PER_TICK) return to;
  return from + Math.sign(d) * TURN_PER_TICK;
}
