// The Customs Office's outside (docs/exteriors.md), used by gen-port.mjs: dressed from the
// nodes port-customs.mjs builds, in the same frame, so it follows any change to their walls
// and openings. Its own look, burgundy its accent (no other place on Port uses it), used
// sparingly: the sign, the canopy's fascia, the flag, the shed's eave band.
//
// - The Customs House is civic stone: a dark plinth, light stone string courses at the slab
//   and under the cornice, sills and heads (facade()); a parapet with coping round its roof
//   and coping on the terrace's; a clock tower over the Long Room's front, the cluster's
//   landmark, with the flag; CUSTOMS on the terrace's parapet, over the front doors; a broad
//   canopy over the front doors; roof plant.
// - The Inspection Shed is a portal-frame shed: a low gable over its hall from end to end,
//   the drive-throughs in its gable ends (INSPECTION painted over the south one), ridge
//   vents; clad, its panel joints showing, a dark base and the burgundy band under its eaves;
//   shutter housings and rails on the drive-throughs (facade()).
// - The bridge gets the house's sills, heads and band, and a stone fascia along its deck.
//
// Interiors don't change: the roofs stand on the existing roof slabs, out of every reach.
// Drawn only, but the pilasters (they look structural), the parapets, the gable's sheets
// and the tower (all out of reach).
import { buildingKit } from './mapkit/building.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { U, UT } from './port-barracks.mjs';
import { CUSTOMS_FRAME, SHED } from './port-customs.mjs';
import { facade } from './port-works-exterior.mjs';

const { SX0, HX, SX1, SZ0, SZ1, HX0, HX1, HZ0, HZ1, UZ1, BRIDGE } = CUSTOMS_FRAME;

/** The Customs Office's own colors. */
export const CUSTOMS_LOOK = {
  burgundy: '#6b2433',
  stone: '#d6cfbf', // string courses, coping, cornice
  plinth: '#6a645a',
  shedBase: '#4d5256',
  trim: '#3d4148',
  roof: '#5d6266',
  gable: '#7f868a',
  glass: '#5d7b8c',
  clock: '#efeadc',
};
const L = CUSTOMS_LOOK;
const HOUSE = { base: L.plinth, band: L.stone, trim: L.trim, roof: L.roof, glass: L.glass };
const SHED_PALETTE = {
  base: L.shedBase,
  band: L.burgundy,
  trim: L.trim,
  roof: L.roof,
  glass: L.glass,
};

