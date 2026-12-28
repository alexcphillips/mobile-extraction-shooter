import { describe, expect, it } from 'vitest';
import { spawnCharacter, createState } from '../sim/state';
import { CollisionWorld } from '../world/collision-world';
import { compileMap, compileNodes, type PrefabLookup } from './compile';
import { loadContent } from './format';
import {
  MAP_FORMAT,
  MAP_FORMAT_VERSION,
  type MapFile,
  type MapNode,
  type PrefabFile,
} from './schema';

function map(nodes: MapNode[], colors?: Record<string, string>): MapFile {
  const row = Array<number>(11).fill(0);
  return {
    formatVersion: 4,
    id: 'test',
    name: 'Test',
    environment: { sky: '#9fb3c8', fogNear: 40, fogFar: 120 },
    terrain: {
      origin: [-20, -20],
      cellSize: 4,
      heights: Array.from({ length: 11 }, () => row),
      color: '#6b8f4e',
    },
    ...(colors && { colors }),
    nodes,
    zones: [],
  };
}

function prefabs(...list: PrefabFile[]): PrefabLookup {
  return new Map(list.map((p) => [p.id, p]));
}

const crate: PrefabFile = {
  formatVersion: 3,
  id: 'crate',
  colors: { wood: '#8a5a33' },
  nodes: [{ type: 'box', pos: [1, 0, 0], size: [1, 1, 1], color: 'wood' }],
};

