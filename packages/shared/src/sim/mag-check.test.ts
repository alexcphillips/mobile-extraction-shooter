import { describe, expect, it } from 'vitest';
import { cleanInput } from '../net/clean-input';
import { mergeInputs } from '../net/inputs';
import { TICK_RATE } from '../tick';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from './create-item';
import { equip, switchHand } from './gear';
import { createState, spawnCharacter, type PlayerInput } from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { MAG_CHECK, createWeapon, magLevel } from './weapons';

// MC-1: checking the magazine, a timed action that tells a level, never the count.

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const idle: PlayerInput = {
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
const CHECK_TICKS = Math.ceil(MAG_CHECK.time * TICK_RATE);

function setup(left = 5) {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  equip(c, items, 'rig', createItem(items, 'rig'));
  const gun = createWeapon(items, 'smg');
  gun.mag = left;
  equip(c, items, 'primary1', gun);
  c.gear.hand = 'primary1';
  c.draw = 0;
  const tick = (input: Partial<PlayerInput> = {}) =>
    step(state, world, items, { [c.id]: { ...idle, ...input } });
  return { state, c, gun, tick };
}

describe('magLevel', () => {
  it('is exact only at empty and full', () => {
    expect(magLevel(0, 30)).toBe(0);
    expect(magLevel(30, 30)).toBe(5);
    expect(magLevel(29, 30)).toBe(4);
    expect(magLevel(1, 30)).toBe(1);
    expect(magLevel(4, 30)).toBe(1);
    expect(magLevel(5, 30)).toBe(2);
    expect(magLevel(11, 30)).toBe(2);
    expect(magLevel(12, 30)).toBe(3);
    expect(magLevel(21, 30)).toBe(3);
    expect(magLevel(22, 30)).toBe(4);
  });

  it('never says full or empty for a small magazine that is neither', () => {
    for (let n = 1; n < 7; n++) {
      expect(magLevel(n, 7)).toBeGreaterThan(0);
      expect(magLevel(n, 7)).toBeLessThan(5);
    }
  });
});

describe('magazine check', () => {
  it('takes MAG_CHECK.time, then counts as done; the rounds stay', () => {
    const { gun, tick } = setup(7);
    tick({ magCheck: true });
    expect(gun.checking).toBeGreaterThan(0);
    for (let i = 0; i < CHECK_TICKS - 2; i++) tick();
    expect(gun.checks).toBeUndefined();
    for (let i = 0; i < 3; i++) tick();
    expect(gun.checking).toBeUndefined();
    expect(gun.checks).toBe(1);
    expect(gun.mag).toBe(7);
  });

  it("can't fire during it; the trigger ends it unfinished and the gun reseats first", () => {
    const { gun, tick } = setup(7);
    tick({ magCheck: true });
    tick();
    tick({ fire: true });
    expect(gun.checking).toBeUndefined();
    expect(gun.checks).toBeUndefined();
    expect(gun.mag).toBe(7);
    // Still reseating: a few ticks under MAG_CHECK.reseat and no shot.
    for (let i = 0; i < Math.floor(MAG_CHECK.reseat * TICK_RATE) - 2; i++) tick({ fire: true });
    expect(gun.mag).toBe(7);
    for (let i = 0; i < 4; i++) tick({ fire: true });
    expect(gun.mag).toBeLessThan(7);
  });

  it('aiming, reloading or sprinting ends it unfinished', () => {
    for (const input of [{ aim: true }, { reload: true }, { sprint: true, moveY: 1 }]) {
      const { gun, tick } = setup(7);
      tick({ magCheck: true });
      for (let i = 0; i < 5; i++) tick(input);
      for (let i = 0; i < CHECK_TICKS; i++) tick();
      expect(gun.checks, JSON.stringify(input)).toBeUndefined();
    }
  });

  it("doesn't start while reloading, aiming, or with no magazine in", () => {
    {
      const { gun, tick } = setup(7);
      tick({ aim: true, magCheck: true });
      expect(gun.checking).toBeUndefined();
    }
    {
      const { gun, tick } = setup(7);
      gun.reloading = 1;
      tick({ magCheck: true });
      expect(gun.checking).toBeUndefined();
    }
    {
      const { gun, tick } = setup(0);
      gun.attachments.magazine = null;
      tick({ magCheck: true });
      expect(gun.checking).toBeUndefined();
    }
  });

  it('putting the gun away ends it', () => {
    const { c, gun, tick } = setup(7);
    tick({ magCheck: true });
    switchHand(c, items, 'sidearm');
    expect(gun.checking).toBeUndefined();
  });

  it('is a press that reaches the raid server: cleaned and merged as one', () => {
    expect(cleanInput({ ...idle, seed: 1, magCheck: true })?.magCheck).toBe(true);
    expect(cleanInput({ ...idle, seed: 1, magCheck: 'yes' })?.magCheck).toBeUndefined();
    const pressed = { ...idle, seed: 1, magCheck: true };
    expect(mergeInputs([pressed, { ...idle, seed: 2 }], null)?.magCheck).toBe(true);
    // Not repeated on a tick no input came.
    expect(mergeInputs([], pressed)?.magCheck).toBe(false);
  });
});
