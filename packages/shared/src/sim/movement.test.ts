import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../tick';
import {
  CollisionWorld,
  type BoxDef,
  type LadderDef,
  type RampDef,
  PIT_DEPTH,
  type WorldDef,
} from '../world/collision-world';
import { HEAD, LEFT_LEG } from './health';
import { createCharacterHit, raycastCharacters } from './hit-zones';
import { MOVEMENT } from './movement';
import { LAYOUT_SPEEDS } from '../content/layouts';
import {
  createState,
  eyeHeight,
  eyeX,
  eyeZ,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimState,
} from './state';
import { step } from './step';

const R = MOVEMENT.radius;
const NO_ITEMS = new Map();

function flatTerrain(h = 0): WorldDef['terrain'] {
  return { minX: -50, minZ: -50, cellSize: 2, cols: 50, rows: 50, heights: Array(51 * 51).fill(h) };
}

function makeWorld(parts: Partial<WorldDef> = {}): CollisionWorld {
  return new CollisionWorld({
    terrain: flatTerrain(),
    boxes: [],
    ramps: [],
    ladders: [],
    ...parts,
  });
}

/** An axis-aligned box from its min and max corners. */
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
  c: Character;
  /** Runs ticks with the same input; returns the highest feet height seen. */
  run: (ticks: number, inp?: PlayerInput) => number;
}

/** Spawns on the highest surface at (x, z), or the highest below y. */
function setup(world: CollisionWorld, x = 0, z = 0, yaw = 0, y = Infinity): Setup {
  const state = createState(1);
  const c = spawnCharacter(state, world, x, z, yaw, y);
  const run = (ticks: number, inp = input({ yaw: c.yaw })): number => {
    let top = -Infinity;
    for (let i = 0; i < ticks; i++) {
      step(state, world, NO_ITEMS, { [c.id]: inp });
      top = Math.max(top, c.y);
    }
    return top;
  };
  return { state, world, c, run };
}

// yaw 0 faces −z.
const FORWARD = input({ moveY: 1 });
const BACK = input({ moveY: -1 });

describe('walking', () => {
  it("matches the layout board's walking-time rings", () => {
    expect(LAYOUT_SPEEDS).toEqual({ walk: MOVEMENT.walkSpeed, sprint: MOVEMENT.sprintSpeed });
  });


  it('walks, sprints and crouch-walks at their speeds', () => {
    for (const [inp, speed] of [
      [FORWARD, MOVEMENT.walkSpeed],
      [input({ moveY: 1, sprint: true }), MOVEMENT.sprintSpeed],
      [input({ moveY: 1, crouch: true }), MOVEMENT.crouchSpeed],
    ] as const) {
      const { c, run } = setup(makeWorld());
      // The first ticks of crouching are still at standing speed.
      run(TICK_RATE, inp);
      const z = c.z;
      run(TICK_RATE, inp);
      expect(z - c.z).toBeCloseTo(speed, 5);
      expect(c.x).toBeCloseTo(0);
      expect(c.mode).toBe('ground');
    }
  });

  it('sprints with aim held and no gun in hand (the knife and empty hands cannot aim)', () => {
    const { c, run } = setup(makeWorld());
    const inp = input({ moveY: 1, sprint: true, aim: true });
    run(TICK_RATE, inp);
    const z = c.z;
    run(TICK_RATE, inp);
    expect(z - c.z).toBeCloseTo(MOVEMENT.sprintSpeed, 5);
  });

  it('only sprints forwards, and clamps the stick to length 1', () => {
    const { c, run } = setup(makeWorld());
    run(TICK_RATE, input({ moveY: -1, sprint: true }));
    expect(c.z).toBeCloseTo(MOVEMENT.walkSpeed);
    const { c: d, run: runD } = setup(makeWorld());
    runD(TICK_RATE, input({ moveX: 1, moveY: 1 }));
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(MOVEMENT.walkSpeed);
  });

  it('turns with yaw', () => {
    const { c, run } = setup(makeWorld());
    // yaw −π/2 faces +x.
    run(TICK_RATE, input({ moveY: 1, yaw: -Math.PI / 2 }));
    expect(c.x).toBeCloseTo(MOVEMENT.walkSpeed);
    expect(c.z).toBeCloseTo(0);
  });

  it('stops at a wall and slides along it', () => {
    const world = makeWorld({ boxes: [aabb(-10, 0, -6, 10, 3, -5)] });
    const { c, run } = setup(world);
    run(TICK_RATE * 3, FORWARD);
    expect(c.z).toBeCloseTo(-5 + R);
    expect(c.vz).toBeCloseTo(0);
    // Pushing diagonally into it still moves along it.
    run(TICK_RATE * 2, input({ moveY: 1, moveX: 1 }));
    expect(c.z).toBeCloseTo(-5 + R);
    expect(c.x).toBeGreaterThan(2);
  });

  it('stays put and keeps its look with no input', () => {
    const { state, world, c } = setup(makeWorld(), 0, 0, 1.2);
    for (let i = 0; i < 10; i++) step(state, world, NO_ITEMS, {});
    expect([c.x, c.y, c.z, c.yaw]).toEqual([0, 0, 0, 1.2]);
  });

  it('ignores non-finite input', () => {
    const { c, run } = setup(makeWorld());
    run(5, input({ moveX: NaN, moveY: Infinity, yaw: NaN }));
    expect([c.x, c.z, c.yaw]).toEqual([0, 0, 0]);
  });
});

