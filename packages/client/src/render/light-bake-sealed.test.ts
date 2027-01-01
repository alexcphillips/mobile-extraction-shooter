import { CollisionWorld, type BoxDef, type DoorDef } from '@mes/shared';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ensureMaps, loadMap } from '../content';
import {
  Baker,
  applyBake,
  bakeKey,
  bakeParts,
  bakeThings,
  BakeKeys,
  encodeBake,
  Sealer,
  splitFaces,
  splitMark,
  takeSealed,
  thingCount,
} from './light-bake';
import { buildMap, cullChunks, showDetail, showSealed } from './map';
import { PropCuller, propColors } from './prop-cull';

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

/** A flat 40 m square of ground with the given boxes and doors on it. */
function world(boxes: BoxDef[], doors: DoorDef[] = []): CollisionWorld {
  const cols = 20;
  return new CollisionWorld({
    terrain: {
      minX: -20,
      minZ: -20,
      cellSize: 2,
      cols,
      rows: cols,
      heights: new Array((cols + 1) * (cols + 1)).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
    doors,
  });
}

const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number): BoxDef => ({
  x,
  y,
  z,
  hx,
  hy,
  hz,
  yaw: 0,
});

/**
 * A shut room 6 m across inside, x and z from −3 to 3, 3 m tall, its floor at 0.2: walls
 * 0.2 thick, a floor and a roof. With `door`, the +x wall has a doorway at z 0, 1 m wide and
 * 2.2 m tall, with a door in it.
 */
function room(door: boolean): CollisionWorld {
  const boxes = [
    box(0, 0.1, 0, 3.2, 0.1, 3.2), // floor
    box(0, 3.3, 0, 3.2, 0.1, 3.2), // roof
    box(-3.1, 1.7, 0, 0.1, 1.5, 3.2), // −x wall
    box(0, 1.7, -3.1, 3.2, 1.5, 0.1), // −z wall
    box(0, 1.7, 3.1, 3.2, 1.5, 0.1), // +z wall
  ];
  if (!door) return world([...boxes, box(3.1, 1.7, 0, 0.1, 1.5, 3.2)]);
  boxes.push(
    box(3.1, 1.7, -1.75, 0.1, 1.5, 1.25),
    box(3.1, 1.7, 1.75, 0.1, 1.5, 1.25),
    box(3.1, 2.8, 0, 0.1, 0.4, 0.5), // over the doorway
  );
  const d: DoorDef = {
    x: 3.1,
    y: 0.2,
    z: 0,
    yaw: Math.PI / 2,
    width: 1,
    height: 2.2,
    thickness: 0.05,
    hinge: 'left',
    key: undefined,
    open: false,
  };
  return world(boxes, [d]);
}

/** Two triangles over a quad from a to c, wound to face n (a unit axis). */
function quad(
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
): number[] {
  return [...a, ...b, ...c, ...a, ...c, ...d];
}
// The −x wall's inside face (facing +x) and its outside face (facing −x), 1 m square.
const inside = quad([-2.99, 1, 0.5], [-2.99, 1, -0.5], [-2.99, 2, -0.5], [-2.99, 2, 0.5]);
const outside = quad([-3.21, 1, -0.5], [-3.21, 1, 0.5], [-3.21, 2, 0.5], [-3.21, 2, -0.5]);

