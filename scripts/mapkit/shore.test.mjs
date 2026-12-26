// The shore kit (mapkit/shore.mjs): merged cells never overlap and cover every flagged cell
// once; only sheer drops from land to the bed become faces, and the faces reach the land's top.
import { describe, expect, it } from 'vitest';
import { mergeCells, shoreFaces, shoreFall, shoreHoles } from './shore.mjs';

describe('mergeCells', () => {
  it('covers every flagged cell exactly once', () => {
    const flags = [
      [true, true, false, true],
      [true, true, false, true],
      [false, true, true, true],
    ];
    const seen = flags.map((r) => r.map(() => 0));
    for (const [i0, i1, j0, j1] of mergeCells(flags))
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) seen[j][i]++;
    expect(seen).toEqual(flags.map((r) => r.map((f) => (f ? 1 : 0))));
  });
});

describe('shore', () => {
  // a quay at 2 m dropping sheer to a bed at -3 in the last column
  const heights = [
    [2, 2, -3],
    [2, 2, -3],
    [2, 1.5, 1],
  ];
  const o = { heights, origin: /** @type {[number, number]} */ ([0, 0]), cell: 2, bed: -3 };

  it('marks only the cells where land falls to the bed', () => {
    expect(shoreFall(o)).toEqual([
      [false, true],
      [false, true],
    ]);
    // a gentle beach never reaches the bed in one cell
    expect(shoreFall({ ...o, heights: [[2, 1], [1, 0.2]] })).toEqual([[false]]);
  });

  it('fills them from the bed to the land, as holes in the terrain', () => {
    const fall = shoreFall(o);
    expect(shoreHoles(fall)).toEqual([[1, 0], [1, 1]]);
    const faces = shoreFaces({ ...o, fall, color: () => '#888888' });
    expect(faces).toHaveLength(1);
    expect(faces[0].pos[1]).toBe(-3);
    expect(faces[0].size[1]).toBe(5);
  });

  it("doesn't raise a low quay's face to the height of the land at its other end", () => {
    const h = [[8, -3], [8, -3], [2, -3], [2, -3], [2, -3]], p = { ...o, heights: h };
    const faces = shoreFaces({ ...p, fall: shoreFall(p), color: () => '#888888' });
    expect(faces.map((f) => f.size[1])).toEqual([11, 5]);
  });
});
