// Loot passes: giving a map's built furniture its loot, by node id. Port's and Calder's
// (scripts/calder-loot.mjs) are written with it.
//   - fill: gives a placed container (a prefab holding one container, or a node that is one)
//     the place's mix instead of its kind's default, or makes a prop one (`kind`);
//   - swap: puts another prefab in a placed one's stead, the searchable look of a plain one (a
//     server rack's, a car's): a prefab is searchable everywhere or nowhere (looting.md);
//   - spotLoot: re-themes the loose spots built into a piece of furniture;
//   - spot: puts a loose spot on a piece of furniture, on the surface found under the point
//     (the prefab's own solids), so it lies on the shelf or bench, not in the air;
//   - lean: puts a loose spot on the floor against a flat piece, facing away (a painting).
// All name nodes by id and stop the build if an id is gone, so a builder's rename shows.

/**
 * A blend from content/loot-blends (LB-4), and how full this place is: `empty`, the share of
 * picks that come up nothing (blank: the blend's own). Places name a blend; a written-out mix
 * of several tables is loot-check's `own-mix` error.
 */
export const blend = (id, empty) => ({ blend: id, ...(empty !== undefined && { empty }) });

/** A mix: tables by weight, then `empty` (a weight for nothing) and `each` (per item). */
export const mix = (tables, { empty, each } = {}) => ({
  tables,
  ...(empty !== undefined && { empty }),
  ...(each && { each: true }),
});

export class LootPass {
  constructor(nodes, lib, prefabs) {
    this.lib = lib;
    this.prefabs = prefabs;
    this.index = new Map();
    this.solidsOf = new Map();
    this.drawnBy = new Map();
    this.counts = { fill: 0, spot: 0, spotLoot: 0 };
    const walk = (list) => {
      for (const n of list) {
        if (n.id !== undefined && !this.index.has(n.id)) this.index.set(n.id, { node: n, list });
        if (n.nodes) walk(n.nodes);
      }
    };
    walk(nodes);
  }

  find(id) {
    const hit = this.index.get(id);
    if (!hit) throw new Error(`loot: no node '${id}' (renamed in its builder?)`);
    return hit;
  }

  /** The ids that match a pattern, for a place's run of furniture; at least one. */
  ids(re) {
    const out = [...this.index.keys()].filter((k) => re.test(k));
    if (!out.length) throw new Error(`loot: nothing matches ${re}`);
    return out;
  }

  /** A prefab compiled alone, in its own frame: its solids and its containers. */
  compiled(prefab) {
    let c = this.solidsOf.get(prefab);
    if (!c) {
      const out = this.lib.compileNodes([{ type: 'prefab', prefab, pos: [0, 0, 0] }], this.prefabs);
      c = {
        boxes: out.boxes,
        held: out.markers.filter((m) => m.type === 'lootContainer'),
        spots: out.markers.filter((m) => m.type === 'lootSpawn' && m.oneOf === undefined).length,
      };
      this.solidsOf.set(prefab, c);
    }
    return c;
  }

  /** A prefab's shapes drawn but not solid, in its own frame (tilted ones left out). */
  drawnOf(prefab) {
    let out = this.drawnBy.get(prefab);
    if (!out) {
      out = [];
      this.drawnBy.set(prefab, out);
      const walk = (list, [ox, oy, oz], turn) => {
        for (const n of list) {
          if (n.pitch || n.roll) continue;
          const c = Math.cos(turn);
          const s = Math.sin(turn);
          const [x, y, z] = n.pos ?? [0, 0, 0];
          const at = [ox + x * c + z * s, oy + y, oz - x * s + z * c];
          const yaw = turn + ((n.yaw ?? 0) * Math.PI) / 180;
          if (n.nodes) walk(n.nodes, at, yaw);
          else if (n.type === 'prefab' && !n.oneOf)
            walk(this.prefabs.get(n.prefab)?.nodes ?? [], at, yaw);
          else if (n.collide === false && (n.type === 'box' || n.type === 'cylinder')) {
            const [w, h, d] = n.size ?? [n.radius * 1.6, n.height, n.radius * 1.6];
            out.push({
              x: at[0],
              z: at[2],
              y0: at[1],
              y1: at[1] + h,
              hx: w / 2,
              hz: d / 2,
              yaw,
            });
          }
        }
      };
      walk(this.prefabs.get(prefab).nodes, [0, 0, 0], 0);
    }
    return out;
  }

