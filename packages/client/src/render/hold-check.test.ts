import {
  CollisionWorld,
  createState,
  giveWeapon,
  headOffset,
  holdKeysSchema,
  spawnCharacter,
} from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadItems, loadSkeleton } from '../content';
import { deepest, holdCheck, type HoldCell } from './hold-check';
import { compileSkeleton } from './skeleton-pose';
import { headLook } from './zone-table';

const skeleton = compileSkeleton(loadSkeleton());
const items = loadItems();

describe('gun holds (CH-6c)', () => {
  const cells = holdCheck(skeleton, items);
  const arm = (c: HoldCell): number => Math.max(c.armL, c.armR);
  const everyday = (c: HoldCell): boolean => Math.abs(c.pitch) <= 0.7 + 1e-9;

  it('keeps the arms out of the torso and gear', () => {
    // At everyday looks a rifle's arms stay within a little of the gear; a pistol aimed up
    // from about 30° puts the support arm's upper arm over the armor's room. Steeply down
    // or up, the arms may go in further, the body bending over the gun to keep it in reach.
    const rifle = deepest(
      cells.filter((c) => c.hold === 'rifle' && everyday(c)),
      arm,
    );
    expect(rifle.d, rifle.at).toBeLessThan(LIMITS.rifleEveryday);
    const pistol = deepest(
      cells.filter((c) => c.hold === 'pistol' && everyday(c)),
      arm,
    );
    expect(pistol.d, pistol.at).toBeLessThan(LIMITS.pistolEveryday);
    const all = deepest(cells, arm);
    expect(all.d, all.at).toBeLessThan(LIMITS.anyLook);
  });

  it('keeps the gun ahead of the grip out of the gear at the low ready', () => {
    const gun = deepest(cells, (c) => c.gunIn);
    expect(gun.d, gun.at).toBeLessThan(LIMITS.gun);
  });

  it("keeps the sim's head on the drawn head at every hold, aim and look", () => {
    // The sim reads where the hold carries the head from sim/zone-table.ts's HEAD_LOOK (made
    // by `node scripts/anim-check.mjs --zones`), blended between its looks and aims.
    const world = new CollisionWorld({
      terrain: {
        minX: -10,
        minZ: -10,
        cellSize: 2,
        cols: 10,
        rows: 10,
        heights: Array(121).fill(0),
      },
      boxes: [],
      ramps: [],
      ladders: [],
    });
    const state = createState(1);
    const out = [0, 0, 0];
    const rest = [0, 0, 0];
    let worst = { d: 0, at: '' };
    for (const [kind, gun] of [
      ['rifle', 'akm'],
      ['pistol', 'm9a3'],
    ] as const) {
      const c = spawnCharacter(state, world, 0, 0, 0);
      giveWeapon(c, items, gun);
      const hand = kind === 'pistol' ? 'sidearm' : 'primary1';
      // Halfway between the table's own samples too, where it blends.
      for (const aim of [0, 0.25, 0.5, 0.75, 1])
        for (let i = 0; i <= 32; i++) {
          const pitch = -1.4 + i * 0.0875;
          c.aim = aim;
          c.pitch = pitch;
          // The look's share only: a knife in hand leaves the head on its standing place.
          c.gear.hand = 'knife';
          headOffset(c, rest);
          c.gear.hand = hand;
          headOffset(c, out);
          const want = headLook(skeleton, kind, aim, pitch);
          const d = Math.hypot(
            out[0]! - rest[0]! - want[0]!,
            out[1]! - rest[1]! - want[1]!,
            out[2]! - rest[2]! - want[2]!,
          );
          if (d > worst.d) worst = { d, at: `${kind} aim ${aim} pitch ${pitch.toFixed(3)}` };
        }
    }
    expect(worst.d, worst.at).toBeLessThan(LIMITS.head);
  });

  it('rejects keys that do not rise', () => {
    const stance = {
      gun: [
        [0, 0, 0, 0, 0, 0, 0],
        [-1, 0, 0, 0, 0, 0, 0],
      ],
      elbowL: [[0, -0.25, -1, 0.15]],
      elbowR: [[0, 0.25, -1, 0.15]],
      bend: [[0, 0]],
    };
    const doc = { formatVersion: 1, id: 'rifle', low: stance, aim: stance };
    expect(holdKeysSchema.safeParse(doc).success).toBe(false);
    stance.gun = stance.gun.slice(0, 1);
    expect(holdKeysSchema.safeParse(doc).success).toBe(true);
  });
});

/** How deep an arm or gun may go in, and how far the sim's head may be off (m). */
const LIMITS = {
  rifleEveryday: 0.025,
  pistolEveryday: 0.045,
  anyLook: 0.06,
  gun: 0.01,
  head: 0.01,
};
