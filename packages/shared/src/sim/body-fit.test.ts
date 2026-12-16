import { describe, expect, it } from 'vitest';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { BODY_CIRCLES, bodyCircles } from './body-fit';
import type { Hand } from './gear';
import { HEAD } from './health';
import { capsuleLocal, characterCapsules } from './hit-zones';
import { MOVEMENT } from './movement';
import { createState, spawnCharacter, type Character, type PlayerInput } from './state';
import { step } from './step';
import { ARM_GUNS } from './zone-table';

const NO_ITEMS = new Map();

function box(x0: number, z0: number, x1: number, z1: number, y1 = 2): BoxDef {
  return {
    x: (x0 + x1) / 2,
    y: y1 / 2,
    z: (z0 + z1) / 2,
    hx: (x1 - x0) / 2,
    hy: y1 / 2,
    hz: (z1 - z0) / 2,
    yaw: 0,
  };
}

function world(boxes: BoxDef[] = []): CollisionWorld {
  return new CollisionWorld({
    terrain: {
      minX: -50,
      minZ: -50,
      cellSize: 2,
      cols: 50,
      rows: 50,
      heights: Array(51 * 51).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
  });
}

function input(parts: Partial<PlayerInput> = {}): PlayerInput {
  const base: PlayerInput = {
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
  };
  return { ...base, ...parts };
}

/** Runs ticks with the same input. */
function run(
  w: CollisionWorld,
  yaw: number,
  parts: Partial<PlayerInput>,
  ticks: number,
  x = 0,
  z = 0,
) {
  const state = createState(1);
  const c = spawnCharacter(state, w, x, z, yaw);
  const go = (more: Partial<PlayerInput>, n: number) => {
    for (let i = 0; i < n; i++)
      step(state, w, NO_ITEMS, { [c.id]: input({ yaw: c.yaw, ...more }) });
  };
  go(parts, ticks);
  return { c, go };
}

/**
 * How far a sphere (local side, height, forward; radius) sticks out of the body's circles
 * past the column, sideways: 0 if inside one whose heights it reaches.
 */
function outside(
  c: Character,
  n: number,
  p: readonly number[],
  r: number,
  column: boolean,
): number {
  let best = Infinity;
  const check = (side: number, ahead: number, cr: number) => {
    best = Math.min(best, Math.hypot(p[0]! - side, p[2]! - ahead) + r - cr);
  };
  if (column && p[1]! + r > MOVEMENT.stepUp) check(0, 0, MOVEMENT.radius);
  for (let i = 0; i < n; i++) {
    const o = i * 5;
    // Lain over or above: under its low counts as inside (LYING.low), the top must reach.
    if (p[1]! - r > BODY_CIRCLES[o + 4]!) continue;
    check(BODY_CIRCLES[o]!, BODY_CIRCLES[o + 1]!, BODY_CIRCLES[o + 2]!);
  }
  return Math.max(0, best);
}

describe('the body past the column (CH-5d)', () => {
  it('covers every prone hit zone, and the crouched head, with any gun, aim and pitch', () => {
    const c = spawnCharacter(createState(1), world(), 0, 0);
    const worst: Record<string, number> = {};
    const where: Record<string, string> = {};
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    const p = [0, 0, 0];
    for (const [stance, height] of [
      ['crouch', MOVEMENT.crouchHeight],
      ['prone', MOVEMENT.proneHeight],
    ] as const)
      for (const [hand, gun] of [
        ['knife', null],
        ['knife', 'knife'],
        ...Object.keys(ARM_GUNS).flatMap((g): [Hand, string][] => [
          ['primary1', g],
          ['sidearm', g],
        ]),
      ] as [Hand, string | null][]) {
        // Empty hands are the knife's hand with no knife.
        c.gear.knife = hand === 'knife' && gun ? ({ item: gun } as never) : null;
        if (hand !== 'knife') c.gear[hand] = { item: gun } as never;
        c.gear.hand = hand;
        c.height = height;
        for (const speed of [0, 0.8, 1.8])
          for (const aim of [0, 1])
            for (let pitch = -1.4; pitch <= 1.41; pitch += 0.35) {
              c.aim = aim;
              c.pitch = pitch;
              c.vx = 0;
              c.vz = -speed;
              const n = bodyCircles(c);
              for (const cap of characterCapsules(c)) {
                // Crouched, only the head is held out of walls (the aimed arms are a gun's
                // reach, as standing).
                if (stance === 'crouch' && cap.zone !== HEAD) continue;
                capsuleLocal(c, cap, a, b);
                for (let t = 0; t <= 1; t += 0.1) {
                  for (let k = 0; k < 3; k++) p[k] = a[k]! + (b[k]! - a[k]!) * t;
                  const key = `${stance} zone ${cap.zone}`;
                  const o = outside(c, n, p, cap.radius, true);
                  if (o > (worst[key] ?? 0)) {
                    worst[key] = o;
                    where[key] =
                      `${p.map((v) => v.toFixed(2))} r${cap.radius} ${hand} ${gun} ${aim} ${pitch.toFixed(2)} ${speed}`;
                  }
                }
              }
            }
      }
    for (const [key, out] of Object.entries(worst))
      expect(out, `${key} at ${where[key]}`).toBeLessThan(0.01);
  });

  it('lies down by a wall ahead by sliding back off it', () => {
    // A wall 0.7 m ahead (forward is −z at yaw 0): the hands would reach 0.89 m.
    const w = world([box(-3, -3, 3, -0.7)]);
    const { c } = run(w, 0, { prone: true }, 40);
    expect(c.height).toBeCloseTo(MOVEMENT.proneHeight);
    expect(c.noRoom).toBeFalsy();
    expect(c.z).toBeGreaterThan(0.15);
  });

  it("doesn't lie down where the lying body can't fit, and says so", () => {
    // Walls 0.6 m ahead and behind: 1.2 m for a body 1.75 m long.
    const w = world([box(-3, -3, 3, -0.6), box(-3, 0.6, 3, 3)]);
    const { c } = run(w, 0, { prone: true }, 40);
    expect(c.height).toBeCloseTo(MOVEMENT.crouchHeight);
    expect(c.noRoom).toBe(true);
    // Turned along the gap, it can.
    const turned = run(w, Math.PI / 2, { prone: true }, 40);
    expect(turned.c.height).toBeCloseTo(MOVEMENT.proneHeight);
    expect(turned.c.noRoom).toBeFalsy();
  });

  it("won't turn while lying where the body won't fit, and turns back the other way", () => {
    // A corridor 1.1 m wide along z.
    const w = world([box(-3, -5, -0.55, 5), box(0.55, -5, 3, 5)]);
    const { c, go } = run(w, 0, { prone: true }, 40);
    expect(c.height).toBeCloseTo(MOVEMENT.proneHeight);
    go({ prone: true, yaw: Math.PI / 2 }, 5);
    expect(c.yaw).toBe(0);
    // A little turn that fits goes through.
    go({ prone: true, yaw: 0.1 }, 1);
    expect(c.yaw).toBeCloseTo(0.1);
    // Getting up, it turns freely again.
    go({ yaw: Math.PI / 2 }, 30);
    expect(c.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('stops lying crawls at a wall with the head, not the column', () => {
    const w = world([box(-3, -6, 3, -4)]);
    const { c, go } = run(w, 0, { prone: true }, 40);
    go({ prone: true, moveY: 1 }, 600);
    // The head reaches 0.78 m ahead: the column stops that far short of the wall at −4.
    expect(c.z).toBeGreaterThan(-4 + 0.75);
  });

  it('crouched, the head pushes back off a wall but never stops a turn', () => {
    const w = world([box(-3, -3, 3, -0.4)]);
    const { c, go } = run(w, 0, { crouch: true }, 30);
    expect(c.height).toBeCloseTo(MOVEMENT.crouchHeight);
    expect(c.z).toBeGreaterThan(0.05);
    // Into a corner with a wall on the right too, every turn goes through.
    const corner = world([box(-3, -3, 3, -0.4), box(0.4, -3, 3, 3)]);
    const t = run(corner, 0, { crouch: true }, 30);
    t.go({ crouch: true, yaw: -Math.PI / 2 }, 3);
    expect(t.c.yaw).toBeCloseTo(-Math.PI / 2);
  });
});
