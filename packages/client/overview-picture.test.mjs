import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { overviewPicture } from './overview-picture.mjs';

/** Reads a pixel's color from a picture's palette PNG. */
function reader(png) {
  const width = png.readUInt32BE(16);
  const chunks = new Map();
  for (let at = 8; at < png.length; ) {
    const n = png.readUInt32BE(at);
    chunks.set(png.toString('latin1', at + 4, at + 8), png.subarray(at + 8, at + 8 + n));
    at += n + 12;
  }
  const rows = inflateSync(chunks.get('IDAT'));
  const palette = chunks.get('PLTE');
  return (x, y) => {
    const i = rows[y * (width + 1) + 1 + x] * 3;
    return `#${palette.toString('hex', i, i + 3)}`;
  };
}

describe('a map overview picture', () => {
  const box = (x0, z0, x1, z1, fill) => ({
    points: `${x0},${z0} ${x1},${z0} ${x1},${z1} ${x0},${z1}`,
    fill,
  });
  const base = {
    ground: { x: -50, z: -50, w: 100, h: 50 },
    groundColor: '#204060',
    water: [[-50, -50, 10, 10]],
    waterColor: '#0000ff',
    roads: [],
  };

  it('draws the ground, water and footprints in place, later ones on top', () => {
    const at = reader(
      overviewPicture({
        base,
        layers: {
          below: [],
          on: [
            box(0, -30, 20, -10, '#ff0000'),
            box(10, -30, 20, -10, '#00ff00'),
            { points: null, cx: 40, cz: -25, r: 5, fill: '#ffffff' },
          ],
        },
      }),
    );
    const pixel = (x, z) =>
      at(Math.floor(((x + 50) / 100) * 1536), Math.floor(((z + 50) / 50) * 768));
    expect(pixel(-45, -45)).toBe('#0000ff');
    expect(pixel(-20, -20)).toBe('#204060');
    expect(pixel(5, -20)).toBe('#ff0000');
    expect(pixel(15, -20)).toBe('#00ff00');
    expect(pixel(40, -25)).toBe('#ffffff');
    expect(pixel(46, -25)).toBe('#204060');
  });

  it('dims what is below the floor shown', () => {
    const at = reader(
      overviewPicture({ base, layers: { below: [box(0, -50, 50, 0, '#c86400')], on: [] } }),
    );
    expect(at(1000, 400)).toBe('#6e3700');
  });
});