describe('steps, ledges and falling', () => {
  it('walks up onto a low step but not a high one', () => {
    const low = setup(makeWorld({ boxes: [aabb(-2, 0, -4, 2, 0.4, -3)] }));
    low.run(TICK_RATE * 2, FORWARD);
    expect(low.c.z).toBeLessThan(-4);
    const high = setup(makeWorld({ boxes: [aabb(-2, 0, -4, 2, 0.6, -3)] }));
    high.run(TICK_RATE * 2, FORWARD);
    expect(high.c.z).toBeCloseTo(-3 + R);
    expect(high.c.y).toBe(0);
  });

  it("won't step up into a ceiling standing, but will crouched", () => {
    // Off a chair's seat onto its back rail, under a ceiling at 2.5 m.
    const room = (): CollisionWorld =>
      makeWorld({
        boxes: [
          aabb(-5, 2.5, -5, 5, 2.7, 5),
          aabb(-1, 0, -1, 1, 0.5, 1),
          aabb(-1, 0, -2, 1, 0.86, -1),
        ],
      });
    const standing = setup(room(), 0, 0, 0, 1);
    standing.run(TICK_RATE, FORWARD);
    expect(standing.c.y).toBe(0.5);
    expect(standing.c.z).toBeGreaterThan(-1 - R);
    expect(Math.abs(standing.c.x)).toBeLessThan(1e-9);
    const crouched = setup(room(), 0, 0, 0, 1);
    crouched.run(TICK_RATE, input({ moveY: 1, crouch: true }));
    expect(crouched.c.y).toBe(0.86);
    expect(crouched.c.height).toBe(MOVEMENT.crouchHeight);
  });

  it('walks off a ledge, falls and lands', () => {
    const world = makeWorld({ boxes: [aabb(-5, 0, -5, 5, 3, 5)] });
    const { c, run } = setup(world);
    expect(c.y).toBe(3);
    run(1, FORWARD);
    expect(c.mode).toBe('ground');
    // 5 m to the edge, then the fall.
    run(TICK_RATE * 3, FORWARD);
    expect(c.mode).toBe('ground');
    expect(c.y).toBe(0);
    expect(c.z).toBeLessThan(-5 - R);
  });

  it('follows the ground down a small drop without falling', () => {
    const world = makeWorld({ boxes: [aabb(-5, 0, -2, 5, 0.3, 5)] });
    const { c, run } = setup(world);
    run(TICK_RATE * 2, FORWARD);
    expect(c.y).toBe(0);
    expect(c.mode).toBe('ground');
  });

  it("doesn't fall through a thin floor however fast", () => {
    const world = makeWorld({ boxes: [aabb(-5, 4.9, -5, 5, 5, 5)] });
    const { c, run } = setup(world, 0, 0, 0);
    c.y = 200;
    c.mode = 'air';
    run(TICK_RATE * 10);
    expect(c.y).toBeCloseTo(5);
    expect(c.mode).toBe('ground');
  });
});

describe('jumping', () => {
  it('jumps to jumpHeight and lands, once per press', () => {
    const { c, run } = setup(makeWorld());
    const top = run(TICK_RATE, input({ jump: true }));
    expect(top).toBeGreaterThan(MOVEMENT.jumpHeight - 0.05);
    expect(top).toBeLessThan(MOVEMENT.jumpHeight + 0.05);
    expect(c.mode).toBe('ground');
    // Still holding jump: no second jump.
    expect(run(TICK_RATE, input({ jump: true }))).toBe(0);
  });

  it('mantles onto a 1 m box from standing against it', () => {
    const world = makeWorld({ boxes: [aabb(-2, 0, -6, 2, 1, -3)] });
    const { c, run } = setup(world);
    run(TICK_RATE, FORWARD);
    expect(c.z).toBeCloseTo(-3 + R);
    run(TICK_RATE, input({ moveY: 1, jump: true }));
    expect(c.y).toBe(1);
    expect(c.mode).toBe('ground');
  });

  it('keeps sprint speed through a jump', () => {
    const { c, run } = setup(makeWorld());
    const sprint = input({ moveY: 1, sprint: true });
    run(TICK_RATE, sprint);
    run(5, { ...sprint, jump: true });
    expect(c.mode).toBe('air');
    expect(-c.vz).toBeCloseTo(MOVEMENT.sprintSpeed);
  });

  it("can't mantle a 1.3 m wall with a tap of jump", () => {
    const world = makeWorld({ boxes: [aabb(-2, 0, -6, 2, 1.3, -3)] });
    const { c, run } = setup(world);
    run(TICK_RATE / 2, FORWARD);
    run(1, input({ moveY: 1, jump: true }));
    run(TICK_RATE * 2, FORWARD);
    expect(c.y).toBe(0);
    expect(c.z).toBeCloseTo(-3 + R);
  });

  it('bumps its head on a low ceiling', () => {
    const world = makeWorld({ boxes: [aabb(-5, 2, -5, 5, 2.2, 5)] });
    const { run } = setup(world, 0, 0, 0, 1);
    expect(run(TICK_RATE, input({ jump: true }))).toBeCloseTo(2 - MOVEMENT.standHeight);
  });

  it('jumps against a wall under a roof flush with it', () => {
    // A shipping container turned 90° (the rounding matters), its roof flush with the
    // wall's outer face, and something to stand on pushed into the wall.
    const wall = { ...aabb(-4, 0, -0.1, 4, 2.6, 0.1), x: 0.1, yaw: Math.PI / 2 };
    const roof = { ...aabb(-4, 2.6, -1.5, 4, 2.8, 1.5), x: 1.5, yaw: Math.PI / 2 };
    const world = makeWorld({ boxes: [wall, roof, aabb(-1, 0, -0.4, 0.3, 0.75, 0.4)] });
    const { c, run } = setup(world, -0.3, 0, Math.PI / 2, 1);
    run(1, input({ yaw: c.yaw }));
    expect(c.y).toBe(0.75);
    expect(c.x).toBeCloseTo(-R);
    expect(run(TICK_RATE, input({ yaw: c.yaw, jump: true }))).toBeCloseTo(
      0.75 + MOVEMENT.jumpHeight,
    );
  });

  it.each([0, 30, 90, 135, 217])(
    'stays down walking into a wall with a floor flush with it, turned %d°',
    (deg) => {
      // A shipping container: its floor slab's edge flush with the wall's outer face.
      const yaw = (deg * Math.PI) / 180;
      const wall = { ...aabb(-4, 0, -0.1, 4, 2.6, 0.1), yaw };
      // Boxes turn about their own middles: the floor's is 1.4 m in from the wall's.
      const across = { x: Math.sin(yaw) * 1.4, z: Math.cos(yaw) * 1.4 };
      const floor = { ...aabb(-4, 0, -1.5, 4, 0.2, 1.5), ...across, yaw };
      const world = makeWorld({ boxes: [wall, floor] });
      // Starting a meter out from the wall's −z face, walking at it and a little along it.
      const nx = -Math.sin(yaw);
      const nz = -Math.cos(yaw);
      const { c, run } = setup(world, nx * 1.1, nz * 1.1, yaw + Math.PI + 0.3, 0);
      for (let i = 0; i < TICK_RATE * 2; i++) {
        run(1, input({ yaw: c.yaw, moveY: 1 }));
        expect(c.y).toBe(0);
      }
    },
  );

  it("can't jump while crouched", () => {
    const { run } = setup(makeWorld());
    run(TICK_RATE, input({ crouch: true }));
    expect(run(TICK_RATE, input({ crouch: true, jump: true }))).toBe(0);
  });
});

