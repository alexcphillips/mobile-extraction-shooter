import { MOVEMENT } from '../sim/movement';
import { CellWalk } from '../world/grid';
import { DIR_Q, DIR_R, type NavGrid } from './nav-grid';
import { REGIONS } from './regions';
import { hypot } from '../math';

/**
 * found: the path reaches the goal. partial: the goal can't be reached (or the search
 * gave up), so the path goes as close as it got. none: no path at all.
 */
export type PathResult = 'found' | 'partial' | 'none';

/** A search stops after expanding this many nodes; about 60 m of open ground each way. */
export const MAX_EXPAND = 20000;
/**
 * Stepping onto a node that wades costs this much more across (2026-11-16): wading is at
 * MOVEMENT.wadeSpeed, so the cost is the time. Only raises costs, so the estimate holds.
 */
const WADE_COST = 1 / MOVEMENT.wadeSpeed;
/**
 * A meter climbed on a ladder costs this much (2026-12-08): climbing is at
 * MOVEMENT.climbSpeed against walking's walkSpeed. Over 1, so the estimate holds.
 */
const LADDER_COST = MOVEMENT.walkSpeed / MOVEMENT.climbSpeed;
/**
 * A line that skips nodes is walkable this far either side of it too: one brushing past a
 * corner (a rail's end at a stair's head) sends a body a little off it down the wrong side.
 * Under half a cell, so a line along a gap one node wide still goes through.
 */
const SKIP_MARGIN = 0.15;
/** Smoothing tries to skip at most this many nodes in one straight line. */
const MAX_SKIP = 64;

/** Per-grid scratch, so a search allocates nothing. Stamps mark what this search touched. */
interface Scratch {
  g: Float32Array;
  parent: Int32Array;
  seen: Uint32Array;
  closed: Uint32Array;
  search: number;
  heap: Int32Array;
  heapF: Float32Array;
  size: number;
  chain: Int32Array;
  walk: CellWalk;
}

const scratches = new WeakMap<NavGrid, Scratch>();

function scratchFor(nav: NavGrid): Scratch {
  let s = scratches.get(nav);
  if (!s) {
    const n = nav.nodeCount;
    // Each expansion pushes at most 8 entries, and one more per ladder end (a few).
    const heap = MAX_EXPAND * 10 + 8;
    s = {
      g: new Float32Array(n),
      parent: new Int32Array(n),
      seen: new Uint32Array(n),
      closed: new Uint32Array(n),
      search: 0,
      heap: new Int32Array(heap),
      heapF: new Float32Array(heap),
      size: 0,
      chain: new Int32Array(MAX_EXPAND + 1),
      walk: new CellWalk(),
    };
    scratches.set(nav, s);
  }
  return s;
}

/**
 * Spots a path keeps away from (fire, 2026-10-31): a node within radius of one, with it at
 * the height of a body standing there, costs this much more to step onto, and smoothing
 * won't cut a corner through one. A way through still beats no way at all.
 */
export interface Avoid {
  spots: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  radius: number;
  /** Extra cost per node in one, in meters. */
  cost: number;
}

/** A spot this far below a node's floor, or this far above it, is out of a body's reach. */
const AVOID_BELOW = 0.5;
const AVOID_ABOVE = 2.2;

// The goal of the search in progress, for the estimate.
let goalX = 0;
let goalY = 0;
let goalZ = 0;

/** In a corridor, the estimate along its route; else straight to the goal. */
function guide(nav: NavGrid, n: number, corridor: boolean): number {
  return corridor
    ? nav.regions.toGoal(n, nav.nodeX(n), nav.nodeY(n), nav.nodeZ(n))
    : estimate(nav, n);
}

/** Octile distance across, plus the climb. Never more than the real cost. */
function estimate(nav: NavGrid, n: number): number {
  const dx = Math.abs(nav.nodeX(n) - goalX);
  const dz = Math.abs(nav.nodeZ(n) - goalZ);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz) + Math.abs(nav.nodeY(n) - goalY);
}

/**
 * A* from one node to another. The path goes into out as flat x, y, z waypoints from the
 * start, smoothed so it only turns where it has to. Allocates nothing but out's growth.
 *
 * Nodes in different components can't reach each other, so then it heads greedily for
 * the closest spot it can find within a smaller budget. With avoid, it goes round those
 * spots where it can. A greed over 1 (weighted A*) finds a path up to that much longer
 * than the shortest, expanding far fewer nodes: for long walks where the best way doesn't
 * matter (AI rework session 4: PMC routes cross the map, and the shortest way could use
 * the whole budget, some 30 ms on a Mac).
 */
