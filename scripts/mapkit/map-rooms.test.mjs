// The room rule on a built map (scripts/map-rooms.mjs) on a small building: what it flags,
// what it leaves out of the rule, and that a turned building measures the same.
import { describe, expect, it } from 'vitest';
import { formatRooms, scanRooms } from '../map-rooms.mjs';
import { box, group } from './nodes.mjs';
import { roomWalls } from './rooms.mjs';
import { build } from './sim.mjs';

// a 6 × 6 office, a 3 × 4 closet off it, and a 2 × 12 hall along both with a door at each end
const rooms = [
  { r: [0, 0, 6, 6], yb: 0, yt: 3 },
  { r: [6, 0, 9, 4], yb: 0, yt: 3 },
  { r: [0, 6, 12, 8], yb: 0, yt: 3 },
];
const door = (axis, c, at) => ({ axis, c, at, w: 1, y: 0, h: 2.1 });
const openings = [door('x', 6, 3), door('z', 6, 2), door('z', 0, 7), door('z', 12, 7)];
const building = (extra = [], turn = {}) =>
  group('shop', [...roomWalls({ rooms, openings, inside: '#555555', outside: '#333333' }), ...extra], turn);
const scan = (nodes, keep) => {
  const { world, nav } = build(nodes);
  return scanRooms({ nodes }, world, keep, nav);
};
const at = (found, x, z) => found.rooms.find((r) => Math.hypot(r.at[0] - x, r.at[1] - z) < 0.6);

describe('map-rooms', () => {
  it('measures rooms wall line to wall line and flags the small one', () => {
    const found = scan([building()]);
    const [office, closet, hall] = [at(found, 3, 3), at(found, 7.5, 2), at(found, 6, 7)];
    expect(office).toMatchObject({ size: [6, 6], area: 36, kind: 'room', breaks: [] });
    expect(office.walkable).toBeGreaterThan(90);
    expect(closet.kind).toBe('room');
    expect(closet.breaks).toEqual(['narrow 3.0 m', 'small 12 m²']);
    expect(hall).toMatchObject({ kind: 'hall', breaks: [] });
    expect(formatRooms('t', found).open).toBe(1);
  });

  it('flags a room its furniture fills, and keeps what is meant', () => {
    const crate = box(0.6, 0.6, 5.4, 4.2, 0, 1.8, '#886644');
    const found = scan([building([crate])]);
    expect(at(found, 3, 3).breaks[0]).toMatch(/^walkable \d+%$/);
    const kept = scan([building([crate])], [
      { at: [3, 3], y: 0, why: 'a test' },
      { at: [7.5, 2], y: 0, why: 'a test' },
    ]);
    expect(formatRooms('t', kept).open).toBe(0);
  });

  it('measures a turned building the same', () => {
    const found = scan([building([], { pos: [10, 0, -5], yaw: 30 })]);
    expect(found.tilted).toBe(0);
    expect(found.rooms.map((r) => r.area).sort((a, b) => a - b)).toEqual([12, 24, 36]);
    expect(found.rooms.filter((r) => r.breaks.length)).toHaveLength(1);
  });

  it('flags a door at an inside stair and not at an outside one', () => {
    const stair = (x, z) => ({ type: 'stairs', id: `s-${x}`, pos: [x, 0, z], size: [1, 1.5, 2], steps: 6, color: '#777777' });
    // the office's hall door is at (3, 6); one stair runs up to it inside, one stands outside
    const found = scan([building([stair(3, 4.6)]), stair(-5, 3)]);
    expect(found.doors).toHaveLength(0); // roomWalls here made openings, not door nodes
    const doored = [{ ...door('x', 6, 3), door: {} }, ...openings.slice(1)];
    const b = group('shop', [...roomWalls({ rooms, openings: doored, inside: '#555555', outside: '#333333' }), stair(3, 4.6)]);
    const again = scan([b, stair(-5, 3)]);
    expect(again.doors.map((d) => d.stair)).toEqual(['s-3']);
  });

  it('opens a wall standing through two floors only on the floor its opening starts at', () => {
    // a two-floor hall, a room off it on each floor, and one doorway, on the ground
    const tall = [
      { r: [0, 0, 6, 6], yb: 0, yt: 6 },
      { r: [6, 0, 12, 6], yb: 0, yt: 3 },
      { r: [6, 0, 12, 6], yb: 3, yt: 6 },
    ];
    const ways = [door('z', 6, 3), door('z', 0, 3)];
    const slab = box(6, 0, 12, 6, 2.8, 3, '#777777'); // the upper room's floor
    const found = scan([group('tower', [...roomWalls({ rooms: tall, openings: ways, inside: '#555555', outside: '#333333' }), slab])]);
    const off = found.rooms.filter((r) => Math.hypot(r.at[0] - 9, r.at[1] - 3) < 0.6).sort((p, q) => p.y - q.y);
    expect(off.map((r) => r.kind)).toEqual(['room', 'sealed']);
  });

  it('flags floor the AI cannot walk to: two doors facing across a hall close it', () => {
    // two rooms either side of a dead-end hall 2.4 m wide, its one way out at the west end
    const facing = [
      { r: [0, 0, 6, 6], yb: 0, yt: 3 },
      { r: [0, 8.4, 6, 14.4], yb: 0, yt: 3 },
      { r: [-8, 6, 10, 8.4], yb: 0, yt: 3 },
    ];
    const leaf = (c, at) => ({ axis: 'x', c, at, w: 1, y: 0, h: 2.1, door: {} });
    const made = (southAt) =>
      group('block', roomWalls({ rooms: facing, openings: [leaf(6, 3.1), leaf(8.4, southAt), { axis: 'z', c: -8, at: 7.2, w: 1.2, y: 0, h: 2.1 }], inside: '#555555', outside: '#333333' }));
    // (whether a pair meets depends on where the leaves fall on the nav grid's cells: this one does)
    const cut = scan([made(3.2)]).rooms.filter((r) => r.breaks.some((b) => b.startsWith("AI can't reach")));
    // the hall past the pair, and both rooms behind it
    expect(cut.map((r) => r.kind).sort()).toEqual(['hall', 'room', 'room']);
    // one door moved along the hall: the leaves no longer meet
    const apart = scan([made(5)]).rooms.filter((r) => r.breaks.length);
    expect(apart).toEqual([]);
  });

  it('does not take the tops of seats for floor the AI cannot reach', () => {
    // seating across the back half of the office, its top at seat height
    const seats = box(0.1, 0.1, 5.9, 3.4, 0, 0.48, '#886644');
    const office = at(scan([building([seats])]), 3, 3);
    expect(office.breaks.filter((b) => b.startsWith('AI'))).toEqual([]);
  });
});