describe('stairs', () => {
  it('walks up a ramp onto a platform and back down', () => {
    // Platform 3 m up from z = −10 to −15; stairs rise from z = −2 to −10 (towards −z).
    const ramp: RampDef = { x: 0, z: -6, hx: 1, hz: 4, yaw: Math.PI, bottom: 0, low: 0, high: 3 };
    const world = makeWorld({ boxes: [aabb(-3, 0, -15, 3, 3, -10)], ramps: [ramp] });
    const { c, run } = setup(world);
    run(TICK_RATE * 4, FORWARD);
    expect(c.y).toBe(3);
    expect(c.z).toBeLessThan(-10);
    expect(c.mode).toBe('ground');
    run(TICK_RATE * 5, BACK);
    expect(c.y).toBe(0);
    expect(c.z).toBeGreaterThan(-2);
  });

  it('is blocked by the side of the stairs', () => {
    const ramp: RampDef = { x: 0, z: -6, hx: 1, hz: 4, yaw: Math.PI, bottom: 0, low: 0, high: 3 };
    const world = makeWorld({ ramps: [ramp] });
    // Beside the high end, walking towards +x into the side.
    const { c, run } = setup(world, -4, -9, -Math.PI / 2);
    run(TICK_RATE * 2, input({ moveY: 1, yaw: -Math.PI / 2 }));
    expect(c.x).toBeCloseTo(-1 - R);
  });
});

describe('terrain holes', () => {
  /** Flat ground with the cells over x −2..2, z −20..−4 a hole. */
  function holed(parts: Partial<WorldDef> = {}): CollisionWorld {
    const holes = new Uint8Array(50 * 50);
    for (let j = 15; j < 23; j++) for (let i = 24; i < 26; i++) holes[j * 50 + i] = 1;
    return makeWorld({ terrain: { ...flatTerrain(), holes }, ...parts });
  }

  it('walks down a ramp through a hole onto a floor under the ground', () => {
    // Down from z = −4 at the ground to z = −12, 3 m under it, then a floor to z = −20.
    const ramp: RampDef = { x: 0, z: -8, hx: 2, hz: 4, yaw: 0, bottom: -3.2, low: -3, high: 0 };
    const world = holed({ boxes: [aabb(-2, -3.2, -20, 2, -3, -12)], ramps: [ramp] });
    const { c, run } = setup(world);
    expect(c.y).toBe(0);
    run(TICK_RATE * 5, FORWARD);
    expect(c.y).toBe(-3);
    expect(c.z).toBeLessThan(-12);
    expect(c.mode).toBe('ground');
    expect(c.health.dead).toBe(false);
  });

  it('falls to its death through a hole with nothing under it', () => {
    const world = holed();
    const { c, run } = setup(world);
    run(TICK_RATE * 6, FORWARD);
    expect(c.y).toBe(-PIT_DEPTH);
    expect(c.health.dead).toBe(true);
  });

  it('still keeps you out of the ground beside a hole', () => {
    const world = holed();
    expect(world.groundAt(0, -10, R, -5)).toBe(-PIT_DEPTH);
    expect(world.groundAt(4, -10, R, -5)).toBe(0);
    // Shots pass down through the hole, not beside it.
    expect(world.raycast(0, 2, -10, 0, -1, 0, 10)).toBe(Infinity);
    expect(world.raycast(4, 2, -10, 0, -1, 0, 10)).toBeCloseTo(2);
  });
});

