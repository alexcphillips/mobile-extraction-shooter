import { describe, expect, it } from 'vitest';
import type { CompiledMap } from '../content/compile';
import type { EnemyDef, EnemySkill, LoadoutDef } from '../content/enemies';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { AI, AMBUSH, DEFAULT_SKILL, clearLine, joinSquad, spawnEnemy } from './ai';
import { MOVEMENT } from './movement';
import { startRaid } from './raid';
import { createState, spawnCharacter, type Character, type SimState } from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { startEnemies, type EnemyContent } from './waves';
import { giveWeapon } from './weapons';

/*
 * The Captain and his crew (PT-16; features/ai.md → The Captain): they know when you're on
 * their ground (skill.aboard), he sets ambushes on the corner you'll come round
 * (skill.ambush), and his crew push at you from the far side (skill.drive).
 */

function makeWorld(boxes: BoxDef[] = [], half = 40): CollisionWorld {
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
    boxes,
    ramps: [],
    ladders: [],
  });
}

/** A wall 3 m tall from (x0, z0) to (x1, z1), 0.4 m thick, along x or z. */
function wall(x0: number, z0: number, x1: number, z1: number): BoxDef {
  return {
    x: (x0 + x1) / 2,
    y: 1.5,
    z: (z0 + z1) / 2,
    hx: Math.max(0.2, Math.abs(x1 - x0) / 2),
    hy: 1.5,
    hz: Math.max(0.2, Math.abs(z1 - z0) / 2),
    yaw: 0,
  };
}

/**
 * His cabin (x 0–16, z 0–16) with a doorway in its west wall (z 7–9), a passage west from
 * it to x −22, and a leg from there south to z −20, where you start: out of sight round
 * two corners.
 */
const SHIP = [
  wall(0, 0, 16, 0),
  wall(0, 16, 16, 16),
  wall(16, 0, 16, 16),
  wall(0, 0, 0, 7),
  wall(0, 9, 0, 16),
  wall(-22, 9.5, 0, 9.5),
  wall(-18.5, 6.5, 0, 6.5),
  wall(-22, -20, -22, 9.5),
  wall(-18.5, -20, -18.5, 6.5),
  wall(-22, -20, -18.5, -20),
];
const GROUND = [-30, -30, 30, -30, 30, 30, -30, 30];
const DOOR = { x: 0, z: 8 };
const BEND = { x: -20.25, z: 8 };

const CAPTAIN: EnemySkill = {
  ...DEFAULT_SKILL,
  reaction: 0.4,
  holdChance: 0.8,
  aboard: { every: 8, fuzz: 6 },
  ambush: true,
};
const CREW: EnemySkill = {
  ...DEFAULT_SKILL,
  sprints: true,
  aboard: { every: 8, fuzz: 6 },
  drive: true,
};

function captain(state: SimState, world: CollisionWorld, x = 12, z = 12): Character {
  const c = spawnEnemy(state, world, x, 0, z, Math.PI, { faction: 'boss', skill: CAPTAIN });
  giveWeapon(c, items, 'rifle', [], 'round');
  c.ai!.ground = [...GROUND];
  return c;
}

/** You, at (x, z), too tough to die. */
function you(state: SimState, world: CollisionWorld, x: number, z: number): Character {
  const c = spawnCharacter(state, world, x, z);
  c.health.hp.fill(1e6);
  return c;
}

function run(
  state: SimState,
  world: CollisionWorld,
  nav: NavGrid,
  seconds: number,
  each?: (t: number) => boolean | void,
): void {
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    step(state, world, items, {}, nav);
    if (each?.((i + 1) / TICK_RATE)) return;
  }
}

const EYE = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;

describe('the Captain and his crew stay aboard', () => {
  it("can't be lured off the ship by gunfire from the quay, nor chase you onto it", () => {
    // The ship: x 0–16, z 0–16, her side a wall at x 20 between her and where you stand
    // ashore, 12 m off her (in their old reach round their spawn, and its roam).
    const world = makeWorld([wall(20, -10, 20, 26)]);
    const nav = new NavGrid(world);
    const state = createState(3);
    const held = { territory: 15, roam: 10, anchored: true };
    const cap = spawnEnemy(state, world, 12, 0, 8, Math.PI, {
      faction: 'boss',
      skill: { ...CAPTAIN, ...held },
    });
    const mate = spawnEnemy(state, world, 12, 0, 4, Math.PI, {
      faction: 'boss',
      skill: { ...CREW, ...held, pushChance: 1 },
    });
    joinSquad(cap, cap.id, 0);
    joinSquad(mate, cap.id, 1);
    for (const c of [cap, mate]) {
      giveWeapon(c, items, 'rifle', [], 'round');
      c.ai!.ground = [0, 0, 16, 0, 16, 16, 0, 16];
    }
    const me = you(state, world, 28, 8);
    giveWeapon(me, items, 'rifle', [], 'round');
    const fire = {
      moveX: 0,
      moveY: 0,
      yaw: -Math.PI / 2,
      pitch: 0,
      sprint: false,
      crouch: false,
      jump: false,
      fire: true,
      aim: false,
      reload: false,
    };
    let furthest = 0;
    let heard = false;
    for (let i = 0; i < 40 * TICK_RATE; i++) {
      // shooting for the first 5 s, then into the open beside the wall, in their sight
      if (i === 5 * TICK_RATE) me.z = 30;
      step(state, world, items, i < 5 * TICK_RATE ? { [me.id]: fire } : {}, nav);
      for (const c of [cap, mate]) {
        furthest = Math.max(furthest, c.x - 16);
        if (c.ai!.awareness !== 'unaware') heard = true;
      }
    }
    expect(heard).toBe(true);
    expect(furthest).toBeLessThan(0.5);
  });
});

