// Downtown's outsides (docs/features/maps/downtown.md, docs/exteriors.md): each building's
// facade by its style, from the walls and openings scripts/gen-downtown.mjs gives it, so a
// moved door moves its trims. A style sets the upstairs windows, the cornice and the corners;
// a building's own `extras` in downtown-plan.mjs (signs, awnings, fire escapes, roof plant)
// say what it is. Trims are drawn; what stands on a roof or the ground is solid.
import { less } from './mapkit/faces.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

export const PAINT = { window: '#28313a', lit: '#e6b765', frame: '#2f3336', stone: '#c3b9a4', iron: '#2b2e31' };
const YAW = { s: 0, n: 180, e: 90, w: -90 };
/** No window is lit: everyone has gone (the user's call). */
const pane = () => PAINT.window;

export const SIDES = {
  n: ([x0, z0, x1]) => ({ side: 'n', along: 'x', c: z0, a: x0, b: x1, s: -1 }),
  s: ([x0, , x1, z1]) => ({ side: 's', along: 'x', c: z1, a: x0, b: x1, s: 1 }),
  w: ([x0, z0, , z1]) => ({ side: 'w', along: 'z', c: x0, a: z0, b: z1, s: -1 }),
  e: ([, z0, x1, z1]) => ({ side: 'e', along: 'z', c: x1, a: z0, b: z1, s: 1 }),
};
/** A piece on a face: [t0, t1] along it, standing d0..d1 off it; drawn unless `make` is box. */
export const onFace = (f, t0, t1, d0, d1, y0, y1, color, make = drawn) => {
  const [n0, n1] = f.s > 0 ? [f.c + d0, f.c + d1] : [f.c - d1, f.c - d0];
  return f.along === 'x' ? make(t0, n0, t1, n1, y0, y1, color) : make(n0, t0, n1, t1, y0, y1, color);
};
/** A prefab on a face at `t` along it, `d` off it, turned to look outward. */
export const hung = (f, name, t, y, d = 0, extra = {}) =>
  f.along === 'x' ? prefab(name, t, f.c + f.s * d, { yaw: YAW[f.side], ...extra }, y) : prefab(name, f.c + f.s * d, t, { yaw: YAW[f.side], ...extra }, y);

