import { compileMap, loadContent, MAP_FORMAT, type MapFile } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildMap, type MapView } from './map';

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
      nodes: [],
      zones: [],
    } satisfies MapFile,
    'test.json',
  ),
  new Map(),
);

const attributes = (view: MapView): THREE.BufferAttribute[] =>
  view.chunks.children.flatMap(
    (c) => Object.values((c as THREE.Mesh).geometry.attributes) as THREE.BufferAttribute[],
  );
/** What three does as it puts an attribute on the GPU. */
const upload = (a: THREE.BufferAttribute): void => a.onUploadCallback();
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 20));

describe('freeing the merged chunks (PF-5)', () => {
  it('keeps everything without `free`', async () => {
    const view = buildMap(map);
    for (const a of attributes(view)) upload(a);
    await view.baked;
    await settle();
    expect(attributes(view).every((a) => a.array !== null)).toBe(true);
  });

  it('drops what was uploaded once the bake settles, and the rest as it goes up', async () => {
    const view = buildMap(map, { free: true });
    const all = attributes(view);
    expect(all.length).toBeGreaterThan(1);
    const [late, ...early] = all;
    for (const a of early) upload(a);
    // nothing goes before the bake has read it
    expect(early.every((a) => a.array !== null)).toBe(true);
    await view.baked;
    await settle();
    expect(early.every((a) => a.array === null)).toBe(true);
    expect(late!.array).not.toBeNull();
    upload(late!);
    expect(late!.array).toBeNull();
  });

  it("keeps one changed since its upload until it's uploaded again", async () => {
    const view = buildMap(map, { free: true });
    const a = attributes(view)[0]!;
    upload(a);
    a.needsUpdate = true;
    await view.baked;
    await settle();
    expect(a.array).not.toBeNull();
    upload(a);
    expect(a.array).toBeNull();
  });

  it('builds the chunks again for a restored context, and frees them again', async () => {
    const view = buildMap(map, { free: true });
    const before = attributes(view).map((a) => a.count);
    for (const a of attributes(view)) upload(a);
    await view.baked;
    await settle();
    view.restoreChunks();
    const fresh = attributes(view);
    expect(fresh.map((a) => a.count)).toEqual(before);
    expect(fresh.every((a) => a.array !== null)).toBe(true);
    for (const a of fresh) upload(a);
    await settle();
    expect(fresh.every((a) => a.array === null)).toBe(true);
  });
});
