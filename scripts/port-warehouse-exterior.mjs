// The Main Warehouse's outside (docs/exteriors.md), used by gen-port.mjs. port-warehouse.mjs
// builds the shell (its walls, openings and flat roof); this dresses it in the building's own
// frame, from the shell's outer walls, so it follows any change to them by itself.
//
// Its own look: a distribution center's, not the facility's orange, the ferry's teal, the
// depot's yellow or the sheds' oxide red. Navy is its accent.
// - Silhouette: a twin-span, low-pitched shed roof over the dry two-thirds, its gables at the
//   west end and against the cold store, with rooflights and ridge vents; the cold store third
//   a taller white block, flat behind a high parapet, its condensers up on a plant deck over
//   it as the landmark.
// - Walls: a precast concrete dado, the cladding's joints and its frame's column lines, a
//   navy band along the top with the operator's name (BAYLINE, our own). The cold store in
//   white insulated panels, BAYLINE COLD on them. The staff block's front on the west end in white panels with
//   ribbon windows and a navy fascia, the name large over it.
// - Openings: a dock shelter on every loading bay with its number and a dock lamp, a roller
//   shutter's housing and rails on each drive-in door, a canopy over each personnel door, the
//   drivers' door signed.
//
// The roofs, the parapet, the condensers and the dock shelters' side pads collide (they look
// structural; all but the pads are out of reach, and the pads are against the wall). The rest
// is drawn.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';

export const WH_LOOK = {
  dado: '#7c7a74',
  joint: '#6f797e',
  navy: '#26405f',
  white: '#eef0ee',
  cold: '#e3e7e8',
  coldJoint: '#c3cacd',
  glass: '#2c4a5e',
  mullion: '#3d4148',
  rubber: '#2b2d30',
  roof: '#6b7378',
  rooflight: '#a9b8bf',
  trim: '#3d4148',
  lamp: '#f2ecd0',
};
const NAME = 'BAYLINE';

/**
 * @param {object} o
 * @param {any[]} o.nodes the warehouse's nodes (its outer walls are in `o.color`)
 * @param {string} o.color the shell's outside color
 * @param {number} o.h the shell's wall height (its flat roof is 0.3 over it)
 * @param {number} o.cx the cold store's west wall: the cold store is east of it
 * @param {[number, number]} o.office the staff block's span along the west wall [z0, z1]
 * @param {[number, number]} o.canopy the bays' canopy's span along the south wall [x0, x1]
 */
