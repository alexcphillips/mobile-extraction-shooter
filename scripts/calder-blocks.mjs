// Calder's city buildings (CA-6), built for scripts/gen-calder.mjs: everything that rises
// over the streets without a builder of its own (docs/features/maps/calder.md → Places: tall
// outside, small inside). Each is a sealed mass in one of a few city styles, a wide footprint
// split into neighbors of unlike heights, and the shut ones get a closed-up street front:
// boarded, shuttered or barred, no two alike.
//
// Cheap on triangles: a floor's windows are one dark box drawn round the whole building, and
// the wall between them is piers standing proud over it. Map meters.
import { box, drawn, prefab } from './mapkit/nodes.mjs';

/** The street storey's top, where the style above starts. */
const STREET = 5;

/** pier: [pitch, width]; floor: storey height; win: window height; step: sets back up high. */
const STYLE = {
  brick: { wall: '#8c5f4c', trim: '#b8aa92', win: 1.9, floor: 3.4, pier: [3.2, 1.6], tank: true },
  tan: { wall: '#b39a78', trim: '#8d7a60', win: 1.9, floor: 3.4, pier: [3.4, 1.7], tank: true },
  brown: { wall: '#6b4c3f', trim: '#9a8570', win: 1.9, floor: 3.5, pier: [3, 1.5], step: true },
  lime: { wall: '#c4bda9', trim: '#a89f88', win: 2.3, floor: 3.7, pier: [3.6, 1.8], step: true },
  gray: { wall: '#85888a', trim: '#6d7072', win: 1.6, floor: 3.6, pier: [6.5, 0.9] },
  concrete: { wall: '#a09c93', trim: '#8a867e', win: 1.7, floor: 3.8, pier: [8, 1.2], step: true },
  slate: { wall: '#4e6272', trim: '#3c4a56', win: 2.9, floor: 3.8, pier: [3, 0.3] },
  green: { wall: '#587068', trim: '#43564f', win: 2.8, floor: 3.8, pier: [2.6, 0.35] },
};
const WINDOW = '#2f3941';

/**
 * What stands on each footprint: its parts along its longer side, [share, height, style].
 * The tall ones stay under the hotel and the offices, the two landmarks.
 */
const BLOCKS = {
  'n1-a': [
    [1, 46, 'brown'],
    [1.1, 34, 'tan'],
  ],
  'n2-a': [[1, 52, 'slate']],
  'nw-a': [[1, 30, 'brick']],
  'core-wedge': [[1, 44, 'lime']],
  'core-corner': [[1, 38, 'brick']],
  'w-a': [
    [1.2, 36, 'tan'],
    [1, 27, 'brown'],
  ],
  'w-b': [
    [1, 24, 'brick'],
    [1.2, 42, 'gray'],
  ],
  'e-b': [
    [1.2, 33, 'brown'],
    [1, 58, 'green'],
  ],
  'e-c': [
    [1, 48, 'concrete'],
    [0.9, 29, 'brick'],
  ],
  'sw-a': [
    [1, 40, 'lime'],
    [1, 26, 'tan'],
  ],
  's-a': [
    [1, 31, 'brick'],
    [1.1, 54, 'concrete'],
  ],
  'se-a': [[1, 34, 'brown']],
  'garage-shops': [[1, 27, 'tan']],
  'office-annex': [
    [1.1, 30, 'brown'],
    [1, 22, 'brick'],
  ],
  'market-annex': [[1, 43, 'gray']],
  // over shops
  grocery: [
    [1, 38, 'brick'],
    [1, 27, 'lime'],
  ],
  'w-c': [
    [1, 33, 'concrete'],
    [1.1, 22, 'brick'],
  ],
  'ce-a': [
    [1, 28, 'brick'],
    [1, 47, 'lime'],
  ],
  'e-a': [
    [1, 24, 'tan'],
    [1.2, 41, 'brown'],
    [1, 30, 'gray'],
  ],
  'e-d': [[1, 36, 'slate']],
  'se-b': [
    [1, 42, 'brick'],
    [1.1, 28, 'lime'],
  ],
  'se-c': [
    [1, 25, 'tan'],
    [1.2, 49, 'gray'],
    [1, 33, 'brick'],
  ],
  'ce-b': [[1, 36, 'brown']],
  'ce-c': [[1, 45, 'concrete']],
  'nw-b': [[1, 39, 'lime']],
  'sw-b': [[1, 29, 'brown']],
  pharmacy: [
    [1.1, 25, 'tan'],
    [1, 37, 'green'],
  ],
  liquor: [[1, 28, 'brick']],
  restaurant: [
    [1, 32, 'lime'],
    [1.1, 23, 'brown'],
  ],
  laundromat: [[1, 22, 'gray']],
  pawn: [
    [1, 31, 'brown'],
    [1, 21, 'tan'],
  ],
  'phone-repair': [[1, 35, 'concrete']],
};