export function findPath(
  nav: NavGrid,
  from: number,
  to: number,
  out: number[],
  avoid?: Avoid,
  greed = 1,
): PathResult {
  out.length = 0;
  if (from < 0 || to < 0) return 'none';
  const s = scratchFor(nav);
  goalX = nav.nodeX(to);
  goalY = nav.nodeY(to);
  goalZ = nav.nodeZ(to);
  const reachable = nav.component[from] === nav.component[to];
  const limit = reachable ? MAX_EXPAND : MAX_EXPAND / 5;
  const weight = reachable ? greed : Math.max(2, greed);
  const shun = avoid && avoid.spots.length > 0 ? avoid : undefined;

  // A long way plans on the coarse graph first and keeps to its corridor (DS-4); a short
  // one searches as it always has. Should the corridor not do (a door locked since the
  // components were numbered), it searches as before too.
  const routed =
    reachable &&
    estimate(nav, from) >= REGIONS.nearPath &&
    nav.regions.route(from, to, goalX, goalY, goalZ, shun) >= REGIONS.longPath;
  let reached =
    routed && search(nav, s, from, to, limit, Math.max(weight, REGIONS.greed), shun, true);
  if (!reached) reached = search(nav, s, from, to, limit, weight, shun, false);

  const end = reached ? to : bestNode;
  let len = 0;
  for (let n = end; n >= 0 && len < s.chain.length; n = s.parent[n]!) s.chain[len++] = n;
  s.chain.subarray(0, len).reverse();
  smooth(nav, s, len, out, shun, routed);
  if (reached) return 'found';
  return end === from ? 'none' : 'partial';
}

// The closest node to the goal the last search reached, for a partial path.
let bestNode = 0;

/**
 * One A* run from `from`, at most limit expansions. With corridor, only through the nodes
 * in the regions the last route marked. True if it reached `to`; else bestNode is the
 * closest it got. Either way the chain back is in s.parent.
 */
function search(
  nav: NavGrid,
  s: Scratch,
  from: number,
  to: number,
  limit: number,
  weight: number,
  shun: Avoid | undefined,
  corridor: boolean,
): boolean {
  s.search++;
  s.size = 0;
  const cs = nav.cellSize;
  const diagonal = cs * Math.SQRT2;
  const regions = nav.regions;
  s.g[from] = 0;
  s.parent[from] = -1;
  s.seen[from] = s.search;
  push(s, from, 0);
  let best = from;
  let bestH = Infinity;
  let expanded = 0;
  let reached = false;
  search: while (s.size > 0) {
    const n = pop(s);
    if (s.closed[n] === s.search) continue;
    s.closed[n] = s.search;
    if (n === to) {
      reached = true;
      break;
    }
    const h = estimate(nav, n);
    if (h < bestH) {
      bestH = h;
      best = n;
    }
    if (++expanded >= limit) break;
    const hn = nav.nodeY(n);
    for (let d = 0; d < 8; d++) {
      const m = nav.neighbor(n, d);
      if (m < 0 || s.closed[m] === s.search) continue;
      if (corridor && !regions.inCorridor(m)) continue;
      const across = (d < 4 ? cs : diagonal) * (nav.wading[m] ? WADE_COST : 1);
      let g = s.g[n]! + across + Math.abs(nav.nodeY(m) - hn);
      if (shun && nearAvoid(shun, nav.nodeX(m), nav.nodeY(m), nav.nodeZ(m))) g += shun.cost;
      if (s.seen[m] === s.search && g >= s.g[m]!) continue;
      if (s.size >= s.heap.length) break search;
      s.seen[m] = s.search;
      s.g[m] = g;
      s.parent[m] = n;
      push(s, m, g + weight * guide(nav, m, corridor));
    }
    // Up or down a ladder: across to its other end, and the climb at climbing speed.
    const ladder = nav.ladderNeighbors(n);
    if (ladder)
      for (const m of ladder) {
        if (s.closed[m] === s.search) continue;
        if (corridor && !regions.inCorridor(m)) continue;
        const g =
          s.g[n]! +
          hypot(nav.nodeX(m) - nav.nodeX(n), nav.nodeZ(m) - nav.nodeZ(n)) +
          Math.abs(nav.nodeY(m) - hn) * LADDER_COST;
        if (s.seen[m] === s.search && g >= s.g[m]!) continue;
        if (s.size >= s.heap.length) break search;
        s.seen[m] = s.search;
        s.g[m] = g;
        s.parent[m] = n;
        push(s, m, g + weight * guide(nav, m, corridor));
      }
  }
  bestNode = best;
  return reached;
}

function push(s: Scratch, n: number, f: number): void {
  let i = s.size++;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (s.heapF[p]! <= f) break;
    s.heap[i] = s.heap[p]!;
    s.heapF[i] = s.heapF[p]!;
    i = p;
  }
  s.heap[i] = n;
  s.heapF[i] = f;
}

function pop(s: Scratch): number {
  const top = s.heap[0]!;
  const n = s.heap[--s.size]!;
  const f = s.heapF[s.size]!;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= s.size) break;
    if (c + 1 < s.size && s.heapF[c + 1]! < s.heapF[c]!) c++;
    if (s.heapF[c]! >= f) break;
    s.heap[i] = s.heap[c]!;
    s.heapF[i] = s.heapF[c]!;
    i = c;
  }
  s.heap[i] = n;
  s.heapF[i] = f;
  return top;
}

