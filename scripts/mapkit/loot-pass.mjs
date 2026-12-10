// Loot passes: giving a map's built furniture its loot, by node id. Port's and Calder's
// (scripts/port-loot.mjs, scripts/calder-loot.mjs) are written with it.
//   - fill: gives a placed container (a prefab holding one container, or a node that is one)
//     the place's mix instead of its kind's default, or makes a prop one (`kind`);
//   - swap: puts another prefab in a placed one's stead, the searchable look of a plain one (a
//     server rack's, a car's): a prefab is searchable everywhere or nowhere (looting.md);
//   - spotLoot: re-themes the loose spots built into a piece of furniture;
//   - spot: puts a loose spot on a piece of furniture, on the surface found under the point
//     (the prefab's own solids), so it lies on the shelf or bench, not in the air.
// All name nodes by id and stop the build if an id is gone, so a builder's rename shows.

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
        if (held.length !== 1)
          throw new Error(`loot: '${id}' (${node.prefab}) holds ${held.length} containers, not 1`);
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
    const [ax, az] = at;
    let top = -Infinity;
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
    const inside = (b) => {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      const lx = (ax - b.x) * c - (az - b.z) * s;
      const lz = (ax - b.x) * s + (az - b.z) * c;
      return Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz;
    };
    // room for the item: nothing of the furniture's in the 0.25 m over the surface
    const clear = (t) =>
      !solids.some((b) => inside(b) && b.y + b.hy > t + 0.001 && b.y - b.hy < t + 0.25);
    for (const b of solids) {
      const c = Math.cos(b.yaw);
      const s = Math.sin(b.yaw);
      const dx = ax - b.x;
      const dz = az - b.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) > b.hx || Math.abs(lz) > b.hz) continue;
      const t = b.y + b.hy;
      if ((t <= under || node.type === 'box') && t > top && clear(t)) top = t;
    }
    if (top === -Infinity) throw new Error(`loot: nothing to lie on at ${at} on '${anchor}'`);
    const yaw = ((node.yaw ?? 0) * Math.PI) / 180;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const [px, py, pz] = node.pos ?? [0, 0, 0];
    const r = (v) => Math.round(v * 100) / 100;
    list.push({
      type: 'lootSpawn',
      id,
      pos: [r(px + ax * c + az * s), r(py + top + 0.02), r(pz - ax * s + az * c)],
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
 * as LootPass's, `spots` for a run of furniture (`<id>-loot` each), and `done` to finish.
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
    spot,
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
