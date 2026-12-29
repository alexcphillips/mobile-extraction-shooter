// The next port map's rough drafts (roadmap HB-1): a plan's ground (scripts/blackwater-plans/<v>.mjs)
// built as a map to walk and look at, with no places yet. The terrain and its levels, the sea
// and the basins, the quay walls, the paving (the quays', or each site's pad at its own level),
// the roads, the rails' ballast, the bridges and lock gates, the rail tunnels (holes in the
// terrain, portals, walls, a roof level with the ground over them, rails, a stalled wagon), a
// tall marker for each site's landmark, its spawns and ways out. A dev raid each, tagged test and draft.
//
//   node scripts/gen-blackwater.mjs [c|a|valley] [--dry-run]   (default c)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mixCars } from './mapkit/cars.mjs';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { box, group, label, prefab, r2, r3, yawAlongX } from './mapkit/nodes.mjs';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';
import { mergeCells, shoreFaces, shoreFall, shoreHoles } from './mapkit/shore.mjs';
import { floorAt, layClutter, layEdge, layTrees, layUnder } from './mapkit/tree-layout.mjs';
import { DORM_BLOCKS, dormBlock, dormFootprints, dormRoofTop } from './blackwater-dorms.mjs';
import { dormsExterior } from './blackwater-dorms-exterior.mjs';
import { dormsHalls, dormsInterior } from './blackwater-dorms-interior.mjs';
import { dormsGrounds } from './blackwater-dorms-grounds.mjs';
import { CUSTOMS_RECTS, customsBones } from './blackwater-customs.mjs';
import { customsInterior } from './blackwater-customs-interior.mjs';
import { customsExterior } from './blackwater-customs-exterior.mjs';
import { customsGrounds } from './blackwater-customs-grounds.mjs';
import { customsLoot } from './blackwater-customs-loot.mjs';
import { DEPOT_RECTS, depotBones, depotGate } from './blackwater-depot.mjs';
import { depotGateInterior, depotInterior } from './blackwater-depot-interior.mjs';
import { depotExterior, depotGateExterior } from './blackwater-depot-exterior.mjs';
import { depotGrounds } from './blackwater-depot-grounds.mjs';
import { blackwaterLoot } from './blackwater-loot.mjs';
import { depotGateLoot, depotLoot, depotYardLoot } from './blackwater-depot-loot.mjs';
import { DOCK } from './blackwater-depot-plan.mjs';
import { GROUND as RAIL_GROUND, RAIL_HOLES, RAIL_RECTS, railBones, signalBox } from './blackwater-rail.mjs';
import { railExterior, signalExterior } from './blackwater-rail-exterior.mjs';
import { railGrounds } from './blackwater-rail-grounds.mjs';
import { railInterior, signalInterior } from './blackwater-rail-interior.mjs';
import { CG_RECTS, coastguardBones, GROUND as CG_GROUND } from './blackwater-coastguard.mjs';
import { coastguardExterior } from './blackwater-coastguard-exterior.mjs';
import { coastguardGrounds } from './blackwater-coastguard-grounds.mjs';
import { coastguardInterior } from './blackwater-coastguard-interior.mjs';
import { TERRACE as CABLE_TERRACE } from './blackwater-cable-plan.mjs';
import { CABLE_RECTS, cableBones, cableCells } from './blackwater-cable.mjs';
import { cableExterior } from './blackwater-cable-exterior.mjs';
import { cableGrounds, jettyZone } from './blackwater-cable-grounds.mjs';
import { cableInterior } from './blackwater-cable-interior.mjs';
import { berth } from './blackwater-berth.mjs';
import { berthExterior, shipExterior } from './blackwater-ship-exterior.mjs';
import { boatZone, pilotBoat } from './blackwater-boat.mjs';
import { railTunnel, tunnelStairCells, tunnelVent } from './blackwater-tunnel.mjs';
import { LOCK_RECTS, lockHouse, lockWorks } from './blackwater-lock.mjs';
import { CANTEEN_RECTS, dockersCanteen } from './blackwater-canteen.mjs';
import { CHANDLER_RECTS, shipChandler } from './blackwater-chandler.mjs';
import { DIVERS_RECTS, diversWorkshop } from './blackwater-divers.mjs';
import { PILOTS_RECTS, pilotsOffice } from './blackwater-pilots.mjs';
import { rowGrounds } from './blackwater-row-grounds.mjs';
import { TRANSIT_RECTS, timberGround, transitShed } from './blackwater-transit.mjs';
import { seaBlocks, stoneBays, trailerLanes } from './blackwater-stone.mjs';
import { MOORING_RECTS, mooringStore } from './blackwater-mooring.mjs';
import { BLACKWATER_PMCS, BLACKWATER_SCAV_PER_SLOT, BLACKWATER_SCAV_START_SHARE, blackwaterAi } from './blackwater-ai.mjs';
import { captain, shipBones, shipZone } from './blackwater-ship.mjs';
import { shipInterior } from './blackwater-ship-interior.mjs';
import { portalCells, portalZone, railEnd, westPortal } from './blackwater-railend.mjs';
import { LINE as RAIL_LINE, PORTAL } from './blackwater-railend-plan.mjs';
import { FRAME as SUB, SUB_RECT, substation, substationLine } from './blackwater-substation.mjs';
import { questMarkers } from './blackwater-quests.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const variant = argv.find((a) => !a.startsWith('-')) ?? 'c';
const P = (await import(`./blackwater-plans/${variant}.mjs`)).default;
const MAP_FILE = resolve(ROOT, `content/maps/${P.id}.json`);
const RAID_FILE = resolve(ROOT, `content/raids/${P.id}.json`);

const C = {
  grass: '#66704a',
  rock: '#6a6155',
  cliff: '#706c65', // terrain too steep to walk: the rock faces' own gray, so gaps between them read as rock
  concrete: '#9a978d',
  quayWall: '#7d7a72',
  deck: '#5f6266',
  parapet: '#8a8780',
  steel: '#4a4e52',
  gate: '#6b5a3e',
};
/**
 * The paving's top over the quays, and the quay walls' coping: a curb's height over the
 * ground, so neither lies level with it; the roads run between the paving, a little lower.
 */
const PAVE_TOP = P.levels.quay + 0.12;
const DECK_TOP = PAVE_TOP;
/**
 * The running surface: thin, lying just over the quay at each end (the ground and the shore's
 * faces stay under it); girders and piers under it over the water give it its depth.
 */
const DECK = 0.1;
/** How far the decks reach past the basin's line, over the quay. */
const BEARING = 2.5;

const grid = P.heightGrid(2);
const { cell, cols, rows, heights } = grid;
/** Cells where the land drops sheer to the bed: holes, filled by the shore's faces. */
const FALL = shoreFall({ heights, origin: [0, 0], cell, bed: P.levels.sea });

const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
const nearLine = (pts, x, z, d) => pts.some((p, k) => k > 0 && segDist(x, z, pts[k - 1], p) < d);

/** The shore's faces: concrete along the quays, rock along the rest. */
function shore() {
  const quay = (x0, z0, x1, z1) => P.quays.some((q) => nearLine(q, (x0 + x1) / 2, (z0 + z1) / 2, 4));
  return shoreFaces({
    fall: FALL,
    heights,
    origin: [0, 0],
    cell,
    bed: P.levels.sea,
    color: (...r) => (quay(...r) ? C.quayWall : C.rock),
  });
}

/**
 * The ground's paint (terrain.ground), so its shape reads in flat colors: each cell by what it
 * is, from the plan's own ground. Index into GROUND.
 */
