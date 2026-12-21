// Measures a building's rooms, floor by floor: each room's area, its narrowest width, its doors,
// and how much of its open floor a body can walk (clear of furniture, reached from a door; the
// floor counted is what a body could stand on in the empty room, so an empty room is 100%). For the
// room-size rules (docs/features/maps/port-lessons.md → Rooms): compare good rooms with bad ones.
//
//   node scripts/room-measure.mjs <map> <group path> [--json] [--png out.png]
//
// The group path names groups from the top down, split by "/" ("Substation/Substation/control
// house"); that group is compiled on its own, in its parents' frames, so neighbors don't count. A room is floor walled off by walls (solids from the floor to near the ceiling)
// and closed doors; furniture is any other solid standing on the floor below head height.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { resolve } from 'node:path';
import { lib, loadPrefabs } from './mapkit/sim.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const CELL = 0.1;
const BODY = 0.35; // a character's radius (MOVEMENT.radius)
const WALL_TOP = 2.3; // a solid reaching this far above the floor is a wall, below it furniture
const DOORWAY = 1.5; // openings up to this wide split rooms; wider ones join them

function parse(argv) {
  const a = { map: argv[0], path: argv[1], json: argv.includes('--json'), png: argv.includes('--png') ? argv[argv.indexOf('--png') + 1] : undefined };
  if (!a.map || !a.path) {
    console.error('usage: node scripts/room-measure.mjs <map> <group path> [--json]');
    process.exit(2);
  }
  return a;
}

/** The map with only the group at the path left in it, inside its parents (kept for their frames). */
function only(map, path) {
  const names = path.split('/');
  const pick = (nodes, i) => {
    const g = nodes.find((n) => n.type === 'group' && (n.name === names[i] || n.id === names[i]));
    if (!g) throw new Error(`no group "${names.slice(0, i + 1).join('/')}"`);
    return i === names.length - 1 ? g : { ...g, nodes: [pick(g.nodes ?? [], i + 1)] };
  };
  return { ...map, nodes: [pick(map.nodes, 0)] };
}

/** A box's corners in the ground plane. */
function corners(b) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + u * b.hx * c + v * b.hz * s, b.z - u * b.hx * s + v * b.hz * c]);
}
function inBox(b, x, z, pad = 0) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  const dx = x - b.x, dz = z - b.z;
  const u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.abs(u) <= b.hx + pad && Math.abs(v) <= b.hz + pad;
}

/** Floor levels: where walls start, at least a few of them together. */
function levels(boxes) {
  const bottoms = boxes.filter((b) => b.hy * 2 >= WALL_TOP).map((b) => b.y - b.hy).sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i < bottoms.length; ) {
    let j = i;
    while (j + 1 < bottoms.length && bottoms[j + 1] - bottoms[i] < 0.4) j++;
    if (j - i + 1 >= 4) {
      const y = bottoms[j]; // the floor is the highest start in the cluster (walls sink a little)
      if (!out.length || y - out[out.length - 1] > 1.8) out.push(y);
    }
    i = j + 1;
  }
  return out;
}

