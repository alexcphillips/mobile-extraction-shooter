// The overlap check (scripts/map-overlaps.mjs) on small made-up maps: walls count as solids,
// and a building set into its neighbor is flagged as `inside` (the user's report, 2026-12-02:
// a welding shop built a meter into the tire shop beside it passed, as walls were left out and
// thin parts may cut each other as joints).
import { describe, expect, it } from 'vitest';
import { checkMap } from '../map-overlaps.mjs';
import { buildingKit } from './building.mjs';
import { standOut } from './joins.mjs';
import { box, group, prefab } from './nodes.mjs';
import { roomWalls, union } from './rooms.mjs';
import { lib, loadPrefabs } from './sim.mjs';

/** A flat map with these nodes. */
const mapOf = (nodes) => ({
  formatVersion: 4,
  id: 'test',
  name: 'test',
  environment: { sky: '#9fb3c8', fogNear: 48, fogFar: 120 },
  terrain: {
    origin: [-40, -40],
    cellSize: 4,
    heights: Array.from({ length: 21 }, () => Array.from({ length: 21 }, () => 0)),
    color: '#6b7a4a',
  },
  nodes,
  zones: [],
});

/** A one-room building x0..x1, z0..z1, its door on +z. */
const shed = (name, x0, z0, x1, z1, h = 3, floor = '#888888') =>
  group(
    name,
    roomWalls({
      floor,
      rooms: [{ r: [x0, z0, x1, z1], yb: 0, yt: h }],
      openings: [{ axis: 'x', c: z1, at: (x0 + x1) / 2, w: 1, y: 0, h: 2.1 }],
      inside: '#999999',
      outside: '#999999',
    }),
  );

const kinds = (nodes) => checkMap(mapOf(nodes), 'test').rows.map((r) => r.kind);

