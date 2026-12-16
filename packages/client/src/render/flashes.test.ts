import { CollisionWorld } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLASH, Flashes } from './flashes';
import { FLASH_RING, FLASH_SLOTS, flashUniforms } from './material';

const eye = new THREE.Vector3(0, 1.6, 0);

describe('flashes light the world (LT-4)', () => {
  it('fades out and lets go of its slot when done', () => {
    const f = new Flashes();
    f.add(1000, 2, 1.4, 0, FLASH.shot);
    f.update(1000, eye);
    expect(flashUniforms.uFlashCount.value).toBe(1);
    const start = flashUniforms.uFlashColor.value[0]!.r;
    f.update(1000 + FLASH.shot.ms / 2, eye);
    expect(flashUniforms.uFlashColor.value[0]!.r).toBeLessThan(start);
    f.update(1000 + FLASH.shot.ms, eye);
    expect(flashUniforms.uFlashCount.value).toBe(0);
  });

  it('gives its few slots to the flashes nearest the view', () => {
    const f = new Flashes();
    // far ones first, then near ones: the near ones win
    for (let i = 0; i < FLASH_SLOTS; i++) f.add(0, 80 + i, 1.4, 0, FLASH.shot);
    for (let i = 0; i < FLASH_SLOTS; i++) f.add(0, 2 + i, 1.4, 0, FLASH.shot);
    f.update(0, eye);
    expect(flashUniforms.uFlashCount.value).toBe(FLASH_SLOTS);
    for (let i = 0; i < FLASH_SLOTS; i++) expect(flashUniforms.uFlash.value[i]!.x).toBeLessThan(10);
  });

  it('stops at walls, and at the floor and ceiling over it', () => {
    // a wall 2 m east (+x) of the flash, and a roof 3 m up
    const cols = 10;
    const world = new CollisionWorld({
      terrain: {
        minX: -10,
        minZ: -10,
        cellSize: 2,
        cols,
        rows: cols,
        heights: new Array((cols + 1) ** 2).fill(0),
      },
      boxes: [
        { x: 2.1, y: 1.5, z: 0, hx: 0.1, hy: 1.5, hz: 3, yaw: 0 },
        { x: 0, y: 3.1, z: 0, hx: 4, hy: 0.1, hz: 4, yaw: 0 },
      ],
      ramps: [],
      ladders: [],
    });
    const f = new Flashes(world);
    f.add(0, 0, 1.4, 0, FLASH.shot);
    f.update(0, eye);
    const ring = flashUniforms.uFlashRing.value.image.data as Uint8Array;
    const reach = FLASH.shot.reach;
    // ring k points at angle 2πk/FLASH_RING from +x toward +z
    expect((ring[0]! / 255) * reach).toBeCloseTo(2, 0); // east: the wall
    expect((ring[FLASH_RING / 2]! / 255) * reach).toBeCloseTo(reach, 0); // west: open
    const span = flashUniforms.uFlashSpan.value[0]!;
    expect(span.x).toBeCloseTo(-0.1, 1); // the ground
    expect(span.y).toBeCloseTo(3.1, 1); // the roof's underside
  });

  it('reuses a recent flash close by, but not an old, far or different one', () => {
    const f = new Flashes();
    // automatic fire: ten shots 0.1 s apart from about the same spot
    for (let k = 0; k < 10; k++) f.add(k * 100, 0.02 * k, 1.4, 0, FLASH.shot);
    expect(f.casts).toBeLessThanOrEqual(2);
    const before = f.casts;
    f.add(1000, 5, 1.4, 0, FLASH.shot); // a meter away and more
    f.add(1000, 0.18, 1.4, 0, FLASH.explosion); // another reach
    f.add(3000, 0.18, 1.4, 0, FLASH.shot); // seconds later: a door may have moved
    expect(f.casts).toBe(before + 3);
  });

  it('a suppressed shot is dimmer than an open one', () => {
    expect(FLASH.suppressed.strength).toBeLessThan(FLASH.shot.strength);
    expect(FLASH.suppressed.reach).toBeLessThan(FLASH.shot.reach);
  });
});
