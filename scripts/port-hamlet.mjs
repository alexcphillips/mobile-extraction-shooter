// The west hamlet's buildings and the ring house (the user's call, 2026-12-04: the plain boxes
// west of the Dorms needed to be real buildings), used by gen-port.mjs. Each is built in its
// own frame (x along its length, z across it, front on +z, origin at its middle on the
// ground) and placed there, fronting the ring road. Like the Back Lane, no two alike (the
// user's rule): each has its own shape, roof, material and yard, is enterable, and is a way
// through, never a trap.
//
// - The cottage: cream render under a red gabled roof, a porch at the front door, a chimney on
//   the east gable, a picket fence and path at the front, the washing line behind. Living
//   room, kitchen-diner with the back door, bedroom and bathroom.
// - The tool shed: a small timber shed under a lean-to roof, its barn doors open to the
//   front, a side door, the firewood stacked along its west side.
// - The garage: a block garage with its gable end to the road, the roller door up over a car,
//   a side door, its driveway out to the road.
// - The village store: a brick shop with a raised false front carrying its sign, an awning
//   over the forecourt, the shop floor in front (counter and till, shelves, the drinks
//   fridge), the storeroom and the office behind, a back door.
// - The ring house: a bigger L of a bungalow, sage siding under a dark roof, a carport on its
//   side over a car, a porch, two bedrooms, a bathroom and a utility room, the patio door
//   out to a terrace with the washing line and a woodshed.
//
// Loot follows Silver Creek's houses: household spots, home fridges, the bathroom cabinet,
// bedside and TV units, a painting spot on a wall; the store's till, office and storeroom; the
// shed's and garage's tools.
import { buildingKit } from './mapkit/building.mjs';
import { fenceRun } from './mapkit/fence.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w, y = 1, h = 1.2) => ({
  axis,
  c,
  at,
  w,
  y,
  h,
  glass: C['ship-glass'],
});
const spot = (id, x, y, z, lootTable, chance, yaw) => ({
  type: 'lootSpawn',
  id,
  pos: [x, y, z],
  lootTable,
  chance,
  ...(yaw === undefined ? {} : { yaw }),
});
/** A home fridge (as Silver Creek's houses): the everyday table, a few parts, often empty. */
const HOME_FRIDGE = {
  container: 'fridge',
  mix: { tables: { 'fridge-home': 0.8, 'fridge-parts': 0.2 }, empty: 0.4 },
};
/** The store's drinks fridge: stocked food more than leftovers. */
const STORE_FRIDGE = {
  container: 'fridge',
  mix: { tables: { 'fridge-food': 0.6, 'fridge-home': 0.4 }, empty: 0.3 },
};
const INSIDE = '#d6cfc2';
const PAVING = '#9a958a';

/**
 * A front porch where the main roof's eave leaves off: a deck one step up and a flat roof on
 * two posts, starting past the eave's overhang so the two roofs don't meet.
 */
function porch(id, x, z, w, deep, roofY, colors) {
  return [
    ided(`${id}-deck`, box(x - w / 2, z, x + w / 2, z + deep, 0, 0.15, colors.deck)),
    ided(
      `${id}-roof`,
      box(
        x - w / 2 - 0.2,
        z + 0.45,
        x + w / 2 + 0.2,
        z + deep + 0.2,
        roofY,
        roofY + 0.12,
        colors.roof,
      ),
    ),
    ided(
      `${id}-post-1`,
      box(
        x - w / 2 + 0.05,
        z + deep - 0.17,
        x - w / 2 + 0.17,
        z + deep - 0.05,
        0.15,
        roofY,
        colors.post,
      ),
    ),
    ided(
      `${id}-post-2`,
      box(
        x + w / 2 - 0.17,
        z + deep - 0.17,
        x + w / 2 - 0.05,
        z + deep - 0.05,
        0.15,
        roofY,
        colors.post,
      ),
    ),
  ];
}

/** A flat drawn surface on the ground (a path, a drive, a terrace), as the paving is laid. */
const ground = (id, x0, z0, x1, z1, color = PAVING) =>
  ided(id, drawn(x0, z0, x1, z1, 0, 0.03, color));

