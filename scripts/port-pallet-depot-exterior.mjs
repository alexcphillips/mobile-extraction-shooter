// The pallet depot's outside (docs/exteriors.md), used by gen-port.mjs. port-pallet-depot.mjs
// builds the depot in its frame; this dresses it from the walls it built (mapkit/faces.mjs),
// so it follows any change to them.
//
// BAYLINE's depot: its signs are BAYLINE's navy, the warehouse's operator, but the buildings
// have a working depot's own look.
// - The repair shed: green-gray profiled sheeting with its ribs over a block plinth, a pitched
//   roof with rooflights, the name (BAYLINE PALLETS) on a navy board over its big door to the
//   road.
// - The office: cream render, stone sills, a navy fascia.
// - The kiln: insulated steel panels with their seams, hazard stripes at its door, a HEAT
//   TREATMENT board over it.
//
// The shed's roof collides (out of reach). The rest is drawn.
import { along } from './mapkit/nodes.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { faceSkin, less, opsIn, outsideFaces } from './mapkit/faces.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { DEPOT_ROOMS } from './port-pallet-depot.mjs';

export const DEPOT_LOOK = {
  wall: '#a9a59b', // the shed's and office's walls (their builder's outside color)
  kiln: '#6d7a86',
  sheet: '#6f7a6e',
  rib: '#5f6a5e',
  plinth: '#7c7a74',
  stone: '#d8cdb4',
  navy: '#26405f',
  white: '#e8e6e0',
  roof: '#5d6266',
  seam: '#8c96a0',
  hazard: '#c9a227',
  black: '#26282b',
};