describe('the Captain (PT-16)', () => {
  it('spawns with two or three crew, all knowing their ground', () => {
    const type = (id: string, extra: Partial<EnemyDef> = {}): EnemyDef => ({
      formatVersion: 3,
      id,
      name: id,
      faction: 'boss',
      loadout: 'kit',
      skill: CAPTAIN,
      ...extra,
    });
    const kit: LoadoutDef = {
      formatVersion: 2,
      id: 'kit',
      weapons: [{ weight: 1, item: 'rifle', ammo: [{ weight: 1, item: 'round' }] }],

      spares: {
        auto: [30, 30],
        sniper: [30, 30],
        semi: [30, 30],
        autoPistol: [30, 30],
        byLevel: [1, 1, 1, 1, 1, 1],
      },
    };
    const content: EnemyContent = {
      types: new Map([
        ['captain', type('captain', { guards: { enemy: 'crew', count: [2, 3] } })],
        ['crew', type('crew', { skill: CREW })],
      ]),
      loadouts: new Map([['kit', kit]]),
      tables: new Map(),
      patrols: new Map(),
    };
    const map = {
      markers: [
        { type: 'enemySpawn', id: 'b', enemy: 'captain', x: 8, y: 0, z: 8, yaw: 0, ground: 'ship' },
      ],
      zones: [
        {
          id: 'ship',
          name: 'Ship',
          points: [
            [-30, -30],
            [30, -30],
            [30, 30],
            [-30, 30],
          ],
        },
      ],
      patrols: [],
    } as unknown as CompiledMap;
    const sizes = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = createState(seed);
      const world = makeWorld([], 80);
      spawnCharacter(state, world, 70, 70, 0, 1);
      startRaid(state, map, 1200);
      const out = startEnemies(state, world, map, items, content);
      sizes.add(out.length - 1);
      for (const c of out) expect(c.ai!.ground).toEqual(GROUND);
    }
    expect([...sizes].sort()).toEqual([2, 3]);
  });

  it('knows you are aboard, roughly where, and nothing while you are ashore', () => {
    const world = makeWorld(SHIP);
    const nav = new NavGrid(world);
    const state = createState(5);
    const cap = captain(state, world);
    cap.ai!.ground = [-30, -30, -19, -30, -19, -10, -30, -10];
    const me = you(state, world, -20.25, 0);
    run(state, world, nav, 10);
    expect(cap.ai!.awareness).not.toBe('alert');
    me.z = -15;
    let at = -1;
    run(state, world, nav, 10, (t) => {
      if (cap.ai!.awareness === 'alert') at = t;
      return at > 0;
    });
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThanOrEqual(8.5);
    expect(cap.ai!.seesTarget).toBe(false);
    expect(Math.hypot(cap.ai!.focusX - me.x, cap.ai!.focusZ - me.z)).toBeLessThanOrEqual(6.01);
  });

  it('sets up off the corner you will come round, hidden from the way up to it', () => {
    let spots = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const world = makeWorld(SHIP);
      const nav = new NavGrid(world);
      const state = createState(seed);
      const cap = captain(state, world);
      you(state, world, BEND.x, -15);
      let ambush: NonNullable<Character['ai']>['ambush'] = null;
      run(state, world, nav, 20, () => {
        const a = cap.ai!.ambush;
        if (a?.set) ambush = { ...a };
        return !!ambush;
      });
      expect(ambush, `seed ${seed}`).not.toBeNull();
      const a = ambush!;
      // It watches the doorway, from the side, out of sight of the passage outside it.
      expect(Math.hypot(a.px - DOOR.x, a.pz - DOOR.z)).toBeLessThan(1.5);
      expect(clearLine(world, a.x, a.y + EYE, a.z, a.px, a.py + 1.2, a.pz)).toBe(true);
      expect(clearLine(world, BEND.x, EYE, BEND.z, a.x, a.y + EYE, a.z)).toBe(false);
      expect(Math.abs(a.z - DOOR.z)).toBeGreaterThan(1.5);
      expect(Math.hypot(cap.x - a.x, cap.z - a.z)).toBeLessThan(1);
      spots++;
    }
    expect(spots).toBe(6);
  });

  it('forgets the corner he held once you are dead, so the next fight starts afresh', () => {
    // Dying on each tick between his looks: a look finds you dead before he acts on it.
    for (let wait = 0; wait < AI.perceiveEvery; wait++) {
      const world = makeWorld(SHIP);
      const nav = new NavGrid(world);
      const state = createState(1);
      const cap = captain(state, world);
      const me = you(state, world, BEND.x, -15);
      run(state, world, nav, 20, () => !!cap.ai!.ambush?.set);
      expect(cap.ai!.ambush?.set).toBeTruthy();
      run(state, world, nav, wait / TICK_RATE);
      me.health.dead = true;
      run(state, world, nav, 1);
      expect(cap.ai!.awareness).toBe('unaware');
      expect(cap.ai!.ambush).toBeNull();
    }
  });

  it('is quicker on you coming round the corner he holds than on a meeting in the open', () => {
    const world = makeWorld(SHIP);
    const nav = new NavGrid(world);
    const state = createState(2);
    const cap = captain(state, world);
    const me = you(state, world, BEND.x, -15);
    run(state, world, nav, 20, () => !!cap.ai!.ambush?.set);
    expect(cap.ai!.ambush?.set).toBe(true);
    // You walk up the leg and along the passage to the door.
    const way = [
      [BEND.x, -15],
      [BEND.x, BEND.z],
      [DOOR.x - 0.5, DOOR.z],
      [3, DOOR.z],
    ];
    let leg = 0;
    let reaction = -1;
    run(state, world, nav, 30, () => {
      const [x, z] = way[leg + 1]!;
      const d = Math.hypot(x! - me.x, z! - me.z);
      const s = 5 / TICK_RATE;
      if (d <= s) leg = Math.min(leg + 1, way.length - 2);
      else {
        me.x += ((x! - me.x) / d) * s;
        me.z += ((z! - me.z) / d) * s;
      }
      if (cap.ai!.seesTarget && reaction < 0) reaction = cap.ai!.reaction;
      return reaction >= 0;
    });
    expect(reaction).toBeGreaterThanOrEqual(0);
    expect(reaction).toBeLessThanOrEqual(CAPTAIN.reaction * AMBUSH.ready + 0.01);
  });

  it('pushes once he has held a while: corner by corner, walking, holding each angle', () => {
    const world = makeWorld(SHIP);
    const nav = new NavGrid(world);
    const state = createState(3);
    const cap = captain(state, world);
    const me = you(state, world, BEND.x, -15);
    const start = Math.hypot(cap.x - me.x, cap.z - me.z);
    let bounds = 0;
    let held = false;
    let sprinted = false;
    let last: unknown = null;
    run(state, world, nav, 60, () => {
      const a = cap.ai!;
      if (a.activity === 'ambush') held = true;
      if (a.activity === 'advance') {
        if (a.input.sprint) sprinted = true;
        if (a.bound !== last && a.bound) bounds++;
        last = a.bound;
      }
      return a.seesTarget;
    });
    expect(held).toBe(true);
    expect(bounds).toBeGreaterThanOrEqual(2);
    expect(sprinted).toBe(false);
    expect(Math.hypot(cap.x - me.x, cap.z - me.z)).toBeLessThan(start - 15);
  });

  it('sends his crew round at you while he holds the corner', () => {
    const world = makeWorld(SHIP);
    const nav = new NavGrid(world);
    const state = createState(4);
    const cap = captain(state, world);
    const crew = [
      [10, 4],
      [10, 12],
    ].map(([x, z]) => {
      const c = spawnEnemy(state, world, x!, 0, z!, Math.PI, { faction: 'boss', skill: CREW });
      giveWeapon(c, items, 'rifle', [], 'round');
      c.ai!.ground = [...GROUND];
      return c;
    });
    [cap, ...crew].forEach((c, i) => joinSquad(c, cap.id, i));
    const me = you(state, world, BEND.x, -15);
    let held = false;
    const start = crew.map((c) => Math.hypot(c.x - me.x, c.z - me.z));
    run(state, world, nav, 14, () => {
      if (cap.ai!.activity === 'ambush') held = true;
    });
    expect(held).toBe(true);
    // Both crew came at you: well on their way down the passage.
    crew.forEach((c, i) => {
      expect(c.ai!.awareness).toBe('alert');
      expect(Math.hypot(c.x - me.x, c.z - me.z)).toBeLessThan(start[i]! - 10);
    });
  });
});
