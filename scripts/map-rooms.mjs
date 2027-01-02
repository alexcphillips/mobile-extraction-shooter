// The room rule on a built map: every room measured from the map's own walls and collision
// world, so a building is judged as it stands, not only on its plan sheet
// (docs/level-design/planning-a-building.md → Rooms; the rule's numbers are the plan
// sheets' `RULE` in scripts/blackwater-customs-plan.mjs).
//
//   node scripts/map-rooms.mjs <map> [--all] [--building <name>] [--gate]
//
// Walls that touch make a building; on each floor the spaces they close off are its rooms
// (a doorway still closes a room, as on a plan). Listed: a room narrower or smaller than
// the rule, one whose furniture leaves too little floor to walk (a body's clearance,
// reached from its ways in), and a door at an inside stair's foot or head. Left out of the rule:
// halls (long, with two ways in or more), stairwells, restrooms (by size only), spaces
// with no floor (an atrium's upper levels) and sealed cores with no way in.
// Also listed, for any space with a way in (a hall too): floor the AI can't walk to. The nav
// grid keeps clear of every door's open leaf, both ways, so two doors facing across a hall
// close it between them, and the rooms past them with it (the Blackwater Dorms' halls).
// --all       every room, not only the breaks: size, walkable share, ways in, pieces
// --building  one building, by the name of the group its walls sit in
// --gate      exit 1 on a break that isn't kept (a report otherwise, as check.mjs runs it)
// What is meant goes in scripts/mapkit/rooms-keep.json under the map: a point inside the
// room (or on the door), its floor's height and the reason.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RULE } from './blackwater-customs-plan.mjs';
import { readContent } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const RAD = Math.PI / 180;
const CELL = 0.25;
/** A wall line takes one cell, so a room's free cells come a cell short of its plan size. */
const WALL = CELL;
const HALL = { aspect: 3, ways: 2 };
const NEAR_STAIR = 1.2;

export function keptFor(id) {
  const all = JSON.parse(readFileSync(resolve(ROOT, 'scripts/mapkit/rooms-keep.json'), 'utf8'));
  return all[id] ?? [];
}

/** Every node that isn't a group, with its world position, yaw (degrees) and group path. */
function flatten(nodes) {
  const out = [];
  const walk = (list, at, yaw, path) => {
    const [c, s] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD)];
    for (const n of list) {
      const [x, y, z] = n.pos ?? [0, 0, 0];
      const p = [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
      const t = yaw + (n.yaw ?? 0);
      if (n.type === 'group') walk(n.nodes ?? [], p, t, [...path, n.name ?? n.id ?? '']);
      else out.push({ n, p, yaw: t, path });
    }
  };
  walk(nodes, [0, 0, 0], 0, []);
  return out;
}

const segDist = (a, b) => {
  // two wall center lines in the plane: the least distance between them, sampled
  let best = Infinity;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (let k = 0; k <= 8; k++) {
      const [x, z] = [p.a[0] + ((p.b[0] - p.a[0]) * k) / 8, p.a[1] + ((p.b[1] - p.a[1]) * k) / 8];
      const [dx, dz] = [q.b[0] - q.a[0], q.b[1] - q.a[1]];
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / len2));
      best = Math.min(best, Math.hypot(x - q.a[0] - t * dx, z - q.a[1] - t * dz));
    }
  return best;
};

/**
 * A map's rooms against the room rule.
 * @param raw the map file as written (its nodes)
 * @param world the map's CollisionWorld
 * @returns {{ rooms: object[], doors: object[], tilted: number }}
 */
/**
 * Floor the AI can't walk to is a break from this much (m²) and this share of the room's
 * floor: less is a gap behind furniture. A hall is held to the area alone, since a cut
 * across one closes everything past it.
 */
const AI_CUT = { area: 3, share: 0.35 };
/** Higher over the floor than this, a spot is the top of a seat, a bench or a planter's rim: no floor at all. */
const SEAT = 0.3;

