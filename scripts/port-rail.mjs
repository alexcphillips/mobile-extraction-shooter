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
// - The goods shed and its loading bank along the south track: scripts/port-goods-shed.mjs.
//
// - Loot and the numbered boxcars: see their notes below.
//
// In map coordinates.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { RAIL_FREIGHT, goodsShed } from './port-goods-shed.mjs';

/** The tracks' middles (z), and where the yard's ground lies, for keeping trees off it. */
export const RAIL = { north: 286.5, south: 293.5, area: [0, 279, 96, 306] };
/**
 * The Rail Tunnel extraction (gen-port.mjs EXTRACTS, no backpack): the ground in front of the
 * one low hole the collapse leaves beside the shut leaf, so you step up to the squeeze.
 * [x0, z0, x1, z1].
 */
export const RAIL_SQUEEZE = [0.25, 293.55, 1.3, 294.55];

const ided = (id, node) => ({ id, ...node });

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
  // The vault has come down in the open half: the fall fills it from the floor to the arch,
  // leaving one low hole beside the shut leaf, about 1.1 m wide and 1.7 m high, the track
  // running into it. Only the hole shows the dark. Too tight for a pack: the Rail Tunnel
  // extraction (no backpack). The fall's spill stays off the ties.
  n.push(ided('rail-portal-dark-b', drawn(0, TB, 0.04, 294.6, 0, 1.7, '#0d0e10')));
  n.push(prefab('tunnel-rubble', 0, (TB + archB[1]) / 2, { id: 'rail-portal-rubble' }));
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
  car('boxcar-open', 62.5, TA, 'boxcar-1');
  car('boxcar-open', 81, TA, 'boxcar-2');
  car('boxcar-ajar', 11.5, TB, 'boxcar-3');
  car('flatcar', 33, TB, 'flatcar');
  car('boxcar-ajar', 60, TB, 'boxcar-4');
  // Each boxcar carries its number on both sides, so a quest can send you to find one car
  // among them, and each can be climbed into: two wide open, two with their doors ajar, the
  // gaps staggered so no line runs through (the user's calls). The marker is on the middle
  // of its floor, in reach from either door.
  for (const [id, num, x, z] of BOXCARS) {
    n.push(...carNumber(`rail-${id}`, num, x, z));
    n.push({ type: 'questMarker', id: `port-quest-car-${num}`, pos: [x, CAR_FLOOR, z] });
  }
  // the corridor between the tracks: a signal, stores dropped off
  n.push(prefab('rail-signal', 37.5, 290, { id: 'rail-signal' }));
  n.push(prefab('wood-pallet-boxes', 52.5, 290.1, { id: 'rail-stores-1', yaw: 8 }));
  n.push(prefab('cable-drum-small', 71.5, 289.9, { id: 'rail-stores-2', yaw: 90 }));

  // --- loot along the yard, besides the shed's crates: a gang's chest by the signal, oil and
  // hoses by the cable drum, the open boxcar's load (players climb in, the AI doesn't), the
  // flatcar being unloaded, and the tunnel's lineside relay cabinet (grid electrical, not
  // office: looting.md)
  n.push(prefab('tool-chest', 40, 290.3, { id: 'rail-gang-chest' }));
  n.push(spot('rail-drum-hydraulics', 73.4, 0, 289.7, 'hydraulics', 0.35));
  n.push(prefab('freight-crate', 76.4, TA, { id: 'rail-boxcar-2-crate', yaw: 90 }, CAR_FLOOR));
  // the other cars' freight, stood at the ends so the doorways stay clear
  const load = (name, x, z, id, yaw = 0) =>
    n.push(prefab(name, x, z, { id: `rail-${id}`, yaw }, CAR_FLOOR));
  load('freight-crate', 57.2, TA, 'boxcar-1-crate', 90);
  load('wood-pallet-boxes', 67.8, TA + 0.6, 'boxcar-1-pallet', 6);
  load('wood-pallet-boxes', 7, TB - 0.7, 'boxcar-3-pallet-1', 90);
  load('wood-pallet-boxes', 16.2, TB + 0.6, 'boxcar-3-pallet-2', -7);
  load('freight-crate', 65.2, TB, 'boxcar-4-crate', -90);
  load('wood-pallet-boxes', 55.3, TB - 0.6, 'boxcar-4-pallet', 8);
  n.push(spot('rail-boxcar-2-cargo', 85.2, 1.3, TA + 0.6, RAIL_FREIGHT, 0.4));
  n.push(spot('rail-flatcar-cargo', 36.5, 1.45, TB, RAIL_FREIGHT, 0.4));
  n.push(
    prefab('electrical-cabinet', 4.3, 281.3, {
      id: 'rail-relay-cabinet',
      loot: { container: 'electrical-cabinet', mix: GRID_MIX },
    }),
  );

  // --- the goods shed and its loading bank (port-goods-shed.mjs)
  n.push(...goodsShed({ C, spot }));
  return n;
}

