// The coplanar face check (scripts/coplanar-faces.mjs) on small made-up prefabs.
import { describe, expect, it } from 'vitest';
import { prefabPairs } from '../coplanar-faces.mjs';

const box = (pos, size, color, extra) => ({
  type: 'box',
  pos,
  size,
  color,
  collide: false,
  ...extra,
});
const found = (nodes) => prefabPairs({ nodes }).pairs.length;

describe('the coplanar face check', () => {
  it('flags a long thin strip (a side panel level with a drawer front)', () => {
    const front = box([0, 1, 0.3], [0.45, 0.31, 0.02], '#9ca0a5');
    const side = (z) => box([0.225, 1, 0], [0.02, 0.68, z], '#8d9196');
    expect(found([front, side(0.62)])).toBe(1);
    expect(found([front, side(0.616)])).toBe(0);
    // a bit as small in area, but square, shimmers at most
    expect(found([front, box([0, 1.1, 0.305], [0.05, 0.05, 0.01], '#222222')])).toBe(0);
  });

  it('flags a face hidden only in its middle (a wheel level with a body, under a stripe)', () => {
    const body = box([0, 1, 0], [2, 2, 4], '#c8553d');
    const wheel = {
      type: 'cylinder',
      pos: [0.85, 1.2, 0],
      radius: 0.43,
      height: 0.3,
      color: '#2f3337',
      roll: 90,
      collide: false,
    };
    const onWheel = (y, h) => box([1.01, y, 0], [0.02, h, 3], '#e3b04b');
    const at = wheel.pos[1] + wheel.height / 2;
    expect(found([body, wheel])).toBe(1);
    expect(found([body, wheel, onWheel(at - 0.2, 0.4)])).toBe(1);
    expect(found([body, wheel, onWheel(1, 1.5)])).toBe(0);
  });

  it('meets hull faces: two rocks sharing a flat face fight, a hull alone never does', () => {
    // a wedge-shaped rock: its flat back is the plane x = 0
    const rock = (dx, color, flip) => ({
      type: 'hull',
      pos: [0, 0, 0],
      color,
      points: [
        [0, 0, -1],
        [0, 0, 1],
        [0, 1.5, -1],
        [0, 1.5, 1],
        [flip * (1 + dx), 0.6, 0],
        [flip * (0.8 + dx), 0.2, 0.4],
      ],
    });
    expect(found([rock(0, '#8a877f', 1)])).toBe(0);
    // a second rock with its back in the same plane, facing the same way, overlapping
    const twin = { ...rock(0.3, '#6f6c66', 1), pos: [0, 0, 0.2] };
    expect(found([rock(0, '#8a877f', 1), twin])).toBe(1);
    // back to back (facing each other) is inside the solid: not a fight
    expect(found([rock(0, '#8a877f', 1), rock(0, '#6f6c66', -1)])).toBe(0);
  });
});
