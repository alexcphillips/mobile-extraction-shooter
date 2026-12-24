import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PropCuller, propColors, propColorsChanged } from './prop-cull';

/** A unit-box prop at each x, z (y 0), each copy's red its index / 100. */
function props(at: readonly [number, number][]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial(),
    at.length,
  );
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(at.length * 3), 3);
  const m = new THREE.Matrix4();
  at.forEach(([x, z], i) => {
    mesh.setMatrixAt(i, m.makeTranslation(x, 0, z));
    mesh.instanceColor!.setXYZ(i, i / 100, 0, 0);
  });
  return mesh;
}

/** The drawn copies' x, z and red, in the buffer's order. */
function drawn(mesh: THREE.InstancedMesh): [number, number, number][] {
  const out: [number, number, number][] = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    out.push([p.x, p.z, Math.round(mesh.instanceColor!.getX(i) * 100)]);
  }
  return out;
}

function camera(): THREE.PerspectiveCamera {
  // At the origin, looking down −z.
  const c = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  c.updateMatrixWorld(true);
  return c;
}

describe('PropCuller', () => {
  // ahead near, ahead past reach, behind, far off to the side, ahead and a little left
  const at: [number, number][] = [
    [0, -10],
    [0, -150],
    [0, 20],
    [80, -5],
    [-3, -30],
  ];

  it('draws only the copies in reach and in front, each with its own color', () => {
    const mesh = props(at);
    const cull = new PropCuller([mesh], 100);
    cull.update(camera());
    expect(drawn(mesh)).toEqual([
      [0, -10, 0],
      [-3, -30, 4],
    ]);
    expect(cull.drawn).toBe(2);
    expect(cull.total).toBe(5);
    expect(mesh.frustumCulled).toBe(false);
  });

  it("takes the bake's colors by the map's order, wherever a copy was packed to", () => {
    const mesh = props(at);
    const cull = new PropCuller([mesh], 100);
    const cam = camera();
    cull.update(cam);
    const c = propColors(mesh);
    c[4 * 3] = 0.5; // the fifth copy, packed second
    propColorsChanged(mesh);
    cull.update(cam);
    expect(drawn(mesh)[1]).toEqual([-3, -30, 50]);
  });

  it('packs again after turning, not after a small step', () => {
    const mesh = props(at);
    const cull = new PropCuller([mesh], 100);
    const cam = camera();
    cull.update(cam);
    cam.position.set(0.5, 0, 0);
    cam.updateMatrixWorld(true);
    // Nothing new would show; it isn't repacked (the count holds what the last pack left).
    mesh.count = 99;
    cull.update(cam);
    expect(mesh.count).toBe(99);
    // Turned round: what's behind comes in, what was ahead goes.
    cam.position.set(0, 0, 0);
    cam.rotation.y = Math.PI;
    cam.updateMatrixWorld(true);
    cull.update(cam);
    expect(drawn(mesh)).toEqual([[0, 20, 2]]);
  });

  it('packs nothing while the view narrows to aim and widens back, and once for a scope', () => {
    const mesh = props(at);
    const cull = new PropCuller([mesh], 100);
    const cam = camera();
    cull.update(cam);
    const packed = (): boolean => {
      mesh.count = 99;
      cull.update(cam);
      return mesh.count !== 99;
    };
    for (const fov of [55, 45, 50, 60]) {
      cam.fov = fov;
      expect(packed()).toBe(false);
    }
    // A scope's zoom: its own pack, then one back out to the widest, not one a frame.
    cam.fov = 10;
    expect(packed()).toBe(true);
    cam.fov = 45;
    expect(packed()).toBe(true);
    cam.fov = 60;
    expect(packed()).toBe(false);
  });

  it('keeps a copy just off the edge of the view, for the turn before the next pack', () => {
    // 2° outside a 60° view's right edge, 40 m out.
    const a = ((30 + 2) * Math.PI) / 180;
    const mesh = props([[40 * Math.sin(a), -40 * Math.cos(a)]]);
    new PropCuller([mesh], 100).update(camera());
    expect(mesh.count).toBe(1);
  });

  it('hides a mesh with nothing to draw', () => {
    const mesh = props([[0, 20]]);
    new PropCuller([mesh], 100).update(camera());
    expect(mesh.count).toBe(0);
    expect(mesh.visible).toBe(false);
  });
});
