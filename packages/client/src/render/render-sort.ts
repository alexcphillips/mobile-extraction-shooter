/**
 * three's own render-list order, compared without garbage. three's comparators return the
 * difference of two depths, a fraction; called from V8's built-in sort, every fraction a
 * comparator returns is boxed into a fresh heap number, and the lists are sorted every pass of
 * every frame: one of a raid's biggest sources of garbage. These give the same order and
 * return only -1, 0 or 1, which are never boxed.
 */
import type * as THREE from 'three';

/** The fields of a render item the order reads (three's RenderItem). */
export interface SortItem {
  id: number;
  groupOrder: number;
  renderOrder: number;
  material: { id: number };
  materialVariant?: number;
  z: number;
}

const sign = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0);

/** Opaque: by group, render order, material (fewer state changes), then front to back. */
export function opaqueSort(a: SortItem, b: SortItem): number {
  if (a.groupOrder !== b.groupOrder) return sign(a.groupOrder, b.groupOrder);
  if (a.renderOrder !== b.renderOrder) return sign(a.renderOrder, b.renderOrder);
  if (a.material.id !== b.material.id) return sign(a.material.id, b.material.id);
  const va = a.materialVariant ?? 0;
  const vb = b.materialVariant ?? 0;
  if (va !== vb) return sign(va, vb);
  if (a.z !== b.z) return sign(a.z, b.z);
  return sign(a.id, b.id);
}

/** Transparent: by group and render order, then back to front. */
export function transparentSort(a: SortItem, b: SortItem): number {
  if (a.groupOrder !== b.groupOrder) return sign(a.groupOrder, b.groupOrder);
  if (a.renderOrder !== b.renderOrder) return sign(a.renderOrder, b.renderOrder);
  if (a.z !== b.z) return sign(b.z, a.z);
  return sign(a.id, b.id);
}

/** Puts these on a renderer in place of three's own. */
export function useQuietSorts(renderer: THREE.WebGLRenderer): void {
  renderer.setOpaqueSort(opaqueSort as never);
  renderer.setTransparentSort(transparentSort as never);
}
