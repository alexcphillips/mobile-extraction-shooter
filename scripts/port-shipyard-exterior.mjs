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
// - The strip is the yard's old brick shops, which the sheet hall was built against: brick
//   at ground level on both its faces (the hall's side is port-shipyard-front.mjs), and a
//   raised parapet over the road's door that says what the yard does.
// - Sheeting ribs, framed glazing, a painted anchor over the delivery door and draft marks up
//   the bay's doors, as on a ship's bow, so no wall is a plain sheet.
//
// Everything is drawn except the roofs' slabs (out of reach), the parapet and the pilasters,
// which look structural. Nothing new is in reach: the strip's roof had no way up before.
import { buildingKit } from './mapkit/building.mjs';
import { paint } from './mapkit/lettering.mjs';
import { dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r3 } from './mapkit/nodes.mjs';
import { WORKSHOP_ROOMS } from './port-shipyard.mjs';
import { facade } from './port-works-exterior.mjs';

export const YARD = {
  base: '#474c50',
  band: '#7d4636', // red-oxide primer
  trim: '#3b4044',
  roof: '#4f5a62',
  glass: '#5d7b8c',
  letters: '#e4e1d8',
  rib: '#66757c',
  brick: '#7d675b',
  course: '#715d52',
  stone: '#9a958a',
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
    [1, -19],
    [2, -16.6],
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

  out.push(...detail(nodes, { wall, roof }));

  return [...nodes, ...out.map((n) => (n.pos ? { ...n, pos: n.pos.map(r3) } : n))];
}