describe('crouching', () => {
  // A beam from 1.4 to 1.6 m spanning the path between z = −3 and −5.
  const beam = (): CollisionWorld => makeWorld({ boxes: [aabb(-5, 1.4, -5, 5, 1.6, -3)] });

  it('blocks a standing player but lets a crouching one under', () => {
    const standing = setup(beam());
    standing.run(TICK_RATE * 2, FORWARD);
    expect(standing.c.z).toBeCloseTo(-3 + R);
    const crouching = setup(beam());
    crouching.run(TICK_RATE * 4, input({ moveY: 1, crouch: true }));
    expect(crouching.c.z).toBeLessThan(-5 - R);
  });

  it("can't stand up underneath", () => {
    const { c, run } = setup(beam(), 0, -4, 0, 1);
    // Start crouched, or the first tick pushes the standing capsule out from under it.
    c.height = MOVEMENT.crouchHeight;
    run(TICK_RATE, input({ crouch: true }));
    expect(c.height).toBe(MOVEMENT.crouchHeight);
    run(TICK_RATE);
    expect(c.height).toBeLessThanOrEqual(1.4);
    expect(c.height).toBeGreaterThan(1.39);
    run(TICK_RATE, input({ moveY: 1 }));
    expect(c.z).toBeLessThan(-5);
    expect(c.height).toBe(MOVEMENT.standHeight);
  });

  it('stands up to sprint', () => {
    const { c, run } = setup(makeWorld());
    run(TICK_RATE, input({ crouch: true }));
    run(TICK_RATE, input({ crouch: true, sprint: true, moveY: 1 }));
    expect(c.height).toBe(MOVEMENT.standHeight);
  });
});

describe('prone', () => {
  it('lies down, crawls slowly and gets back up', () => {
    const { c, run } = setup(makeWorld());
    run(TICK_RATE, input({ prone: true }));
    expect(c.height).toBe(MOVEMENT.proneHeight);
    run(TICK_RATE, input({ prone: true, moveY: 1 }));
    expect(Math.hypot(c.vx, c.vz)).toBeCloseTo(MOVEMENT.proneSpeed);
    run(TICK_RATE);
    expect(c.height).toBe(MOVEMENT.standHeight);
  });

  it('wins over crouch, and gets up to sprint', () => {
    const { c, run } = setup(makeWorld());
    run(TICK_RATE, input({ prone: true, crouch: true }));
    expect(c.height).toBe(MOVEMENT.proneHeight);
    run(TICK_RATE, input({ prone: true, sprint: true, moveY: 1 }));
    expect(c.height).toBe(MOVEMENT.standHeight);
  });

  it('crawls under a gap too low to crouch under', () => {
    const world = makeWorld({ boxes: [aabb(-5, 0.8, -5, 5, 1, -3)] });
    const { c, run } = setup(world);
    run(TICK_RATE, input({ prone: true }));
    run(TICK_RATE * 8, input({ prone: true, moveY: 1 }));
    expect(c.z).toBeLessThan(-5 - R);
    // Can't get up under it.
    const under = setup(world, 0, -4, 0, 0.5);
    under.c.height = MOVEMENT.proneHeight;
    under.run(TICK_RATE, input({ crouch: true }));
    expect(under.c.height).toBeLessThanOrEqual(0.8);
  });

  it("can't jump or vault", () => {
    // A meter back: nearer, facing it, there's no room to lie down (CH-5d).
    const { c, run } = setup(makeWorld({ boxes: [aabb(-5, 0, -3.3, 5, 0.9, -3)] }), 0, -2);
    run(TICK_RATE, input({ prone: true }));
    expect(c.height).toBeCloseTo(MOVEMENT.proneHeight);
    expect(run(TICK_RATE, input({ prone: true, jump: true }))).toBe(0);
    expect(c.z).toBeGreaterThan(-3);
  });
});

