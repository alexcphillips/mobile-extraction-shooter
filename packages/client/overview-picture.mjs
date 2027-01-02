// A map from above as a PNG, for the deploy screen (map-index.mjs makes one per map and
// floor). The same drawing as the raid's map tab (src/ui/map-layers.ts → mapLayers, drawn
// there by MapGround), which as SVG is an element per footprint: tens of thousands for a
// map, seconds of a phone's main thread. It covers the map's whole terrain.
import { deflateSync } from 'node:zlib';

/** The picture's longer side, in pixels: a phone's or a PC's pane at its full sharpness. */
const LONG_SIDE = 1536;
/** Drawn this many times larger each way, then averaged down, for smooth edges. */
const SUPER = 2;
/** How dark the veil over what's below the floor shown is (MapGround's 0.45). */
const VEIL = 0.45;

/** @param {import('./src/ui/map-layers').MapLayers} drawn */
export function overviewPicture({ base, layers }) {
  const g = base.ground;
  const scale = LONG_SIDE / Math.max(g.w, g.h);
  const width = Math.round(g.w * scale);
  const height = Math.round(g.h * scale);
  const W = width * SUPER;
  const H = height * SUPER;
  const sx = W / g.w;
  const sz = H / g.h;
  const px = new Uint32Array(W * H).fill(rgb(base.groundColor));

  /** Fills from x0 to x1 on row y: the pixels whose middle is inside. */
  const span = (y, x0, x1, color) => {
    const a = Math.max(0, Math.ceil(x0 - 0.5));
    const b = Math.min(W, Math.ceil(x1 - 0.5));
    if (b > a) px.fill(color, y * W + a, y * W + b);
  };
  /** A polygon from its SVG points, filled by SVG's own rule (nonzero). */
  const polygon = (points, color) => {
    const p = points.split(' ').map((s) => {
      const [x, z] = s.split(',');
      return [(Number(x) - g.x) * sx, (Number(z) - g.z) * sz];
    });
    let top = Infinity;
    let bottom = -Infinity;
    for (const [, y] of p) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const end = Math.min(H, Math.ceil(bottom - 0.5));
    for (let y = Math.max(0, Math.ceil(top - 0.5)); y < end; y++) {
      const mid = y + 0.5;
      const hits = [];
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i];
        const [bx, by] = p[(i + 1) % p.length];
        if (ay <= mid === by <= mid) continue;
        hits.push([ax + ((mid - ay) / (by - ay)) * (bx - ax), ay < by ? 1 : -1]);
      }
      hits.sort((a, b) => a[0] - b[0]);
      let wind = 0;
      for (let i = 0; i + 1 < hits.length; i++) {
        wind += hits[i][1];
        if (wind) span(y, hits[i][0], hits[i + 1][0], color);
      }
    }
  };
  const circle = (f, color) => {
    const cx = (f.cx - g.x) * sx;
    const cy = (f.cz - g.z) * sz;
    const r = f.r * sx;
    const end = Math.min(H, Math.ceil(cy + r - 0.5));
    for (let y = Math.max(0, Math.ceil(cy - r - 0.5)); y < end; y++) {
      const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2));
      span(y, cx - half, cx + half, color);
    }
  };
  const shape = (f) => (f.points ? polygon(f.points, rgb(f.fill)) : circle(f, rgb(f.fill)));

  const water = rgb(base.waterColor);
  for (const [x, z, w, h] of base.water)
    polygon(`${x},${z} ${x + w},${z} ${x + w},${z + h} ${x},${z + h}`, water);
  for (const r of base.roads) polygon(r.points, rgb(r.fill));
  if (layers.below.length) {
    layers.below.forEach(shape);
    const dim = (v) => Math.round(v * (1 - VEIL));
    for (let i = 0; i < px.length; i++) {
      const c = px[i];
      px[i] = (dim(c >> 16) << 16) | (dim((c >> 8) & 255) << 8) | dim(c & 255);
    }
  }
  layers.on.forEach(shape);

  // averaged down to one color a pixel
  const out = new Uint32Array(width * height);
  for (let y = 0, o = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let r = 0;
      let gr = 0;
      let b = 0;
      for (let j = 0; j < SUPER; j++)
        for (let i = 0; i < SUPER; i++) {
          const c = px[(y * SUPER + j) * W + x * SUPER + i];
          r += c >> 16;
          gr += (c >> 8) & 255;
          b += c & 255;
        }
      const n = SUPER ** 2;
      out[o++] = (Math.round(r / n) << 16) | (Math.round(gr / n) << 8) | Math.round(b / n);
    }
  return png(width, height, out);
}

const rgb = (css) => parseInt(css.slice(1), 16);

/**
 * A PNG of at most 256 colors, a byte a pixel (a third of full color's size): the map's own
 * flat colors, the commonest, are kept as they are, and the blends at edges take the nearest.
 */
function png(width, height, pixels) {
  const counts = new Map();
  for (const c of pixels) counts.set(c, (counts.get(c) ?? 0) + 1);
  const palette = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 256)
    .map(([c]) => c);
  const index = new Map(palette.map((c, i) => [c, i]));
  const nearest = (c) => {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const p = palette[i];
      const d =
        ((p >> 16) - (c >> 16)) ** 2 +
        (((p >> 8) & 255) - ((c >> 8) & 255)) ** 2 +
        ((p & 255) - (c & 255)) ** 2;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best;
  };
  const raw = Buffer.alloc(height * (width + 1)); // each row after its filter byte, 0 (none)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = pixels[y * width + x];
      let i = index.get(c);
      if (i === undefined) index.set(c, (i = nearest(c)));
      raw[y * (width + 1) + 1 + x] = i;
    }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 3, 0, 0, 0], 8); // 8 bits a pixel, from the palette
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('PLTE', Buffer.from(palette.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255]))),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