/** One window by style, its middle `at` along the face, its sill at `y`. */
function window(f, at, y, style, trim, out) {
  const p = (...q) => out.push(onFace(f, ...q));
  if (style === 'brick' || style === 'grand') {
    const h = style === 'grand' ? 2 : 1.7;
    p(at - 0.62, at + 0.62, 0, 0.04, y, y + h, pane());
    p(at - 0.03, at + 0.03, 0.04, 0.08, y, y + h, PAINT.stone); // the sash bars
    p(at - 0.62, at + 0.62, 0.04, 0.09, y + h / 2 - 0.03, y + h / 2 + 0.03, PAINT.stone);
    p(at - 0.82, at + 0.82, 0, 0.16, y - 0.14, y, trim); // sill
    p(at - 0.8, at + 0.8, 0, 0.1, y + h, y + h + 0.26, trim); // lintel
    if (style === 'brick') p(at - 0.14, at + 0.14, 0.1, 0.15, y + h, y + h + 0.36, trim); // keystone
    else {
      p(at - 0.95, at + 0.95, 0, 0.2, y + h + 0.26, y + h + 0.36, trim);
      p(at - 0.8, at + 0.8, 0.1, 0.42, y - 0.02, y + 0.03, PAINT.iron); // a balconette
      p(at - 0.8, at + 0.8, 0.38, 0.42, y + 0.6, y + 0.65, PAINT.iron);
      for (let i = 0; i < 6; i++) p(at - 0.78 + i * 0.306, at - 0.75 + i * 0.306, 0.385, 0.415, y + 0.03, y + 0.6, PAINT.iron);
    }
  } else if (style === 'civic') {
    p(at - 1.1, at + 1.1, 0, 0.04, y, y + 1.5, pane());
    p(at - 0.03, at + 0.03, 0.04, 0.08, y, y + 1.5, PAINT.frame);
    p(at - 1.35, at - 1.1, 0, 0.4, y - 0.4, y + 1.9, trim); // deep fins
    p(at + 1.1, at + 1.35, 0, 0.4, y - 0.4, y + 1.9, trim);
    p(at - 1.1, at + 1.1, 0, 0.3, y + 1.5, y + 1.72, trim);
  } else if (style === 'stone') {
    p(at - 0.8, at + 0.8, 0, 0.04, y, y + 2, pane());
    p(at - 0.03, at + 0.03, 0.04, 0.08, y, y + 2, PAINT.frame);
    p(at - 0.8, at + 0.8, 0.04, 0.09, y + 1.35, y + 1.42, PAINT.frame);
    p(at - 1, at - 0.8, 0, 0.12, y - 0.1, y + 2.15, trim);
    p(at + 0.8, at + 1, 0, 0.12, y - 0.1, y + 2.15, trim);
    p(at - 1.1, at + 1.1, 0, 0.2, y + 2.15, y + 2.35, trim);
    p(at - 1.1, at + 1.1, 0, 0.18, y - 0.25, y - 0.1, trim);
  } else {
    // plain modern: a wide pane in a thin dark frame
    p(at - 1.28, at + 1.28, 0, 0.05, y - 0.08, y + 1.58, PAINT.frame);
    p(at - 1.2, at + 1.2, 0.05, 0.08, y, y + 1.5, pane());
    p(at - 0.43, at - 0.37, 0.08, 0.11, y, y + 1.5, PAINT.frame);
    p(at + 0.37, at + 0.43, 0.08, 0.11, y, y + 1.5, PAINT.frame);
  }
}
const PITCH = { brick: 3, grand: 3.4, civic: 4.6, stone: 4.2, modern: 4.4, plain: 4.4 };

/** The upstairs of a face from y0 to the roof at h, over its clear stretches (`runsAt`). */
export function upstairs(f, y0, h, style, colors, runsAt, out) {
  const { trim } = colors;
  const floors = Math.max(1, Math.round((h - y0 - 0.5) / 3.5));
  const step = (h - y0 - 0.5) / floors;
  if (step < 2.4) return;
  for (let k = 0; k < floors; k++) {
    const y = y0 + step * k;
    for (const [a, c] of runsAt(y + 1)) {
      if (c - a < 2) continue;
      if (style === 'glass') {
        // A curtain wall: glass from slab to slab, spandrels between, fins standing proud.
        out.push(onFace(f, a + 0.3, c - 0.3, 0, 0.06, y + 0.75, y + step - 0.1, PAINT.window));
        out.push(onFace(f, a, c, 0, 0.14, y - 0.1, y + 0.75, colors.wall));
        out.push(onFace(f, a, c, 0.14, 0.18, y + 0.62, y + 0.7, trim));
        const n = Math.max(1, Math.round((c - a) / 2.2));
        for (let i = 0; i <= n; i++) {
          const t = Math.min(c - 0.1, Math.max(a + 0.1, a + ((c - a) * i) / n));
          out.push(onFace(f, t - 0.07, t + 0.07, 0, i % 3 ? 0.17 : 0.4, y - 0.1, y + step - 0.1, trim));
        }
        continue;
      }
      if (style === 'club') {
        // Blind walls: ribbed cladding, a lit slot here and there.
        const n = Math.floor((c - a) / 1.1);
        for (let i = 0; i <= n; i++) out.push(onFace(f, a + ((c - a - 0.12) * i) / n, a + ((c - a - 0.12) * i) / n + 0.12, 0, 0.12, y, y + step, trim));
        continue;
      }
      const n = Math.max(1, Math.floor((c - a - 0.6) / PITCH[style]));
      for (let i = 0; i < n; i++) if (c - a > 2.9) window(f, a + ((c - a) * (i + 0.5)) / n, y + 1, style, trim, out);
      if (style !== 'modern' && style !== 'civic') out.push(onFace(f, a, c, 0, 0.12, y + 0.05, y + 0.27, trim)); // string course
      if (style === 'stone' && c - a > 6)
        for (let i = 0; i <= n; i++) { // pilasters between the windows
          const t = Math.min(c - 0.35, Math.max(a + 0.35, a + ((c - a) * i) / n));
          out.push(onFace(f, t - 0.35, t + 0.35, 0, 0.24, y + 0.27, y + step, colors.wall));
        }
    }
  }
}