describe('vaulting', () => {
  /**
   * A 3 m wall across z = −3 to −3 − thick, with a window from x = −w/2 to w/2 between
   * the sill and 2 m up.
   */
  function window(sill = 0.9, w = 1, thick = 0.3, extra: BoxDef[] = []): CollisionWorld {
    const z0 = -3 - thick;
    return makeWorld({
      boxes: [
        aabb(-5, 0, z0, 5, sill, -3),
        aabb(-5, sill, z0, -w / 2, 3, -3),
        aabb(w / 2, sill, z0, 5, 3, -3),
        aabb(-w / 2, 2, z0, w / 2, 3, -3),
        ...extra,
      ],
    });
  }
  const JUMP = input({ jump: true });

  it('vaults through a window to the floor beyond', () => {
    const { c, run } = setup(window(), 0.2, -2.5);
    run(1, JUMP);
    expect(c.mode).toBe('vault');
    const top = run(TICK_RATE, JUMP);
    expect(top).toBeCloseTo(0.9);
    expect(c.mode).toBe('ground');
    expect(c.y).toBe(0);
    expect(c.z).toBeLessThan(-3.3 - R + 1e-6);
    // Slid sideways to fit the opening.
    expect(Math.abs(c.x)).toBeLessThanOrEqual(0.5 - R);
    expect(c.height).toBe(MOVEMENT.standHeight);
  });

  it('goes out of an upstairs window and falls, but not from higher than vaultFall', () => {
    const floors = (y: number): CollisionWorld =>
      makeWorld({
        boxes: [aabb(-5, 0, -3, 5, y, 1), aabb(-5, 0, -3.3, 5, y + 0.9, -3)],
      });
    const out = setup(floors(3.6), 0, -2.5);
    expect(out.c.y).toBeCloseTo(3.6);
    out.run(1, JUMP);
    expect(out.c.mode).toBe('vault');
    out.run(2 * TICK_RATE);
    expect(out.c.mode).toBe('ground');
    expect(out.c.y).toBe(0);
    expect(out.c.z).toBeLessThan(-3.3);
    const high = setup(floors(MOVEMENT.vaultFall + 0.2), 0, -2.5);
    high.run(1, JUMP);
    expect(high.c.mode).not.toBe('vault');
  });

  it('ducks halfway, so the eye stays under the window top', () => {
    const { c, run } = setup(window(), 0, -2.5);
    let eye = 0;
    for (let i = 0; i < TICK_RATE; i++) {
      run(1, JUMP);
      eye = Math.max(eye, c.y + c.height - MOVEMENT.eyeBelowTop);
    }
    expect(eye).toBeLessThan(2);
  });

  it('vaults from a crouch, and over a low wall', () => {
    const crouched = setup(window(), 0, -2.5);
    crouched.run(TICK_RATE, input({ crouch: true }));
    crouched.run(TICK_RATE, input({ crouch: true, jump: true }));
    expect(crouched.c.z).toBeLessThan(-3.3);
    expect(crouched.c.height).toBe(MOVEMENT.crouchHeight);

    const wall = setup(makeWorld({ boxes: [aabb(-5, 0, -3.3, 5, 0.7, -3)] }), 0, -2.5);
    wall.run(TICK_RATE, JUMP);
    expect(wall.c.z).toBeLessThan(-3.3);
    expect(wall.c.y).toBe(0);
  });

  it('lands crouched where there is no room to stand', () => {
    const { c, run } = setup(window(0.9, 1, 0.3, [aabb(-5, 1.75, -6, 5, 1.9, -3.3)]), 0, -2.5);
    run(TICK_RATE, JUMP);
    expect(c.z).toBeLessThan(-3.3);
    expect(c.height).toBeLessThanOrEqual(1.75);
  });

  it('jumps instead when it can’t vault', () => {
    const cases: [string, CollisionWorld, number][] = [
      ['a solid wall', makeWorld({ boxes: [aabb(-5, 0, -3.3, 5, 3, -3)] }), -2.5],
      ['a window too narrow', window(0.9, 0.5), -2.5],
      ['a sill too high', window(1.3), -2.5],
      ['no room beyond', window(0.9, 1, 0.3, [aabb(-5, 0, -4, 5, 3, -3.3)]), -2.5],
      ['too far away', window(), -1.5],
    ];
    for (const [what, world, z] of cases) {
      const { c, run } = setup(world, 0, z);
      run(1, JUMP);
      expect(c.mode, what).toBe('air');
      run(TICK_RATE, input());
      expect(c.z, what).toBeGreaterThan(-3);
    }
  });

  it('vaults onto something too deep to go over, from the ground', () => {
    const { c, run } = setup(makeWorld({ boxes: [aabb(-5, 0, -8, 5, 1, -3)] }), 0, -2.5);
    run(1, JUMP);
    expect(c.mode).toBe('vault');
    run(TICK_RATE, input());
    expect(c.y).toBe(1);
    expect(c.z).toBeLessThan(-3);
    expect(c.mode).toBe('ground');
  });

  it('jumps, then vaults onto a ledge too high to reach from the ground', () => {
    const { c, run } = setup(makeWorld({ boxes: [aabb(-5, 0, -8, 5, 1.6, -3)] }), 0, -2.5);
    run(1, JUMP);
    expect(c.mode).toBe('air');
    run(TICK_RATE, JUMP);
    run(TICK_RATE, input());
    expect(c.y).toBeCloseTo(1.6);
    expect(c.mode).toBe('ground');
  });

  it('lands on top of a small crate from the air, but goes over it from the ground', () => {
    const crate = () => makeWorld({ boxes: [aabb(-1, 0, -3.9, 1, 1.3, -3)] });
    const air = setup(crate(), 0, -2.5);
    air.run(TICK_RATE, JUMP);
    air.run(TICK_RATE, input());
    expect(air.c.y).toBeCloseTo(1.3);
    const low = () => makeWorld({ boxes: [aabb(-1, 0, -3.9, 1, 1, -3)] });
    const ground = setup(low(), 0, -2.5);
    ground.run(TICK_RATE, JUMP);
    expect(ground.c.y).toBe(0);
    expect(ground.c.z).toBeLessThan(-3.9);
  });

  it("jumps but can't reach a ledge above vaultMax + jumpHeight", () => {
    const { c, run } = setup(makeWorld({ boxes: [aabb(-5, 0, -8, 5, 1.8, -3)] }), 0, -2.5);
    run(TICK_RATE * 2, JUMP);
    expect(c.y).toBe(0);
  });

  it("doesn't vault onto stairs", () => {
    const steps = [0, 1, 2, 3].map((i) =>
      aabb(-2, 0, -3.3 - i * 0.3, 2, 0.6 + i * 0.2, -3 - i * 0.3),
    );
    const { c, run } = setup(makeWorld({ boxes: steps }), 0, -2.5);
    run(1, JUMP);
    expect(c.mode).toBe('air');
  });

  it('only vaults what it faces', () => {
    const { c, run } = setup(window(), 0, -2.5, Math.PI);
    run(1, input({ jump: true, yaw: Math.PI }));
    expect(c.mode).toBe('air');
  });
});

