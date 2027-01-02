import { describe, expect, it } from 'vitest';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef, type WorldDef } from '../world/collision-world';
import type { EnemySkill } from '../content/enemies';
import {
  AI,
  DEFAULT_SKILL,
  exposedSpawns,
  resetEnemy,
  spawnEnemy,
  updateAi,
  joinSquad,
  type PatrolDef,
} from './ai';
import { MOVEMENT } from './movement';
import {
  createState,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimState,
} from './state';
import { step } from './step';
import { ammoDef } from '../content/items';
import { carriedAmmo, heldWeapon, stow } from './gear';
import { createItem } from './create-item';
import { CHEST, HEAD, LEFT_LEG, PAIN, RIGHT_LEG, shootCharacter, STOMACH } from './health';
import { giveWeapon } from './weapons';
import { TEST_ITEMS, carryLoad } from './test-items';
import { WEIGHT } from './weight';

/** Flat ground, half meters each way from the origin. */
function makeWorld(
  boxes: BoxDef[] = [],
  half = 60,
  foliage?: BoxDef[],
  ladders: WorldDef['ladders'] = [],
  dark?: WorldDef['dark'],
): CollisionWorld {
  const n = Math.ceil(half / 4) * 2;
  const def: WorldDef = {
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
    ladders,
    ...(foliage && { foliage }),
    ...(dark && { dark }),
  };
  return new CollisionWorld(def);
}

function aabb(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): BoxDef {
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    z: (z0 + z1) / 2,
    hx: (x1 - x0) / 2,
    hy: (y1 - y0) / 2,
    hz: (z1 - z0) / 2,
    yaw: 0,
  };
}

function input(parts: Partial<PlayerInput> = {}): PlayerInput {
  return {
    moveX: 0,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
    ...parts,
  };
}

interface Setup {
  state: SimState;
  world: CollisionWorld;
  nav: NavGrid;
  enemy: Character;
  player: Character;
  /** Runs ticks with the player holding one input. */
  run: (seconds: number, inp?: PlayerInput) => void;
}

/**
 * An enemy at the origin facing −z (yaw 0), and a player at (px, pz). The player has the
 * rifle, so it can shoot.
 */
function setup(
  px: number,
  pz: number,
  options: {
    boxes?: BoxDef[];
    /** Sight-only boxes (MT-3). */
    foliage?: BoxDef[];
    patrol?: PatrolDef;
    yaw?: number;
    half?: number;
    ladders?: WorldDef['ladders'];
    /** Rooms left dark on purpose. */
    dark?: WorldDef['dark'];
    skill?: Partial<EnemySkill>;
    /** The tutorial's flags (TU-2). */
    flags?: { deaf?: boolean; passive?: boolean; harmless?: boolean };
  } = {},
): Setup {
  const world = makeWorld(
    options.boxes,
    options.half,
    options.foliage,
    options.ladders,
    options.dark,
  );
  const nav = new NavGrid(world);
  const state = createState(7);
  const enemy = spawnEnemy(state, world, 0, 0, 0, options.yaw ?? 0, {
    patrol: options.patrol,
    skill: { ...DEFAULT_SKILL, ...options.skill },
    ...options.flags,
  });
  const player = spawnCharacter(state, world, px, pz);
  carryLoad(player, WEIGHT.reference);
  const run = (seconds: number, inp = input()): void => {
    for (let i = 0; i < seconds * TICK_RATE; i++)
      step(state, world, TEST_ITEMS, { [player.id]: inp }, nav);
  };
  return { state, world, nav, enemy, player, run };
}

/** The player shoots straight up, so nothing is hit: only the sound carries. */
function shootUp(s: Setup): void {
  giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
  s.run(1 / TICK_RATE, input({ pitch: 1.4, fire: true }));
}

const DEG = Math.PI / 180;