export function warehouseExterior(o) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `wh-ext-${name}-${++k}`, ...node });
  const { h } = o;
  const top = h + 0.3;
  const walls = o.nodes
    .filter((w) => w.type === 'wall' && w.color === o.color)
    .map((w) => {
      const alongZ = w.yaw === 90;
      const [px, yb, pz] = w.pos;
      const [len, wh, t] = w.size;
      const mid = alongZ ? pz : px;
      const c = alongZ ? px : pz;
      return {
        alongZ,
        c,
        s: Math.sign(c),
        a: mid - len / 2,
        b: mid + len / 2,
        yb,
        yt: yb + wh,
        t,
        ops: (w.openings ?? []).map((q) => {
          const at = alongZ ? mid - q.along : mid + q.along;
          return {
            a: at - q.width / 2,
            b: at + q.width / 2,
            bottom: yb + q.bottom,
            top: yb + q.top,
            at,
            w: q.width,
          };
        }),
      };
    });
  const hx = Math.max(...walls.filter((w) => w.alongZ).map((w) => Math.abs(w.c)));
  const hz = Math.max(...walls.filter((w) => !w.alongZ).map((w) => Math.abs(w.c)));

  /** A skin on a wall's outside over [a, b] along it, [y0, y1] up, standing off p (from p0). */
  const skin = (w, a, b, y0, y1, p, col, name, p0 = 0) => {
    if (b - a < 0.05) return;
    const f = w.c + (w.s * w.t) / 2;
    const [n0, n1] = w.s > 0 ? [f + p0, f + p] : [f - p, f - p0];
    put(w.alongZ ? drawn(n0, a, n1, b, y0, y1, col) : drawn(a, n0, b, n1, y0, y1, col), name);
  };
  const solid = (w, a, b, y0, y1, p, col, name) => {
    const f = w.c + (w.s * w.t) / 2;
    const [n0, n1] = w.s > 0 ? [f, f + p] : [f - p, f];
    put(w.alongZ ? box(n0, a, n1, b, y0, y1, col) : box(a, n0, b, n1, y0, y1, col), name);
  };
  const less = ([a, b], spans) => {
    let r = [[a, b]];
    for (const [s, e] of spans)
      r = r.flatMap(([p, q]) =>
        [
          [p, Math.min(q, s)],
          [Math.max(p, e), q],
        ].filter(([x, y]) => y - x > 0.1),
      );
    return r;
  };
  const big = (q) => q.w >= 4;
  /** The spans along a wall to keep clear between heights y0 and y1 (its openings, padded). */
  const clearOf = (w, y0, y1, pad = 0) =>
    w.ops
      .filter((q) => q.bottom < y1 && q.top + (big(q) ? 0.9 : 0.5) > y0)
      .map((q) => [q.a - (big(q) ? 0.65 : 0.5) - pad, q.b + (big(q) ? 0.65 : 0.5) + pad]);
  /** Where the canopy over the bays meets the south wall (keep skins off its height there). */
  const canopyBand = (w) => (!w.alongZ && w.s > 0 ? [o.canopy] : []);
  /**
   * A skin of panels over [a, b] along a wall and [y0, y1] up, cut round the openings up to
   * their heads (a little over them) and whole above.
   */
  const band = (w, a, b, y0, y1, col, nm) => {
    const heads = w.ops
      .filter((q) => q.a < b && q.b > a && q.bottom < y1)
      .map((q) => q.top + (big(q) ? 0.9 : 0.5));
    const cut = Math.min(y1, Math.max(y0, ...heads));
    if (cut > y0)
      for (const [p, q] of less([a, b], clearOf(w, y0, cut))) skin(w, p, q, y0, cut, 0.03, col, nm);
    if (y1 > cut) skin(w, a, b, cut, y1, 0.03, col, nm);
  };
  const outN = (w) => (w.alongZ ? [w.s, 0] : [0, w.s]);
  const faceAt = (w, u, y, off) => {
    const f = w.c + w.s * (w.t / 2 + off);
    return w.alongZ ? [f, y, u] : [u, y, f];
  };
  const name = (w, text, u, y, cell, color, off) =>
    paint(text, {
      at: faceAt(w, u, y, off),
      out: outN(w),
      cell,
      color,
      off: 0,
      depth: 0.02,
    }).forEach((b) => put(b, 'letter'));

  // Each wall's stretches by finish: the cold store's (east of o.cx), the office front (the
  // west wall over the staff block) and the dry shed's.
  for (const w of walls) {
    const parts = w.alongZ
      ? w.c > 0
        ? [['cold', w.a, w.b]]
        : [
            ['office', Math.max(w.a, o.office[0]), o.office[1]],
            ['dry', o.office[1], w.b],
            ...(o.office[0] > w.a + 0.1 ? [['dry', w.a, o.office[0]]] : []),
          ]
      : [
          ['dry', w.a, o.cx],
          ['cold', o.cx, w.b],
        ];
    for (const [finish, a, b] of parts) {
      const doors = clearOf(w, 0, 4.6);
      if (finish === 'dry') {
        for (const [p, q] of less([a, b], doors)) skin(w, p, q, 0, 2.4, 0.03, WH_LOOK.dado, 'dado');
        for (const [p, q] of less([a, b], doors))
          skin(w, p, q, 2.4, 2.5, 0.06, WH_LOOK.joint, 'dado-cap');
        // the cladding's joints, clear of the canopy
        for (const y of [5.2, 8.0])
          for (const [p, q] of less([a, b], [...clearOf(w, y, y + 0.05)]))
            skin(w, p, q, y, y + 0.05, 0.05, WH_LOOK.joint, 'joint');
        // the frame's columns, every 7.5 m
        for (let u = a + 3.75; u < b - 1; u += 7.5) {
          if (clearOf(w, 0, h).some(([p, q]) => u > p - 0.3 && u < q + 0.3)) continue;
          const under = canopyBand(w).some(([p, q]) => u > p && u < q);
          for (const [y0, y1] of under
            ? [
                [2.5, 5.5],
                [6.0, h - 1.05],
              ]
            : [[2.5, h - 1.05]])
            skin(w, u - 0.15, u + 0.15, y0, y1, 0.08, WH_LOOK.joint, 'column');
        }
        skin(w, a, b, h - 1.0, h, 0.04, WH_LOOK.navy, 'band');
      } else if (finish === 'cold') {
        for (const [p, q] of less([a, b], doors))
          skin(w, p, q, 0, 0.6, 0.04, WH_LOOK.dado, 'cold-plinth');
        // the panels: cut round the doors up to their heads, whole above; on the south
        // wall they stop under the canopy and start again over it
        const canopy = canopyBand(w);
        if (canopy.length) {
          band(w, a, b, 0.6, 5.55, WH_LOOK.cold, 'cold-panel');
          for (const [p, q] of less([a, b], canopy))
            skin(w, p, q, 5.55, 5.95, 0.03, WH_LOOK.cold, 'cold-panel');
          band(w, a, b, 5.95, h, WH_LOOK.cold, 'cold-panel');
        } else band(w, a, b, 0.6, h, WH_LOOK.cold, 'cold-panel');
        for (let u = a + 3; u < b - 0.5; u += 3) {
          if (clearOf(w, 0, h).some(([p, q]) => u > p - 0.1 && u < q + 0.1)) continue;
          const under = canopyBand(w).some(([p, q]) => u > p && u < q);
          for (const [y0, y1] of under
            ? [
                [0.6, 5.55],
                [5.95, h],
              ]
            : [[0.6, h]])
            skin(w, u - 0.02, u + 0.02, y0, y1, 0.05, WH_LOOK.coldJoint, 'cold-joint');
        }
      } else {
        // the office front: white panels, a ribbon window on each floor, the navy fascia
        for (const [p, q] of less([a, b], doors))
          skin(w, p, q, 0, 0.4, 0.03, WH_LOOK.dado, 'office-plinth');
        band(w, a, b, 0.4, 6.6, WH_LOOK.white, 'office-panel');
        for (const [p, q] of less([a, b], clearOf(w, 2.2, 4)))
          skin(w, p, q, 6.6, 7.2, 0.06, WH_LOOK.navy, 'fascia');
        for (const [y0, y1] of [
          [1.0, 2.1],
          [4.1, 5.4],
        ])
          for (const [p, q] of less([a + 0.8, b - 0.8], clearOf(w, y0, y1, 0.3))) {
            skin(w, p, q, y0, y1, 0.05, WH_LOOK.glass, 'glass');
            for (
              let u = p;
              u <= q + 0.01;
              u += Math.max(1.2, (q - p) / Math.max(1, Math.round((q - p) / 1.5)))
            )
              skin(w, u - 0.04, u + 0.04, y0 - 0.05, y1 + 0.05, 0.07, WH_LOOK.mullion, 'mullion');
            skin(w, p - 0.05, q + 0.05, y0 - 0.12, y0 - 0.04, 0.09, WH_LOOK.mullion, 'sill');
          }
        // over the office: the shed's cladding and band, the name on a navy panel
        skin(w, a, b, 7.2, h - 1.0, 0.03, o.color, 'office-upper');
        skin(w, a, b, h - 1.0, h, 0.04, WH_LOOK.navy, 'band');
        const mid = (a + b) / 2;
        const cell = 0.34;
        const len = textLength(NAME, cell);
        skin(
          w,
          mid - len / 2 - 0.8,
          mid + len / 2 + 0.8,
          7.6,
          7.6 + 5 * cell + 0.6,
          0.06,
          WH_LOOK.navy,
          'name-panel',
        );
        name(w, NAME, mid, 7.9, cell, WH_LOOK.white, 0.06);
      }
    }

    // ------------------------------------------------------------ the openings
    let bay = 0;
    for (const q of w.ops) {
      if (big(q) && !w.alongZ) {
        // a loading bay: the dock shelter (side pads collide, its head drawn), its number on
        // a navy plate under the canopy, a dock lamp on an arm
        bay++;
        solid(w, q.a - 0.5, q.a, 0, q.top + 0.4, 0.55, WH_LOOK.rubber, 'shelter-pad');
        solid(w, q.b, q.b + 0.5, 0, q.top + 0.4, 0.55, WH_LOOK.rubber, 'shelter-pad');
        skin(w, q.a, q.b, q.top, q.top + 0.4, 0.55, WH_LOOK.rubber, 'shelter-head');
        skin(
          w,
          q.at - 0.45,
          q.at + 0.45,
          q.top + 0.45,
          q.top + 1.0,
          0.04,
          WH_LOOK.navy,
          'bay-plate',
        );
        name(w, String(bay).padStart(2, '0'), q.at, q.top + 0.53, 0.08, WH_LOOK.white, 0.04);
        skin(w, q.b + 0.6, q.b + 0.7, 2.6, 2.7, 0.7, WH_LOOK.trim, 'dock-lamp-arm');
        skin(w, q.b + 0.55, q.b + 0.85, 2.45, 2.75, 0.85, WH_LOOK.trim, 'dock-lamp', 0.7);
      } else if (big(q)) {
        // a drive-in door: the roller shutter's housing and its rails
        skin(w, q.a - 0.3, q.b + 0.3, q.top + 0.05, q.top + 0.6, 0.4, WH_LOOK.trim, 'shutter-box');
        skin(w, q.a - 0.18, q.a - 0.02, 0, q.top + 0.05, 0.1, WH_LOOK.navy, 'rail');
        skin(w, q.b + 0.02, q.b + 0.18, 0, q.top + 0.05, 0.1, WH_LOOK.navy, 'rail');
        skin(w, q.a, q.b, q.top - 0.5, q.top, 0.02, WH_LOOK.trim, 'curtain', -0.06);
      } else if (q.top < 2.6) {
        skin(w, q.a - 0.35, q.b + 0.35, q.top + 0.25, q.top + 0.35, 0.8, WH_LOOK.trim, 'canopy');
        if (w.alongZ && w.c < 0 && q.at > o.office[1] - 5) {
          // the drivers' door, signed
          const cell = 0.07;
          const len = textLength('DRIVERS', cell);
          skin(
            w,
            q.at - len / 2 - 0.15,
            q.at + len / 2 + 0.15,
            q.top + 0.5,
            q.top + 0.5 + 5 * cell + 0.2,
            0.06,
            WH_LOOK.navy,
            'sign',
          );
          name(w, 'DRIVERS', q.at, q.top + 0.6, cell, WH_LOOK.white, 0.06);
        }
      }
    }

    // ------------------------------------------------------------ names and downpipes
    if (!w.alongZ) {
      // the name on the band, over the dry part's middle; the cold store's on its panels
      const cell = 0.15;
      name(w, NAME, (w.a + o.cx) / 2 - 6, h - 0.88, cell, WH_LOOK.white, 0.04);
      name(w, 'BAYLINE COLD', (o.cx + w.b) / 2, 7.4, 0.2, WH_LOOK.navy, 0.03);
      // downpipes from the eaves' gutters, clear of the openings and the canopy
      for (let u = w.a + 2; u < o.cx - 1; u += 14) {
        if (clearOf(w, 0, h, 0.6).some(([p, q]) => u > p && u < q)) continue;
        if (canopyBand(w).some(([p, q]) => u > p - 0.5 && u < q + 0.5)) continue;
        if (Math.abs(u - ((w.a + o.cx) / 2 - 6)) < textLength(NAME, 0.15) / 2 + 0.6) continue;
        skin(w, u - 0.07, u + 0.07, 0.05, top, 0.2, WH_LOOK.trim, 'downpipe', 0.08);
      }
    } else if (w.c > 0) {
      name(w, 'BAYLINE COLD', 12, 7.4, 0.2, WH_LOOK.navy, 0.03);
    }
  }

  // ---------------------------------------------------------------- the roofs
  // The dry part: two low-pitched spans with their ridges along x, eaves meeting over the
  // valley, standing on the flat roof.
  const kit = buildingKit({ C: {} });
  const eave = top + 0.15;
  const PITCH = 6;
  const x0 = -hx;
  const x1 = o.cx - 0.35;
  const spans = [
    [-hz, -0.4],
    [0.4, hz],
  ];
  const t = Math.tan((PITCH * Math.PI) / 180);
  spans.forEach(([z0, z1], i) => {
    const r = kit.roof(`wh-ext-roof-${i + 1}`, x0, x1, z0, z1, eave, PITCH, {
      roof: WH_LOOK.roof,
      gable: o.color,
    });
    out.push(...r.nodes);
    const zc = (z0 + z1) / 2;
    const lowY = eave - 0.4 * t;
    // rooflights on both slopes, every 10 m, and vents along the ridge
    for (const [za, ya] of [
      [z0 - 0.4, lowY],
      [z1 + 0.4, lowY],
    ]) {
      const p = (f) => [za + (zc - za) * f, ya + (r.ridge - ya) * f + 0.1];
      for (let x = x0 + 5; x < x1 - 3; x += 10) {
        const [zA, yA] = p(0.25);
        const [zB, yB] = p(0.8);
        put(along([x, yA, zA], [x, yB, zB], 1.6, 0.03, WH_LOOK.rooflight), 'rooflight');
      }
    }
    for (let x = x0 + 4; x < x1 - 3; x += 9)
      put(
        drawn(x, zc - 0.35, x + 3, zc + 0.35, r.ridge + 0.05, r.ridge + 0.4, WH_LOOK.trim),
        'ridge-vent',
      );
    // gutters under the outer eaves; the valley's between the spans
    if (i === 0)
      put(
        drawn(x0 - 0.3, z0 - 0.62, x1 + 0.3, z0 - 0.42, lowY - 0.3, lowY - 0.05, WH_LOOK.trim),
        'gutter',
      );
    else
      put(
        drawn(x0 - 0.3, z1 + 0.42, x1 + 0.3, z1 + 0.62, lowY - 0.3, lowY - 0.05, WH_LOOK.trim),
        'gutter',
      );
  });
  put(drawn(x0 - 0.3, -0.25, x1 + 0.3, 0.25, top + 0.02, eave - 0.05, WH_LOOK.trim), 'valley');
  // The flat strip between the roof's sheets and the slab, under the eaves: a fascia.
  put(drawn(x0 - 0.3, -hz - 0.3, x1 + 0.3, -hz - 0.28, top - 0.3, eave, WH_LOOK.navy), 'fascia');
  put(drawn(x0 - 0.3, hz + 0.28, x1 + 0.3, hz + 0.3, top - 0.3, eave, WH_LOOK.navy), 'fascia');

  // The cold store: a parapet round its flat roof (it collides; it's out of reach), navy
  // coping, the condensers and the plant on the roof.
  const PH = top + 2.2; // a taller white block than the shed's eaves and ridge
  const cx = o.cx;
  const pw = 0.25;
  put(box(cx, -hz - 0.3, hx + 0.3, -hz - 0.3 + pw, top, PH, WH_LOOK.cold), 'parapet');
  put(box(cx, hz + 0.3 - pw, hx + 0.3, hz + 0.3, top, PH, WH_LOOK.cold), 'parapet');
  put(
    box(hx + 0.3 - pw, -hz - 0.3 + pw, hx + 0.3, hz + 0.3 - pw, top, PH, WH_LOOK.cold),
    'parapet',
  );
  put(box(cx, -hz - 0.3 + pw, cx + pw, hz + 0.3 - pw, top, PH, WH_LOOK.cold), 'parapet');
  for (const [a0, b0, a1, b1] of [
    [cx - 0.05, -hz - 0.35, hx + 0.35, -hz - 0.3 + pw + 0.05],
    [cx - 0.05, hz + 0.3 - pw - 0.05, hx + 0.35, hz + 0.35],
    [hx + 0.3 - pw - 0.05, -hz - 0.3 + pw + 0.05, hx + 0.35, hz + 0.3 - pw - 0.05],
    [cx - 0.05, -hz - 0.3 + pw + 0.05, cx + pw + 0.05, hz + 0.3 - pw - 0.05],
  ])
    put(drawn(a0, b0, a1, b1, PH, PH + 0.08, WH_LOOK.navy), 'coping');
  for (const [i, x] of [28, 34.5, 41].entries())
    put(prefab('evaporative-condenser', x, -16, { yaw: 180 }, top + 1.0), `condenser-${i + 1}`);
  // their plant deck, so they show over the parapet
  put(box(25.6, -17.5, 43.4, -14.6, top, top + 1.0, WH_LOOK.trim), 'plant-deck');
  // the refrigerant mains from the condensers along the roof to the plant room's riser
  for (const z of [-14.4, -14.0])
    put(
      drawn(26, z - 0.1, z < -14.2 ? 43.7 : 44.2, z + 0.1, top + 0.3, top + 0.5, WH_LOOK.trim),
      'main',
    );
  for (const [i, x] of [43.6, 44.1].entries())
    put(
      drawn(x - 0.1, i ? -14.1 : -14.5, x + 0.1, 7, top + 0.3, top + 0.5, WH_LOOK.trim),
      `main-run-${i}`,
    );
  for (const z of [-14.4, -14.0])
    for (let x = 27; x < 43.5; x += 4)
      put(drawn(x - 0.1, z - 0.2, x + 0.1, z + 0.2, top, top + 0.3, WH_LOOK.trim), 'main-stand');
  put(prefab('ac-condenser', 50, 12, { yaw: 180 }, top), 'ac-1');
  put(prefab('ac-condenser', 52.5, 12, { yaw: 180 }, top), 'ac-2');
  return out;
}
