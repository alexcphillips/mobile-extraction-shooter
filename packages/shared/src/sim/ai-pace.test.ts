import { describe, expect, it } from 'vitest';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef, type DoorDef } from '../world/collision-world';
import { AI, checkGunfire, DEFAULT_SKILL, spawnEnemy, type PatrolDef } from './ai';
import { giveWeapon } from './weapons';
import { MOVEMENT } from './movement';
import { createState, spawnCharacter, type Character } from './state';
import { step } from './step';
import { TEST_ITEMS } from './test-items';

/*
 * When the AI sprints and when it walks (docs/features/ai.md → Walking and sprinting), on
 * flat ground along x, with a wall across it at x = 0 that has a doorway in it.
 */
const HALF = 80;
const box = (x: number, z: number, hx: number, hz: number): BoxDef => ({
  x,
  y: 1.5,
  z,
  hx,
  hy: 1.5,
  hz,
  yaw: 0,
});
const DOOR_DEF: DoorDef = {
  x: 0,
  y: 0,
  z: 0,
  yaw: Math.PI / 2,
  width: 1.4,
  height: 2.1,
  thickness: 0.05,
  hinge: 'left',
  key: undefined,
  open: false,
};
/** A wall at x = 0 with a 1.4 m doorway at z = 0. */
const DOORWAY = [
  box(0, -HALF / 2 - 0.35, 0.1, HALF / 2 - 0.35),
  box(0, HALF / 2 + 0.35, 0.1, HALF / 2 - 0.35),
];
/** A wall at x = 0 to go round the end of, at z = 5. */
const CORNER = [box(0, -HALF / 2 + 2.5, 0.1, HALF / 2 + 2.5)];

const PATROL: PatrolDef = {
  points: [
    { x: -40, y: 0, z: 0, wait: 0, radius: 0 },
    { x: 60, y: 0, z: 0, wait: 0, radius: 0 },
  ],
  repeatFrom: 0,
  loop: false,
};

function setup(
  kind: 'scav' | 'pmc',
  {
    boxes = [] as BoxDef[],
    doors = [] as DoorDef[],
    patrol = undefined as PatrolDef | undefined,
  } = {},
) {
  const n = (HALF / 4) * 2;
  const world = new CollisionWorld({
    terrain: {
      minX: -HALF,
      minZ: -HALF,
      cellSize: 4,
      cols: n,
      rows: n,
      heights: Array((n + 1) ** 2).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
    doors,
  });
  const nav = new NavGrid(world);
  const state = createState(3);
  const c = spawnEnemy(state, world, -40, 0, 0, -Math.PI / 2, {
    patrol,
    skill: { ...DEFAULT_SKILL, sprints: true, ...(kind === 'scav' ? { walksAbout: true } : {}) },
  });
  giveWeapon(c, TEST_ITEMS, 'rifle', [], 'round');
  if (patrol) c.ai!.activity = 'patrol';
  const run = (seconds: number, each: (c: Character) => void) => {
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      step(state, world, TEST_ITEMS, {}, nav);
      each(c);
    }
  };
  return { state, world, c, run };
}

const speed = (c: Character) => Math.hypot(c.vx, c.vz);
const running = (c: Character) => speed(c) > MOVEMENT.walkSpeed + 0.1;

/** A player nearby that it's alerted to without seeing, kept known so it keeps hunting. */
function hunt(s: ReturnType<typeof setup>, x: number): (c: Character) => void {
  const me = spawnCharacter(s.state, s.world, x, 0);
  const ai = s.c.ai!;
  ai.awareness = 'alert';
  ai.activity = 'engage';
  ai.target = me.id;
  ai.push = ai.aggro = ai.reachable = ai.fixed = true;
  const know = () => {
    if (ai.seesTarget) return;
    ai.unseen = 0;
    ai.focusX = x;
    ai.focusY = me.y;
    ai.focusZ = 0;
  };
  know();
  return know;
}

describe('walking and sprinting', () => {
  it('a calm scav walks however far it is going; a PMC sprints the far part', () => {
    for (const kind of ['scav', 'pmc'] as const) {
      let ran = 0;
      setup(kind, { patrol: PATROL }).run(20, (c) => (ran += running(c) ? 1 : 0));
      if (kind === 'scav') expect(ran).toBe(0);
      else expect(ran).toBeGreaterThan(TICK_RATE);
    }
  });

  it('a scav walks to gunfire; a PMC runs', () => {
    for (const kind of ['scav', 'pmc'] as const) {
      const s = setup(kind);
      checkGunfire(s.c, 40, 0, 0);
      let ran = 0;
      s.run(8, (c) => (ran += running(c) ? 1 : 0));
      expect(s.c.x).toBeGreaterThan(-39);
      if (kind === 'scav') expect(ran).toBe(0);
      else expect(ran).toBeGreaterThan(TICK_RATE / 2);
    }
  });

  it('sprints slower than you, working up to it', () => {
    let top = 0;
    let jump = 0;
    let was: number = MOVEMENT.walkSpeed;
    setup('pmc', { patrol: PATROL }).run(6, (c) => {
      top = Math.max(top, speed(c));
      if (speed(c) > MOVEMENT.walkSpeed) jump = Math.max(jump, speed(c) - was);
      was = Math.max(MOVEMENT.walkSpeed, speed(c));
    });
    expect(top).toBeCloseTo(MOVEMENT.aiSprintSpeed, 3);
    expect(top).toBeLessThan(MOVEMENT.sprintSpeed);
    expect(jump).toBeLessThan(0.2);
  });

  it('walks up to and through a door, calm or hunting, and hunting comes through aimed', () => {
    for (const hunting of [false, true]) {
      const s = setup('pmc', {
        boxes: DOORWAY,
        doors: [{ ...DOOR_DEF }],
        patrol: hunting ? undefined : PATROL,
      });
      const know = hunting ? hunt(s, 14) : () => {};
      let far = 0;
      let near = 0;
      let through = false;
      let aimed = false;
      s.run(25, (c) => {
        know(s.c);
        if (c.ai!.seesTarget) {
          // Seeing you from the door, it fights from there.
          if (Math.abs(c.x) < 1.5) through = true;
          return;
        }
        if (c.x < -AI.blindAhead - 2 && running(c)) far++;
        if (Math.abs(c.x) < 2.5 && Math.abs(c.z) < 3) {
          // Toward the door: one that took cover beside it runs back from there (AI-32).
          if (running(c) && c.vx > 0) near++;
          if (c.ai!.input.aim) aimed = true;
        }
        if (c.x > -0.8) through = true;
      });
      expect(through, `hunting ${hunting}`).toBe(true);
      expect(far, `hunting ${hunting}`).toBeGreaterThan(TICK_RATE);
      expect(near, `hunting ${hunting}`).toBe(0);
      if (hunting) expect(aimed).toBe(true);
    }
  });

  it('hunting, walks round a blind corner near where you are', () => {
    const s = setup('scav', { boxes: CORNER });
    const know = hunt(s, 8);
    let far = 0;
    let near = 0;
    let reached = -Infinity;
    s.run(20, (c) => {
      know(s.c);
      reached = Math.max(reached, c.x);
      if (c.ai!.seesTarget) return;
      if (c.x < -15 && running(c)) far++;
      if (c.x > -2 && c.ai!.activity === 'engage' && running(c)) near++;
    });
    expect(far).toBeGreaterThan(TICK_RATE);
    expect(near).toBe(0);
    expect(reached).toBeGreaterThan(-1);
  });
});