/** What crowns a face at the roof: a bracketed cornice, a heavy one, or a thin coping. */
export function crown(f, h, style, { trim, accent }, runs, corner, out) {
  for (const [a, c] of runs) {
    // round a free corner the long sides' pieces run on to meet the short sides'
    const e = (d) => (f.along === 'x' ? [Math.abs(a - f.a) < 0.05 && corner(f, a) ? a - d : a, Math.abs(c - f.b) < 0.05 && corner(f, c) ? c + d : c] : [a, c]);
    const step = (d, y0, y1, color) => { const [p, q] = e(d); out.push(onFace(f, p, q, 0, d, y0, y1, color)); };
    if (style === 'brick' || style === 'grand' || style === 'stone') {
      step(0.16, h - 0.45, h - 0.15, trim);
      step(0.32, h - 0.15, h + 0.12, trim);
      step(0.5, h + 0.12, h + 0.3, trim);
      const n = Math.max(1, Math.round((c - a) / 1.6));
      if (c - a > 1.5) for (let i = 0; i <= n; i++) {
        const t = a + 0.2 + ((c - a - 0.4) * i) / n;
        out.push(onFace(f, t - 0.09, t + 0.09, 0.16, 0.29, h - 0.42, h - 0.15, trim));
      }
    } else if (style === 'club') step(0.1, h - 0.3, h - 0.2, accent ?? trim);
    else {
      step(0.08, h + 0.45, h + 0.72, trim);
      if (style === 'civic') step(0.12, h - 0.8, h - 0.25, accent ?? trim);
    }
  }
}

/** Trims round a ground-floor opening: a doorway's frame and lamp, a shop bay, or a window. */
export function opening(f, o, y, shop, style, { trim, accent, wall, caught }, out) {
  const p = (...q) => out.push(onFace(f, ...q));
  const [a, b] = [o.at - o.width / 2, o.at + o.width / 2];
  if (!o.glass) {
    const frame = style === 'glass' || style === 'modern' ? PAINT.frame : trim;
    p(a - 0.2, a, 0, 0.14, y, y + o.top + 0.2, frame);
    p(b, b + 0.2, 0, 0.14, y, y + o.top + 0.2, frame);
    p(a, b, 0, 0.14, y + o.top, y + o.top + 0.2, frame);
    p(a - 0.3, b + 0.3, 0, 0.55, y, y + 0.03, '#8b867c'); // a threshold slab
    return;
  }
  if (shop) {
    p(a - 0.12, b + 0.12, 0, 0.12, y, y + o.bottom, accent ?? trim); // stall riser
    p(a - 0.05, b + 0.05, 0.12, 0.16, y + 0.12, y + o.bottom - 0.12, trim);
    p(a - 0.12, b + 0.12, 0, 0.2, y + o.bottom, y + o.bottom + 0.07, trim);
    p(a - 0.12, a, 0, 0.12, y + o.bottom + 0.07, y + o.top, PAINT.frame);
    p(b, b + 0.12, 0, 0.12, y + o.bottom + 0.07, y + o.top, PAINT.frame);
    p(a - 0.12, b + 0.12, 0, 0.12, y + o.top, y + o.top + 0.12, PAINT.frame);
    p(a, b, 0, 0.07, y + o.top - 0.6, y + o.top - 0.54, PAINT.frame); // transom bar
    p(o.at - 0.03, o.at + 0.03, 0, 0.07, y + o.bottom + 0.07, y + o.top, PAINT.frame);
    // caught mid-closing: this bay's shutter started down and stopped, always over head height
    const k = Math.abs(Math.round(f.c * 3 + o.at * 2)) % 5;
    if (caught && k < 3) shutter(p, a, b, Math.max(y + 2.1, y + o.top - [0.5, 0.75, 0.95][k]), y + o.top, 0.08);
    return;
  }
  const w = style === 'glass' || style === 'modern' ? PAINT.frame : trim;
  p(a - 0.15, b + 0.15, 0, 0.16, y + o.bottom - 0.12, y + o.bottom, w);
  p(a - 0.15, b + 0.15, 0, 0.1, y + o.top, y + o.top + 0.18, w);
  p(o.at - 0.025, o.at + 0.025, 0, 0.05, y + o.bottom, y + o.top, PAINT.frame);
  if (wall && style === 'civic') for (const i of [-2, -1, 1, 2]) p(o.at + i * 0.24 - 0.015, o.at + i * 0.24 + 0.015, 0.05, 0.08, y + o.bottom, y + o.top, PAINT.iron);
}

