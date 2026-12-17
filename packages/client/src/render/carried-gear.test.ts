import { createGear, createWeapon, itemDef, modelShapes, type Gear } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadItems } from '../content';
import { NO_WORN, type WornGear } from './body-model';
import { CARRIED_TRIANGLES, carriedKey, carriedPieces } from './carried-gear';
import { TriangleBuilder } from './geometry';

const items = loadItems();

function gear(hand: Gear['hand']): Gear {
  const g = createGear(false);
  g.primary1 = createWeapon(items, 'm416');
  g.primary2 = createWeapon(items, 'akm');
  g.sidearm = createWeapon(items, 'm9a3');
  g.knife = { item: 'knife', count: 1 } as Gear['knife'];
  g.hand = hand;
  return g;
}

/** A piece's drawn box and triangle count. */
function drawn(shapes: Parameters<TriangleBuilder['shape']>[0][]): { box: THREE.Box3; n: number } {
  const b = new TriangleBuilder(false);
  for (const s of shapes) b.shape(s);
  const g = b.build();
  g.computeBoundingBox();
  return { box: g.boundingBox!, n: g.getAttribute('position').count / 3 };
}

const packed: WornGear = { ...NO_WORN, armor: 'plate-carrier', backpack: 'cascade-assault-pack' };

describe('carried gear', () => {
  it('draws what is carried and not held, on its bone', () => {
    expect(carriedPieces(gear('primary1'), NO_WORN, items).map((p) => p.bone)).toEqual([
      'chest',
      'thighR',
      'hips',
    ]);
    expect(carriedPieces(gear('sidearm'), NO_WORN, items).map((p) => p.bone)).toEqual([
      'chest',
      'chest',
      'hips',
    ]);
    expect(carriedPieces(gear('knife'), NO_WORN, items).map((p) => p.bone)).toEqual([
      'chest',
      'chest',
      'thighR',
    ]);
  });

  it('keeps each within its triangle cap (plus the holster or sheath)', () => {
    const [back, holster, sheath] = carriedPieces(gear('primary1'), NO_WORN, items);
    expect(drawn(back!.shapes).n).toBeLessThanOrEqual(CARRIED_TRIANGLES.long);
    expect(drawn(holster!.shapes).n).toBeLessThanOrEqual(CARRIED_TRIANGLES.pistol + 12);
    expect(drawn(sheath!.shapes).n).toBeLessThanOrEqual(CARRIED_TRIANGLES.knife + 12);
  });

  it('slings a back gun close over whatever is worn there, not floating off it', () => {
    const packBack = drawn(modelShapes(itemDef(items, 'cascade-assault-pack').model!)).box.max.z;
    for (const [worn, back] of [
      [NO_WORN, 0.115],
      [packed, packBack],
    ] as const) {
      const [gun] = carriedPieces(gear('primary1'), worn, items);
      const { box } = drawn(gun!.shapes);
      // Its nearest point just off the back (the bare ribs, or the pack), never into it.
      expect(box.min.z).toBeGreaterThan(back);
      expect(box.min.z).toBeLessThan(back + 0.02);
      expect(box.max.y).toBeGreaterThan(1.45); // the muzzle up past the shoulder
      expect(box.min.y).toBeGreaterThan(0.75); // the stock above the seat
    }
  });

  it('holsters the sidearm on the outside of the right thigh', () => {
    const [, holster] = carriedPieces(gear('primary1'), NO_WORN, items);
    const { box } = drawn(holster!.shapes);
    expect(box.min.x).toBeGreaterThan(0.17);
    expect(box.max.x).toBeLessThan(0.26);
    expect(box.max.y).toBeLessThan(0.85); // below the hip joint
  });

  it('changes its key with what is carried, not with what is held alone', () => {
    const a = carriedKey(gear('primary1'), NO_WORN);
    expect(carriedKey(gear('primary1'), NO_WORN)).toBe(a);
    expect(carriedKey(gear('primary2'), NO_WORN)).not.toBe(a);
  });
});
