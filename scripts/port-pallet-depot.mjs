// BAYLINE's pallet depot (the user's call, 2026-12-06: the warehouse's lot west of it serves
// the warehouse; the Dockers' Club moved to the old quay), used by gen-port.mjs. The DC's
// pallets come here to be sorted, repaired, heat-treated for export and stacked to go back. In
// its own frame (x east, z south, square to the map like the roads round its lot; origin the
// lot's middle), between the center road (west) and the warehouse's west road (east):
//
// - The repair shed (north): a tall shed with the repair benches in a row, the dismantling
//   table, new boards, broken pallets waiting; its big door east to the west road for the
//   trucks, a door south into the yard, a side door west.
// - The office (south-west of it, across a passage): two storeys. The counter and the mess
//   below; the depot manager's office above, up an outside steel stair, with a railed balcony
//   over the yard and a drop gap in its rail, so upstairs has two ways down.
// - The heat-treatment kiln (south-east): a steel walk-in chamber, one way in, pallets inside
//   on treatment; its burner and flue against its east wall, the flue the landmark.
// - The yard (south): pallet stacks in staggered blocks above the eye, a forklift, broken
//   pallets for the skip; a concrete panel fence round it, the vehicle gate east onto the west
//   road (kept clear for the trucks), a gap west to the center road.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2;
const STEEL = '#3d4148';
const RAIL = '#2f3337';

/** The yard's fence lines: west and east x, south z (its grounds read them). */
export const FENCE = { w: -10.4, e: 7.6, s: 21.1 };

/** The depot's rooms (its outside's dressing can read them). */
export const DEPOT_ROOMS = [
  { r: [-10.5, -19, 7.5, -5], yb: 0, yt: 6 }, // repair shed
  { r: [-10.5, -2, -3.5, 6], yb: 0, yt: G }, // office: counter and mess
  { r: [-10.5, -2, -3.5, 6], yb: G, yt: 6.4 }, // the manager's office
  { r: [2, -2, 9, 6], yb: 0, yt: 4 }, // kiln
];

