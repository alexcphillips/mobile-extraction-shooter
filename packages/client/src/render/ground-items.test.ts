import type { GroundItem } from '@mes/shared';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadItems } from '../content';
import { GroundItems } from './ground-items';

const items = loadItems();
const id = [...items.values()].find((d) => d.type === 'loot')!.id;
const at = (n: number, x: number, z: number): GroundItem =>
  ({ id: n, x, y: 0, z, yaw: 0, item: { item: id } }) as unknown as GroundItem;
const meshes = (g: GroundItems): THREE.Mesh[] => g.root.children as THREE.Mesh[];

describe('items on the ground, a mesh per cell of the map', () => {
  it('builds again only the cell an item was dropped in or taken from', () => {
    const view = new GroundItems(items);
    const near = [at(1, 2, 2), at(2, 5, 3)];
    const far = at(3, 200, 200);
    view.update([...near, far], -1);
    expect(view.rebuilt).toBe(2);
    expect(meshes(view)).toHaveLength(2);
    const farGeometry = meshes(view)[1]!.geometry;

    // The same list: nothing to do.
    view.update([...near, far], -1);
    expect(view.rebuilt).toBe(0);

    // A drop by the first two leaves the far cell's mesh as it was.
    view.update([...near, at(4, 8, 8), far], -1);
    expect(view.rebuilt).toBe(1);
    expect(meshes(view)[1]!.geometry).toBe(farGeometry);

    // The far one taken: its cell goes, and the near cell isn't touched.
    view.update([...near, at(4, 8, 8)].slice(0, 2), -1);
    expect(meshes(view)).toHaveLength(1);
  });

  it('lights the item the use button would take, and puts it back', () => {
    const view = new GroundItems(items);
    const list = [at(1, 2, 2), at(2, 200, 200)];
    view.update(list, -1);
    const colors = (): number[] =>
      meshes(view).flatMap((m) => [...(m.geometry.getAttribute('color').array as Float32Array)]);
    const plain = colors();
    view.update(list, 1);
    const lit = colors();
    expect(lit).not.toEqual(plain);
    // Only the second cell's colors changed.
    const n = meshes(view)[0]!.geometry.getAttribute('color').array.length;
    expect(lit.slice(0, n)).toEqual(plain.slice(0, n));
    view.update(list, -1);
    colors().forEach((c, i) => expect(c).toBeCloseTo(plain[i]!, 5));
    // Lit, then the list changes: the cell left alone isn't left lit.
    view.update(list, 1);
    view.update([...list, at(3, 2, 6)], -1);
    const after = colors();
    const m = meshes(view)[1]!.geometry.getAttribute('color').array.length;
    after.slice(-m).forEach((c, i) => expect(c).toBeCloseTo(plain.slice(-m)[i]!, 5));
  });

  it('stands, hangs or dresses what furniture holds, facing out of it', () => {
    const first = (type: string, slot?: string): string =>
      [...items.values()].find((d) => d.type === type && (!slot || (d as { slot?: string }).slot === slot))!.id;
    const size = (item: string, hold?: GroundItem['hold']) => {
      const view = new GroundItems(items);
      view.update([{ id: 1, x: 2, y: 1, z: 2, yaw: 0, placed: true, hold, item: { item } } as unknown as GroundItem], -1);
      const g = meshes(view)[0]!.geometry;
      g.computeBoundingBox();
      return g.boundingBox!;
    };
    const gun = first('weapon');
    const wall = size(gun, 'wall');
    const rack = size(gun, 'rack');
    // on the pegs its length runs along the wall, its side against it; in the rack it stands up
    expect(wall.max.x - wall.min.x).toBeGreaterThan(wall.max.y - wall.min.y);
    expect(wall.min.z).toBeCloseTo(2, 2);
    expect(rack.max.y - rack.min.y).toBeGreaterThan(rack.max.x - rack.min.x);
    expect(rack.min.y).toBeCloseTo(1, 2);
    const vest = first('armor', 'body');
    expect(size(vest, 'worn').min.y).toBeCloseTo(1, 2);
    // a thing that can't be held that way lies down as anywhere else
    expect(size(vest, 'rack')).toEqual(size(vest));
  });
});