/** A footprint split along its longer side by its parts' shares. */
function split([x0, z0, x1, z1], parts) {
  const total = parts.reduce((s, [share]) => s + share, 0);
  const alongX = x1 - x0 >= z1 - z0;
  const [a, b] = alongX ? [x0, x1] : [z0, z1];
  let t = a;
  return parts.map(([share, h, style], k) => {
    const end = k === parts.length - 1 ? b : Math.round(t + ((b - a) * share) / total);
    const r = alongX ? [t, z0, end, z1] : [x0, t, x1, end];
    t = end;
    return { r, h, style };
  });
}
const inset = ([x0, z0, x1, z1], d) => [x0 + d, z0 + d, x1 - d, z1 - d];

/** One building's shaft from y0 to its roof. */
function shaft(id, r, y0, top, s, out) {
  out.push(box(...r, y0, top, s.wall, { id: `${id}-shaft` }));
  const [x0, z0, x1, z1] = r;
  for (let y = y0 + 1.1, k = 1; y + s.win < top - 0.6; y += s.floor, k++)
    out.push(drawn(...inset(r, -0.12), y, y + s.win, WINDOW, { id: `${id}-floor-${k}` }));
  // the wall between the windows: piers over the bands, one at each corner
  const [pitch, w] = s.pier;
  const d = 0.3;
  const run = (a, b, put) => {
    const n = Math.max(1, Math.round((b - a - w) / pitch));
    for (let k = 0; k <= n; k++) {
      const t = a + w / 2 + ((b - a - w) * k) / n;
      put(t - w / 2, t + w / 2, k);
    }
  };
  run(x0, x1, (a, b, k) => {
    out.push(drawn(a, z0 - d, b, z0, y0, top, s.wall, { id: `${id}-pier-n${k}` }));
    out.push(drawn(a, z1, b, z1 + d, y0, top, s.wall, { id: `${id}-pier-s${k}` }));
  });
  run(z0, z1, (a, b, k) => {
    out.push(drawn(x0 - d, a, x0, b, y0, top, s.wall, { id: `${id}-pier-w${k}` }));
    out.push(drawn(x1, a, x1 + d, b, y0, top, s.wall, { id: `${id}-pier-e${k}` }));
  });
  out.push(box(...inset(r, -0.5), top, top + 0.7, s.trim, { id: `${id}-cornice` }));
}

/** The building (or row of them) over a footprint, from `y0` up. */
export function tower(p, y0) {
  const parts = BLOCKS[p.id];
  if (!parts) return null;
  const out = [];
  split(p.r, parts).forEach(({ r, h, style }, k) => {
    const id = `${p.id}-tower-${k + 1}`;
    const s = STYLE[style];
    const [x0, z0, x1, z1] = r;
    // neighbors stand a hair apart, so neither's walls cut into the other's
    const own = parts.length > 1 ? inset(r, 0.55) : r;
    const deep = Math.min(x1 - x0, z1 - z0) >= 15;
    if (s.step && deep && h > 30) {
      const mid = Math.round(y0 + (h - y0) * 0.64);
      shaft(`${id}-a`, own, y0, mid, s, out);
      shaft(`${id}-b`, inset(own, 3), mid + 0.7, h, s, out);
    } else shaft(id, own, y0, h, s, out);
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (s.tank)
      out.push(
        prefab(
          'water-tank-tower',
          cx - 2,
          cz + 1,
          {
            id: `${id}-tank`,
            colors: { tank: '#7a5c44', 'tank-dark': '#614834', accent: '#614834' },
          },
          h + 0.72,
        ),
      );
    else if (!(s.step && deep && h > 30))
      out.push(
        box(cx - 3, cz - 2.5, cx + 3, cz + 2.5, h + 0.7, h + 3.4, s.trim, { id: `${id}-plant` }),
      );
  });
  return out;
}