describe('sealed faces (PF-6)', () => {
  it('finds the faces inside a shut room, and where they can be seen from', () => {
    const sealer = new Sealer(room(false));
    const groups = sealer.groups(new Float32Array([...inside, ...outside]));
    expect(groups.length).toBe(1);
    expect(groups[0]!.runs).toEqual([0, 2]);
    // The room, grown by the margin: its middle is in it, the street isn't.
    const [x0, y0, z0, x1, y1, z1] = groups[0]!.box as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(x0).toBeLessThanOrEqual(-3);
    expect(x1).toBeGreaterThanOrEqual(2.9);
    expect(z0).toBeLessThanOrEqual(-2.9);
    expect(z1).toBeGreaterThanOrEqual(2.9);
    expect(y0).toBeLessThan(1);
    expect(y1).toBeGreaterThan(2.5);
    expect(x1).toBeLessThan(5);
  });

  it('counts a shut door as open: a room with a door is seen from outside', () => {
    const sealer = new Sealer(room(true));
    expect(sealer.groups(new Float32Array(inside))).toEqual([]);
  });

  it('takes the sealed faces out of a split chunk, the rest kept in order', () => {
    // Four faces before splitting; the second cut on the 2 m grid into 4.
    const tri = (y: number) => [0, y, 0, 4, y, 0, 0, y, 4];
    const p0 = new Float32Array([...tri(0), ...tri(1), ...tri(2), ...tri(3)]);
    const s = splitFaces(p0, p0, [1, 4])!;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    const bake = new Uint8Array(s.pos.length / 3).map((_, i) => i);
    g.setAttribute('bake', new THREE.BufferAttribute(bake, 1, true));
    const out = takeSealed(g, [1, 4], [{ box: [0, 0, 0, 1, 1, 1], runs: [1, 1, 3, 1] }]);
    const heights = (geo: THREE.BufferGeometry) => {
      const p = geo.getAttribute('position');
      const ys: number[] = [];
      for (let f = 0; f < p.count / 3; f++) ys.push(p.getY(f * 3));
      return ys;
    };
    expect(heights(g)).toEqual([0, 2]);
    expect(heights(out[0]!.geometry)).toEqual([1, 1, 1, 1, 3]);
    // Each face's own bake went with it.
    expect([...(g.getAttribute('bake').array as Uint8Array)]).toEqual([0, 1, 2, 15, 16, 17]);
    expect(out[0]!.box).toEqual([0, 0, 0, 1, 1, 1]);
  });

  it("keeps a chunk's detail mark on the same face through splits and sealed faces", () => {
    // Four faces; the detail starts at the fourth (vertex 9).
    const tri = (y: number) => [0, y, 0, 4, y, 0, 0, y, 4];
    const p0 = new Float32Array([...tri(0), ...tri(1), ...tri(2), ...tri(3)]);
    const s = splitFaces(p0, p0, [1, 4])!;
    expect(splitMark(9, [1, 4])).toBe(18); // the second face became 4
    expect(splitMark(3, [1, 4])).toBe(3); // splits at or after it don't move it
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    g.userData.detail = splitMark(9, [1, 4]);
    takeSealed(g, [1, 4], [{ box: [0, 0, 0, 1, 1, 1], runs: [1, 1] }]);
    // Left: faces 0, 2, 3; the detail is still face 3, now the third.
    const p = g.getAttribute('position');
    expect(g.userData.detail).toBe(6);
    expect(p.getY(g.userData.detail as number)).toBe(3);
  });

  it('draws a far chunk without its detail, a near one whole', () => {
    const view = buildMap(loadMap('tutorial'));
    const meshes = view.chunks.children as THREE.Mesh[];
    const withDetail = meshes.find((m) => {
      const g = m.geometry;
      return (g.userData.detail as number) < g.getAttribute('position').count;
    })!;
    expect(withDetail).toBeDefined();
    const g = withDetail.geometry;
    const box = g.boundingBox!;
    showDetail(view, box.getCenter(new THREE.Vector3()));
    expect(g.drawRange.count).toBe(Infinity);
    showDetail(view, new THREE.Vector3(box.max.x + 500, 0, box.max.z + 500));
    expect(g.drawRange.count).toBe(g.userData.detail);
  });

  it("applies a map's sealed groups with its bake, and draws them only from inside", () => {
    const map = loadMap('tutorial');
    const view = buildMap(map);
    const parts = bakeParts(view);
    const faces = (gs: readonly THREE.BufferGeometry[]) =>
      gs.reduce((n, g) => n + g.getAttribute('position').count / 3, 0);
    const b = new Baker(new CollisionWorld(map.world), map.environment.light);
    const seal = new Sealer(new CollisionWorld(map.world));
    const chunks = parts.chunks.map((g) => b.chunk(g, seal));
    const file = encodeBake(bakeKey(map, parts), chunks, bakeThings(b, parts));
    const sealedFaces = chunks.reduce(
      (n, c) =>
        n + c.sealed.reduce((m, g) => m + g.runs.reduce((a, v, i) => a + (i % 2 ? v : 0), 0), 0),
      0,
    );
    expect(applyBake(map, view, file)).toBe(true);
    const meshes = view.sealed.children as THREE.Mesh[];
    expect(meshes.length > 0).toBe(sealedFaces > 0);
    // Nothing lost: the chunks and the sealed meshes hold every face the bake had.
    const baked = chunks.reduce((n, c) => n + c.values.length / 3, 0);
    expect(faces(parts.chunks) + faces(meshes.map((m) => m.geometry))).toBe(baked);
    if (!meshes.length) return;
    const box = meshes[0]!.userData.box as number[];
    showSealed(
      view,
      new THREE.Vector3((box[0]! + box[3]!) / 2, (box[1]! + box[4]!) / 2, (box[2]! + box[5]!) / 2),
    );
    expect(meshes[0]!.visible).toBe(true);
    showSealed(view, new THREE.Vector3(box[3]! + 1, box[4]! + 1, box[5]! + 1));
    expect(meshes[0]!.visible).toBe(false);
  });
});

