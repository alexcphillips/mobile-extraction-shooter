import type { ItemDb } from '../content/items';
import type { NavGrid } from '../nav/nav-grid';
import type { CollisionWorld } from '../world/collision-world';
import { updateAi } from './ai';
import { updateWaves } from './waves';
import { updateSquads } from './squads';
import { syncDoors, useDoor } from './doors';
import { holdSwitch, tickSwitches } from './switches';
import { syncGlass } from './glass';
import { applyFall, bleed, painNoise } from './health';
import { TICK_SECONDS } from '../tick';
import { switchHand } from './gear';
import { updateGrenades, updateThrow } from './grenades';
import {
  actionItemGone,
  refusedForRoom,
  applyInventory,
  canReach,
  searchContainer,
} from './looting';
import { ownerOfKey, searchTick } from './search';
import { updateMedUse } from './meds';
import { updateMelee } from './melee';
import { fitLean, moveCharacter, separateCharacters } from './movement';
import { holdQuestSpot, recordQuests } from './quest-record';
import { updateRaid } from './raid';
import type { Rewind } from './rewind';
import type { Character, EntityId, PlayerInput, SimState, TickInputs } from './state';
import { updateWeapon } from './weapons';
import { snagOnWire } from './wire';
import { countLoad, updateLoads } from './weight';

/**
 * Advances the simulation by one fixed tick (TICK_SECONDS), in place. Mutating rather
 * than returning a copy keeps the tick allocation-free; callers that need the previous
 * state for interpolation copy the few fields they draw. state.events lists what happened.
 *
 * Enemies think at the end, from this tick's positions and events, and act on it next
 * tick. Without a nav grid they don't think, and stand still. The world and nav grid
 * follow the state's doors first. Inventory actions come first, so the rest of the tick
 * sees what they changed; then doors and investigating, switching hands and meds.
 * Last, the raid: extracting, and the timer running out.
 */
export function step(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  inputs: TickInputs,
  nav?: NavGrid,
  /** Where everyone was, for judging co-op guests' shots; the host records it. */
  rewind?: Rewind,
  /**
   * Players whose next input hasn't come: they don't move this tick (raid-loop.ts), so the
   * raid server never moves anyone on an input their phone didn't send.
   */
  held?: ReadonlySet<EntityId>,
): void {
  state.events.length = 0;
  syncDoors(state, world, nav);
  tickSwitches(state, world);
  syncGlass(state, world);
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    const actions = inputs[e.id]?.inventory;
    if (!actions) continue;
    for (const a of actions) {
      const ok = applyInventory(state, e, items, a, world);
      const gone = !ok && actionItemGone(state, e, a, world);
      const room = !ok && !gone && refusedForRoom(state, e, items, a, world);
      state.events.push({
        type: 'inventory',
        by: e.id,
        ok,
        ...(gone ? { gone } : {}),
        ...(room ? { room } : {}),
      });
    }
    if (!e.ai && actions.length) countLoad(items, e);
  }
  updateLoads(state, items);
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    const door = inputs[e.id]?.door;
    if (door != null) useDoor(state, world, items, e, door);
    const used = inputs[e.id]?.switch;
    if (used != null || e.switching) holdSwitch(state, world, e, used ?? null);
    const search = inputs[e.id]?.search;
    if (search != null) searchContainer(state, e, search, world);
    const looting = inputs[e.id]?.looting;
    if (looting) {
      const owner = ownerOfKey(looting);
      if (owner && canReach(state, e, owner, world)) searchTick(state, e, looting);
    }
    const holding = !!inputs[e.id]?.investigate;
    if (holding || e.questing) holdQuestSpot(state, e, holding);
  }
  // Switching hands and using meds before moving, which is slower while using one.
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    const input = e.health.dead ? undefined : (inputs[e.id] ?? e.ai?.input);
    if (e.draw > 0) e.draw = Math.max(0, e.draw - TICK_SECONDS);
    if (input?.draw) switchHand(e, items, input.draw);
    updateMedUse(state, e, items, input, world);
  }
  // Everyone moves, then everyone shoots, so shots see this tick's positions.
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    if (held?.has(e.id)) continue;
    const input = e.health.dead ? undefined : (inputs[e.id] ?? e.ai?.input);
    moveCharacter(e, input, world);
    applyFall(state, e);
  }
  separateCharacters(state.entities, world);
  for (let ei = 0; ei < state.entities.length; ei++) fitLean(state.entities[ei]!, world);
  for (let ei = 0; ei < state.entities.length; ei++) snagOnWire(state, world, state.entities[ei]!);
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    if (e.health.dead) continue;
    const input = inputs[e.id] ?? e.ai?.input;
    // Only a shot or a swing is judged by what they saw, and both need the trigger.
    const seen = rewind && input?.fire ? inputs[e.id]?.seen : undefined;
    if (seen !== undefined) rewind!.to(state, e.id, seen);
    updateWeapon(state, e, input, world, items);
    updateMelee(state, e, input, world, items);
    if (seen !== undefined) rewind!.back();
    updateThrow(state, e, input, world, items);
  }
  // Thrown this tick or before: they fly, and those whose fuse is up go off. Smoke clears.
  updateGrenades(state, world, items);
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    bleed(state, e);
    painNoise(state, e);
  }
  if (nav) updateAi(state, world, items, nav);
  // Scavs arriving in waves and refilling freed slots, and the trickle to long fights.
  updateWaves(state, world, items);
  // Late PMC squads come in; squads standing in their extraction leave the raid.
  updateSquads(state);
  state.tick++;
  // Last, so a player who leaves did everything else this tick.
  updateRaid(state);
  recordQuests(state);
}

/**
 * One input's movement alone, as step moves a character. The raid server runs it for each
 * input but the last when a player's inputs come bunched (raid-loop.ts), so they move once
 * per input, as their phone did (sim/predict.ts), and the last moves with the tick.
 */
export function moveOnce(
  state: SimState,
  c: Character,
  input: PlayerInput,
  world: CollisionWorld,
): void {
  moveCharacter(c, input, world);
  applyFall(state, c);
  fitLean(c, world);
}
