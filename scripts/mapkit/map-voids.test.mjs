import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyKeep, findSeen, findVoids } from '../map-voids.mjs';
import { writeGenerated } from './generated.mjs';
import { box } from './nodes.mjs';
import { build, flatTerrain, lib } from './sim.mjs';

/** A hole in the ground, walled and roofed, for a room below ground. */
function holed() {
  const terrain = { ...flatTerrain(0, 10), holes: [] };
  for (let i = 1; i < 9; i++) for (let j = 3; j < 7; j++) terrain.holes.push([i, j]);
  return terrain;
}
const shell = [
  box(-8, -4, 8, -3.9, -8.4, 0, '#888888'),
  box(-8, 3.9, 8, 4, -8.4, 0, '#888888'),
  box(-8, -3.9, -7.9, 3.9, -8.4, 0, '#888888'),
  box(7.9, -3.9, 8, 3.9, -8.4, 0, '#888888'),
  box(-8.2, -4.2, 8.2, 4.2, 0, 0.3, '#888888'),
];
/** Two floors below ground, `gap` meters apart, with `under` (a floor below) or nothing. */
function voids(gap, { under = false, extra = [] } = {}) {
  const map = build(
    [
      ...shell,
      box(-7.9, -3.9, -gap / 2, 3.9, -4.4, -4, '#888888'),
      box(gap / 2, -3.9, 7.9, 3.9, -4.4, -4, '#888888'),
      ...(under ? [box(-7.9, -3.9, 7.9, 3.9, -8.4, -8, '#888888')] : []),
      ...extra,
    ],
    holed(),
  ).map;
  return findVoids(map).map((r) => r.kind);
}

describe('map-voids', () => {
  it('passes floors that meet', () => expect(voids(0)).toEqual([]));
  it('finds a slit between two floors', () => expect(voids(0.2)).toContain('void'));
  it('finds a crack: a slit with a floor under it', () =>
    expect(voids(0.06, { under: true })).toContain('crack'));
  it("passes floors that meet on a line a ray down can land on exactly", () =>
    expect(voids(0, { under: true })).toEqual([]));
  it("doesn't take a handrail's bar at the floor's height for floor", () => {
    // a 1.2 m well between the floors, a 6 cm bar along its edge, its top level with them
    const bar = box(-0.52, -3.9, -0.46, 3.9, -4.05, -4, '#333333');
    expect(voids(1.2, { under: true, extra: [bar] })).toEqual([]);
  });
  it('but a ledge as wide as a foot across the same slit is floor: a crack', () => {
    const ledge = box(-0.52, -3.9, -0.3, 3.9, -4.05, -4, '#333333');
    expect(voids(1.2, { under: true, extra: [ledge] })).toContain('crack');
  });
});

describe('seen past an edge', () => {
  /** A floor over open ground that stops `gap` short of a drawn building, an invisible barrier on the line. */
  const seen = (gap) => {
    const raw = {
      formatVersion: lib.MAP_FORMAT_VERSION,
      id: 'seen-test',
      name: 'Seen test',
      environment: { sky: '#a9b2b6', fogNear: 45, fogFar: 120 },
      terrain: holed(),
      nodes: [
        box(-8.2, -4.2, 4, 4.2, -0.3, 0.1, '#888888'),
        box(4, -4.2, 4.1, 4.2, 0, 6, '#888888', { invisible: true }),
        box(4 + gap, -4.2, 9, 4.2, 0, 6, '#888888', { collide: false }),
      ],
      zones: [],
    };
    return findSeen(lib.loadById(lib.MAP_FORMAT, { 'content/maps/seen-test.json': raw }).get('seen-test'));
  };
  it('finds a floor that stops short of the building behind it', () =>
    expect(seen(0.3).map((r) => r.kind)).toEqual(['seen']));
  it('passes one that reaches it', () => expect(seen(0)).toEqual([]));
});