/** The foot of a face: a plinth broken at the doors, and quoins up its free corners. */
export function foot(f, runs, doors, y, top, style, { trim }, corner, out) {
  for (const r of runs)
    for (const [a, b] of less(r, doors.map((o) => [o.at - o.width / 2 - 0.21, o.at + o.width / 2 + 0.21])))
      out.push(onFace(f, a, b, 0, 0.09, y, y + 0.4, style === 'glass' ? PAINT.frame : trim));
  if (style !== 'brick' && style !== 'grand' && style !== 'stone') return;
  for (const [end, dir] of [[f.a, 1], [f.b, -1]]) {
    if (!runs.some(([a, b]) => Math.abs(a - end) < 0.05 || Math.abs(b - end) < 0.05) || !corner(f, end)) continue;
    for (let k = 0, q = y + 0.45; q + 0.5 < top; k++, q += 0.62) {
      const w = (k + (f.along === 'x' ? 0 : 1)) % 2 ? 0.45 : 0.75;
      out.push(onFace(f, Math.min(end, end + dir * w), Math.max(end, end + dir * w), 0, 0.07, q, q + 0.5, trim));
    }
  }
}

/** A roller shutter from y0 to y1, ribbed, with its box over it. */
function shutter(p, a, b, y0, y1, d = 0) {
  p(a, b, d, d + 0.09, y0, y1, '#73787b');
  const n = Math.floor((y1 - y0) / 0.62);
  for (let j = 1; j <= n; j++) if (y1 - j * 0.62 > y0 + 0.1) p(a, b, d + 0.09, d + 0.13, y1 - j * 0.62, y1 - j * 0.62 + 0.07, '#595e61');
  p(a, b, d + 0.09, d + 0.13, y0, y0 + 0.07, '#4b5053');
}

/**
 * The street storey of a building nobody can enter, `a` to `c` along the face: every front shuttered,
 * boarded up or a shut door, one in eight broken before anyone got to it. Only closed buildings wear
 * these, so a front that is shut all the way down never hides a way in.
 */