const GROUND = {
  grass: '#66704a',
  meadow: '#6d7850',
  rough: '#56603f',
  dirt: '#7a6b52',
  gravel: '#8c877a',
  sand: '#b3a685',
  heath: '#6f6f4f',
  woods: '#46512f',
  // forest ground (EN-2): under the woods (shaded olive, so it reads as forest, not mud),
  // along trails (worn earth), at the foot of rock
  needles: '#4c5734',
  litter: '#5b6237',
  moss: '#4e6334',
  forest: '#4e5133',
  ash: '#4d4a42', // a burned stand's floor: dark, ashen, nothing growing
  trail: '#857359',
  scree: '#8a857b',
};
const GROUND_KEYS = Object.keys(GROUND);
/** Whether (x, z) is inside a polygon of [x, z] points. */
function inside(pts, x, z) {
  let hit = false;
  for (let k = 0, m = pts.length - 1; k < pts.length; m = k++) {
    const [ax, az] = pts[k];
    const [bx, bz] = pts[m];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}
/** A cell too steep to walk (as the renderer draws it in the cliff color): over 45° across it. */
const STEEP_RISE = cell * 0.95;
function groundPaint() {
  for (const g of P.groundPatches ?? []) if (!(g.kind in GROUND)) throw new Error(`ground patch: no paint "${g.kind}" (${GROUND_KEYS.join(', ')})`);
  const at = (k) => GROUND_KEYS.indexOf(k).toString(36);
  const cells = [];
  const riseAt = (i, j) => {
    const hs = [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]];
    return Math.max(...hs) - Math.min(...hs);
  };
  // scree: the foot of a rock face, cells within two of a steep one and below its top
  const scree = (i, j, top) => {
    for (let dj = -2; dj <= 2; dj++)
      for (let di = -2; di <= 2; di++) {
        const [ci, cj] = [i + di, j + dj];
        if (ci < 0 || cj < 0 || ci >= cols || cj >= rows || (!di && !dj)) continue;
        if (riseAt(ci, cj) > STEEP_RISE && Math.max(heights[cj][ci], heights[cj + 1][ci + 1]) > top + 0.5) return true;
      }
    return false;
  };
  const gully = P.grades.find((g) => g.id === 'gully');
  for (let j = 0; j < rows; j++) {
    let row = '';
    for (let i = 0; i < cols; i++) {
      const [x, z] = [(i + 0.5) * cell, (j + 0.5) * cell];
      const hs = [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]];
      const top = Math.max(...hs);
      const rise = top - Math.min(...hs);
      let k = 'grass';
      let f;
      if (!P.inLand(x, z) && !P.isWater(x, z)) k = 'woods';
      else if (top <= LEVEL_SHORE && !FALL[j][i]) k = 'sand';
      // the rails' ballast
      else if (P.rails.some((r) => nearLine(r.pts, x, z, 2))) k = 'gravel';
      // a road's verge: dirt in the country, gravel on the quays
      else if (ROADS.some((r) => nearLine(r.points, x, z, r.width / 2 + 1.6)))
        k = Math.abs(top - P.levels.quay) < 0.05 && P.paved(x, z) ? 'gravel' : 'dirt';
      // footpaths the plan draws: worn earth, no road built
      else if ((P.trails ?? []).some((t) => nearLine(t.pts, x, z, (t.w ?? 2) / 2))) k = 'trail';
      else if (rise <= STEEP_RISE && scree(i, j, top)) k = 'scree';
      // the gully's floor stays damp
      else if (gully && nearLine(gully.pts, x, z, 2.5)) k = 'moss';
      // the forest floor, by each zone's mix: needles, leaf litter, forest earth
      else if ((f = floorAt(P, x, z))) k = f;
      // ground the plan paints by hand under its woods: needles, leaf litter, forest earth, moss
      else if ((P.groundPatches ?? []).some((g) => inside(g.pts, x, z) && ((k = g.kind), true))) {
        /* k set by the patch */
      } else if (rise > 0.3) k = 'rough';
      else if (top > P.top - 0.5 && P.top > P.levels.quay) k = 'heath';
      else if (Math.abs(top - P.levels.quay) < 0.05 && P.paved(x, z)) k = 'gravel';
      // broad, gentle patches in the grass: its distance and its rises read at eye level
      else if (Math.sin(x / 37 + Math.sin(z / 23)) * Math.sin(z / 29 - x / 61) > 0.25) k = 'meadow';
      row += at(k);
    }
    cells.push(row);
  }
  return { colors: GROUND_KEYS.map((k) => GROUND[k]), cells, blend: true };
}
/** Up to this height a natural shore is sand. */
const LEVEL_SHORE = 1.2;

/**
 * The paving, merged into rectangles: on a plan with sites, each site's pad at its own level;
 * otherwise the level quay cells inside the plan's paveArea.
 */
function paving() {
  if (P.sites.length) return P.sites.filter((s) => s.level != null && s.paved !== false).flatMap((s, k) => s.pads ? padPaving(s, `site-${k + 1}`) : pave(s.level, (x, z) => P.siteAt(x, z) === s, `site-${k + 1}`));
  return pave(P.levels.quay, P.paved, '');
}
/**
 * A site's paving drawn as its plan says (`pads`: { rect, side }) instead of cell by cell: straight
 * edges, cut round the buildings. A pad with a `side` ('w' or 'e' of the road it runs up to) is cut
 * along that road in slices, their steps under a concrete edge beam laid along the road.
 */
