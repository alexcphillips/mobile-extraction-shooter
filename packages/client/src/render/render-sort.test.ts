import { describe, expect, it } from 'vitest';
import { opaqueSort, transparentSort, type SortItem } from './render-sort';

/** three r186's own comparators (WebGLRenderLists), to hold ours to the same order. */
function painterSortStable(a: SortItem, b: SortItem): number {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  else if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  else if (a.material.id !== b.material.id) return a.material.id - b.material.id;
  else if (a.materialVariant !== b.materialVariant) return a.materialVariant! - b.materialVariant!;
  else if (a.z !== b.z) return a.z - b.z;
  else return a.id - b.id;
}
function reversePainterSortStable(a: SortItem, b: SortItem): number {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  else if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  else if (a.z !== b.z) return b.z - a.z;
  else return a.id - b.id;
}

function items(n: number, seed: number): SortItem[] {
  let s = seed;
  const rnd = (k: number): number => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s % k;
  };
  return Array.from({ length: n }, (_, id) => ({
    id,
    groupOrder: rnd(2),
    renderOrder: rnd(3),
    material: { id: rnd(5) },
    materialVariant: rnd(2),
    z: rnd(20) / 3,
  }));
}

describe('render-list order without garbage', () => {
  it('sorts exactly as three does, and returns only -1, 0 or 1', () => {
    for (let seed = 1; seed < 20; seed++) {
      const list = items(200, seed);
      expect([...list].sort(opaqueSort).map((i) => i.id)).toEqual(
        [...list].sort(painterSortStable).map((i) => i.id),
      );
      expect([...list].sort(transparentSort).map((i) => i.id)).toEqual(
        [...list].sort(reversePainterSortStable).map((i) => i.id),
      );
      for (let k = 1; k < list.length; k++) {
        expect([-1, 0, 1]).toContain(opaqueSort(list[k - 1]!, list[k]!));
        expect([-1, 0, 1]).toContain(transparentSort(list[k - 1]!, list[k]!));
      }
    }
  });
});
