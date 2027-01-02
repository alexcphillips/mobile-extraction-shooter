import { describe, expect, it } from 'vitest';
import { roomWalls } from './rooms.mjs';
import { wallTrims } from './trims.mjs';

describe('wallTrims', () => {
  const spaces = [{ r: [0, 0, 10, 8], yb: 0, yt: 3 }];
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      { axis: 'x', c: 0, at: 5, w: 2, y: 0, h: 2.2 },
      { axis: 'x', c: 8, at: 5, w: 2, y: 1, h: 1, glass: '#9fd0d8' },
    ],
    inside: '#fff',
    outside: '#ccc',
  });
  const out = wallTrims({ walls, spaces, ground: 0, id: 't', dado: '#640', trim: '#aaa' });
  const spans = (n) => [n.pos[0] - n.size[0] / 2, n.pos[0] + n.size[0] / 2];

  it('puts the dado indoors and the base outdoors, all drawn', () => {
    expect(out.every((n) => n.collide === false)).toBe(true);
    for (const n of out.filter((v) => v.color === '#640')) {
      expect(n.pos[0]).toBeGreaterThan(0);
      expect(n.pos[2]).toBeGreaterThan(0);
    }
  });
  it('leaves doorways clear', () => {
    const across = out.filter(
      (n) => Math.abs(n.pos[2]) < 0.3 && spans(n)[0] < 4.9 && spans(n)[1] > 5.1,
    );
    expect(across).toEqual([]);
  });
  it('stops a hair short of a doorway, so no end is flush with its reveal', () => {
    for (const n of out.filter((v) => v.color === '#640' && v.pos[2] < 0.3))
      for (const end of spans(n)) for (const edge of [4, 6]) expect(Math.abs(end - edge)).toBeGreaterThan(0.004);
  });
  it('sills and heads a window outside only', () => {
    const trims = out.filter((n) => n.pos[0] === 5 && n.size[0] === 2.4);
    expect(trims).toHaveLength(2);
    expect(trims.every((n) => n.pos[2] > 8)).toBe(true);
  });
});