export function scanRooms(raw, world, keep = [], nav = null) {
  const navMain = nav ? nav.componentSizes.indexOf(Math.max(...nav.componentSizes)) : -1;
  const flat = flatten(raw.nodes);
  const walls = flat
    .filter((f) => f.n.type === 'wall')
    .map((f) => {
      const [len, h] = f.n.size;
      const [c, s] = [Math.cos(f.yaw * RAD), Math.sin(f.yaw * RAD)];
      const d = [c, -s]; // the wall's own +x in the world
      return {
        ...f,
        len,
        d,
        base: f.p[1],
        top: f.p[1] + h,
        a: [f.p[0] - (d[0] * len) / 2, f.p[2] - (d[1] * len) / 2],
        b: [f.p[0] + (d[0] * len) / 2, f.p[2] + (d[1] * len) / 2],
      };
    });
  const doorNodes = flat.filter((f) => f.n.type === 'door');
  const stairNodes = flat.filter((f) => f.n.type === 'stairs');
  const prefabNodes = flat.filter((f) => f.n.type === 'prefab');
  const kept = (x, z, y) =>
    keep.find((k) => Math.abs(k.at[0] - x) < 0.01 + (k.r ?? 0) && Math.abs(k.at[1] - z) < 0.01 + (k.r ?? 0) && Math.abs((k.y ?? 0) - y) < 1.5);

  // buildings: walls that touch
  const comp = walls.map((_, i) => i);
  const find = (i) => (comp[i] === i ? i : (comp[i] = find(comp[i])));
  for (let i = 0; i < walls.length; i++)
    for (let j = i + 1; j < walls.length; j++)
      if (find(i) !== find(j) && segDist(walls[i], walls[j]) < 0.6) comp[find(i)] = find(j);
  const buildings = new Map();
  walls.forEach((w, i) => {
    const k = find(i);
    if (!buildings.has(k)) buildings.set(k, []);
    buildings.get(k).push(w);
  });

  const rooms = [];
  const insides = []; // per floor: whether a world point is indoors on it
  let tilted = 0;
  for (const ws of buildings.values()) {
    // the building's name: the deepest group all its walls share
    let name = ws[0].path;
    for (const w of ws) {
      let k = 0;
      while (k < name.length && name[k] === w.path[k]) k++;
      name = name.slice(0, k);
    }
    const building = name.at(-1) ?? ws[0].path[0] ?? 'map';
    // its frame: the first wall's line is local x
    const th = ws[0].yaw * RAD;
    const [c, s] = [Math.cos(th), Math.sin(th)];
    const [ox, oz] = [ws[0].p[0], ws[0].p[2]];
    const toLocal = (x, z) => [(x - ox) * c - (z - oz) * s, (x - ox) * s + (z - oz) * c];
    const toWorld = (x, z) => [ox + x * c + z * s, oz - x * s + z * c];
    const AX = [
      [c, -s],
      [s, c],
    ]; // local x and z in the world
    const segs = [];
    for (const w of ws) {
      const rel = (((w.yaw - ws[0].yaw) % 180) + 180) % 180;
      const alongX = rel < 1 || rel > 179;
      if (!alongX && Math.abs(rel - 90) > 1) {
        tilted++;
        continue;
      }
      const [la, lb] = [toLocal(...w.a), toLocal(...w.b)];
      const k = alongX ? 0 : 1;
      segs.push({ w, alongX, c: la[1 - k], a: Math.min(la[k], lb[k]), b: Math.max(la[k], lb[k]) });
    }
    if (segs.length < 3) continue;
    const bases = [...new Set(segs.map((g) => Math.round(g.w.base * 10) / 10))].sort((p, q) => p - q);
    const floors = bases.filter((y, i) => i === 0 || y - bases[i - 1] > 1.5);

    for (const fy of floors) {
      const fs = segs.filter((g) => g.w.base <= fy + 0.6 && g.w.top > fy + 1.5);
      if (fs.length < 3) continue;
      const xs = fs.flatMap((g) => (g.alongX ? [g.a, g.b] : [g.c]));
      const zs = fs.flatMap((g) => (g.alongX ? [g.c] : [g.a, g.b]));
      const [X0, Z0] = [Math.min(...xs) - 1, Math.min(...zs) - 1];
      const W = Math.ceil((Math.max(...xs) + 1 - X0) / CELL);
      const H = Math.ceil((Math.max(...zs) + 1 - Z0) / CELL);
      const idx = (i, j) => j * W + i;
      const mid = (i, j) => [X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL];
      const cellOf = (x, z) => [Math.floor((x - X0) / CELL), Math.floor((z - Z0) / CELL)];
      const wall = new Uint8Array(W * H);
      for (const g of fs)
        for (let t = g.a - 0.1; t <= g.b + 0.1; t += CELL / 2) {
          const [i, j] = g.alongX ? cellOf(t, g.c) : cellOf(g.c, t);
          if (i >= 0 && j >= 0 && i < W && j < H) wall[idx(i, j)] = 1;
        }
      const reg = new Int32Array(W * H).fill(-1);
      const regions = [];
      for (let s0 = 0; s0 < W * H; s0++) {
        if (wall[s0] || reg[s0] >= 0) continue;
        const r = { id: regions.length, cells: [], i0: W, i1: -1, j0: H, j1: -1, outside: false };
        const q = [s0];
        reg[s0] = r.id;
        while (q.length) {
          const k = q.pop();
          const i = k % W;
          const j = (k - i) / W;
          r.cells.push(k);
          r.i0 = Math.min(r.i0, i);
          r.i1 = Math.max(r.i1, i);
          r.j0 = Math.min(r.j0, j);
          r.j1 = Math.max(r.j1, j);
          if (i === 0 || j === 0 || i === W - 1 || j === H - 1) r.outside = true;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const [u, v] = [i + di, j + dj];
            if (u < 0 || v < 0 || u >= W || v >= H) continue;
            const kk = idx(u, v);
            if (!wall[kk] && reg[kk] < 0) {
              reg[kk] = r.id;
              q.push(kk);
            }
          }
        }
        regions.push(r);
      }
      const regAt = (x, z) => {
        const [i, j] = cellOf(x, z);
        return i < 0 || j < 0 || i >= W || j >= H ? -1 : reg[idx(i, j)];
      };
      const regAtWorld = (p) => regAt(...toLocal(p[0], p[2]));
      insides.push((p) => Math.abs(p[1] - fy) < 1 && regAtWorld(p) >= 0 && !regions[regAtWorld(p)].outside);
      const onFloor = (f) => f.p[1] > fy - 0.5 && f.p[1] < fy + 2.6;

      // ways in: the walls' openings that reach the floor
      const ways = regions.map(() => []);
      for (const g of fs)
        for (const o of g.w.n.openings ?? []) {
          // a wall standing through several floors opens only on the floor its opening starts at
          if (Math.abs(g.w.base + o.bottom - fy) > 0.35 || o.glass) continue;
          const wp = [g.w.p[0] + g.w.d[0] * o.along, g.w.p[2] + g.w.d[1] * o.along];
          const [lx, lz] = toLocal(...wp);
          const [ux, uz] = g.alongX ? [0, 0.5] : [0.5, 0];
          const [A, B] = [regAt(lx - ux, lz - uz), regAt(lx + ux, lz + uz)];
          const door = doorNodes.find((d) => Math.hypot(d.p[0] - wp[0], d.p[2] - wp[1]) < 0.8 && Math.abs(d.p[1] - fy) < 1.2);
          const way = (other) => ({ at: [lx, lz], width: o.width, door: !!door, key: door?.n.key, outside: other < 0 || regions[other].outside });
          if (A >= 0 && !regions[A].outside) ways[A].push(way(B));
          if (B >= 0 && B !== A && !regions[B].outside) ways[B].push(way(A));
        }

      const solid = (i, j) => {
        const [lx, lz] = mid(i, j);
        for (const h of [0.45, 1.0, 1.6])
          for (const [ax, [px, pz]] of [
            [AX[0], [lx - CELL / 2, lz]],
            [AX[1], [lx, lz - CELL / 2]],
          ]) {
            const [wx, wz] = toWorld(px, pz);
            if (world.raycast(wx, fy + h, wz, ax[0], 0, ax[1], CELL) !== Infinity) return true;
          }
        return false;
      };

      for (const r of regions) {
        if (r.outside) continue;
        const cut = r.cells.length * CELL * CELL;
        if (cut < 1.5) continue;
        const [bw, bd] = [(r.i1 - r.i0 + 1) * CELL, (r.j1 - r.j0 + 1) * CELL];
        // sizes as a plan draws them, wall line to wall line
        const [w, d] = [bw + WALL, bd + WALL];
        const area = (cut * w * d) / (bw * bd);
        const square = cut / (bw * bd) > 0.85;
        const narrowest = square ? Math.min(w, d) : area / Math.max(w, d);
        const [cx, cz] = toWorld(X0 + ((r.i0 + r.i1 + 1) / 2) * CELL, Z0 + ((r.j0 + r.j1 + 1) / 2) * CELL);
        const mine = ways[r.id];

        // is there a floor? (an atrium's upper level is walled but has none)
        let [floored, probed] = [0, 0];
        for (let k = 0; k < r.cells.length; k += 7) {
          const i = r.cells[k] % W;
          const [wx, wz] = toWorld(...mid(i, (r.cells[k] - i) / W));
          probed++;
          if (world.raycast(wx, fy + 1.2, wz, 0, -1, 0, 2) !== Infinity) floored++;
        }
        const here = prefabNodes.filter((f) => onFloor(f) && regAtWorld(f.p) === r.id);
        const stairs = stairNodes.filter((f) => f.p[1] > fy - 0.6 && f.p[1] < fy + 3 && regAtWorld(f.p) === r.id);
        const stairArea = stairs.reduce((n, f) => n + f.n.size[0] * f.n.size[2], 0);
        const kind =
          floored / probed < 0.5 ? 'void'
          : !mine.length ? 'sealed'
          : stairArea > area * 0.2 ? 'stairwell'
          : Math.max(w, d) / Math.min(w, d) >= HALL.aspect && mine.length >= HALL.ways ? 'hall'
          : !square && mine.length > HALL.ways ? 'hall'
          : here.some((f) => /toilet|urinal/.test(f.n.prefab)) ? 'restroom'
          : 'room';

        // walkable: free cells with a body's clearance, reached from a way in
        let walkable = null;
        let floorN = 0;
        if (kind === 'room' || kind === 'restroom') {
          // as the plan sheets measure it (blackwater-dorms-plan.mjs `measure`): of the floor a body
          // could stand on in the empty room (a cell clear of the walls), the share it still can
          const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
          const inner = new Uint8Array(W * H);
          const free = new Uint8Array(W * H);
          for (const k of r.cells) {
            const i = k % W;
            const j = (k - i) / W;
            if (NEAR.some(([di, dj]) => reg[idx(i + di, j + dj)] !== r.id)) continue;
            inner[k] = 1;
            floorN++;
            if (!solid(i, j)) free[k] = 1;
          }
          const stand = (k) => {
            if (!free[k]) return false;
            const i = k % W;
            const j = (k - i) / W;
            return NEAR.every(([di, dj]) => {
              const kk = idx(i + di, j + dj);
              return !inner[kk] || free[kk];
            });
          };
          const seen = new Uint8Array(W * H);
          const q = [];
          for (const way of mine) {
            let [best, bd2] = [-1, 1.5];
            for (const k of r.cells) {
              const i = k % W;
              const [lx, lz] = mid(i, (k - i) / W);
              const dist = Math.hypot(lx - way.at[0], lz - way.at[1]);
              if (dist < bd2 && stand(k)) [best, bd2] = [k, dist];
            }
            if (best >= 0 && !seen[best]) {
              seen[best] = 1;
              q.push(best);
            }
          }
          let reached = 0;
          while (q.length) {
            const k = q.pop();
            reached++;
            const i = k % W;
            const j = (k - i) / W;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const kk = idx(i + di, j + dj);
              if (reg[kk] === r.id && !seen[kk] && stand(kk)) {
                seen[kk] = 1;
                q.push(kk);
              }
            }
          }
          walkable = floorN ? Math.round((100 * reached) / floorN) : 0;
        }

        // floor the AI's nav grid holds but can't walk to from the rest of the map
        let cutOff = 0;
        let navFloor = 0;
        // (not a stairwell's: the floor under its flight is nobody's)
        if (nav && kind !== 'void' && kind !== 'sealed' && kind !== 'stairwell') {
          const nodes = new Set();
          for (const k of r.cells) {
            const i = k % W;
            const [wx, wz] = toWorld(...mid(i, (k - i) / W));
            const n = nav.nearest(wx, fy + 0.3, wz, 0.6, true);
            if (n < 0 || nav.nodeY(n) - fy > SEAT || fy - nav.nodeY(n) > 0.6) continue;
            if (Math.hypot(nav.nodeX(n) - wx, nav.nodeZ(n) - wz) > nav.cellSize * 0.75) continue;
            nodes.add(n);
          }
          let off = 0;
          for (const n of nodes) if (nav.component[n] !== navMain) off++;
          cutOff = off * nav.cellSize * nav.cellSize;
          navFloor = nodes.size * nav.cellSize * nav.cellSize;
        }

        const breaks = [];
        if (cutOff >= AI_CUT.area && (kind === 'hall' || cutOff >= navFloor * AI_CUT.share))
          breaks.push(`AI can't reach ${cutOff.toFixed(0)} m²`);
        if (kind === 'room' || kind === 'restroom') {
          if (narrowest < RULE.narrowest - 0.05) breaks.push(`narrow ${narrowest.toFixed(1)} m`);
          if (area < RULE.area - 0.5) breaks.push(`small ${area.toFixed(0)} m²`);
          if (kind === 'room' && walkable < RULE.walkable) breaks.push(`walkable ${walkable}%`);
        }
        const counts = {};
        for (const f of here) counts[f.n.prefab] = (counts[f.n.prefab] ?? 0) + 1;
        rooms.push({
          building,
          floor: fy,
          at: [Math.round(cx * 10) / 10, Math.round(cz * 10) / 10],
          size: [Math.round(w * 10) / 10, Math.round(d * 10) / 10],
          square,
          area: Math.round(area),
          narrowest: Math.round(narrowest * 10) / 10,
          kind,
          walkable,
          ways: mine,
          pieces: here.length,
          holds: Object.entries(counts).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, v]) => (v > 1 ? `${k}×${v}` : k)),
          breaks,
          kept: breaks.length ? keep.find((k) => Math.abs((k.y ?? 0) - fy) < 1.5 && regAtWorld([k.at[0], 0, k.at[1]]) === r.id) : undefined,
        });
      }
    }
  }

  // a door in front of a stair: by its foot or its head
  const doors = [];
  for (const st of stairNodes) {
    // an inside stair only: an outside stair or fire escape climbs to a door
    if (!insides.some((inside) => inside(st.p))) continue;
    const [sw, rise, run] = st.n.size;
    const [c, s] = [Math.cos(st.yaw * RAD), Math.sin(st.yaw * RAD)];
    for (const d of doorNodes) {
      if (d.p[1] < st.p[1] - 0.6 || d.p[1] > st.p[1] + rise + 0.6) continue;
      const [dx, dz] = [d.p[0] - st.p[0], d.p[2] - st.p[2]];
      const [lx, lz] = [dx * c - dz * s, dx * s + dz * c];
      const gap = Math.hypot(Math.max(Math.abs(lx) - sw / 2, 0), Math.max(Math.abs(lz) - run / 2, 0));
      if (gap < NEAR_STAIR)
        doors.push({ stair: st.n.id ?? '', door: d.n.id ?? '', at: [Math.round(d.p[0] * 10) / 10, Math.round(d.p[2] * 10) / 10], y: Math.round(d.p[1] * 10) / 10, gap: Math.round(gap * 10) / 10, kept: kept(d.p[0], d.p[2], d.p[1]) ?? keep.find((k) => Math.hypot(k.at[0] - d.p[0], k.at[1] - d.p[2]) < 1 && Math.abs((k.y ?? 0) - d.p[1]) < 1.5) });
    }
  }
  return { rooms, doors, tilted };
}

