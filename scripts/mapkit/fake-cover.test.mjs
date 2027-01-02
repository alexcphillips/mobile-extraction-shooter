// The fake-cover scan (scripts/map-fake-cover.mjs, 2026-11-17) on a small map: what it
// flags, what it lets pass, and the kept-on-purpose list.
import { describe, expect, it } from 'vitest';
import { scanMap } from '../map-fake-cover.mjs';
import { box, drawn, group } from './nodes.mjs';
import { flatTerrain, lib } from './sim.mjs';

const raw = (nodes) => ({
  formatVersion: lib.MAP_FORMAT_VERSION,
  id: 'fake-test',
  name: 'Fake cover test',
  environment: { sky: '#a9b2b6', fogNear: 45, fogFar: 120 },
  terrain: flatTerrain(),
  nodes,
  zones: [],
});
const log = (id, extra = {}) => ({
  type: 'cylinder',
  id,
  pos: [0, -2.7, 0],
  radius: 0.3,
  height: 6,
  pitch: 90,
  color: '#7a5a3a',
  collide: false,
  ...extra,
});
const ids = (scan) => scan.rows.map((r) => r.id).sort();

describe('fake-cover scan', () => {
  it('flags a heap someone could hide inside, unless a solid stands in it', () => {
    const heap = (id, x, h = 1.6) => ({
      type: 'hull',
      id,
      pos: [x, 0, 0],
      points: [[-1.2, 0, -1], [1.2, 0, -1], [-1.2, 0, 1], [1.2, 0, 1], [0, h, 0]],
      color: '#2b2b2c',
    });
    const inside = { type: 'box', pos: [8, 0, 0], size: [1.4, 1.2, 1.2], color: '#2b2b2c', invisible: true, stopsShots: true };
    const scan = scanMap(raw([heap('coal', 0), heap('coal-solid', 8), inside, heap('spill', -8, 0.4)]), 'fake-test', {});
    expect(scan.rows.map((r) => [r.kind, r.id])).toEqual([['heap', 'coal']]);
  });
  it('flags a drawn sheet over an opening someone would walk through, not one lying on its slab', () => {
    const slab = [box(-6, -4, -1, 4, 2, 2.3, '#888888'), box(1, -4, 6, 4, 2, 2.3, '#888888')];
    const sheet = (x0, x1) => drawn(x0, -4, x1, 4, 2.1, 2.14, '#777777', { id: 'joint' });
    const kinds = (n) => scanMap(raw([...slab, n]), 'fake-test', {}).rows.map((r) => r.kind);
    expect(kinds(sheet(-6, 6))).toEqual(['sheet']);
    expect(kinds(sheet(-6, -1))).toEqual([]);
  });
  it('flags drawn blocks, beams and logs a player would take for cover', () => {
    const scan = scanMap(
      raw([
        drawn(0, 0, 1, 1, 0, 1.2, '#888888', { id: 'crate' }),
        { ...log('lying-log'), pos: [5, -2.7, 5] },
        {
          type: 'box',
          id: 'beam',
          pos: [-5, 0.5, 5],
          size: [0.4, 0.4, 4],
          pitch: 20,
          color: '#888888',
          collide: false,
        },
      ]),
      'fake-test',
      {},
    );
    expect(ids(scan)).toEqual(['beam', 'crate', 'lying-log']);
    expect(scan.rows.find((r) => r.id === 'crate').kind).toBe('block');
  });

  it('passes solids, thin detail, things up high and drawn skins over a solid', () => {
    const scan = scanMap(
      raw([
        box(0, 0, 1, 1, 0, 1.2, '#888888', { id: 'solid-crate' }),
        drawn(3, 0, 3.05, 1, 0, 1.2, '#888888', { id: 'thin-rail' }),
        drawn(6, 0, 7, 1, 3.0, 4.0, '#888888', { id: 'sign-up-high' }),
        box(9, 0, 10, 1, 0, 1.2, '#888888', { id: 'hidden', invisible: true, stopsShots: true }),
        drawn(8.95, -0.05, 10.05, 1.05, 0, 1.25, '#888888', { id: 'skin-over-hidden' }),
      ]),
      'fake-test',
      {},
    );
    expect(ids(scan)).toEqual([]);
  });

  it('reports shapes kept drawn on purpose apart, with the reason', () => {
    const scan = scanMap(
      raw([drawn(0, 0, 1, 1, 0, 1.2, '#888888', { id: 'kept-crate' })]),
      'fake-test',
      {
        'kept-crate': 'a test',
      },
    );
    expect(scan.rows).toEqual([]);
    expect(scan.kept.map((r) => [r.id, r.reason])).toEqual([['kept-crate', 'a test']]);
  });

  it('places shapes in a turned group where they stand', () => {
    const scan = scanMap(
      raw([
        group('turned', [drawn(1.5, -0.5, 2.5, 0.5, 0, 1.2, '#888888', { id: 'c' })], {
          pos: [10, 0, 0],
          yaw: 90,
        }),
      ]),
      'fake-test',
      {},
    );
    const [r] = scan.rows;
    // local (2, 0) turned 90°: +x goes to −z
    expect(r.x).toBeCloseTo(10, 1);
    expect(r.z).toBeCloseTo(-2, 1);
  });
});