describe('a bake with the props culled (PF-6)', () => {
  it('applies after PropCuller has packed the props, and darkens each copy by its own value', () => {
    const map = loadMap('calder');
    const view = buildMap(map);
    const parts = bakeParts(view);
    expect(view.instanced.length).toBeGreaterThan(0);
    // A file made by hand: chunks untouched, every thing its own value.
    const chunks = parts.chunks.map((g) => ({
      splits: [],
      values: new Uint8Array(g.getAttribute('position').count).fill(255),
      sealed: [],
    }));
    const things = new Uint8Array(thingCount(parts)).map((_, i) => 1 + (i % 250));
    const file = encodeBake(bakeKey(map, parts), chunks, things);
    // A camera that sees none of them: every mesh drawn with no copies.
    const cull = new PropCuller(view.instanced, 100_000);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, -5000, 0);
    camera.lookAt(0, -10_000, 0);
    camera.updateMatrixWorld(true);
    cull.update(camera);
    expect(view.instanced.every((m) => m.count === 0)).toBe(true);
    expect(applyBake(map, view, file)).toBe(true);
    // Looking at them again: the first copy drawn has its own baked value.
    // Every copy in view: they're drawn in the map's order, the first first.
    camera.position.set(0, 5000, 0);
    camera.lookAt(0, 0, 0);
    camera.fov = 170;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    cull.update(camera);
    expect(view.instanced[0]!.count).toBe(propColors(view.instanced[0]!).length / 3);
    expect(view.instanced[0]!.instanceColor!.getX(0)).toBeCloseTo(things[0]! / 255, 5);
  }, 30_000);
});

describe("a chunk's own key (PF-6)", () => {
  /** A chunk: one triangle at x. */
  const chunk = (x: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([x, 0, 0, x + 1, 0, 0, x, 0, 1], 3),
    );
    return g;
  };
  const index = (boxes: BoxDef[]) =>
    new BakeKeys(
      { environment: {}, lamps: [], world: { boxes, ramps: [], doors: [], glass: [] } } as never,
      { chunks: [chunk(0), chunk(500)] } as never,
    );
  const keys = (boxes: BoxDef[]) => {
    const i = index(boxes);
    return [i.chunk(0), i.chunk(1)];
  };

  it('changes for a solid moved near the chunk, not for one far off', () => {
    const before = keys([box(5, 1, 0, 1, 1, 1)]);
    const moved = keys([box(5.5, 1, 0, 1, 1, 1)]);
    expect(moved[0]).not.toBe(before[0]);
    expect(moved[1]).toBe(before[1]);
  });

  it('changes for a solid added in reach, whatever its place in the list', () => {
    const far = box(500, 1, 0, 1, 1, 1);
    const before = keys([far]);
    const added = keys([box(-20, 1, 0, 1, 1, 1), far]);
    expect(added[0]).not.toBe(before[0]);
    expect(added[1]).toBe(before[1]);
  });

  it("keeps a sealed group's box in its key, however far it reaches", () => {
    const sealed = [{ box: [200, 0, -5, 260, 5, 5], runs: [0, 1] }];
    const far = box(230, 1, 0, 1, 1, 1);
    const a = index([far]).area(sealed);
    expect(index([box(230.5, 1, 0, 1, 1, 1)]).area(sealed)).not.toBe(a);
    // Out of the box: no matter, whatever the chunk's own key says.
    expect(index([far, box(300, 1, 0, 1, 1, 1)]).area(sealed)).toBe(a);
  });

  it('leaves out only chunks with nothing in view', () => {
    const map = loadMap('calder');
    const view = buildMap(map);
    const camera = new THREE.PerspectiveCamera(70, 2, 0.1, map.environment.fogFar);
    camera.position.set(180, 1.7, 75);
    const p = new THREE.Vector3();
    let hidden = 0;
    for (let k = 0; k < 4; k++) {
      camera.rotation.set(0, (k * Math.PI) / 2, 0);
      camera.updateMatrixWorld(true);
      cullChunks(view, camera);
      for (const o of view.chunks.children) {
        if (o.visible) continue;
        hidden++;
        const at = (o as THREE.Mesh).geometry.getAttribute('position');
        let seen = 0;
        for (let i = 0; i < at.count; i++) {
          p.fromBufferAttribute(at, i).project(camera);
          if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1) seen++;
        }
        expect(seen).toBe(0);
      }
    }
    expect(hidden).toBeGreaterThan(view.chunks.children.length);
  }, 30_000);
});