const VERGE = 1, SLICE = 1.5, BEAM = 0.75;
function padPaving(site, tag) {
  roadLines ??= ROAD_LINES();
  const y = site.level, out = [];
  const cut = (r) => BUILT_RECTS.reduce((left, c) => left.flatMap((q) => less(q, c)), [r]);
  for (const { rect: [x0, z0, x1, z1], side } of site.pads) {
    for (let x = x0 + 0.5; x < x1; x += 2) for (let z = z0 + 0.5; z < z1; z += 2)
      if (Math.abs(groundAt(x, z) - y) > 0.02 && !nearRoad(x, z, 0)) { console.warn(`${site.name}: the ground under its pad isn't level at ${x}, ${z}`); x = x1; break; }
    if (!side) { out.push(...cut([x0, z0, x1, z1]).map((r) => box(...r, y, y + 0.12, C.concrete))); continue; }
    const s = side === 'w' ? 1 : -1;
    // the road's edge along the pad, plus its verge: x at any z
    const road = ROADS.find((r) => r.id === 'shelf-road').points, half = 4 + VERGE;
    const at = (z) => { for (let k = 1; k < road.length; k++) { const [[ax, az], [bx, bz]] = [road[k - 1], road[k]]; if (z <= bz || k === road.length - 1) { const t = (z - az) / (bz - az); return ax + (bx - ax) * t - (s * half * Math.hypot(bx - ax, bz - az)) / Math.abs(bz - az); } } };
    const n = Math.round((z1 - z0) / SLICE), zs = Array.from({ length: n + 1 }, (_, k) => z0 + ((z1 - z0) * k) / n);
    // the whole pad up to the road's nearest reach, then the slices out to the slant
    const near = side === 'w' ? Math.min(at(z0), at(z1)) : Math.max(at(z0), at(z1));
    out.push(...cut(side === 'w' ? [x0, z0, near, z1] : [near, z0, x1, z1]).map((r) => box(...r, y, y + 0.12, C.concrete)));
    for (let k = 0; k < n; k++) {
      const edge = side === 'w' ? Math.min(at(zs[k]), at(zs[k + 1])) : Math.max(at(zs[k]), at(zs[k + 1]));
      if (Math.abs(edge - near) > 0.02) out.push(...cut(side === 'w' ? [near, zs[k], edge, zs[k + 1]] : [edge, zs[k], near, zs[k + 1]]).map((r) => box(...r, y, y + 0.12, C.concrete)));
    }
    // the beam, a hand higher than the slabs, bend by bend
    const mid = (z) => at(z) - s * (BEAM / 2 - 0.1), within = (z, [a, b, c, d]) => z > b - 0.05 && z < d + 0.05 && mid(z) > a - BEAM / 2 && mid(z) < c + BEAM / 2;
    const stops = BUILT_RECTS.filter((r) => within(r[1], r) || within(r[3], r) || within((r[1] + r[3]) / 2, r));
    const bends = [...new Set([z0, ...road.map((p) => p[1]), ...stops.flatMap((r) => [r[1] - 0.05, r[3] + 0.05]), z1])].filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b);
    for (let k = 1; k < bends.length; k++) {
      const [p, q] = [bends[k - 1], bends[k]];
      if (stops.some((r) => within((p + q) / 2, r))) continue; // a building stands to the road's edge
      // a cap over the slabs' stepped ends, and its outer face down to the ground past them
      out.push(strip(null, [mid(p), p], [mid(q), q], BEAM, y + 0.12, y + 0.15, C.concreteDark ?? '#88857b'));
      out.push(strip(null, [at(p) + s * 0.055, p], [at(q) + s * 0.055, q], 0.09, y - 0.1, y + 0.12, C.concreteDark ?? '#88857b'));
    }
  }
  return out.map((n, k) => ({ ...n, id: `paving-${tag}-${k + 1}` }));
}
function pave(target, inside, tag) {
  // the ground as the game will have it, with the roads graded in (their shoulders lift it)
  const flat = heights.flat();
  lib.gradeRoads({ minX: 0, minZ: 0, cellSize: cell, cols, rows, heights: flat }, flat, ROADS);
  const g = (i, j) => flat[j * (cols + 1) + i];
  const paved = [];
  for (let j = 0; j < rows; j++) {
    const row = [];
    for (let i = 0; i < cols; i++) {
      const [x, z] = [(i + 0.5) * cell, (j + 0.5) * cell];
      // the cheap tests first: the roads' lines are sampled every meter
      if (!inside(x, z) || P.isWater(x, z)) {
        row.push(false);
        continue;
      }
      const hs = [g(i, j), g(i + 1, j), g(i, j + 1), g(i + 1, j + 1)];
      const level = hs.every((h) => Math.abs(h - target) < 0.02);
      const clear =
        level && !FALL[j][i] && !nearRoad(x, z, P.paveGap ?? 8) && !inBuilding(x, z) && !onCrossing(x, z) && !nearTrack(x, z, 3.2);
      row.push(clear);
    }
    paved.push(row);
  }
  // kept three cells back from any slope's foot, so the ground never rises through its edge
  const level = (i, j) =>
    i >= 0 && j >= 0 && i < cols && j < rows &&
    [g(i, j), g(i + 1, j), g(i, j + 1), g(i + 1, j + 1)].every((h) => Math.abs(h - target) < 0.02);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!paved[j][i]) continue;
      for (let dj = -3; dj <= 3 && paved[j][i]; dj++)
        for (let di = -3; di <= 3; di++) {
          const [ii, jj] = [i + di, j + dj];
          if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue;
          // the shore's faces (FALL) are a wall, not a slope: paving runs up to them
          if (!level(ii, jj) && !FALL[jj][ii] && !P.isWater((ii + 0.5) * cell, (jj + 0.5) * cell)) {
            paved[j][i] = false;
            break;
          }
        }
    }
  // cut back to the buildings' outside walls: the 2 m cells otherwise run up to a meter into their ground floors
  const pieces = mergeCells(paved).flatMap(([i0, i1, j0, j1]) => BUILT_RECTS.reduce((left, cut) => left.flatMap((r) => less(r, cut)), [[i0 * cell, j0 * cell, i1 * cell, j1 * cell]]));
  return pieces.map(([x0, z0, x1, z1], k) => box(x0, z0, x1, z1, target, target + 0.12, C.concrete, { id: `paving-${tag ? tag + '-' : ''}${k + 1}` }));
}
/** `r` less the rect `c`: up to four rects (all [x0, z0, x1, z1]). */
function less(r, c) {
  const [x0, z0, x1, z1] = r;
  if (c[0] >= x1 || c[2] <= x0 || c[1] >= z1 || c[3] <= z0) return [r];
  const out = [];
  if (c[1] > z0) out.push([x0, z0, x1, c[1]]);
  if (c[3] < z1) out.push([x0, c[3], x1, z1]);
  const [m0, m1] = [Math.max(z0, c[1]), Math.min(z1, c[3])];
  if (c[0] > x0) out.push([x0, m0, c[0], m1]);
  if (c[2] < x1) out.push([c[2], m0, x1, m1]);
  return out.filter(([a, b, d, e]) => d - a > 0.01 && e - b > 0.01);
}
/** The Dorms' outlines in the world, out to their walls' outside faces. */
const DORM_RECTS = (P.dorms ?? []).flatMap(({ block, at: [ax, az], yaw = 0 }) =>
  dormFootprints(DORM_BLOCKS.find((d) => d.id === block)).map(([x0, z0, x1, z1]) => {
    const a = (yaw * Math.PI) / 180;
    const pts = [[x0, z0], [x1, z1]].map(([x, z]) => [ax + x * Math.cos(a) + z * Math.sin(a), az - x * Math.sin(a) + z * Math.cos(a)]);
    return [Math.min(pts[0][0], pts[1][0]) - 0.1, Math.min(pts[0][1], pts[1][1]) - 0.1, Math.max(pts[0][0], pts[1][0]) + 0.1, Math.max(pts[0][1], pts[1][1]) + 0.1].map(r2);
  }),
);
/** Every finished building's outline: the paving stops at them. */
const BUILT_RECTS = [...DORM_RECTS, ...(P.customs ? CUSTOMS_RECTS : []), ...(P.depot ? DEPOT_RECTS : []), ...(P.railDepot ? RAIL_RECTS : []), ...(P.substation ? [SUB_RECT] : []), ...(P.coastguard ? CG_RECTS : []), ...(P.cable ? CABLE_RECTS : []), ...(P.lock ? LOCK_RECTS : []), ...(P.mooringStore ? MOORING_RECTS : []), ...(P.divers ? DIVERS_RECTS : []), ...(P.chandler ? CHANDLER_RECTS : []), ...(P.pilots ? PILOTS_RECTS : []), ...(P.canteen ? CANTEEN_RECTS : []), ...(P.transitShed ? TRANSIT_RECTS : [])];
/** The terrain's cells opened for the engine shed's pits. */
const PIT_CELLS = (P.railDepot ? RAIL_HOLES : []).flatMap(([x0, z0, x1, z1]) => {
  const cells = [];
  for (let j = z0 / cell; j < z1 / cell; j++) for (let i = x0 / cell; i < x1 / cell; i++) cells.push([i, j]);
  return cells;
});

/**
 * A rail tunnel under the ground between two square-ended cuttings, along x on the terrain's
 * cells: its cells are holes, and what's built in them is the tunnel. Portals (a lintel over
 * the opening, wing walls across the cutting), side walls, a floor, a roof slab just over the
 * ground above, rails, a service room off the north wall, and a stalled wagon in the middle.
 */
const TUNNEL = { half: 4, wall: 1.2, clear: 4.48, lid: 0.6, portal: 2, wing: 14 };
function tunnelCells(t) {
  const cells = [];
  const span = (a, b) => Array.from({ length: Math.round((b - a) / cell) }, (_, k) => Math.round(a / cell) + k);
  const hole = TUNNEL.half + 2;
  for (const j of span(t.z - hole, t.z + hole)) for (const i of span(t.x0, t.x1)) cells.push([i, j]);
  if (t.room) {
    const { x0, x1, depth } = t.room;
    for (const j of span(t.z + hole, t.z + TUNNEL.half + depth + 2)) for (const i of span(x0 - 2, x1 + 2)) cells.push([i, j]);
  }
  return cells;
}
function tunnel(t) {
  const { id, x0, x1, z, floor } = t;
  const { half, wall, clear, lid, portal, wing } = TUNNEL;
  // the floor lies flush with the cuttings' floors, so the track runs level through the portals
  const top = floor;
  const roof = top + clear;
  const lidTop = roof + lid;
  const n = [];
  const add = (name, ...a) => n.push(box(...a.slice(0, 6), C[a[6]] ?? a[6], { id: `${id}-${name}` }));
  const room = t.room;
  const back = room ? z + half + room.depth : z + half;
  // floor (the tunnel's, then the room's); the railway (P.tracks) runs through it, the wagon
  // standing on its track
  // the floor is two walks either side of the track's own ballast bed (3.2 m wide)
  const bed = t.track ? 1.6 : 0;
  if (bed) {
    add('floor-s', x0, z - half, x1, z - bed, floor - 0.2, top, 'concrete');
    add('floor-n', x0, z + bed, x1, z + half, floor - 0.2, top, 'concrete');
  } else add('floor', x0, z - half, x1, z + half, floor - 0.2, top, 'concrete');
  if (room) add('room-floor', room.x0, z + half, room.x1, back, floor - 0.2, top, 'concrete');
  const wagon = t.wagon;
  // side walls between the portals; the north one opens into the room
  const [w0, w1] = [x0 + portal, x1 - portal];
  add('wall-s', w0, z - half - wall, w1, z - half, floor - 0.2, roof, 'concrete');
  if (room) {
    add('wall-n-1', w0, z + half, room.x0, z + half + wall, floor - 0.2, roof, 'concrete');
    add('wall-n-2', room.x1, z + half, w1, z + half + wall, floor - 0.2, roof, 'concrete');
    add('room-wall-w', room.x0 - wall, z + half + wall, room.x0, back, floor - 0.2, roof, 'concrete');
    add('room-wall-e', room.x1, z + half + wall, room.x1 + wall, back, floor - 0.2, roof, 'concrete');
    add('room-wall-back', room.x0 - wall, back, room.x1 + wall, back + wall, floor - 0.2, roof, 'concrete');
  } else add('wall-n', w0, z + half, w1, z + half + wall, floor - 0.2, roof, 'concrete');
  // the roof: a slab just over the ground above, out past the holes
  add('roof', w0, z - half - 3.5, w1, z + half + 3.5, roof, lidTop, 'concrete');
  if (room) add('room-roof', room.x0 - wall - 1, z + half + 3.5, room.x1 + wall + 1, back + wall + 1.3, roof, lidTop, 'concrete');
  // the portals: a lintel over the opening, wing walls across the cutting's banks
  for (const [end, px0] of [['w', x0], ['e', x1 - portal]]) {
    add(`portal-${end}-lintel`, px0, z - half, px0 + portal, z + half, roof - 0.3, lidTop + 0.2, 'concrete');
    add(`portal-${end}-wing-s`, px0, z - wing, px0 + portal, z - half, floor - 0.5, lidTop + 0.2, 'concrete');
    add(`portal-${end}-wing-n`, px0, z + half, px0 + portal, z + wing, floor - 0.5, lidTop + 0.2, 'concrete');
  }
  if (wagon) n.push(prefab(wagon.prefab, wagon.x, z, { id: `${id}-wagon` }, top));
  return n;
}

