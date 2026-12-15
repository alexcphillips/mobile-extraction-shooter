import type { Character, EntityId, SimState } from './state';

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

type Place = Pick<Character, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'height' | 'lean'>;

function place(c: Character, out: Place): void {
  out.x = c.x;
  out.y = c.y;
  out.z = c.z;
  out.yaw = c.yaw;
  out.pitch = c.pitch;
  out.height = c.height;
  if (c.lean === undefined) delete out.lean;
  else out.lean = c.lean;
}

const nowhere = (): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, height: 0 });

export class Rewind {
  /** By tick, round and round: where everyone was when it ended. */
  private readonly past: { tick: number; at: Map<EntityId, Place> }[] = [];
  private readonly held = new Map<Character, Place>();

  /** After each tick. */
  record(state: SimState): void {
    const i = state.tick % (REWIND_TICKS + 1);
    const slot = (this.past[i] ??= { tick: 0, at: new Map() });
    slot.tick = state.tick;
    for (const c of state.entities) {
      let p = slot.at.get(c.id);
      if (!p) slot.at.set(c.id, (p = nowhere()));
      place(c, p);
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
      const now = nowhere();
      place(c, now);
      this.held.set(c, now);
      place(p as Character, c);
    }
  }

  /** Everyone where they are now again. */
  back(): void {
    for (const [c, p] of this.held) place(p as Character, c);
    this.held.clear();
  }
}