describe('enemy sight', () => {
  it('notices someone standing in front, faster when closer', () => {
    const near = setup(0, -10);
    near.run(0.5);
    expect(near.enemy.ai!.awareness).not.toBe('unaware');
    near.run(1.5);
    expect(near.enemy.ai!.awareness).toBe('alert');
    expect(near.enemy.ai!.target).toBe(near.player.id);

    const far = setup(0, -60, { half: 80 });
    far.run(2);
    expect(far.enemy.ai!.awareness).not.toBe('alert');
    far.run(15);
    expect(far.enemy.ai!.awareness).toBe('alert');
  });

  it('never notices a peaceful player (an admin cheat), even one shooting it', () => {
    const s = setup(0, -3);
    s.player.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: true,
      infiniteConsumables: false,
    };
    giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
    s.run(2, input({ yaw: Math.PI, pitch: -0.1, fire: true }));
    // It was hit, and still didn't notice.
    expect(s.enemy.health.hp[CHEST]).toBeLessThan(85);
    expect(s.enemy.ai!.awareness).toBe('unaware');
    expect(s.enemy.ai!.target).toBe(0);
  });

  it('never takes cover from a peaceful player’s near miss', () => {
    // A stub of wall it could hide behind, and rounds passing 1.2 m to its side.
    const s = setup(0, 40, { boxes: [aabb(-6, 0, 5.8, -2, 3, 6.2)] });
    s.enemy.x = 1.2;
    s.player.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: true,
      infiniteConsumables: false,
    };
    giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
    s.run(1, input({ fire: true }));
    expect(s.enemy.ai!.awareness).toBe('unaware');
    expect(s.enemy.ai!.activity).toBe('guard');
  });

  it("doesn't see behind itself, past its range, or through walls", () => {
    expect(runFor(setup(0, 10), 5)).toBe('unaware');
    expect(runFor(setup(0, -(AI.sightRange + 5), { half: 80 }), 5)).toBe('unaware');
    const wall = setup(0, -10, { boxes: [aabb(-5, 0, -5.2, 5, 3, -5)] });
    expect(runFor(wall, 5)).toBe('unaware');
  });

  it('faces its spawn from its first tick, so it never glimpses what is behind it', () => {
    // Facing +z, you 6 m off along −z: before (AI-7), it faced −z for its first tick.
    const s = setup(0, -6, { yaw: Math.PI });
    let turned = 0;
    for (let i = 0; i < TICK_RATE; i++) {
      s.run(1 / TICK_RATE);
      turned = Math.max(turned, Math.abs(Math.cos(s.enemy.yaw) + 1));
    }
    expect(turned).toBeLessThan(1e-6);
    expect(s.enemy.ai!.awareness).toBe('unaware');
  });

  it('sees less of you in a dark room, unless you fire or it has night vision', () => {
    const dark = [{ min: [-6, -0.1, -40], max: [6, 3, -4] }];
    /** Ticks until it notices someone standing still at z, or null within 12 s. */
    const noticed = (
      z: number,
      options: { dark?: WorldDef['dark'] },
      tweak?: (s: Setup) => void,
    ) => {
      const s = setup(0, z, options);
      tweak?.(s);
      for (let t = 1; t <= 12 * 10; t++) {
        if (runFor(s, 0.1) === 'alert') return t;
      }
      return null;
    };
    const lit = noticed(-10, {})!;
    expect(noticed(-10, { dark })!).toBeGreaterThan(lit * 1.8);
    // past the dark's reach not at all; in the light it does
    expect(noticed(-20, {})).not.toBeNull();
    expect(noticed(-20, { dark })).toBeNull();
    // night vision sees as in the light
    const goggles = (s: Setup): void => {
      s.enemy.gear.helmet = {
        item: 'combat-helmet',
        count: 1,
        durability: 50,
        fitted: { item: 'nvg-monocular', count: 1 },
      };
    };
    expect(noticed(-10, { dark }, goggles)).toBe(noticed(-10, {}, goggles));
    // your flashlight on, you're not in the dark at all
    const lamp = (s: Setup): void => {
      arm(s, s.player);
      heldWeapon(s.player)!.lightOn = true;
    };
    expect(noticed(-10, { dark }, lamp)).toBe(noticed(-10, {}, lamp));
    // the flash of a shot shows you to one that can't hear it, fired away from it
    const deaf = setup(0, -20, { dark, flags: { deaf: true } });
    arm(deaf, deaf.player);
    expect(runFor(deaf, 6)).not.toBe('alert');
    expect(runFor(deaf, 6, input({ fire: true, yaw: 0 }))).toBe('alert');
  });

  it("doesn't see you through smoke", () => {
    const smoke = setup(0, -10);
    smoke.state.smokes.push({ id: 999, x: 0, y: 1.2, z: -5, radius: 4, age: 3, time: 30 });
    expect(runFor(smoke, 3)).toBe('unaware');
    // Once it clears, it sees you.
    smoke.state.smokes.length = 0;
    expect(runFor(smoke, 3)).toBe('alert');
  });

  it('sees you over a low wall, but not crouched behind it', () => {
    // Close in front of the player, so a crouched head is below the line over it.
    const boxes = [aabb(-5, 0, -9.2, 5, 1.2, -9)];
    expect(runFor(setup(0, -10, { boxes }), 3)).toBe('alert');
    expect(runFor(setup(0, -10, { boxes }), 3, input({ crouch: true }))).toBe('unaware');
  });

  it("doesn't see you through leaves, but hears a shot through them (MT-3)", () => {
    const foliage = [aabb(-3, 0, -6, 3, 4, -5)];
    expect(runFor(setup(0, -10), 3)).toBe('alert');
    expect(runFor(setup(0, -10, { foliage }), 3)).toBe('unaware');
    const s = setup(0, -20, { foliage });
    shootUp(s);
    expect(s.enemy.ai!.awareness).toBe('alert');
  });

  it('takes a while to notice you far off in the open', () => {
    // It used to be suspicious of someone 60 m away within about 2 s, and alert in 3.
    const far = setup(0, -60, { half: 80 });
    expect(runFor(far, 4)).toBe('unaware');
    const walking = setup(0, -60, { half: 80 });
    // Strafing across its view, so you stay about 60 m off.
    expect(runFor(walking, 3, input({ moveX: 1 }))).toBe('unaware');
  });

  it('notices you a little more slowly while you lean', () => {
    const notice = (lean: number): number => {
      const s = setup(0, -20);
      s.run(0.5, input({ lean }));
      return s.enemy.ai!.notice;
    };
    const upright = notice(0);
    expect(upright).toBeGreaterThan(0);
    expect(notice(-1) / upright).toBeCloseTo(AI.leaningRate, 1);
  });

  it('sees round a corner only once you lean out', () => {
    // A wall just in front of the player, its edge 0.25 m left of the player's middle:
    // upright you're hidden, leaning left your head shows past its edge.
    const boxes = [aabb(0.55, 0, -9.6, 5, 3, -9.4)];
    expect(runFor(setup(0.8, -10, { boxes }), 3)).toBe('unaware');
    expect(runFor(setup(0.8, -10, { boxes }), 3, input({ lean: -1 }))).toBe('alert');
    // Leaning the other way, into the wall, shows nothing.
    expect(runFor(setup(0.8, -10, { boxes }), 3, input({ lean: 1 }))).toBe('unaware');
  });

  it('notices at once up close, and turns to face what it noticed', () => {
    const s = setup(1, -2);
    s.run(0.2);
    expect(s.enemy.ai!.awareness).toBe('alert');
    s.run(1);
    // Facing the player: forward (−sin yaw, −cos yaw) points at it.
    const fx = -Math.sin(s.enemy.yaw);
    const fz = -Math.cos(s.enemy.yaw);
    const dx = s.player.x - s.enemy.x;
    const dz = s.player.z - s.enemy.z;
    expect((fx * dx + fz * dz) / Math.hypot(dx, dz)).toBeGreaterThan(0.95);
  });
});

function stop(x: number, z: number, wait: number, radius = 0): PatrolDef['points'][number] {
  return { x, y: 0, z, wait, radius };
}

function via(x: number, z: number): PatrolDef['points'][number] {
  return { x, y: 0, z, wait: 0, radius: 0 };
}

function runFor(s: Setup, seconds: number, inp?: PlayerInput): string {
  s.run(seconds, inp);
  return s.enemy.ai!.awareness;
}