const FRONTS = ['boarded', 'shutters', 'barred'];
const AWNING = ['#6e3a34', '#3c5548', '#3d4a5c', '#7a6238', '#5a4a56'];

/** A shut building's street storey: a solid base, each face closed up in its own way. */
export function shutFront(p, k, street) {
  const out = [];
  const [x0, z0, x1, z1] = p.r;
  const id = (s) => `${p.id}-${s}`;
  const style = STYLE[BLOCKS[p.id]?.[0][2] ?? 'gray'];
  out.push(box(x0, z0, x1, z1, street, STREET, style.trim, { id: id('mass') }));
  const look = FRONTS[k % FRONTS.length];
  const faces = [
    ['n', 'x', z0, x0, x1, -1],
    ['s', 'x', z1, x0, x1, 1],
    ['w', 'z', x0, z0, z1, -1],
    ['e', 'z', x1, z0, z1, 1],
  ];
  for (const [f, axis, c, a, b, dir] of faces) {
    const put = (name, t0, t1, d0, d1, y0, y1, color) => {
      const [p0, p1] = dir > 0 ? [c + d0, c + d1] : [c - d1, c - d0];
      const extra = { id: id(`${f}-${name}`) };
      out.push(
        axis === 'x'
          ? drawn(t0, p0, t1, p1, y0, y1, color, extra)
          : drawn(p0, t0, p1, t1, y0, y1, color, extra),
      );
    };
    // behind the doors' and rollers' faces: level with them it tears
    put('base', a, b, 0, 0.05, street, street + 0.5, '#3a3c3e');
    put('lintel', a, b, 0, 0.16, STREET - 1.1, STREET - 0.5, style.wall);
    const n = Math.max(1, Math.floor((b - a - 2) / 5.2));
    const bay = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const t = a + bay * (i + 0.5);
      const w = Math.min(1.7, bay / 2 - 0.5);
      const top = STREET - 1.3;
      const doorway = i === (k + f.charCodeAt(0)) % n;
      if (doorway) {
        // a door nobody's opening: chained across
        put(`door-${i}`, t - 0.9, t + 0.9, 0, 0.1, street, street + 2.3, '#4a4f53');
        put(`chain-${i}`, t - 0.8, t + 0.8, 0.1, 0.16, street + 1, street + 1.08, '#1f2224');
        put(`chain2-${i}`, t - 0.8, t + 0.8, 0.1, 0.16, street + 1.14, street + 1.22, '#1f2224');
        put(`fan-${i}`, t - 0.9, t + 0.9, 0, 0.08, street + 2.4, top, WINDOW);
        continue;
      }
      if (look === 'shutters') {
        put(`roller-${i}`, t - w, t + w, 0, 0.1, street + 0.1, top, '#80858a');
        for (const j of [1, 2, 3])
          put(
            `rib-${i}-${j}`,
            t - w,
            t + w,
            0.1,
            0.14,
            street + j * 0.75,
            street + j * 0.75 + 0.08,
            '#63686c',
          );
      } else {
        put(`pane-${i}`, t - w, t + w, 0, 0.08, street + 0.8, top, WINDOW);
        if (look === 'boarded')
          for (const j of [0, 1, 2])
            put(
              `board-${i}-${j}`,
              t - w - 0.1 + 0.12 * ((i + j) % 2),
              t + w + 0.1 - 0.12 * ((i * 2 + j) % 2),
              0.08,
              0.16,
              street + 0.95 + j * 0.85,
              street + 1.5 + j * 0.85,
              ['#8a6f4e', '#7b6244', '#967a57'][(i + j) % 3],
            );
        else
          for (const j of [-2, -1, 0, 1, 2])
            put(
              `bar-${i}-${j + 2}`,
              t + (j * w) / 2.5 - 0.04,
              t + (j * w) / 2.5 + 0.04,
              0.12,
              0.2,
              street + 0.7,
              top + 0.1,
              '#26292b',
            );
      }
      // an awning on some, left up
      if ((i + k) % 3 === 0 && !(p.id === 'garage-shops' && f === 's'))
        put(
          `awning-${i}`,
          t - w - 0.2,
          t + w + 0.2,
          0.16,
          1.1,
          top + 0.05,
          top + 0.25,
          AWNING[(k + i) % AWNING.length],
        );
    }
  }
  return out;
}
/** Where `tower` starts over a shut building. */
export const SHUT_TOP = STREET;
