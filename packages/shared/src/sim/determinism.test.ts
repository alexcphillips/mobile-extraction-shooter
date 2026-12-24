import { describe, expect, it } from 'vitest';
import { NavGrid } from '../nav/nav-grid';
import { createRng } from '../rng';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { createItem } from './create-item';
import { spawnEnemy } from './ai';
import { stow } from './gear';
import {
  createState,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimState,
} from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { giveWeapon } from './weapons';

/*
 * The whole sim, not its pieces: the same seed and inputs make the same raid, tick for tick,
 * and a raid saved and restored part-way (a raid server's checkpoint is the state as JSON)
 * carries on exactly as one that never stopped. A firefight between scavs, PMCs and a
 * moving, shooting player, so the AI, shots, wounds and deaths are all in it.
 *
 * It fails on anything random that isn't the raid's rng (Math.random, the clock, the order
 * of a Set or Map built differently), and on state kept outside SimState or in a shape
 * JSON doesn't keep (a Map, a typed array, undefined in an array).
 */

const COVER: BoxDef[] = [
  { x: 0, y: 1, z: 12, hx: 4, hy: 1, hz: 0.3, yaw: 0 },
  { x: -10, y: 1, z: -6, hx: 0.3, hy: 1, hz: 5, yaw: 0 },
  { x: 14, y: 1, z: 4, hx: 3, hy: 1, hz: 3, yaw: 0.4 },
  { x: -18, y: 1, z: 16, hx: 2, hy: 1, hz: 2, yaw: 0 },
];

function makeWorld(half = 60): CollisionWorld {
  const n = Math.ceil(half / 4) * 2;
  return new CollisionWorld({
    terrain: {
      minX: -half,
      minZ: -half,
      cellSize: 4,
      cols: n,
      rows: n,
      heights: Array((n + 1) ** 2).fill(0),
    },
    boxes: COVER,
    ramps: [],
    ladders: [],
  });
}

function arm(c: Character): void {
  giveWeapon(c, items, 'rifle', [], 'round');
  stow(c, items, { item: 'round', count: 300 });
}

/** The player's input for a tick: walking a slow circle, firing in bursts, reloading now and then. */
function inputAt(tick: number): PlayerInput {
  return {
    moveX: Math.sin(tick / 40),
    moveY: Math.cos(tick / 55),
    yaw: tick / 30,
    pitch: 0,
    sprint: tick % 200 < 40,
    crouch: tick % 300 > 260,
    jump: tick % 170 === 0,
    fire: tick % 20 < 6,
    aim: tick % 90 < 30,
    reload: tick % 400 === 399,
    seed: tick,
  };
}

interface Raid {
  state: SimState;
  world: CollisionWorld;
  nav: NavGrid;
  player: number;
}

function start(seed: number): Raid {
  const state = createState(seed);
  const world = makeWorld();
  const nav = new NavGrid(world);
  const player = spawnCharacter(state, world, 0, 0);
  arm(player);
  for (const [x, z] of [
    [20, 20],
    [24, 18],
    [-22, 24],
  ] as const)
    arm(spawnEnemy(state, world, x, 0, z, 0, { faction: 'scav' }));
  for (const [x, z] of [
    [-25, -20],
    [-22, -24],
    [28, -16],
  ] as const)
    arm(spawnEnemy(state, world, x, 0, z, 0, { faction: 'pmc' }));
  return { state, world, nav, player: player.id };
}

function run(r: Raid, ticks: number): void {
  for (let i = 0; i < ticks; i++)
    step(r.state, r.world, items, { [r.player]: inputAt(r.state.tick) }, r.nav);
}

/** The state as a raid server's checkpoint holds it. */
const saved = (r: Raid): string => JSON.stringify(r.state);

/** Where two saved states first differ, as a path with both values: a failure that says what. */
function difference(a: unknown, b: unknown, path = 'state'): string | null {
  if (a === b) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null)
    return `${path}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    const d = difference(x[k], y[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

const same = (a: Raid, b: Raid): string | null =>
  difference(JSON.parse(saved(a)), JSON.parse(saved(b)));

const TICKS = 20 * TICK_RATE;

describe('the sim is deterministic', () => {
  it('makes the same raid from the same seed and inputs', () => {
    const a = start(11);
    const b = start(11);
    run(a, TICKS);
    run(b, TICKS);
    expect(same(a, b)).toBeNull();
    // And something happened in it: shots were fired, and someone was hurt.
    const fresh = start(11);
    expect(saved(a)).not.toBe(saved(fresh));
    expect(
      a.state.entities.some(
        (e) =>
          e.health.dead || e.health.hp.some((h, i) => h < fresh.state.entities[0]!.health.hp[i]!),
      ),
    ).toBe(true);
  });

  it('differs with another seed', () => {
    const a = start(11);
    const b = start(12);
    run(a, TICKS);
    run(b, TICKS);
    expect(saved(a)).not.toBe(saved(b));
  });

  it('carries on from a checkpoint exactly as a raid that never stopped', () => {
    const whole = start(11);
    run(whole, TICKS);
    const first = start(11);
    run(first, TICKS / 2);
    const back: Raid = { ...first, state: JSON.parse(saved(first)) as SimState };
    run(back, TICKS / 2);
    expect(same(back, whole)).toBeNull();
  });

  it("takes a visor's cracks from the raid's rng", () => {
    const visor = [...items.values()].find((d) => d.type === 'visor');
    if (!visor) throw new Error('the test items have no visor');
    const a = createItem(items, visor.id, 1, createRng(5));
    const b = createItem(items, visor.id, 1, createRng(5));
    expect(a.seed).toBe(b.seed);
    expect(createItem(items, visor.id, 1, createRng(6)).seed).not.toBe(a.seed);
  });
});