describe('the overlap check', () => {
  it('flags a building set into its neighbor', () => {
    // a meter of each inside the other, the second set back 2 m: their walls cross outlines
    expect(kinds([shed('A', 0, 0, 10, 8), shed('B', 9, 2, 19, 10)])).toContain('inside');
  });

  it('flags a fence run through a wall, not one ending on it', () => {
    const fence = (x) => prefab('palisade-fence', x, 4);
    expect(kinds([shed('A', 0, 0, 10, 8), fence(10.5)])).toContain('clash');
    expect(kinds([shed('A', 0, 0, 10, 8), fence(11.66)])).toEqual([]);
  });

  it('flags two buildings run together in line', () => {
    // the same depth: their long walls lie along each other, which is an overlap
    expect(kinds([shed('A', 0, 0, 10, 8), shed('B', 9, 0, 19, 8)]).length).toBeGreaterThan(0);
  });

  it('passes two buildings standing apart', () => {
    expect(kinds([shed('A', 0, 0, 10, 8), shed('B', 11, 0, 21, 8)])).not.toContain('inside');
  });

  it('passes a room built whole inside a shell', () => {
    expect(kinds([shed('Shell', 0, 0, 20, 12, 5), shed('Room', 3, 3, 9, 8)])).not.toContain(
      'inside',
    );
  });

  it('passes a floor built over another', () => {
    const upper = group(
      'Upper',
      roomWalls({
        rooms: [{ r: [0, 0, 10, 8], yb: 3, yt: 6 }],
        openings: [],
        inside: '#999999',
        outside: '#999999',
      }),
    );
    expect(kinds([shed('Lower', -2, 0, 8, 8), upper])).not.toContain('inside');
  });

  it('counts walls as solids: a crate pushed into a wall is an overlap', () => {
    expect(kinds([shed('A', 0, 0, 10, 8), prefab('crate', 5, -0.2, { id: 'crate' })])).toContain(
      'overlap',
    );
  });

  it('flags a building with no floor, the grass showing through', () => {
    expect(kinds([shed('A', 0, 0, 10, 8, 3, false)])).toContain('bare');
  });

  it("passes a building with roomWalls' floor", () => {
    expect(kinds([shed('A', 0, 0, 10, 8)])).not.toContain('bare');
  });

  // A stairwell down through the floor (Calder's hotel, 2026-12-09): the flight fills it.
  const stairwell = (stairs) =>
    group('A', [
      ...shed('A', 0, 0, 10, 8, 3, false).nodes,
      ...union([[0, 0, 10, 8]], [[4, 2, 6, 6]], 0, 0.04, '#888888', { collide: false }),
      ...(stairs
        ? [{ type: 'stairs', pos: [5, -3, 4], size: [2, 3.04, 4], color: '#777777' }]
        : []),
    ]);

  it('passes a stairwell whose flight comes up to the floor', () => {
    expect(kinds([stairwell(true)])).not.toContain('bare');
  });

  it('flags the same hole in the floor with no stairs in it', () => {
    expect(kinds([stairwell(false)])).toContain('bare');
  });

  // An inspection pit in an engine shed (Blackwater's rail depot): its own floor below the shed's.
  const pit = (holes) => {
    const map = mapOf([
      group('A', [
        ...shed('A', 0, 0, 10, 8, 3, false).nodes,
        ...union([[0, 0, 10, 8]], [[4, 2, 8, 6]], 0, 0.04, '#888888', { collide: false }),
        box(4, 2, 8, 6, -1.8, -1.6, '#777777'),
      ]),
    ]);
    map.terrain.holes = holes;
    return checkMap(map, 'test').rows.map((r) => r.kind);
  };

  it('passes a pit with its own floor where the ground is cut away', () => {
    expect(pit([[11, 10], [11, 11]])).not.toContain('bare');
  });

  it('flags the same pit with the ground still over it', () => {
    expect(pit([])).toContain('bare');
  });

  it("flags a building set into another's open bay (a roof on columns, no walls)", () => {
    // a store 0..10 with its bay 10..20 open, roofed; the neighbor's wall stands in the bay
    const store = group('Store', [
      ...roomWalls({
        rooms: [{ r: [0, 0, 10, 8], yb: 0, yt: 4 }],
        openings: [{ axis: 'x', c: 8, at: 5, w: 3, y: 0, h: 3 }],
        inside: '#999999',
        outside: '#999999',
        floor: '#888888',
      }),
      box(10, 0, 20, 8, 4, 4.2, '#777777'),
      box(19.6, 0, 20, 0.4, 0, 4, '#555555'),
      box(19.6, 7.6, 20, 8, 0, 4, '#555555'),
    ]);
    expect(kinds([store, shed('B', 16, 2, 26, 10)])).toContain('inside');
  });

  it('flags two buildings whose walls cross, however little (no joint allowance between them)', () => {
    // B's corner 0.8 m into A's: their walls cross in an X
    expect(kinds([shed('A', 0, 0, 10, 8), shed('B', 9.2, 7.2, 19, 15)])).toContain('clash');
  });

  it("passes a wall that ends inside another building's wall (a T, as a skybridge meets a block)", () => {
    const bridge = group('Bridge', [box(10, 3.9, 16, 4.1, 0, 3, '#777777')]);
    const link = group(
      'Link',
      roomWalls({
        rooms: [{ r: [10, 2, 16, 6], yb: 0, yt: 3 }],
        openings: [{ axis: 'z', c: 16, at: 4, w: 1, y: 0, h: 2.1 }],
        inside: '#999999',
        outside: '#999999',
        floor: '#888888',
      }),
    );
    expect(kinds([shed('A', 0, 0, 10, 8), bridge, link])).not.toContain('clash');
  });

  it('takes a wall strip over a window for a wall, not a floor (a lintel is short but thin)', () => {
    // 0.6 m tall and 0.2 m thick: a roof bearing on it isn't sunk into a floor (the user's
    // report, 2026-12-04: a garage's roof failed on the strip over its side window)
    // walls 2.8 m, a window's top at 2.2: the strip over it is 0.6 m, a slab's height
    const nodes = [
      ...roomWalls({
        floor: '#888888',
        rooms: [{ r: [-3.25, -3.75, 3.25, 3.75], yb: 0, yt: 2.8 }],
        openings: [{ axis: 'x', c: 3.75, at: 0.5, w: 1.4, y: 1, h: 1.2, glass: '#335566' }],
        inside: '#999999',
        outside: '#999999',
      }),
      ...buildingKit({ C: {} }).roof('roof', -3.25, 3.25, -3.75, 3.75, 2.8, 25, {
        roof: '#555555',
        gable: '#999999',
      }).nodes,
    ];
    expect(kinds([group('Garage', nodes)])).toEqual([]);
  });

  it("flags a box whose top lies level with the ground's flat triangle, unless the cell is a hole", () => {
    // the shore's case: the cell x 0..4, z 0..4 has its north-west corner down at the sea bed,
    // so its south-east triangle lies flat at 0, in the face's top
    const shore = (holes) => {
      const map = mapOf([box(0, 0, 4, 4, -6, 0, '#5d5b57', { id: 'shore-face' })]);
      map.terrain.heights[10][10] = -6;
      if (holes) map.terrain.holes = [[10, 10]];
      return checkMap(map, 'test').rows.filter((r) => r.kind === 'flicker');
    };
    expect(shore(false).map((r) => r.label)).toEqual(['shore-face  top level with the ground']);
    expect(shore(true)).toEqual([]);
  });

  it('passes a top level with the ground under something standing on it (a pile under a deck)', () => {
    const pile = box(1.75, 1.75, 2.25, 2.25, -6, 0, '#5a5d60', { id: 'pile' });
    const deck = box(0, 0, 4, 4, 0, 0.15, '#5f6a4f', { id: 'deck' });
    expect(kinds([pile, deck]).filter((k) => k === 'flicker')).toEqual([]);
  });

  it('still flags a post sunk into a floor slab', () => {
    const slab = box(0, 0, 4, 4, 1, 1.2, '#999999', { id: 'slab' });
    const post = box(1.95, 1.95, 2.05, 2.05, 1.1, 2, '#777777', { id: 'post' });
    expect(kinds([slab, post])).toEqual(['floor']);
  });

  it('flags furniture set at the ground in a floor: one level with it, and one only drawn', () => {
    // the user's report, 2026-12-09: the North Checkpoint guardhouse's desk and crate
    const desk = prefab('metal-desk', 2, 2, { id: 'desk' });
    const raised = box(0, 0, 4, 4, 0, 0.3, '#999999', { id: 'raised' });
    expect(kinds([raised, desk])).toEqual(['floor']);
    expect(kinds([{ ...raised, collide: false }, desk])).toEqual(['floor']);
    const onIt = { ...desk, pos: [2, 0.3, 2] };
    expect(kinds([raised, onIt])).toEqual([]);
    // a building's own thin drawn floor is stood in, as everywhere
    expect(kinds([box(0, 0, 4, 4, 0, 0.04, '#999999', { collide: false }), desk])).toEqual([]);
  });

  // Joinery (mapkit/joins.mjs; the user's notes, 2026-12-10).
  const wallX = (x0, x1, h = 3) => box(x0, -0.1, x1, 0.1, 0, h, '#888888');
  it('flags a crack between two walls in line, not walls that meet or a doorway', () => {
    expect(kinds([wallX(0, 4), wallX(4.005, 8, 5)])).toEqual(['crack']);
    expect(kinds([wallX(0, 4), wallX(4, 8, 5)])).toEqual([]);
    expect(kinds([wallX(0, 4), wallX(5, 8, 5)])).toEqual([]);
    // the corner of a half wall: its end short of the other's side
    expect(kinds([wallX(0, 4, 1), box(4.006, -3, 4.2, 3, 0, 1, '#888888')])).toEqual(['crack']);
  });
  it('flags two pieces of one floor off level, not two of different floors', () => {
    const floor = (z0, z1, y, color = '#888888') => box(0, z0, 4, z1, y - 0.2, y, color);
    const low = (n) => ({ ...n, pos: [n.pos[0], n.pos[1] - 0.002, n.pos[2]] });
    expect(kinds([floor(0, 3, 3), low(floor(3, 6, 3))])).toEqual(['crack']);
    expect(kinds([floor(0, 3, 3), floor(3, 6, 3)])).toEqual([]);
    expect(kinds([floor(0, 3, 3), low(floor(3, 6, 3, '#333333'))])).toEqual([]);
  });
  it('flags wall decor cut by a ceiling, not decor under it', () => {
    const roof = box(-4, 0, 4, 4, 3, 3.25, '#888888');
    const board = (y) => prefab('dartboard', 0, 0.5, { id: 'darts' }, y);
    expect(kinds([roof, board(1.3)])).toContain('decor');
    expect(kinds([roof, board(0)])).toEqual([]);
  });
  it('flags a chair reaching into a wall, not one clear of it', () => {
    const wall = box(-4, 0.4, 4, 0.6, 0, 3, '#888888');
    const chair = (z) => prefab('folding-chair', 0, z, { id: 'chair', yaw: 180 });
    expect(kinds([wall, chair(0.2)])).toEqual(['inwall']);
    expect(kinds([wall, chair(0)])).toEqual([]);
  });
  it('the generators stand furniture out of a wall, turned groups too', () => {
    const map = mapOf([
      group(
        'room',
        [box(-4, 0.4, 4, 0.6, 0, 3, '#888888'), prefab('folding-chair', 0, 0.2, { yaw: 180 })],
        { yaw: 35, pos: [3, 0, 2] },
      ),
    ]);
    expect(checkMap(structuredClone(map), 'test').rows.map((r) => r.kind)).toEqual(['inwall']);
    expect(standOut(lib, map, loadPrefabs())).toBe(1);
    expect(checkMap(map, 'test').rows).toEqual([]);
  });
});