describe('compileMap', () => {
  it('makes foliage sight-only (MT-3): drawn, not solid, but the AI cannot see through it', () => {
    const tree: PrefabFile = {
      formatVersion: 3,
      id: 'tree',
      instanced: true,
      colors: { leaves: '#2f5d3a' },
      nodes: [
        {
          type: 'cylinder',
          pos: [0, 0, 0],
          radius: 1.6,
          radiusTop: 0,
          height: 4,
          color: 'leaves',
          collide: false,
          foliage: true,
        },
      ],
    };
    const bush: MapNode = {
      type: 'box',
      pos: [5, 0, 0],
      size: [2, 1.6, 1],
      color: '#2f5d3a',
      foliage: true,
    };
    const m = compileMap(
      map([{ type: 'prefab', prefab: 'tree', pos: [0, 0, 0], yaw: 30 }, bush]),
      prefabs(tree),
    );
    expect(m.world.boxes).toHaveLength(0);
    // The cone hides by two stacked boxes, wider below; the box by itself.
    const [low, high, box] = m.world.foliage!;
    expect(low).toMatchObject({ y: 1, hy: 1 });
    expect(low!.hx).toBeCloseTo(0.96);
    expect(high).toMatchObject({ y: 3, hy: 1 });
    expect(high!.hx).toBeCloseTo(0.32);
    expect(box).toEqual({ x: 5, y: 0.8, z: 0, hx: 1, hy: 0.8, hz: 0.5, yaw: 0 });
    const w = new CollisionWorld(m.world);
    expect(w.overlaps(0, 0, 0.3, 0.5, 1.5)).toBe(false);
    expect(w.raycast(-5, 1.5, 0, 1, 0, 0, 20)).toBe(Infinity);
    expect(w.foliageWithin(-5, 1.5, 0, 1, 0, 0, 20)).toBe(true);
    expect(w.foliageWithin(-5, 1.5, 3, 1, 0, 0, 20)).toBe(false);
    expect(() => compileMap(map([{ ...bush, collide: true }]), prefabs())).toThrow(
      "foliage can't collide",
    );
  });

  it('draws a hull (EN-1) and never collides with it; as foliage it hides by its bounds', () => {
    const rock: MapNode = {
      type: 'hull',
      pos: [4, 0, 2],
      yaw: 90,
      color: '#777777',
      points: [
        [-1, 0, -0.5],
        [1, 0, -0.5],
        [1, 0, 0.5],
        [-1, 0, 0.5],
        [0, 1.2, 0],
      ],
    };
    const canopy: MapNode = {
      type: 'hull',
      pos: [0, 0, 0],
      color: '#2f5d3a',
      foliage: true,
      points: [
        [-1, 2, -1],
        [1, 2, -1],
        [1, 2, 1],
        [-1, 2, 1],
        [0, 4, 0],
      ],
    };
    const m = compileMap(map([rock, canopy]), prefabs());
    expect(m.world.boxes).toHaveLength(0);
    const hulls = m.shapes.filter((s) => s.kind === 'hull');
    expect(hulls).toHaveLength(2);
    expect(hulls[0]).toMatchObject({ x: 4, y: 0, z: 2 });
    expect(hulls[0]!.yaw).toBeCloseTo(Math.PI / 2);
    // The box round the canopy's points, shrunk to 0.8: 2 × 2 × 2 m, its middle at y 3.
    const [hide] = m.world.foliage!;
    expect(hide).toMatchObject({ x: 0, y: 3, z: 0, yaw: 0 });
    expect(hide!.hx).toBeCloseTo(0.8);
    expect(hide!.hy).toBeCloseTo(0.8);
    const w = new CollisionWorld(m.world);
    expect(w.overlaps(4, 0, 2, 0.5, 1.5)).toBe(false);
    expect(w.foliageWithin(-5, 3, 0, 1, 0, 0, 20)).toBe(true);
  });

  it('scales a placed prefab (EN-3): drawn once, each copy at its size, collision too', () => {
    const tree: PrefabFile = {
      formatVersion: 3,
      id: 'tree',
      instanced: true,
      colors: { bark: '#5d4532' },
      nodes: [{ type: 'cylinder', pos: [1, 0, 0], radius: 0.2, height: 4, color: 'bark' }],
    };
    const m = compileMap(
      map([
        { type: 'prefab', prefab: 'tree', pos: [0, 0, 0] },
        { type: 'prefab', prefab: 'tree', pos: [10, 0, 0], scale: 1.5 },
      ]),
      prefabs(tree),
    );
    const [group] = m.instanced;
    expect(group!.placements).toEqual([
      { x: 0, y: 0, z: 0, yaw: 0 },
      { x: 10, y: 0, z: 0, yaw: 0, scale: 1.5 },
    ]);
    // the trunk's solid: moved out and up by the scale, and 1.5 times the size
    const big = m.world.boxes.find((b) => b.x > 5)!;
    expect(big.x).toBeCloseTo(11.5);
    expect(big.y).toBeCloseTo(3);
    expect(big.hy).toBeCloseTo(3);
    expect(big.hx).toBeCloseTo(0.3);
    const door: PrefabFile = {
      formatVersion: 3,
      id: 'hut',
      nodes: [{ type: 'door', pos: [0, 0, 0], size: [1, 2], color: '#555555' }],
    };
    expect(() =>
      compileMap(map([{ type: 'prefab', prefab: 'hut', pos: [0, 0, 0], scale: 2 }]), prefabs(door)),
    ).toThrow("a scaled prefab can't hold a door");
  });

  it('refuses a hull whose points lie flat', () => {
    const flat = map([
      {
        type: 'hull',
        pos: [0, 0, 0],
        color: '#777777',
        points: [
          [0, 0, 0],
          [1, 0, 0],
          [1, 0, 1],
          [0, 0, 1],
        ],
      },
    ]);
    expect(() => loadContent(MAP_FORMAT, flat, 'flat.json')).toThrow('must span a solid');
  });

  it('makes an invisible box a blocker: not drawn, solid to movement, not to rays', () => {
    const edge: MapNode = {
      type: 'box',
      pos: [0, 0, 0],
      size: [0.2, 10, 8],
      color: '#ff0000',
      invisible: true,
    };
    const m = compileMap(map([edge]), prefabs());
    expect(m.shapes).toHaveLength(0);
    expect(m.world.boxes).toHaveLength(0);
    expect(m.world.blockers).toEqual([{ x: 0, y: 5, z: 0, hx: 0.1, hy: 5, hz: 4, yaw: 0 }]);
    const w = new CollisionWorld(m.world);
    expect(w.overlaps(0.2, 0, 0.3, 8, 9)).toBe(true);
    expect(w.raycast(-5, 1, 0, 1, 0, 0, 20)).toBe(Infinity);
    // The editor draws it see-through, from compileNodes.
    expect(compileNodes([edge], prefabs()).invisible).toHaveLength(1);
    expect(() => compileMap(map([{ ...edge, pitch: 10 }]), prefabs())).toThrow(/can't tilt/);
    expect(() => compileMap(map([{ ...edge, collide: false }]), prefabs())).toThrow(/collide/);
  });

  it('marks a loot spawn with its own yaw as placed, turned with its group', () => {
    const spawn = (yaw?: number): MapNode => ({
      type: 'lootSpawn',
      pos: [1, 0, 0],
      lootTable: 'meds',
      ...(yaw === undefined ? {} : { yaw }),
    });
    const m = compileMap(
      map([{ type: 'group', pos: [0, 0, 0], yaw: 180, nodes: [spawn(90)] } as MapNode, spawn()]),
      prefabs(),
    );
    const [turned, plain] = m.markers.filter((k) => k.type === 'lootSpawn');
    expect(turned).toMatchObject({ placed: true });
    expect(turned!.yaw).toBeCloseTo((270 * Math.PI) / 180);
    expect(plain!.placed).toBeUndefined();
  });

  it('makes an invisible box with stopsShots a plain box: not drawn, solid to rays too', () => {
    const post: MapNode = {
      type: 'box',
      pos: [0, 0, 0],
      size: [0.3, 2, 0.3],
      color: '#ff0000',
      invisible: true,
      stopsShots: true,
    };
    const m = compileMap(map([post]), prefabs());
    expect(m.shapes).toHaveLength(0);
    expect(m.world.blockers).toHaveLength(0);
    expect(m.world.boxes).toEqual([{ x: 0, y: 1, z: 0, hx: 0.15, hy: 1, hz: 0.15, yaw: 0 }]);
    const w = new CollisionWorld(m.world);
    expect(w.raycast(-5, 1, 0, 1, 0, 0, 20)).toBeCloseTo(4.85);
    // The editor still draws it see-through.
    expect(compileNodes([post], prefabs()).invisible).toHaveLength(1);
    const { invisible: _, ...seen } = post;
    expect(() => compileMap(map([seen]), prefabs())).toThrow(/stopsShots is for invisible/);
  });

  it('builds the terrain grid and centers boxes above their base', () => {
    const m = compileMap(
      map([{ type: 'box', pos: [1, 2, 3], size: [2, 4, 6], yaw: 90, color: '#ff0000' }]),
      prefabs(),
    );
    expect(m.world.terrain).toMatchObject({ minX: -20, minZ: -20, cols: 10, rows: 10 });
    expect(m.world.terrain.heights).toHaveLength(121);
    expect(m.world.boxes).toHaveLength(1);
    const b = m.world.boxes[0]!;
    expect([b.x, b.y, b.z, b.hx, b.hy, b.hz]).toEqual([1, 4, 3, 1, 2, 3]);
    expect(b.yaw).toBeCloseTo(Math.PI / 2);
    expect(m.shapes[0]).toMatchObject({ kind: 'box', y: 4, color: 0xff0000 });
  });

  it('places prefab nodes in the placement frame', () => {
    const m = compileMap(
      map([{ type: 'prefab', prefab: 'crate', pos: [10, 1, 0], yaw: 90 }]),
      prefabs(crate),
    );
    const b = m.world.boxes[0]!;
    // Local +x turns to −z at yaw 90°.
    expect(b.x).toBeCloseTo(10);
    expect(b.z).toBeCloseTo(-1);
    expect(b.y).toBeCloseTo(1.5);
    expect(b.yaw).toBeCloseTo(Math.PI / 2);
    expect(m.shapes[0]!.color).toBe(0x8a5a33);
  });

  it('resolves color slots through placements', () => {
    const m = compileMap(
      map(
        [
          { type: 'prefab', prefab: 'crate', pos: [0, 0, 0], colors: { wood: '#123456' } },
          { type: 'prefab', prefab: 'crate', pos: [0, 0, 5], colors: { wood: 'team' } },
        ],
        { team: '#abcdef' },
      ),
      prefabs(crate),
    );
    expect(m.shapes.map((s) => s.color)).toEqual([0x123456, 0xabcdef]);
  });

  describe('searched looks', () => {
    const box = (color: string, z = 0): MapNode => ({
      type: 'box',
      pos: [0, 0.5, z],
      size: [1, 1, 1],
      color,
    });
    const drawer: MapNode = {
      type: 'group',
      pos: [0, 0, 0],
      loot: { container: 'drawer', searched: 'open' },
      nodes: [box('#111111')],
    };
    const file = (id: string, nodes: MapNode[], more: Partial<PrefabFile> = {}): PrefabFile => ({
      formatVersion: 3,
      id,
      name: id,
      nodes,
      ...more,
    });
    const open = file('open', [{ ...box('slot', 1), collide: false } as MapNode], {
      colors: { slot: '#222222' },
    });
    const place: MapNode = { type: 'prefab', id: 'c', prefab: 'cab', pos: [5, 0, 0], yaw: 90 };

    it('keeps the closed look in shapes and adds no collision', () => {
      const m = compileMap(map([place]), prefabs(file('cab', [drawer]), open));
      expect(m.shapes).toHaveLength(1);
      expect(m.world.boxes).toHaveLength(1);
      expect(m.searchedLooks).toHaveLength(1);
      const look = m.searchedLooks[0]!;
      expect(look.id).toBe(m.markers[0]!.id);
      expect(look.closed).toEqual(m.shapes);
      // The look stands in the placement's frame: 1 m along z, turned 90°, is +x.
      expect(look.searched[0]!.x).toBeCloseTo(6);
      expect(look.searched[0]!.color).toBe(0x222222);
    });

    it('flattens an instanced prefab holding one', () => {
      const m = compileMap(
        map([place, { ...place, id: 'd', pos: [0, 0, 5] } as MapNode]),
        prefabs(file('cab', [drawer], { instanced: true }), open),
      );
      expect(m.instanced).toHaveLength(0);
      expect(m.searchedLooks.map((l) => l.id)).toHaveLength(2);
      expect(new Set(m.searchedLooks.map((l) => l.id)).size).toBe(2);
    });

    it('flattens an instanced prefab that is the container itself', () => {
      const node: MapNode = {
        type: 'prefab',
        prefab: 'cab',
        pos: [0, 0, 0],
        loot: { container: 'drawer', searched: 'open' },
      };
      const m = compileMap(
        map([node]),
        prefabs(file('cab', [box('#111111')], { instanced: true }), open),
      );
      expect(m.instanced).toHaveLength(0);
      expect(m.searchedLooks[0]!.closed).toHaveLength(1);
    });

    it('reports a searched look that does not exist', () => {
      expect(() => compileMap(map([place]), prefabs(file('cab', [drawer])))).toThrow(
        /no prefab "open" for its searched look/,
      );
    });

    it('leaves the editor closed look alone', () => {
      const out = compileNodes([place], prefabs(file('cab', [drawer]), open));
      expect(out.shapes).toHaveLength(1);
    });
  });

  it('reports unknown prefabs, slots and prefabs that contain themselves', () => {
    const place = (fields: Partial<MapNode>): MapNode =>
      ({ type: 'prefab', prefab: 'crate', pos: [0, 0, 0], ...fields }) as MapNode;
    expect(() => compileMap(map([place({ prefab: 'nope' })]), prefabs(crate))).toThrow(
      /#0: unknown prefab "nope"/,
    );
    expect(() =>
      compileMap(
        map([place({ colors: { paint: '#000000' } } as Partial<MapNode>)]),
        prefabs(crate),
      ),
    ).toThrow(/no color slot "paint"/);
    expect(() =>
      compileMap(map([place({ colors: { wood: 'team' } } as Partial<MapNode>)]), prefabs(crate)),
    ).toThrow(/unknown color slot "team"/);
    const a: PrefabFile = {
      formatVersion: 3,
      id: 'a',
      nodes: [{ type: 'prefab', prefab: 'b', pos: [0, 0, 0] }],
    };
    const b: PrefabFile = {
      ...a,
      id: 'b',
      nodes: [{ type: 'prefab', prefab: 'a', pos: [0, 0, 0] }],
    };
    expect(() => compileMap(map([place({ prefab: 'a' })]), prefabs(a, b))).toThrow(
      /contains itself \(a > b > a\)/,
    );
  });

  it('groups instanced prefabs by colors but still collides with every copy', () => {
    const tree = { ...crate, id: 'tree', instanced: true };
    const at = (x: number, colors?: Record<string, string>): MapNode => ({
      type: 'prefab',
      prefab: 'tree',
      pos: [x, 0, 0],
      ...(colors && { colors }),
    });
    const m = compileMap(map([at(0), at(5), at(10, { wood: '#000000' })]), prefabs(tree));
    expect(m.shapes).toHaveLength(0);
    expect(m.world.boxes).toHaveLength(3);
    expect(m.instanced).toHaveLength(2);
    const [plain, dark] = m.instanced;
    expect(plain!.placements.map((p) => p.x)).toEqual([0, 5]);
    // Shapes are in the prefab's own frame.
    expect(plain!.shapes[0]).toMatchObject({ x: 1, y: 0.5, z: 0, color: 0x8a5a33 });
    expect(dark!.shapes[0]!.color).toBe(0);
  });

  it('collects landmarks again for their silhouette: nodes, groups and prefabs', () => {
    const tower: PrefabFile = { ...crate, id: 'tower', instanced: true, landmark: true };
    const lookout: MapNode = {
      type: 'cylinder',
      pos: [0, 0, 0],
      radius: 1,
      height: 10,
      color: '#ffffff',
      landmark: true,
    };
    const group: MapNode = {
      type: 'group',
      pos: [5, 0, 0],
      landmark: true,
      nodes: [
        { type: 'box', pos: [0, 0, 0], size: [2, 2, 2], color: '#ffffff' },
        // Marked inside a marked group: not doubled.
        { type: 'box', pos: [0, 2, 0], size: [1, 1, 1], color: '#ffffff', landmark: true },
      ],
    };
    const tree: MapNode = { type: 'prefab', prefab: 'tower', pos: [10, 0, 0] };
    const plain: MapNode = { type: 'box', pos: [0, 0, 9], size: [1, 1, 1], color: '#ffffff' };
    const m = compileMap(map([lookout, group, tree, plain]), prefabs(tower));
    expect(m.landmarks.map((s) => s.kind)).toEqual(['cylinder', 'box', 'box', 'box']);
    // In world space, the instanced prefab's copy flattened.
    expect(m.landmarks[1]).toMatchObject({ x: 5, y: 1 });
    expect(m.landmarks[3]).toMatchObject({ x: 11, y: 0.5, z: 0 });
    // Still drawn and solid as usual.
    expect(m.shapes).toHaveLength(4);
    expect(m.instanced).toHaveLength(1);
    expect(m.world.boxes).toHaveLength(5);
    expect(compileMap(map([plain]), prefabs()).landmarks).toEqual([]);
  });

  it("compiles bodies of water: the map's own over everything first, then nodes", () => {
    const pond: MapNode = {
      type: 'group',
      pos: [5, 0, 0],
      yaw: 90,
      nodes: [{ type: 'water', pos: [2, 1.5, 0], size: [8, 4], color: '#336699' }],
    };
    const m = compileMap(
      { ...map([pond]), water: { level: 0.2, color: '#112233', opacity: 0.5 } },
      prefabs(),
    );
    expect(m.water).toHaveLength(2);
    expect(m.water[0]).toMatchObject({ x: 0, z: 0, hx: 20, hz: 20, level: 0.2, opacity: 0.5 });
    const w = m.water[1]!;
    // Turned with its group: local +x is world −z.
    expect(w).toMatchObject({ hx: 4, hz: 2, level: 1.5, color: 0x336699, opacity: 0.7 });
    expect(w.x).toBeCloseTo(5);
    expect(w.z).toBeCloseTo(-2);
    expect(w.yaw).toBeCloseTo(Math.PI / 2);
    expect(m.world.water).toBe(m.water);
    const tilted: MapNode = { ...pond, pitch: 10 } as MapNode;
    expect(() => compileMap(map([tilted]), prefabs())).toThrow(/water can't be in/);
  });

  it('gives markers and doors path ids in world space', () => {
    const house: PrefabFile = {
      formatVersion: 3,
      id: 'house',
      nodes: [
        {
          type: 'lootContainer',
          id: 'desk',
          pos: [0, 0, 2],
          container: 'desk',
          lootTable: 'office',
        },
        { type: 'door', pos: [0, 0, 3], size: [1, 2], color: '#ffffff', key: 'house-key' },
      ],
    };
    const m = compileMap(
      map([
        { type: 'playerSpawn', pos: [1, 0, 1] },
        { type: 'prefab', id: 'farm', prefab: 'house', pos: [10, 0, 0], yaw: 180 },
      ]),
      prefabs(house),
    );
    expect(m.markers.map((k) => k.id)).toEqual(['#0', 'farm/desk']);
    const desk = m.markers[1]!;
    expect(desk.type).toBe('lootContainer');
    expect(desk.x).toBeCloseTo(10);
    expect(desk.z).toBeCloseTo(-2);
    expect(desk.yaw).toBeCloseTo(Math.PI);
    expect(desk).toMatchObject({ container: 'desk', lootTable: 'office' });
    expect(desk).not.toHaveProperty('pos');
    expect(m.doors[0]).toMatchObject({
      id: 'farm/#1',
      key: 'house-key',
      hinge: 'left',
      open: false,
    });
    expect(m.doors[0]!.z).toBeCloseTo(-3);
  });

  it('collides tilted solids as their upright bounding box', () => {
    // A 4 m log tipped over onto its side: 4 m along x, 1 m high.
    const m = compileMap(
      map([{ type: 'box', pos: [0, 0, 0], size: [1, 4, 1], roll: 90, color: '#ffffff' }]),
      prefabs(),
    );
    const b = m.world.boxes[0]!;
    expect(b.hx).toBeCloseTo(2);
    expect(b.hy).toBeCloseTo(0.5);
    expect(b.hz).toBeCloseTo(0.5);
    // It turns about its center, 2 m above pos.
    expect(b.x).toBeCloseTo(0);
    expect(b.y).toBeCloseTo(2);
  });

  it('collides a tilted box as a slab with a sloped top and underside', () => {
    const m = compileMap(
      map([{ type: 'box', pos: [0, 0, 0], size: [2, 0.2, 8], pitch: -30, color: '#ffffff' }]),
      prefabs(),
    );
    const b = m.world.boxes[0]!;
    expect(b.slope!.topX).toBeCloseTo(0);
    // Positive pitch tips the top towards +z, so −30° rises towards +z.
    expect(b.slope!.topZ).toBeCloseTo(Math.tan((30 * Math.PI) / 180));
    expect(b.slope!.underZ).toBeCloseTo(b.slope!.topZ);
    expect(b.slope!.top - b.slope!.under).toBeCloseTo(0.2 / Math.cos((30 * Math.PI) / 180));
    expect(b.hz).toBeCloseTo(
      4 * Math.cos((30 * Math.PI) / 180) + 0.1 * Math.sin((30 * Math.PI) / 180),
    );
  });

  it('takes what a tilted prefab or group holds with it, about its pos', () => {
    const plank: MapNode = { type: 'box', pos: [0, 0, 2], size: [1, 0.2, 2], color: '#ffffff' };
    const lib = prefabs({ formatVersion: 3, id: 'plank', nodes: [plank] });
    const placed: MapNode[] = [
      { type: 'group', pos: [5, 1, 0], pitch: -90, nodes: [plank] },
      { type: 'prefab', prefab: 'plank', pos: [5, 1, 0], pitch: -90 },
    ];
    for (const tilted of placed) {
      const m = compileMap(map([tilted]), lib);
      const s = m.shapes[0]!;
      // 2 m along +z and 0.1 m up becomes 2 m up and 0.1 m back along −z.
      expect(s.x).toBeCloseTo(5);
      expect(s.y).toBeCloseTo(3);
      expect(s.z).toBeCloseTo(-0.1);
      expect(s.pitch).toBeCloseTo((-90 * Math.PI) / 180);
    }
  });

  it('composes yaw and a tilted group with a tilted child', () => {
    const m = compileMap(
      map([
        {
          type: 'group',
          pos: [0, 0, 0],
          yaw: 90,
          pitch: -20,
          nodes: [{ type: 'box', pos: [0, 0, 0], size: [1, 1, 1], pitch: -10, color: '#ffffff' }],
        },
      ]),
      prefabs(),
    );
    const s = m.shapes[0]!;
    expect(s.yaw).toBeCloseTo(Math.PI / 2);
    expect(s.pitch).toBeCloseTo((-30 * Math.PI) / 180);
    expect(s.roll).toBeCloseTo(0);
  });

  it('fixes doors shut in something tilted and refuses ladders', () => {
    const door: MapNode = { type: 'door', pos: [0, 0, 0], size: [1, 2], color: '#ffffff' };
    const m = compileMap(
      map([{ type: 'group', pos: [0, 0, 0], pitch: 20, nodes: [door] }]),
      prefabs(),
    );
    expect(m.doors).toEqual([]);
    expect(m.world.boxes).toHaveLength(1);
    const ladder: MapNode = { type: 'ladder', pos: [0, 0, 0], height: 2, color: '#ffffff' };
    expect(() =>
      compileMap(map([{ type: 'group', pos: [0, 0, 0], roll: 5, nodes: [ladder] }]), prefabs()),
    ).toThrow(/ladders can't be/);
  });

  it('tilts a ramp in a group as a sloped solid, not a yaw-only ramp', () => {
    const m = compileMap(
      map([
        {
          type: 'group',
          pos: [0, 0, 0],
          pitch: -10,
          nodes: [{ type: 'ramp', pos: [0, 0, 0], size: [2, 1, 4], color: '#ffffff' }],
        },
      ]),
      prefabs(),
    );
    expect(m.world.ramps).toEqual([]);
    const { slope } = m.world.boxes[0]!;
    // 1 in 4 plus 10°.
    expect(slope!.topZ).toBeCloseTo(Math.tan(Math.atan(0.25) + (10 * Math.PI) / 180));
    expect(slope!.underZ).toBeCloseTo(Math.tan((10 * Math.PI) / 180));
  });

  it("makes a stairs' side walls solid, open underneath or not", () => {
    const sides = { low: 1, high: 3, bottom: 0, hx: 0.05, hz: 2 };
    for (const thickness of [undefined, 0.3]) {
      const m = compileMap(
        map([
          {
            type: 'stairs',
            pos: [0, 0, 0],
            size: [2, 2, 4],
            sides: 1,
            ...(thickness && { thickness }),
            color: '#ffffff',
          },
        ]),
        prefabs(),
      );
      const walls = m.world.ramps.filter((r) => r.hx < 0.1);
      expect(walls).toMatchObject([
        { ...sides, x: -0.95 },
        { ...sides, x: 0.95 },
      ]);
    }
  });

  it('turns stairs and ladders into ramps and ladders, and skips decoration', () => {
    const m = compileMap(
      map([
        { type: 'stairs', pos: [0, 0, 0], size: [2, 3, 6], color: '#ffffff' },
        { type: 'ladder', pos: [5, 1, 0], height: 3, color: '#ffffff' },
        { type: 'box', pos: [9, 0, 0], size: [1, 1, 1], color: '#ffffff', collide: false },
      ]),
      prefabs(),
    );
    expect(m.world.ramps).toEqual([
      { x: 0, z: 0, hx: 1, hz: 3, yaw: 0, bottom: 0, low: 0, high: 3 },
    ]);
    expect(m.world.ladders).toEqual([{ x: 5, z: 0, yaw: 0, halfWidth: 0.3, bottom: 1, top: 4 }]);
    expect(m.world.boxes).toHaveLength(0);
    // 12 steps, 2 rails and 9 rungs, and the decorative box.
    expect(m.shapes).toHaveLength(12 + 2 + 9 + 1);
  });

  it('opens stairs underneath with a thickness: a sloped slab, a soffit drawn under it', () => {
    const m = compileMap(
      map([{ type: 'stairs', pos: [0, 0, 0], size: [2, 3, 6], color: '#ffffff', thickness: 0.3 }]),
      prefabs(),
    );
    expect(m.world.ramps).toEqual([]);
    expect(m.world.boxes).toHaveLength(1);
    const { slope } = m.world.boxes[0]!;
    expect(slope).toMatchObject({ top: 1.5, topZ: 0.5, under: 1.2, underZ: 0.5 });
    const world = new CollisionWorld(m.world);
    // Head room under the high end; the floor under it is the ground.
    expect(world.ceilingAt(0, 2.5, 0.3, 0)).toBeCloseTo(1.2 + 0.5 * 2.5);
    // 12 steps and the soffit.
    expect(m.shapes).toHaveLength(13);
  });

  it("leaves no strip of an open stair's risers open, however thin its slab", () => {
    // 8 steps of 0.375 m: a 0.3 m slab is under 1.5 risers, where the gap used to show
    const m = compileMap(
      map([
        {
          type: 'stairs',
          pos: [0, 0, 0],
          size: [2, 3, 6],
          color: '#ffffff',
          thickness: 0.3,
          steps: 8,
        },
      ]),
      prefabs(),
    );
    type Box = { y: number; z: number; hy: number; hz: number };
    const steps = m.shapes.slice(0, 8) as unknown as Box[];
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [steps[i - 1]!, steps[i]!];
      expect(b.y - b.hy).toBeLessThanOrEqual(a.y + a.hy + 1e-9);
    }
    // the soffit's top stays under every tread, so no sliver of it shows at a riser's foot
    const soffit = m.shapes[8] as unknown as Box;
    const k = 3 / 6;
    const topAt = (z: number) => soffit.y + soffit.hy / Math.cos(Math.atan(k)) + k * (z - soffit.z);
    steps.forEach((s) => {
      const back = s.z + s.hz;
      if (back > soffit.z - soffit.hz && back <= 3)
        expect(topAt(back - 1e-6)).toBeLessThanOrEqual(s.y + s.hy + 1e-9);
    });
  });

  it('produces a world the simulation can stand on', () => {
    const m = compileMap(
      map([{ type: 'prefab', prefab: 'crate', pos: [-1, 0, 0] }]),
      prefabs(crate),
    );
    const world = new CollisionWorld(m.world);
    expect(spawnCharacter(createState(1), world, 0, 0).y).toBeCloseTo(1);
  });

  it('places patrols and points enemy spawns at the one beside them', () => {
    const camp: PrefabFile = {
      formatVersion: 3,
      id: 'camp',
      nodes: [
        {
          type: 'patrol',
          id: 'round',
          points: [[1, 0, 0], { pos: [0, 0, 2], radius: 2 }, { pos: [0, 0, 4], wait: 0 }],
          repeatFrom: 1,
          loop: false,
        },
        { type: 'enemySpawn', id: 'guard', pos: [0, 0, 0], enemy: 'scav', patrol: 'round' },
      ],
    };
    const m = compileMap(
      map([{ type: 'prefab', id: 'camp-a', prefab: 'camp', pos: [10, 1, 0], yaw: 90 }]),
      prefabs(camp),
    );
    expect(m.patrols).toHaveLength(1);
    const p = m.patrols[0]!;
    expect(p).toMatchObject({ id: 'camp-a/round', loop: false, repeatFrom: 1 });
    // Local +x turns to −z at yaw 90°, and +z to +x.
    expect(p.points[0]!.x).toBeCloseTo(10);
    expect(p.points[0]!.y).toBe(1);
    expect(p.points[0]!.z).toBeCloseTo(-1);
    expect(p.points[1]!.x).toBeCloseTo(12);
    // A plain position is walked through; a stop waits 3 s unless it says otherwise.
    expect(p.points.map((q) => [q.wait, q.radius])).toEqual([
      [0, 0],
      [3, 2],
      [0, 0],
    ]);
    expect(m.markers[0]).toMatchObject({
      type: 'enemySpawn',
      id: 'camp-a/guard',
      patrol: 'camp-a/round',
    });
  });

  it('needs at least two points to repeat', () => {
    const patrol = {
      type: 'patrol',
      id: 'p',
      points: [
        [0, 0, 0],
        [1, 0, 0],
        [2, 0, 0],
      ],
      repeatFrom: 2,
    };
    expect(() => loadContent(MAP_FORMAT, { ...map([]), nodes: [patrol] }, 'test.json')).toThrow(
      /repeatFrom/,
    );
  });

  it('places map labels as markers in world space and keeps the floors (2026-11-09)', () => {
    const file = loadContent(
      MAP_FORMAT,
      {
        ...map([
          {
            type: 'group',
            pos: [10, 6, 0],
            nodes: [{ type: 'mapLabel', id: 'tech', pos: [1, 0, 2], text: 'Tech store' }],
          },
          { type: 'mapLabel', pos: [0, 0, 0], text: 'Warehouse', size: 'area' },
        ]),
        floors: [
          { name: 'Ground', y: 0 },
          { name: 'Upper', y: 6 },
        ],
      },
      'test.json',
    );
    const compiled = compileMap(file, prefabs());
    const labels = compiled.markers.filter((m) => m.type === 'mapLabel');
    expect(labels).toMatchObject([
      { text: 'Tech store', x: 11, y: 6, z: 2 },
      { text: 'Warehouse', size: 'area', x: 0, y: 0, z: 0 },
    ]);
    expect(compiled.floors).toEqual([
      { name: 'Ground', y: 0 },
      { name: 'Upper', y: 6 },
    ]);
  });

  it('wants floors lowest first and labels with words', () => {
    const floors = [
      { name: 'Upper', y: 6 },
      { name: 'Ground', y: 0 },
    ];
    expect(() => loadContent(MAP_FORMAT, { ...map([]), floors }, 'test.json')).toThrow(
      /lowest first/,
    );
    const nodes = [{ type: 'mapLabel', pos: [0, 0, 0], text: '' }];
    expect(() => loadContent(MAP_FORMAT, { ...map([]), nodes }, 'test.json')).toThrow();
  });

  it("puts a grouped copy's loot spawns in its group, the copy as one unit", () => {
    const shelf: PrefabFile = {
      ...crate,
      id: 'shelf',
      nodes: [
        ...crate.nodes,
        { type: 'lootSpawn', id: 'a', pos: [0, 1, 0], lootTable: 'household' },
        { type: 'lootSpawn', id: 'b', pos: [0, 2, 0], lootTable: 'household', oneOf: 'own' },
      ],
    };
    const m = compileMap(
      map([
        { type: 'prefab', id: 's1', prefab: 'shelf', pos: [0, 0, 0], lootGroup: 'shelves' },
        { type: 'prefab', id: 's2', prefab: 'shelf', pos: [5, 0, 0] },
      ]),
      prefabs(shelf),
    );
    const spots = m.markers.filter((k) => k.type === 'lootSpawn');
    expect(spots.map((k) => [k.id, k.oneOf, k.unit])).toEqual([
      ['s1/a', 'shelves', 's1'],
      ['s1/b', 'shelves', 's1'],
      ['s2/a', undefined, undefined],
      ['s2/b', 'own', undefined],
    ]);
  });

  it('takes a loot spawn with a mix, but not with a table and a mix, or an each', () => {
    const spot = (extra: object) =>
      map([{ type: 'lootSpawn', pos: [0, 0, 0], ...extra } as MapNode]);
    const load = (extra: object) => () => loadContent(MAP_FORMAT, spot(extra), 'test.json');
    expect(load({ mix: { tables: { household: 1 }, empty: 1 } })).not.toThrow();
    expect(load({})).toThrow();
    expect(load({ lootTable: 'household', mix: { tables: { household: 1 } } })).toThrow();
    expect(load({ mix: { tables: { household: 1 }, each: true } })).toThrow();
  });

  it("rejects a spawn whose patrol isn't beside it", () => {
    expect(() =>
      compileMap(
        map([{ type: 'enemySpawn', pos: [0, 0, 0], enemy: 'scav', patrol: 'nowhere' }]),
        prefabs(),
      ),
    ).toThrow(/no patrol "nowhere"/);
  });

  it('moves and turns what a group holds, without adding to its ids', () => {
    const m = compileMap(
      map([
        { type: 'playerSpawn', pos: [0, 0, 0] },
        {
          type: 'group',
          name: 'Yard',
          pos: [10, 1, 0],
          yaw: 90,
          nodes: [
            { type: 'box', pos: [1, 0, 0], size: [1, 1, 1], color: '#ffffff' },
            { type: 'questMarker', id: 'radio', pos: [0, 0, 2] },
            {
              type: 'group',
              pos: [0, 0, 0],
              nodes: [
                { type: 'playerSpawn', pos: [0, 0, 0] },
                { type: 'prefab', id: 'shed', prefab: 'crate', pos: [0, 0, 0], yaw: 90 },
              ],
            },
          ],
        },
      ]),
      prefabs({
        ...crate,
        nodes: [
          ...crate.nodes,
          { type: 'lootSpawn', id: 'top', pos: [0, 1, 0], lootTable: 'household' },
        ],
      }),
    );
    expect(m.markers.map((k) => k.id)).toEqual(['#0', 'radio', '#1.2.0', 'shed/top']);
    const radio = m.markers[1]!;
    // Local +z turns to +x at yaw 90°.
    expect([radio.x, radio.y, radio.z].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([12, 1, 0]);
    expect(radio.yaw).toBeCloseTo(Math.PI / 2);
    const box = m.world.boxes[0]!;
    expect([box.x, box.z].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([10, -1]);
    // The prefab turns by both: its +x box ends up at +x.
    const shed = m.world.boxes[1]!;
    expect(shed.x).toBeCloseTo(9);
    expect(shed.yaw).toBeCloseTo(Math.PI);
  });

  it('keeps ids unique across groups', () => {
    const nodes: MapNode[] = [
      { type: 'questMarker', id: 'radio', pos: [0, 0, 0] },
      {
        type: 'group',
        pos: [0, 0, 0],
        nodes: [{ type: 'questMarker', id: 'radio', pos: [1, 0, 0] }],
      },
    ];
    expect(() => loadContent(MAP_FORMAT, { ...map([]), nodes }, 'test.json')).toThrow(
      /nodes\.1\.nodes\.0\.id.*duplicate id "radio"|duplicate id "radio"/,
    );
  });

  it('makes a group a loot container of its solids, measured in its own yaw', () => {
    const m = compileMap(
      map([
        { type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color: '#ffffff' },
        {
          type: 'group',
          pos: [10, 0, 0],
          yaw: 90,
          loot: { container: 'desk', lootTable: 'household' },
          nodes: [
            // A desk 2 m wide (x) and 1 m deep: a top and a leg, off the group's middle.
            { type: 'box', pos: [1, 0.7, 0], size: [2, 0.1, 1], color: '#ffffff' },
            { type: 'box', pos: [0.1, 0, 0], size: [0.2, 0.7, 0.2], color: '#ffffff' },
            { type: 'box', pos: [5, 0, 0], size: [1, 1, 1], color: '#ffffff', collide: false },
          ],
        },
      ]),
      prefabs(),
    );
    const desk = m.markers.find((k) => k.type === 'lootContainer')!;
    expect(desk).toMatchObject({ id: '#1', container: 'desk', lootTable: 'household', y: 0 });
    expect(desk.solids).toEqual([1, 2]);
    expect(desk.hx).toBeCloseTo(1);
    expect(desk.hz).toBeCloseTo(0.5);
    expect(desk.yaw).toBeCloseTo(Math.PI / 2);
    // Its middle is local (1, 0), which turns to −z at yaw 90°.
    expect(desk.x).toBeCloseTo(10);
    expect(desk.z).toBeCloseTo(-1);
  });

  it('rejects a loot container with nothing to aim at, or one inside another', () => {
    const loot = { container: 'desk', lootTable: 'household' };
    const ghost: MapNode = {
      type: 'box',
      pos: [0, 0, 0],
      size: [1, 1, 1],
      color: '#ffffff',
      collide: false,
      loot,
    };
    expect(() => compileMap(map([ghost]), prefabs())).toThrow(/needs something that collides/);
    const nested: MapNode = {
      type: 'group',
      pos: [0, 0, 0],
      loot,
      nodes: [
        { type: 'box', id: 'drawer', pos: [0, 0, 0], size: [1, 1, 1], color: '#fff000', loot },
      ],
    };
    expect(() => compileMap(map([nested]), prefabs())).toThrow(/can't hold another \(drawer\)/);
  });

  it("gives a placed prefab's one container the placement's loot (2026-11-17)", () => {
    const chest: PrefabFile = {
      formatVersion: 3,
      id: 'chest',
      nodes: [
        {
          type: 'group',
          pos: [0, 0, 0],
          loot: { container: 'tool-cabinet' },
          nodes: [{ type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color: '#ff0000' }],
        },
      ],
    };
    const placed = (loot?: Extract<MapNode, { type: 'prefab' }>['loot']): MapNode =>
      ({ type: 'prefab', prefab: 'chest', pos: [5, 0, 0], ...(loot ? { loot } : {}) }) as MapNode;
    const of = (n: MapNode) =>
      compileMap(map([n]), prefabs(chest)).markers.filter((k) => k.type === 'lootContainer');
    // left alone, it's the prefab's own
    expect(of(placed())).toMatchObject([{ container: 'tool-cabinet' }]);
    expect(of(placed())[0]).not.toHaveProperty('lootTable');
    // given loot, still one container, rolling the placement's
    const mix = { tables: { 'machine-parts': 1 } };
    expect(of(placed({ container: 'tool-cabinet', mix }))).toMatchObject([
      { container: 'tool-cabinet', mix },
    ]);
    expect(of(placed({ container: 'footlocker', lootTable: 'household' }))).toMatchObject([
      { container: 'footlocker', lootTable: 'household' },
    ]);
  });

  it("gives each of a placed prefab's containers of one kind the placement's loot", () => {
    const drawer = (y: number) => ({
      type: 'group' as const,
      pos: [0, y, 0] as [number, number, number],
      loot: { container: 'filing-drawer' },
      nodes: [
        {
          type: 'box' as const,
          pos: [0, 0, 0] as [number, number, number],
          size: [1, 0.4, 1] as [number, number, number],
          color: '#ff0000',
        },
      ],
    });
    const cabinet: PrefabFile = {
      formatVersion: 3,
      id: 'cabinet',
      nodes: [drawer(0), drawer(0.5)],
    };
    const mix = { blend: 'records-cabinet' };
    const held = compileMap(
      map([
        {
          type: 'prefab',
          prefab: 'cabinet',
          pos: [5, 0, 0],
          loot: { container: 'filing-drawer', mix },
        } as MapNode,
      ]),
      prefabs(cabinet),
    ).markers.filter((k) => k.type === 'lootContainer');
    expect(held).toMatchObject([
      { container: 'filing-drawer', mix },
      { container: 'filing-drawer', mix },
    ]);
  });

  it("gives a placed prefab's own loose spots the placement's spotLoot, keys aside", () => {
    const desk: PrefabFile = {
      formatVersion: 3,
      id: 'desk',
      nodes: [
        { type: 'box', pos: [0, 0, 0], size: [1, 0.75, 1], color: '#ff0000' },
        { type: 'lootSpawn', id: 'top', pos: [0, 0.75, 0], mix: { tables: { documents: 1 } } },
        { type: 'lootSpawn', id: 'side', pos: [0.3, 0.75, 0], lootTable: 'household', chance: 0.5 },
        { type: 'lootSpawn', id: 'key', pos: [-0.3, 0.75, 0], lootTable: 'some-key', oneOf: 'k' },
      ],
    };
    const placed = (extra: object): MapNode =>
      ({ type: 'prefab', prefab: 'desk', id: 'd', pos: [5, 0, 0], ...extra }) as MapNode;
    const spots = (n: MapNode) =>
      compileMap(map([n]), prefabs(desk)).markers.filter((k) => k.type === 'lootSpawn');
    // left alone, the prefab's own
    expect(spots(placed({}))).toMatchObject([
      { id: 'd/top', mix: { tables: { documents: 1 } } },
      { id: 'd/side', lootTable: 'household', chance: 0.5 },
      { id: 'd/key', lootTable: 'some-key' },
    ]);
    // a table: every spot but the key's rolls it, keeping its chance
    const byTable = spots(placed({ spotLoot: 'contraband' }));
    expect(byTable).toMatchObject([
      { id: 'd/top', lootTable: 'contraband' },
      { id: 'd/side', lootTable: 'contraband', chance: 0.5 },
      { id: 'd/key', lootTable: 'some-key' },
    ]);
    expect(byTable[0]).not.toHaveProperty('mix');
    // a mix the same way
    const mix = { tables: { weapons: 1, ammo: 1 } };
    const byMix = spots(placed({ spotLoot: mix }));
    expect(byMix).toMatchObject([{ mix }, { mix }, { lootTable: 'some-key' }]);
    expect(byMix[1]).not.toHaveProperty('lootTable');
    // a copy with nothing to take it is a mistake
    const crate: PrefabFile = {
      formatVersion: 3,
      id: 'crate',
      nodes: [{ type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color: '#ff0000' }],
    };
    expect(() =>
      compileMap(
        map([
          { type: 'prefab', prefab: 'crate', pos: [0, 0, 0], spotLoot: 'household' } as MapNode,
        ]),
        prefabs(crate),
      ),
    ).toThrow(/no loose spot/);
  });

  it("keeps a prefab's kept spot through the placement's spotLoot and lootGroup", () => {
    const counter: PrefabFile = {
      formatVersion: 3,
      id: 'counter',
      nodes: [
        { type: 'box', pos: [0, 0, 0], size: [2, 1, 0.6], color: '#ff0000' },
        { type: 'lootSpawn', id: 'loose', pos: [-0.5, 1, 0], lootTable: 'documents' },
        {
          type: 'lootSpawn',
          id: 'key',
          pos: [0.5, 1, 0],
          lootTable: 'keys',
          chance: 0.06,
          keep: true,
        },
      ],
    };
    const spots = (extra: object) =>
      compileMap(
        map([{ type: 'prefab', prefab: 'counter', id: 'c', pos: [0, 0, 0], ...extra } as MapNode]),
        prefabs(counter),
      ).markers.filter((k) => k.type === 'lootSpawn');
    expect(spots({ spotLoot: 'contraband' })).toMatchObject([
      { id: 'c/loose', lootTable: 'contraband' },
      { id: 'c/key', lootTable: 'keys', chance: 0.06 },
    ]);
    const grouped = spots({ lootGroup: 'desks' });
    expect(grouped[0]).toMatchObject({ oneOf: 'desks' });
    expect(grouped[1]).not.toHaveProperty('oneOf');
  });

  it('loads format 2 maps unchanged', () => {
    const m = loadContent(MAP_FORMAT, { ...map([]), formatVersion: 2 }, 'test.json');
    expect(m.formatVersion).toBe(MAP_FORMAT_VERSION);
  });

  it('turns format 3’s circle extraction markers into extraction zones, groups and all', () => {
    const old = {
      ...map([
        {
          type: 'extraction',
          id: 'dock',
          pos: [10, 0, 0],
          name: 'Dock',
          radius: 2,
        } as unknown as MapNode,
        {
          type: 'group',
          pos: [0, 5, 0],
          yaw: 90,
          nodes: [
            { type: 'extraction', id: 'roof', pos: [4, 0, 0], name: 'Roof', radius: 1 },
          ] as unknown as MapNode[],
        },
      ]),
      formatVersion: 3,
    };
    const m = loadContent(MAP_FORMAT, old, 'test.json');
    expect(m.formatVersion).toBe(MAP_FORMAT_VERSION);
    // The markers are gone; the group stays, empty.
    expect(m.nodes).toEqual([{ type: 'group', pos: [0, 5, 0], yaw: 90, nodes: [] }]);
    const [dock, roof] = m.zones;
    expect(dock).toMatchObject({ id: 'dock', name: 'Dock', extraction: { y: 0 } });
    expect(dock!.points).toHaveLength(8);
    expect(dock!.points[0]).toEqual([12, 0]);
    // In the group turned 90°: (4, 0) lands at (0, -4), on the group's floor 5 m up.
    expect(roof).toMatchObject({ id: 'roof', extraction: { y: 5 } });
    expect(roof!.points[0]![0]).toBeCloseTo(1);
    expect(roof!.points[0]![1]).toBeCloseTo(-4);
  });
});

describe('concrete bases', () => {
  const shed: PrefabFile = {
    formatVersion: 3,
    id: 'shed',
    colors: { base: '#777777' },
    building: { size: [4, 2], center: [1, 0], color: 'base' },
    nodes: [{ type: 'box', pos: [1, 0, 0], size: [4, 0.2, 2], color: '#ffffff' }],
  };
  /** Ground falling 1 m every 4 m along +x, through 0 at x = 0. */
  const slope = (): MapFile => {
    const m = map([]);
    m.terrain.heights = m.terrain.heights.map(() =>
      Array.from({ length: 11 }, (_, i) => -(i * 4 - 20) / 4),
    );
    return m;
  };

  it('fills under a building down into the lowest ground under its footprint', () => {
    const m = slope();
    m.nodes = [{ type: 'prefab', id: 'shed', prefab: 'shed', pos: [0, 1, 0] }];
    const c = compileMap(m, prefabs(shed));
    expect(c.buildings).toEqual([
      expect.objectContaining({ id: 'shed', prefab: 'shed', x: 1, y: 1, z: 0, hx: 2, hz: 1 }),
    ]);
    // The footprint runs from x = −1 (ground 0.25) to x = 3 (ground −0.75).
    const base = c.shapes.find((s) => s.color === 0x777777)!;
    expect(base).toMatchObject({ kind: 'box', x: 1, z: 0, hx: 2, hz: 1 });
    if (base.kind !== 'box') throw new Error();
    expect(base.y + base.hy).toBeCloseTo(1);
    expect(base.y - base.hy).toBeCloseTo(-0.75 - 0.3);
    expect(c.world.boxes).toContainEqual(expect.objectContaining({ x: 1, hy: base.hy }));
  });

  it('turns with the building and leaves none where the ground is all above the floor', () => {
    const m = slope();
    m.nodes = [
      { type: 'prefab', prefab: 'shed', pos: [0, 1, 0], yaw: 90 },
      { type: 'prefab', prefab: 'shed', pos: [-10, 0, 0] },
    ];
    const c = compileMap(m, prefabs(shed));
    // Turned 90°, the footprint's middle is at z = −1 and it spans x −1 to 1.
    expect(c.buildings[0]).toMatchObject({ z: -1 });
    expect(c.buildings[0]!.x).toBeCloseTo(0);
    const bases = c.shapes.filter((s) => s.color === 0x777777);
    expect(bases).toHaveLength(1);
    if (bases[0]!.kind !== 'box') throw new Error();
    expect(bases[0]!.y - bases[0]!.hy).toBeCloseTo(-0.25 - 0.3);
  });

  it('leaves bases out of compileNodes, which has no terrain', () => {
    const out = compileNodes([{ type: 'prefab', prefab: 'shed', pos: [0, 5, 0] }], prefabs(shed));
    expect(out.shapes).toHaveLength(1);
    expect(out.buildings).toHaveLength(1);
  });
});

describe('compileNodes', () => {
  it("compiles nodes on their own with the scope's colors, instanced prefabs flattened", () => {
    const out = compileNodes(
      [
        { type: 'prefab', prefab: 'tree', pos: [5, 0, 0] },
        { type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color: 'concrete' },
        { type: 'questMarker', id: 'dock', pos: [0, 0, 0] },
      ],
      prefabs({ ...crate, id: 'tree', instanced: true }),
      { concrete: '#b5b0a6' },
    );
    expect(out.shapes.map((s) => [s.x, s.color])).toEqual([
      [6, 0x8a5a33],
      [0, 0xb5b0a6],
    ]);
    expect(out.markers).toHaveLength(1);
  });

  it('builds a wall node from its openings: the wall between, sills, lintels and glass', () => {
    const wall: MapNode = {
      type: 'wall',
      pos: [2, 0, 3],
      yaw: 90,
      size: [6, 2.5, 0.2],
      color: '#ffffff',
      openings: [
        { along: 1.5, width: 1, bottom: 0.9, top: 2, glass: '#a8d4e0' },
        { along: -1.5, width: 1, bottom: 0, top: 2.5 },
      ],
    };
    const out = compileNodes([wall], new Map());
    // Left end, nothing under or over the full-height gap, the middle, sill, lintel, right end.
    expect(out.boxes).toHaveLength(5);
    // Its length runs along local x, turned 90° to world −z.
    const sill = out.boxes.find((b) => b.hy === 0.45)!;
    expect(sill.x).toBeCloseTo(2);
    expect(sill.z).toBeCloseTo(1.5);
    expect(sill).toMatchObject({ hx: 0.5, hz: 0.1 });
    expect(out.glass).toHaveLength(1);
    expect(out.glass[0]!.y).toBeCloseTo(0.9);
    expect(out.glass[0]!.z).toBeCloseTo(1.5);
    expect(out.glass[0]).toMatchObject({ width: 1, thickness: 0.02, color: 0xa8d4e0 });
    expect(out.glass[0]!.height).toBeCloseTo(1.1);

    const overlapping = {
      ...wall,
      openings: [...wall.openings, { along: 1, width: 1, bottom: 0.9, top: 2 }],
    };
    expect(() => compileNodes([overlapping], new Map())).toThrow('overlap');
    const past = { ...wall, openings: [{ along: 2.8, width: 1, bottom: 0.9, top: 2 }] };
    expect(() => compileNodes([past], new Map())).toThrow('past the end');
  });
});

describe("the map's hand-marked AI spots (AI-32b)", () => {
  it('compiles aiSpot markers into the world, a group moving them, a radius defaulting to none', () => {
    const m = compileMap(
      map([
        { type: 'playerSpawn', pos: [0, 0, 0] },
        { type: 'aiSpot', id: 'perch', pos: [4, 0, 2], kind: 'forbid', radius: 3 },
        {
          type: 'group',
          name: 'Yard',
          pos: [10, 0, 0],
          nodes: [{ type: 'aiSpot', id: 'corner', pos: [1, 0, 1], kind: 'hold' }],
        },
      ]),
      prefabs(),
    );
    expect(m.world.spots).toEqual([
      { x: 4, y: 0, z: 2, kind: 'forbid', radius: 3 },
      { x: 11, y: 0, z: 1, kind: 'hold', radius: 0 },
    ]);
  });
});