const waysText = (ways) => ways.map((w) => `${w.outside ? 'out' : 'in'}${w.key ? ' locked' : w.door ? '' : ' open'}${w.width > 2.4 ? ` ${w.width.toFixed(0)} m` : ''}`).join(', ');

export function formatRooms(id, { rooms, doors, tilted }, { all = false, building } = {}) {
  const mine = rooms.filter((r) => !building || r.building === building);
  const out = [];
  const row = (r) =>
    `| ${r.building} | ${r.floor.toFixed(1)} | ${r.at.join(', ')} | ${r.size.join(' × ')}${r.square ? '' : ' L'} | ${r.area} | ${r.kind} | ${r.walkable ?? '-'} | ${waysText(r.ways) || '-'} | ${r.pieces} | ${r.breaks.join('; ')}${r.kept ? ` (kept: ${r.kept.why})` : ''} |`;
  const head = ['| Building | Floor y | Middle x, z | Size m | m² | Kind | Walk % | Ways in | Pieces | Breaks |', '|---|---|---|---|---|---|---|---|---|---|'];
  const broken = mine.filter((r) => r.breaks.length);
  const open = broken.filter((r) => !r.kept);
  if (all) out.push(...head, ...mine.map(row));
  else if (open.length) out.push(...head, ...open.map(row));
  const badDoors = doors.filter((d) => !d.kept);
  for (const d of badDoors) out.push(`door at a stair: ${d.door} (${d.at.join(', ')}, y ${d.y}) ${d.gap} m from ${d.stair}`);
  if (tilted) out.push(`${tilted} walls stand off their building's lines and were left out`);
  const judged = mine.filter((r) => r.kind === 'room' || r.kind === 'restroom').length;
  const keptN = broken.length - open.length + doors.length - badDoors.length;
  out.push(
    open.length + badDoors.length
      ? `${id}: ${open.length} of ${judged} rooms break the room rule, ${badDoors.length} doors at stairs${keptN ? `, ${keptN} kept` : ''}`
      : `${id}: no room breaks the rule (${judged} rooms${keptN ? `, ${keptN} kept` : ''})`,
  );
  return { text: out.join('\n'), open: open.length + badDoors.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const take = (k) => {
    const i = args.indexOf(k);
    return i < 0 ? undefined : args.splice(i, 2)[1];
  };
  const building = take('--building');
  const flags = new Set(args.filter((a) => a.startsWith('--')));
  const [id] = args.filter((a) => !a.startsWith('--'));
  if (!id) {
    console.error('usage: node scripts/map-rooms.mjs <map> [--all] [--building <name>] [--gate]');
    process.exit(2);
  }
  const { lib, loadPrefabs } = await import('./mapkit/sim.mjs');
  const raw = readContent(`maps/${id}.json`);
  const map = lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id);
  const world = new lib.CollisionWorld(lib.compileMap(map, loadPrefabs()).world);
  const { text, open } = formatRooms(id, scanRooms(raw, world, keptFor(id), new lib.NavGrid(world)), { all: flags.has('--all'), building });
  console.log(text);
  if (flags.has('--gate') && open) process.exit(1);
}