describe('enemy hearing', () => {
  it('reacts to a shot by how far away it was', () => {
    // The test rifle is heard 150 m away: alert within 15%, investigate within half.
    const loud = 150;
    for (const [d, awareness, investigate] of [
      [loud * 0.1, 'alert', true],
      [loud * 0.4, 'suspicious', true],
      [loud * 0.8, 'suspicious', false],
      [loud * 1.1, 'unaware', false],
    ] as const) {
      // Behind the enemy, so it can't see the shooter.
      const s = setup(0, d, { half: 170 });
      shootUp(s);
      expect(s.enemy.ai!.awareness, `${d} m`).toBe(awareness);
      if (awareness === 'suspicious') expect(s.enemy.ai!.investigate, `${d} m`).toBe(investigate);
    }
    // Four 340 m worlds' nav grids: past the default 5 s when the whole suite runs at once.
  }, 20_000);

  it('hears a shot behind a wall as half as loud', () => {
    // 20 m: alert in the open, but only investigates through a wall.
    const s = setup(0, 20, { boxes: [aabb(-10, 0, 10, 10, 4, 10.4)] });
    shootUp(s);
    expect(s.enemy.ai!.awareness).toBe('suspicious');
    expect(s.enemy.ai!.investigate).toBe(true);
  });

  it('is alarmed by a near miss however far the shot came from', () => {
    const s = setup(0, 40, { yaw: 0 });
    giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
    // Shoots towards the enemy (yaw 0 faces −z), a little to the side.
    s.enemy.x = 1.5;
    s.run(1 / TICK_RATE, input({ yaw: 0, fire: true }));
    expect(s.enemy.ai!.awareness).toBe('alert');
  });

  it('hears footsteps nearby, but not crouch-walking', () => {
    // Walking in circles behind the enemy, 4 m away.
    const walk = setup(0, 4);
    expect(runFor(walk, 1, input({ moveX: 1 }))).not.toBe('unaware');
    const crouched = setup(0, 4);
    expect(runFor(crouched, 1, input({ moveX: 1, crouch: true }))).toBe('unaware');
    const sprinting = setup(0, 12);
    expect(runFor(sprinting, 1, input({ moveY: 1, yaw: Math.PI / 2, sprint: true }))).not.toBe(
      'unaware',
    );
  });

  it('hears you reload or use a med within AI.handSteps, with no listen skill', () => {
    // Standing still behind it: only your hands make a sound.
    const reload = (d: number) => {
      const s = setup(0, d);
      giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
      heldWeapon(s.player)!.reloading = 3;
      return runFor(s, 1);
    };
    expect(reload(AI.handSteps - 2)).not.toBe('unaware');
    expect(reload(AI.handSteps + 3)).toBe('unaware');
    const med = (d: number) => {
      const s = setup(0, d);
      s.player.using = { grid: 0, index: 0, item: 'bandage', left: 3 };
      return runFor(s, 1);
    };
    expect(med(AI.handSteps - 2)).not.toBe('unaware');
    expect(med(AI.handSteps + 3)).toBe('unaware');
  });

  it('hears a blacked stomach groaning within a sprint’s footsteps, standing still (GZ-3)', () => {
    // Still and behind it: only the groans carry.
    const near = setup(0, AI.sprintSteps - 2);
    near.player.health.hp[STOMACH] = 0;
    expect(runFor(near, PAIN.first[1] + 0.5)).not.toBe('unaware');
    const far = setup(0, AI.sprintSteps + 3);
    far.player.health.hp[STOMACH] = 0;
    expect(runFor(far, PAIN.first[1] + PAIN.every[1] * 2)).toBe('unaware');
    // Healthy, nothing.
    expect(runFor(setup(0, AI.sprintSteps - 2), 5)).toBe('unaware');
  });

  it('turns to look, walks over to investigate, then calms down', () => {
    const s = setup(0, 30);
    s.player.z = 60;
    shootUp(s);
    expect(s.enemy.ai!.activity).toBe('look');
    s.player.x = 50;
    s.player.z = 0;
    s.run(AI.lookTime + 1);
    expect(s.enemy.ai!.activity).toBe('investigate');
    // Stops short to watch (a shot), creeps in, looks around: longer than footsteps take.
    s.run(40);
    // Got near where the shot came from, looked around, and went back to guarding.
    expect(s.enemy.ai!.awareness).toBe('unaware');
    expect(s.enemy.ai!.activity).toBe('guard');
  });

  it('goes to check footsteps that keep on, rather than look afresh at each', () => {
    // Sprinting back and forth 16 m off behind a wall, heard all the while.
    const s = setup(-12, 16, { boxes: [aabb(-60, 0, 9.8, 60, 4, 10.2)], half: 80 });
    for (let leg = 0; leg < 2; leg++)
      s.run(2, input({ moveY: 1, sprint: true, yaw: leg ? Math.PI / 2 : -Math.PI / 2 }));
    expect(s.enemy.ai!.awareness).toBe('suspicious');
    expect(s.enemy.ai!.activity).toBe('investigate');
  });

  it('sends only the nearest two to check a shot; the rest look and stay', () => {
    const s = setup(0, 40, { half: 80 });
    // Spawned furthest first, so the nearer ones take the furthest one's place.
    const far = spawnEnemy(s.state, s.world, 8, 0, -24, 0);
    const mid = spawnEnemy(s.state, s.world, -5, 0, -16, 0);
    const near = spawnEnemy(s.state, s.world, 5, 0, -8, 0);
    shootUp(s);
    for (const e of [s.enemy, near, mid, far]) expect(e.ai!.awareness).toBe('suspicious');
    expect(s.enemy.ai!.investigate).toBe(true);
    expect(near.ai!.investigate).toBe(true);
    expect(mid.ai!.investigate).toBe(false);
    expect(far.ai!.investigate).toBe(false);
  });

  it('stops short of a shot to watch where it came from, then creeps in', () => {
    // A wall at z = 18 with a 3 m doorway facing the enemy; the shot comes from beyond it.
    const boxes = [aabb(-30, 0, 18, -1.5, 3, 18.4), aabb(1.5, 0, 18, 30, 3, 18.4)];
    const s = setup(0, 25, { boxes });
    shootUp(s);
    expect(s.enemy.ai!.investigate).toBe(true);
    // The shooter moves off out of sight, behind the wall.
    s.player.x = 20;
    s.player.z = 30;
    for (let t = 0; t < 15 * TICK_RATE && s.enemy.ai!.activity !== 'watch'; t++)
      s.run(1 / TICK_RATE);
    expect(s.enemy.ai!.activity).toBe('watch');
    // Short of the doorway, looking through it, aimed.
    expect(s.enemy.z).toBeLessThan(18);
    expect(s.enemy.ai!.input.aim).toBe(true);
    s.run(AI.watchTime + 0.5);
    expect(s.enemy.ai!.activity).toBe('creep');
    s.run(20);
    expect(s.enemy.z).toBeGreaterThan(18);
  });
});