// ---------------------------------------------------------------- the cottage
export function cottage({ C, id = 'cottage' }) {
  const [hx, hz, H] = [6, 4, 2.9];
  const WALL = '#c2b49a';
  const n = [
    ...roomWalls({
      floor: '#7d6a52',
      rooms: [
        { r: [-hx, -0.5, 1, hz], yb: 0, yt: H }, // living room
        { r: [-hx, -hz, -1.5, -0.5], yb: 0, yt: H }, // bedroom
        { r: [-1.5, -hz, 1, -0.5], yb: 0, yt: H }, // bathroom
        { r: [1, -hz, hx, hz], yb: 0, yt: H }, // kitchen-diner
      ],
      openings: [
        { axis: 'x', c: hz, at: -3.5, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'Cottage front') },
        { axis: 'x', c: -hz, at: 4.6, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Cottage back') },
        { axis: 'z', c: 1, at: 2, w: 1.2, y: 0, h: 2.1 },
        { axis: 'x', c: -0.5, at: -4.3, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Cottage bedroom') },
        {
          axis: 'x',
          c: -0.5,
          at: -0.25,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'Cottage bathroom'),
        },
        win(C, 'x', hz, -0.9, 1.6),
        win(C, 'x', hz, 3.8, 1.8),
        win(C, 'z', -hx, 1.8, 1.4),
        win(C, 'z', -hx, -2.2, 1.2),
        win(C, 'x', -hz, -5, 1),
        win(C, 'x', -hz, 2.6, 1.2),
        win(C, 'x', -hz, -0.25, 0.6, 1.5, 0.6),
        win(C, 'z', hx, 2.2, 1.2),
      ],
      inside: INSIDE,
      outside: WALL,
    }),
  ];
  const { roof } = buildingKit({ C: {} });
  const rf = roof(`${id}-roof`, -hx, hx, -hz, hz, H, 32, { roof: '#8a3f32', gable: WALL });
  n.push(...rf.nodes);
  // the chimney on the east gable, its stack above the ridge
  n.push(ided(`${id}-chimney`, box(hx + 0.1, -0.45, hx + 0.8, 0.45, 0, rf.ridge + 0.6, '#8a6f5c')));
  n.push(
    ...porch(`${id}-porch`, -3.5, hz, 3, 1.6, 2.75, {
      deck: '#7a5a3c',
      roof: '#6b3a30',
      post: '#e0d8c8',
    }),
  );
  // the front garden: the path from the porch to the gate in the picket fence
  n.push(ground(`${id}-path`, -4.1, hz + 1.6, -2.9, 7.2));
  n.push(...fenceRun(`${id}-fence`, [-7.5, 7.2], [7.5, 7.2], { gaps: [1] }));
  // behind: the washing line
  n.push(prefab('clothes-line', -2, -6.6, { id: `${id}-washing` }));
  // living room: the sofa facing the TV on the back wall, a painting on the west wall
  n.push(prefab('couch', -1.6, 3.1, { id: `${id}-couch`, yaw: 180 }));
  n.push(prefab('coffee-table', -1.6, 2.1, { id: `${id}-coffee-table` }));
  n.push(prefab('tv-unit', -1.9, -0.15, { id: `${id}-tv` }));
  n.push(spot(`${id}-painting`, -5.88, 1.6, 2.0, 'house-paintings', 0.3, 90));
  // kitchen-diner
  n.push(prefab('kitchen-run', 2.4, -3.43, { id: `${id}-kitchen` }));
  n.push(prefab('fridge-v2', 5.25, -1.8, { id: `${id}-fridge`, loot: HOME_FRIDGE }));
  n.push(prefab('dining-set', 3.5, 1.4, { id: `${id}-dining` }));
  n.push(spot(`${id}-table`, 3.5, 0.77, 1.4, 'household', 0.3));
  // bathroom
  n.push(prefab('bathtub', -1, -2.6, { id: `${id}-bath` }));
  n.push(prefab('toilet', 0.55, -3.55, { id: `${id}-toilet` }));
  n.push(prefab('medicine-cabinet', 0.92, -2.2, { id: `${id}-meds`, yaw: -90 }));
  // bedroom
  n.push(prefab('bed-double', -4.8, -2.4, { id: `${id}-bed`, yaw: 90 }));
  n.push(prefab('nightstand', -5.6, -1.05, { id: `${id}-nightstand` }));
  n.push(prefab('wardrobe', -2.6, -3.6, { id: `${id}-wardrobe` }));
  return n;
}

