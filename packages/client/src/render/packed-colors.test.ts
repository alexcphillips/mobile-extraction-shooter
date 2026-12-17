import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { splitFaces } from './light-bake';
import { packColors } from './map';

/** sRGB bytes back to linear, as the chunk shader does (material.ts → PACKED_BAKE). */
const decode = (b: number) => {
  const c = b / 255;
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
};

describe("the merged chunks' packed colors (PF-7)", () => {
  it('keeps every content color within half a step, dark ones included', () => {
    const color = new THREE.Color();
    const lin: number[] = [];
    for (let v = 0; v < 256; v++) {
      color.setRGB(v / 255, v / 255, v / 255, THREE.SRGBColorSpace);
      lin.push(color.r, color.g, color.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(lin.length).fill(0), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(lin, 3));
    packColors(g);
    const c = g.getAttribute('color') as THREE.BufferAttribute;
    expect(c.itemSize).toBe(4);
    expect(c.array).toBeInstanceOf(Uint8Array);
    for (let v = 0; v < 256; v++) {
      // each of the content's 256 shades still its own byte, and unbaked
      expect(c.array[v * 4]).toBe(v);
      expect(c.array[v * 4 + 3]).toBe(255);
      expect(decode(c.array[v * 4]!)).toBeCloseTo(lin[v * 3]!, 5);
    }
  });

  it('splits a face with its bytes, each new vertex in the face color', () => {
    const p = new Float32Array([0, 0, 0, 4, 0, 0, 0, 0, 4, 5, 0, 5, 6, 0, 5, 5, 0, 6]);
    const c = new Uint8Array([10, 20, 30, 40, 10, 20, 30, 40, 10, 20, 30, 40]).slice();
    const all = new Uint8Array(24);
    all.set(c);
    all.set([1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4], 12);
    const s = splitFaces(p, all, [0, 4], 4)!;
    expect(s.col).toBeInstanceOf(Uint8Array);
    // 4 faces from the first, then the second as it was
    expect(s.col!.length).toBe((4 + 1) * 3 * 4);
    for (let v = 0; v < 12; v++)
      expect([...s.col!.slice(v * 4, v * 4 + 4)]).toEqual([10, 20, 30, 40]);
    expect([...s.col!.slice(48)]).toEqual([1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4]);
  });
});
