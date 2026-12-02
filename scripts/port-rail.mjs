// The rail yard south of the Maintenance Facility (the user's call: the open ground there
// needed something that makes sense, "train cars leading into an inaccessible tunnel on the
// west side"), used by gen-port.mjs. Not in the image: ours, like the Coast Guard.
//
// - The tunnel: a twin-arch concrete portal in the map's west edge, the hill raised over it
//   (gen-port's height). One arch is shut by steel doors; the other has a leaf gone, open
//   onto darkness, but the map's edge stands in it: it reads as going somewhere, and nobody
//   goes in.
// - Two tracks run east from the arches across the open ground to buffer stops short of the
//   ring road. A stalled switcher with a log flatcar and boxcars stands on the north track,
//   more cars on the south one; the gaps between cars are staggered, so the yard is crossed
//   through them, and the corridor between the tracks is broken by a signal and stores.
// - The goods shed: on a raised floor behind a loading bank along the south track (a flatcar
//   at it, being unloaded), a goods door onto the bank, a back door down steps to the coast
//   road side, so it's a way through. Steps at the bank's west end.
//
// In map coordinates. No loot yet: the user's.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

/** The tracks' middles (z), and where the yard's ground lies, for keeping trees off it. */
export const RAIL = { north: 286.5, south: 293.5, area: [0, 279, 96, 306] };

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w, y) => ({ axis, c, at, w, y, h: 1.2, glass: C['ship-glass'] });