/**
 * The railways: from `at`, heading `heading` degrees (0 is +x, 90 is +z), a run of 6 m
 * `track` pieces ('s') and 15-degree `track-curve` bends ('c', turning toward +heading), with
 * a buffer stop at each end; `skip` lists pieces (from 1) that something else lays. Its points every meter, for keeping paving off its bed.
 */
const BEND = { radius: 30, angle: 15 };
const TRACK_LINE = [];
function tracks() {
  const n = [];
  for (const t of P.tracks) {
    let [x, z] = t.at;
    let h = t.heading;
    const dir = () => [Math.cos((h * Math.PI) / 180), Math.sin((h * Math.PI) / 180)];
    const mark = (x0, z0, x1, z1) => {
      for (let k = 0; k <= 6; k++) TRACK_LINE.push([x0 + ((x1 - x0) * k) / 6, z0 + ((z1 - z0) * k) / 6]);
    };
    const start = [x, z, h];
    let k = 0;
    for (const [kind, count] of t.run)
      for (let c = 0; c < count; c++, k++) {
        const [dx, dz] = dir();
        if (kind === 's') {
          if (!t.skip?.includes(k + 1)) n.push(prefab('track', x + dx * 3, z + dz * 3, { id: `${t.id}-track-${k + 1}`, yaw: r2(-h) }, t.y));
          mark(x, z, x + dx * 6, z + dz * 6);
          [x, z] = [x + dx * 6, z + dz * 6];
        } else {
          if (!t.skip?.includes(k + 1)) n.push(prefab('track-curve', x, z, { id: `${t.id}-bend-${k + 1}`, yaw: r2(-h) }, t.y));
          // round the bend's center, a radius to the +heading side
          const [cx, cz] = [x - dz * BEND.radius, z + dx * BEND.radius];
          const a0 = Math.atan2(z - cz, x - cx);
          const a1 = a0 + (BEND.angle * Math.PI) / 180;
          const [ex, ez] = [cx + Math.cos(a1) * BEND.radius, cz + Math.sin(a1) * BEND.radius];
          mark(x, z, ex, ez);
          [x, z, h] = [ex, ez, h + BEND.angle];
        }
      }
    if (t.buffers) {
      // as Port's rail: the stop half a meter past the track's end, facing along it
      const [sx, sz, sh] = start;
      const [sdx, sdz] = [Math.cos((sh * Math.PI) / 180), Math.sin((sh * Math.PI) / 180)];
      n.push(prefab('buffer-stop', sx - sdx * 0.55, sz - sdz * 0.55, { id: `${t.id}-buffer-start`, yaw: r2(-(sh + 180)) }, t.y));
      const [dx, dz] = dir();
      if (t.buffers !== 'start') n.push(prefab('buffer-stop', x + dx * 0.55, z + dz * 0.55, { id: `${t.id}-buffer-end`, yaw: r2(-h) }, t.y));
    }
  }
  return n;
}
const nearTrack = (x, z, d) => TRACK_LINE.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < d);

/** Each site's landmark as a tall marker (a stand-in for the stack, mast or crane to come). */
function landmarks() {
  return P.sites
    .map((s, k) => ({ ...s, k }))
    .filter((s) => s.landmark && !s.landmark.built)
    .map(({ k, rect: [x0, z0, x1, z1], level, landmark: { x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = 25 } }) => {
      // on its pad it stands on the paving; off it (out on the water) it goes down into the ground
      const onPad = level != null && x >= x0 && x <= x1 && z >= z0 && z <= z1;
      const y = onPad ? level + 0.12 : Math.max(P.levels.sea, groundAt(x, z)) - 0.3;
      return box(x - 1.5, z - 1.5, x + 1.5, z + 1.5, r2(y), r2(y + h), '#a8483d', { id: `landmark-site-${k + 1}` });
    });
}