  /**
   * Gives containers (ids, or a pattern) the place's mix in place of their kind's default.
   * `kind` makes a prop that holds no container one (a safe, a wardrobe, a locker bank), with
   * its `searched` look if it has one; with no mix it rolls its kind's own.
   */
  fill(which, loot, { kind, searched } = {}) {
    for (const id of which instanceof RegExp ? this.ids(which) : [which].flat()) {
      const { node } = this.find(id);
      if (node.loot && !kind) {
        // a container by its placement already (a vault with its searched look): its mix only
        node.loot = { ...node.loot, mix: loot };
        delete node.loot.lootTable;
      } else if (node.type === 'prefab' && kind) {
        if (this.compiled(node.prefab).held.length)
          throw new Error(`loot: '${id}' (${node.prefab}) is a container already`);
        node.loot = { container: kind, ...(loot && { mix: loot }), ...(searched && { searched }) };
      } else if (node.type === 'prefab') {
        const { held } = this.compiled(node.prefab);
        // one container, or several of one kind (a filing cabinet's drawers): each takes the mix
        if (!held.length || held.some((h) => h.container !== held[0].container))
          throw new Error(`loot: '${id}' (${node.prefab}) holds no containers, or two kinds`);
        node.loot = { container: held[0].container, mix: loot };
      } else throw new Error(`loot: '${id}' isn't a container`);
      this.counts.fill++;
    }
  }

  /** Puts another prefab in a placed one's stead, its id, place and colors kept. */
  swap(which, prefab) {
    for (const id of [which].flat()) {
      const { node } = this.find(id);
      if (node.type !== 'prefab' || !this.prefabs.has(prefab))
        throw new Error(`loot: can't swap '${id}' for '${prefab}'`);
      node.prefab = prefab;
    }
  }

  /** Turns a placed prefab by `by` degrees, so its searchable side faces out. */
  turn(id, by) {
    const { node } = this.find(id);
    node.yaw = (((node.yaw ?? 0) + by + 180) % 360) - 180;
  }

  /** What the loose spots built into furniture (a desk's, a counter's) roll: a table or a mix. */
  spotLoot(which, loot) {
    for (const id of [which].flat()) {
      const { node } = this.find(id);
      if (node.type !== 'prefab' || !this.compiled(node.prefab).spots)
        throw new Error(`loot: '${id}' has no loose spots of its own`);
      node.spotLoot = loot;
      this.counts.spotLoot++;
    }
  }

  /**
   * A loose spot on a piece of furniture: `at` is [x, z] in the furniture's own frame, and it
   * lies on the highest surface there below `under` (m above the furniture's foot).
   */
  spot(anchor, id, loot, { at = [0, 0], under = 2.4, chance, oneOf } = {}) {
    const { node, list } = this.find(anchor);
    // a plain box: on its top (box nodes stand on pos, size up)
    const solids =
      node.type === 'box'
        ? [
            {
              x: 0,
              y: node.size[1] / 2,
              z: 0,
              hx: node.size[0] / 2,
              hy: node.size[1] / 2,
              hz: node.size[2] / 2,
              yaw: 0,
            },
          ]
        : node.type === 'prefab'
          ? this.compiled(node.prefab).boxes
          : null;
    if (!solids) throw new Error(`loot: '${anchor}' isn't a prefab or a box`);
    const drawn = node.type === 'prefab' ? this.drawnOf(node.prefab) : [];
    /** Whether (x, z) is over a shape, grown by `by`. */
    const over = (b, x, z, by = 0) => {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      return (
        Math.abs((x - b.x) * c - (z - b.z) * s) <= b.hx + by &&
        Math.abs((x - b.x) * s + (z - b.z) * c) <= b.hz + by
      );
    };
    // room for the item: nothing of the furniture's in the 0.25 m over the surface, nor
    // anything only drawn standing on it (a shelf's goods, a counter's machines)
    const clear = (x, z, t) =>
      !solids.some((b) => over(b, x, z) && b.y + b.hy > t + 0.001 && b.y - b.hy < t + 0.25) &&
      !drawn.some((b) => b.y0 < t + 0.12 && b.y1 > t + 0.03 && over(b, x, z, 0.1));
    /** The highest clear surface under (x, z); where an item would hang over an edge, none. */
    const topAt = (x, z, rim) => {
      let best = -Infinity;
      for (const b of solids) {
        const t = b.y + b.hy;
        if (
          over(b, x, z, -rim) &&
          (t <= under || node.type === 'box') &&
          t > best &&
          clear(x, z, t)
        )
          best = t;
      }
      return best;
    };
    let [px0, pz0] = at;
    let top = topAt(px0, pz0, 0);
    // covered there: the nearest clear place on it, the highest surface first
    if (top === -Infinity) {
      let found = null;
      for (let dx = -15; dx <= 15; dx++)
        for (let dz = -6; dz <= 6; dz++) {
          const x = at[0] + dx * 0.1;
          const z = at[1] + dz * 0.1;
          const t = topAt(x, z, 0.08);
          if (t === -Infinity) continue;
          const far = Math.hypot(dx, dz);
          if (!found || t > found.t + 0.01 || (Math.abs(t - found.t) <= 0.01 && far < found.far))
            found = { x, z, t, far };
        }
      if (!found) throw new Error(`loot: nothing to lie on at ${at} on '${anchor}'`);
      [px0, pz0, top] = [found.x, found.z, found.t];
    }
    const yaw = ((node.yaw ?? 0) * Math.PI) / 180;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const [px, py, pz] = node.pos ?? [0, 0, 0];
    const r = (v) => Math.round(v * 100) / 100;
    list.push({
      type: 'lootSpawn',
      id,
      pos: [r(px + px0 * c + pz0 * s), r(py + top + 0.02), r(pz - px0 * s + pz0 * c)],
      ...(typeof loot === 'string' ? { lootTable: loot } : { mix: loot }),
      ...(chance !== undefined && { chance }),
      ...(oneOf !== undefined && { oneOf }),
    });
    this.counts.spot++;
  }