export function palletDepot({ C }) {
  const n = [];
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `depot-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  // ---------------------------------------------------------------- the shed and the office
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: DEPOT_ROOMS.slice(0, 3),
      openings: [
        // the shed: the big door east, the yard door south, the side door west, high windows
        { axis: 'z', c: 7.5, at: -12, w: 4, y: 0, h: 4.2 },
        { axis: 'x', c: -5, at: -2, w: 3.6, y: 0, h: 4 },
        { axis: 'z', c: -10.5, at: -9, w: 1.2, y: 0, h: 2.2, door: door('Repair shed') },
        { axis: 'z', c: -10.5, at: -15, w: 3, y: 3.6, h: 1.2, glass },
        { axis: 'x', c: -19, at: -5, w: 3, y: 3.6, h: 1.2, glass },
        { axis: 'x', c: -19, at: 3, w: 3, y: 3.6, h: 1.2, glass },
        // the office: its door off the passage, its door to the yard; windows
        { axis: 'x', c: -2, at: -7, w: 1, y: 0, h: 2.1, door: door('Depot office') },
        { axis: 'x', c: 6, at: -5.5, w: 1, y: 0, h: 2.1, door: door('Depot yard') },
        { axis: 'x', c: 6, at: -9.5, w: 0.8, y: 1, h: 1.1, glass },
        { axis: 'z', c: -10.5, at: 2, w: 1.4, y: 1, h: 1.1, glass },
        // upstairs: the door off the stair's landing, the balcony door, windows over the yard
        // no leaf: a door swung out would fill the narrow landing
        { axis: 'z', c: -3.5, at: -1.4, w: 0.9, y: G, h: 2.1 },
        { axis: 'x', c: 6, at: -8, w: 1, y: G, h: 2.1, door: door('Balcony') },
        { axis: 'z', c: -3.5, at: 2.5, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'z', c: -10.5, at: -0.5, w: 1.2, y: G + 1, h: 1.2, glass },
      ],
      inside: C['ship-inside'],
      outside: '#a9a59b',
    }),
  );
  n.push(ided('depot-shed-roof', box(-10.7, -19.2, 7.7, -4.8, 6, 6.25, '#6b7378')));
  n.push(
    ...union([[-10.5, -2, -3.5, 6]], [], G - 0.2, G, '#7d7a74').map((b, k) =>
      ided(`depot-office-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('depot-office-roof', box(-10.6, -2.1, -3.4, 6.1, 6.4, 6.6, '#6b7378')));
  // the outside stair up the office's east face, climbing north to its landing
  n.push({
    type: 'stairs',
    id: 'depot-office-stairs',
    color: STEEL,
    pos: [-2.8, 0, 1.4],
    yaw: 180,
    size: [1.2, G, 5.2],
    thickness: 0.2,
  });
  n.push(ided('depot-office-landing', box(-3.4, -2.3, -2.0, -1.2, G - 0.2, G, STEEL)));
  n.push(ided('depot-office-landing-post', box(-2.15, -2.25, -2.05, -2.15, 0, G - 0.2, STEEL)));
  n.push(...railing('depot-office-stairs-rail', [-2.15, 4.0], [-2.15, -1.2], 0, RAIL, G));
  n.push(...railing('depot-office-landing-rail', [-2.0, -1.25], [-2.0, -2.25], G, RAIL));
  n.push(...railing('depot-office-landing-rail-n', [-2.05, -2.27], [-3.35, -2.27], G, RAIL));
  // the balcony over the yard: railed, a gap in its rail to drop from (3.2 m)
  n.push(ided('depot-balcony', box(-10.4, 6.1, -3.6, 7.5, G - 0.2, G, STEEL)));
  n.push(...railing('depot-balcony-rail-1', [-10.35, 7.45], [-6.4, 7.45], G, RAIL));
  n.push(...railing('depot-balcony-rail-2', [-5.2, 7.45], [-3.65, 7.45], G, RAIL));
  n.push(...railing('depot-balcony-rail-w', [-10.35, 6.15], [-10.35, 7.4], G, RAIL));
  n.push(...railing('depot-balcony-rail-e', [-3.65, 6.15], [-3.65, 7.4], G, RAIL));

  // ---------------------------------------------------------------- the kiln
  n.push(
    ...roomWalls({
      rooms: [DEPOT_ROOMS[3]],
      openings: [{ axis: 'z', c: 2, at: 2, w: 2.6, y: 0, h: 2.6, door: door('Kiln') }],
      inside: '#5c6266',
      outside: '#6d7a86',
    }),
  );
  n.push(ided('depot-kiln-roof', box(1.9, -2.1, 9.1, 6.1, 4, 4.2, '#5c6266')));
  put('kiln-burner', 9.95, 2.0, 'kiln-burner', 90);
  put('pallet-stack-empty', 4.0, -0.8, 'kiln-stack-1');
  put('pallet-stack-empty', 5.3, -0.8, 'kiln-stack-2');
  put('pallet-stack-empty', 7.6, 1.5, 'kiln-stack-3', 90);
  put('pallet-stack-empty', 7.6, 4.2, 'kiln-stack-4', 90);
  put('pallet-stack-empty', 4.6, 4.9, 'kiln-stack-5');

  // ---------------------------------------------------------------- the shed's contents
  for (const [k, x] of [-7, -2.5, 2].entries())
    put('pallet-repair-bench', x, -15.5, `bench-${k + 1}`);
  put('fab-table', -8.0, -10.0, 'dismantle', 90);
  put('lumber-stack', -7.5, -6.4, 'boards');
  put('pallet-variation-1', 4.5, -17.4, 'broken-1');
  put('pallet-variation-1', 4.8, -7.0, 'broken-2', 20);
  put('pallet-stack-empty', -9.5, -17.9, 'shed-stack-1');
  put('pallet-stack-empty', -8.3, -17.9, 'shed-stack-2');
  put('forklift', 3.5, -11.0, 'shed-forklift', 90);
  put('tool-chest', -10.0, -13.0, 'shed-tools', 90);

  // ---------------------------------------------------------------- the office's contents
  put('metal-desk', -6.5, -1.4, 'counter');
  put('table-and-chairs', -8.6, 3.6, 'mess-table', 90);
  put('locker-bank', -10.15, 0.8, 'mess-lockers', 90);
  put('water-cooler', -4.0, 5.5, 'mess-water');
  put('desk-with-lamp', -6.5, 4.9, 'manager-desk', 180, G);
  put('office-chair', -6.5, 4.0, 'manager-chair', 0, G);
  put('filing-cabinet', -10.1, -1.4, 'manager-files-1', 90, G);
  put('notice-board', -7.5, -1.85, 'manager-board', 0, G + 1.2);

  // ---------------------------------------------------------------- the yard
  // pallet stacks in staggered blocks, the gate's way and the doors kept clear
  const block = (id, x, z, cols, rows) => {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        put('pallet-stack-empty', x + i * 1.25, z + j * 1.05, `${id}-${i + 1}-${j + 1}`);
  };
  block('yard-a', -8.6, 10.0, 2, 2);
  block('yard-b', -1.8, 12.8, 2, 2);
  block('yard-c', -7.4, 16.8, 3, 1);
  block('yard-d', 2.4, 17.6, 2, 2);
  put('forklift', 3.8, 9.2, 'yard-forklift', 90);
  put('pallet-variation-1', 6.2, 15.6, 'yard-broken');
  put('skip-bin', -1.6, 19.6, 'yard-skip');
  // The fence, square round the yard and clear of the roads either side: west in line with
  // the office's west wall (its gap to the center road), south, east inside the warehouse
  // road's curve (the vehicle gate). A panel's post is at one end (its −x), so each panel is
  // turned to put it where one is needed: at the corners, both sides of each opening, between
  // panels; the ends against the office and the kiln need none. One post stands alone.
  const P = 3.0;
  const [XW, XE, ZN, ZS] = [FENCE.w, FENCE.e, 6.1, FENCE.s];
  const fence = (id, x, z, yaw) => put('concrete-panel-fence', x, z, `fence-${id}`, yaw);
  // west, from the office: post south (yaw 90) or north (−90)
  fence('w-1', XW, ZN + P * 0.5, 90);
  fence('w-3', XW, ZN + P * 2.5, -90);
  fence('w-4', XW, ZN + P * 3.5, -90);
  fence('w-5', XW, ZN + P * 4.5, -90);
  // south, posts west (the south-west corner's is the first)
  for (let i = 0; i < 6; i++) fence(`s-${i + 1}`, XW + P * (i + 0.5), ZS, 0);
  // east, from the kiln: the gate's posts, the south-east corner's
  fence('e-1', XE, ZN + P * 0.5, 90);
  fence('e-4', XE, ZN + P * 3.5, -90);
  fence('e-5', XE, ZN + P * 4.5, 90);
  n.push(
    ided(
      'depot-fence-post',
      box(XE - 0.12, ZN + P * 4 - 0.12, XE + 0.12, ZN + P * 4 + 0.12, 0, 2.6, '#9d998f'),
    ),
  );
  n.push(
    ided(
      'depot-fence-post-cap',
      drawn(XE - 0.15, ZN + P * 4 - 0.15, XE + 0.15, ZN + P * 4 + 0.15, 2.6, 2.66, '#8b887f'),
    ),
  );
  return n;
}
