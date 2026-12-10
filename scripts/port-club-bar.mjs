// The Dockers' Club's bar room fittings, built for it (used by port-club.mjs, in the club's
// frame): the one long bar, the snug's screen and benches.
//
// - The bar: one counter along the room, returned to the back wall at its garden end; its
//   lobby end is the staff's way in. Dark paneled front, a polished top with a lip over it, a
//   brass foot rail, two pump clusters, drip mats, stacked glasses, pendant lamps over it.
// - The snug: a timber screen above the eye off the front wall, so nothing sees from the
//   lobby through to the garden door; benches round its corner, two round tables.
import { box, drawn } from './mapkit/nodes.mjs';

const DARK = '#4a2c20'; // the carcass
const PANEL = '#5d382a';
const TOP = '#7b4a2e'; // the polished top
const BRASS = '#b9924a';
const SEAT = '#5a1f26'; // the club's maroon
const METAL = '#2f3337';
const GLASS = '#c9d3d6';

/** The counter: [x0, x1] along the room, z0 its staff side, zw the back wall's face. */
export const BAR = { x0: -4, x1: 6.5, z0: 0, zw: -2.4 };

export function clubBar() {
  const n = [];
  const put = (id, node) => n.push({ id: `club-bar-${id}`, ...node });
  const { x0, x1, z0, zw } = BAR;
  const D = 0.5; // the carcass's depth
  // the long run, and the return to the back wall; the tops meet without crossing
  put('body', box(x0, z0, x1, z0 + D, 0, 1.04, DARK));
  put('return', box(x1 - D, zw, x1, z0, 0, 1.04, DARK));
  put('top', box(x0 - 0.06, z0 - 0.08, x1 + 0.12, z0 + D + 0.14, 1.04, 1.11, TOP));
  put('return-top', box(x1 - D - 0.08, zw, x1 + 0.12, z0 - 0.08, 1.04, 1.11, TOP));
  // the front: plinth, framed panels, a brass strip under the top, the foot rail
  put('plinth', drawn(x0 - 0.02, z0 + D, x1 + 0.03, z0 + D + 0.03, 0, 0.12, METAL));
  put('plinth-return', drawn(x1, zw, x1 + 0.03, z0 + D, 0, 0.12, METAL));
  const panels = 11;
  const w = (x1 - x0) / panels;
  for (let k = 0; k < panels; k++)
    put(
      `panel-${k + 1}`,
      drawn(x0 + k * w + 0.08, z0 + D, x0 + (k + 1) * w - 0.08, z0 + D + 0.025, 0.2, 0.92, PANEL),
    );
  for (let k = 0; k < 2; k++) {
    const a = zw + 0.1 + k * 1.2;
    put(`panel-return-${k + 1}`, drawn(x1, a, x1 + 0.025, a + 1.08, 0.2, 0.92, PANEL));
  }
  put('strip', drawn(x0, z0 + D, x1, z0 + D + 0.02, 0.97, 1.0, BRASS));
  put('rail', drawn(x0 + 0.1, z0 + D + 0.14, x1 - 0.1, z0 + D + 0.18, 0.2, 0.24, BRASS));
  for (let k = 0; k < 6; k++) {
    const x = x0 + 0.4 + (k * (x1 - x0 - 0.8)) / 5;
    put(
      `rail-post-${k + 1}`,
      drawn(x - 0.02, z0 + D + 0.03, x + 0.02, z0 + D + 0.14, 0.205, 0.235, BRASS),
    );
  }
  // the pumps: a brass bar on two legs with four handles, twice
  for (const [k, x] of [-1.6, 3.4].entries()) {
    const z = z0 + 0.1;
    for (const s of [-1, 1])
      put(
        `pump-${k}-leg-${s}`,
        drawn(x + s * 0.3 - 0.03, z - 0.03, x + s * 0.3 + 0.03, z + 0.03, 1.11, 1.36, BRASS),
      );
    put(`pump-${k}-bar`, drawn(x - 0.42, z - 0.04, x + 0.42, z + 0.04, 1.36, 1.43, BRASS));
    for (const [j, c] of ['#7a2a2a', '#1d1e21', '#3f6b43', '#c8a24b'].entries()) {
      const hx = x - 0.3 + j * 0.2;
      put(
        `pump-${k}-handle-${j}`,
        drawn(hx - 0.025, z - 0.025, hx + 0.025, z + 0.025, 1.43, 1.62, c),
      );
      put(
        `pump-${k}-spout-${j}`,
        drawn(hx - 0.015, z - 0.16, hx + 0.015, z - 0.04, 1.33, 1.355, BRASS),
      );
    }
    put(`mat-${k}`, drawn(x - 0.4, z + 0.12, x + 0.4, z + 0.4, 1.11, 1.125, METAL));
    // clean glasses beside them
    for (let j = 0; j < 6; j++) {
      const gx = x + 0.65 + (j % 3) * 0.1;
      const gz = z + (j > 2 ? 0.12 : 0);
      put(`glass-${k}-${j}`, {
        type: 'cylinder',
        pos: [gx, 1.11, gz],
        radius: 0.035,
        height: 0.13,
        sides: 6,
        color: GLASS,
        collide: false,
      });
    }
  }
  // pendant lamps over the top, hung from the ceiling (3 m)
  for (const [k, x] of [-3, -0.4, 2.2, 4.8].entries()) {
    put(`lamp-${k + 1}-cord`, drawn(x - 0.01, z0 + 0.29, x + 0.01, z0 + 0.31, 2.4, 3, METAL));
    put(`lamp-${k + 1}-shade`, {
      type: 'cylinder',
      pos: [x, 2.2, z0 + 0.3],
      radius: 0.22,
      radiusTop: 0.08,
      height: 0.2,
      sides: 8,
      color: '#2f5a3a',
      collide: false,
    });
    put(
      `lamp-${k + 1}-bulb`,
      drawn(x - 0.06, z0 + 0.24, x + 0.06, z0 + 0.36, 2.14, 2.2, '#f2ecd0'),
    );
  }
  return n;
}

