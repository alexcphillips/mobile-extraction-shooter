import type { NavGrid } from './nav-grid';
import { nearAvoid, type Avoid } from './path';

/** Tuning for the coarse graph (DS-4). */
export const REGIONS = {
  /** Square tiles this many cells across (0.5 m cells): each tile's walkable patches are regions. */
  tile: 16,
  /**
   * A search whose coarse route is this long (meters, about) keeps to its corridor; a shorter
   * one searches as before. By the route, not straight across: a tunnel 6 m under you can be
   * a long walk round (Silver Creek's mill race cost 10–14 ms a search by the old way).
   */
  longPath: 40,
  /** Closer than this (octile meters, plus the climb) it doesn't even look at the route. */
  nearPath: 10,
  /** The detailed search in a corridor weighs its estimate at least this much. */
  greed: 1.2,
};

const NONE = 0xffffffff;

/**
 * A coarse graph over the nav grid (DS-4: Port's nav is several times Silver Creek's, and
 * long searches ran out of budget). The grid is cut into square tiles; each patch of nodes
 * linked to each other inside a tile, on each floor, is a region. Regions link where their
 * nodes do, a ladder included. A long path is planned over the regions first, and the
 * detailed search then keeps to the regions on that route (the corridor), so it no longer
 * spends its budget in buildings and yards off the way. It's steered along the route too:
 * from a node, the estimate is to the way into the next region on it (its portal: where
 * the two regions' links are, on average) plus the route on from there, rather than
 * straight at the goal, so where the route bends it follows it instead of filling it.
 * Each region's nodes reach each other, and each region on the route links to the next,
 * so the corridor always holds a way.
 *
 * A door's links are never inside a region, always between two, so locking a door only
 * closes coarse edges (setDoorLocked) and a region's nodes always reach each other.
 *
 * Built once with the nav grid, from it, and never part of the sim state. A route
 * allocates nothing.
 */
export class NavRegions {
  /** Each node's region. */
  readonly region: Uint16Array | Uint32Array;
  readonly count: number;
  /** A node near each region's middle, and where it is. */
  readonly rep: Int32Array;
  private readonly repX: Float32Array;
  private readonly repY: Float32Array;
  private readonly repZ: Float32Array;
  private readonly cellSize: number;
  /** Region r's edges are edgeStart[r] .. edgeStart[r + 1]. */
  private readonly edgeStart: Uint32Array;
  private readonly edgeTo: Uint32Array;
  private readonly edgeCost: Float32Array;
  /** Each edge's portal: the middle of its links, on average. */
  private readonly portalX: Float32Array;
  private readonly portalY: Float32Array;
  private readonly portalZ: Float32Array;
  /** How many of an edge's node links are open: 0 once every door it goes through is locked. */
  private readonly edgeOpen: Uint16Array;
  /** Per door: the edges its links make, and how many links each, as edge, count pairs. */
  private readonly doorEdges: Uint32Array[];

  // Route scratch, per region.
  private readonly g: Float32Array;
  private readonly parent: Int32Array;
  private readonly seen: Uint32Array;
  private readonly closed: Uint32Array;
  private readonly via: Int32Array;
  /** On the route: where each region's nodes head for (the next portal) and the way on from it. */
  private readonly aimX: Float32Array;
  private readonly aimY: Float32Array;
  private readonly aimZ: Float32Array;
  private readonly onward: Float32Array;
  private readonly heap: Int32Array;
  private readonly heapF: Float32Array;
  private size = 0;
  private search = 0;
  /** A region is in the current corridor when its mark is the stamp. */
  private readonly mark: Uint32Array;
  private stamp = 0;

  /**
   * doorLinks: each door's links through its doorway, as node × 8 + direction (NavGrid's),
   * all open as built. ladders: node pairs linked by a ladder, flat. baked: the graph as
   * made at build time for this grid (PT-17, nav/bake.ts), used instead of building it.
   */
  constructor(
    nav: NavGrid,
    doorLinks: readonly Int32Array[],
    ladders: readonly number[],
    baked?: RegionsBake | null,
  ) {
    this.cellSize = nav.cellSize;
    const p = baked ?? buildRegions(nav, doorLinks, ladders);
    const count = p.rep.length;
    this.count = count;
    this.region = p.region;
    this.rep = p.rep;
    this.edgeStart = p.edgeStart;
    this.edgeTo = p.edgeTo;
    this.edgeCost = p.edgeCost;
    this.edgeOpen = p.edgeOpen;
    this.portalX = p.portalX;
    this.portalY = p.portalY;
    this.portalZ = p.portalZ;
    this.doorEdges = p.doorEdges;
    this.repX = new Float32Array(count);
    this.repY = new Float32Array(count);
    this.repZ = new Float32Array(count);
    for (let r = 0; r < count; r++) {
      this.repX[r] = nav.nodeX(this.rep[r]!);
      this.repY[r] = nav.nodeY(this.rep[r]!);
      this.repZ[r] = nav.nodeZ(this.rep[r]!);
    }
    const edges = this.edgeTo.length;
    this.g = new Float32Array(count);
    this.parent = new Int32Array(count);
    this.seen = new Uint32Array(count);
    this.closed = new Uint32Array(count);
    this.via = new Int32Array(count);
    this.aimX = new Float32Array(count);
    this.aimY = new Float32Array(count);
    this.aimZ = new Float32Array(count);
    this.onward = new Float32Array(count);
    this.heap = new Int32Array(edges + count + 1);
    this.heapF = new Float32Array(edges + count + 1);
    this.mark = new Uint32Array(count);
  }

