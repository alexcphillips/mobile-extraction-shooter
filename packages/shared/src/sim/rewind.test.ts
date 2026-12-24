import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../world/collision-world';
import { Rewind } from './rewind';
import { createState, spawnCharacter } from './state';

const world = new CollisionWorld({
  terrain: {
    minX: -40,
    minZ: -40,
    cellSize: 4,
    cols: 20,
    rows: 20,
    heights: Array(21 * 21).fill(0),
  },
  boxes: [],
  ramps: [],
  ladders: [],
});

describe('Rewind', () => {
  it('puts everyone but the shooter where they were, then back, keeping their shape', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    const target = spawnCharacter(state, world, 5, 0);
    const keys = Object.keys(target);
    const rewind = new Rewind();
    state.tick = 1;
    rewind.record(state);
    target.x = 8;
    target.lean = 0.5;
    shooter.x = 1;
    state.tick = 2;
    rewind.record(state);

    rewind.to(state, shooter.id, 1);
    expect(target.x).toBe(5);
    expect(target.lean).toBeUndefined();
    expect(shooter.x).toBe(1);
    rewind.back();
    expect(target.x).toBe(8);
    expect(target.lean).toBe(0.5);

    // Upright then and now: the field is cleared, not deleted.
    target.lean = undefined as never;
    rewind.to(state, shooter.id, 1);
    rewind.back();
    expect(Object.keys(target)).toEqual(keys);
  });

  it('leaves the dead where they lie, and does nothing for a tick it never kept', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    const body = spawnCharacter(state, world, 5, 0);
    const rewind = new Rewind();
    state.tick = 1;
    rewind.record(state);
    body.x = 9;
    body.health.dead = true;
    state.tick = 40;
    rewind.to(state, shooter.id, 1);
    expect(body.x).toBe(9);
    rewind.back();
    state.tick = 2;
    rewind.to(state, shooter.id, 1);
    expect(body.x).toBe(9);
    rewind.back();
  });
});