describe('ladders', () => {
  // A 4 m block from z = −15 to −5, with a ladder on its +z face.
  const ladder: LadderDef = { x: 0, z: -5, yaw: 0, halfWidth: 0.3, bottom: 0, top: 4 };
  const ladderWorld = (): CollisionWorld =>
    makeWorld({ boxes: [aabb(-5, 0, -15, 5, 4, -5)], ladders: [ladder] });

  it('climbs up and over the top, then back down', () => {
    const { c, run } = setup(ladderWorld(), 0, -3);
    run(TICK_RATE, FORWARD);
    expect(c.mode).toBe('ladder');
    run(TICK_RATE * 3, FORWARD);
    expect(c.mode).toBe('ground');
    expect(c.y).toBe(4);
    expect(c.z).toBeLessThan(-5);

    // Backing off the edge grabs the ladder and climbs down.
    run(TICK_RATE * 2, BACK);
    expect(c.mode).toBe('ladder');
    run(TICK_RATE * 3, BACK);
    expect(c.mode).toBe('ground');
    expect(c.y).toBe(0);
    expect(c.z).toBeGreaterThan(-5);
  });

  it('climbs whichever way you look: pushing towards the wall goes up', () => {
    const { c, run } = setup(ladderWorld(), 0, -3);
    run(TICK_RATE, FORWARD);
    // Turn around (face +z) and pull the stick back: still towards the wall.
    run(TICK_RATE / 2, input({ moveY: -1, yaw: Math.PI }));
    expect(c.mode).toBe('ladder');
    expect(c.y).toBeGreaterThan(1);
  });

  it("doesn't grab a ladder when walking past it", () => {
    const { c, run } = setup(ladderWorld(), -3, -4.5, -Math.PI / 2);
    run(TICK_RATE * 2, input({ moveY: 1, yaw: -Math.PI / 2 }));
    expect(c.mode).toBe('ground');
    expect(c.x).toBeGreaterThan(2);
  });

  it('lets go when jumping', () => {
    const { c, run } = setup(ladderWorld(), 0, -3);
    run(TICK_RATE * 2, FORWARD);
    expect(c.mode).toBe('ladder');
    const y = c.y;
    run(1, input({ jump: true }));
    expect(c.mode).toBe('air');
    run(TICK_RATE * 2);
    expect(c.mode).toBe('ground');
    expect(c.y).toBe(0);
    expect(y).toBeGreaterThan(1);
  });
});

describe('terrain slopes', () => {
  /** Flat for x < 0, then rising with the given slope towards +x. */
  function slopeWorld(slope: number): CollisionWorld {
    const heights: number[] = [];
    for (let j = 0; j <= 50; j++)
      for (let i = 0; i <= 50; i++) heights.push(Math.max(0, -50 + i * 2) * slope);
    return new CollisionWorld({
      terrain: { minX: -50, minZ: -50, cellSize: 2, cols: 50, rows: 50, heights },
      boxes: [],
      ramps: [],
      ladders: [],
    });
  }
  const EAST = input({ moveY: 1, yaw: -Math.PI / 2 });

  it('walks up a gentle slope', () => {
    const { c, run } = setup(slopeWorld(0.5), -2);
    run(TICK_RATE * 3, EAST);
    expect(c.x).toBeGreaterThan(4);
    expect(c.y).toBeCloseTo(c.x * 0.5, 5);
  });

  it("can't walk up a steep one, but can come down it", () => {
    const { c, run } = setup(slopeWorld(2), -2);
    run(TICK_RATE * 2, EAST);
    expect(c.x).toBeLessThan(0.3);
    expect(c.y).toBeLessThan(0.6);
    const top = setup(slopeWorld(2), 5);
    top.run(TICK_RATE * 2, input({ moveY: 1, yaw: Math.PI / 2 }));
    expect(top.c.y).toBe(0);
  });

  it("can't jump up a steep one either", () => {
    const { c, run } = setup(slopeWorld(2), -2);
    for (let k = 0; k < 20; k++) {
      run(TICK_RATE / 2, input({ moveY: 1, yaw: -Math.PI / 2, jump: true }));
      run(2, EAST);
    }
    run(TICK_RATE, EAST);
    expect(c.y).toBeLessThan(1.1);
  });

  it('slides back down a steep one it lands on', () => {
    const { c, run } = setup(slopeWorld(2), 3);
    expect(c.y).toBeGreaterThan(5);
    run(TICK_RATE * 3);
    expect(c.y).toBeLessThan(0.5);
  });
});

describe('state', () => {
  it('continues identically after a JSON round trip', () => {
    const world = makeWorld({ boxes: [aabb(-2, 0, -6, 2, 1, -3)] });
    const script = (t: number): PlayerInput =>
      input({
        moveY: 1,
        moveX: Math.sin(t / 10),
        yaw: t / 50,
        jump: t % 40 === 20,
        crouch: t % 90 > 60,
      });
    const a = createState(9);
    const id = spawnCharacter(a, world, 0, 0).id;
    for (let t = 0; t < 50; t++) step(a, world, NO_ITEMS, { [id]: script(t) });
    const b = JSON.parse(JSON.stringify(a)) as SimState;
    for (let t = 50; t < 200; t++) {
      step(a, world, NO_ITEMS, { [id]: script(t) });
      step(b, world, NO_ITEMS, { [id]: script(t) });
    }
    expect(b).toEqual(a);
    expect(a.tick).toBe(200);
  });
});