describe('leaks', () => {
  /** A room below ground, its roof open over a stair; `over`: a second flight climbing above it. */
  const seen = (over) =>
    findVoids(
      build(
        [
          ...shell.slice(0, 4),
          box(-7.9, -3.9, 7.9, 3.9, -4.4, -4, '#888888'),
          box(-8.2, -4.2, -2, 4.2, 0, 0.3, '#888888'),
          box(4, -4.2, 8.2, 4.2, 0, 0.3, '#888888'),
          box(-2, -4.2, 4, -1.4, 0, 0.3, '#888888'),
          box(-2, 1.4, 4, 4.2, 0, 0.3, '#888888'),
          ...(over ? [{ type: 'stairs', pos: [1, 0.3, 0], size: [2.8, 3.6, 6], yaw: 90, thickness: 0.35, color: '#888888' }] : []),
        ],
        holed(),
      ).map,
    ).filter((r) => r.kind === 'leak');
  it('a stairwell open to the sky is none', () => expect(seen(false)).toEqual([]));
  it('nor is one with a second flight climbing over it', () => expect(seen(true)).toEqual([]));
});

describe('the keep list', () => {
  const rows = [
    { kind: 'crack', pos: [5, 3, 5], text: '' },
    { kind: 'crack', pos: [50, 3, 5], text: '' },
    { kind: 'leak', pos: [5, -2, 5], text: '' },
  ];
  it('keeps what lies in an entry of its kind, and names entries that keep nothing', () => {
    const keep = [
      { kind: 'crack', area: [0, 0, 10, 10], why: 'on purpose' },
      { kind: 'crack', area: [100, 100, 110, 110], why: 'moved away' },
    ];
    const r = applyKeep(rows, keep);
    expect(r.kept).toBe(1);
    expect(r.rows.map((x) => x.pos[0])).toEqual([50, 5]);
    expect(r.stale).toEqual([keep[1]]);
  });
  it('a height range keeps only what lies in it', () => {
    const r = applyKeep(rows, [{ kind: 'crack', area: [0, 0, 10, 10], y: [5, 9], why: '' }]);
    expect(r.kept).toBe(0);
  });
});

describe('the generators’ gate', () => {
  const dirs = [];
  afterEach(() => {
    process.exitCode = 0;
    vi.restoreAllMocks();
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  /** writeGenerated on a map of two floors `gap` apart below ground, as a dry run. */
  async function gate(gap) {
    const dir = mkdtempSync(join(tmpdir(), 'voids-gate-'));
    dirs.push(dir);
    const said = [];
    vi.spyOn(console, 'log').mockImplementation((s) => said.push(String(s)));
    process.exitCode = 0;
    await writeGenerated({
      file: join(dir, 'voids-gate.json'),
      map: {
        formatVersion: lib.MAP_FORMAT_VERSION,
        id: 'voids-gate',
        name: 'Voids gate',
        environment: { sky: '#a9b2b6', fogNear: 45, fogFar: 120 },
        terrain: holed(),
        nodes: [
          {
            type: 'group',
            name: 'Below',
            pos: [0, 0, 0],
            nodes: [
              ...shell,
              box(-7.9, -3.9, -gap / 2, 3.9, -4.4, -4, '#888888'),
              box(gap / 2, -3.9, 7.9, 3.9, -4.4, -4, '#888888'),
              box(-7.9, -3.9, 7.9, 3.9, -8.4, -8, '#888888'),
            ],
          },
        ],
        zones: [],
      },
      by: join(dir, 'gen.mjs'),
      root: dir,
      argv: ['--dry-run'],
    });
    return { said: said.join('\n'), code: process.exitCode };
  }
  it('fails a map with a crack, and says it is not ready', async () => {
    const r = await gate(0.06);
    expect(r.code).toBe(1);
    expect(r.said).toMatch(/[1-9]\d* cracks/);
    expect(r.said).toMatch(/NOT READY FOR REVIEW \(.*[1-9]\d* voids/);
  });
  it('passes the same map with its floors meeting', async () => {
    const r = await gate(0);
    expect(r.code).toBe(0);
    expect(r.said).toMatch(/overlap and voids checks passed/);
  });
});