describe('grenades', () => {
  /** A grenade lying at (x, z) thrown by the player, going off in `fuse` seconds. */
  function drop(s: Setup, x: number, z: number, fuse: number): void {
    s.state.grenades.push({
      id: s.state.nextId++,
      item: 'grenade',
      by: s.player.id,
      x,
      y: 0.06,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      fuse,
      resting: true,
    });
  }

  it('runs out of the blast of a grenade it can see, and lives', () => {
    const s = setup(0, 100, { half: 120 });
    drop(s, 0, -2, 3);
    s.run(1);
    expect(s.enemy.ai!.flee).toBeTruthy();
    s.run(2.2);
    // Outside the test grenade's 7 m radius before it went off, and unhurt.
    expect(s.state.grenades).toHaveLength(0);
    expect(Math.hypot(s.enemy.x, s.enemy.z + 2)).toBeGreaterThan(7);
    expect(s.enemy.health.dead).toBe(false);
    expect(s.enemy.ai!.flee).toBeFalsy();
  });

  it('runs again when the grenade rolls up to where it was running', () => {
    const s = setup(0, 100, { half: 120 });
    drop(s, 0, -2, 4);
    s.run(1);
    const f = s.enemy.ai!.flee!;
    expect(f).toBeTruthy();
    // It bounced on to where it was headed.
    const g = s.state.grenades[0]!;
    g.x = f.x;
    g.z = f.z;
    s.run(3.2);
    expect(s.state.grenades).toHaveLength(0);
    expect(Math.hypot(s.enemy.x - g.x, s.enemy.z - g.z)).toBeGreaterThan(7);
    expect(s.enemy.health.dead).toBe(false);
  });

  it("doesn't run from a smoke grenade", () => {
    for (const item of ['smoke']) {
      const s = setup(0, 100, { half: 120 });
      drop(s, 0, -2, 3);
      s.state.grenades[0]!.item = item;
      s.run(1);
      expect(s.enemy.ai!.flee ?? null).toBe(null);
    }
  });

  it("doesn't run from one behind a wall", () => {
    const s = setup(0, 100, { half: 120, boxes: [aabb(-5, 0, -2, 5, 3, -1.6)] });
    drop(s, 0, -4, 3);
    s.run(1);
    expect(s.enemy.ai!.flee).toBeFalsy();
  });

  it('goes to look at one within reach; from across the map it only turns to look', () => {
    // A hearing scale of 0.6 brings the reach down with it.
    const reach = AI.blastReach * 0.6;
    for (const [z, goes] of [
      [reach - 10, true],
      [reach + 10, false],
    ] as const) {
      const s = setup(0, reach + 25, { half: 180 });
      s.state.hearingScale = 0.6;
      drop(s, 0, z, 0.01);
      s.run(1 / TICK_RATE);
      expect(s.enemy.ai!.awareness).toBe('suspicious');
      expect(s.enemy.ai!.investigate).toBe(goes);
    }
  });

  it('already checking something, is not turned toward one out of reach', () => {
    const s = setup(0, 170, { half: 180 });
    s.state.hearingScale = 0.6;
    drop(s, 60, 0, 0.01);
    s.run(1 / TICK_RATE);
    const { focusX, focusZ } = s.enemy.ai!;
    expect(s.enemy.ai!.investigate).toBe(true);
    drop(s, 0, AI.blastReach * 0.6 + 10, 0.01);
    s.run(1 / TICK_RATE);
    expect(s.enemy.ai!.investigate).toBe(true);
    expect([s.enemy.ai!.focusX, s.enemy.ai!.focusZ]).toEqual([focusX, focusZ]);
  });

  it('sends only the nearest two to look at one going off', () => {
    const s = setup(0, 200, { half: 220 });
    const others = [20, 40, 60].map((x) => spawnEnemy(s.state, s.world, x, 0, 0, 0));
    drop(s, 0, 150, 0.01);
    s.run(1 / TICK_RATE);
    const going = [s.enemy, ...others].map((e) => e.ai!.investigate);
    expect(going).toEqual([true, true, false, false]);
  });

  it('counts a scav group as one of the two, and a further group stays with all its men', () => {
    const s = setup(0, 200, { half: 220 });
    // The furthest first, so nearer groups take its place.
    const group = (z: number) => {
      const men = [0, 2].map((x) => spawnEnemy(s.state, s.world, x, 0, z, 0));
      men.forEach((m, k) => joinSquad(m, men[0]!.id, k));
      return men;
    };
    const [far, mid, near] = [group(20), group(60), group(100)];
    drop(s, 0, 150, 0.01);
    s.run(1 / TICK_RATE);
    const going = (men: Character[]) => men.map((e) => e.ai!.investigate);
    expect(going([s.enemy])).toEqual([false]);
    expect(going(far!)).toEqual([false, false]);
    expect(going(mid!)).toEqual([true, true]);
    expect(going(near!)).toEqual([true, true]);
  });

  it("a PMC squad isn't held to the scavs' two, nor counted among them", () => {
    const s = setup(0, 200, { half: 220 });
    const pmcs = [100, 102].map((x) =>
      spawnEnemy(s.state, s.world, x, 0, 100, 0, { faction: 'pmc' }),
    );
    pmcs.forEach((m, k) => joinSquad(m, pmcs[0]!.id, k));
    const other = spawnEnemy(s.state, s.world, 20, 0, 0, 0);
    drop(s, 0, 150, 0.01);
    s.run(1 / TICK_RATE);
    expect([s.enemy, other, ...pmcs].map((e) => e.ai!.investigate)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});

describe('enemy behavior', () => {
  it('walks its patrol, standing at stops and walking through the rest', () => {
    // In along x = 0, then back and forth between two stops by way of (15, 15). The
    // straight way between the stops is along z = 10, so going near (15, 15) shows the
    // route follows the points.
    const patrol: PatrolDef = {
      points: [via(0, 10), stop(10, 10, 1), via(15, 15), stop(20, 10, 1)],
      repeatFrom: 1,
      loop: false,
    };
    // The player is out of sight range.
    const s = setup(-58, 58, { patrol });
    const visited: number[] = [];
    let waitedAtVia = false;
    let nearBend = false;
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      const ai = s.enemy.ai!;
      if (visited.at(-1) !== ai.patrolIndex) visited.push(ai.patrolIndex);
      if (ai.activity === 'wait' && ai.patrolWaits[ai.patrolIndex] === 0) waitedAtVia = true;
      if (Math.hypot(s.enemy.x - 15, s.enemy.z - 15) < 1.5) nearBend = true;
    }
    expect(visited.slice(0, 7)).toEqual([0, 1, 2, 3, 2, 1, 2]);
    expect(waitedAtVia).toBe(false);
    expect(nearBend).toBe(true);
  });

  it("goes to a random spot within a stop's radius on each visit", () => {
    const patrol: PatrolDef = {
      points: [stop(0, 0, 0.5, 3), stop(12, 0, 0.5, 3)],
      repeatFrom: 0,
      loop: true,
    };
    const s = setup(-58, 58, { patrol });
    const spots: number[][] = [];
    for (let t = 0; t < 60 * TICK_RATE; t++) {
      const was = s.enemy.ai!.activity;
      s.run(1 / TICK_RATE);
      if (was !== 'wait' && s.enemy.ai!.activity === 'wait' && s.enemy.ai!.patrolIndex === 1)
        spots.push([s.enemy.x, s.enemy.z]);
    }
    expect(spots.length).toBeGreaterThan(2);
    for (const [x, z] of spots) expect(Math.hypot(x! - 12, z!)).toBeLessThan(3 + AI.arrive + 0.5);
    expect(
      new Set(spots.map(([x, z]) => `${x!.toFixed(1)},${z!.toFixed(1)}`)).size,
    ).toBeGreaterThan(1);
  });

  it('spawns at a random clear spot within the spawn radius', () => {
    // A crate right on the spawn point.
    const world = makeWorld([aabb(-1, 0, -1, 1, 1.2, 1)]);
    const spots = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const e = spawnEnemy(createState(seed), world, 0, 0, 0, 0, { radius: 4 });
      expect(Math.hypot(e.x, e.z)).toBeLessThanOrEqual(4);
      // Not in or on the crate.
      expect(Math.max(Math.abs(e.x), Math.abs(e.z))).toBeGreaterThan(1 + MOVEMENT.radius - 1e-6);
      expect(e.ai!.homeX).toBe(e.x);
      spots.add(`${e.x.toFixed(2)},${e.z.toFixed(2)}`);
    }
    expect(spots.size).toBeGreaterThan(10);
  });

  it('climbs a ladder to a stop up on a platform, and back down it (2026-12-08)', () => {
    // A 3 m platform at x 8..14 with only a ladder up its west face; the patrol goes from
    // the ground at the origin to a stop on the platform and back.
    const patrol: PatrolDef = {
      points: [{ x: 11, y: 3, z: -6, wait: 1, radius: 0 }, stop(0, 0, 1)],
      repeatFrom: 0,
      loop: true,
    };
    const s = setup(-58, 58, {
      patrol,
      boxes: [aabb(8, 0, -9, 14, 3, -3)],
      ladders: [{ x: 8, z: -6, yaw: -Math.PI / 2, halfWidth: 0.3, bottom: 0, top: 3, ai: true }],
    });
    let climbed = false;
    let wasUp = false;
    let backDown = false;
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      if (s.enemy.mode === 'ladder') climbed = true;
      if (s.enemy.y > 2.9 && s.enemy.x > 8.3) wasUp = true;
      if (wasUp && s.enemy.y < 0.1 && Math.hypot(s.enemy.x, s.enemy.z) < 1.5) backDown = true;
    }
    expect(climbed).toBe(true);
    expect(wasUp).toBe(true);
    expect(backDown).toBe(true);
    expect(s.enemy.health.dead).toBe(false);
  });

  it('goes round a wall to investigate', () => {
    // A wall between the enemy and the noise, with a way round at x > 8.
    const boxes = [aabb(-30, 0, 5, 8, 3, 5.4)];
    const s = setup(0, 30, { boxes });
    shootUp(s);
    expect(s.enemy.ai!.investigate).toBe(true);
    s.player.x = 50;
    s.run(15);
    // It went round the end of the wall and reached the spot (with some error).
    expect(s.enemy.z).toBeGreaterThan(10);
  });

  it('closes in when alert, then searches and gives up after losing you', () => {
    // Unarmed, and always pushes rather than holding the angle.
    const s = setup(0, -30, { half: 80, skill: { holdChance: 0 } });
    s.run(7);
    expect(s.enemy.ai!.awareness).toBe('alert');
    expect(s.enemy.z).toBeLessThan(-5);
    // Vanish behind it: for a moment it still knows where you went...
    s.player.x = 55;
    s.player.z = 55;
    s.run(AI.intuition + 0.5);
    expect(s.enemy.ai!.focusX).toBeCloseTo(55);
    // ...but not once you've moved on, out of sight range.
    s.player.x = 75;
    s.player.z = -75;
    s.run(AI.loseTrack);
    expect(s.enemy.ai!.awareness).toBe('searching');
    expect(s.enemy.ai!.focusX).toBeCloseTo(55);
    s.run(60);
    expect(s.enemy.ai!.awareness).toBe('unaware');
  });

  it('forgets a target that died, and resets to its spawn', () => {
    const s = setup(0, -10);
    s.run(2);
    expect(s.enemy.ai!.awareness).toBe('alert');
    s.player.health.dead = true;
    s.run(0.2);
    expect(s.enemy.ai!.awareness).toBe('unaware');
    s.enemy.x = 20;
    resetEnemy(s.enemy, s.world);
    expect(s.enemy.x).toBe(0);
    expect(s.enemy.ai!.activity).toBe('guard');
  });

  it("guards where it is when it can't get back to its spot, rather than planning every tick", () => {
    // Its spot is inside a block it can't stand in (AI rework session 5: a scav on
    // Northpoint planned the same long way home every tick, 5 ms a tick).
    const s = setup(0, 50, { boxes: [aabb(8, 0, -2, 12, 3, 2)] });
    const ai = s.enemy.ai!;
    ai.homeX = 10;
    ai.homeZ = 0;
    s.run(2);
    expect(ai.activity).toBe('guard');
    expect(Math.hypot(ai.homeX - s.enemy.x, ai.homeZ - s.enemy.z)).toBeLessThan(1.5);
    let planned = 0;
    for (let i = 0; i < TICK_RATE; i++) {
      s.run(1 / TICK_RATE);
      if (ai.hasGoal) planned++;
    }
    expect(planned).toBe(0);
  });

  it('pushes bodies apart', () => {
    const s = setup(0.2, 0);
    s.run(1 / TICK_RATE);
    expect(Math.hypot(s.player.x - s.enemy.x, s.player.z - s.enemy.z)).toBeCloseTo(
      MOVEMENT.radius * 2,
    );
  });

  it('carries on identically after a JSON save and restore', () => {
    const a = setup(0, 20);
    shootUp(a);
    a.run(2);
    const b = { ...a, state: JSON.parse(JSON.stringify(a.state)) as SimState };
    const walk = input({ moveX: 1 });
    for (let i = 0; i < TICK_RATE * 5; i++) {
      step(a.state, a.world, TEST_ITEMS, { [a.player.id]: walk }, a.nav);
      step(b.state, b.world, TEST_ITEMS, { [a.player.id]: walk }, a.nav);
    }
    expect(b.state).toEqual(a.state);
  });
});

