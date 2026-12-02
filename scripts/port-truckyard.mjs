// The Port's truck yard round the Main Warehouse (the user's push for Silver Creek's density:
// the small buildings the image shows there), used by gen-port.mjs. Each is built in its own
// frame (x along its length, z across it, origin at its middle on the ground; its front +z)
// and turned onto the map there:
//
// - The lockup court east of the warehouse, facing the cross road: three unlike pieces (the
//   user's rule: asymmetry and unique buildings, never a row of equal units). The vehicle
//   repair shop, a tall bay with its office wing set back, a back door to the alley; three
//   lockups of different widths, depths and heights, fronts staggered, one shut; a fenced
//   builders' yard. A passage between the lockups and the yard leads to the alley behind.
// - The tally sheds north of the upper avenue: open-fronted sheds with pallets in, cover
//   along the avenue's edge and somewhere to look from without being in the open.
// - The weighbridge: the plate in the ground beside the weighbridge hut.
// - The truckers' canteen west of the warehouse's loading bays: the dining room with its
//   counter, the kitchen behind, a washroom; doors front and back, so it's a way through.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });

/**
 * The lockup court, in its frame: x along the cross road (the repair shop at −x, the yard at
 * +x), z toward it (+z, the fronts). The warehouse's wall stands behind (−z) at a slant, so
 * the deepest piece takes the widest end.
 */
