// The Port's radar compound (the user's call: a site round the Radar Tower, which the image
// shows only as woods), used by gen-port.mjs: on the flat at the knoll's north foot, open to
// the tower on its south side, fenced on the other three with a gap in each, so it's a place
// to cross, not a pen. In its own frame (x east, z toward the tower, origin at its middle on
// the ground) and placed there:
//
// - The crew hut (scripts/port-small.mjs's hut).
// - The generator shed: one room, its wide door to the yard, the generator and its drums,
//   the switchgear outside.
// - The fuel tank on its pad, the floodlights at the open corners.
// - The yard toward the tower (the user's ask: the compound needed more; it measured more
//   open than any Silver Creek area): the equipment container, the service truck, cable
//   drums, the riggers' tent and barriers, staggered so no line crosses it.
// - Loot in each piece: the equipment cabinet is the best of it.
import { box, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { hut } from './port-small.mjs';

const ided = (id, node) => ({ id, ...node });

/**
 * The radar's spare electronics: its boards and relays are electrical, its power feed grid
 * (looting.md: grid electrical is the substation table).
 */
const RADAR_MIX = { tables: { electrical: 0.6, substation: 0.4 }, empty: 0.15 };

/** A loose item's spot. */
const spot = (id, x, y, z, lootTable, chance) => ({
  type: 'lootSpawn',
  id,
  pos: [x, y, z],
  lootTable,
  chance,
});

/** The generator shed, L × D, its wide door on +z. */
function generatorShed({ C, id, L = 8, D = 5, h = 3.2 }) {
  const [hx, hz] = [L / 2, D / 2];
  return [
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [{ axis: 'x', c: hz, at: -1, w: 3.2, y: 0, h: 2.6 }],
      inside: C.offices,
      outside: C.offices,
    }),
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.6, h, h + 0.25, '#5d5b57')),
    prefab('bunker-generator', -0.8, -hz + 1.2, { id: `${id}-generator` }),
    prefab('steel-barrel', hx - 0.7, -hz + 0.7, { id: `${id}-drum-1` }),
    prefab('steel-barrel', hx - 0.7, -hz + 1.6, { id: `${id}-drum-2` }),
    prefab('tool-chest', -hx + 0.6, hz - 1.4, { id: `${id}-tools`, yaw: 90 }),
    spot(`${id}-drums-oil`, hx - 1.6, 0, -hz + 1.1, 'hydraulics', 0.3),
    prefab('switchgear-cabinet', hx + 1.6, hz - 0.6, { id: `${id}-switchgear`, yaw: 90 }),
  ];
}

/** The compound, W × D: fences on the north, west and east, each with a gap; open south. */
export function radarCompound({ C, id = 'radar', W = 48, D = 30 }) {
  const [hx, hz] = [W / 2, D / 2];
  const out = [
    group('Crew hut', hut({ C, id: `${id}-crew-hut`, name: 'Crew hut', L: 10, D: 6 }), {
      pos: [-12, 0, -8],
    }),
    // the crew's things in the hut (hut() is shared, so they're added here): a footlocker
    // by the desk, the shift log on it
    prefab('footlocker', -9.5, -10.35, { id: `${id}-crew-footlocker` }),
    spot(`${id}-crew-log`, -12, 0.78, -9.9, 'documents', 0.4),
    group('Generator shed', generatorShed({ C, id: `${id}-gen-shed` }), { pos: [4, 0, -9] }),
    ided(`${id}-tank-pad`, box(13.8, -10.2, 18.2, -5.8, 0, 0.2, C.concrete)),
    {
      type: 'cylinder',
      id: `${id}-tank`,
      pos: [16, 0.2, -8],
      radius: 1.6,
      height: 3.2,
      sides: 12,
      color: C.tank,
    },
    prefab('flood-light', -hx + 1, hz - 1, { id: `${id}-light-1` }),
    prefab('flood-light', hx - 1, hz - 1, { id: `${id}-light-2` }),
    // The yard toward the tower, staggered so no line runs across it: the equipment
    // container (open both ends, a walk-through, the radar's spare electronics inside), the
    // service truck backed up toward the tower, cable drums, the riggers' tent and its crate,
    // and barriers on the open south side.
    prefab('shipping-container-open-no-doors', -5, 5, { id: `${id}-equipment` }),
    prefab(
      'electrical-cabinet',
      -5.85,
      3.2,
      {
        id: `${id}-equipment-cabinet`,
        yaw: 90,
        loot: { container: 'electrical-cabinet', mix: RADAR_MIX },
      },
      0.2,
    ),
    spot(`${id}-equipment-bench`, -3.9, 0.2, 7.4, 'electrical', 0.35),
    spot(`${id}-truck-load`, 14, 1.15, 7, 'depot-mechanic', 0.35),
    spot(`${id}-tent-kit`, -17, 0, 7.5, 'industrial', 0.3),
    prefab('openable-truck', 14, 2.5, { id: `${id}-service-truck` }, 0.45),
    prefab('cable-drum', 3.5, 2.5, { id: `${id}-drum-big` }),
    prefab('cable-drum-small', 5.4, 1.4, { id: `${id}-drum-small`, yaw: 30 }),
    prefab('tent-shelter', -17, 7.5, { id: `${id}-tent` }),
    prefab('freight-crate', -14.6, 9.6, { id: `${id}-spares-crate`, yaw: 12 }),
    prefab('wood-pallet-boxes', -19.8, 4.2, { id: `${id}-spares-pallet`, yaw: -6 }),
    prefab('jersey-barrier', -10, 12, { id: `${id}-barrier-1` }),
    prefab('jersey-barrier', 4, 12.8, { id: `${id}-barrier-2`, yaw: 15 }),
  ];
  // site-fence panels (3.7 m) butted along each fenced side, one left out near its middle
  const SEG = 3.7;
  const run = (side, from, to, at, yaw) => {
    const n = Math.floor((to - from) / SEG);
    const gap = Math.floor(n / 2);
    for (let k = 0; k < n; k++) {
      if (k === gap) continue;
      const t = from + SEG * (k + 0.5);
      const [x, z] = yaw ? [at, t] : [t, at];
      out.push(
        prefab('site-fence', x, z, { id: `${id}-fence-${side}-${k + 1}`, ...(yaw ? { yaw } : {}) }),
      );
    }
  };
  run('n', -hx, hx, -hz, 0);
  run('w', -hz + 0.6, hz, -hx, 90);
  run('e', -hz + 0.6, hz, hx, 90);
  return out;
}