// ---------------------------------------------------------------- the tool shed
export function toolShed({ C, id = 'tool-shed' }) {
  const [hx, hz, H] = [3, 2.25, 2.4];
  const TIMBER = '#7a5a3c';
  const n = [
    ...roomWalls({
      floor: '#6e5a44',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: H }],
      openings: [
        { axis: 'x', c: hz, at: -0.8, w: 1.8, y: 0, h: 2 },
        { axis: 'z', c: hx, at: -0.6, w: 0.9, y: 0, h: 2, door: doorOf(C, 'Tool shed side') },
        win(C, 'z', -hx, 0.2, 0.9, 1.1, 0.7),
      ],
      inside: '#8a6a4a',
      outside: TIMBER,
    }),
  ];
  // the lean-to roof, high at the front, falling to the back over a timber wedge
  n.push(
    ided(
      `${id}-wedge`,
      drawn(-hx, -hz, hx, hz, H, H + 0.45, TIMBER, { top: [2 * hx, 0], lean: [0, hz] }),
    ),
  );
  n.push(
    along([0, H + 0.53, hz + 0.35], [0, H + 0.03, -hz - 0.35], 2 * hx + 0.5, 0.12, '#4f4b46', {
      id: `${id}-roof`,
      collide: true,
    }),
  );
  // the barn doors swung open against the front wall
  n.push(ided(`${id}-door-l`, drawn(-2.6, hz + 0.1, -1.7, hz + 0.16, 0.05, 2, '#6b4e33')));
  n.push(ided(`${id}-door-r`, drawn(0.1, hz + 0.1, 1.0, hz + 0.16, 0.05, 2, '#6b4e33')));
  // the firewood along the west side, its ends drawn
  n.push(ided(`${id}-firewood`, box(-hx - 0.8, -hz + 0.2, -hx - 0.1, hz - 0.3, 0, 1.2, '#5a4430')));
  n.push(
    ided(
      `${id}-firewood-ends`,
      drawn(-hx - 0.82, -hz + 0.2, -hx - 0.8, hz - 0.3, 0.05, 1.15, '#a08060'),
    ),
  );
  // inside: the tools down the back, the mower's corner
  n.push(prefab('tool-chest', 1.6, -hz + 0.45, { id: `${id}-tools` }));
  n.push(prefab('metal-shelving', -1.5, -hz + 0.45, { id: `${id}-shelf` }));
  n.push(spot(`${id}-shelf-kit`, -1.5, 0.95, -hz + 0.45, 'industrial', 0.3));
  n.push(prefab('toolbox', 2.3, 1.2, { id: `${id}-toolbox`, yaw: 80 }));
  return n;
}

// ---------------------------------------------------------------- the garage
/**
 * Built with its front on +x (not +z like the rest), so its ridge runs along x, back from
 * the road, and its gable faces the road: placed turned so +x points at the road.
 */
export function garage({ C, id = 'garage' }) {
  const [hx, hz, H] = [3.25, 3.75, 2.9]; // hx: front to back; hz: across
  const BLOCK = '#9c9890';
  const n = [
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: H }],
      openings: [
        { axis: 'z', c: hx, at: 0.6, w: 3, y: 0, h: 2.4 },
        { axis: 'x', c: -hz, at: -1.6, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Garage side') },
        win(C, 'x', hz, 0.5, 1.4),
        win(C, 'z', -hx, -1.5, 1.2, 1.3, 0.7),
      ],
      inside: '#b0aca4',
      outside: BLOCK,
    }),
  ];
  const { roof } = buildingKit({ C: {} });
  n.push(...roof(`${id}-roof`, -hx, hx, -hz, hz, H, 25, { roof: '#55626a', gable: BLOCK }).nodes);
  // the roller door rolled up under the lintel
  n.push(ided(`${id}-roller`, drawn(hx - 0.55, -0.9, hx - 0.2, 2.1, 2.2, 2.5, '#6f7478')));
  // the drive out to the road
  n.push(ground(`${id}-drive`, hx, -1, hx + 5, 2.2, '#8c8a84'));
  // inside: the car in, the tools on the far side from the door
  n.push(prefab('car', -0.3, 0.6, { id: `${id}-car`, yaw: 90 }));
  n.push(prefab('metal-shelving', -1.6, hz - 0.35, { id: `${id}-shelf`, yaw: 180 }));
  n.push(spot(`${id}-shelf-parts`, -1.6, 0.95, hz - 0.35, 'depot-mechanic', 0.35));
  n.push(prefab('tool-chest', -hx + 0.35, -2.4, { id: `${id}-tools`, yaw: 90 }));
  n.push(prefab('toolbox', 0.6, -2.9, { id: `${id}-toolbox`, yaw: 110 }));
  n.push(prefab('steel-barrel', 2.5, -3.15, { id: `${id}-oil` }));
  return n;
}