describe('leaning', () => {
  const LEFT = input({ lean: -1 });
  const RIGHT = input({ lean: 1 });

  it('tips the eye about 0.34 m to the side and a little down, over leanTime', () => {
    const { c, run } = setup(makeWorld());
    const upright = eyeHeight(c);
    run(1, RIGHT);
    expect(c.lean).toBeGreaterThan(0);
    expect(c.lean).toBeLessThan(1);
    run(Math.ceil(MOVEMENT.leanTime * TICK_RATE), RIGHT);
    expect(c.lean).toBe(1);
    // yaw 0 faces −z, so right is +x.
    expect(eyeX(c) - c.x).toBeCloseTo(0.34, 2);
    expect(eyeZ(c)).toBeCloseTo(c.z);
    expect(upright - eyeHeight(c)).toBeGreaterThan(0.05);
    expect(upright - eyeHeight(c)).toBeLessThan(0.12);
    run(TICK_RATE, LEFT);
    expect(c.lean).toBe(-1);
    expect(eyeX(c) - c.x).toBeCloseTo(-0.34, 2);
    run(TICK_RATE);
    expect(c.lean).toBe(0);
    expect(eyeHeight(c)).toBeCloseTo(upright);
  });

  it('straightens up to sprint, prone, on a ladder and in the air', () => {
    // A ladder up a block's face, in reach of the spawn.
    const ladder: LadderDef = { x: 0, z: -0.7, yaw: 0, halfWidth: 0.3, bottom: 0, top: 4 };
    const ladderWorld = makeWorld({ boxes: [aabb(-5, 0, -10, 5, 4, -0.7)], ladders: [ladder] });
    for (const [inp, world] of [
      [input({ lean: 1, moveY: 1, sprint: true }), makeWorld()],
      [input({ lean: 1, prone: true }), makeWorld()],
      [input({ lean: 1, jump: true }), makeWorld()],
      [input({ lean: 1, moveY: 1 }), ladderWorld],
    ] as const) {
      const { c, run } = setup(world);
      run(TICK_RATE / 2, RIGHT);
      expect(c.lean).toBe(1);
      // A quarter of a second: the jump hasn't landed yet.
      run(Math.round(TICK_RATE / 4), inp);
      expect(c.lean, JSON.stringify(inp)).toBe(0);
    }
  });

  it('walks while leaning, and aiming keeps the lean', () => {
    const { c, run } = setup(makeWorld());
    run(TICK_RATE, input({ lean: -1, moveY: 1, aim: true }));
    expect(c.lean).toBe(-1);
    expect(c.z).toBeLessThan(-2);
  });

  it("stops short of a wall, so the head doesn't go into it", () => {
    // A wall 5 cm to the right of the capsule: closer than a full lean's 0.34 m.
    const gap = R + 0.05;
    const wall = aabb(gap, 0, -5, gap + 1, 3, 5);
    const { c, run } = setup(makeWorld({ boxes: [wall] }));
    run(TICK_RATE, RIGHT);
    expect(c.lean).toBeGreaterThan(0);
    expect(c.lean).toBeLessThan(1);
    // About leanHeadRoom short of it (fitLean's scaling is a little over, by under 1 cm).
    expect(eyeX(c)).toBeCloseTo(gap - MOVEMENT.leanHeadRoom, 1);
    expect(eyeX(c)).toBeLessThan(gap - MOVEMENT.leanHeadRoom + 0.02);
    // Away from the wall it leans all the way.
    run(TICK_RATE, LEFT);
    expect(c.lean).toBe(-1);
  });

  it('moves the hit zones above the hips with it, but not the legs', () => {
    const { state, c, run } = setup(makeWorld());
    const hit = createCharacterHit();
    // A shot across, from the left, 0.3 m right of the head and at a leaned head's height,
    // and one at the shins.
    const across = (y: number, x: number): number =>
      raycastCharacters(state, -5, y, x, 1, 0, 0, 10, 0, hit);
    const headY = eyeHeight(c);
    run(TICK_RATE, RIGHT);
    const leanedHeadY = eyeHeight(c);
    expect(across(leanedHeadY, c.z)).toBeLessThan(Infinity);
    // Seen from the front: a shot down at x = 0.32 (clear of the right elbow) hits the
    // leaned head and misses it upright.
    const down = (): number => raycastCharacters(state, 0.32, 5, c.z, 0, -1, 0, 10, 0, hit);
    expect(down()).toBeLessThan(Infinity);
    expect(hit.zone).toBe(HEAD);
    run(TICK_RATE);
    expect(eyeHeight(c)).toBeCloseTo(headY);
    expect(down()).toBe(Infinity);
    // The legs stay where they were.
    run(TICK_RATE, RIGHT);
    const shin = (): number => raycastCharacters(state, -5, 0.4, c.z, 1, 0, 0, 10, 0, hit);
    expect(shin()).toBeCloseTo(5 - 0.1 - 0.1, 5);
    expect(hit.zone).toBe(LEFT_LEG);
  });

  it('carries on identically after a JSON save and restore mid-lean', () => {
    const world = makeWorld();
    const a = setup(world);
    a.run(1, RIGHT);
    const state = JSON.parse(JSON.stringify(a.state)) as SimState;
    a.run(10, RIGHT);
    for (let i = 0; i < 10; i++) step(state, world, NO_ITEMS, { [a.c.id]: RIGHT });
    expect(state).toEqual(a.state);
  });
});