  /** Its arrays, for a bake (nav/bake.ts): only while no door is locked. */
  parts(): RegionsBake {
    return {
      region: this.region,
      rep: this.rep,
      edgeStart: this.edgeStart,
      edgeTo: this.edgeTo,
      edgeCost: this.edgeCost,
      edgeOpen: this.edgeOpen,
      portalX: this.portalX,
      portalY: this.portalY,
      portalZ: this.portalZ,
      doorEdges: this.doorEdges,
    };
  }

  /** Bytes held, for the record. */
  get bytes(): number {
    return (
      this.region.byteLength +
      this.rep.byteLength * 4 +
      this.edgeStart.byteLength +
      this.edgeTo.byteLength +
      this.edgeCost.byteLength * 4 +
      this.edgeOpen.byteLength +
      this.doorEdges.reduce((s, l) => s + l.byteLength, 0) +
      this.g.byteLength * 10 +
      this.heap.byteLength * 2
    );
  }

  /** A door locked or unlocked: its links' edges close or open with it. */
  setDoorLocked(door: number, locked: boolean): void {
    const list = this.doorEdges[door]!;
    for (let i = 0; i < list.length; i += 2) {
      const e = list[i]!;
      this.edgeOpen[e] = locked
        ? this.edgeOpen[e]! - list[i + 1]!
        : this.edgeOpen[e]! + list[i + 1]!;
    }
  }

  /**
   * Plans over the regions from node a's to node b's (at x, y, z), marks the regions on the
   * way as the corridor and sets where each heads for. Returns the route's length, or -1 if
   * there's no coarse way (a door locked since the components were numbered, say): there's
   * no corridor then. With avoid, a region whose middle is in reach of a spot costs what
   * its nodes would, so the route goes round as the detailed search would have.
   */
  route(a: number, b: number, x: number, y: number, z: number, avoid?: Avoid): number {
    this.stamp++;
    const from = this.region[a]!;
    const goal = this.region[b]!;
    const s = ++this.search;
    this.size = 0;
    this.g[from] = 0;
    this.parent[from] = -1;
    this.seen[from] = s;
    this.push(from, this.between(from, goal));
    let reached = false;
    while (this.size > 0) {
      const r = this.pop();
      if (this.closed[r] === s) continue;
      this.closed[r] = s;
      if (r === goal) {
        reached = true;
        break;
      }
      for (let e = this.edgeStart[r]!; e < this.edgeStart[r + 1]!; e++) {
        if (this.edgeOpen[e] === 0) continue;
        const m = this.edgeTo[e]!;
        if (this.closed[m] === s) continue;
        let g = this.g[r]! + this.edgeCost[e]!;
        if (avoid && nearAvoid(avoid, this.repX[m]!, this.repY[m]!, this.repZ[m]!))
          g += (avoid.cost * this.edgeCost[e]!) / this.cellSize;
        if (this.seen[m] === s && g >= this.g[m]!) continue;
        this.seen[m] = s;
        this.g[m] = g;
        this.parent[m] = r;
        this.via[m] = e;
        this.push(m, g + this.between(m, goal));
      }
    }
    if (!reached) return -1;
    // Back from the goal: each region on the way aims for the portal into the next.
    this.mark[goal] = this.stamp;
    const length = this.g[goal]!;
    this.aimX[goal] = x;
    this.aimY[goal] = y;
    this.aimZ[goal] = z;
    this.onward[goal] = 0;
    for (let r = goal; this.parent[r]! >= 0; r = this.parent[r]!) {
      const p = this.parent[r]!;
      const e = this.via[r]!;
      this.mark[p] = this.stamp;
      const ax = this.portalX[e]!;
      const ay = this.portalY[e]!;
      const az = this.portalZ[e]!;
      this.aimX[p] = ax;
      this.aimY[p] = ay;
      this.aimZ[p] = az;
      this.onward[p] =
        this.onward[r]! + octile(ax, ay, az, this.aimX[r]!, this.aimY[r]!, this.aimZ[r]!);
    }
    return length;
  }