/** The roads' center lines as drawn (corners rounded), sampled about every meter. */
const lib = await importTs([SHARED]);
/** The plan's spawns: a pool, each looking toward the map's middle and kept to its own ways out (`out`), or the one. */
function spawns() {
  const at = ({ id, x, z }, yaw, noExtracts) => ({ type: 'playerSpawn', id, pos: [x, r2(groundAt(x, z)), z], yaw, noExtracts });
  if (!P.spawns) return [at(P.spawn, P.spawn.yaw, [])];
  const ways = [P.extract.id, ...(P.cable ? [jettyZone().id] : []), ...(P.pilotBoat ? [boatZone().id] : [])];
  return P.spawns.map((s) => at(s, Math.round((Math.atan2(s.x - P.size.w / 2, s.z - P.size.d / 2) * 180) / Math.PI), ways.filter((w) => !s.out.includes(w))));
}
/** Every prefab, for the loot pass: it lays loose loot on the furniture's own surfaces. */
const PREFABS = () => lib.loadById(lib.PREFAB_FORMAT, Object.fromEntries(readdirSync(resolve(ROOT, 'content/prefabs')).filter((f) => f.endsWith('.json')).map((f) => [`content/prefabs/${f}`, readContent(`prefabs/${f}`)])));
const ROAD_LINES = () => ROADS.map((r) => {
  const { x, z } = lib.centerline(r.points, r.radius ?? lib.ROAD.radius);
  return { half: r.width / 2, pts: x.map((v, k) => [v, z[k]]) };
});
let roadLines;
/** Whether (x, z) is within `gap` m of a road's edge (or on it). */
function nearRoad(x, z, gap) {
  roadLines ??= ROAD_LINES();
  return roadLines.some((r) => nearLine(r.pts, x, z, r.half + gap));
}
const inBuilding = (x, z) =>
  (P.buildings ?? []).some(({ rect: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1);
/** Under a bridge's or lock gate's line, road to road: their ends rest on the quay there. */
const onCrossing = (x, z) =>
  [...P.bridges, ...P.locks].some(({ a, b, w }) => nearLine([a, b], x, z, w / 2 + 1.5));

/**
 * Placeholder blocks where the plan's buildings go: solid, from just under the lowest ground
 * they cover to `h` over the highest (or up to `top`, for one standing in the water). Each keeps
 * the plan's own id, `placeholder-<id>`, so a later pass can find and replace it.
 */
/**
 * Rock faces (EN-5) along the terrain's own cliffs, to hide its 2 m steps: dressing placed by
 * rule, as the ground's paint is (docs/features/environment.md). Each is solid inside, so nobody
 * stands hidden in the rock. Every cell too steep to walk (not a shore's fall,
 * which has its own walls) gets a face within FACE_GAP of it, turned downhill and sized to
 * the drop round it; a drop under FACE_MIN is left to the scree.
 */
const FACE_GAP = 3.4;
const FACE_MIN = 1.4;
const FACES = [
  [2.6, 'rock-face-low'],
  [5, 'rock-face-mid'],
  [8, 'rock-face-tall'],
];
/** Where a rock face would block the way: a tunnel's mouth, a rail's track, a road, a crossing. */
const PORTAL_CLEAR = 8;
function faceInWay(x, z) {
  if (P.tunnels.some((t) => x > t.x0 - PORTAL_CLEAR && x < t.x1 + PORTAL_CLEAR && Math.abs(z - t.z) < 14)) return true;
  if (P.railEnd && x > PORTAL.back - PORTAL_CLEAR && x < PORTAL.mouth + PORTAL_CLEAR && Math.abs(z - RAIL_LINE) < 18) return true;
  if (P.rails.some((r) => nearLine(r.pts, x, z, 3))) return true;
  return nearRoad(x, z, 1) || onCrossing(x, z);
}
/** Half the solid width of each rock face, by its prefab. */
const PREFABS_OF_ROCK = () => Object.fromEntries(['low', 'mid', 'tall'].flatMap((k) => [1, 2].map((v) => { const id = `rock-face-${k}-${v}`; return [id, Math.max(...JSON.parse(readFileSync(`content/prefabs/${id}.json`, 'utf8')).nodes.filter((n) => n.invisible).map((n) => n.size[0] / 2))]; })));
function rockFaces() {
  const h = (i, j) => heights[Math.max(0, Math.min(rows, j))][Math.max(0, Math.min(cols, i))];
  const cornersOf = (i, j) => [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)];
  const steep = (i, j) => {
    if (i < 0 || j < 0 || i >= cols || j >= rows || FALL[j][i]) return false;
    const c = cornersOf(i, j);
    return Math.max(...c) - Math.min(...c) > STEEP_RISE;
  };
  const cellAt = (x, z) => [Math.floor(x / cell), Math.floor(z / cell)];
  const placed = [];
  const out = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!steep(i, j)) continue;
      const c = cornersOf(i, j);
      // downhill, from the cell's corners
      const gx = (c[1] + c[3] - c[0] - c[2]) / (2 * cell);
      const gz = (c[2] + c[3] - c[0] - c[1]) / (2 * cell);
      const g = Math.hypot(gx, gz);
      if (!g) continue;
      const [dx, dz] = [-gx / g, -gz / g];
      const [cx, cz] = [(i + 0.5) * cell, (j + 0.5) * cell];
      // only the foot of a face: the cell a step downhill is walkable ground
      if (steep(...cellAt(cx + dx * cell, cz + dz * cell))) continue;
      // a gap that varies a little from face to face, so they don't fall in a row
      const gap = FACE_GAP * (0.8 + ((i * 31 + j * 17) % 9) / 20);
      if (placed.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < gap)) continue;
      // the drop: from the foot's lowest corner up the slope to where it's walkable again
      const bottom = Math.min(...c);
      let top = Math.max(...c);
      for (let step = 1; step <= 8; step++) {
        const [ui, uj] = cellAt(cx - dx * cell * step, cz - dz * cell * step);
        top = Math.max(top, ...cornersOf(ui, uj));
        if (!steep(ui, uj)) break;
      }
      const drop = top - bottom;
      if (drop < FACE_MIN) continue;
      // never in a way: not across a tunnel's portal, onto a rail's track, a road or a crossing
      const [fx, fz] = [cx + dx * cell * 0.7, cz + dz * cell * 0.7];
      if (faceInWay(fx, fz)) continue;
      const [size, kind] = FACES.find(([sz]) => drop < sz * 1.3) ?? FACES[FACES.length - 1];
      const scale = r2(Math.max(0.5, Math.min(2, drop / size)));
      // nor into a building or its steps: the rock came through a stair's side
      const [half, back] = [2.8 * scale, 2.8 * scale], [px, pz] = [-dz, dx];
      const spots = [-1, -0.5, 0, 0.5, 1].flatMap((u) => [0.35, -0.3, -1].map((v) => [fx + px * u * half + dx * v * (v < 0 ? back : scale), fz + pz * u * half + dz * v * (v < 0 ? back : scale)]));
      if (spots.some(([x, z]) => [...BUILT_RECTS, ...(P.cable ? [CABLE_TERRACE] : [])].some(([a, b, q, e]) => x > a - 0.15 && x < q + 0.15 && z > b - 0.15 && z < e + 0.15))) continue;
      placed.push([cx, cz]);
      // its foot a little past the foot cell's downhill edge, so it stands proud of the slope
      const [x, z] = [r2(cx + dx * cell * 0.7), r2(cz + dz * cell * 0.7)];
      const turn = ((i * 73 + j * 37) % 17) - 8; // a few degrees either way, so faces don't line up
      const yaw = r2((Math.atan2(dx, dz) * 180) / Math.PI + turn);
      const n = out.length + 1;
      out.push(prefab(`${kind}-${((i + j) % 2) + 1}`, x, z, { id: `rock-face-${n}`, yaw, ...(scale !== 1 && { scale }) }, r2(bottom)));
    }
  return out;
}

/**
 * The forest, laid by rule inside the plan's outline and zones (scripts/mapkit/
 * tree-layout.mjs): its trees, each a little sunk into the ground under its trunk, the low
 * undergrowth between them, and ground clutter across it and its clearings.
 */
function woods() {
  // none with its trunk inside a rock face, which is solid
  const wide = PREFABS_OF_ROCK(), rocks = rockFaces().map((n) => ({ n, half: wide[n.prefab] * (n.scale ?? 1), back: 3.2 * (n.scale ?? 1) }));
  const inRock = (x, z) => rocks.some(({ n, half, back }) => { const a = (n.yaw * Math.PI) / 180, [u, v] = [x - n.pos[0], z - n.pos[2]], [lx, lz] = [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]; return Math.abs(lx) < half + 0.3 && lz < 0.5 && lz > -back - 0.3; });
  const trees = layTrees(P).filter(({ x, z }) => !inRock(x, z));
  const sit = (kind, sink) => ({ prefab: name, x, z, yaw, scale }, k) =>
    prefab(name, x, z, { id: `${kind}-${k + 1}`, yaw, ...(scale !== 1 && { scale }) }, r2(groundAt(x, z) - sink));
  return [
    group('Trees', trees.map(sit('tree', 0.1))),
    group('Undergrowth', layUnder(P, trees).map(sit('under', 0.06))),
    group('Forest edges', layEdge(P).map(sit('edge', 0.06))),
    group('Woods landmarks', woodMarks()),
    group('Ground clutter', layClutter(P, trees).map(sit('clutter', 0.02))),
  ];
}

/**
 * The woods' landmarks, placed by hand in the plan (woodMarks): each one's pieces where the
 * plan puts them; the fallen giant, roots up, its trunk across the gully's stream; the old field
 * walls laid in 4 m segments along the lines the plan draws, a segment here and there fallen to
 * a heap of stones.
 */