/** Gives the enemy the test rifle, and the player so much health that it never dies. */
function arm(s: Setup, c: Character = s.enemy): void {
  giveWeapon(c, TEST_ITEMS, 'rifle', [], 'round');
  stow(c, TEST_ITEMS, { item: 'round', count: 300 });
  s.player.health.hp.fill(1e6);
}

/** Whether a line from the player's standing eye to (x, y, z) is blocked. */
function hiddenFromPlayer(s: Setup, x: number, y: number, z: number): boolean {
  const oy = s.player.y + MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const dx = x - s.player.x;
  const dy = y - oy;
  const dz = z - s.player.z;
  const d = Math.hypot(dx, dy, dz);
  return s.world.raycast(s.player.x, oy, s.player.z, dx / d, dy / d, dz / d, d) < Infinity;
}

describe('topping up', () => {
  it('calm, it tops its gun up, taking nothing it carries (ID-10)', () => {
    const go = (spare: number) => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(5);
      const c = spawnEnemy(state, world, 0, 0, 0, 0);
      giveWeapon(c, TEST_ITEMS, 'rifle', [], 'round');
      if (spare) stow(c, TEST_ITEMS, createItem(TEST_ITEMS, 'round', spare));
      heldWeapon(c)!.mag = 7;
      for (let i = 0; i < 4 * TICK_RATE; i++) step(state, world, TEST_ITEMS, {}, nav);
      return [heldWeapon(c)!.mag, carriedAmmo(c, 'round')];
    };
    // Its reloads never run out (features/reloading.md → Enemies): what it carries is loot.
    expect(go(100)).toEqual([30, 100]);
    expect(go(0)).toEqual([30, 0]);
  });
});

describe('getting unstuck', () => {
  it('steps down off a tabletop the nav grid has no way down from, even with nowhere to go', () => {
    // A table 0.77 m high: its top is an island of the grid; the floor all round is real.
    // A guard standing on it (as a PMC got up onto a dining table on Northpoint and,
    // finding no stop it could reach from there, stood on it to the end of the raid).
    const world = makeWorld([aabb(-0.85, 0, -0.45, 0.85, 0.77, 0.45)]);
    const nav = new NavGrid(world);
    const state = createState(3);
    const c = spawnEnemy(state, world, 0, 0.77, 0, 0);
    expect(c.y).toBeCloseTo(0.77, 1);
    for (let i = 0; i < 3 * TICK_RATE; i++) step(state, world, TEST_ITEMS, {}, nav);
    expect(c.y).toBeLessThan(0.1);
    // And stays down, guarding where it got to.
    for (let i = 0; i < 5 * TICK_RATE; i++) step(state, world, TEST_ITEMS, {}, nav);
    expect(c.y).toBeLessThan(0.1);
  });
});

