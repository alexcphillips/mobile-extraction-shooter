// The Shipyard Workshop's outside (docs/exteriors.md; roadmap PT-14), used by gen-port.mjs.
// port-shipyard.mjs builds the workshop (walls, openings, the flat roofs); this dresses its
// outside in the workshop's frame, from the nodes it built, so it follows their changes:
//
// - Silhouette: the hall under a shallow gable whose ridge runs its length, its tall gable
//   end over the delivery door on the cross road's side; the bay taller and steeper, its
//   ridge down the bay so its gable ends stand over its open ends; the strip flat behind a
//   parapet. The bay is the tallest mass, with SHIPYARD painted under its gables and a
//   mast with a warning light on its ridge: the landmark seen across the east of the port.
// - Its own look, never the Maintenance Facility's orange: blue-gray sheeting, a dark base
//   course, and red-oxide primer (the hull blocks' color) as the accent on the eave bands,
//   the shutters' rails and the coping. A clerestory ribbon of glazing runs high along the
//   hall's north wall and the bay's east wall, above every eye.
// - facade() from port-works-exterior.mjs does the trims, once per mass (the hall with its
//   strip, then the bay), so the wall they share is never dressed on the bay's inside.
//
// Everything is drawn except the roofs' slabs (out of reach), the parapet and the pilasters,
// which look structural. Nothing new is in reach: the strip's roof had no way up before.
import { buildingKit } from './mapkit/building.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r3 } from './mapkit/nodes.mjs';
import { facade } from './port-works-exterior.mjs';

export const YARD = {
  base: '#474c50',
  band: '#7d4636', // red-oxide primer
  trim: '#3b4044',
  roof: '#4f5a62',
  glass: '#5d7b8c',
  letters: '#e4e1d8',
};
// The masses, as port-shipyard.mjs builds them (its frame).
const HALL = { x0: -42.75, x1: 42.75, z0: -28.1, z1: 17, top: 12.3 };
const STRIP = { z1: 28.1, top: 8.7 };
const BAY = { x0: 42.75, x1: 66.1, z0: -34.35, z1: 26.4, top: 16.3 };
const LIFT = 0.25; // a gable stands this far off its flat roof, the strip under it filled

