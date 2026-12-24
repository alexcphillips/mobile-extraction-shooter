import type { Character, EntityId, SimState } from './state';
import { unset } from './unset';

/*
 * Judging a player's shots by what they saw (docs/coop.md, C16). A player draws everyone
 * else a little in the past (the trip there, the cushion, the trip back), so the raid server
 * remembers where everyone was, and puts them back there while that player's shots and
 * knife are worked out. How far back is the raid loop's call (RaidLoop, LAG_SLACK).
 */

/**
 * The furthest back a shot is judged, in ticks (half a second): enough for a phone on a
 * poor cellular link within its continent's queue (C19, the user's call to keep it).
 */
export const REWIND_TICKS = 15;

/** Where a character stood: what a shot at it is judged by. */
interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  height: number;
  /** Always set, if to undefined, so every Place has one shape. */
  lean: number | undefined;
}

function save(c: Character, out: Place): void {
  out.x = c.x;
  out.y = c.y;
  out.z = c.z;
  out.yaw = c.yaw;
  out.pitch = c.pitch;
  out.height = c.height;
  out.lean = c.lean;
}

/** Stands c at p. Its lean is cleared, never deleted: a character keeps its shape (unset.ts). */
function stand(c: Character, p: Place): void {
  c.x = p.x;
  c.y = p.y;
  c.z = p.z;
  c.yaw = p.yaw;
  c.pitch = p.pitch;
  c.height = p.height;
  if (p.lean === undefined) unset(c, 'lean');
  else c.lean = p.lean;
}

const nowhere = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, height: 0, lean: undefined });

export class Rewind {
  /** By tick, round and round: where everyone was when it ended. */
  private readonly past: { tick: number; at: Map<EntityId, Place> }[] = [];
  /** Those moved by `to` and where each really is, until `back`; the places are reused. */
  private readonly moved: Character[] = [];
  private readonly real: Place[] = [];

  /** After each tick. */
  record(state: SimState): void {
    const i = state.tick % (REWIND_TICKS + 1);
    const slot = (this.past[i] ??= { tick: 0, at: new Map() });
    slot.tick = state.tick;
    for (const c of state.entities) {
      let p = slot.at.get(c.id);
      if (!p) slot.at.set(c.id, (p = nowhere()));
      save(c, p);
    }
    if (slot.at.size > state.entities.length) {
      for (const id of slot.at.keys())
        if (!state.entities.some((c) => c.id === id)) slot.at.delete(id);
    }
  }

  /** Puts everyone but the shooter where they were at `tick`, until `back`. */
  to(state: SimState, shooter: EntityId, tick: number): void {
    const when = Math.max(state.tick - REWIND_TICKS, Math.min(state.tick, Math.round(tick)));
    const slot = this.past[when % (REWIND_TICKS + 1)];
    if (!slot || slot.tick !== when) return;
    for (const c of state.entities) {
      if (c.id === shooter || c.health.dead) continue;
      const p = slot.at.get(c.id);
      if (!p) continue;
      const k = this.moved.length;
      save(c, (this.real[k] ??= nowhere()));
      this.moved.push(c);
      stand(c, p);
    }
  }

  /** Everyone where they are now again. */
  back(): void {
    for (let k = 0; k < this.moved.length; k++) stand(this.moved[k]!, this.real[k]!);
    this.moved.length = 0;
  }
}