export function shutFront(f, a, c, y0, k, colors, out) {
  const street = y0 + 4.2;
  const p = (...q) => out.push(onFace(f, ...q));
  p(a, c, 0, 0.16, street - 0.75, street - 0.2, colors.accent ?? colors.trim);
  p(a, c, 0, 0.26, street - 0.2, street, colors.trim);
  p(a, c, 0, 0.06, y0, y0 + 0.45, colors.trim);
  const n = Math.max(1, Math.floor((c - a) / 4.4));
  for (let i = 0; i < n; i++) {
    const t = a + ((c - a) * (i + 0.5)) / n, half = Math.min(1.45, (c - a) / n / 2 - 0.45);
    p(t - (c - a) / n / 2, t - (c - a) / n / 2 + 0.4, 0, 0.12, y0 + 0.45, street - 0.75, colors.trim);
    const kind = (i * 3 + k) % 8;
    if (half < 1 || kind === 1) {
      p(t - 0.8, t + 0.8, 0, 0.08, y0, y0 + 2.4, '#41484c');
      p(t - 0.8, t + 0.8, 0, 0.08, y0 + 2.5, street - 0.95, pane());
    } else if (kind === 2 || kind === 5) {
      // boarded: two sheets of ply over the glass, a batten across each
      p(t - half, t + half, 0, 0.09, y0 + 0.6, street - 0.95, PAINT.frame);
      p(t - half + 0.1, t + half - 0.1, 0.09, 0.1, y0 + 0.7, street - 1.05, pane());
      p(t - half - 0.06, t - 0.02, 0.1, 0.13, y0 + 0.52, y0 + 2.86, '#a98a5e');
      p(t + 0.03, t + half + 0.04, 0.1, 0.13, y0 + 0.6, y0 + 2.7, '#9c7d52');
      for (const y of [1.05, 2.2]) p(t - half - 0.1, t + half + 0.1, 0.13, 0.17, y0 + y, y0 + y + 0.11, '#7d6340');
    } else if (kind === 7) {
      // broken: a dark hole with the glass still in its edges
      p(t - half, t + half, 0, 0.09, y0 + 0.6, street - 0.95, PAINT.frame);
      p(t - half + 0.1, t + half - 0.1, 0.09, 0.1, y0 + 0.7, street - 1.05, '#14181b');
      const [l, h, lo, hi] = [t - half + 0.1, t + half - 0.1, y0 + 0.7, street - 1.05];
      for (const tri of [[[l, lo], [l + 0.9, lo], [l, lo + 1.1]], [[h, lo], [h - 0.6, lo], [h, lo + 0.5]], [[h, hi], [h - 1, hi], [h, hi - 0.8]], [[l, hi], [l + 0.45, hi], [l, hi - 0.5]], [[l + 1.1, lo], [l + 1.5, lo], [l + 1.25, lo + 0.34]]])
        out.push({ type: 'hull', pos: [0, 0, 0], color: '#62757e', points: tri.flatMap(([u, y]) => [0.1, 0.115].map((d) => (f.along === 'x' ? [u, y, f.c + f.s * d] : [f.c + f.s * d, y, u]).map((v) => Math.round(v * 1000) / 1000))) });
    } else {
      p(t - half - 0.05, t + half + 0.05, 0, 0.16, street - 1.1, street - 0.78, '#5a5f62');
      shutter(p, t - half, t + half, y0 + 0.02, street - 1.1);
    }
  }
}

/** A closed building of the city behind: a shut street storey, windows and a crown. */
export function cityFront(f, y0, h, k, colors, out) {
  const style = ['brick', 'modern', 'grand', 'brick', 'plain'][k % 5];
  const street = y0 + 4.2;
  shutFront(f, f.a, f.b, y0, k, colors, out);
  upstairs(f, street, h, style, colors, () => [[f.a, f.b]], out);
  crown(f, h, style, colors, [[f.a, f.b]], () => false, out);
}

/** A roof's deck, parapet and plant. Nothing up here is reached, but it shows from the street. */
export function roof([x0, z0, x1, z1], h, colors, plant, out) {
  out.push(drawn(x0 + 0.35, z0 + 0.35, x1 - 0.35, z1 - 0.35, h, h + 0.04, '#45484c'));
  out.push(box(x0, z0, x1, z0 + 0.35, h, h + 0.7, colors.trim), box(x0, z1 - 0.35, x1, z1, h, h + 0.7, colors.trim));
  out.push(box(x0, z0 + 0.35, x0 + 0.35, z1 - 0.35, h, h + 0.7, colors.trim), box(x1 - 0.35, z0 + 0.35, x1, z1 - 0.35, h, h + 0.7, colors.trim));
  for (const [name, u, v, yaw = 0] of plant ?? [])
    out.push(prefab(name, x0 + (x1 - x0) * u, z0 + (z1 - z0) * v, yaw ? { yaw } : {}, h + 0.04));
}