  /**
   * The estimate along the route from a node in the corridor at (x, y, z): to its region's
   * portal on, and the way on from there.
   */
  toGoal(node: number, x: number, y: number, z: number): number {
    const r = this.region[node]!;
    return octile(x, y, z, this.aimX[r]!, this.aimY[r]!, this.aimZ[r]!) + this.onward[r]!;
  }

  /** Whether a node is in the corridor the last route marked. */
  inCorridor(node: number): boolean {
    return this.mark[this.region[node]!] === this.stamp;
  }

  /** Octile distance between two regions' middles, plus the climb. */
  private between(a: number, b: number): number {
    const dx = Math.abs(this.repX[a]! - this.repX[b]!);
    const dz = Math.abs(this.repZ[a]! - this.repZ[b]!);
    return (
      Math.max(dx, dz) +
      (Math.SQRT2 - 1) * Math.min(dx, dz) +
      Math.abs(this.repY[a]! - this.repY[b]!)
    );
  }

  private push(n: number, f: number): void {
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.heapF[p]! <= f) break;
      this.heap[i] = this.heap[p]!;
      this.heapF[i] = this.heapF[p]!;
      i = p;
    }
    this.heap[i] = n;
    this.heapF[i] = f;
  }

  private pop(): number {
    const top = this.heap[0]!;
    const n = this.heap[--this.size]!;
    const f = this.heapF[this.size]!;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && this.heapF[c + 1]! < this.heapF[c]!) c++;
      if (this.heapF[c]! >= f) break;
      this.heap[i] = this.heap[c]!;
      this.heapF[i] = this.heapF[c]!;
      i = c;
    }
    this.heap[i] = n;
    this.heapF[i] = f;
    return top;
  }
}

/** Octile distance across, plus the climb. */
function octile(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz) + Math.abs(ay - by);
}

/** The graph's arrays: what a build makes and a bake keeps (PT-17). */
export interface RegionsBake {
  region: Uint16Array | Uint32Array;
  rep: Int32Array;
  edgeStart: Uint32Array;
  edgeTo: Uint32Array;
  edgeCost: Float32Array;
  edgeOpen: Uint16Array;
  portalX: Float32Array;
  portalY: Float32Array;
  portalZ: Float32Array;
  doorEdges: Uint32Array[];
}