describe('enemy combat', () => {
  it('reacts before its first shot, then hits you', () => {
    const s = setup(0, -15);
    arm(s);
    let alertAt = -1;
    let firstShot = -1;
    let hits = 0;
    for (let t = 0; t < 20 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      if (alertAt < 0 && s.enemy.ai!.awareness === 'alert') alertAt = t;
      for (const e of s.state.events) {
        if (e.type === 'shot' && e.by === s.enemy.id && firstShot < 0) firstShot = t;
        if (e.type === 'damage' && e.target === s.player.id) hits++;
      }
    }
    expect(alertAt).toBeGreaterThanOrEqual(0);
    expect((firstShot - alertAt) / TICK_RATE).toBeGreaterThanOrEqual(DEFAULT_SKILL.reaction - 0.05);
    // Its aim wanders smoothly, so hits come in runs: judged over a while, not the first bursts.
    expect(hits).toBeGreaterThan(10);
  });

  it('shoots at what shows of you round a corner, not through the wall', () => {
    const boxes = [aabb(0.55, 0, -9.6, 5, 3, -9.4)];
    const s = setup(0.8, -10, { boxes });
    arm(s);
    const zones: number[] = [];
    for (let t = 0; t < 8 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE, input({ lean: -1 }));
      for (const e of s.state.events)
        if (e.type === 'damage' && e.target === s.player.id) zones.push(e.zone);
    }
    // The head, the shoulder (top of the chest) and the arm on that side stick out; the
    // legs stay behind the wall.
    expect(zones).toContain(HEAD);
    expect(
      zones.every((z) => z !== LEFT_LEG && z !== RIGHT_LEG),
      zones.join(),
    ).toBe(true);
  });

  it('is alarmed and flinches when knifed from behind, as when shot', () => {
    const s = setup(0, 1);
    arm(s);
    s.run(0.5, input({ draw: 'knife' }));
    expect(s.enemy.ai!.awareness).toBe('unaware');
    const aimError = s.enemy.ai!.aimError;
    // Down at its back from 1 m.
    s.run(1 / TICK_RATE, input({ draw: 'knife', fire: true, pitch: -0.3 }));
    expect(s.enemy.health.hp[CHEST]).toBeLessThan(85);
    expect(s.enemy.ai!.awareness).toBe('alert');
    expect(s.enemy.ai!.target).toBe(s.player.id);
    expect(s.enemy.ai!.aimError).toBeGreaterThan(aimError);
  });

  /** The player hits it with a round, as from a gun: it knows straight away. */
  function hitEnemy({ state, world, nav, enemy, player }: Setup): void {
    state.events.length = 0;
    shootCharacter(state, TEST_ITEMS, enemy, STOMACH, ammoDef(TEST_ITEMS, 'round'), player.id);
    updateAi(state, world, TEST_ITEMS, nav);
  }

  /** Fighting the player at 15 m, its aim held low and to one side; then hit, or not. */
  function hitWhileAimingLow(hit: boolean) {
    const s = setup(0, -15);
    arm(s);
    s.enemy.health.hp.fill(1e6);
    s.player.health.hp.fill(1e6);
    for (let t = 0; t < 10 * TICK_RATE && !s.enemy.ai!.seesTarget; t++) s.run(1 / TICK_RATE);
    s.run(DEFAULT_SKILL.reaction - 0.1);
    const ai = s.enemy.ai!;
    ai.aimOx = ai.aimGx = -0.75;
    ai.aimOy = ai.aimGy = -1;
    ai.aimNext = s.state.tick + TICK_RATE;
    ai.reaction = 0;
    ai.burst = ai.pause = 0;
    s.run(1 / TICK_RATE);
    const before = { pitch: s.enemy.pitch, error: ai.aimError };
    if (hit) hitEnemy(s);
    return { s, ai, before };
  }

  it('hit, its aim stays where it was until its next correction, never jumping up you', () => {
    const { s, ai, before } = hitWhileAimingLow(true);
    expect(ai.aimError).toBeGreaterThan(before.error + 2 * DEG);
    let most = -Infinity;
    for (let t = 0; t < 5; t++) {
      s.run(1 / TICK_RATE);
      most = Math.max(most, s.enemy.pitch - before.pitch);
    }
    expect(most).toBeLessThan(0.5 * DEG);
  });

  it('hit, it holds its fire a moment, but hits one after another never keep it from firing', () => {
    const firstShot = (every: number) => {
      const { s } = hitWhileAimingLow(true);
      for (let t = 1; t < 3 * TICK_RATE; t++) {
        s.run(1 / TICK_RATE);
        if (s.state.events.some((e) => e.type === 'shot' && e.by === s.enemy.id)) return t;
        if (t % every === 0) hitEnemy(s);
      }
      return Infinity;
    };
    const delay = AI.flinchDelay * TICK_RATE;
    expect(firstShot(Infinity)).toBeGreaterThanOrEqual(delay);
    // Every 0.1 s, as from an automatic.
    expect(firstShot(3)).toBeLessThan(delay + TICK_RATE);
  });

  it('hit again and again, its aim gets only so far off', () => {
    const { s, ai } = hitWhileAimingLow(false);
    const most = (DEFAULT_SKILL.aimError + AI.flinchMost) * DEG;
    for (let i = 0; i < 10; i++) hitEnemy(s);
    expect(ai.aimError).toBeGreaterThan(most - 0.5 * DEG);
    expect(ai.aimError).toBeLessThanOrEqual(most);
  });

  it('a shell’s pellets, or a blast’s zones, are one hit to its aim, not one each', () => {
    const { s, ai, before } = hitWhileAimingLow(false);
    s.state.events.length = 0;
    for (let i = 0; i < 8; i++)
      shootCharacter(
        s.state,
        TEST_ITEMS,
        s.enemy,
        STOMACH,
        ammoDef(TEST_ITEMS, 'round'),
        s.player.id,
      );
    updateAi(s.state, s.world, TEST_ITEMS, s.nav);
    expect(ai.aimError).toBeGreaterThan(before.error + (AI.hitFlinch - 1) * DEG);
    expect(ai.aimError).toBeLessThan(before.error + (AI.hitFlinch + 0.5) * DEG);
  });

  /** Fighting the player at 14 m, and another player with a rifle at (x, z). */
  function twoPlayers(x: number, z: number) {
    const s = setup(0, -14);
    arm(s);
    const other = spawnCharacter(s.state, s.world, x, z);
    giveWeapon(s.player, TEST_ITEMS, 'rifle', [], 'round');
    giveWeapon(other, TEST_ITEMS, 'rifle', [], 'round');
    for (const e of [s.enemy, s.player, other]) e.health.hp.fill(1e6);
    other.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: true,
      infiniteConsumables: false,
    };
    s.run(3);
    expect(s.enemy.ai!.target).toBe(s.player.id);
    expect(s.enemy.ai!.seesTarget).toBe(true);
    other.admin.peaceful = false;
    return { s, other };
  }

  it('stays on who it sees while two of them shoot, not swinging round at every shot', () => {
    const { s, other } = twoPlayers(6, -14);
    const ai = s.enemy.ai!;
    for (let t = 0; t < 4 * TICK_RATE; t++) {
      // Each firing in turn, over its head.
      const up = (fire: boolean) => input({ pitch: 1.4, fire });
      heldWeapon(s.player)!.mag = heldWeapon(other)!.mag = 30;
      step(
        s.state,
        s.world,
        TEST_ITEMS,
        { [s.player.id]: up(t % 16 < 4), [other.id]: up(t % 16 >= 8 && t % 16 < 12) },
        s.nav,
      );
      expect(ai.target).toBe(s.player.id);
    }
  });

  it('in cover from one, is not turned to another by each shot until it has lost the first', () => {
    const turned = (unseen: number) => {
      const { s, other } = twoPlayers(6, -14);
      const ai = s.enemy.ai!;
      ai.seesTarget = false;
      ai.unseen = unseen;
      // Between its looks, so only what it hears counts.
      while ((s.state.tick + s.enemy.id) % AI.perceiveEvery === 0) s.state.tick++;
      s.state.events.length = 0;
      shootCharacter(s.state, TEST_ITEMS, s.enemy, STOMACH, ammoDef(TEST_ITEMS, 'round'), other.id);
      updateAi(s.state, s.world, TEST_ITEMS, s.nav);
      return ai.target === other.id;
    };
    expect(turned(1)).toBe(false);
    expect(turned(AI.turnAfter + 0.1)).toBe(true);
  });

  it('seen in its cover, it keeps off that cover rather than go straight back to it', () => {
    const { s } = twoPlayers(6, -14);
    const ai = s.enemy.ai!;
    ai.activity = 'cover';
    ai.coverX = s.enemy.x;
    ai.coverZ = s.enemy.z;
    ai.coverLow = false;
    ai.timer = 5;
    ai.exposed = AI.settleInCover + 0.1;
    ai.burnTill = undefined;
    while ((s.state.tick + s.enemy.id) % AI.perceiveEvery === 0) s.state.tick++;
    s.state.events.length = 0;
    updateAi(s.state, s.world, TEST_ITEMS, s.nav);
    expect(ai.activity).toBe('engage');
    expect(ai.burnTill).toBeGreaterThan(s.state.tick);
    expect(ai.burnX).toBe(ai.coverX);
  });

  it('hit by someone plainly nearer it turns on them, its aim and reaction fresh', () => {
    const hitBy = (x: number, z: number) => {
      const { s, other } = twoPlayers(x, z);
      const ai = s.enemy.ai!;
      ai.reaction = -1;
      s.state.events.length = 0;
      shootCharacter(s.state, TEST_ITEMS, s.enemy, STOMACH, ammoDef(TEST_ITEMS, 'round'), other.id);
      updateAi(s.state, s.world, TEST_ITEMS, s.nav);
      return { ai, turned: ai.target === other.id };
    };
    expect(hitBy(6, -14).turned).toBe(false);
    const near = hitBy(5, -5);
    expect(near.turned).toBe(true);
    expect(near.ai.reaction).toBeGreaterThan(DEFAULT_SKILL.reaction - 0.1);
    expect(near.ai.aimError).toBeGreaterThan((DEFAULT_SKILL.aimError - 0.5) * DEG);
  });

  it('far off, aims at the chest that shows over a wall, not at the head', () => {
    // 1.25 m of wall: the middle of the chest is behind it, the upper chest isn't.
    const s = setup(0, -25, { boxes: [aabb(-3, 0, -24.15, 3, 1.25, -23.85)] });
    arm(s);
    s.player.health.hp.fill(1e6);
    let sum = 0;
    let n = 0;
    for (let t = 0; t < 12 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      const ai = s.enemy.ai!;
      if (ai.awareness !== 'alert') continue;
      // Held there fighting, unsure of its shot, so it aims as low as it goes.
      s.enemy.x = s.enemy.z = 0;
      ai.activity = 'engage';
      ai.exposed = 0;
      ai.aimError = 3 * DEG;
      if (!ai.seesTarget || t < 5 * TICK_RATE) continue;
      sum +=
        MOVEMENT.standHeight -
        MOVEMENT.eyeBelowTop +
        Math.tan(s.enemy.pitch + s.enemy.recoilPitch) * 25;
      n++;
    }
    expect(n).toBeGreaterThan(TICK_RATE);
    // The head is drawn from about 1.5 m up; it aimed at 1.65 m.
    expect(sum / n).toBeLessThan(1.45);
  });

  it('never runs dry, and its reloads leave what it carries for its loot (ID-10)', () => {
    const s = setup(0, -15);
    giveWeapon(s.enemy, TEST_ITEMS, 'rifle', [], 'round');
    stow(s.enemy, TEST_ITEMS, { item: 'round', count: 40 });
    s.player.health.hp.fill(1e6);
    let shots = 0;
    for (let t = 0; t < 30 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      for (const e of s.state.events) if (e.type === 'shot' && e.by === s.enemy.id) shots++;
    }
    // More than the 30 loaded and 40 carried, and the 40 still there.
    expect(shots).toBeGreaterThan(70);
    expect(carriedAmmo(s.enemy, 'round')).toBe(40);
  });

  it('settles its aim while watching, and less so on a target on the move', () => {
    const still = setup(0, -20);
    arm(still);
    still.run(7);
    expect(still.enemy.ai!.aimError).toBeLessThan((DEFAULT_SKILL.aimSettled + 1.2) * DEG);
    const moving = setup(0, -20);
    arm(moving);
    // Sprinting across its view, round and round.
    moving.run(7, input({ moveY: 1, yaw: Math.PI / 2, sprint: true }));
    expect(moving.enemy.ai!.aimError).toBeGreaterThan(still.enemy.ai!.aimError);
  });

  it("doesn't shoot through another enemy", () => {
    const s = setup(0, -20);
    arm(s);
    // An unarmed enemy right in the line of fire, facing away so it stays put.
    const ally = spawnEnemy(s.state, s.world, 0, 0, -6, Math.PI);
    let allyHit = false;
    let fired = false;
    for (let t = 0; t < 4 * TICK_RATE; t++) {
      // Hold everyone still, so the ally stays in the way.
      ally.x = 0;
      ally.z = -6;
      s.enemy.x = s.enemy.z = 0;
      s.run(1 / TICK_RATE);
      for (const e of s.state.events) {
        if (e.type === 'damage' && e.target === ally.id) allyHit = true;
        if (e.type === 'shot' && e.by === s.enemy.id) fired = true;
      }
    }
    expect(s.enemy.ai!.awareness).toBe('alert');
    expect(allyHit).toBe(false);
    expect(fired).toBe(false);
  });

  it('takes cover after a while in the open, then peeks out again', () => {
    // Crates to hide behind: low enough to shoot over standing.
    const boxes = [aabb(3, 0, -2.5, 5, 1.2, -1.5), aabb(-5, 0, -2.5, -3, 1.2, -1.5)];
    const s = setup(0, -20, { boxes });
    arm(s);
    let covered = false;
    let peeked = false;
    for (let t = 0; t < 20 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      const ai = s.enemy.ai!;
      if (ai.activity === 'cover' && s.enemy.height < MOVEMENT.crouchHeight + 0.05) {
        covered = true;
        const eye = s.enemy.y + s.enemy.height - MOVEMENT.eyeBelowTop;
        expect(hiddenFromPlayer(s, s.enemy.x, eye, s.enemy.z)).toBe(true);
      }
      if (covered && ai.activity === 'engage') peeked = true;
    }
    expect(covered).toBe(true);
    expect(peeked).toBe(true);
  });

  it('ducks into cover when hit', () => {
    const boxes = [aabb(2, 0, -2.5, 6, 1.2, -1.5)];
    const s = setup(0, -20, { boxes });
    arm(s);
    s.run(3);
    expect(s.enemy.ai!.activity).toBe('engage');
    // The player shoots it in the arm.
    s.state.events.length = 0;
    s.enemy.ai!.hurt = true;
    s.run(0.2);
    expect(['takeCover', 'cover']).toContain(s.enemy.ai!.activity);
  });

  it("joins an ally's fight: alert close by, else walks to the shots", () => {
    // The ally fights the player. Close by, in the open: alert to the player at once.
    const close = setup(0, -15);
    arm(close);
    const near = spawnEnemy(close.state, close.world, 0, 0, 8, Math.PI);
    close.run(4);
    expect(near.ai!.awareness).toBe('alert');
    expect(near.ai!.target).toBe(close.player.id);

    // Further, behind a wall: the shots are muffled, so it walks over to where they came
    // from, not to the player.
    const s = setup(0, -15, { boxes: [aabb(-30, 0, 9, 30, 3, 9.4)] });
    arm(s);
    const other = spawnEnemy(s.state, s.world, 0, 0, 20, 0);
    let focus = Infinity;
    for (let t = 0; t < 4 * TICK_RATE && focus === Infinity; t++) {
      s.run(1 / TICK_RATE);
      const ai = other.ai!;
      if (ai.awareness === 'suspicious')
        focus = Math.hypot(ai.focusX - s.enemy.x, ai.focusZ - s.enemy.z);
    }
    expect(other.ai!.investigate).toBe(true);
    expect(focus).toBeLessThan(3);
  });

  it("holds a way up to a target it can't reach, then gives up", () => {
    // A tall block with no way up. The player is seen at its edge, then steps back to
    // the middle, out of sight from below.
    const boxes = [aabb(-8, 0, -32, 8, 8, -16)];
    const s = setup(0, -10, { boxes, half: 80 });
    arm(s);
    s.player.x = 0;
    s.player.z = -16.5;
    s.player.y = 8;
    s.run(3);
    expect(s.enemy.ai!.awareness).toBe('alert');
    expect(s.enemy.ai!.reachable).toBe(false);
    s.player.z = -24;
    let held = false;
    let loitered = false;
    for (let t = 0; t < 35 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      const ai = s.enemy.ai!;
      if (ai.activity === 'hold' && Math.hypot(s.enemy.x - ai.coverX, s.enemy.z - ai.coverZ) < 1.3)
        held = true;
      if (ai.activity === 'loiter') loitered = true;
    }
    expect(held).toBe(true);
    expect(loitered).toBe(true);
    // The way up it holds is by the block.
    const ai = s.enemy.ai!;
    expect(Math.abs(ai.wayX)).toBeLessThan(9.5);
    expect(ai.wayZ).toBeGreaterThan(-33.5);
    expect(ai.wayZ).toBeLessThan(-14.5);
    s.run(AI.giveUp);
    expect(ai.awareness).toBe('unaware');
  });

  it('carries on identically after a JSON save and restore mid-fight', () => {
    const boxes = [aabb(3, 0, -2.5, 5, 1.2, -1.5)];
    const a = setup(0, -20, { boxes });
    arm(a);
    a.run(4);
    const b = { ...a, state: JSON.parse(JSON.stringify(a.state)) as SimState };
    const walk = input({ moveX: 1 });
    for (let i = 0; i < TICK_RATE * 5; i++) {
      step(a.state, a.world, TEST_ITEMS, { [a.player.id]: walk }, a.nav);
      step(b.state, b.world, TEST_ITEMS, { [a.player.id]: walk }, a.nav);
    }
    expect(b.state).toEqual(a.state);
  });
});