function woodMarks() {
  const out = [];
  const yawAlong = (dx, dz) => r2((Math.atan2(-dz, dx) * 180) / Math.PI);
  for (const m of P.woodMarks ?? []) {
    (m.pieces ?? []).forEach(({ prefab: name, x, z, yaw = 0, scale, y }, k) =>
      out.push(prefab(name, x, z, { id: `${m.id}-${k + 1}`, yaw, ...(scale && scale !== 1 && { scale }) }, r2(y ?? groundAt(x, z) - 0.08))));
    if (m.giant) {
      // across the gully where it passes the mark: square to its line there
      const g = P.grades.find((gr) => gr.id === 'gully');
      let best = null;
      for (let k = 1; k < g.pts.length; k++) {
        const [a, b] = [g.pts[k - 1], g.pts[k]];
        const d = segDist(m.x, m.z, a, b);
        if (!best || d < best.d) best = { d, a, b };
      }
      const [dx, dz] = [best.b[0] - best.a[0], best.b[1] - best.a[1]];
      const L = Math.hypot(dx, dz);
      const [nx, nz] = [dz / L, -dx / L];
      // an upturned root plate on one side, its trunk (local +x, 1 to 7.6 m out) lying across
      // the stream to the far side, a heap of broken crown at its end
      const scale = 1.7;
      const [px, pz] = [m.x - nx * 4.2 * scale, m.z - nz * 4.2 * scale];
      out.push(prefab('root-plate-1', r2(px), r2(pz), { id: `${m.id}-roots`, yaw: yawAlong(nx, nz), scale }, r2(groundAt(px, pz) - 0.1)));
      const [cx, cz] = [m.x + nx * 4.6 * scale, m.z + nz * 4.6 * scale];
      out.push(prefab('branch-pile-1', r2(cx), r2(cz), { id: `${m.id}-crown`, yaw: yawAlong(nx, nz) + 20, scale: 1.3 }, r2(groundAt(cx, cz) - 0.05)));
    }
    let n = 0;
    for (const line of [m.line, m.line2].filter(Boolean))
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1], line[k]];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const L = Math.hypot(dx, dz), count = Math.floor(L / 4);
        for (let q = 0; q < count; q++) {
          n++;
          const t = (q + 0.5 + (L / 4 - count) / 2) / (L / 4);
          const [x, z] = [a[0] + dx * t, a[1] + dz * t];
          // every sixth or so has fallen: a heap of its stones in the gap
          if ((n * 7 + k * 3) % 6 === 0) {
            out.push(prefab('rock-boulder-small', r2(x), r2(z), { id: `${m.id}-fallen-${n}`, yaw: (n * 47) % 360 }, r2(groundAt(x, z) - 0.05)));
            continue;
          }
          const ends = [[x - dx / L * 2, z - dz / L * 2], [x + dx / L * 2, z + dz / L * 2]];
          const y = Math.min(...ends.map(([ex, ez]) => groundAt(ex, ez)));
          out.push(prefab('wall-drystone-1', r2(x), r2(z), { id: `${m.id}-${n}`, yaw: r2(yawAlong(dx, dz) + ((n * 13) % 7) - 3) }, r2(y)));
        }
      }
  }
  return out;
}

/**
 * A clump (a prefab of woods-kit pieces) stands at its origin's ground height, so on rolling
 * ground a piece out at its edge can hang or sink. Warn when any piece stands more than
 * CLUMP_FIT off the ground under it: move the clump, or pick flatter ground.
 */
const CLUMP_FIT = 0.4;
function clumpFit(name, x, z, yaw, scale) {
  const file = resolve(ROOT, 'content/prefabs', `${name}.json`);
  if (!existsSync(file)) return;
  const parts = JSON.parse(readFileSync(file, 'utf8')).nodes.filter((n) => n.type === 'prefab');
  const base = groundAt(x, z);
  const [c, sn] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
  for (const n of parts) {
    const [lx, ly, lz] = n.pos.map((v) => v * scale);
    const [px, pz] = [x + lx * c + lz * sn, z - lx * sn + lz * c];
    const off = base + ly - groundAt(px, pz);
    if (Math.abs(off) > CLUMP_FIT)
      console.warn(`clump ${name} at (${x}, ${z}): ${n.prefab} ${off > 0 ? 'hangs' : 'sinks'} ${Math.abs(off).toFixed(2)} m at (${r2(px)}, ${r2(pz)})`);
  }
}

function buildings() {
  const KIND = { draw: '#a9655b', mid: '#b59a68', small: '#7f95ad' };
  return (P.buildings ?? []).filter((b) => !b.built).map(({ id, rect: [x0, z0, x1, z1], h, top, kind }, k) => {
    let lo = Infinity, hi = -Infinity;
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
      const g = Math.max(P.levels.sea, groundAt(x, z));
      lo = Math.min(lo, g); hi = Math.max(hi, g);
    }
    return box(x0, z0, x1, z1, r2(lo - 0.3), r2(top ?? hi + h), KIND[kind], { id: `placeholder-${id ?? k + 1}` });
  });
}

/** Where a line from a to b crosses the basins' edges: the first and last points from a. */
function basinCrossings(a, b) {
  const hits = [];
  for (const poly of P.basins) for (let k = 0; k < poly.length; k++) {
    const [p, q] = [poly[k], poly[(k + 1) % poly.length]];
    const d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d;
    const u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) hits.push(t);
  }
  hits.sort((x, y) => x - y);
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [at(hits[0]), at(hits[hits.length - 1])];
}

/** Whether a terrain cell is open water: its ground all at the bed, and no shore face in it. */
const openCell = (i, j) =>
  i >= 0 && j >= 0 && i < cols && j < rows && !FALL[j][i] &&
  [heights[j][i], heights[j][i + 1], heights[j + 1][i], heights[j + 1][i + 1]].every((h) => h <= P.levels.sea + 0.01);
/**
 * From c along ±u, how far a part `half` m wide runs over open water before it would meet the
 * shore (with half a meter to spare): [back, forward], back negative.
 */
function openRun(c, u, half) {
  const clear = (t) => {
    const [x, z] = [c[0] + u[0] * t, c[1] + u[1] * t];
    const r = half + 0.5;
    for (let dx = -r; dx <= r + 1e-9; dx += r)
      for (let dz = -r; dz <= r + 1e-9; dz += r)
        if (!openCell(Math.floor((x + dx) / cell), Math.floor((z + dz) / cell))) return false;
    return true;
  };
  let t0 = 0;
  let t1 = 0;
  while (clear(t0 - 0.25)) t0 -= 0.25;
  while (clear(t1 + 0.25)) t1 += 0.25;
  return [t0, t1];
}

/** A box along a line from a to b ([x, z]), w wide, from bottom to top. */
function strip(id, a, b, w, bottom, top, color, extra = {}) {
  return {
    type: 'box',
    id,
    pos: [r3((a[0] + b[0]) / 2), r2(bottom), r3((a[1] + b[1]) / 2)],
    size: [r3(Math.hypot(b[0] - a[0], b[1] - a[1])), r2(top - bottom), w],
    yaw: yawAlongX(a, b),
    color,
    ...extra,
  };
}
const offset = ([x, z], [ux, uz], d) => [x - uz * d, z + ux * d];

/**
 * A crossing's line over the water, fitted to the banks it meets at an angle: its direction u,
 * its start s0 (where its center line meets the bank), and how far along u (from s0) the line
 * offset `side` m to its right meets the water and leaves it.
 */
function crossing({ a, b }) {
  const [w0, w1] = basinCrossings(a, b);
  const L = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
  const u = [(w1[0] - w0[0]) / L, (w1[1] - w0[1]) / L];
  const ext = (p, d) => [p[0] + u[0] * d, p[1] + u[1] * d];
  const along = (side) => {
    const [c0, c1] = basinCrossings(offset(ext(a, -20), u, side), offset(ext(b, 20), u, side));
    const t = (c) => (c[0] - w0[0]) * u[0] + (c[1] - w0[1]) * u[1];
    return [t(c0), t(c1)];
  };
  return { u, s0: w0, L, along };
}

/** Where a crossing's deck starts and ends along its center line: over the bank at both edges. */
function deckSpan(br) {
  const { u, s0, along } = crossing(br);
  const [l, r] = [along(-br.w / 2), along(br.w / 2)];
  const t0 = Math.min(l[0], r[0], 0) - BEARING;
  const t1 = Math.max(l[1], r[1]) + BEARING;
  const at = (t) => [s0[0] + u[0] * t, s0[1] + u[1] * t];
  return { u, s0, d0: at(t0), d1: at(t1), at, along };
}