export function depotExterior({ nodes }) {
  const out = [];
  let k = 0;
  const put = (node, name) => out.push({ id: `depot-ext-${name}-${++k}`, ...node });
  const skin = faceSkin(put);
  const L = DEPOT_LOOK;
  const faceAt = (f, u, y, off) => {
    const c = f.c + f.s * (f.t / 2 + off);
    return f.alongZ ? [c, y, u] : [u, y, c];
  };
  const outN = (f) => (f.alongZ ? [f.s, 0] : [0, f.s]);
  const letters = (f, text, u, y, cell, color, off) =>
    paint(text, { at: faceAt(f, u, y, off), out: outN(f), cell, color, off: 0 }).forEach((b) =>
      put(b, 'letter'),
    );
  const board = (f, text, u, y, cell, back, fore) => {
    const len = textLength(text, cell);
    skin(
      f,
      u - len / 2 - 0.3,
      u + len / 2 + 0.3,
      y - 0.15,
      y + 5 * cell + 0.15,
      0.05,
      back,
      'board',
    );
    letters(f, text, u, y, cell, fore, 0.05);
  };

  // ---------------------------------------------------------------- the shed and the office
  const isShed = (f) => (f.alongZ ? f.b <= -4.8 : f.c <= -4.8);
  for (const f of outsideFaces(nodes, DEPOT_ROOMS.slice(0, 3), [L.wall])) {
    const doors = opsIn(f, 0, 4.4).map((o) => [o.a - 0.1, o.b + 0.1]);
    if (isShed(f)) {
      for (const [p, q] of less([f.a, f.b], doors)) skin(f, p, q, 0, 0.6, 0.03, L.plinth, 'plinth');
      // the sheeting: cut round every opening, band by band between their sills and heads
      const cuts = [...new Set([0.6, f.yt, ...f.ops.flatMap((o) => [o.bottom, o.top])])]
        .filter((y) => y >= 0.6 && y <= f.yt)
        .sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [y0, y1] = [cuts[i], cuts[i + 1]];
        const holes = opsIn(f, y0 + 0.01, y1 - 0.01).map((o) => [o.a, o.b]);
        for (const [p, q] of less([f.a, f.b], holes)) skin(f, p, q, y0, y1, 0.03, L.sheet, 'sheet');
      }
      const head = Math.max(0.6, ...f.ops.filter((o) => o.bottom < 0.1).map((o) => o.top + 0.2));
      for (let u = f.a + 0.5; u < f.b - 0.2; u += 1.0) {
        const over = f.ops.filter((o) => u > o.a - 0.1 && u < o.b + 0.1);
        if (!over.length) skin(f, u - 0.04, u + 0.04, 0.6, f.yt, 0.06, L.rib, 'rib');
        else if (over.every((o) => o.bottom < 0.1))
          skin(f, u - 0.04, u + 0.04, head, f.yt, 0.06, L.rib, 'rib');
        else
          for (const [y0, y1] of [
            [0.6, Math.min(...over.map((o) => o.bottom))],
            [Math.max(...over.map((o) => o.top)), f.yt],
          ])
            if (y1 - y0 > 0.1) skin(f, u - 0.04, u + 0.04, y0, y1, 0.06, L.rib, 'rib');
      }
      for (const o of f.ops.filter((q) => q.bottom > 1)) {
        skin(f, o.a - 0.08, o.b + 0.08, o.bottom - 0.1, o.bottom, 0.08, L.rib, 'sill');
      }
    } else {
      // the office: render (the wall's own color), stone sills and heads, the navy fascia
      for (const o of f.ops.filter((q) => q.bottom > 0.5)) {
        skin(f, o.a - 0.1, o.b + 0.1, o.bottom - 0.12, o.bottom - 0.02, 0.1, L.stone, 'sill');
        skin(f, o.a - 0.1, o.b + 0.1, o.top + 0.02, o.top + 0.2, 0.05, L.stone, 'head');
      }
      if (f.yt > 6) skin(f, f.a, f.b, 6.0, 6.4, 0.06, L.navy, 'fascia');
      if (f.yb < 0.1)
        for (const [p, q] of less([f.a, f.b], doors))
          skin(f, p, q, 0, 0.4, 0.03, L.plinth, 'plinth');
    }
  }
  // the name over the shed's big door to the road
  const east = outsideFaces(nodes, DEPOT_ROOMS.slice(0, 1), [L.wall]).find(
    (f) => f.alongZ && f.s > 0,
  );
  if (east) {
    const big = east.ops.find((o) => o.w >= 3.5);
    if (big) board(east, 'BAYLINE PALLETS', big.at, big.top + 0.55, 0.1, L.navy, L.white);
  }
  // the shed's roof: pitched, its ridge along it, rooflights on both slopes
  const kit = buildingKit({ C: {} });
  const [x0, z0, x1, z1] = DEPOT_ROOMS[0].r;
  const eave = 6.25 + 0.15;
  const PITCH = 12;
  const r = kit.roof('depot-ext-roof', x0, x1, z0, z1, eave, PITCH, {
    roof: L.roof,
    gable: L.sheet,
  });
  out.push(...r.nodes);
  const zc = (z0 + z1) / 2;
  const t = Math.tan((PITCH * Math.PI) / 180);
  for (const zs of [-1, 1])
    for (let x = x0 + 2; x < x1 - 2; x += 5) {
      const za = zc + zs * 1.5;
      const zb = zc + zs * 5.5;
      const ya = r.ridge - 1.5 * t + 0.1;
      const yb = r.ridge - 5.5 * t + 0.1;
      put(along([x + 0.8, ya, za], [x + 0.8, yb, zb], 1.6, 0.03, '#a9b8bf'), 'rooflight');
    }

  // ---------------------------------------------------------------- the kiln
  for (const f of outsideFaces(nodes, DEPOT_ROOMS.slice(3), [L.kiln])) {
    for (let u = f.a + 1.2; u < f.b - 0.3; u += 1.2) {
      if (f.ops.some((o) => u > o.a - 0.1 && u < o.b + 0.1)) continue;
      skin(f, u - 0.03, u + 0.03, 0.05, f.yt - 0.05, 0.04, L.seam, 'seam');
    }
    for (const o of f.ops) {
      // hazard stripes up both jambs, the board over the door
      for (const [p, q] of [
        [o.a - 0.3, o.a - 0.05],
        [o.b + 0.05, o.b + 0.3],
      ])
        for (let y = 0; y < o.top; y += 0.5)
          skin(f, p, q, y, y + 0.25, 0.05, (y / 0.5) % 2 ? L.black : L.hazard, 'hazard');
      board(f, 'HEAT TREATMENT', o.at, o.top + 0.4, 0.06, L.hazard, L.black);
    }
  }
  return out;
}
