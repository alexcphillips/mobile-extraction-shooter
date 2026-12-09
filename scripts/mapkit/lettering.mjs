// Painted lettering (the shed numbers, ships' names and boats' numbers): a 5-row block font,
// a word laid out in its cells, and the cells painted on a flat face as thin drawn boxes,
// read from outside. Used by port-sheds-exterior.mjs and the boat builders.
import { drawn } from './nodes.mjs';

/** A 5-row block font: each glyph's rows, top to bottom, left to right. */
export const FONT = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['10001', '10001', '10101', '11011', '10001'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '-': ['000', '000', '111', '000', '000'],
};

/**
 * A text's cells as [u0, u1, v0, v1] (u to the viewer's right, v up, in cells from its
 * bottom-left), and its width in cells. Runs in a row are one cell each; a run that repeats
 * straight down is merged into one.
 */
export function word(text) {
  const rects = [];
  let u = 0;
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') {
      u += 2;
      continue;
    }
    const g = FONT[ch];
    if (!g) throw new Error(`lettering: no glyph for '${ch}'`);
    g.forEach((row, i) => {
      for (let j = 0; j < row.length; ) {
        if (row[j] !== '1') {
          j++;
          continue;
        }
        let k = j;
        while (row[k + 1] === '1') k++;
        const prev = rects.find((q) => q[0] === u + j && q[1] === u + k + 1 && q[2] === 5 - i);
        if (prev) prev[2] = 4 - i;
        else rects.push([u + j, u + k + 1, 4 - i, 5 - i]);
        j = k + 1;
      }
    });
    u += g[0].length + 1;
  }
  return { rects, width: u - 1 };
}

/**
 * A text painted on a flat face square to x or z, read from outside: `at` the middle of the
 * text's bottom edge [x, y, z] on the face, `out` the face's outward normal ([±1, 0] or
 * [0, ±1] as [x, z]), `cell` a cell's size in meters, `off` how far it stands off the face.
 * Returns drawn boxes (detail: it never collides). `fine` keeps tenths of a millimeter rather
 * than the kit's centimeters, for lettering on a model.
 */
export function paint(text, { at, out, cell, color, off = 0.02, depth = 0.02, fine = false }) {
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  const box = fine
    ? (x0, z0, x1, z1, y0, y1, c) => ({
        type: 'box',
        pos: [r4((x0 + x1) / 2), r4(y0), r4((z0 + z1) / 2)],
        size: [r4(x1 - x0), r4(y1 - y0), r4(z1 - z0)],
        color: c,
        collide: false,
      })
    : drawn;
  const { rects, width } = word(text);
  const [ox, oz] = out;
  // the viewer looks at -out: their right is (out.z, -out.x)
  const [rx, rz] = [oz, -ox];
  const [x, y, z] = at;
  return rects.map(([u0, u1, v0, v1]) => {
    const a = (u0 - width / 2) * cell;
    const b = (u1 - width / 2) * cell;
    const [y0, y1] = [y + v0 * cell, y + v1 * cell];
    if (ox !== 0) {
      const f0 = x + ox * off;
      const f1 = f0 + ox * depth;
      const [za, zb] = [z + rz * a, z + rz * b].sort((p, q) => p - q);
      return box(Math.min(f0, f1), za, Math.max(f0, f1), zb, y0, y1, color);
    }
    const f0 = z + oz * off;
    const f1 = f0 + oz * depth;
    const [xa, xb] = [x + rx * a, x + rx * b].sort((p, q) => p - q);
    return box(xa, Math.min(f0, f1), xb, Math.max(f0, f1), y0, y1, color);
  });
}

/** How long a text runs, in meters, at this cell size. */
export const textLength = (text, cell) => word(text).width * cell;