/** The workshop's nodes with its outside added. */
export function withShipyardOutside(nodes, { C }) {
  const wall = C.workshop;
  const { roof } = buildingKit({ C: {} });
  const out = [];
  const near = (a, b) => Math.abs(a - b) < 0.2;
  // the masses' walls: the bay's three outer walls, and the hall's and strip's; the wall the
  // hall and the bay share (x 42.75 down the bay) is the bay's inside, so neither dresses it
  const isBay = (n) =>
    n.type === 'wall' &&
    (n.yaw === 90
      ? near(n.pos[0], BAY.x1)
      : (near(n.pos[2], BAY.z0) || near(n.pos[2], BAY.z1)) && n.pos[0] > BAY.x0);
  const shared = (n) =>
    n.type === 'wall' && n.yaw === 90 && near(n.pos[0], BAY.x0) && n.size[0] > 10;
  const hallNodes = nodes.filter((n) => !isBay(n) && !shared(n));
  const bayNodes = nodes.filter((n) => n.type !== 'wall' || isBay(n));
  out.push(...facade('sy-ext-hall', hallNodes, { color: wall, palette: YARD }));
  out.push(...facade('sy-ext-bay', bayNodes, { color: wall, mid: [54.4, -4], palette: YARD }));

  // The hall's gable, ridge along x, stopping short of the bay's wall.
  const hall = roof(
    'sy-ext-hall-roof',
    HALL.x0,
    HALL.x1 - 0.45,
    HALL.z0,
    HALL.z1,
    HALL.top + LIFT,
    8,
    {
      roof: YARD.roof,
      gable: wall,
    },
  );
  out.push(...hall.nodes);
  out.push({
    id: 'sy-ext-hall-fill',
    ...drawn(
      HALL.x0 + 0.01,
      HALL.z0,
      HALL.x1 - 0.46,
      HALL.z1,
      HALL.top,
      HALL.top + LIFT - 0.08,
      wall,
    ),
  });
  const hz = (HALL.z0 + HALL.z1) / 2;
  for (const [k, [a, b]] of [
    [-40, -2],
    [2, 40],
  ].entries())
    out.push({
      id: `sy-ext-hall-vent-${k + 1}`,
      ...drawn(a, hz - 0.5, b, hz + 0.5, hall.ridge - 0.05, hall.ridge + 0.35, YARD.trim),
    });

  // The bay's gable, ridge along z: the kit's roof turned 90° (its +x is the frame's −z).
  const bay = roof('sy-ext-bay-roof', -BAY.z1, -BAY.z0, BAY.x0, BAY.x1, BAY.top + LIFT, 15, {
    roof: YARD.roof,
    gable: wall,
  });
  out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes: bay.nodes });
  out.push({
    id: 'sy-ext-bay-fill',
    ...drawn(BAY.x0 + 0.01, BAY.z0, BAY.x1 - 0.01, BAY.z1, BAY.top, BAY.top + LIFT - 0.08, wall),
  });
  const bx = (BAY.x0 + BAY.x1) / 2;
  out.push({
    id: 'sy-ext-bay-vent',
    ...drawn(
      bx - 0.5,
      BAY.z0 + 3,
      bx + 0.5,
      BAY.z1 - 3,
      bay.ridge - 0.05,
      bay.ridge + 0.35,
      YARD.trim,
    ),
  });
  // the mast on the ridge, its warning light
  out.push({
    type: 'cylinder',
    id: 'sy-ext-mast',
    pos: [bx, bay.ridge, -4],
    radius: 0.12,
    height: 6,
    color: YARD.trim,
    sides: 6,
    collide: false,
  });
  out.push({
    type: 'cylinder',
    id: 'sy-ext-mast-light',
    pos: [bx, bay.ridge + 6, -4],
    radius: 0.22,
    height: 0.35,
    color: '#c23a2a',
    sides: 8,
    collide: false,
  });
  // what it is (no company name) under each gable, over the open ends
  for (const [z, s] of [
    [BAY.z1 + 0.1, 1],
    [BAY.z0 - 0.1, -1],
  ])
    out.push(
      ...paint('SHIPYARD', {
        at: [bx, 11.6, z],
        out: [0, s],
        cell: 0.42,
        color: YARD.letters,
        off: 0.05,
      }),
    );

  // The hall's south wall above the strip's roof is its outside: clad it, banded.
  out.push({
    id: 'sy-ext-clerestory-s-clad',
    ...drawn(HALL.x0, HALL.z1 + 0.1, HALL.x1, HALL.z1 + 0.13, STRIP.top, 11.6, wall),
  });
  out.push({
    id: 'sy-ext-clerestory-s-band',
    ...drawn(HALL.x0, HALL.z1 + 0.1, HALL.x1, HALL.z1 + 0.14, 11.6, 12, YARD.band),
  });

  // Clerestory glazing: panes high on the hall's north wall and the bay's east wall.
  const panes = (id, a, b, n, face) => {
    const w = (b - a) / n;
    for (let k = 0; k < n; k++) {
      const [p, q] = [a + k * w + 0.3, a + (k + 1) * w - 0.3];
      out.push({ id: `${id}-${k + 1}`, ...face(p, q) });
    }
  };
  panes('sy-ext-glaze-n', HALL.x0 + 1, HALL.x1 - 1, 11, (p, q) =>
    drawn(p, HALL.z0 - 0.15, q, HALL.z0 - 0.1, 8.6, 10.6, YARD.glass),
  );
  panes('sy-ext-glaze-e', BAY.z0 + 1, BAY.z1 - 1, 8, (p, q) =>
    drawn(BAY.x1 + 0.1, p, BAY.x1 + 0.15, q, 11.4, 13.6, YARD.glass),
  );

  // The strip's flat roof: a parapet on its open sides, red-oxide coping, plant.
  const T = 0.25;
  const H = 0.8;
  const y0 = STRIP.top;
  [
    [HALL.x0 - 0.3, STRIP.z1 + 0.05, HALL.x1, STRIP.z1 + 0.3], // south
    [HALL.x0 - 0.3, HALL.z1 + 0.15, HALL.x0 - 0.05, STRIP.z1 + 0.05], // west
    [HALL.x1 - T, BAY.z1 + 0.15, HALL.x1, STRIP.z1 + 0.05], // east, past the bay
  ].forEach(([a, b, c, d], k) => {
    out.push({ id: `sy-ext-parapet-${k + 1}`, ...box(a, b, c, d, y0, y0 + H, wall) });
    out.push({
      id: `sy-ext-coping-${k + 1}`,
      ...drawn(a - 0.03, b - 0.03, c + 0.03, d + 0.03, y0 + H, y0 + H + 0.08, YARD.band),
    });
  });
  for (const [k, x] of [
    [1, -30],
    [2, -27.6],
    [3, 20],
  ])
    out.push(prefab('ac-condenser', x, 24, { id: `sy-ext-plant-${k}` }, y0));
  out.push({ id: 'sy-ext-fume-duct', ...drawn(4, 22, 7, 25, y0, y0 + 1.4, YARD.trim) });
  out.push({
    id: 'sy-ext-fume-fan',
    type: 'cylinder',
    pos: [5.5, y0 + 1.4, 23.5],
    radius: 0.7,
    height: 0.5,
    color: YARD.trim,
    sides: 8,
    collide: false,
  });

  return [...nodes, ...out.map((n) => (n.pos ? { ...n, pos: n.pos.map(r3) } : n))];
}