/** @param {{ C: Record<string, any>, nodes: any[] }} h */
export function customsExterior({ C, nodes }) {
  const out = [];
  const ided = (id, node) => out.push({ id, ...node });
  const walls = nodes.filter((n) => n.type === 'wall');
  const rest = nodes.filter((n) => n.type !== 'wall');
  const onBridge = (w) => !w.yaw && BRIDGE.includes(w.pos[2]) && w.pos[0] > SX1;
  // each mass dressed with its own call and inside point, the walls it shares left out
  const house = walls.filter((w) => w.color === C.customs && !onBridge(w) && w.pos[0] > HX0 - 0.2);
  const bridge = walls.filter((w) => w.color === C.customs && onBridge(w));
  const shed = walls.filter((w) => w.color === SHED);
  out.push(
    ...facade('customs-house-face', [...house, ...rest], {
      color: C.customs,
      mid: [236, 103],
      palette: HOUSE,
    }),
  );
  out.push(
    ...facade('customs-bridge-face', [...bridge, ...rest], {
      color: C.customs,
      mid: [207, 107.25],
      palette: HOUSE,
    }),
  );
  out.push(
    ...facade('customs-shed-face', [...shed, ...rest], {
      color: SHED,
      mid: [180, 103],
      palette: SHED_PALETTE,
    }),
  );

  // ---------------------------------------------------------------- the Customs House
  // The parapet round its roof, with stone coping (out of reach: nothing climbs to the roof).
  const RT = UT + 0.3;
  const [rx0, rz0, rx1, rz1] = [HX0 - 0.3, HZ0 - 0.3, HX1 + 0.3, UZ1 + 0.1];
  for (const [k, a, b, c, d] of [
    ['n', rx0, rz0, rx1, rz0 + 0.3],
    ['s', rx0, rz1 - 0.3, rx1, rz1],
    ['w', rx0, rz0 + 0.3, rx0 + 0.3, rz1 - 0.3],
    ['e', rx1 - 0.3, rz0 + 0.3, rx1, rz1 - 0.3],
  ]) {
    ided(`customs-house-parapet-${k}`, box(a, b, c, d, RT, RT + 0.7, C.customs));
    // the side runs stop short of the front and back ones, so no two lie level over each other
    const side = k === 'w' || k === 'e';
    ided(
      `customs-house-coping-${k}`,
      drawn(
        a - 0.05,
        side ? b + 0.06 : b - 0.05,
        c + 0.05,
        side ? d - 0.06 : d + 0.05,
        RT + 0.7,
        RT + 0.78,
        L.stone,
      ),
    );
  }
  // coping on the terrace's parapet (its runs are the builder's: south, west, east either
  // side of the fire escape's landing)
  for (const p of nodes.filter((n) => /^customs-terrace-parapet-/.test(n.id ?? ''))) {
    const [x, y, z] = p.pos;
    const [sx, sy, sz] = p.size;
    // runs along z stop short of the south run's coping at their ends
    const alongZ = sz > sx;
    const [ez0, ez1] = alongZ
      ? [z - sz / 2, z + sz / 2 - 0.06]
      : [z - sz / 2 - 0.05, z + sz / 2 + 0.05];
    ided(
      `${p.id}-coping`,
      drawn(x - sx / 2 - 0.05, ez0, x + sx / 2 + 0.05, ez1, y + sy, y + sy + 0.08, L.stone),
    );
  }
  // The clock tower over the Long Room's front: stone, a cornice, a pyramid cap, the clock
  // on its south and north faces, the flag. A landmark, seen past the fog.
  const [tx0, tz0, tx1, tz1] = [233.5, 107.5, 238.5, 112.5];
  const TT = RT + 4.5;
  const tc = [(tx0 + tx1) / 2, (tz0 + tz1) / 2];
  ided('customs-tower', box(tx0, tz0, tx1, tz1, RT, TT, C.customs, { landmark: true }));
  ided(
    'customs-tower-band',
    drawn(tx0 - 0.04, tz0 - 0.04, tx1 + 0.04, tz1 + 0.04, RT + 0.9, RT + 1.1, L.stone),
  );
  ided(
    'customs-tower-cornice',
    drawn(tx0 - 0.2, tz0 - 0.2, tx1 + 0.2, tz1 + 0.2, TT, TT + 0.25, L.stone),
  );
  ided('customs-tower-cap', {
    type: 'cylinder',
    pos: [tc[0], r2(TT + 0.25), tc[1]],
    radius: 3.4,
    radiusTop: 0,
    height: 1.8,
    sides: 4,
    yaw: 45,
    color: L.roof,
  });
  for (const [k, z, s] of [
    ['s', tz1, 1],
    ['n', tz0, -1],
  ]) {
    const y = TT - 1.6;
    ided(`customs-clock-${k}`, {
      type: 'cylinder',
      pos: [tc[0], y, r2(z + s * 0.03)],
      radius: 1.05,
      height: 0.04,
      sides: 16,
      pitch: 90,
      color: L.clock,
      collide: false,
    });
    ided(`customs-clock-${k}-rim`, {
      type: 'cylinder',
      pos: [tc[0], y, r2(z + s * 0.01)],
      radius: 1.15,
      height: 0.02,
      sides: 16,
      pitch: 90,
      color: L.trim,
      collide: false,
    });
    // the hands at ten to two, drawn just off the face
    const f = r2(z + s * 0.065);
    ided(
      `customs-clock-${k}-hour`,
      drawn(
        tc[0] - 0.04,
        Math.min(f, f + s * 0.01),
        tc[0] + 0.04,
        Math.max(f, f + s * 0.01),
        y + 0.95,
        y + 1.5,
        L.trim,
      ),
    );
    ided(
      `customs-clock-${k}-minute`,
      drawn(
        tc[0] - 0.7,
        Math.min(f, f + s * 0.01),
        tc[0],
        Math.max(f, f + s * 0.01),
        y + 1.02,
        y + 1.08,
        L.trim,
      ),
    );
  }
  const FT = TT + 2.05;
  ided('customs-flagpole', {
    type: 'cylinder',
    pos: [tc[0], FT, tc[1]],
    radius: 0.05,
    height: 3,
    sides: 6,
    color: L.trim,
    collide: false,
  });
  ided(
    'customs-flag',
    drawn(tc[0] + 0.05, tc[1] - 0.02, tc[0] + 1.45, tc[1] + 0.02, FT + 2.0, FT + 2.9, L.burgundy),
  );
  // CUSTOMS on the terrace parapet's street face, where the avenue sees it (one sign: another
  // across the Long Room's front stacked over it and read twice)
  const pc = 0.15;
  const pz = HZ1 + 0.1;
  ided(
    'customs-front-sign-board',
    drawn(
      236 - textLength('CUSTOMS', pc) / 2 - 0.3,
      pz,
      236 + textLength('CUSTOMS', pc) / 2 + 0.3,
      pz + 0.015,
      U + 0.05,
      U + 0.95,
      L.stone,
    ),
  );
  out.push(
    ...paint('CUSTOMS', { at: [236, U + 0.12, pz], out: [0, 1], cell: pc, color: L.burgundy }).map(
      (b, k) => ({ id: `customs-front-sign-${k + 1}`, ...b }),
    ),
  );
  // the front doors' canopy: broad, cantilevered, a burgundy fascia
  const fz = HZ1 + 0.1;
  ided('customs-front-canopy', drawn(232.3, fz, 239.7, fz + 2.2, 2.78, 2.98, L.stone));
  ided(
    'customs-front-canopy-fascia',
    drawn(232.3, fz + 2.2, 239.7, fz + 2.28, 2.72, 3.0, L.burgundy),
  );
  // roof plant, out of reach
  for (const [k, x, z] of [
    [1, 222, 88],
    [2, 223.2, 88],
    [3, 248, 90],
    [4, 249.2, 90],
    [5, 247, 100.5],
  ])
    out.push(prefab('ac-condenser', x, z, { id: `customs-house-plant-${k}` }, RT));

  // ---------------------------------------------------------------- the Inspection Shed
  // The gable over the hall, ridge north to south, on the hall's flat roof slab. The kit's
  // roof runs its ridge along x, so its nodes go in a group turned 90 (local x is -z, local z
  // is x). Its eave sits clear of the slab and of the bridge's and scan room's roofs, which
  // its overhang reaches over.
  const { roof } = buildingKit({ C });
  const EAVE = UT + 0.5;
  const { nodes: sheets, ridge } = roof('customs-shed-gable', -SZ1, -SZ0, SX0, HX, EAVE, 12, {
    roof: L.roof,
    gable: L.gable,
  });
  out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes: sheets });
  // ridge vents along the ridge, drawn
  const xr = (SX0 + HX) / 2;
  for (let k = 0; k < 6; k++) {
    const z = SZ0 + 4 + k * ((SZ1 - SZ0 - 8) / 5);
    ided(
      `customs-shed-vent-${k + 1}`,
      drawn(xr - 0.45, z - 1, xr + 0.45, z + 1, ridge + 0.02, ridge + 0.4, L.trim),
    );
  }
  // INSPECTION over the south drive-through, on the gable's face
  out.push(
    ...paint('INSPECTION', {
      at: [179.8, EAVE + 0.3, SZ1 - 0.01],
      out: [0, 1],
      cell: 0.16,
      color: L.burgundy,
      off: 0.03,
    }).map((b, k) => ({ id: `customs-shed-sign-s-${k + 1}`, ...b })),
    ...paint('INSPECTION', {
      at: [179.8, EAVE + 0.3, SZ0 + 0.01],
      out: [0, -1],
      cell: 0.16,
      color: L.burgundy,
      off: 0.03,
    }).map((b, k) => ({ id: `customs-shed-sign-n-${k + 1}`, ...b })),
  );
  // the cladding's panel joints on the shed's ground walls, every 3 m, round the openings
  const mid = [180, 103];
  let joints = 0;
  for (const w of shed) {
    if (w.pos[1] > 0.1) continue;
    const alongZ = w.yaw === 90;
    const [px, , pz] = w.pos;
    const [len, h, t] = w.size;
    const c = alongZ ? px : pz;
    const m = alongZ ? pz : px;
    const s = Math.sign((alongZ ? c - mid[0] : c - mid[1]) || 1);
    const face = c + s * (t / 2);
    const ops = (w.openings ?? []).map((o) => {
      const at = alongZ ? m - o.along : m + o.along;
      return [at - o.width / 2 - 0.2, at + o.width / 2 + 0.2];
    });
    // the lean-to's roof covers the hall wall's outside at its foot: its joints stay off it
    if (alongZ && Math.abs(c - HX) < 1e-6) continue;
    for (let a = m - len / 2 + 1.5; a < m + len / 2 - 0.5; a += 3) {
      if (ops.some(([p, q]) => a > p && a < q)) continue;
      const [f0, f1] = s > 0 ? [face + 0.01, face + 0.04] : [face - 0.04, face - 0.01];
      const y1 = h - 0.45;
      out.push({
        id: `customs-shed-joint-${++joints}`,
        ...(alongZ
          ? drawn(f0, a - 0.04, f1, a + 0.04, 1.15, y1, L.trim)
          : drawn(a - 0.04, f0, a + 0.04, f1, 1.15, y1, L.trim)),
      });
    }
  }

  // ---------------------------------------------------------------- the bridge
  // a stone fascia along each side of its deck
  for (const [k, z] of [
    ['n', BRIDGE[0] - 0.13],
    ['s', BRIDGE[1] + 0.1],
  ])
    ided(
      `customs-bridge-fascia-${k}`,
      drawn(SX1 + 0.1, z, HX0 - 0.1, z + 0.03, U - 0.4, U, L.stone),
    );
  return out;
}
