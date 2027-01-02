// Room linings (scripts/mapkit/linings.mjs): which walls get one.
import { describe, expect, it } from 'vitest';
import { linings } from './linings.mjs';

const wall = (x0, x1, color, z = 0) => ({ type: 'wall', pos: [(x0 + x1) / 2, 0, z], size: [x1 - x0, 3, 0.2], color, openings: [] });
const rooms = [{ r: [0, 0, 12, 5], yb: 0, yt: 3 }];
const lined = (walls) => linings({ walls, rooms, paint: () => '#ffffff', bare: (w) => w.color === '#ffffff' }).map((n) => [n.pos[0] - n.size[0] / 2, n.pos[0] + n.size[0] / 2]);

describe('linings', () => {
  it('lines a wall of another color, and leaves one of the room\'s own bare', () =>
    expect(lined([wall(0, 5, '#333333'), wall(6, 12, '#ffffff')])).toEqual([[0, 5]]));
  it('carries on along a bare wall in line with it, so no ridge stands where they meet', () =>
    expect(lined([wall(0, 5, '#333333'), wall(5, 12, '#ffffff')])).toEqual([[0, 5], [5, 12]]));
});