describe('deep water (MT-1)', () => {
  /**
   * A river along z: the bed at `bed` for |x| ≤ 2, rising to the banks at |x| = 4, under
   * water at `level`. With the defaults, deeper than 1.2 m for |x| < 2.8.
   */
  function river(
    level: number | undefined,
    parts: Partial<WorldDef> = {},
    bed = -2,
  ): CollisionWorld {
    const t = flatTerrain();
    const heights = Array.from(t.heights, (_, k) => (Math.abs(-50 + 2 * (k % 51)) <= 2 ? bed : 0));
    const water = level === undefined ? [] : [{ x: 0, z: 0, hx: 50, hz: 50, yaw: 0, level }];
    return makeWorld({ terrain: { ...t, heights }, water, ...parts });
  }
  // yaw −π/2 faces +x.
  const EAST = input({ moveY: 1, yaw: -Math.PI / 2 });

  it('stops you at the edge of deep water like a wall', () => {
    const { c, run } = setup(river(0), -6, 0);
    run(TICK_RATE * 4, EAST);
    expect(c.x).toBeGreaterThan(-2.95);
    expect(c.x).toBeLessThan(-2.8);
    expect(c.vx).toBeCloseTo(0);
    expect(c.mode).toBe('ground');
  });

  it('lets you wade water up to 1.2 m deep, and walk the bed with no water', () => {
    for (const level of [-0.9, undefined]) {
      const { c, run } = setup(river(level), -6, 0);
      run(TICK_RATE * 6, EAST);
      expect(c.x).toBeGreaterThan(4);
    }
  });

  it('slides along the bank when pushed into it at an angle', () => {
    const { c, run } = setup(river(0), -6, 0);
    run(TICK_RATE * 3, input({ moveY: 1, yaw: -Math.PI / 4 }));
    expect(c.x).toBeLessThan(-2.8);
    expect(c.z).toBeLessThan(-4);
  });

  it('slows you by 30% in water above the knee, and not in the shallows or on a bridge', () => {
    // Speed crossing x 0, the middle of the bed, with the water `level` over it.
    const speedAt0 = (level: number, parts: Partial<WorldDef> = {}) => {
      const { c, run } = setup(river(level, parts, -1), -6, 0);
      while (c.x < 0) run(1, EAST);
      return Math.hypot(c.vx, c.vz);
    };
    expect(speedAt0(0)).toBeCloseTo(MOVEMENT.walkSpeed * 0.7);
    expect(speedAt0(-0.5)).toBeCloseTo(MOVEMENT.walkSpeed);
    expect(speedAt0(0, { boxes: [aabb(-6, -0.3, -1, 6, 0.2, 1)] })).toBeCloseTo(MOVEMENT.walkSpeed);
  });

  it('lets you cross on a bridge over it', () => {
    const deck = aabb(-6, -0.3, -1, 6, 0.2, 1);
    const { c, run } = setup(river(0, { boxes: [deck] }), -6, 0);
    run(TICK_RATE * 5, EAST);
    // Over the river and off the far end of the deck.
    expect(c.x).toBeGreaterThan(6.5);
    expect(c.y).toBeCloseTo(0);
  });

  it("won't let you vault off a low walkway's rail into it", () => {
    // A walkway just over a 1.3 m deep bed, so the drop alone wouldn't stop the vault.
    const deck = aabb(-6, -0.8, -1, 6, -0.4, 1);
    const rail = aabb(-6, -0.4, 1, 6, 0.4, 1.1);
    const world = river(0, { boxes: [deck, rail] }, -1.3);
    // Facing +z, the rail, from the middle of the deck.
    const { c, run } = setup(world, 0, 0.5, Math.PI);
    run(TICK_RATE * 2, input({ moveY: 1, yaw: Math.PI, jump: true }));
    // On the walkway or up on the rail, never down in the water.
    expect(c.y).toBeGreaterThan(-0.45);
  });

  it('only where a body of water is, at its own level', () => {
    // Water only north of z = 0: the river south of it is dry.
    const north = { x: 0, z: -25, hx: 50, hz: 25, yaw: 0, level: 0 };
    const t = flatTerrain();
    const heights = Array.from(t.heights, (_, k) => (Math.abs(-50 + 2 * (k % 51)) <= 2 ? -2 : 0));
    const dry = makeWorld({ terrain: { ...t, heights }, water: [north] });
    const { c, run } = setup(dry, -6, 10);
    run(TICK_RATE * 4, EAST);
    expect(c.x).toBeGreaterThan(4);
    // Turned 90°, a long narrow body across the river still blocks.
    const turned = { x: 0, z: 10, hx: 3, hz: 50, yaw: Math.PI / 2, level: -0.5 };
    const shallow = makeWorld({ terrain: { ...t, heights }, water: [north, turned] });
    const d = setup(shallow, -6, 10);
    d.run(TICK_RATE * 4, EAST);
    // 1.5 m deep over the bed (−2), which is deeper than 1.2 for |x| < 2.3.
    expect(d.c.x).toBeLessThan(-2.2);
    expect(d.c.x).toBeGreaterThan(-2.5);
  });

  it('lets someone already in it wade out, but never deeper', () => {
    const { c, run } = setup(river(0), -1, 0);
    run(TICK_RATE * 2, input({ moveY: 1, yaw: Math.PI / 2 }));
    // West: along the bottom (as deep) and up the bank, out.
    expect(c.x).toBeLessThan(-4);
    const { c: d, run: runD } = setup(river(0), -2.5, 0);
    runD(TICK_RATE * 2, EAST);
    // Back towards the middle is deeper.
    expect(d.x).toBeCloseTo(-2.5);
  });
});

describe('the terrain is solid from below (2026-11-16)', () => {
  /** A pit through the terrain, x −4..4 and z −10..10, floored at y −4, with no walls. */
  function pit(boxes: BoxDef[] = []): CollisionWorld {
    const holes: number[] = Array(50 * 50).fill(0);
    for (let j = 20; j < 30; j++) for (let i = 23; i < 27; i++) holes[j * 50 + i] = 1;
    return makeWorld({
      terrain: { ...flatTerrain(), holes },
      boxes: [aabb(-4, -4.4, -10, 4, -4, 10), ...boxes],
    });
  }

  it("won't walk you out of a hole into the earth (and up onto the surface)", () => {
    const { c, run } = setup(pit(), 0, 0, -Math.PI / 2, -4);
    const top = run(TICK_RATE * 3, EAST_RUN);
    expect(top).toBeLessThan(-3.9);
    expect(c.x).toBeLessThan(4);
  });

  it("won't vault over cover at the hole's edge onto the surface", () => {
    const crate = aabb(2.6, -4, -1, 3.6, -3, 1);
    const { c, run } = setup(pit([crate]), 0, 0, -Math.PI / 2, -4);
    let top = -Infinity;
    for (let k = 0; k < 6; k++)
      top = Math.max(top, run(10, { ...EAST_RUN, jump: true }), run(10, EAST_RUN));
    expect(top).toBeLessThan(-2);
    expect(c.x).toBeLessThan(4);
  });
});

const EAST_RUN = input({ moveY: 1, yaw: -Math.PI / 2 });