export function railYard({ C }) {
  const n = [];
  const concrete = '#8c8a84';
  const dark = '#6f6d68';
  const rust = '#6b4a32';
  const { north: TA, south: TB } = RAIL;

  // --- the portal, its face x 0..1.6 against the map's edge, z 281..299.5
  const [F0, F1] = [0, 1.6];
  const archA = [TA - 2.6, TA + 2.6];
  const archB = [TB - 2.6, TB + 2.6];
  const ARCH = 6.2;
  const TOP = 9.5;
  n.push(ided('rail-portal-pier-n', box(F0, 281, F1, archA[0], 0, TOP, concrete)));
  n.push(ided('rail-portal-pier-mid', box(F0, archA[1], F1, archB[0], 0, TOP, concrete)));
  n.push(ided('rail-portal-pier-s', box(F0, archB[1], F1, 299.5, 0, TOP, concrete)));
  n.push(ided('rail-portal-lintel-a', box(F0, archA[0], F1, archA[1], ARCH, TOP, concrete)));
  n.push(ided('rail-portal-lintel-b', box(F0, archB[0], F1, archB[1], ARCH, TOP, concrete)));
  // the coping along its top and the arches' heads, drawn
  n.push(ided('rail-portal-coping', drawn(F1, 280.8, F1 + 0.2, 299.7, TOP - 0.4, TOP, dark)));
  for (const [k, [a, b]] of [
    ['a', archA],
    ['b', archB],
  ])
    n.push(
      ided(`rail-portal-head-${k}`, drawn(F1, a - 0.3, F1 + 0.12, b + 0.3, ARCH, ARCH + 0.5, dark)),
    );
  // arch A: shut steel doors, their meeting seam drawn
  n.push(ided('rail-portal-doors-a', box(0.05, archA[0], 0.2, archA[1], 0, ARCH, rust)));
  n.push(ided('rail-portal-seam-a', drawn(0.2, TA - 0.03, 0.22, TA + 0.03, 0, ARCH, '#3b2a1e')));
  // arch B: the north leaf shut, the south half open onto the dark
  n.push(ided('rail-portal-leaf-b', box(0.05, archB[0], 0.2, TB, 0, ARCH, rust)));
  n.push(ided('rail-portal-dark-b', drawn(0, TB, 0.04, archB[1], 0, ARCH, '#0d0e10')));
  // the wing walls, stepping down as they run out from the face
  for (const [s, z0, z1] of [
    ['n', 280.4, 281],
    ['s', 299.5, 300.1],
  ])
    [
      [F1, 3.4, 8],
      [3.4, 5.2, 6],
      [5.2, 7, 4],
    ].forEach(([x0, x1, h], k) =>
      n.push(ided(`rail-portal-wing-${s}${k + 1}`, box(x0, z0, x1, z1, 0, h, concrete))),
    );

  // --- the tracks: 6 m pieces from the arches east, each line to its buffer stop
  const lay = (z, x1, line) => {
    let k = 0;
    for (let x = 3.25; x + 3 <= x1; x += 6, k++)
      n.push(prefab('track', x, z, { id: `rail-track-${line}${k + 1}` }));
    const end = 3.25 + 6 * k - 3;
    n.push(prefab('buffer-stop', end + 0.55, z, { id: `rail-buffer-${line}` }));
  };
  lay(TA, 91, 'n');
  lay(TB, 79, 's');

  // --- the cars: the stalled train on the north track, cars left on the south one
  const car = (name, x, z, id, yaw = 0) => n.push(prefab(name, x, z, { id: `rail-${id}`, yaw }));
  car('switcher-loco', 24, TA, 'loco', 180);
  car('flatcar-logs', 48, TA, 'logs');
  car('boxcar', 62.5, TA, 'boxcar-1');
  car('boxcar-open', 81, TA, 'boxcar-2');
  car('boxcar', 11.5, TB, 'boxcar-3');
  car('flatcar', 33, TB, 'flatcar');
  car('boxcar', 60, TB, 'boxcar-4');
  // the corridor between the tracks: a signal, stores dropped off
  n.push(prefab('rail-signal', 37.5, 290, { id: 'rail-signal' }));
  n.push(prefab('wood-pallet-boxes', 52.5, 290.1, { id: 'rail-stores-1', yaw: 8 }));
  n.push(prefab('cable-drum-small', 71.5, 289.9, { id: 'rail-stores-2', yaw: 90 }));

  // --- the goods shed (x 26.5..37.5, z 297.6..304) on a plinth, its floor at the bank's top
  const FL = 1;
  const H = 3.6;
  const [sx0, sx1, sz0, sz1] = [26.5, 37.5, 297.6, 304];
  n.push(ided('rail-shed-plinth', box(sx0, sz0, sx1, sz1, 0, FL, concrete)));
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [sx0, sz0, sx1, sz1], yb: FL, yt: FL + H }],
      openings: [
        { axis: 'x', c: sz0, at: 32, w: 3, y: FL, h: 2.8 },
        { axis: 'x', c: sz1, at: 29, w: 1.2, y: FL, h: 2.1, door: doorOf(C, 'Goods shed back') },
        win(C, 'z', sx0, 300.8, 1.6, FL + 1.1),
        win(C, 'z', sx1, 301.5, 2.2, FL + 1.1),
        win(C, 'x', sz1, 34.5, 2, FL + 1.1),
      ],
      inside: C['ship-inside'],
      outside: '#9a6a4e',
    }),
  );
  n.push(
    ided(
      'rail-shed-roof',
      box(sx0 - 0.3, sz0 - 0.3, sx1 + 0.3, sz1 + 0.3, FL + H, FL + H + 0.25, C['shed-dark']),
    ),
  );
  // the loading bank along the south track, its canopy off the shed wall, out of reach
  const bank = [24, 40, TB + 1.9, sz0];
  n.push(ided('rail-bank', box(bank[0], bank[2], bank[1], bank[3], 0, FL, concrete)));
  n.push(
    ided(
      'rail-bank-edge',
      drawn(bank[0], bank[2] - 0.02, bank[1], bank[2], FL - 0.15, FL, '#c9b23a'),
    ),
  );
  n.push(
    ided(
      'rail-bank-canopy',
      box(bank[0], bank[2] + 0.1, bank[1], sz0, FL + H - 0.2, FL + H - 0.05, C['shed-dark']),
    ),
  );
  // steps: down from the bank's west end, and from the back door to the ground
  n.push({
    type: 'stairs',
    id: 'rail-bank-steps',
    color: dark,
    pos: [22.8, 0, (bank[2] + bank[3]) / 2],
    size: [bank[3] - bank[2], FL, 2.4],
    yaw: 90,
  });
  n.push({
    type: 'stairs',
    id: 'rail-shed-steps',
    color: dark,
    pos: [29, 0, sz1 + 1.2],
    size: [1.6, FL, 2.4],
    yaw: 180,
  });
  // inside: stock waiting to go out
  n.push(prefab('metal-shelving', sx0 + 0.6, 301, { id: 'rail-shed-shelf-1', yaw: 90 }, FL));
  n.push(prefab('metal-shelving', sx0 + 0.6, 302.4, { id: 'rail-shed-shelf-2', yaw: 90 }, FL));
  n.push(prefab('freight-crate', 33.5, 302.4, { id: 'rail-shed-crate-1', yaw: 5 }, FL));
  n.push(prefab('freight-crate', 35.6, 299.4, { id: 'rail-shed-crate-2', yaw: 90 }, FL));
  n.push(prefab('wood-pallet-boxes', 30.4, 299.2, { id: 'rail-shed-pallet' }, FL));
  // on the bank, by the flatcar
  n.push(prefab('freight-crate', 27.5, bank[2] + 1, { id: 'rail-bank-crate', yaw: 0 }, FL));
  return n;
}

/** Whether a tree at (x, z) would stand in the yard: on the tracks, the portal or the shed. */
export function inRailYard(x, z) {
  if (x < 96 && z > 280.5 && z < 299.5) return true;
  return x > 19 && x < 42 && z >= 299.5 && z < 308;
}