  /**
   * A loose spot on the floor against a flat piece (a screen, a board), facing away from it,
   * so a leaning item (a painting) stands against it: `side` 1 its front (+z in its own
   * frame), -1 its back; `along` m along it.
   */
  // gap: how far off the collider's face; more where drawn trim sticks out past it
  lean(anchor, id, loot, { side = 1, along = 0, gap = 0.08, chance, oneOf } = {}) {
    const { node, list } = this.find(anchor);
    if (node.type !== 'prefab') throw new Error(`loot: '${anchor}' isn't a prefab`);
    // a piece that's only drawn (an empty wall rack) is measured by what's drawn
    const solid = this.compiled(node.prefab).boxes;
    const boxes = solid.length ? solid : this.drawnOf(node.prefab);
    if (!boxes.length) throw new Error(`loot: '${anchor}' has nothing to lean on`);
    // its face on that side, then a hair off it, where the picture's back meets it
    const face = Math.max(...boxes.map((b) => side * b.z + b.hz));
    const z = side * (face + gap);
    const deg = node.yaw ?? 0;
    const yaw = (deg * Math.PI) / 180;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const [px, py, pz] = node.pos ?? [0, 0, 0];
    const r = (v) => Math.round(v * 100) / 100;
    let facing = side > 0 ? deg : deg + 180;
    if (facing > 180) facing -= 360;
    list.push({
      type: 'lootSpawn',
      id,
      pos: [r(px + along * c + z * s), r(py + 0.02), r(pz - along * s + z * c)],
      yaw: facing,
      ...(typeof loot === 'string' ? { lootTable: loot } : { mix: loot }),
      ...(chance !== undefined && { chance }),
      ...(oneOf !== undefined && { oneOf }),
    });
    this.counts.spot++;
  }
}

/** A safe: the container it's placed as, with its searched look (every safe holds loot). */
export const SAFE = { kind: 'office-safe', searched: 'office-safe-open' };
/** A mix that rolls every item of the container on its own. */
export const each = (tables, empty) =>
  mix(tables, { each: true, ...(empty !== undefined && { empty }) });

/**
 * A loot pass that reports every miss at once, not one a run: `fill`, `spot` and `spotLoot`
 * as LootPass's, `ids` for a pattern's, `spots` for a run of furniture (`<id>-loot` each), and `done` to finish.
 */
export function lootPass(nodes, lib, prefabs) {
  const pass = new LootPass(nodes, lib, prefabs);
  const errors = [];
  const tried =
    (name) =>
    (...a) => {
      try {
        pass[name](...a);
      } catch (e) {
        errors.push(e.message);
      }
    };
  const spot = tried('spot');
  return {
    fill: tried('fill'),
    swap: tried('swap'),
    turn: tried('turn'),
    spotLoot: tried('spotLoot'),
    /** The ids that match a pattern (at least one). */
    ids: (re) => pass.ids(re),
    /** The prefab a node places. */
    prefabOf: (id) => pass.find(id).node.prefab,
    spot,
    lean: tried('lean'),
    spots: (anchors, loot, opts) => anchors.forEach((a) => spot(a, `${a}-loot`, loot, opts)),
    done(name) {
      if (errors.length) throw new Error(errors.join('\n'));
      const { fill, spot: loose, spotLoot } = pass.counts;
      console.log(
        `${name} loot: ${fill} containers given their place's mix, ${loose} loose spots, ${spotLoot} pieces' own spots re-themed`,
      );
    },
  };
}