/** The walls' finer dressing, off each outer face: ribs, brick, frames, signs and marks. */
function detail(nodes, { wall, roof }) {
  const d = dresser({ id: 'sy', nodes, rooms: WORKSHOP_ROOMS, colors: [wall] });
  const { skin } = d;
  const near = (a, b) => Math.abs(a - b) < 0.2;
  const ribbed = (f, y0, y1) =>
    d.ribs(f, y0, y1, { step: 1.2, w: 0.08, p: 0.04, color: YARD.rib, clear: 0.45 });
  // a pane's frame: rails top and bottom, stiles, and mullions at its thirds
  const frame = (f, a, b, y0, y1, glass) => {
    if (glass) skin(f, a, b, y0, y1, 0.05, YARD.glass, 'pane');
    skin(f, a - 0.1, b + 0.1, y0 - 0.12, y0, 0.12, YARD.trim, 'pane-rail');
    skin(f, a - 0.1, b + 0.1, y1, y1 + 0.12, 0.12, YARD.trim, 'pane-rail');
    for (const k of [0, 1, 2, 3]) {
      const u = a + ((b - a) * k) / 3;
      skin(f, u - 0.05, u + 0.05, y0, y1, 0.1, YARD.trim, 'mullion');
    }
  };
  const ribbon = (f, a, b, n, y0, y1) => {
    const w = (b - a) / n;
    for (let k = 0; k < n; k++) frame(f, a + k * w + 0.3, a + (k + 1) * w - 0.3, y0, y1);
  };

  for (const f of d.faces) {
    const strip = f.yt < 9; // the two-storey shops
    if (strip) {
      if (f.yb < 0.1) {
        const top = Math.min(f.yt, 4.2) - 0.4;
        d.cover(f, 1.1, top, 0.02, YARD.brick, 'brick');
        // (short of its ends, where it meets the next stretch's)
        d.laps({ ...f, a: f.a + 0.2, b: f.b - 0.2 }, 1.1, top, {
          step: 0.55,
          p: 0.035,
          color: YARD.course,
          clear: 0.25,
        });
        // the floor's edge, showing between the storeys' walls
        skin(f, f.a, f.b, top, 4.42, 0.05, YARD.band, 'string');
        if (f.yt > 8) ribbed(f, 4.5, 8);
      } else ribbed(f, 4.5, 8);
      for (const o of f.ops) {
        const glazed = o.bottom > f.yb + 0.3;
        if (glazed) {
          frame(f, o.a, o.b, o.bottom, o.top);
        } else if (o.w < 3) {
          // a stone surround on the brick
          for (const [p, q] of [
            [o.a - 0.22, o.a],
            [o.b, o.b + 0.22],
          ])
            skin(f, p, q, 0, o.top, 0.06, YARD.stone, 'jamb');
          skin(f, o.a - 0.22, o.b + 0.22, o.top, o.top + 0.22, 0.06, YARD.stone, 'lintel');
        }
      }
    } else if (f.alongZ && near(f.c, HALL.x0)) ribbed(f, 1.15, 8.4);
    else if (!f.alongZ && near(f.c, HALL.z0)) ribbed(f, 1.15, 8.4);
    else if (f.alongZ && near(f.c, BAY.x1))
      ribbed(f, 5, 11.2); // over the services' roofs
    else ribbed(f, 1.15, 9.9);
  }

  const north = d.faces.find((f) => !f.alongZ && near(f.c, HALL.z0));
  const west = d.faces.find((f) => f.alongZ && near(f.c, HALL.x0) && f.yt > 9);
  const east = d.faces.find((f) => f.alongZ && near(f.c, BAY.x1));
  const south = d.faces.find((f) => !f.alongZ && near(f.c, STRIP.z1) && f.yb < 0.1 && f.a < -20);
  const entry = d.faces.find(
    (f) => !f.alongZ && near(f.c, STRIP.z1) && f.yb < 0.1 && f.a < 0 && f.b > 0,
  );
  ribbon(north, HALL.x0 + 1, HALL.x1 - 1, 11, 8.6, 10.6);
  ribbon(east, BAY.z0 + 1, BAY.z1 - 1, 8, 11.4, 13.6);
  for (const [a, b] of [
    [-27.4, -21.3],
    [-19.9, -13.8],
    [-12.4, -6.3],
    [10.3, 16.2],
  ])
    frame(west, a, b, 8.6, 10.6, true);
  // the hall's south wall over the strip's roof, glazed where its inside is
  const over = { alongZ: false, c: HALL.z1 + 0.03, s: 1, t: 0.2, a: HALL.x0, b: HALL.x1, ops: [] };
  const posts = [HALL.x0, ...Array.from({ length: 9 }, (_, k) => -38 + k * 9.5), HALL.x1];
  for (let k = 0; k + 1 < posts.length; k++)
    frame(over, posts[k] + 0.6, posts[k + 1] - 0.6, 10.1, 11.2, true);
  // louvers high in the gables
  const [hz, gx] = [(HALL.z0 + HALL.z1) / 2, (BAY.x0 + BAY.x1) / 2];
  for (let k = 0; k < 5; k++) {
    const y = k * 0.3;
    d.put(
      drawn(HALL.x0 - 0.06, hz - 1.6, HALL.x0 + 0.04, hz + 1.6, 13 + y, 13.18 + y, YARD.trim),
      'louver',
    );
    d.put(
      drawn(gx - 1.2, BAY.z1 - 0.04, gx + 1.2, BAY.z1 + 0.06, 17 + y, 17.18 + y, YARD.trim),
      'louver',
    );
    d.put(
      drawn(gx - 1.2, BAY.z0 - 0.06, gx + 1.2, BAY.z0 + 0.04, 17 + y, 17.18 + y, YARD.trim),
      'louver',
    );
  }
  // the two north doors' numbers, over their shutters
  for (const [k, x] of [-20, 15].entries()) {
    const at = x - 5.6;
    skin(north, at - 0.6, at + 0.6, 4.9, 6.6, 0.07, YARD.trim, 'door-board');
    d.letters(north, String(k + 1), at, 5.15, 0.24, YARD.letters, 0.07);
  }

  // an anchor painted over the delivery door, in blocks like the lettering
  const anchor = (z0, z1, y0, y1) =>
    skin(west, 5 + z0, 5 + z1, y0, y1, 0.07, YARD.letters, 'anchor');
  anchor(-0.25, 0.25, 7.2, 10.4); // shank
  anchor(-1.3, -0.25, 9.5, 9.95); // stock
  anchor(0.25, 1.3, 9.5, 9.95);
  anchor(-0.6, 0.6, 11.0, 11.35); // ring
  anchor(-0.6, -0.25, 10.4, 11.0);
  anchor(0.25, 0.6, 10.4, 11.0);
  anchor(-1.1, 1.1, 6.75, 7.2); // crown, arms and flukes
  for (const s of [-1, 1])
    for (const [p, q, y0, y1] of [
      [1.1, 1.65, 6.95, 7.6],
      [1.65, 2.1, 7.35, 8.4],
      [1.3, 1.65, 8.0, 8.4],
      [2.1, 2.4, 8.0, 8.4],
    ])
      anchor(...(s > 0 ? [p, q] : [-q, -p]), y0, y1);

  // draft marks up the bay's two doors, as up a ship's stem
  const bx = (BAY.x0 + BAY.x1) / 2;
  for (const f of d.faces.filter(
    (q) => !q.alongZ && (near(q.c, BAY.z0) || near(q.c, BAY.z1)) && q.yt > 12,
  ))
    for (const s of [-1, 1])
      for (let k = 1; k <= 4; k++)
        d.letters(f, String(k * 2), bx + s * 6.1, k * 2 - 0.4, 0.14, YARD.letters, 0.05);

  // the road's side: the pipe shop's name; the works' entrance under its raised parapet
  d.sign(south, 'PIPE SHOP', -38.4, 4.6, 0.1, { board: YARD.trim, color: YARD.letters });
  d.sign(entry, 'WORKS ENTRANCE', 0.9, 2.85, 0.07, { board: YARD.trim, color: YARD.letters, w: 4 });
  const [z0, z1] = [STRIP.z1 + 0.06, STRIP.z1 + 0.29];
  const top = STRIP.top + 0.8 + 0.08;
  for (const [k, a, b, y] of [
    [1, -8, 8, top + 1.5],
    [2, -10.5, -8, top + 0.6],
    [3, 8, 10.5, top + 0.6],
  ]) {
    d.put(box(a, z0, b, z1, top, y, wall), `pediment-${k}`);
    d.put(
      drawn(a - 0.04, z0 - 0.03, b + 0.04, z1 + 0.03, y, y + 0.1, YARD.band),
      'pediment-coping',
    );
  }
  for (const b of paint('SHIPBUILDERS', {
    at: [0, top + 0.18, z1],
    out: [0, 1],
    cell: 0.22,
    color: YARD.letters,
    off: 0.02,
  }))
    d.put(b, 'letter');

  // a glazed lantern along the strip's roof: the mold loft's daylight
  const lantern = [-40, 20.4, -24, 25.4];
  const ly = STRIP.top;
  d.put(drawn(...lantern, ly, ly + 0.35, YARD.trim), 'lantern-kerb');
  d.put(
    drawn(
      lantern[0] + 0.1,
      lantern[1] + 0.1,
      lantern[2] - 0.1,
      lantern[3] - 0.1,
      ly + 0.35,
      ly + 1.3,
      YARD.glass,
    ),
    'lantern-glass',
  );
  for (let x = lantern[0]; x <= lantern[2] + 0.01; x += 2)
    for (const z of [lantern[1], lantern[3] - 0.12])
      d.put(drawn(x - 0.06, z, x + 0.06, z + 0.12, ly + 0.35, ly + 1.4, YARD.trim), 'lantern-post');
  d.out.push(
    ...roof('sy-ext-lantern', lantern[0], lantern[2], lantern[1], lantern[3], ly + 1.5, 18, {
      roof: YARD.roof,
      gable: YARD.trim,
    }).nodes,
  );
  return d.out;
}