describe("the tutorial's flags (TU-2)", () => {
  it('passive: never notices you in front of it, walking or shooting, until it is hit', () => {
    const s = setup(0, -6, { flags: { passive: true } });
    s.run(4, input({ moveX: 1 }));
    shootUp(s);
    s.run(2);
    expect(s.enemy.ai!.awareness).toBe('unaware');
    expect(s.enemy.ai!.notice).toBe(0);
    // Knifed: from then on it fights like any other.
    const k = setup(0, 1, { flags: { passive: true } });
    k.run(0.5, input({ draw: 'knife' }));
    k.run(1 / TICK_RATE, input({ draw: 'knife', fire: true, pitch: -0.3 }));
    expect(k.enemy.ai!.awareness).toBe('alert');
    expect(k.enemy.ai!.passive).toBeUndefined();
  });

  it('deaf: sees you, but not a shot behind it', () => {
    const behind = setup(0, 10, { flags: { deaf: true } });
    shootUp(behind);
    behind.run(1);
    expect(behind.enemy.ai!.awareness).toBe('unaware');
    const front = setup(0, -8, { flags: { deaf: true } });
    front.run(3);
    expect(front.enemy.ai!.awareness).toBe('alert');
  });

  it('harmless: its shots hit, felt in full (aim punch), but take no HP and start no bleed', () => {
    const s = setup(0, -12, { flags: { harmless: true } });
    giveWeapon(s.enemy, TEST_ITEMS, 'rifle', [], 'round');
    stow(s.enemy, TEST_ITEMS, { item: 'round', count: 300 });
    const hp = [...s.player.health.hp];
    let hits = 0;
    let punched = false;
    for (let t = 0; t < 10 * TICK_RATE; t++) {
      s.run(1 / TICK_RATE);
      for (const e of s.state.events)
        if (e.type === 'damage' && e.target === s.player.id && e.cause === 'shot') {
          hits++;
          expect(e.amount).toBe(0);
        }
      if (s.player.recoilPitch !== 0) punched = true;
    }
    expect(hits).toBeGreaterThan(5);
    expect(punched).toBe(true);
    expect(s.player.health.hp).toEqual(hp);
    expect(s.player.health.bleeding.includes(true)).toBe(false);
    expect(s.player.health.dead).toBe(false);
  });
});