/** Grid electrics roll the substation's table (looting.md). */
const GRID_MIX = { tables: { substation: 0.8, industrial: 0.2 }, empty: 0.15 };

/** A loose item's spot: a table's id, or a mix of tables. */
const spot = (id, x, y, z, loot, chance) => ({
  type: 'lootSpawn',
  id,
  pos: [x, y, z],
  ...(typeof loot === 'string' ? { lootTable: loot } : { mix: loot }),
  chance,
});

/** The boxcars' floor. */
const CAR_FLOOR = 1.3;

/** The boxcars: [car id, number, x, z]. The numbers are what a quest names. */
const BOXCARS = [
  ['boxcar-1', '4417', 62.5, RAIL.north],
  ['boxcar-2', '3086', 81, RAIL.north],
  ['boxcar-3', '5520', 11.5, RAIL.south],
  ['boxcar-4', '7193', 60, RAIL.south],
];

const MARKS = '#d8d0c0';
/** Seven-segment strokes, stencil style (each stroke stops short of the next). */
const SEGS = {
  0: 'abcdef',
  1: 'bc',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};

/**
 * A boxcar's number on both sides, under the marks plate between the end posts (the boxcar
 * prefab, yaw 0: the north side's plate at x −4.5, the south side's at +4.5), read left to
 * right from each side. Drawn strokes 1 cm proud of the body (the map kit rounds to cm).
 */
function carNumber(id, num, cx, cz) {
  // a hairline gap between strokes: wider gaps made a 1 read as a colon
  const [W, H, T, G, GAP] = [0.32, 0.62, 0.07, 0.01, 0.1];
  const [y0, F] = [2.4, 1.6];
  const width = num.length * W + (num.length - 1) * GAP;
  const parts = [];
  for (const side of [-1, 1]) {
    // looking at the north side (−z) you face south, so the number runs toward −x
    const dir = side < 0 ? -1 : 1;
    const start = cx + side * 4.5 - (dir * width) / 2;
    const [z0, z1] = side < 0 ? [cz - F - 0.01, cz - F] : [cz + F, cz + F + 0.01];
    [...num].forEach((digit, k) => {
      const u0 = start + dir * k * (W + GAP);
      const xs = (a, b) => (dir > 0 ? [u0 + a, u0 + b] : [u0 - b, u0 - a]);
      const mid = H / 2;
      const strokes = {
        a: [0, W, H - T, H],
        d: [0, W, 0, T],
        g: [0, W, mid - T / 2, mid + T / 2],
        f: [0, T, mid + T / 2 + G, H - T - G],
        b: [W - T, W, mid + T / 2 + G, H - T - G],
        e: [0, T, T + G, mid - T / 2 - G],
        c: [W - T, W, T + G, mid - T / 2 - G],
      };
      for (const s of SEGS[digit]) {
        const [a, b, v0, v1] = strokes[s];
        const [x0, x1] = xs(a, b);
        parts.push(
          drawn(x0, z0, x1, z1, y0 + v0, y0 + v1, MARKS, {
            id: `${id}-no-${side < 0 ? 'n' : 's'}${k + 1}${s}`,
          }),
        );
      }
    });
  }
  return parts;
}

/** Whether a tree at (x, z) would stand in the yard: on the tracks, the portal or the shed. */
export function inRailYard(x, z) {
  if (x < 96 && z > 280.5 && z < 299.5) return true;
  return x > 19 && x < 47 && z >= 299.5 && z < 308;
}