// ---------------------------------------------------------------- the village store
export function villageStore({ C, id = 'store' }) {
  const [hx, hz, H] = [5, 3.5, 3.2];
  const BRICK = '#a8664a';
  const n = [
    ...roomWalls({
      floor: '#8f8578',
      rooms: [
        { r: [-hx, -0.5, hx, hz], yb: 0, yt: H }, // the shop
        { r: [-hx, -hz, 1, -0.5], yb: 0, yt: H }, // the storeroom
        { r: [1, -hz, hx, -0.5], yb: 0, yt: H }, // the office
      ],
      openings: [
        { axis: 'x', c: hz, at: 3.2, w: 1.2, y: 0, h: 2.1, door: doorOf(C, 'Store front') },
        win(C, 'x', hz, -1.5, 4, 0.9, 1.6),
        { axis: 'x', c: -0.5, at: -3.6, w: 1.2, y: 0, h: 2.1 },
        { axis: 'x', c: -0.5, at: 2.2, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Store office') },
        { axis: 'x', c: -hz, at: -2, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'Store back') },
        win(C, 'z', hx, -2, 1.2),
        win(C, 'z', -hx, -2, 1),
      ],
      inside: INSIDE,
      outside: BRICK,
    }),
  ];
  // the flat roof behind the false front, which stands up over the shop's face with the sign
  n.push(ided(`${id}-roof`, box(-hx - 0.2, -hz - 0.2, hx + 0.2, hz - 0.1, H, H + 0.2, '#4f4b46')));
  n.push(ided(`${id}-front`, box(-hx - 0.2, hz - 0.1, hx + 0.2, hz + 0.1, H, H + 1.3, BRICK)));
  n.push(ided(`${id}-sign`, drawn(-3, hz + 0.1, 3, hz + 0.13, H + 0.25, H + 1.05, '#2f4a5a')));
  for (const [k, x0, x1, y0, y1] of [
    [1, -2.5, 2.5, H + 0.75, H + 0.87],
    [2, -1.8, 1.8, H + 0.43, H + 0.53],
  ])
    n.push(ided(`${id}-sign-text-${k}`, drawn(x0, hz + 0.13, x1, hz + 0.14, y0, y1, '#e6e0d3')));
  // the awning over the forecourt, out of reach, and the forecourt to the road
  n.push(ided(`${id}-awning`, box(-hx, hz + 0.1, hx, hz + 1.5, 2.7, 2.82, '#3f6f5a')));
  n.push(ground(`${id}-forecourt`, -hx, hz + 0.1, hx, hz + 2.1));
  // the shop: counter and till by the door, a wall of shelves, a gondola, the drinks fridge
  n.push(prefab('shop-counter', 3.3, 1, { id: `${id}-counter` }));
  n.push(prefab('cash-register', 4.2, 1, { id: `${id}-till` }, 1.05));
  n.push(spot(`${id}-counter-goods`, 2.3, 1.05, 1, 'household', 0.35));
  n.push(prefab('retail-wall-shelf', -hx + 0.35, 1.5, { id: `${id}-wall-shelf`, yaw: 90 }));
  n.push(prefab('retail-gondola', -1.3, 1.6, { id: `${id}-gondola` }));
  n.push(prefab('fridge-v2', -0.7, 0.23, { id: `${id}-fridge`, yaw: 90, loot: STORE_FRIDGE }));
  // the storeroom: stock on shelves and on the floor, out through the back door
  n.push(prefab('metal-shelving', -4.1, -hz + 0.35, { id: `${id}-store-shelf-1` }));
  n.push(prefab('metal-shelving', 0.1, -hz + 0.35, { id: `${id}-store-shelf-2` }));
  n.push(spot(`${id}-store-stock`, -4.1, 0.95, -hz + 0.35, 'household', 0.3));
  n.push(prefab('stock-cartons', -0.2, -1.5, { id: `${id}-cartons`, yaw: 12 }));
  // the office: the desk, the files and the safe
  n.push(prefab('desk', 3.2, -hz + 0.5, { id: `${id}-desk` }));
  n.push(prefab('filing-cabinet', hx - 0.4, -hz + 0.4, { id: `${id}-files` }));
  n.push(prefab('office-safe', 1.6, -hz + 0.5, { id: `${id}-safe` }));
  return n;
}