/**
 * The compound's way in from the ring road (the user's call: the clearing east of the
 * compound needed cover that makes sense, not scatter), in map coordinates, from the east
 * fence's gap to the road's bend. Along it, from the road:
 * - the gate: a boom barrier across the track and the guard's booth beside it (its door to
 *   the track, the gate log on its counter), the guard's car behind;
 * - the cable crew laying a new feed to the radar along the track's south verge: the drum
 *   trailer, a spare drum, a skip, cement bags and their site store (a walk-in container,
 *   doors to the track);
 * - spare drums stood by the fence.
 * Each piece stands where the job puts it, and between them they break the lines across the
 * clearing, east-west and along the track.
 */
export function radarApproach({ id = 'radar-approach' } = {}) {
  // the track: from the gap (x 96, z 35.55) to the road's edge
  const A = [96.3, 35.55];
  const B = [127, 41.5];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  const n = [-d[1], d[0]]; // across the track, toward the south verge
  const yaw = Math.round((Math.atan2(d[0], d[1]) * 180) / Math.PI); // +z along the track
  const at = (s, off) => [r2(A[0] + d[0] * s + n[0] * off), r2(A[1] + d[1] * s + n[1] * off)];
  const place = (name, s, off, extra, y = 0) => {
    const [x, z] = at(s, off);
    return prefab(name, x, z, extra, y);
  };
  const [mx, mz] = at(len / 2, 0);
  const out = [
    {
      type: 'box',
      id: `${id}-track`,
      pos: [mx, 0, mz],
      size: [4, 0.03, r2(len)],
      yaw,
      color: '#8f8676',
      collide: false,
    },
    // the gate, 18.7 m in from the gap: the post on the north verge, the arm across
    place('boom-barrier', 18.7, -2.4, { id: `${id}-boom`, yaw: yaw - 180 }),
    place('guard-booth', 20.2, -4.2, { id: `${id}-booth`, yaw: yaw - 180 }),
    spot(`${id}-gate-log`, ...lift(at(19.4, -4.2), 0.85), 'documents', 0.3),
    prefab('car', 112.5, 30.5, { id: `${id}-guard-car`, yaw: 10 }),
    // the cable crew on the south verge
    place('cable-drum-trailer', 10, 4, { id: `${id}-drum-trailer`, yaw }),
    place('cable-drum-small', 13, 4.6, { id: `${id}-drum-spare`, yaw: 20 }),
    prefab('skip-bin', 111, 50.5, { id: `${id}-skip`, yaw: 20 }),
    prefab('concrete-bag-pallet-1', 114.5, 46.5, { id: `${id}-cement`, yaw: 35 }),
    prefab('shipping-container-closed-doors', 101, 50, { id: `${id}-site-store`, yaw: -8 }),
    // inside the store, against its west wall at the closed end
    prefab('tool-chest', 99.75, 52.45, { id: `${id}-store-tools`, yaw: 82 }, 0.2),
    spot(`${id}-store-kit`, 101.15, 0.2, 53.25, 'depot-mechanic', 0.35),
    // spare drums stood by the fence, north of the track
    prefab('cable-drum', 100.5, 28.6, { id: `${id}-drum-1` }),
    prefab('cable-drum', 102.7, 27.9, { id: `${id}-drum-2`, yaw: 15 }),
  ];
  return out;
}

const r2 = (v) => Math.round(v * 100) / 100;
const lift = ([x, z], y) => [x, y, z];