/** A bridge over a basin, bank to bank; `jam`: jammed with the evacuation's cars. */
function bridge(br) {
  const { id, w, jam } = br;
  const { u, s0, d0, d1, at, along } = deckSpan(br);
  const s1 = at(along(0)[1]);
  const nodes = [strip(`${id}-deck`, d0, d1, w, DECK_TOP - DECK, DECK_TOP, C.deck)];
  for (const side of [-1, 1]) {
    const e0 = offset(d0, u, side * (w / 2 - 0.19));
    const e1 = offset(d1, u, side * (w / 2 - 0.19));
    nodes.push(strip(`${id}-parapet-${side < 0 ? 'n' : 's'}`, e0, e1, 0.4, DECK_TOP, DECK_TOP + 1.05, C.parapet));
  }
  // girders under the deck over the water, each running only over open water (clear of the
  // shore's faces, which follow the terrain's cells), on piers a third and two thirds across
  const GIRDER_BOTTOM = DECK_TOP - DECK - 1.1;
  const mid = at(along(0)[1] / 2);
  for (const side of w > 6 ? [-1, 0, 1] : [-1, 1]) {
    const o = side * (w / 2 - 1);
    const c = offset(mid, u, o);
    const [t0, t1] = openRun(c, u, 0.4);
    const p = (t) => [c[0] + u[0] * t, c[1] + u[1] * t];
    nodes.push(strip(`${id}-girder-${side + 2}`, p(t0), p(t1), 0.8, GIRDER_BOTTOM, DECK_TOP - DECK, C.steel));
  }
  for (const t of [1 / 3, 2 / 3]) {
    const c = [s0[0] + (s1[0] - s0[0]) * t, s0[1] + (s1[1] - s0[1]) * t];
    nodes.push(strip(`${id}-pier-${Math.round(t * 3)}`, offset(c, u, -w / 2 + 0.5), offset(c, u, w / 2 - 0.5), 2, P.levels.sea, GIRDER_BOTTOM, C.parapet));
  }
  // each end's abutments, over the bank the road's grading leaves beside the deck: too steep to climb,
  // with deep water below, it held whoever stepped down onto it
  for (const [k, [end, s]] of openRun(mid, u, 0).map((t, k) => [[mid[0] + u[0] * t, mid[1] + u[1] * t], k ? -1 : 1]).entries()) for (const side of [-1, 1]) {
    const o = side * (w / 2 + 2.85), far = [end[0] + u[0] * s * 7, end[1] + u[1] * s * 7], line = [offset(end, u, o), offset(far, u, o)];
    nodes.push(strip(`${id}-abutment-${k + 1}-${side < 0 ? 'n' : 's'}`, ...(s > 0 ? line : line.reverse()), 5.6, P.levels.sea, 2.04, C.quayWall));
  }
  if (!jam) return nodes;
  // the jam: cars staggered in both lanes, some slewed, gaps to squeeze through
  const span = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
  const cars = [
    [0.08, -2.4, 4], [0.16, 2.6, -6], [0.27, -2.2, -3], [0.35, 2.4, 10], [0.47, -2.6, 2],
    [0.58, 2.2, -8], [0.66, -2.3, 14], [0.78, 2.5, 3], [0.88, -2.4, -5],
  ];
  cars.forEach(([t, side, slew], k) => {
    const [x, z] = offset([s0[0] + u[0] * span * t, s0[1] + u[1] * span * t], u, side);
    // a car's local +z is its length (as yawTo): turned to run along the deck, then slewed
    const yaw = r2(((Math.atan2(-u[0], -u[1]) * 180) / Math.PI + (k % 2 ? 180 : 0) + slew));
    nodes.push(prefab('car', x, z, { id: `${id}-car-${k + 1}`, yaw }, DECK_TOP));
  });
  return nodes;
}

/** A lock gate across a basin: a narrow walkway over the two gate leaves. */
function lockGate({ id, a, b, w }) {
  const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const v = [(b[0] - a[0]) / L0, (b[1] - a[1]) / L0];
  const [w0, w1] = basinCrossings([a[0] - v[0] * 6, a[1] - v[1] * 6], [b[0] + v[0] * 6, b[1] + v[1] * 6]);
  const L = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
  const u = [(w1[0] - w0[0]) / L, (w1[1] - w0[1]) / L];
  const [s0, s1] = [w0, w1];
  const mid = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2];
  // the leaves run only over open water, clear of the shore's faces (on an angled bank these
  // reach further out than the basin's line)
  const [t0, t1] = openRun(mid, u, 0.6);
  const leafEnd = (t) => [mid[0] + u[0] * t, mid[1] + u[1] * t];
  const d0 = [s0[0] - u[0] * BEARING, s0[1] - u[1] * BEARING];
  const d1 = [s1[0] + u[0] * BEARING, s1[1] + u[1] * BEARING];
  return [
    strip(`${id}-walk`, d0, d1, w, DECK_TOP - DECK, DECK_TOP, C.steel),
    strip(`${id}-leaf-w`, leafEnd(t0), mid, 1.2, P.levels.sea, DECK_TOP - DECK, C.gate),
    strip(`${id}-leaf-e`, mid, leafEnd(t1), 1.2, P.levels.sea, DECK_TOP - DECK, C.gate),
  ];
}

const groundAt = (x, z) => P.heightAt(x, z);

/** The plan's roads and each road bridge's approaches, from the roads it joins to its ends. */
const ROADS = (() => {
  return [
    ...P.roads.map((r) => ({ id: r.id, points: r.pts, width: r.w, ...(r.r != null && { radius: r.r }) })),
    ...P.bridges.filter((br) => br.w > 6).flatMap((br) => {
      const { d0, d1 } = deckSpan(br);
      const r = (p) => [r2(p[0]), r2(p[1])];
      return [
        { id: `${br.id}-a`, points: [br.a, r(d0)], width: br.w },
        { id: `${br.id}-b`, points: [r(d1), br.b], width: br.w },
      ];
    }),
  ];
})();

// laid first: the paving keeps off its line
const RAILWAY = tracks();

