// Walkable ground far from any loot: how far you'd walk from each spot to the nearest
// container or loose spot, and the areas where that's too far. loot-report.mjs --gaps.

/** Too far to walk with nothing to find: under a roof, and out in the open (m). */
export const FAR = { in: 12, out: 30 };
/** Anything overhead lower than this is a roof (m). */
const ROOF = 16;
/** An area smaller than this isn't worth a line (m²). */
const SMALL = { in: 25, out: 300 };

/**
 * The areas of a compiled map too far from any loot, the biggest first.
 * @returns {{ kind: 'in'|'out', area: number, far: number, pos: number[], near: number[] }[]}
 * `near` is the middle of the area; `pos` its farthest spot, `far` m from loot. With `spots`,
 * each area also lists its ground as x, z pairs (for drawing it).
 */
export function lootGaps(map, lib, { far = FAR, small = SMALL, world, nav, spots = false } = {}) {
  world ??= new lib.CollisionWorld(map.world);
  nav ??= new lib.NavGrid(world);
  const n = nav.nodeCount;
  const main = nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
  const starts = [];
  for (const m of map.markers) {
    if (m.type !== 'lootContainer' && m.type !== 'lootSpawn') continue;
    const i = nav.nearest(m.x, m.y, m.z);
    if (i >= 0) starts.push(i);
  }
  const dist = walkFrom(nav, starts);

  // 1 an indoor gap, 2 an outdoor one
  const gap = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (nav.component[i] !== main || dist[i] < Math.min(far.in, far.out)) continue;
    const roof = world.raycast(nav.nodeX(i), nav.nodeY(i) + 1.5, nav.nodeZ(i), 0, 1, 0, ROOF);
    const inside = roof !== Infinity;
    if (dist[i] >= (inside ? far.in : far.out)) gap[i] = inside ? 1 : 2;
  }

  const rows = [];
  const cell = nav.cellSize * nav.cellSize;
  for (let s = 0; s < n; s++) {
    const kind = gap[s];
    if (!kind) continue;
    const stack = [s];
    gap[s] = 0;
    let [count, x, y, z, worst] = [0, 0, 0, 0, s];
    const at = spots ? [] : null;
    while (stack.length) {
      const i = stack.pop();
      count++;
      x += nav.nodeX(i);
      y += nav.nodeY(i);
      z += nav.nodeZ(i);
      at?.push(nav.nodeX(i), nav.nodeZ(i));
      if (dist[i] > dist[worst]) worst = i;
      for (let q = 0; q < 8; q++) {
        const j = nav.neighbor(i, q);
        if (j >= 0 && gap[j] === kind) {
          gap[j] = 0;
          stack.push(j);
        }
      }
    }
    const name = kind === 1 ? 'in' : 'out';
    if (count * cell < small[name]) continue;
    rows.push({
      kind: name,
      area: count * cell,
      far: dist[worst],
      pos: [nav.nodeX(worst), nav.nodeY(worst), nav.nodeZ(worst)],
      near: [x / count, y / count, z / count],
      ...(at ? { spots: at } : {}),
    });
  }
  return rows.sort((a, b) => b.area - a.area);
}

/**
 * Walking distance (m) from the nearest of `starts` (nav nodes) to every node, Infinity where
 * none reaches: eight ways on the grid and ladders, in a bucket queue of 0.25 m.
 */
export function walkFrom(nav, starts) {
  const dist = new Float32Array(nav.nodeCount).fill(Infinity);
  const buckets = [];
  const put = (i, d) => {
    if (d >= dist[i]) return;
    dist[i] = d;
    (buckets[Math.floor(d * 4)] ??= []).push(i);
  };
  for (const i of starts) put(i, 0);
  for (let b = 0; b < buckets.length; b++)
    for (let k = 0; k < (buckets[b]?.length ?? 0); k++) {
      const i = buckets[b][k];
      const d = dist[i];
      if (Math.floor(d * 4) !== b) continue;
      for (let q = 0; q < 8; q++) {
        const j = nav.neighbor(i, q);
        if (j >= 0) put(j, d + nav.cellSize * (q < 4 ? 1 : Math.SQRT2));
      }
      for (const j of nav.ladderNeighbors(i) ?? []) put(j, d + 3);
    }
  return dist;
}