describe('spawn clearance', () => {
  it('flags enemy spawns near a player spawn, or in sight of one', () => {
    // A wall hides the one at 65 m; the one at 68 m in the open is seen; 100 m is fine.
    const world = makeWorld([aabb(-5, 0, 30, 5, 4, 31)], 120);
    const at = (type: string, id: string, x: number, z: number) => ({ type, id, x, y: 0, z });
    const flagged = exposedSpawns(
      [
        at('playerSpawn', 'p', 0, 0),
        at('enemySpawn', 'close', 30, 0),
        at('enemySpawn', 'walled', 0, 65),
        at('enemySpawn', 'open', -68, 0),
        at('enemySpawn', 'far', 0, -100),
      ],
      world,
    );
    expect(flagged.map((f) => [f.enemy, f.seen])).toEqual([
      ['close', true],
      ['open', true],
    ]);
  });

  it("flags only what's in sight with a map's clearance of 0", () => {
    const world = makeWorld([aabb(-5, 0, 3, 5, 4, 4)], 120);
    const at = (type: string, id: string, x: number, z: number) => ({ type, id, x, y: 0, z });
    const flagged = exposedSpawns(
      [
        at('playerSpawn', 'p', 0, 0),
        at('enemySpawn', 'walled', 0, 8),
        at('enemySpawn', 'open', 10, 0),
      ],
      world,
      0,
    );
    expect(flagged.map((f) => f.enemy)).toEqual(['open']);
  });
});
