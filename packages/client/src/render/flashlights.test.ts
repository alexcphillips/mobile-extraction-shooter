import { CollisionWorld, FLASHLIGHT, type BoxDef, type Smoke } from '@mes/shared';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Flashlights, glareInLight, glareOf, glareSpread } from './flashlights';
import { BEAM_MAP, BEAM_SLOTS, beamUniforms } from './material';

const cols = 20;
const makeWorld = (boxes: BoxDef[] = []): CollisionWorld =>
  new CollisionWorld({
    terrain: {
      minX: -20,
      minZ: -20,
      cellSize: 2,
      cols,
      rows: cols,
      heights: new Array((cols + 1) ** 2).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
  });

/** The eye at the origin looking along −z, and a light 8 m off, shining back at it. */
const camera = new THREE.PerspectiveCamera(70, 2, 0.1, 200);
camera.position.set(0, 1.6, 0);
camera.updateMatrixWorld();
const at = new THREE.Vector3(0, 1.5, -8);
const back = new THREE.Vector3(0, 0, 1);

/** The brightest glare drawn after half a second of it. */
function glare(
  world: CollisionWorld,
  opts: { dir?: THREE.Vector3; light?: number; smokes?: Smoke[]; seconds?: number } = {},
  f = new Flashlights(world),
): number {
  for (let t = 0; t < (opts.seconds ?? 0.5); t += 1 / 60) {
    f.begin();
    f.add(1, false, at, opts.dir ?? back);
    f.update(1 / 60, camera, opts.light ?? 0.05, opts.smokes ?? []);
  }
  return drawn(f);
}
const drawn = (f: Flashlights): number =>
  Math.max(
    0,
    ...f.glare.children
      .filter((m) => m.visible)
      .map((m) => (m as THREE.Mesh<never, THREE.ShaderMaterial>).material.uniforms.uGlare!.value),
  );

describe('flashlights', () => {
  beforeEach(() => {
    beamUniforms.uBeamCount.value = 0;
  });

  it('dazzles most in the dark, close, aimed at the eye and looked at', () => {
    const full = glareOf(0, 0, 3, 0.05);
    expect(full).toBeGreaterThan(0.9);
    expect(glareOf(0, 0, 30, 0.05)).toBeLessThan(full * 0.4); // far
    expect(glareOf(FLASHLIGHT.cone * 0.8, 0, 3, 0.05)).toBeLessThan(full * 0.5); // its edge
    expect(glareOf(FLASHLIGHT.cone, 0, 3, 0.05)).toBe(0); // shining past
    expect(glareOf(0, 1.6, 3, 0.05)).toBe(0); // behind you
    expect(glareInLight(0.05)).toBe(1);
    expect(glareInLight(0.4)).toBeGreaterThan(0.3);
    expect(glareInLight(0.4)).toBeLessThan(0.7);
    expect(glareInLight(1)).toBeCloseTo(0.12);
  });

  it('covers the upper body of whoever holds it, never the whole screen', () => {
    const zoom = 1 / Math.tan((35 * Math.PI) / 180);
    // the head and chest, 0.4 m up or down from the lens, on the screen: inside it at any fighting distance
    for (const far of [4, 10, 20])
      expect(glareSpread(far, zoom)).toBeGreaterThan((0.4 * zoom) / far);
    expect(glareSpread(20, zoom)).toBeLessThan(glareSpread(5, zoom) / 2);
    const f = new Flashlights(makeWorld());
    const near = new THREE.Vector3(0, 1.6, -1);
    for (let k = 0; k < 60; k++) {
      f.begin();
      f.add(1, false, near, back);
      f.update(1 / 60, camera, 0.05, []);
    }
    const m = f.glare.children[0] as THREE.Mesh<never, THREE.ShaderMaterial>;
    const size = m.material.uniforms.uSize!.value as THREE.Vector2;
    // faded out well before the corners, from the middle of the screen
    expect(size.y).toBeLessThan(Math.hypot(camera.aspect, 1) * 0.6);
  });

  it('is blocked by a wall and by smoke, and fades once the light is off', () => {
    const open = makeWorld();
    expect(glare(open)).toBeGreaterThan(0.6);
    expect(glare(makeWorld([{ x: 0, y: 1.5, z: -4, hx: 2, hy: 1.5, hz: 0.1, yaw: 0 }]))).toBe(0);
    const smoke: Smoke = { id: 9, x: 0, y: 1.2, z: -4, radius: 3, age: 3, time: 30 };
    expect(glare(open, { smokes: [smoke] })).toBe(0);
    const f = new Flashlights(open);
    const lit = glare(open, {}, f);
    const off = (seconds: number): number => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        f.begin();
        f.update(1 / 60, camera, 0.05, []);
      }
      return drawn(f);
    };
    expect(off(0.1)).toBeGreaterThan(lit * 0.5);
    expect(off(3)).toBe(0);
    expect(f.dazzles).toBe(false);
    expect(beamUniforms.uBeamCount.value).toBe(0);
  });

  it("finds the wall another's light stops at, and casts none for your own", () => {
    const f = new Flashlights(makeWorld([{ x: 0, y: 1.5, z: -4, hx: 6, hy: 3, hz: 0.1, yaw: 0 }]));
    f.begin();
    f.add(7, true, camera.position, new THREE.Vector3(0, 0, -1));
    f.update(1 / 60, camera, 1, []);
    expect(f.casts).toBe(0);
    expect(beamUniforms.uBeam.value[0]!.w).toBe(1);
    expect(beamUniforms.uBeamCount.value).toBe(1);
    // a few rows a frame, and not drawn until they're all in
    for (let k = 0; k < 4; k++) {
      expect(beamUniforms.uBeamCount.value).toBe(k ? 0 : 1);
      f.begin();
      f.add(1, false, at, back);
      f.update(1 / 60, camera, 1, []);
      expect(f.casts).toBeLessThanOrEqual(((k + 1) * BEAM_MAP * BEAM_MAP) / 4);
    }
    expect(f.casts).toBe(BEAM_MAP * BEAM_MAP);
    expect(beamUniforms.uBeam.value[0]!.w).toBe(0); // yours is off
    const map = beamUniforms.uBeamMap.value.image.data as Uint8Array;
    const middle = BEAM_MAP * BEAM_MAP + (BEAM_MAP / 2) * BEAM_MAP + BEAM_MAP / 2;
    expect((map[middle]! / 255) * FLASHLIGHT.reach).toBeCloseTo(3.9, 0);
  });

  it('lights the world by the nearest when there are more than it has room for', () => {
    const f = new Flashlights(makeWorld());
    for (let k = 0; k < 40; k++) {
      f.begin();
      for (let i = 0; i < 6; i++) f.add(i, false, new THREE.Vector3(0, 1.5, -15 + i * 2), back);
      f.update(0.05, camera, 1, []);
    }
    expect(beamUniforms.uBeamCount.value).toBe(BEAM_SLOTS);
    for (let i = 1; i < BEAM_SLOTS; i++)
      expect(beamUniforms.uBeam.value[i]!.z).toBeGreaterThan(-10);
  });
});