function measureLevel(world, ground, fy, bounds) {
  const [x0, z0, x1, z1] = bounds;
  const W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL);
  const idx = (i, j) => j * W + i;
  const near = (b) => { const cs = corners(b); return cs.some(([x, z]) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1); };
  const solids = world.boxes.filter(near);
  const floors = solids.filter((b) => Math.abs(b.y + b.hy - fy) < 0.25);
  const walls = solids.filter((b) => b.y - b.hy <= fy + 0.3 && b.y + b.hy >= fy + WALL_TOP);
  const furn = solids.filter((b) => !walls.includes(b) && b.y - b.hy < fy + 1.4 && b.y + b.hy > fy + 0.15);
  // glass (windows, a storefront) walls a room off like a wall; its y is its base
  const glass = (world.glass ?? []).filter((g) => g.y <= fy + 1.2 && g.y + g.height >= fy + 1.2).map((g) => ({ x: g.x, z: g.z, yaw: g.yaw, hx: g.width / 2, hz: Math.max(g.thickness / 2, 0.08) }));
  walls.push(...glass);
  const doors = (world.doors ?? []).filter((d) => Math.abs(d.y - fy) < 0.5).map((d) => ({ ...d, hx: d.width / 2, hz: Math.max(d.thickness / 2, 0.08) }));
  const stairs = (world.ramps ?? []).filter((r) => r.bottom <= fy + 0.3 && Math.max(r.low, r.high) > fy + 0.3);

  const FLOOR = 1, WALL = 2, DOOR = 3;
  const kind = new Uint8Array(W * H);
  const furnAt = new Uint8Array(W * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
      const k = idx(i, j);
      if (walls.some((b) => inBox(b, x, z))) kind[k] = WALL;
      else if (doors.some((d) => inBox({ x: d.x, z: d.z, yaw: d.yaw, hx: d.hx, hz: d.hz }, x, z))) kind[k] = DOOR;
      else if (floors.some((b) => inBox(b, x, z)) || Math.abs(ground.heightAt(x, z) - fy) < 0.35 || stairs.some((r) => inBox({ x: r.x, z: r.z, yaw: r.yaw, hx: r.hx, hz: r.hz }, x, z))) kind[k] = FLOOR;
      if (kind[k] === FLOOR && furn.some((b) => inBox(b, x, z))) furnAt[k] = 1;
    }

  // distance (in cells) to the nearest non-room cell, and to the nearest wall or furniture
  const chamfer = (blocked) => {
    const d = new Float32Array(W * H);
    for (let k = 0; k < W * H; k++) d[k] = blocked(k) ? 0 : 1e9;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = idx(i, j);
      if (i > 0) d[k] = Math.min(d[k], d[k - 1] + 1);
      if (j > 0) d[k] = Math.min(d[k], d[k - W] + 1);
      if (i > 0 && j > 0) d[k] = Math.min(d[k], d[k - W - 1] + 1.414);
      if (i < W - 1 && j > 0) d[k] = Math.min(d[k], d[k - W + 1] + 1.414);
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = idx(i, j);
      if (i < W - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
      if (j < H - 1) d[k] = Math.min(d[k], d[k + W] + 1);
      if (i < W - 1 && j < H - 1) d[k] = Math.min(d[k], d[k + W + 1] + 1.414);
      if (i > 0 && j < H - 1) d[k] = Math.min(d[k], d[k + W - 1] + 1.414);
    }
    return d;
  };
  // rooms: floor walled off by walls and closed doors, and split at doorways. Open doorways have
  // no door to stop a flood, so the floor is first shrunk away from the walls until openings up to
  // DOORWAY wide close; each piece left is a room's core, and the floor is grown back from the cores.
  const wallDist = chamfer((k) => kind[k] !== FLOOR);
  const core = (k) => kind[k] === FLOOR && wallDist[k] * CELL > DOORWAY / 2;
  const room = new Int32Array(W * H).fill(-1);
  const rooms = [];
  for (let s = 0; s < W * H; s++) {
    if (!core(s) || room[s] >= 0) continue;
    const id = rooms.length;
    room[s] = id;
    const q = [s];
    let n = 0;
    while (q.length) {
      const k = q.pop(); n++;
      const i = k % W, j = (k / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const m = idx(a, b);
        if (core(m) && room[m] < 0) { room[m] = id; q.push(m); }
      }
    }
    rooms.push({ id, cells: [], edge: false, coreCells: n });
  }
  // grow back, breadth first, so each doorway's floor splits between the rooms either side
  let front = [];
  for (let k = 0; k < W * H; k++) if (room[k] >= 0) front.push(k);
  while (front.length) {
    const next = [];
    for (const k of front) {
      const i = k % W, j = (k / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const m = idx(a, b);
        if (kind[m] === FLOOR && room[m] < 0) { room[m] = room[k]; next.push(m); }
      }
    }
    front = next;
  }
  for (let k = 0; k < W * H; k++) {
    if (room[k] < 0) continue;
    const r = rooms[room[k]];
    r.cells.push(k);
    const i = k % W, j = (k / W) | 0;
    if (i === 0 || j === 0 || i === W - 1 || j === H - 1) r.edge = true;
  }
  // the openings between rooms: floor cells next to another room's floor, counted once per pair
  const openings = new Map();
  for (let k = 0; k < W * H; k++) {
    if (room[k] < 0) continue;
    for (const m of [k + 1, k + W]) {
      if (m >= W * H || room[m] < 0 || room[m] === room[k]) continue;
      const key = Math.min(room[k], room[m]) + ':' + Math.max(room[k], room[m]);
      openings.set(key, true);
    }
  }
  for (const r of rooms) r.openings = [...openings.keys()].filter((key) => key.split(':').map(Number).includes(r.id)).length;

  const toEdge = chamfer((k) => kind[k] !== FLOOR);
  const toSolid = chamfer((k) => kind[k] !== FLOOR || furnAt[k] === 1);
  const bodyCells = BODY / CELL;

  const out = [];
  for (const r of rooms) {
    if (r.edge && r.cells.length * CELL * CELL > 3000) continue; // a yard, not a room
    const area = r.cells.length * CELL * CELL;
    if (area < 1.5) continue; // gaps in a wall, under a stair
    let widest = 0;
    let cx = 0, cz = 0;
    for (const k of r.cells) { widest = Math.max(widest, toEdge[k]); cx += k % W; cz += (k / W) | 0; }
    // doors touching the room
    const set = new Set(r.cells);
    const roomDoors = doors.filter((d) => {
      for (const t of [-1, 1]) {
        const ox = Math.sin(d.yaw) * t * (d.hz + 0.25), oz = Math.cos(d.yaw) * t * (d.hz + 0.25);
        const i = Math.floor((d.x + ox - x0) / CELL), j = Math.floor((d.z + oz - z0) / CELL);
        if (set.has(idx(i, j))) return true;
      }
      return false;
    });
    // walkable: free of furniture with a body's clearance, reached from a door (or from anywhere if none)
    const free = r.cells.filter((k) => toSolid[k] >= bodyCells);
    let reach = free.length;
    if (roomDoors.length && free.length) {
      const freeSet = new Set(free), seen = new Set();
      const q = [];
      for (const d of roomDoors)
        for (const t of [-1, 1]) {
          const ox = Math.sin(d.yaw) * t * (d.hz + BODY + 0.1), oz = Math.cos(d.yaw) * t * (d.hz + BODY + 0.1);
          const i = Math.floor((d.x + ox - x0) / CELL), j = Math.floor((d.z + oz - z0) / CELL);
          const k = idx(i, j);
          if (freeSet.has(k) && !seen.has(k)) { seen.add(k); q.push(k); }
        }
      while (q.length) {
        const k = q.pop();
        for (const n of [k + 1, k - 1, k + W, k - W]) if (freeSet.has(n) && !seen.has(n)) { seen.add(n); q.push(n); }
      }
      reach = seen.size;
    }
    const furnCells = r.cells.filter((k) => furnAt[k]).length;
    out.push({
      at: [Math.round((x0 + (cx / r.cells.length) * CELL) * 10) / 10, Math.round((z0 + (cz / r.cells.length) * CELL) * 10) / 10],
      area: Math.round(area * 10) / 10,
      narrowest: Math.round(widest * 2 * CELL * 100) / 100,
      doors: roomDoors.length,
      openings: r.openings,
      furnished: Math.round((furnCells / r.cells.length) * 100),
      // of the floor a body could stand on in the empty room (away from the walls): an empty room is 100%
      walkable: Math.round((reach / Math.max(1, r.cells.filter((k) => toEdge[k] >= bodyCells).length)) * 100),
    });
  }
  return { rooms: out.sort((a, b) => b.area - a.area), grid: { W, H, kind, furnAt, room, kept: new Set(rooms.filter((r) => !r.edge || r.cells.length * CELL * CELL <= 3000).map((r) => r.id)) } };
}

