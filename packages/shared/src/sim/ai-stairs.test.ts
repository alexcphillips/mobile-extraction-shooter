import { describe, expect, it } from 'vitest';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld } from '../world/collision-world';
import { DEFAULT_SKILL, spawnEnemy, type AiState } from './ai';
import { createState, spawnCharacter, type Character } from './state';
import { step } from './step';
import { TEST_ITEMS } from './test-items';
import { giveWeapon } from './weapons';

/** A deck 3 m up, a stair to it, and a player on it whom enemies below can see but not kill. */
function fight(enemies: number, faction: AiState['faction'] = 'scav') {
  const n = 20;
  const world = new CollisionWorld({
    terrain: {
      minX: -40,
      minZ: -40,
      cellSize: 4,
      cols: n,
      rows: n,
      heights: Array<number>((n + 1) ** 2).fill(0),
    },
    boxes: [{ x: 0, y: 1.5, z: -6, hx: 3, hy: 1.5, hz: 3, yaw: 0 }],
    ramps: [{ x: 0, z: 0, hx: 1, hz: 3, yaw: Math.PI, bottom: 0, low: 0, high: 3 }],
    ladders: [],
  });
  const nav = new NavGrid(world);
  const state = createState(7);
  const player = spawnCharacter(state, world, 0, -4, Math.PI, 3.5);
  player.admin = {
    infiniteHealth: true,
    infiniteAmmo: true,
    peaceful: false,
    infiniteConsumables: true,
  };
  const scavs: Character[] = [];
  for (let i = 0; i < enemies; i++) {
    const c = spawnEnemy(state, world, i * 3 - 1.5, 0, 14, 0, { skill: DEFAULT_SKILL });
    c.ai!.faction = faction;
    giveWeapon(c, TEST_ITEMS, 'rifle', [], 'round');
    scavs.push(c);
  }
  /** Runs until done (or the time's up): whether it was. */
  const until = (seconds: number, done: () => boolean): boolean => {
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      step(state, world, TEST_ITEMS, {}, nav);
      if (done()) return true;
    }
    return false;
  };
  return { state, player, scavs, until };
}

const up = (c: Character): boolean => c.y > 2.5;

describe('a scav fought from above', () => {
  it('holds below at first, then pushes up the stairs', () => {
    const { scavs, until } = fight(1);
    expect(until(9, () => up(scavs[0]!))).toBe(false);
    expect(until(25, () => up(scavs[0]!))).toBe(true);
  });

  it('pushes up one at a time', () => {
    const { scavs, until } = fight(3);
    let most = 0;
    until(40, () => {
      most = Math.max(most, scavs.filter((c) => (c.ai!.climb ?? 0) > 0).length);
      return false;
    });
    expect(most).toBe(1);
  });

  it('leaves the next one to go when the first dies', () => {
    const { scavs, until } = fight(2);
    expect(until(30, () => scavs.some((c) => (c.ai!.climb ?? 0) > 0))).toBe(true);
    const first = scavs.find((c) => (c.ai!.climb ?? 0) > 0)!;
    const other = scavs.find((c) => c !== first)!;
    first.health.dead = true;
    expect(until(30, () => (other.ai!.climb ?? 0) > 0)).toBe(true);
  });

  it('is a scav, not a PMC', () => {
    const { scavs, until } = fight(1, 'pmc');
    expect(until(40, () => (scavs[0]!.ai!.climb ?? 0) > 0)).toBe(false);
  });
});

describe('a stair with a handrail to its head', () => {
  it('is climbed and turned off at the top, not slid back down along the rail', () => {
    const n = 20;
    const world = new CollisionWorld({
      terrain: {
        minX: -40,
        minZ: -40,
        cellSize: 4,
        cols: n,
        rows: n,
        heights: Array<number>((n + 1) ** 2).fill(0),
      },
      boxes: [
        // The landing past its head, the floor back along its side, and the rail between.
        { x: 2, y: 2.15, z: 6, hx: 6, hy: 2.15, hz: 2, yaw: 0 },
        { x: 5.5, y: 2.15, z: 0, hx: 4, hy: 2.15, hz: 4, yaw: 0 },
        { x: 1.52, y: 5.325, z: 0, hx: 0.03, hy: 0.025, hz: 4, yaw: 0 },
      ],
      ramps: [{ x: 0.5, z: 0, hx: 1, hz: 4, yaw: 0, bottom: 0, low: 0, high: 4.3 }],
      ladders: [],
    });
    const nav = new NavGrid(world);
    for (const z of [3.25, 2.75]) {
      const state = createState(7);
      const c = spawnEnemy(state, world, -1.25, 0, -5.25, 0, {
        skill: DEFAULT_SKILL,
        patrol: {
          points: [{ x: 6.25, y: 4.3, z, wait: 60, radius: 0 }],
          repeatFrom: 0,
          loop: false,
        },
      });
      giveWeapon(c, TEST_ITEMS, 'rifle', [], 'round');
      let top = 0;
      let lost = 0;
      for (let i = 0; i < 15 * TICK_RATE; i++) {
        step(state, world, TEST_ITEMS, {}, nav);
        top = Math.max(top, c.y);
        lost = Math.max(lost, top - c.y);
      }
      expect(lost, `to ${z}`).toBeLessThan(0.1);
      expect(c.y, `to ${z}`).toBeCloseTo(4.3);
      expect(Math.hypot(c.x - 6.25, c.z - z), `to ${z}`).toBeLessThan(1);
    }
  });
});