export function lockupCourt({ C, id }) {
  const out = [];
  const CON = '#8a8780';
  // the repair shop: the bay x −27..−15 (tall), the office wing −15..−9 set back 2 m
  out.push(
    ...roomWalls({
      floor: CON,
      rooms: [
        { r: [-27, -6, -15, 4], yb: 0, yt: 4.6 },
        { r: [-15, -6, -9, 2], yb: 0, yt: 3 },
      ],
      openings: [
        { axis: 'x', c: 4, at: -21, w: 3.8, y: 0, h: 3.6 },
        { axis: 'x', c: 2, at: -12.8, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Repair shop office') },
        win(C, 'x', 2, -10.4, 1.4),
        { axis: 'z', c: -15, at: -2.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Repair shop bay') },
        { axis: 'x', c: -6, at: -24.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Repair shop back') },
        { axis: 'z', c: -27, at: -1, w: 3, y: 2.4, h: 1.2, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: '#9a958a',
    }),
  );
  out.push(ided(`${id}-bay-roof`, box(-27.3, -6.3, -15, 4.4, 4.6, 4.85, '#5d5b57')));
  out.push(ided(`${id}-office-roof`, box(-15, -6.3, -8.7, 2.3, 3, 3.2, '#8a4a3c')));
  out.push(prefab('car', -21, -0.6, { id: `${id}-repair-car` }));
  out.push(prefab('tool-chest', -26.2, -5.3, { id: `${id}-repair-tools` }));
  out.push(prefab('tool-chest-open', -25.2, -5.3, { id: `${id}-repair-tools-open` }));
  out.push(prefab('metal-shelving', -17, -5.6, { id: `${id}-repair-shelf` }));
  out.push(prefab('steel-barrel', -16, 3.2, { id: `${id}-repair-drum` }));
  out.push(prefab('metal-desk', -12, -4.6, { id: `${id}-office-desk` }));
  out.push(prefab('filing-cabinet', -9.6, -5.3, { id: `${id}-office-files` }));
  // three lockups, unlike: [x0, x1, front, height, roof, what's in, shut]
  const LOCKUPS = [
    [-6, -1.8, 4, 2.8, '#4f6d8a', 'car'],
    [-1.8, 1.6, 4.6, 3.2, '#a08a4a', 'store', true],
    [1.6, 5.4, 3.6, 2.7, '#8a4a3c', 'tools'],
  ];
  out.push(
    ...roomWalls({
      floor: CON,
      rooms: LOCKUPS.map(([x0, x1, f, h]) => ({ r: [x0, -2, x1, f], yb: 0, yt: h })),
      openings: LOCKUPS.map(([x0, x1, f]) => ({
        axis: 'x',
        c: f,
        at: (x0 + x1) / 2,
        w: 3.2,
        y: 0,
        h: 2.5,
      })),
      inside: C['ship-inside'],
      outside: C.offices,
    }),
  );
  LOCKUPS.forEach(([x0, x1, f, h, roof, fill, shut], k) => {
    const cx = (x0 + x1) / 2;
    const tag = `${id}-lockup-${k + 1}`;
    out.push(ided(`${tag}-roof`, box(x0 - 0.1, -2.2, x1 + 0.1, f + 0.4, h, h + 0.2, roof)));
    if (shut) out.push(prefab('roller-grille', cx, f, { id: `${tag}-grille` }));
    if (fill === 'car') out.push(prefab('car', cx, 0.8, { id: `${tag}-car` }));
    if (fill === 'store') {
      out.push(prefab('wood-pallet-boxes', cx - 0.6, -1.2, { id: `${tag}-boxes` }));
      out.push(prefab('metal-shelving', cx + 0.9, 1, { id: `${tag}-shelf`, yaw: -90 }));
    }
    if (fill === 'tools') {
      out.push(prefab('tool-chest', cx - 1.2, -1.4, { id: `${tag}-tools` }));
      out.push(prefab('metal-shelving', cx + 1, -1.6, { id: `${tag}-shelf` }));
      out.push(prefab('steel-barrel', cx + 1.2, 1.4, { id: `${tag}-drum` }));
    }
  });
  // the builders' yard x 12..28, z −2..7: site fence round it, its gate to the road
  const [Y0, Y1, Z0, Z1] = [12, 28, -2, 7];
  out.push(
    ...union([[Y0, Z0, Y1, Z1]], [], 0, FLOOR_TOP, '#77736b', { collide: false }).map((b, k) =>
      ided(`${id}-yard-${k + 1}`, b),
    ),
  );
  const SEG = 3.7;
  const run = (side, from, to, at, alongZ, gaps) => {
    const n = Math.floor((to - from) / SEG);
    const pad = (to - from - n * SEG) / 2;
    for (let k = 0; k < n; k++) {
      if (gaps.includes(k)) continue;
      const t = from + pad + SEG * (k + 0.5);
      const [x, z] = alongZ ? [at, t] : [t, at];
      out.push(
        prefab('site-fence', x, z, {
          id: `${id}-fence-${side}-${k + 1}`,
          ...(alongZ ? { yaw: 90 } : {}),
        }),
      );
    }
  };
  run('front', Y0, Y1, Z1, false, [1]);
  run('back', Y0, Y1, Z0, false, []);
  run('n', Z0 + 0.3, Z1 - 0.3, Y1, true, []);
  run('s', Z0 + 0.3, Z1 - 0.3, Y0, true, [1]);
  out.push(
    prefab('shipping-container-closed-doors', 21.5, 0.4, { id: `${id}-yard-container`, yaw: 90 }),
  );
  out.push(prefab('forklift', 16, 3.6, { id: `${id}-yard-forklift`, yaw: 70 }));
  out.push(prefab('wood-pallet-boxes', 25.6, 4.8, { id: `${id}-yard-boxes-1` }));
  out.push(prefab('wood-pallet-boxes', 26.4, 3.4, { id: `${id}-yard-boxes-2`, yaw: 90 }));
  out.push(prefab('cable-drum', 14, 0, { id: `${id}-yard-drum` }));
  return out;
}

/** An open-fronted shed L × D: three walls and a roof, pallets in its back half. */
export function tallyShed({ C, id, L = 9, D = 5, h = 3.2 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [{ axis: 'x', c: hz, at: 0, w: L - 0.9, y: 0, h: h - 0.4 }],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  out.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.8, h, h + 0.2, '#a08a4a')),
  );
  out.push(prefab('wood-pallet-boxes', -hx + 1.4, -hz + 1, { id: `${id}-boxes-1` }));
  out.push(prefab('wood-pallet-boxes', -hx + 2.9, -hz + 1, { id: `${id}-boxes-2`, yaw: 90 }));
  out.push(prefab('wood-pallet', hx - 1.6, -hz + 1, { id: `${id}-pallet` }));
  return out;
}

/** The weighbridge plate, L long along x: drawn on the ground, its ramps' edges darker. */
export function weighbridge({ C, id, L = 16, W = 3.4 }) {
  const [hx, hw] = [L / 2, W / 2];
  return [
    ided(`${id}-plate`, drawn(-hx, -hw, hx, hw, 0, 0.04, C.fence)),
    ided(`${id}-edge-1`, drawn(-hx - 0.3, -hw, -hx, hw, 0, 0.05, C['shed-dark'])),
    ided(`${id}-edge-2`, drawn(hx, -hw, hx + 0.3, hw, 0, 0.05, C['shed-dark'])),
  ];
}

/**
 * The truckers' canteen, L × D, front on +z: the dining room across the front with the
 * counter, the kitchen behind it at +x, a washroom behind at −x; the front door, and the
 * back door out of the kitchen, so it's a way through.
 */
export function canteen({ C, id, name, L = 15, D = 9, h = 3 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const BZ = hz - 5; // the dining room's back wall
  const WX = -hx + 3; // the washroom's east wall
  out.push(
    ...roomWalls({
      floor: '#b8b2a4',
      rooms: [
        { r: [-hx, BZ, hx, hz], yb: 0, yt: h }, // dining
        { r: [WX, -hz, hx, BZ], yb: 0, yt: h }, // kitchen
        { r: [-hx, -hz, WX, BZ], yb: 0, yt: h }, // washroom
      ],
      openings: [
        { axis: 'x', c: hz, at: -hx + 2.5, w: 1.4, y: 0, h: 2.2, door: doorOf(C, `${name} front`) },
        { axis: 'x', c: BZ, at: hx - 1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} kitchen`) },
        {
          axis: 'x',
          c: BZ,
          at: -hx + 1.5,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: doorOf(C, `${name} washroom`),
        },
        { axis: 'x', c: -hz, at: hx - 2, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} back`) },
        win(C, 'x', hz, 0.5, 3),
        win(C, 'x', hz, hx - 2.2, 2.2),
        win(C, 'z', hx, hz - 2.5, 2),
        win(C, 'x', -hz, 0, 1.6),
      ],
      inside: C['ship-inside'],
      outside: '#9a8a6a',
    }),
  );
  out.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['red-roof'])),
  );
  out.push(
    ided(
      `${id}-awning`,
      box(-hx + 0.5, hz + 0.1, hx - 0.5, hz + 1.6, h - 0.5, h - 0.35, '#8a4a3c'),
    ),
  );
  // dining: the counter along the back wall, tables down the front
  out.push(prefab('shop-counter', 1.6, BZ + 0.9, { id: `${id}-counter` }));
  out.push(prefab('cash-register', 2.4, BZ + 0.9, { id: `${id}-till` }, 1));
  out.push(prefab('vending-machine', -hx + 0.6, BZ + 1.2, { id: `${id}-vending`, yaw: 90 }));
  for (const [k, x] of [
    [1, -3.2],
    [2, -0.6],
    [3, 4.4],
  ])
    out.push(prefab('cafe-table', x, hz - 1.3, { id: `${id}-table-${k}`, yaw: 90 }));
  // kitchen: the run along the back wall, the fridge, the sink
  out.push(prefab('kitchen-run', 0.5, -hz + 0.4, { id: `${id}-kitchen` }));
  out.push(prefab('sink-counter', 3.2, -hz + 0.4, { id: `${id}-sink` }));
  out.push(prefab('fridge-v2', WX + 0.9, BZ - 1, { id: `${id}-fridge`, yaw: 90 }));
  // washroom
  out.push(prefab('toilet', -hx + 1.5, -hz + 0.4, { id: `${id}-toilet` }));
  return out;
}