/** Builds the graph's arrays from the grid (NavRegions' constructor without a bake). */
function buildRegions(
  nav: NavGrid,
  doorLinks: readonly Int32Array[],
  ladders: readonly number[],
): RegionsBake {
  const p = {} as RegionsBake;
  const n = nav.nodeCount;
  // Which links are a door's, so a region's flood doesn't go through one.
  const doorBits = new Uint8Array(n);
  for (const list of doorLinks) for (const l of list) doorBits[l >> 3]! |= 1 << (l & 7);

  const region = new Uint32Array(n).fill(NONE);
  const queue = new Int32Array(n);
  const tile = REGIONS.tile;
  const tilesX = Math.ceil(nav.cols / tile);
  const tilesZ = Math.ceil(nav.rows / tile);
  let count = 0;
  for (let tz = 0; tz < tilesZ; tz++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const q0 = tx * tile;
      const r0 = tz * tile;
      const q1 = Math.min(nav.cols, q0 + tile);
      const r1 = Math.min(nav.rows, r0 + tile);
      for (let r = r0; r < r1; r++) {
        for (let q = q0; q < q1; q++) {
          const c = r * nav.cols + q;
          for (let start = nav.columnStart[c]!; start < nav.columnStart[c + 1]!; start++) {
            if (region[start] !== NONE) continue;
            const id = count++;
            let head = 0;
            let tail = 0;
            queue[tail++] = start;
            region[start] = id;
            while (head < tail) {
              const a = queue[head++]!;
              for (let d = 0; d < 8; d++) {
                if (doorBits[a]! & (1 << d)) continue;
                const b = nav.neighbor(a, d);
                if (b < 0 || region[b] !== NONE) continue;
                const bc = nav.nodeColumn[b]!;
                const bq = bc % nav.cols;
                const br = (bc - bq) / nav.cols;
                if (bq < q0 || bq >= q1 || br < r0 || br >= r1) continue;
                region[b] = id;
                queue[tail++] = b;
              }
            }
          }
        }
      }
    }
  }
  p.region = count < 0xffff ? Uint16Array.from(region) : region;

  // Each region's middle: the mean of its nodes, then the node nearest that.
  const sx = new Float64Array(count);
  const sy = new Float64Array(count);
  const sz = new Float64Array(count);
  const sn = new Uint32Array(count);
  for (let k = 0; k < n; k++) {
    const r = region[k]!;
    sx[r]! += nav.nodeX(k);
    sy[r]! += nav.nodeY(k);
    sz[r]! += nav.nodeZ(k);
    sn[r]!++;
  }
  for (let r = 0; r < count; r++) {
    sx[r]! /= sn[r]!;
    sy[r]! /= sn[r]!;
    sz[r]! /= sn[r]!;
  }
  p.rep = new Int32Array(count).fill(-1);
  const best = new Float64Array(count).fill(Infinity);
  for (let k = 0; k < n; k++) {
    const r = region[k]!;
    const dx = nav.nodeX(k) - sx[r]!;
    const dy = nav.nodeY(k) - sy[r]!;
    const dz = nav.nodeZ(k) - sz[r]!;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best[r]!) {
      best[r] = d;
      p.rep[r] = k;
    }
  }
  // Edges: every link between two regions, a door's or a ladder's included, counted.
  const pairs = new Map<number, number>();
  const from: number[] = [];
  const to: number[] = [];
  const links: number[] = [];
  const px: number[] = [];
  const py: number[] = [];
  const pz: number[] = [];
  const edgeOf = (a: number, b: number): number => {
    const key = a * count + b;
    let e = pairs.get(key);
    if (e === undefined) {
      e = from.length;
      pairs.set(key, e);
      from.push(a);
      to.push(b);
      links.push(0);
      px.push(0);
      py.push(0);
      pz.push(0);
    }
    return e;
  };
  // One more link of a region's edge, at the middle of nodes a and b.
  const link = (a: number, b: number): void => {
    const e = edgeOf(region[a]!, region[b]!);
    links[e]!++;
    px[e]! += (nav.nodeX(a) + nav.nodeX(b)) / 2;
    py[e]! += Math.max(nav.nodeY(a), nav.nodeY(b));
    pz[e]! += (nav.nodeZ(a) + nav.nodeZ(b)) / 2;
  };
  for (let k = 0; k < n; k++) {
    const a = region[k]!;
    for (let d = 0; d < 8; d++) {
      const m = nav.neighbor(k, d);
      if (m < 0 || region[m] === a) continue;
      link(k, m);
    }
  }
  // A ladder's portal is the end it's climbed from.
  for (let i = 0; i < ladders.length; i += 2) {
    const a = ladders[i]!;
    if (region[a] !== region[ladders[i + 1]!]) link(a, a);
  }
  p.doorEdges = doorLinks.map((list) => {
    const per = new Map<number, number>();
    for (const l of list) {
      const k = l >> 3;
      const m = nav.neighbor(k, l & 7);
      if (m < 0 || region[m] === region[k]) continue;
      const e = pairs.get(region[k]! * count + region[m]!)!;
      per.set(e, (per.get(e) ?? 0) + 1);
    }
    return Uint32Array.from([...per].flat());
  });

  // In order of region, for edgeStart.
  const order = from.map((_, i) => i).sort((x, y) => from[x]! - from[y]! || to[x]! - to[y]!);
  const at = new Uint32Array(from.length);
  order.forEach((e, i) => (at[e] = i));
  p.edgeStart = new Uint32Array(count + 1);
  p.edgeTo = new Uint32Array(from.length);
  p.edgeCost = new Float32Array(from.length);
  p.edgeOpen = new Uint16Array(from.length);
  p.portalX = new Float32Array(from.length);
  p.portalY = new Float32Array(from.length);
  p.portalZ = new Float32Array(from.length);
  for (const e of order) p.edgeStart[from[e]! + 1]!++;
  for (let r = 0; r < count; r++) p.edgeStart[r + 1]! += p.edgeStart[r]!;
  for (let e = 0; e < from.length; e++) {
    const i = at[e]!;
    const a = from[e]!;
    const b = to[e]!;
    p.edgeTo[i] = b;
    p.edgeOpen[i] = Math.min(0xffff, links[e]!);
    const x = (p.portalX[i] = px[e]! / links[e]!);
    const y = (p.portalY[i] = py[e]! / links[e]!);
    const z = (p.portalZ[i] = pz[e]! / links[e]!);
    // Through its portal, not straight between the middles: a better guess at the walk.
    const ra = p.rep[a]!;
    const rb = p.rep[b]!;
    // Rounded as the regions' middles are kept (Float32), so a bake and a build agree.
    const f = Math.fround;
    p.edgeCost[i] =
      octile(f(nav.nodeX(ra)), f(nav.nodeY(ra)), f(nav.nodeZ(ra)), x, y, z) +
      octile(x, y, z, f(nav.nodeX(rb)), f(nav.nodeY(rb)), f(nav.nodeZ(rb)));
  }
  for (const list of p.doorEdges) for (let i = 0; i < list.length; i += 2) list[i] = at[list[i]!]!;

  return p;
}
