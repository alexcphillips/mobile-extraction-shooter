import type { ItemDb } from '../content/items';
import { createRng } from '../rng';
import { TICK_SECONDS } from '../tick';
import type { CollisionWorld } from '../world/collision-world';
import { switchHand } from './gear';
import { fitLean, moveCharacter, pushOffOthers } from './movement';
import type { Character, PlayerInput, SimEvent, SimState } from './state';
import { updateWeapon } from './weapons';

/*
 * A co-op guest running its own character ahead of the host (docs/coop.md, C6): moving,
 * aiming, recoil, and its shots as they look. What a shot does (damage, broken glass), a
 * reload finishing, meds and the inventory wait for the host. When the host's word comes
 * the character goes back to it (restoreOwn) and the inputs it hadn't had yet are run
 * again, which lands in the same place unless something got in the way.
 */

/** Never changed by predicting, so not saved. */
const KEPT: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'gear',
  'health',
  'ai',
  'look',
  'marked',
  'admin',
  'load',
  'burden',
  'packing',
  'switching',
  'questing',
  'extracting',
]);

type Flat = Record<string, unknown>;
const GUNS = ['primary1', 'primary2', 'sidearm'] as const;

/** A character as the host last had it: everything predicting changes. */
export interface OwnState {
  own: Flat;
  hand: Character['gear']['hand'];
  guns: { gun: Flat; was: Flat }[];
}

const copy = (v: unknown): unknown => (v !== null && typeof v === 'object' ? { ...v } : v);

export function saveOwn(c: Character): OwnState {
  const own: Flat = {};
  for (const [key, v] of Object.entries(c)) if (!KEPT.has(key)) own[key] = copy(v);
  const guns: OwnState['guns'] = [];
  for (const slot of GUNS) {
    const gun = c.gear[slot] as unknown as Flat | null;
    if (!gun) continue;
    const was: Flat = {};
    for (const key in gun)
      if (gun[key] === null || typeof gun[key] !== 'object') was[key] = gun[key];
    guns.push({ gun, was });
  }
  return { own, hand: c.gear.hand, guns };
}

export function restoreOwn(c: Character, s: OwnState): void {
  const to = c as unknown as Flat;
  for (const key in to) if (!KEPT.has(key) && !(key in s.own)) delete to[key];
  for (const key in s.own) to[key] = copy(s.own[key]);
  c.gear.hand = s.hand;
  for (const { gun, was } of s.guns) {
    for (const key in gun)
      if (!(key in was) && (gun[key] === null || typeof gun[key] !== 'object')) delete gun[key];
    Object.assign(gun, was);
  }
}

/**
 * Runs one input on the guest's own character, in step's order. Its shots, as events to
 * draw, go on `events` (none wanted when running an input again).
 */
export function predictOwn(
  state: SimState,
  c: Character,
  input: PlayerInput,
  world: CollisionWorld,
  items: ItemDb,
  events?: SimEvent[],
): void {
  if (c.draw > 0) c.draw = Math.max(0, c.draw - TICK_SECONDS);
  if (input.draw) switchHand(c, items, input.draw);
  moveCharacter(c, input, world);
  pushOffOthers(c, state.entities, world);
  fitLean(c, world);
  // The host's state, but nothing a shot rolls or reports touches it.
  const own: SimState = { ...state, rng: createRng(input.seed ?? 0), events: [] };
  updateWeapon(own, c, input, world, items, true);
  if (events) events.push(...own.events);
}
