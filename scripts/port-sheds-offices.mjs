// The offices inside the Storage Sheds, as seen from the sheds' floors (the user's notes:
// "update exterior", twice: both were plain beige boxes), used by gen-port.mjs after the sheds
// are built (port-sheds.mjs). Two unlike buildings within the buildings:
//
// - Shed 1's chandler's office is a ship chandler's shopfront: painted boards over a dark
//   dado, a cornice, framed panes and its name over the door.
// - Shed 2's tally office is a steel cabin up on its gallery: ribbed panels, a wide glazed
//   front, a projecting roof edge; the gallery under it edged in steel, on braces.
//
// Read from the offices' own walls, so moving a door or window moves its trims. Everything is
// drawn: nothing here changes how the sheds play.
import { dresser } from './mapkit/cladding.mjs';
import { along, drawn } from './mapkit/nodes.mjs';
import { SHED_LOOK } from './port-sheds-exterior.mjs';

/** An inside wall as a face for the dresser: the one on line c, over [a, b], looking out `s`. */
function faceOf(nodes, { alongZ, c, s, a, b, y0, y1 }) {
  const wall = nodes.find((n) => {
    if (n.type !== 'wall' || (n.yaw === 90) !== alongZ) return false;
    const [x, y, z] = n.pos;
    const [line, mid] = alongZ ? [x, z] : [z, x];
    return (
      Math.abs(line - c) < 0.05 &&
      Math.abs(y - y0) < 0.05 &&
      Math.abs(mid - (a + b) / 2) < 0.4 &&
      n.size[0] < b - a + 0.5
    );
  });
  if (!wall) throw new Error(`sheds' offices: no wall on ${alongZ ? 'x' : 'z'} ${c}`);
  const mid = alongZ ? wall.pos[2] : wall.pos[0];
  const ops = (wall.openings ?? []).map((o) => {
    const at = alongZ ? mid - o.along : mid + o.along;
    return {
      a: at - o.width / 2,
      b: at + o.width / 2,
      at,
      w: o.width,
      bottom: y0 + o.bottom,
      top: y0 + o.top,
      door: !o.glass,
    };
  });
  return { alongZ, c, s, t: 0.2, a, b, yb: y0, yt: y1, ops };
}

/** A face with its sills a step under its boards' edges, so the two tops never lie level. */
const lowered = (f) => ({ ...f, ops: f.ops.map((o) => ({ ...o, bottom: o.bottom - 0.015 })) });

/** Shed 1's nodes with the chandler's office dressed (`D` as storageShedOne's). */
export function withChandlersOffice(nodes, { D }) {
  const L = { dado: '#2f3f48', board: '#a9a391', lap: '#958f7e', trim: '#4b3a2b', name: '#e4ddc8' };
  const hz = D / 2;
  const [X0, X1, Z1] = [-7, -2, -13];
  const d = dresser({ id: 's1-office', nodes: [], rooms: [], colors: [] });
  const west = faceOf(nodes, {
    alongZ: true,
    c: X0,
    s: -1,
    a: -hz + 0.1,
    b: Z1 + 0.1,
    y0: 0,
    y1: 2.8,
  });
  const south = faceOf(nodes, {
    alongZ: false,
    c: Z1,
    s: 1,
    a: X0 - 0.1,
    b: X1 - 0.1,
    y0: 0,
    y1: 2.8,
  });
  for (const f of [west, south]) {
    d.cover(f, 0.05, 0.95, 0.03, L.dado, 'dado');
    d.cover(f, 0.95, 2.8, 0.02, L.board, 'board');
    d.ribs(f, 0.95, 2.6, { step: 0.5, w: 0.03, p: 0.03, color: L.lap, clear: 0.12 });
    // the dado's rail, broken at the doors and panes
    const holes = f.ops.filter((o) => o.bottom < 1.03 && o.top > 0.95);
    let from = f.a;
    for (const o of [...holes].sort((p, q) => p.a - q.a)) {
      d.skin(f, from, o.a - 0.1, 0.95, 1.02, 0.06, L.trim, 'rail');
      from = o.b + 0.1;
    }
    d.skin(f, from, f.b, 0.95, 1.02, 0.06, L.trim, 'rail');
    d.trims(lowered(f), { color: L.trim, w: 0.1, p: 0.06 });
    d.bars(f, { color: L.trim, pane: 0.65 });
    // the cornice, in two steps
    // (the south front's run on round the corner)
    const round = (p) => (f === south ? f.a - p : f.a);
    d.skin(f, round(0.1), f.b, 2.62, 2.8, 0.1, L.trim, 'cornice');
    d.skin(f, round(0.2), f.b, 2.8, 2.98, 0.2, L.dado, 'cornice');
  }
  // the corner post where the two fronts meet
  d.put(drawn(X0 - 0.2, Z1 + 0.02, X0 - 0.02, Z1 + 0.2, 0.05, 2.62, L.trim), 'corner');
  const door = west.ops.find((o) => o.door);
  d.sign(west, 'CHANDLER', door.at - 0.1, 2.2, 0.07, {
    board: L.dado,
    color: L.name,
    p: 0.12,
    pad: 0.14,
  });
  return [...nodes, ...d.out];
}

