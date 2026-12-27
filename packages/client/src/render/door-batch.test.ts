import { compileMap, loadContent, MAP_FORMAT, type MapFile } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildMap, updateDoors } from './map';

const row = Array<number>(11).fill(0);
const map = compileMap(
  loadContent(
    MAP_FORMAT,
    {
      formatVersion: 4,
      id: 'test',
      name: 'Test',
      environment: { sky: '#9fb3c8', fogNear: 40, fogFar: 120 },
      terrain: {
        origin: [-20, -20],
        cellSize: 4,
        heights: Array.from({ length: 11 }, () => row),
        color: '#6b8f4e',
      },
      nodes: [
        { type: 'door', id: 'a', pos: [0, 0, 0], size: [1, 2.1], color: '#4a3520' },
        { type: 'door', id: 'b', pos: [5, 0, 3], yaw: 90, size: [1, 2.1], color: '#4a3520' },
      ],
      zones: [],
    } satisfies MapFile,
    'test.json',
  ),
  new Map(),
);

/** Each door's points where its own mesh would draw them, from its own geometry and place. */
function ownPoints(mesh: THREE.Mesh): number[] {
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  const out: number[] = [];
  for (let i = 0; i < pos.count; i++)
    out.push(...v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray());
  return out;
}

describe('doorknobs', () => {
  const at = (view: ReturnType<typeof buildMap>, i: number): THREE.Vector3 => {
    const m = new THREE.Matrix4();
    view.knobs!.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };

  it('puts one on each side of a door, by its free edge, and swings with it', () => {
    const view = buildMap(map);
    expect(view.knobs!.count).toBe(4);
    // Door a: 1 m wide at the origin, hinged at −x.
    expect(at(view, 0).toArray()).toEqual([expect.closeTo(0.41), 1, expect.closeTo(0.025)]);
    expect(at(view, 1).toArray()).toEqual([expect.closeTo(0.41), 1, expect.closeTo(-0.025)]);
    const still = at(view, 2);
    updateDoors(view, [{ open: true }, { open: false }], 1);
    // Open into +z: the free edge swings out there, and its +z face turns to −x.
    expect(at(view, 0).x).toBeCloseTo(-0.525);
    expect(at(view, 0).z).toBeCloseTo(0.91);
    expect(at(view, 2)).toEqual(still);
  });

  it('hides them with a door that is gone', () => {
    const view = buildMap(map);
    updateDoors(view, [{ open: false, gone: true }, { open: false }], 1 / 60);
    const m = new THREE.Matrix4();
    view.knobs!.getMatrixAt(0, m);
    expect(m.determinant()).toBe(0);
    view.knobs!.getMatrixAt(2, m);
    expect(m.determinant()).toBeCloseTo(1);
  });
});

describe('doors at rest, merged (2026-11-07)', () => {
  it('draws the doors at rest as one mesh, where each would be, and a moving one by itself', () => {
    const view = buildMap(map);
    const batch = view.doorBatch;
    const closed = [false, false].map((open) => ({ open }));
    updateDoors(view, closed, 1 / 60);
    expect(view.batched).toEqual([true, true]);
    expect(view.doors.map((d) => d.mesh.visible)).toEqual([false, false]);
    const all = [...batch.geometry.getAttribute('position').array];
    const whole = batch.geometry;
    const own = view.doors.flatMap((d) => ownPoints(d.mesh));
    all.forEach((x, i) => expect(x).toBeCloseTo(own[i]!, 5));

    // The first opens: it swings by itself, and the batch holds the other.
    const open = [{ open: true }, { open: false }];
    updateDoors(view, open, 1 / 60);
    expect(view.batched).toEqual([false, true]);
    expect(view.doors[0]!.mesh.visible).toBe(true);
    // Its own run of the batch is flattened to nothing, the other's left as it was, in the
    // same geometry: a door moving rewrites only its own vertices.
    const n = view.doors[0]!.mesh.geometry.getAttribute('position').count * 3;
    const during = [...batch.geometry.getAttribute('position').array];
    expect(during.slice(0, n).every((x) => x === 0)).toBe(true);
    expect(during.slice(n)).toEqual(all.slice(n));
    expect(batch.geometry).toBe(whole);

    // Swung open and still: back in the batch, open.
    for (let i = 0; i < 30; i++) updateDoors(view, open, 1 / 60);
    expect(view.batched).toEqual([true, true]);
    const now = [...batch.geometry.getAttribute('position').array];
    const swung = view.doors.flatMap((d) => ownPoints(d.mesh));
    now.forEach((x, i) => expect(x).toBeCloseTo(swung[i]!, 5));
    expect(now).not.toEqual(all);
  });
});

describe('a gate that rolls up (HB-6)', () => {
  it('goes up while its switch holds it open and is back where it was once it shuts', () => {
    const view = buildMap(
      compileMap(
        loadContent(
          MAP_FORMAT,
          {
            formatVersion: 4,
            id: 'gate',
            name: 'Gate',
            environment: { sky: '#9fb3c8', fogNear: 40, fogFar: 120 },
            terrain: {
              origin: [-20, -20],
              cellSize: 4,
              heights: Array.from({ length: 11 }, () => row),
              color: '#6b8f4e',
            },
            nodes: [
              { type: 'door', id: 'g', pos: [0, 0, 0], size: [4, 3], color: '#4a3520', rollUp: true },
            ],
            zones: [],
          } satisfies MapFile,
          'gate.json',
        ),
        new Map(),
      ),
    );
    const { mesh, pivot } = view.doors[0]!;
    const shut = ownPoints(mesh);
    const run = (gone: boolean): void => {
      for (let i = 0; i < 400; i++) updateDoors(view, [{ open: false, gone }], 0.05);
    };
    run(true);
    expect(pivot.visible).toBe(false);
    run(false);
    expect(pivot.visible).toBe(true);
    ownPoints(mesh).forEach((v, i) => expect(v).toBeCloseTo(shut[i]!));
  });
});
