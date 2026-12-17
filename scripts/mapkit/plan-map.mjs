// A compiled map drawn flat from above as a PNG, for heat maps over it: walls and cover in
// gray (tall darker), extracts in green, player spawns in blue, and cells of heat on top.
// Shared by bot-raids/run.mjs (where players fought) and loot-heatmap.mjs (where loot is).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shortId = (id) => String(id).split('/').pop();

/** The parts of a compiled map a plan draws, as plain data (it goes to JSON for workers). */
export function planOf(map) {
  const t = map.world.terrain;
  const ground = (x, z) => {
    const i = Math.max(0, Math.min(t.cols, Math.round((x - t.minX) / t.cellSize)));
    const j = Math.max(0, Math.min(t.rows, Math.round((z - t.minZ) / t.cellSize)));
    return t.heights[j * (t.cols + 1) + i] ?? 0;
  };
  const boxes = [];
  for (const b of map.world.boxes) {
    const floor = ground(b.x, b.z);
    const above = b.y + b.hy - floor;
    // Walls and cover; roofs, upper floors and anything overhead left out, so a building
    // shows its rooms and what's in them.
    if (above < 0.6 || b.y - b.hy - floor > 1.5 || b.hx * b.hz < 0.05) continue;
    boxes.push([b.x, b.z, b.hx, b.hz, b.yaw, above > 2.2 ? 1 : 0]);
  }
  const spawns = map.markers
    .filter((m) => m.type === 'playerSpawn')
    .map((m) => [shortId(m.id), m.x, m.z]);
  const extracts = (map.zones ?? []).filter((z) => z.extraction).map((z) => z.points);
  return {
    minX: t.minX,
    minZ: t.minZ,
    maxX: t.minX + t.cols * t.cellSize,
    maxZ: t.minZ + t.rows * t.cellSize,
    boxes,
    spawns,
    extracts,
  };
}

/** Light to dark, for heat drawn by its share of the hottest cell. */
export const HEAT = ['#fdcc8a', '#fc8d59', '#d7301f'];

/**
 * Writes the plan with heat over it to `file`.
 * @param {object} plan  from planOf
 * @param {{ cell: number, cells: Map<number, number>, colors?: string[] }} heat
 *   cells keyed i + j × cols in `cell` m squares from the plan's corner, each a weight
 * @param {{ title: string, spawns?: [string, number, number][], marks?: string[] }} o
 *   extra spawns to draw, and extra SVG drawn last (use `o.px`, `o.pz` from the return of
 *   planScale to place them)
 */
export async function planPng(plan, heat, file, o) {
  const sharp = (await import('sharp')).default;
  const { W, H, scale, px, pz } = planScale(plan);
  const parts = [];
  for (const [x, z, hx, hz, yaw, tall] of plan.boxes) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const pts = [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ]
      .map(([a, b]) => `${px(x + a * c + b * s)},${pz(z - a * s + b * c)}`)
      .join(' ');
    parts.push(`<polygon points="${pts}" fill="${tall ? '#5b6168' : '#8d939a'}"/>`);
  }
  for (const pts of plan.extracts)
    parts.push(
      `<polygon points="${pts.map(([x, z]) => `${px(x)},${pz(z)}`).join(' ')}" fill="#3fa34d" fill-opacity="0.45" stroke="#2c7a37"/>`,
    );
  const cols = Math.ceil(W / heat.cell);
  const colors = heat.colors ?? HEAT;
  let most = 0;
  for (const n of heat.cells.values()) most = Math.max(most, n);
  for (const [k, n] of heat.cells) {
    if (n <= 0) continue;
    const i = k % cols;
    const j = Math.floor(k / cols);
    const f = n / most;
    const a = 0.25 + 0.65 * Math.sqrt(f);
    const hot = f > 0.5 ? colors[2] : f > 0.2 ? colors[1] : colors[0];
    parts.push(
      `<rect x="${px(plan.minX + i * heat.cell)}" y="${pz(plan.minZ + j * heat.cell)}" width="${(heat.cell * scale).toFixed(1)}" height="${(heat.cell * scale).toFixed(1)}" fill="${hot}" fill-opacity="${a.toFixed(2)}"/>`,
    );
  }
  parts.push(...(o.marks ?? []));
  for (const [id, x, z] of [...plan.spawns, ...(o.spawns ?? [])])
    parts.push(
      `<circle cx="${px(x)}" cy="${pz(z)}" r="5" fill="#2166ac" stroke="#fff" stroke-width="1.5"/>`,
      `<text x="${Number(px(x)) + 8}" y="${Number(pz(z)) + 4}" font-size="13" fill="#0b2545" stroke="#fff" stroke-width="3" paint-order="stroke">${id}</text>`,
    );
  const w = Math.ceil(W * scale);
  const h = Math.ceil(H * scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Helvetica, Arial, sans-serif"><rect width="${w}" height="${h}" fill="#d9d4c7"/>${parts.join('')}<text x="10" y="22" font-size="15" fill="#222" stroke="#d9d4c7" stroke-width="3" paint-order="stroke">${o.title}</text></svg>`;
  mkdirSync(resolve(file, '..'), { recursive: true });
  await sharp(Buffer.from(svg)).png().toFile(file);
}

/** The plan's size and its meters-to-pixels functions. */
export function planScale(plan) {
  const W = plan.maxX - plan.minX;
  const H = plan.maxZ - plan.minZ;
  const scale = Math.min(4, 1600 / Math.max(W, H));
  const px = (x) => ((x - plan.minX) * scale).toFixed(1);
  const pz = (z) => ((z - plan.minZ) * scale).toFixed(1);
  return { W, H, scale, px, pz };
}

/** The cell key of a spot, for planPng's heat. */
export function cellOf(plan, cell, x, z) {
  const cols = Math.ceil((plan.maxX - plan.minX) / cell);
  return Math.floor((x - plan.minX) / cell) + Math.floor((z - plan.minZ) / cell) * cols;
}
