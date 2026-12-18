/**
 * Shading baked into a look's vertex colors once, when its geometry is built (CS-1): a body
 * darkens toward its feet, and a surface darkens where another one stands close in front of
 * it: under a rig's edge, between pouches, round a collar and a belt. The rest pose's frame
 * (feet at y = 0), so it's worked out before any pose and shared by every body in the look.
 *
 * Creases come from a coarse grid of where surfaces are: every triangle is marked into it,
 * and each vertex looks a few centimeters out along and round its normal for marked cells.
 * No allocation beyond the grid; it runs once per look, never per frame.
 */

export const BODY_SHADE = {
  /** Each flat face's value steps up or down by up to this share (CS-2), by its plane. */
  facet: 0.12,
  /** Hard gear's faces turned up are lighter by up to this share: worn, sun-bleached. */
  wear: 0.3,
  /** A vertex at the feet is this share as bright as one at `fullAt` meters and above. */
  feet: 0.88,
  fullAt: 1.3,
  /** Grid cell, meters. */
  cell: 0.025,
  /** How dark a vertex with every sample blocked gets, as a share taken off. */
  crease: 0.6,
};

/** Samples per vertex: along the normal (distance), and tilted round it (out, sideways). */
const ALONG = [0.04, 0.08];
const TILT_OUT = 0.04;
const TILT_SIDE = 0.05;
const SAMPLES = ALONG.length + 4;
const GAMMA = 1.6;

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

/**
 * Darkens `color` in place over vertices [0, end) of the non-indexed triangles in
 * `position`/`normal`: the height gradient and the creases.
 */
export function shadeBody(
  position: Float32Array,
  normal: Float32Array,
  color: Float32Array,
  end: number,
): void {
  if (end === 0) return;
  const { cell, crease, feet, fullAt } = BODY_SHADE;
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < end; i++) {
    const x = position[i * 3]!,
      y = position[i * 3 + 1]!,
      z = position[i * 3 + 2]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const pad = 0.12;
  x0 -= pad;
  y0 -= pad;
  z0 -= pad;
  const nx = Math.ceil((x1 + pad - x0) / cell);
  const ny = Math.ceil((y1 + pad - y0) / cell);
  const nz = Math.ceil((z1 + pad - z0) / cell);
  const grid = new Uint8Array(nx * ny * nz);
  const mark = (x: number, y: number, z: number) => {
    const i = Math.floor((x - x0) / cell);
    const j = Math.floor((y - y0) / cell);
    const k = Math.floor((z - z0) / cell);
    if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) grid[(j * nz + k) * nx + i] = 1;
  };
  const marked = (x: number, y: number, z: number) => {
    const i = Math.floor((x - x0) / cell);
    const j = Math.floor((y - y0) / cell);
    const k = Math.floor((z - z0) / cell);
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz
      ? grid[(j * nz + k) * nx + i]!
      : 0;
  };

  // Mark every triangle's surface, stepping no further apart than half a cell.
  for (let t = 0; t + 2 < end; t += 3) {
    const a = t * 3,
      b = a + 3,
      c = a + 6;
    const ax = position[a]!,
      ay = position[a + 1]!,
      az = position[a + 2]!;
    const ux = position[b]! - ax,
      uy = position[b + 1]! - ay,
      uz = position[b + 2]! - az;
    const vx = position[c]! - ax,
      vy = position[c + 1]! - ay,
      vz = position[c + 2]! - az;
    const len = Math.max(len3(ux, uy, uz), len3(vx, vy, vz));
    const steps = Math.max(1, Math.ceil(len / (cell * 0.5)));
    for (let p = 0; p <= steps; p++)
      for (let q = 0; p + q <= steps; q++) {
        const s = p / steps,
          r = q / steps;
        mark(ax + ux * s + vx * r, ay + uy * s + vy * r, az + uz * s + vz * r);
      }
  }

  for (let v = 0; v < end; v++) {
    const px = position[v * 3]!,
      py = position[v * 3 + 1]!,
      pz = position[v * 3 + 2]!;
    const mx = normal[v * 3]!,
      my = normal[v * 3 + 1]!,
      mz = normal[v * 3 + 2]!;
    // Two directions across the normal.
    let tx: number, ty: number, tz: number;
    if (Math.abs(my) < 0.9) {
      // n × up
      tx = -mz;
      ty = 0;
      tz = mx;
    } else {
      // n × x
      tx = 0;
      ty = mz;
      tz = -my;
    }
    const tl = len3(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const sx = my * tz - mz * ty,
      sy = mz * tx - mx * tz,
      sz = mx * ty - my * tx;
    let hit = 0;
    for (const d of ALONG) hit += marked(px + mx * d, py + my * d, pz + mz * d);
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const ox = mx * TILT_OUT + (tx * a + sx * b) * TILT_SIDE;
      const oy = my * TILT_OUT + (ty * a + sy * b) * TILT_SIDE;
      const oz = mz * TILT_OUT + (tz * a + sz * b) * TILT_SIDE;
      hit += marked(px + ox, py + oy, pz + oz);
    }
    const h = Math.min(1, Math.max(0, py / fullAt));
    const height = feet + (1 - feet) * h * h * (3 - 2 * h);
    // Squared-ish (gamma), as the character light is: vertex colors are linear.
    const k = Math.pow(height * (1 - (crease * hit) / SAMPLES), GAMMA);
    for (let j = v * 3; j < v * 3 + 3; j++) color[j] = color[j]! * k;
  }
}

/** A number in [-1, 1] from a plane's rounded normal and offset: the same for its triangles. */
function planeHash(nx: number, ny: number, nz: number, d: number): number {
  let h = Math.imul(Math.round(nx * 24) + 97, 73856093);
  h ^= Math.imul(Math.round(ny * 24) + 97, 19349663);
  h ^= Math.imul(Math.round(nz * 24) + 97, 83492791);
  h ^= Math.imul(Math.round(d * 400), 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

/**
 * Value steps per flat face, so the low poly reads as cut planes rather than a smooth
 * blur, and on hard gear lighter faces turned up, as worn and bleached edges (CS-2). Over
 * vertices [from, to) of non-indexed triangles, in the piece's own frame (y up). Value
 * only: every channel by one factor, so no hue changes (props.md, plain finishes).
 */
export function facetPiece(
  position: Float32Array,
  normal: Float32Array,
  color: Float32Array,
  from: number,
  to: number,
  hard: boolean,
): void {
  const { facet, wear } = BODY_SHADE;
  for (let t = from; t + 2 < to; t += 3) {
    const nx = normal[t * 3]!,
      ny = normal[t * 3 + 1]!,
      nz = normal[t * 3 + 2]!;
    const d = nx * position[t * 3]! + ny * position[t * 3 + 1]! + nz * position[t * 3 + 2]!;
    let k = 1 + facet * planeHash(nx, ny, nz, d);
    if (hard && ny > 0.4) k += (wear * (ny - 0.4)) / 0.6;
    for (let j = t * 3; j < t * 3 + 9; j++) color[j] = Math.min(1, color[j]! * k);
  }
}