const args = parse(process.argv.slice(2));
const map = JSON.parse(readFileSync(resolve(ROOT, 'content/maps', `${args.map}.json`), 'utf8'));
const compiled = lib.compileMap(only(map, args.path), loadPrefabs());
const world = compiled.world;
const own = world.boxes.filter((b) => b.hy < 8);
// measured inside the walls' extent only, so the ground round the building isn't a room
const wallsOnly = own.filter((b) => b.hy * 2 >= WALL_TOP);
const xs = wallsOnly.flatMap((b) => corners(b).map((p) => p[0])), zs = wallsOnly.flatMap((b) => corners(b).map((p) => p[1]));
const bounds = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
const ground = new lib.HeightGrid(world.terrain);
const measured = levels(own).map((fy) => ({ floor: Math.round(fy * 100) / 100, ...measureLevel(world, ground, fy, bounds) })).filter((l) => l.rooms.length);
const result = measured.map(({ floor, rooms }) => ({ floor, rooms }));
if (args.png) writeFileSync(args.png, png(measured.map((l) => l.grid)));
if (args.json) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`${args.map} / ${args.path}`);
  for (const l of result) {
    console.log(`  floor at ${l.floor} m: ${l.rooms.length} rooms`);
    for (const r of l.rooms)
      console.log(`    ${String(r.area).padStart(6)} m²  narrowest ${String(r.narrowest).padStart(5)} m  doors ${r.doors}  open ${r.openings}  furnished ${String(r.furnished).padStart(3)}%  walkable ${String(r.walkable).padStart(3)}%  at ${r.at.join(', ')}`);
  }
}

/** The floors side by side: rooms in colors, walls dark, doors brown, furniture gray, the rest pale. */
function png(grids) {
  const gap = 10;
  const Wt = grids.reduce((a, g) => a + g.W + gap, -gap), Ht = Math.max(...grids.map((g) => g.H));
  const px = Buffer.alloc((Wt * 4 + 1) * Ht);
  const hue = (id) => {
    const h = (id * 137.5) % 360, c = 0.45, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = 0.45;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };
  for (let y = 0; y < Ht; y++) px[y * (Wt * 4 + 1)] = 0;
  let ox = 0;
  for (const g of grids) {
    for (let j = 0; j < Ht; j++)
      for (let i = 0; i < g.W; i++) {
        let c = [245, 243, 238];
        if (j < g.H) {
          const k = j * g.W + i;
          if (g.kind[k] === 2) c = [40, 40, 44];
          else if (g.kind[k] === 3) c = [150, 90, 40];
          else if (g.room[k] >= 0) {
            c = g.kept.has(g.room[k]) ? hue(g.room[k] + 1) : [215, 215, 210];
            if (g.furnAt[k]) c = c.map((v) => v * 0.55);
          } else if (g.kind[k] === 1) c = [205, 205, 200];
        }
        // north up: the map's +z is south in the editor's top view, so rows run with z
        const o = j * (Wt * 4 + 1) + 1 + (ox + i) * 4;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
      }
    ox += g.W + gap;
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(Wt, 0); ihdr.writeUInt32BE(Ht, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]);
}