/** Whether a spot to avoid is within reach of a body standing at (x, y, z). */
export function nearAvoid(avoid: Avoid, x: number, y: number, z: number): boolean {
  const r2 = avoid.radius * avoid.radius;
  for (const p of avoid.spots) {
    const up = p.y - y;
    if (up < -AVOID_BELOW || up > AVOID_ABOVE) continue;
    const dx = p.x - x;
    const dz = p.z - z;
    if (dx * dx + dz * dz < r2) return true;
  }
  return false;
}

/** Whether walking straight from node a to b passes within reach of a spot to avoid. */
function crosses(nav: NavGrid, avoid: Avoid, a: number, b: number): boolean {
  const ax = nav.nodeX(a);
  const az = nav.nodeZ(a);
  const dx = nav.nodeX(b) - ax;
  const dz = nav.nodeZ(b) - az;
  const len2 = dx * dx + dz * dz;
  const y = Math.min(nav.nodeY(a), nav.nodeY(b));
  const top = Math.max(nav.nodeY(a), nav.nodeY(b));
  const r2 = avoid.radius * avoid.radius;
  for (const p of avoid.spots) {
    if (p.y < y - AVOID_BELOW || p.y > top + AVOID_ABOVE) continue;
    const t =
      len2 > 1e-12 ? Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.z - az) * dz) / len2)) : 0;
    const ex = ax + dx * t - p.x;
    const ez = az + dz * t - p.z;
    if (ex * ex + ez * ez < r2) return true;
  }
  return false;
}

/**
 * Whether a skip from chain i to k must stay dry: both ends are, so a straight line through
 * water would cut a corner the search paid to go round (a bridge's approach). One end
 * wading, the path was in the water anyway.
 */
function dryLine(nav: NavGrid, s: Scratch, i: number, k: number): boolean {
  return !nav.wading[s.chain[i]!] && !nav.wading[s.chain[k]!];
}

/**
 * Walks the chain, skipping as far ahead in a straight line as it can. One node further at
 * a time; or, with gallop (a long path's, DS-4), twice as far each try and then back by
 * halves, about a sixth of the line walks. It may then skip past a node a step at a time
 * would have stopped at, still only along a line that's walkable.
 */
function smooth(
  nav: NavGrid,
  s: Scratch,
  len: number,
  out: number[],
  avoid: Avoid | undefined,
  gallop: boolean,
): void {
  const can = (i: number, k: number): boolean =>
    straight(nav, s.walk, s.chain[i]!, s.chain[k]!, dryLine(nav, s, i, k)) &&
    straight(nav, s.walk, s.chain[i]!, s.chain[k]!, false, SKIP_MARGIN) &&
    straight(nav, s.walk, s.chain[i]!, s.chain[k]!, false, -SKIP_MARGIN) &&
    !(avoid && crosses(nav, avoid, s.chain[i]!, s.chain[k]!));
  let n = s.chain[0]!;
  out.push(nav.nodeX(n), nav.nodeY(n), nav.nodeZ(n));
  let i = 0;
  while (i < len - 1) {
    let j = i + 1;
    if (gallop) {
      const last = Math.min(len - 1, i + MAX_SKIP);
      let step = 1;
      let bad = last + 1;
      while (j < last) {
        const k = Math.min(last, j + step);
        if (!can(i, k)) {
          bad = k;
          break;
        }
        j = k;
        step *= 2;
      }
      while (bad - j > 1) {
        const k = (j + bad) >> 1;
        if (can(i, k)) j = k;
        else bad = k;
      }
    } else while (j + 1 < len && j + 1 - i <= MAX_SKIP && can(i, j + 1)) j++;
    n = s.chain[j]!;
    out.push(nav.nodeX(n), nav.nodeY(n), nav.nodeZ(n));
    i = j;
  }
}

/**
 * Can a body walk straight from node a to node b? Follows the line through every cell it
 * crosses, each step a link between side-by-side columns, so it can't slip through a
 * corner, over a drop or into a wall. With dry, not through a node that wades either. With
 * aside, along a line that far to one side (under half a cell).
 */
export function straight(
  nav: NavGrid,
  walk: CellWalk,
  a: number,
  b: number,
  dry = false,
  aside = 0,
): boolean {
  const ax = nav.nodeX(a);
  const az = nav.nodeZ(a);
  const dx = nav.nodeX(b) - ax;
  const dz = nav.nodeZ(b) - az;
  const len = hypot(dx, dz);
  if (len < 1e-6) return a === b;
  if (
    !walk.begin(
      nav.minX,
      nav.minZ,
      nav.cellSize,
      nav.cols,
      nav.rows,
      ax - (dz / len) * aside,
      az + (dx / len) * aside,
      dx / len,
      dz / len,
      len,
    )
  )
    return false;
  let node = a;
  let q = walk.q;
  let r = walk.r;
  while (walk.next()) {
    const dq = walk.q - q;
    const dr = walk.r - r;
    q = walk.q;
    r = walk.r;
    let d = 0;
    while (d < 4 && (DIR_Q[d] !== dq || DIR_R[d] !== dr)) d++;
    node = nav.neighbor(node, d);
    if (node < 0 || (dry && nav.wading[node])) return false;
  }
  return node === b;
}
