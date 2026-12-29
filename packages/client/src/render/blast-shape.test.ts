import { CollisionWorld } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FireShape, WaveShape } from './blast-shape';

const cols = 20;
const world = (boxes: ConstructorParameters<typeof CollisionWorld>[0]['boxes']) =>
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

/** Points all over a shape's triangles. */
function points(g: THREE.BufferGeometry): THREE.Vector3[] {
  const p = g.getAttribute('position');
  const out: THREE.Vector3[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    for (let u = 0; u <= 10; u++)
      for (let v = 0; v <= 10 - u; v++)
        out.push(
          new THREE.Vector3()
            .addScaledVector(a, u / 10)
            .addScaledVector(b, v / 10)
            .addScaledVector(c, (10 - u - v) / 10),
        );
  }
  return out;
}

describe('a blast is drawn only as far as walls let it', () => {
  // A wall 1 m east of the blast, from z -3 to 3, and a roof 2 m up.
  const wall = { x: 1.1, y: 1.5, z: 0, hx: 0.1, hy: 1.5, hz: 3, yaw: 0 };

  it('fills its radius in the open, facing up', () => {
    const w = new WaveShape();
    w.cast(world([]), 0, 0, 0, 8);
    w.grow(8);
    const far = Math.max(...points(w.geometry).map((p) => p.length()));
    expect(far).toBeCloseTo(8);
    w.geometry.computeVertexNormals();
    expect(w.geometry.getAttribute('normal').getY(0)).toBeCloseTo(1);
    const uv = w.geometry.getAttribute('uv');
    // The first ray's corner (+x) is on the texture's rim.
    expect([uv.getX(2), uv.getY(2)]).toEqual([1, 0.5]);
  });

  it('puts no shockwave behind a wall, and still goes round its ends', () => {
    const w = new WaveShape();
    w.cast(world([wall]), 0, 0, 0, 8);
    w.grow(8);
    const all = points(w.geometry);
    // Behind the wall: past its near face, inside the shadow it casts from the middle.
    const shadow = all.filter((p) => p.x > 1 && Math.abs(p.z) < p.x * 2.7);
    expect(shadow).toEqual([]);
    expect(all.some((p) => p.x > 2 && Math.abs(p.z) > 6)).toBe(true);
    expect(Math.min(...all.map((p) => p.x))).toBeCloseTo(-8);
  });

  it('flattens the fireball against a wall and under a low roof', () => {
    const f = new FireShape();
    const roof = { x: 0, y: 1.0, z: 0, hx: 4, hy: 0.1, hz: 4, yaw: 0 };
    const near = { ...wall, x: 0.6 };
    const y = f.cast(world([near, roof]), 0, 0.2, 0, 0.3, 1.1);
    f.grow(1.1);
    const all = points(f.geometry);
    expect(y).toBeGreaterThan(0.2);
    expect(Math.max(...all.map((p) => p.x))).toBeLessThan(0.5);
    expect(Math.max(...all.map((p) => p.y + y))).toBeLessThan(0.9);
    expect(Math.min(...all.map((p) => p.y + y))).toBeGreaterThan(-0.001);
    expect(Math.min(...all.map((p) => p.x))).toBeLessThan(-0.9);
  });
});