/** Shed 2's nodes with the tally office and its gallery dressed (`L`, `D` as storageShedTwo's). */
export function withTallyOffice(nodes, { L: len, D }) {
  const K = {
    panel: '#7b8580',
    rib: '#6c7671',
    skirt: '#59635f',
    trim: '#3d4148',
    steel: '#4c5257',
  };
  const [hx, hz] = [len / 2, D / 2];
  const MZ = 3.2;
  const TOP = MZ + 2.9;
  const [X1, Z1, GX] = [-18, -11, -8.5];
  const d = dresser({ id: 's2-tally', nodes: [], rooms: [], colors: [] });
  const south = faceOf(nodes, {
    alongZ: false,
    c: Z1,
    s: 1,
    a: -hx + 0.1,
    b: X1 + 0.1,
    y0: MZ,
    y1: TOP,
  });
  const east = faceOf(nodes, {
    alongZ: true,
    c: X1,
    s: 1,
    a: -hz + 0.1,
    b: Z1 + 0.1,
    y0: MZ,
    y1: TOP,
  });
  for (const f of [south, east]) {
    d.cover(f, MZ + 0.02, MZ + 0.8, 0.03, K.skirt, 'skirt');
    d.cover(f, MZ + 0.8, TOP, 0.02, K.panel, 'panel');
    d.ribs(f, MZ + 0.82, TOP - 0.3, { step: 0.6, w: 0.06, p: 0.04, color: K.rib, clear: 0.16 });
    d.trims(lowered(f), { color: K.trim, w: 0.12, p: 0.08 });
    d.bars(f, { color: K.trim, pane: 0.95, cross: false });
    // the roof's edge, standing out over its glass
    const end = f === south ? f.b + 0.35 : f.b; // the south's runs on round the corner
    d.skin(f, f.a, end, TOP - 0.2, TOP + 0.12, 0.35, K.trim, 'eave');
    d.skin(f, f.a, end, TOP - 0.28, TOP - 0.2, 0.35, SHED_LOOK.oxide, 'eave-line');
  }
  d.put(drawn(X1 - 0.02, Z1 - 0.02, X1 + 0.16, Z1 + 0.16, MZ + 0.02, TOP - 0.28, K.trim), 'corner');
  const [w1, w2] = south.ops.filter((o) => !o.door).sort((p, q) => p.a - q.a);
  d.sign(south, 'TALLY', (w1.b + w2.a) / 2, MZ + 0.35, 0.06, {
    board: K.trim,
    color: SHED_LOOK.paint,
    p: 0.12,
    pad: 0.12,
  });
  // lamps over the glass, on the roof's edge
  for (const o of [w1, w2])
    d.put(
      drawn(o.at - 0.3, Z1 + 0.14, o.at + 0.3, Z1 + 0.4, TOP - 0.36, TOP - 0.3, '#e8ddb4'),
      'lamp',
    );

  // the gallery: a steel channel along its edge under the rails, knee braces off its posts
  d.put(drawn(-hx + 0.1, Z1 + 0.11, GX, Z1 + 0.17, MZ - 0.34, MZ - 0.02, K.steel), 'edge');
  d.put(drawn(GX + 0.005, -hz + 0.1, GX + 0.06, Z1 + 0.1, MZ - 0.34, MZ - 0.02, K.steel), 'edge');
  for (const x of [-22, -14.6, GX - 0.2])
    for (const s of [-1, 1]) {
      if (x + s * 1.1 > GX) continue;
      d.put(
        along(
          [x + s * 0.1, MZ - 1.2, Z1 - 0.17],
          [x + s * 1, MZ - 0.3, Z1 - 0.17],
          0.1,
          0.1,
          K.trim,
        ),
        'brace',
      );
    }
  // a red handrail along the rails' tops
  for (const n of nodes.filter((q) => /^s2-gallery-rail-/.test(q.id ?? ''))) {
    const [x, y, z] = n.pos;
    const [w, h, t] = n.size;
    d.put(
      drawn(
        x - w / 2 - 0.02,
        z - t / 2 - 0.02,
        x + w / 2 + 0.02,
        z + t / 2 + 0.02,
        y + h,
        y + h + 0.06,
        SHED_LOOK.oxide,
      ),
      'handrail',
    );
    if (w < t) continue;
    const k = Math.max(1, Math.round(w / 1.6));
    for (let i = 0; i <= k; i++) {
      const u = x - w / 2 + 0.04 + ((w - 0.08) * i) / k;
      d.put(
        drawn(u - 0.04, z + t / 2, u + 0.04, z + t / 2 + 0.035, y + 0.02, y + h, K.steel),
        'rail-post',
      );
    }
  }
  return [...nodes, ...d.out];
}