const map = {
  formatVersion: 4,
  id: P.id,
  name: P.name,
  environment: {
    sky: '#9fb0b8',
    fogNear: 60,
    fogFar: 160,
    light: { azimuth: 115, elevation: 45, strength: 0.65, sun: '#fff4e4', sky: '#eef3f8' },
  },
  terrain: {
    origin: [0, 0],
    cellSize: cell,
    heights,
    holes: [...shoreHoles(FALL), ...P.tunnels.flatMap(tunnelCells), ...(P.railEnd ? portalCells(cell) : []), ...PIT_CELLS, ...(P.tunnels.some((t) => t.built) ? tunnelStairCells(cell) : []), ...(P.cable ? cableCells(cell) : [])].sort((a, b) => a[1] - b[1] || a[0] - b[0]),
    color: C.grass,
    cliffColor: C.cliff,
    ground: groundPaint(),
    relief: 1.6,
  },
  water: { level: 0, color: '#2f5566', opacity: 0.85 },
  roads: ROADS,
  zones: [
    {
      id: P.extract.id,
      name: P.extract.name,
      points: P.extract.points,
      extraction: {
        y: r2(groundAt(...[0, 1].map((k) => P.extract.points.reduce((s, p) => s + p[k], 0) / P.extract.points.length))),
        height: 4,
      },
    },
    ...(P.ship ? [shipZone()] : []),
    ...(P.cable ? [jettyZone()] : []),
    ...(P.pilotBoat ? [boatZone()] : []),
    // open to every squad: it isn't among the ways a spawn is kept from
    ...(P.railEnd ? [portalZone(r2(groundAt(...P.railEnd.at)))] : []),
  ],
  // scavs and AI PMC squads: only draft C has the places they hold (blackwater-ai.mjs)
  ...(P.id === 'blackwater' && { hearingScale: 0.6, scavStartShare: BLACKWATER_SCAV_START_SHARE, scavPerSlot: BLACKWATER_SCAV_PER_SLOT, pmcs: BLACKWATER_PMCS }),
  nodes: [
    group('Spawns', [
...spawns(),
    ]),
    group('Shore', shore()),
    group('Paving', paving()),
    group('Buildings', buildings()),
    // the Dorms' blocks, each standing on the ground at its plan corner, turned as the plan says
    ...P.dorms.map(({ block, at: [x, z], yaw = 0 }) => {
      const b = DORM_BLOCKS.find((d) => d.id === block);
      const bones = dormBlock(b, { pave: 0.12 });
      const outside = dormsExterior(b, bones, { rects: dormFootprints(b), top: dormRoofTop(b), pave: 0.12 });
      return group(`Dorms block ${block}`, [...bones, ...outside, ...dormsInterior(b)], { pos: [x, r2(groundAt(x, z)), z], ...(yaw && { yaw }) });
    }),
    // what's been dragged into their upstairs halls, apart from the blocks so their hand edits stay
    ...P.dorms.map(({ block, at: [x, z], yaw = 0 }) => group(`Dorms halls ${block}`, dormsHalls(DORM_BLOCKS.find((d) => d.id === block)), { pos: [x, r2(groundAt(x, z)), z], ...(yaw && { yaw }) })),
    // Customs, drawn in the map's own coordinates: only its height is the ground's
    ...(P.customs ? [group('Customs', customsLoot([...customsBones(), ...customsInterior(), ...customsExterior()], lib, PREFABS()), { pos: [0, r2(groundAt(...P.customs.at)), 0] }), group('Customs grounds', customsGrounds(), { pos: [0, r2(groundAt(...P.customs.at)), 0] })] : []),
    // the container depot, in the map's own coordinates too: the warehouse's y 0 is its floor, a dock over the ground
    ...(P.depot ? [group('Depot warehouse', depotLoot([...depotBones(), ...depotInterior(), ...depotExterior()], lib, PREFABS()), { pos: [0, r2(groundAt(...P.depot.at) + DOCK), 0] }), group('Depot gate', depotGateLoot([...depotGate(), ...depotGateInterior(), ...depotGateExterior()], lib, PREFABS()), { pos: [0, r2(groundAt(...P.depot.at)), 0] }), group('Depot grounds', depotYardLoot(depotGrounds(), lib, PREFABS()), { pos: [0, r2(groundAt(...P.depot.at)), 0] })] : []),
    // the rail depot, the same way: y 0 is its buildings' floor
    ...(P.railDepot ? [group('Rail depot', [...railBones(), ...railInterior(), ...railExterior()], { pos: [0, r2(groundAt(...P.railDepot.at) + RAIL_GROUND), 0] }), group('Rail signal box', [...signalBox(), ...signalInterior(), ...signalExterior()], { pos: [0, r2(groundAt(...P.railDepot.at) + RAIL_GROUND), 0] }), group('Rail yard', railGrounds(), { pos: [0, r2(groundAt(...P.railDepot.at)), 0] })] : []),
    // the substation: the user's build in its own frame, turned half round; its pylon and wires in the map's
    ...(P.substation ? [group('Substation', substation(), { pos: [SUB.x, r2(groundAt(...P.substation.at)), SUB.z], yaw: SUB.yaw }), group('Substation line', substationLine(), { pos: [0, r2(groundAt(...P.substation.at)), 0] })] : []),
    // the coast guard station, in the map's own coordinates: y 0 is its buildings' floor
    ...(P.coastguard ? [group('Coast guard station', [...coastguardBones(), ...coastguardInterior(), ...coastguardExterior()], { pos: [0, r2(groundAt(...P.coastguard.at) + CG_GROUND), 0] }), group('Coast guard grounds', coastguardGrounds(), { pos: [0, r2(groundAt(...P.coastguard.at) + CG_GROUND), 0] })] : []),
    // the cable landing station, in the map's own coordinates and heights
    ...(P.cable ? [group('Cable station', [...cableBones(), ...cableInterior(), ...cableExterior()]), group('Cable station grounds', cableGrounds())] : []),
    // the ship and her berth, in the map's own coordinates: y 0 is the quay's ground
    ...(P.ship ? [group('Ship', [...shipBones(), ...shipInterior(), ...shipExterior()], { pos: [0, r2(groundAt(...P.ship.at)), 0] }), group('Berth', [...berth(), ...berthExterior()], { pos: [0, r2(groundAt(...P.ship.at)), 0] }), group('Captain', captain(r2(groundAt(...P.ship.at))))] : []),
    // prefabs the plan places by hand, each standing on the ground where it is
    group('Props', (P.props ?? []).map(({ prefab: name, x, z, yaw = 0, scale }, k) => {
      // on a site's paved pad a prop stands on the paving, otherwise on the ground
      const pad = P.sites.find((st) => st.level != null && x >= st.rect[0] && x <= st.rect[2] && z >= st.rect[1] && z <= st.rect[3]);
      if (!pad) clumpFit(name, x, z, yaw, scale ?? 1);
      return prefab(name, x, z, { id: `prop-${k + 1}-${name}`, yaw, ...(scale && scale !== 1 && { scale }) }, r2(pad ? pad.level + 0.12 : groundAt(x, z)));
    })),
    group('Woods', woods()),
    group('Rock faces', rockFaces()),
    group('Landmarks', landmarks()),
    group('Railways', RAILWAY),
    ...(P.tunnels.some((t) => !t.built) ? [group('Tunnels', P.tunnels.filter((t) => !t.built).flatMap(tunnel))] : []),
    // the rail tunnel and the ventilation house over its stair, in the map's own coordinates and heights
    ...(P.tunnels.some((t) => t.built) ? [group('Rail tunnel', railTunnel()), group('Tunnel ventilation house', tunnelVent())] : []),
    group('Bridges', P.bridges.flatMap(bridge)),
    ...(P.locks.some((l) => !l.built) ? [group('Lock gates', P.locks.filter((l) => !l.built).flatMap(lockGate))] : []),
    // the pilot boat under the south quay, in the map's own coordinates and heights
    ...(P.pilotBoat ? [group('Pilot boat', pilotBoat())] : []),
    // the lock on its island, in the map's own coordinates and heights
    ...(P.lock ? [group('Lock keeper', lockHouse()), group('Lock', lockWorks())] : []),
    ...(P.mooringStore ? [group('Mooring store', mooringStore())] : []),
    ...(P.divers ? [group('Divers workshop', diversWorkshop())] : []),
    ...(P.chandler ? [group('Ship chandler', shipChandler())] : []),
    ...(P.pilots ? [group('Pilots office', pilotsOffice())] : []),
    ...(P.canteen ? [group('Dockers canteen', dockersCanteen())] : []),
    ...(P.rowGrounds ? [group('Harbor row grounds', rowGrounds())] : []),
    ...(P.transitShed ? [group('Transit shed', transitShed()), group('Timber ground', timberGround())] : []),
    ...(P.stoneWharf ? [group('Stone bays', stoneBays()), group('Breakwater blocks', seaBlocks()), group('Waiting trailers', trailerLanes())] : []),
    // the Dorms' grounds, in the map's own coordinates: y 0 is the ground the blocks stand on.
    // After every other group with cars in it, so mixCars turns none of theirs into another
    ...(P.dorms.length ? [group('Dorms grounds', dormsGrounds(P, (x, z) => groundAt(x, z) - groundAt(...P.dorms[0].at)), { pos: [0, r2(groundAt(...P.dorms[0].at)), 0] })] : []),
    // the rail end and the west portal, in the map's own coordinates: y 0 is the rails' bed
    ...(P.railEnd ? [group('West portal', westPortal(), { pos: [0, r2(groundAt(...P.railEnd.at)), 0] }), group('Rail end', railEnd(), { pos: [0, r2(groundAt(...P.railEnd.at)), 0] })] : []),
    ...(P.id === 'blackwater' ? [blackwaterAi()] : []),
    // the quests' spots (blackwater-quests.mjs)
    ...(P.id === 'blackwater' ? [group('Quests', questMarkers())] : []),
    group('Map labels', [
      ...P.labels.map(([text, x, z, y]) => (y == null ? label(text, x, z) : label(text, x, z, 'area', y))),
      ...P.sites.map(({ n, name, rect: [x0, z0, x1, z1] }) => label(`${n} ${name}`, (x0 + x1) / 2, (z0 + z1) / 2)),
      ...(P.buildings ?? [])
        .filter((b) => !b.built && (b.tag ?? b.name))
        .map(({ tag, name, rect: [x0, z0, x1, z1] }) => label(tag ?? name, (x0 + x1) / 2, (z0 + z1) / 2)),
    ]),
  ],
};
mixCars(map.nodes);
// the loot of every place but Customs and the depot, last, over the built nodes by id
blackwaterLoot(map.nodes, lib, PREFABS(), groundAt);

const raid = {
  formatVersion: 1,
  id: P.id,
  name: P.name,
  map: P.id,
  duration: 1500,
  order: 3,
  // Blackwater itself is open; a draft beside it is a dev raid
  ...(P.id !== 'blackwater' && { tags: ['test', 'draft'], dev: true }),
};

await writeGenerated({ file: MAP_FILE, map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: RAID_FILE, doc: raid, root: ROOT, argv });
