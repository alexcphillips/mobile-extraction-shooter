import { createWeapon } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadItems } from '../content';
import { gunHands } from './gun-hands';
import { gunModel } from './gun-model';

describe('the hands on a gun in first person', () => {
  const items = loadItems();
  const guns = [...items.values()].filter((d) => d.type === 'weapon').map((d) => d.id);

  it('gives every gun both hands, each wrist a hand away from where it holds', () => {
    for (const id of guns) {
      const gun = gunModel(createWeapon(items, id), items);
      const { right, left } = gunHands(gun.shapes, gun.hold, gun.grip, gun.support, '#3b3530');
      expect(right.shapes.length, id).toBeGreaterThan(0);
      expect(left?.shapes.length, id).toBeGreaterThan(0);
      for (const [hand, at] of [
        [right, gun.grip],
        [left!, gun.support],
      ] as const) {
        const far = hand.wrist.distanceTo(new THREE.Vector3(...at));
        expect(far, id).toBeGreaterThan(0.04);
        expect(far, id).toBeLessThan(0.14);
      }
      // The right wrist is behind its grip, the left on the left of the gun.
      expect(right.wrist.z, id).toBeGreaterThan(gun.grip[2]);
      expect(left!.wrist.x, id).toBeLessThan(0);
    }
  });

  it('closes the left hand round a vertical foregrip, under the handguard', () => {
    const bare = gunModel(createWeapon(items, 'm416'), items);
    const gripped = gunModel(createWeapon(items, 'm416', ['vertical-support-grip']), items);
    const low = (g: typeof bare): number =>
      gunHands(g.shapes, g.hold, g.grip, g.support, '#3b3530').left!.wrist.y - g.support[1];
    // A cupped hand's wrist is level with the handguard; a fist's is behind the grip it holds.
    expect(gripped.support[1]).toBeLessThan(bare.support[1]);
    expect(Number.isFinite(low(gripped))).toBe(true);
    expect(Math.abs(low(gripped))).toBeLessThan(0.08);
  });
});