/** The snug in the front corner by the garden door, x from the screen to 8.7. */
export function clubSnug() {
  const n = [];
  const put = (id, node) => n.push({ id: `club-snug-${id}`, ...node });
  const sx = 5; // the screen's middle
  const [z0, z1] = [2, 5.4]; // its free end, the front wall's face
  put('screen', box(sx - 0.06, z0, sx + 0.06, z1, 0, 2.05, DARK));
  put('screen-cap', drawn(sx - 0.1, z0 - 0.04, sx + 0.1, z1, 2.05, 2.12, TOP));
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const a = z0 + 0.1 + k * 1.1;
      const [p, q] = s < 0 ? [sx - 0.08, sx - 0.06] : [sx + 0.06, sx + 0.08];
      put(`screen-panel-${s}-${k}`, drawn(p, a, q, a + 1, 1.0, 1.95, PANEL));
    }
  // the benches: one along the front wall under the window, one along the screen
  const bench = (id, [x0, a, x1, b], [bx0, ba, bx1, bb]) => {
    put(`${id}-base`, box(x0, a, x1, b, 0, 0.4, DARK));
    put(`${id}-cushion`, box(x0, a, x1, b, 0.4, 0.5, SEAT));
    put(`${id}-back`, box(bx0, ba, bx1, bb, 0.5, 0.95, SEAT));
  };
  bench('wall', [5.6, 4.85, 8.6, 5.4], [5.6, 5.28, 8.6, 5.4]);
  bench('screen', [5.08, 2.9, 5.6, 5.4], [5.08, 2.9, 5.2, 5.4]);
  for (const [k, [x, z]] of [
    [6.4, 4.1],
    [8.0, 4.1],
  ].entries()) {
    put(`table-${k + 1}`, { type: 'prefab', prefab: 'pub-table', pos: [x, 0, z], yaw: k * 140 });
  }
  return n;
}