// ---------------------------------------------------------------- the ring house
export function ringHouse({ C, id = 'ring-house' }) {
  // the house x −8.35..4, z −6..3.4; the carport on its +x side, deeper to the front
  const [x0, x1, z0, z1, H] = [-8.35, 4, -6, 3.4, 2.9];
  const SIDING = '#8f9a8a';
  const n = [
    ...roomWalls({
      floor: '#7d6a52',
      rooms: [
        { r: [x0, -0.8, -2.2, z1], yb: 0, yt: H }, // living room
        { r: [-2.2, -0.8, x1, z1], yb: 0, yt: H }, // kitchen-diner
        { r: [x0, z0, -3.6, -0.8], yb: 0, yt: H }, // main bedroom
        { r: [-3.6, z0, -1, -3.2], yb: 0, yt: H }, // bathroom
        { r: [-3.6, -3.2, -1, -0.8], yb: 0, yt: H }, // utility room
        { r: [-1, z0, x1, -0.8], yb: 0, yt: H }, // second bedroom
      ],
      openings: [
        { axis: 'x', c: z1, at: -4.5, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'House front') },
        { axis: 'z', c: x1, at: 1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'House side') },
        { axis: 'x', c: z0, at: 1.5, w: 1.4, y: 0, h: 2.1, door: doorOf(C, 'House patio') },
        { axis: 'z', c: -2.2, at: 1.3, w: 1.4, y: 0, h: 2.1 },
        { axis: 'x', c: -0.8, at: -5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'House bedroom') },
        { axis: 'x', c: -0.8, at: -1.8, w: 0.9, y: 0, h: 2.1, door: doorOf(C, 'House utility') },
        { axis: 'x', c: -3.2, at: -2.3, w: 0.9, y: 0, h: 2.1, door: doorOf(C, 'House bathroom') },
        {
          axis: 'x',
          c: -0.8,
          at: 2.6,
          w: 1,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'House second bedroom'),
        },
        win(C, 'x', z1, -7, 1.6),
        win(C, 'x', z1, -2.9, 1),
        win(C, 'x', z1, 1, 2),
        win(C, 'z', x0, 1.3, 1.6),
        win(C, 'z', x0, -3.4, 1.4),
        win(C, 'x', z0, -6, 1.4),
        win(C, 'x', z0, -2.3, 0.6, 1.5, 0.6),
        win(C, 'x', z0, 3.3, 1),
        win(C, 'z', x1, -4.7, 1.2),
      ],
      inside: INSIDE,
      outside: SIDING,
    }),
  ];
  const { roof } = buildingKit({ C: {} });
  n.push(...roof(`${id}-roof`, x0, x1, z0, z1, H, 25, { roof: '#4a4440', gable: SIDING }).nodes);
  // the carport: a flat roof on posts over a car, its slab out to the drive
  const [cx0, cx1, cz0, cz1] = [x1 + 0.35, 8.35, -3.5, 5];
  n.push(
    ided(`${id}-carport-roof`, box(cx0, cz0 - 0.2, cx1 + 0.2, cz1 + 0.2, 2.55, 2.7, '#4a4440')),
  );
  for (const [k, x, z] of [
    [1, cx1 - 0.1, cz0 + 0.1],
    [2, cx1 - 0.1, cz1 - 0.1],
    [3, cx0 + 0.15, cz1 - 0.1],
  ])
    n.push(
      ided(
        `${id}-carport-post-${k}`,
        box(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0, 2.55, '#e0d8c8'),
      ),
    );
  n.push(ground(`${id}-carport-floor`, x1 + 0.1, cz0, cx1, cz1, '#8c8a84'));
  n.push(ground(`${id}-drive`, x1 + 0.6, cz1, cx1 - 0.4, 8, '#8c8a84'));
  n.push(prefab('car', 6.2, 0.8, { id: `${id}-car` }));
  // the porch, the path to the gate in the front fence (open at the drive)
  n.push(
    ...porch(`${id}-porch`, -4.5, z1, 3, 1.6, 2.75, {
      deck: '#6e5a44',
      roof: '#4a4440',
      post: '#e0d8c8',
    }),
  );
  n.push(ground(`${id}-path`, -5.1, z1 + 1.6, -3.9, 7.6));
  n.push(...fenceRun(`${id}-fence`, [-9.5, 7.6], [3.5, 7.6], { gaps: [1] }));
  // the back: the terrace off the patio door, the washing line, the woodshed
  n.push(ground(`${id}-terrace`, -1, z0 - 3, 4, z0));
  n.push(prefab('wooden-table', 1.8, z0 - 1.9, { id: `${id}-patio-table` }));
  n.push(prefab('wooden-chair', 0.9, z0 - 1.9, { id: `${id}-patio-chair-1`, yaw: 90 }));
  n.push(prefab('wooden-chair', 2.7, z0 - 1.9, { id: `${id}-patio-chair-2`, yaw: -90 }));
  n.push(prefab('clothes-line', -5.5, z0 - 2.6, { id: `${id}-washing` }));
  n.push(prefab('woodshed', -6.3, z0 - 5.2, { id: `${id}-woodshed` }));
  // living room
  n.push(prefab('couch', x0 + 0.55, 1.2, { id: `${id}-couch`, yaw: 90 }));
  n.push(prefab('coffee-table', -6.6, 1.2, { id: `${id}-coffee-table`, yaw: 90 }));
  n.push(prefab('tv-unit', -7, -0.47, { id: `${id}-tv` }));
  n.push(spot(`${id}-painting`, x0 + 0.12, 1.6, 2.7, 'house-paintings', 0.3, 90));
  // kitchen-diner
  n.push(prefab('kitchen-run', 0.2, -0.43, { id: `${id}-kitchen` }));
  n.push(prefab('fridge-v2', x1 - 0.73, 2.55, { id: `${id}-fridge`, loot: HOME_FRIDGE }));
  n.push(prefab('dining-set', -0.4, 1.6, { id: `${id}-dining` }));
  n.push(spot(`${id}-table`, -0.4, 0.77, 1.6, 'household', 0.3));
  // main bedroom
  n.push(prefab('bed-double', -7.15, -3.4, { id: `${id}-bed`, yaw: 90 }));
  n.push(prefab('nightstand', -7.9, -2, { id: `${id}-nightstand` }));
  n.push(prefab('wardrobe', -4.0, -2.1, { id: `${id}-wardrobe`, yaw: -90 }));
  // bathroom and utility
  n.push(prefab('bathtub', -2.6, -5.45, { id: `${id}-bath`, yaw: 90 }));
  n.push(prefab('toilet', -1.4, -4, { id: `${id}-toilet`, yaw: -90 }));
  n.push(prefab('medicine-cabinet', -3.52, -4.3, { id: `${id}-meds`, yaw: 90 }));
  n.push(prefab('metal-cabinet', -3.2, -2, { id: `${id}-utility-cabinet`, yaw: 90 }));
  // second bedroom: a study bedroom
  n.push(prefab('bed-double', 2.8, -3.6, { id: `${id}-bed-2`, yaw: -90 }));
  n.push(prefab('desk', -0.5, -4, { id: `${id}-desk`, yaw: 90 }));
  n.push(prefab('duffle-bag', 0.5, -1.6, { id: `${id}-bag`, yaw: 30 }));
  return n;
}
