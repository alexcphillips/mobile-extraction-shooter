import type {
  BoxDef,
  DoorDef,
  GlassDef,
  LadderDef,
  RampDef,
  WaterDef,
  WorldDef,
  SwitchDef,
} from '../world/collision-world';
import { HeightGrid, holeFlags } from '../world/terrain';
import { gradeRoads, markStrip, roadEnds, roadLifts, roadStrip, ROAD } from '../world/roads';
import { ContentError } from './format';
import { loftRing } from './hull';
import { wallPieces } from './walls';
import { DEFAULT_CLIFF_COLOR } from './schema';
import type {
  DarkRoom,
  LightArea,
  LootRef,
  MapFile,
  MapLight,
  MapNode,
  MapZone,
  PrefabFile,
} from './schema';
import { hypot } from '../math';

/*
 * Flattens a map and the prefabs it places into plain data: the collision WorldDef for
 * the simulation, plus shapes, doors and markers in world space for the renderer and the
 * raid. Angles come out in radians and colors as 0xrrggbb numbers.
 */

/** A shape to draw, centered on (x, y, z), rotated yaw then pitch then roll ('YXZ'). */
interface ShapeBase {
  /** Drawn at its own color, never shaded: a lamp's face. */
  glow?: true;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  color: number;
}

export type Shape =
  /**
   * Map boxes may have a bulge (how far each face's middle is pushed out, −x +x −y +y −z +z)
   * and a top face of another size (top) moved over (lean).
   */
  | (ShapeBase & {
      kind: 'box';
      hx: number;
      hy: number;
      hz: number;
      bulge?: readonly [number, number, number, number, number, number];
      /** Half the top face's width and depth, when not hx and hz. */
      top?: readonly [number, number];
      /** The top face's middle moved along x and z. */
      lean?: readonly [number, number];
    })
  | (ShapeBase & { kind: 'cylinder'; radius: number; radiusTop: number; hy: number; sides: number })
  /** The convex hull of points about (x, y, z), turned: maps' hull nodes and item models' hulls. */
  | (ShapeBase & { kind: 'hull'; points: readonly (readonly [number, number, number])[] })
  /** Rises from y − hy at local −z to y + hy at local +z. */
  | (ShapeBase & { kind: 'wedge'; hx: number; hy: number; hz: number })
  /** Item models only: a box with rounded upright edges (see models.ts → slab). */
  | (ShapeBase & {
      kind: 'slab';
      hx: number;
      hy: number;
      hz: number;
      /** Back left, back right, front right, front left (−z is the back). */
      corners: readonly [number, number, number, number];
      segments: number;
    });

/**
 * What item models are drawn from (CH-3a, 2026-11-13): map shapes, plus lofts (rings up
 * the part's y, [y, w, d, dx?, dz?]; models.ts → loft) and panels, which maps never have.
 */
export type ModelShape =
  | Shape
  | (ShapeBase & { kind: 'loft'; rings: readonly (readonly number[])[]; sides: number })
  /** A flat face up its own +y through [x, z] corners in order (models.ts → panel). */
  | (ShapeBase & { kind: 'panel'; points: readonly (readonly [number, number])[] });

/**
 * A shape's half sizes along its own axes, about its pos: what a box of it would be. For
 * bounds (a loft's or hull's is the box round its points).
 */
export function shapeExtent(s: ModelShape): [number, number, number] {
  if (s.kind === 'cylinder') {
    const r = Math.max(s.radius, s.radiusTop);
    return [r, s.hy, r];
  }
  if (s.kind === 'panel') {
    const out: [number, number, number] = [0, 0, 0];
    for (const [x, z] of s.points) {
      out[0] = Math.max(out[0], Math.abs(x));
      out[2] = Math.max(out[2], Math.abs(z));
    }
    return out;
  }
  if (s.kind === 'loft' || s.kind === 'hull') {
    const pts =
      s.kind === 'hull' ? s.points : s.rings.flatMap((r) => loftRing(r, s.sides) as number[][]);
    const out: [number, number, number] = [0, 0, 0];
    for (const p of pts) for (let k = 0; k < 3; k++) out[k] = Math.max(out[k]!, Math.abs(p[k]!));
    return out;
  }
  return [s.hx, s.hy, s.hz];
}

/**
 * A hull as the box round its points, turned as it is (other shapes as they are): for what
 * only needs a shape's bounds, such as outlines, footprints and silhouettes. The box's
 * middle moves with yaw; a tilted hull's middle is taken as untilted, near enough for bounds.
 */
export function boundsShape(s: Shape): Exclude<Shape, { kind: 'hull' }> {
  if (s.kind !== 'hull') return s;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of s.points)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k]!, p[k]!);
      hi[k] = Math.max(hi[k]!, p[k]!);
    }
  const [mx, my, mz] = [0, 1, 2].map((k) => (hi[k]! + lo[k]!) / 2) as [number, number, number];
  const c = Math.cos(s.yaw);
  const sn = Math.sin(s.yaw);
  return {
    kind: 'box',
    x: s.x + mx * c + mz * sn,
    y: s.y + my,
    z: s.z - mx * sn + mz * c,
    yaw: s.yaw,
    pitch: s.pitch,
    roll: s.roll,
    color: s.color,
    hx: (hi[0]! - lo[0]!) / 2,
    hy: (hi[1]! - lo[1]!) / 2,
    hz: (hi[2]! - lo[2]!) / 2,
  };
}

/** A shape in a frame scaled by k about its origin (an instanced copy's scale). */
export function scaledShape(s: Shape, k: number): Shape {
  if (k === 1) return s;
  const at = { x: s.x * k, y: s.y * k, z: s.z * k };
  switch (s.kind) {
    case 'cylinder':
      return { ...s, ...at, radius: s.radius * k, radiusTop: s.radiusTop * k, hy: s.hy * k };
    case 'hull':
      return { ...s, ...at, points: s.points.map(([x, y, z]) => [x * k, y * k, z * k] as const) };
    case 'box':
      return {
        ...s,
        ...at,
        hx: s.hx * k,
        hy: s.hy * k,
        hz: s.hz * k,
        ...(s.bulge && { bulge: s.bulge.map((b) => b * k) as unknown as typeof s.bulge }),
        ...(s.top && { top: [s.top[0] * k, s.top[1] * k] as const }),
        ...(s.lean && { lean: [s.lean[0] * k, s.lean[1] * k] as const }),
      };
    default:
      return { ...s, ...at, hx: s.hx * k, hy: s.hy * k, hz: s.hz * k };
  }
}

/** Copies of one instanced prefab with one set of colors, drawn as one instanced mesh. */
export interface InstancedGroup {
  prefab: string;
  /** In the prefab's own frame. */
  shapes: Shape[];
  /** Where each copy stands; yaw in radians; scale, when not 1, its size as a share of its own. */
  placements: { x: number; y: number; z: number; yaw: number; scale?: number }[];
}

/** A door, in the same order as world.doors (the sim's door indices). */
export interface CompiledDoor extends DoorDef {
  id: string;
  color: number;
  /** What the use button calls it, if not a door. */
  name?: string;
  /** Drawn as these shapes, in the door's frame, instead of a door (a couch). */
  look?: Shape[];
  /** A look that's drawn rolling up as a switch opens it. */
  rollUp?: boolean;
  /** Drawn without doorknobs. */
  noKnob?: boolean;
  /** A restroom's vacant sign on its faces. */
  vacancy?: boolean;
  /** A light showing a switch's progress, in the door's frame: pos is the middle of its base. */
  lamp?: { pos: readonly [number, number, number]; size: readonly [number, number, number] };
}

/**
 * A prefab drawn on its own and moved over a door's timer (a lift's cab): at (x, y, z), turned
 * by yaw, it ends up `travel` away, in world axes. Drawn only.
 */
export interface CompiledMover {
  id: string;
  /** The door's index in world.doors. */
  door: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  travel: readonly [number, number, number];
  shapes: Shape[];
}

/** A body of water in world space: what collides, and how it's drawn. */
export interface CompiledWater extends WaterDef {
  color: number;
  opacity: number;
}

/** How thick a lamp's glowing panel is drawn. */
const LAMP_THICKNESS = 0.02;

/** A pane of glass, in the same order as world.glass (the sim's glass indices). */
export interface CompiledGlass extends GlassDef {
  id: string;
  color: number;
}

/** A ceiling light's underside: its middle, turn and half sizes, shining down. */
export interface CompiledLamp {
  x: number;
  y: number;
  z: number;
  yaw: number;
  hx: number;
  hz: number;
  strength: number;
}

/**
 * A building's footprint (session 16), from its prefab's `building`: a rectangle centered on
 * (x, z) and turned by yaw, with its floor at y.
 */
export interface CompiledBuilding {
  /** The placement's path id, like a marker's. */
  id: string;
  prefab: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hx: number;
  hz: number;
  /** The color of its concrete base. */
  color: number;
}

type MarkerNode = Extract<
  MapNode,
  {
    type:
      | 'playerSpawn'
      | 'enemySpawn'
      | 'lootContainer'
      | 'lootSpawn'
      | 'questMarker'
      | 'poi'
      | 'aiSpot'
      | 'mapLabel';
  }
>;
const MARKER_TYPES = new Set<string>([
  'playerSpawn',
  'enemySpawn',
  'lootContainer',
  'lootSpawn',
  'questMarker',
  'poi',
  'aiSpot',
  'mapLabel',
]);

/** A point on a patrol in world space. Points to walk through have wait 0 and radius 0. */
export interface CompiledPatrolPoint {
  x: number;
  y: number;
  z: number;
  wait: number;
  radius: number;
}

/** A patrol route in world space. */
export interface CompiledPatrol {
  /** A path id, like a marker's. */
  id: string;
  points: CompiledPatrolPoint[];
  /** The points before this are the way in, walked once. */
  repeatFrom: number;
  loop: boolean;
}

type Placed<T> = T extends unknown
  ? Omit<T, 'id' | 'pos' | 'yaw'> & { id: string; x: number; y: number; z: number; yaw: number }
  : never;

/**
 * A gameplay marker in world space. Its id is the path of ids from the map down, joined
 * by "/"; a node without an id is "#" and its index. An enemy spawn's patrol is the
 * patrol's path id too. A loot container made of geometry (a node's `loot`) comes out as a
 * lootContainer marker too, at the middle of the base of its solids, with its footprint.
 */
export type CompiledMarker = Placed<MarkerNode> & {
  /** A container made of geometry: its solids, as indices into world.boxes. */
  solids?: number[];
  /** A container made of geometry: its footprint's half-width and half-depth, in its yaw. */
  hx?: number;
  hz?: number;
  /**
   * A loot spawn in a placed prefab with a `lootGroup` (its `oneOf` is then that name): the
   * copy's path id, so the group picks the copy as one, with all its spots.
   */
  unit?: string;
  /** A loot spawn with its own yaw: its item faces that way (GroundItem.placed). */
  placed?: true;
  /**
   * A container that's one option of a placed prefab's `oneOf`: the copy's path id, this
   * option's weight, and the weight of nothing there. It has no solids.
   */
  rolled?: { of: string; weight: number; empty: number };
};

/**
 * A container with a searched look, by its container id: which of its two looks shows is
 * drawn by itself, not merged. `closed` are the same objects as in CompiledMap.shapes, which
 * keeps them so that everything else reading it (the map tab, the editor) gets the closed look.
 */
export interface SearchedLook {
  id: string;
  closed: Shape[];
  searched: Shape[];
  /**
   * An option of a placed prefab's `oneOf`: drawn only in a raid that rolled it. Neither of
   * its looks is in CompiledMap.shapes.
   */
  rolled?: true;
}

/** A road's strip: each centerline sample's left and right edge, x y z each (world/roads.ts). */
export interface CompiledRoad {
  id: string;
  color: number;
  strip: number[];
}

/** A terrain's ground colors by cell: `cells[j * cols + i]` indexes `colors`. */
export interface TerrainPaint {
  colors: number[];
  cells: Uint8Array;
  /** Fade paint into paint across cells (the map's `terrain.ground.blend`). */
  blend?: boolean;
}

/** A map file's `terrain.ground` as the renderer reads it; undefined if it has none. */
export function terrainPaint(
  ground:
    | { colors: readonly string[]; cells: readonly string[]; blend?: boolean | undefined }
    | undefined,
): TerrainPaint | undefined {
  if (!ground) return undefined;
  const cols = ground.cells[0]?.length ?? 0;
  const cells = new Uint8Array(ground.cells.length * cols);
  ground.cells.forEach((row, j) => {
    for (let i = 0; i < cols; i++) cells[j * cols + i] = parseInt(row[i]!, 36);
  });
  return { colors: ground.colors.map(hex), cells, ...(ground.blend && { blend: true }) };
}

export interface CompiledMap {
  id: string;
  name: string;
  /** `light` as in the map's file; the client's default when left out. */
  environment: {
    sky: number;
    fogNear: number;
    fogFar: number;
    light?: MapLight | undefined;
    lightAreas?: LightArea[] | undefined;
    darkRooms?: DarkRoom[] | undefined;
  };
  terrainColor: number;
  /** The ground too steep to walk. */
  cliffColor: number;
  /** The ground painted by cell (terrainPaint), if the map paints it. */
  terrainPaint?: TerrainPaint | undefined;
  /** How strongly the terrain's slopes shade (the map's `terrain.relief`, 1 if unset). */
  terrainRelief: number;
  /** Bodies of water, the map's own (MapFile.water) first; the same as world.water. */
  water: CompiledWater[];
  world: WorldDef;
  /** Everything static that isn't instanced, merged by chunk when drawn. */
  shapes: Shape[];
  /**
   * The landmarks' shapes again (instanced prefabs flattened), drawn past the fog as one
   * flat silhouette (MT-1). They're in shapes or instanced as well.
   */
  landmarks: Shape[];
  instanced: InstancedGroup[];
  searchedLooks: SearchedLook[];
  doors: CompiledDoor[];
  movers: CompiledMover[];
  glass: CompiledGlass[];
  /** Ceiling lights, for the baked light alone. */
  lamps: CompiledLamp[];
  markers: CompiledMarker[];
  patrols: CompiledPatrol[];
  /** Buildings' footprints; their concrete bases are in shapes and world.boxes. */
  buildings: CompiledBuilding[];
  zones: MapZone[];
  /** Drawn on the ground; the terrain in world is already graded under them. */
  roads: CompiledRoad[];
  /** Marks on the ground (MapFile.marks), strips as a road's. */
  marks: CompiledRoad[];
  /** How many rotating extraction zones a raid opens (MapFile.rotatingExtractions). */
  rotatingExtractions?: number | undefined;
  /** How far enemy spawns keep from player spawns (MapFile.enemyClearance). */
  enemyClearance?: number | undefined;
  /** How far noises carry for the AI there (MapFile.hearingScale); 1 if undefined. */
  hearingScale?: number | undefined;
  /** The share of scav slots in at raid start (MapFile.scavStartShare); a third if undefined. */
  scavStartShare?: number | undefined;
  /** Scavs per wave slot in a raid (MapFile.scavPerSlot); SCAV_WAVES.perSlot if undefined. */
  scavPerSlot?: number | undefined;
  /** The map tab's storeys, lowest first (MapFile.floors); one view from above if undefined. */
  floors?: { name: string; y: number }[] | undefined;
  /** How many of each loot group a raid uses (MapFile.lootGroups); one if not named. */
  lootGroups?: Readonly<Record<string, { pick: number }>> | undefined;
  /** PMC squads at raid start (MapFile.pmcs); none if undefined. */
  pmcs?:
    | {
        enemy?: string | undefined;
        count: [number, number];
        squads?: number | undefined;
      }
    | undefined;
}

export type PrefabLookup = ReadonlyMap<string, PrefabFile>;

const DEG = Math.PI / 180;
const STEP_HEIGHT = 0.25;
/** How thick a stairs' side walls are. */
const STAIR_SIDE = 0.1;
const LADDER_WIDTH = 0.6;
const RUNG_SPACING = 0.3;
const DOOR_THICKNESS = 0.05;
/** How far from a switch's edge your feet can be to use it. */
const SWITCH_REACH = 2;
const GLASS_THICKNESS = 0.02;
const CYLINDER_SIDES = 8;
const WATER_OPACITY = 0.7;
const PATROL_WAIT = 3;
/** Concrete, for a base without a color of its own. */
const BASE_COLOR = 0x9e9b94;
/** How far a base goes into the ground below the lowest point under it. */
const BASE_BURY = 0.3;
/** Rise per meter below which a plane counts as level. */
const FLAT = 1e-6;
/** How much of a tilted wedge's up, or its slope's normal, must still point up. */
const MIN_UP = 0.3;
/** Rise per meter (about 70 degrees) from which a tilted box collides as upright slices. */
const STEEP = 2.75;
/** About how far each slice leans, and the least height of one (more than a step), in meters. */
const SLICE = 0.12;
const SLICE_HEIGHT = 0.6;

/** Where nodes are being placed: a position and a yaw about y. */
interface Frame {
  x: number;
  y: number;
  z: number;
  yaw: number;
  cos: number;
  sin: number;
  /** Inside a tilted prefab or group: the whole turn, yaw included. Otherwise null. */
  tilt: Mat3 | null;
  /** Inside a scaled prefab: its size as a share of its own (1 otherwise). */
  scale: number;
}

/** A mover before doors are numbered. */
type PendingMover = Omit<CompiledMover, 'door'> & { doorName: string };

/** A switch before its rows' doors are numbered. */
interface PendingSwitch extends Omit<SwitchDef, 'rows'> {
  rows: readonly {
    opens: string;
    timer?: number | undefined;
    noise?: string | undefined;
    lasts?: number | undefined;
    openNoise?: string | undefined;
    openFor?: number | undefined;
  }[];
}

/** What a pass collects. A null list is skipped. */
interface Sink {
  shapes: Shape[] | null;
  boxes: BoxDef[] | null;
  ramps: RampDef[] | null;
  ladders: LadderDef[] | null;
  doors: CompiledDoor[] | null;
  /** Null draws a mover where it starts, as part of the map (as the editor shows it). */
  movers: PendingMover[] | null;
  switches: PendingSwitch[] | null;
  glass: CompiledGlass[] | null;
  lamps: CompiledLamp[] | null;
  /** Barbed wire's boxes (TU-2). */
  wires: BoxDef[] | null;
  /** Foliage's sight-only boxes (MT-3). */
  foliage: BoxDef[] | null;
  water: CompiledWater[] | null;
  markers: CompiledMarker[] | null;
  patrols: CompiledPatrol[] | null;
  /** Invisible boxes' solids: world.blockers. */
  invisible: BoxDef[] | null;
  /** Invisible boxes that stop shots: in boxes too; here for the editor to draw see-through. */
  hidden: BoxDef[] | null;
  buildings: CompiledBuilding[] | null;
  /** Instanced prefabs become groups; null flattens them into shapes like any prefab. */
  groups: Map<string, InstancedGroup> | null;
  /** Null leaves containers in their closed look, as the editor draws them. */
  looks: SearchedLook[] | null;
  /** Landmarks' shapes, again; null inside one, so a landmark in a landmark isn't doubled. */
  landmarks: Shape[] | null;
}

/** Collects nothing; given shapes, it collects only those, with instanced prefabs flattened. */
const DRAW_ONLY: Sink = {
  shapes: null,
  boxes: null,
  ramps: null,
  ladders: null,
  doors: null,
  movers: null,
  switches: null,
  glass: null,
  lamps: null,
  wires: null,
  foliage: null,
  water: null,
  markers: null,
  patrols: null,
  invisible: null,
  hidden: null,
  buildings: null,
  groups: null,
  looks: null,
  landmarks: null,
};

type PrefabNode = Extract<MapNode, { type: 'prefab' }>;

type Scope = Readonly<Record<string, number>>;

export function compileMap(map: MapFile, prefabs: PrefabLookup): CompiledMap {
  const source = `map ${map.id}`;
  const heights = map.terrain.heights;
  const boxes: BoxDef[] = [];
  const ramps: RampDef[] = [];
  const ladders: LadderDef[] = [];
  const out: Sink = {
    shapes: [],
    boxes,
    ramps,
    ladders,
    doors: [],
    movers: [],
    switches: [],
    glass: [],
    lamps: [],
    wires: [],
    foliage: [],
    water: [],
    markers: [],
    patrols: [],
    invisible: [],
    hidden: null,
    buildings: [],
    groups: new Map(),
    looks: [],
    landmarks: [],
  };
  const terrain = {
    minX: map.terrain.origin[0],
    minZ: map.terrain.origin[1],
    cellSize: map.terrain.cellSize,
    cols: heights[0]!.length - 1,
    rows: heights.length - 1,
    heights: heights.flat(),
    holes: holeFlags(heights[0]!.length - 1, heights.length - 1, map.terrain.holes),
  };
  // Roads grade the ground under them (RD-1): everything after stands on the graded ground.
  const roadLines = gradeRoads(terrain, terrain.heights, map.roads ?? []);
  // Overlapping roads drawn a step apart, the earlier on top (roadLifts).
  const widths = (map.roads ?? []).map((r) => r.width);
  const lifts = roadLifts(roadLines, widths);
  // Ends that meet another road's end are cut along their shared seam (roadEnds).
  const ends = roadEnds(roadLines, widths, lifts);
  const roads: CompiledRoad[] = (map.roads ?? []).map((r, k) => ({
    id: r.id,
    color: hex(r.color ?? ROAD.color),
    strip: roadStrip(terrain, terrain.heights, roadLines[k]!, r.width, lifts[k], ends[k]),
  }));
  // Marks on the ground, over the roads where they cross them (markStrip).
  const marks: CompiledRoad[] = (map.marks ?? []).map((m, k) => ({
    id: m.id ?? `mark-${k + 1}`,
    color: hex(m.color),
    strip: markStrip(terrain, terrain.heights, m, roadLines, widths, lifts),
  }));
  const scope = slotColors(map.colors ?? {});
  // The map's own water covers the whole terrain.
  if (map.water) {
    const hx = (terrain.cols * terrain.cellSize) / 2;
    const hz = (terrain.rows * terrain.cellSize) / 2;
    out.water!.push({
      x: terrain.minX + hx,
      z: terrain.minZ + hz,
      hx,
      hz,
      yaw: 0,
      level: map.water.level,
      color: hex(map.water.color),
      opacity: map.water.opacity,
    });
  }
  const compiler = new Compiler(source, prefabs, new HeightGrid(terrain));
  compiler.nodes(map.nodes, frame(0, 0, 0, 0), scope, '', [], out);
  const patrols = new Set(out.patrols!.map((p) => p.id));
  for (const m of out.markers!) {
    if (m.type === 'enemySpawn' && m.patrol !== undefined && !patrols.has(m.patrol))
      throw new ContentError(source, `${m.id}: no patrol "${m.patrol}" beside it`);
    if (m.type === 'enemySpawn')
      for (const g of m.guardPatrols ?? [])
        if (!patrols.has(g)) throw new ContentError(source, `${m.id}: no patrol "${g}" beside it`);
    if (
      m.type === 'enemySpawn' &&
      m.ground !== undefined &&
      !map.zones.some((z) => z.id === m.ground)
    )
      throw new ContentError(source, `${m.id}: no zone "${m.ground}" for its ground`);
  }
  const doorIndex = doorFinder(source, out.doors!);
  const switches = out.switches!.map((s) => ({
    ...s,
    rows: s.rows.map((r) => {
      const door = doorIndex(s.id, r.opens);
      const def = out.doors![door]!;
      def.switched = true;
      if (r.openFor !== undefined) {
        def.openFor = r.openFor;
        if (r.openNoise !== undefined) def.shutNoise = r.openNoise;
      }
      const timer = r.timer ?? 0;
      return {
        door,
        timer,
        noise: r.noise,
        lasts: r.lasts ?? timer,
        openNoise: r.openNoise,
      };
    }),
  }));
  const movers = out.movers!.map(({ doorName, ...m }) => ({
    ...m,
    door: doorIndex(m.id, doorName),
  }));

  return {
    id: map.id,
    name: map.name,
    environment: { ...map.environment, sky: hex(map.environment.sky) },
    terrainColor: hex(map.terrain.color),
    cliffColor: hex(map.terrain.cliffColor ?? DEFAULT_CLIFF_COLOR),
    terrainPaint: terrainPaint(map.terrain.ground),
    terrainRelief: map.terrain.relief ?? 1,
    water: out.water!,
    world: {
      terrain,
      boxes,
      ramps,
      ladders,
      doors: out.doors!,
      glass: out.glass!,
      blockers: out.invisible!,
      switches,
      wires: out.wires!,
      water: out.water!,
      foliage: out.foliage!,
      ...(map.environment.darkRooms && { dark: map.environment.darkRooms }),
      spots: out
        .markers!.filter((m) => m.type === 'aiSpot')
        .map((m) => ({ x: m.x, y: m.y, z: m.z, kind: m.kind, radius: m.radius ?? 0 })),
    },
    shapes: out.shapes!,
    landmarks: out.landmarks!,
    instanced: [...out.groups!.values()],
    searchedLooks: out.looks!,
    doors: out.doors!,
    movers,
    glass: out.glass!,
    lamps: out.lamps!,
    markers: out.markers!,
    patrols: out.patrols!,
    buildings: out.buildings!,
    zones: map.zones,
    roads,
    marks,
    rotatingExtractions: map.rotatingExtractions,
    lootGroups: map.lootGroups,
    enemyClearance: map.enemyClearance,
    hearingScale: map.hearingScale,
    scavStartShare: map.scavStartShare,
    scavPerSlot: map.scavPerSlot,
    pmcs: map.pmcs,
    floors: map.floors,
  };
}

/**
 * What compileNodes gives: everything in the nodes' own frame, instanced prefabs flattened.
 * There's no terrain, so no concrete bases (see concreteBase).
 */
export interface CompiledNodes {
  shapes: Shape[];
  boxes: BoxDef[];
  ramps: RampDef[];
  doors: CompiledDoor[];
  glass: CompiledGlass[];
  markers: CompiledMarker[];
  patrols: CompiledPatrol[];
  /** Invisible boxes' solids, which the editor draws see-through (stopsShots ones are in boxes too). */
  invisible: BoxDef[];
  buildings: CompiledBuilding[];
  water: CompiledWater[];
}

/**
 * Compiles some nodes on their own, as the map editor draws them. `colors` are the
 * slots of the map or prefab they're in.
 */
export function compileNodes(
  nodes: readonly MapNode[],
  prefabs: PrefabLookup,
  colors: Readonly<Record<string, string>> = {},
  source = 'editor',
): CompiledNodes {
  const out = {
    shapes: [],
    boxes: [],
    ramps: [],
    doors: [],
    glass: [],
    markers: [],
    patrols: [],
    invisible: [],
    buildings: [],
    water: [],
  };
  new Compiler(source, prefabs, null).nodes(nodes, frame(0, 0, 0, 0), slotColors(colors), '', [], {
    ...out,
    hidden: out.invisible,
    ladders: null,
    lamps: null,
    groups: null,
    looks: null,
    movers: null,
    switches: null,
    wires: null,
    foliage: null,
    landmarks: null,
  });
  return out;
}

/**
 * The concrete base under a building: a box from its floor down into the ground below
 * the lowest point of its footprint, or null if the ground is nowhere below the floor.
 */
export function concreteBase(
  terrain: HeightGrid,
  b: CompiledBuilding,
): Extract<Shape, { kind: 'box' }> | null {
  const { low } = groundUnder(terrain, b);
  if (low >= b.y - 0.005) return null;
  const bottom = low - BASE_BURY;
  const hy = (b.y - bottom) / 2;
  return {
    kind: 'box',
    x: b.x,
    y: bottom + hy,
    z: b.z,
    yaw: b.yaw,
    pitch: 0,
    roll: 0,
    color: b.color,
    hx: b.hx,
    hy,
    hz: b.hz,
  };
}

/**
 * The lowest and highest ground under a footprint, sampled every half meter or less (and
 * on its edges), which is close enough with the base buried a little.
 */
export function groundUnder(
  terrain: HeightGrid,
  b: Pick<CompiledBuilding, 'x' | 'z' | 'yaw' | 'hx' | 'hz'>,
): { low: number; high: number } {
  const step = Math.min(0.5, terrain.cellSize / 2);
  const nx = Math.max(1, Math.ceil((2 * b.hx) / step));
  const nz = Math.max(1, Math.ceil((2 * b.hz) / step));
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i <= nx; i++) {
    const lx = -b.hx + (2 * b.hx * i) / nx;
    for (let j = 0; j <= nz; j++) {
      const lz = -b.hz + (2 * b.hz * j) / nz;
      const h = terrain.heightAt(b.x + lx * c + lz * s, b.z - lx * s + lz * c);
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
  }
  return { low, high };
}

class Compiler {
  constructor(
    private readonly source: string,
    private readonly prefabs: PrefabLookup,
    /** For concrete bases; null leaves them out. */
    private readonly terrain: HeightGrid | null,
  ) {}

  /** `unnamed` comes before the index in a node without an id: "3." inside group #3. */
  nodes(
    nodes: readonly MapNode[],
    f: Frame,
    scope: Scope,
    path: string,
    stack: readonly string[],
    out: Sink,
    unnamed = '',
  ): void {
    nodes.forEach((node, i) => {
      const boxes = out.boxes?.length ?? 0;
      const markers = out.markers?.length ?? 0;
      const shapes = out.shapes?.length ?? 0;
      const look = 'loot' in node ? node.loot?.searched : undefined;
      // Its copies can't be instanced, as each has a look of its own.
      let sink = look ? { ...out, groups: null } : out;
      // A group has no id, so as a container it's "#" and its index.
      const id =
        (path ? `${path}/` : '') + (node.type !== 'group' && node.id ? node.id : `#${unnamed}${i}`);
      // The editor (no looks) draws the copy's own prefab, as any.
      if (node.type === 'prefab' && node.oneOf && out.looks) {
        this.rolled(node, node.oneOf, f, scope, id, stack, out);
        return;
      }
      // A landmark's shapes, again, for its silhouette past the fog; a landmark inside it
      // is already in.
      const landmark = 'landmark' in node && node.landmark && out.landmarks;
      if (landmark) sink = { ...sink, landmarks: null };
      if (node.type === 'group') {
        // A group moves its nodes but adds nothing to their ids.
        const [x, y, z] = place(f, node.pos);
        const g = inner(f, x, y, z, node);
        const more = `${unnamed}${i}.`;
        if (landmark)
          this.nodes(node.nodes, g, scope, path, stack, { ...DRAW_ONLY, shapes: landmark }, more);
        this.nodes(node.nodes, g, scope, path, stack, sink, more);
      } else {
        if (landmark) this.node(node, f, scope, id, stack, { ...DRAW_ONLY, shapes: landmark });
        this.node(node, f, scope, id, stack, sink);
      }
      // A placed prefab that holds containers of its own, all of one kind, given loot: the
      // placement's loot replaces each one's (2026-11-17), so a footlocker, a tool chest or a
      // filing cabinet's drawers can roll a place's own tables and keep their searched look.
      const held = (
        node.type === 'prefab' && 'loot' in node && node.loot && out.markers
          ? out.markers.slice(markers).filter((m) => m.type === 'lootContainer')
          : []
      ) as Extract<CompiledMarker, { type: 'lootContainer' }>[];
      const oneKind = held.length > 0 && held.every((m) => m.container === held[0]!.container);
      if (oneKind && 'loot' in node && node.loot && !node.loot.searched) {
        for (const m of held) {
          m.container = node.loot.container;
          if (node.loot.lootTable === undefined) delete m.lootTable;
          else m.lootTable = node.loot.lootTable;
          if (node.loot.mix === undefined) delete m.mix;
          else m.mix = node.loot.mix;
        }
      } else if ('loot' in node && node.loot) {
        const [x, y, z] = place(f, node.pos);
        // A box or cylinder tilts on its own, about its center: its look stays upright.
        const shape = node.type === 'box' || node.type === 'cylinder';
        const g = inner(f, x, y, z, shape ? { yaw: node.yaw } : node);
        this.container(node.loot, id, g.yaw, boxes, markers, out);
        if (look) this.searchedLook(look, g, scope, id, stack, shapes, out);
      }
      // A placed prefab given spotLoot: its own loose spots roll that instead (a key's,
      // with a oneOf of its own, and a kept one keep theirs; a grouped copy's spots have its
      // unit).
      if (node.type === 'prefab' && node.spotLoot !== undefined && out.markers) {
        const spots = out.markers
          .slice(markers)
          .filter(
            (m): m is Extract<CompiledMarker, { type: 'lootSpawn' }> =>
              m.type === 'lootSpawn' && !m.keep && (m.oneOf === undefined || m.unit !== undefined),
          );
        if (!spots.length)
          this.fail(id, `spotLoot, but ${node.prefab} has no loose spot to take it`);
        for (const m of spots) {
          if (typeof node.spotLoot === 'string') {
            m.lootTable = node.spotLoot;
            delete m.mix;
          } else {
            m.mix = node.spotLoot;
            delete m.lootTable;
          }
        }
      }
      if ('switch' in node && node.switch) this.switchFrom(node.switch, id, boxes, out);
    });
  }

  /** Makes the solids a node just added (out.boxes from `first`) a switch. */
  private switchFrom(
    tag: NonNullable<Extract<MapNode, { type: 'box' }>['switch']>,
    path: string,
    first: number,
    out: Sink,
  ): void {
    if (!out.switches || !out.boxes) return;
    if (out.boxes.length === first)
      this.fail(path, 'a switch needs something that collides, to aim at');
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    let bottom = Infinity;
    const solids: number[] = [];
    for (let k = first; k < out.boxes.length; k++) {
      const b = out.boxes[k]!;
      const r = hypot(b.hx, b.hz);
      x0 = Math.min(x0, b.x - r);
      x1 = Math.max(x1, b.x + r);
      z0 = Math.min(z0, b.z - r);
      z1 = Math.max(z1, b.z + r);
      bottom = Math.min(bottom, b.y - b.hy);
      solids.push(k);
    }
    out.switches.push({
      id: path,
      name: tag.name ?? 'switch',
      x: (x0 + x1) / 2,
      y: bottom,
      z: (z0 + z1) / 2,
      reach: SWITCH_REACH + Math.max(x1 - x0, z1 - z0) / 2,
      useTime: tag.useTime ?? 0,
      solids,
      rows: tag.rows,
    });
  }

  /**
   * Makes the solids a node just added (out.boxes from `first`) a loot container: a
   * lootContainer marker at the middle of the base of their bounds, in the node's yaw.
   */
  private container(
    loot: { container: string; lootTable?: string | undefined; mix?: LootRef | undefined },
    path: string,
    yaw: number,
    first: number,
    firstMarker: number,
    out: Sink,
  ): void {
    if (!out.markers || !out.boxes) return;
    for (let k = firstMarker; k < out.markers.length; k++) {
      if (out.markers[k]!.type === 'lootContainer')
        this.fail(path, `a loot container can't hold another (${out.markers[k]!.id})`);
    }
    if (out.boxes.length === first)
      this.fail(path, 'a loot container needs something that collides, to aim at');
    // The bounds of its solids in its own yaw frame (turned back by yaw).
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    let bottom = Infinity;
    const solids: number[] = [];
    for (let k = first; k < out.boxes.length; k++) {
      const b = out.boxes[k]!;
      const lx = b.x * c - b.z * s;
      const lz = b.x * s + b.z * c;
      const bc = Math.abs(Math.cos(b.yaw - yaw));
      const bs = Math.abs(Math.sin(b.yaw - yaw));
      const ex = b.hx * bc + b.hz * bs;
      const ez = b.hx * bs + b.hz * bc;
      x0 = Math.min(x0, lx - ex);
      x1 = Math.max(x1, lx + ex);
      z0 = Math.min(z0, lz - ez);
      z1 = Math.max(z1, lz + ez);
      bottom = Math.min(bottom, b.y - b.hy);
      solids.push(k);
    }
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    out.markers.push({
      type: 'lootContainer',
      id: path,
      x: mx * c + mz * s,
      y: bottom,
      z: -mx * s + mz * c,
      yaw,
      container: loot.container,
      ...(loot.lootTable !== undefined && { lootTable: loot.lootTable }),
      ...(loot.mix && { mix: loot.mix }),
      solids,
      hx: (x1 - x0) / 2,
      hz: (z1 - z0) / 2,
    });
  }

  /**
   * Records the two looks of the container just made from out.shapes from `first`. The
   * searched one is the named prefab, drawn only, with the colors of any slots it shares.
   */
  private searchedLook(
    name: string,
    f: Frame,
    scope: Scope,
    id: string,
    stack: readonly string[],
    first: number,
    out: Sink,
  ): void {
    const prefab = this.prefabs.get(name);
    if (!prefab) this.fail(id, `no prefab "${name}" for its searched look`);
    if (!out.looks || !out.shapes) return;
    const colors: Record<string, string> = {};
    for (const slot of Object.keys(prefab.colors ?? {})) if (slot in scope) colors[slot] = slot;
    const searched: Shape[] = [];
    const node = { type: 'prefab', prefab: name, pos: [0, 0, 0], colors } as const;
    this.prefab(node as unknown as PrefabNode, f, scope, `${id}/searched`, stack, {
      ...DRAW_ONLY,
      shapes: searched,
    });
    out.looks.push({ id, closed: out.shapes.slice(first), searched });
  }

  /** A placed prefab's `oneOf`: a container for each option, with its looks and no solids. */
  private rolled(
    node: PrefabNode,
    oneOf: NonNullable<PrefabNode['oneOf']>,
    f: Frame,
    scope: Scope,
    id: string,
    stack: readonly string[],
    out: Sink,
  ): void {
    for (const [prefab, weight] of Object.entries(oneOf.prefabs)) {
      const own = {
        shapes: [] as Shape[],
        boxes: [] as BoxDef[],
        markers: [] as CompiledMarker[],
        looks: [] as SearchedLook[],
      };
      const path = `${id}/${prefab}`;
      this.node({ ...node, prefab, oneOf: undefined }, f, scope, path, stack, {
        ...DRAW_ONLY,
        ...own,
      });
      const m = own.markers[0];
      if (own.markers.length !== 1 || m?.type !== 'lootContainer')
        this.fail(path, "a oneOf's option must hold one container and nothing else");
      out.markers?.push({
        ...m,
        solids: [],
        rolled: { of: id, weight, empty: oneOf.empty ?? 0 },
      });
      const inner = own.looks[0];
      out.looks?.push({
        id: m.id,
        closed: own.shapes,
        searched: inner
          ? [...own.shapes.filter((s) => !inner.closed.includes(s)), ...inner.searched]
          : own.shapes,
        rolled: true,
      });
    }
  }

  private fail(path: string, message: string): never {
    throw new ContentError(this.source, `${path}: ${message}`);
  }

  private color(ref: string, scope: Scope, path: string): number {
    if (ref.startsWith('#')) return hex(ref);
    const c = scope[ref];
    if (c === undefined) this.fail(path, `unknown color slot "${ref}"`);
    return c;
  }

  private node(
    node: MapNode,
    f: Frame,
    scope: Scope,
    path: string,
    stack: readonly string[],
    out: Sink,
  ): void {
    if (node.type === 'patrol') {
      out.patrols?.push({
        id: path,
        points: node.points.map((p) => {
          const stop = !Array.isArray(p);
          const [x, y, z] = place(f, stop ? p.pos : p);
          return {
            x,
            y,
            z,
            wait: stop ? (p.wait ?? PATROL_WAIT) : 0,
            radius: stop ? (p.radius ?? 0) : 0,
          };
        }),
        repeatFrom: node.repeatFrom ?? 0,
        loop: node.loop ?? true,
      });
      return;
    }
    const [x, y, z] = place(f, node.pos);
    const yaw = f.yaw + ('yaw' in node ? (node.yaw ?? 0) * DEG : 0);
    // A scaled prefab holds plain shapes only (schema.ts → scale): nothing else scales.
    if (
      f.scale !== 1 &&
      (!['box', 'cylinder', 'hull', 'prefab'].includes(node.type) ||
        ('loot' in node && node.loot) ||
        ('switch' in node && node.switch))
    )
      this.fail(
        path,
        `a scaled prefab can't hold a ${node.type}${'loot' in node && node.loot ? ' with loot' : ''}`,
      );

    // Not drawn: a solid only to movement (a map's edge), or to everything with stopsShots.
    if (node.type === 'box' && node.stopsShots && !node.invisible)
      this.fail(path, 'stopsShots is for invisible boxes');
    if (node.type === 'box' && node.invisible) {
      if (node.collide === false) this.fail(path, 'an invisible box has to collide');
      if (node.loot || node.switch)
        this.fail(path, "an invisible box can't be a loot container or a switch");
      if (f.tilt || node.pitch || node.roll) this.fail(path, "an invisible box can't tilt");
      const k = f.scale;
      const [hx, hy, hz] = [(k * node.size[0]) / 2, (k * node.size[1]) / 2, (k * node.size[2]) / 2];
      const solid = plainBox([x, y + hy, z], hx, hy, hz, yaw);
      if (node.stopsShots) {
        out.boxes?.push(solid);
        out.hidden?.push(solid);
      } else out.invisible?.push(solid);
      return;
    }

    switch (node.type) {
      case 'box':
      case 'cylinder': {
        const pitch = (node.pitch ?? 0) * DEG;
        const roll = (node.roll ?? 0) * DEG;
        const turn = f.tilt
          ? multiply(f.tilt, euler((node.yaw ?? 0) * DEG, pitch, roll))
          : pitch || roll
            ? euler(yaw, pitch, roll)
            : null;
        const color = this.color(node.color, scope, path);
        let hx: number;
        let hy: number;
        let hz: number;
        let shape: Shape;
        // sizes in the world, scaled with a scaled prefab; place() scales positions itself
        const k = f.scale;
        let localHy: number;
        if (node.type === 'box') {
          [hx, hy, hz] = [(k * node.size[0]) / 2, (k * node.size[1]) / 2, (k * node.size[2]) / 2];
          localHy = node.size[1] / 2;
          shape = { kind: 'box', x, y, z, yaw, pitch, roll, color, hx, hy, hz };
          if (node.bulge?.some((b) => b > 0)) shape.bulge = node.bulge;
          if (node.top) shape.top = [node.top[0] / 2, node.top[1] / 2];
          if (node.lean?.some((d) => d !== 0)) shape.lean = node.lean;
        } else {
          const radiusTop = k * (node.radiusTop ?? node.radius);
          const radius = k * node.radius;
          hx = hz = Math.max(radius, radiusTop);
          hy = (k * node.height) / 2;
          localHy = node.height / 2;
          const sides = node.sides ?? CYLINDER_SIDES;
          shape = {
            kind: 'cylinder',
            x,
            y,
            z,
            yaw,
            pitch,
            roll,
            color,
            radius,
            radiusTop,
            hy,
            sides,
          };
        }
        // pos is the middle of the base before tilting; tilting turns it about its center.
        [shape.x, shape.y, shape.z] = place(f, [node.pos[0], node.pos[1] + localHy, node.pos[2]]);
        if (f.tilt) [shape.yaw, shape.pitch, shape.roll] = eulerOf(turn!);
        out.shapes?.push(shape);
        if (node.foliage) {
          if (node.collide === true) this.fail(path, "foliage can't collide");
          if (out.foliage) {
            const at: Vec3 = [shape.x, shape.y, shape.z];
            // A box hides as itself. A round shape hides by two stacked boxes, each half
            // as wide as 0.8 × its mean radius over that half (between in- and circumscribed).
            const parts: [number, number, number][] =
              shape.kind === 'box'
                ? [[0, hx, hy]]
                : [
                    [-hy / 2, 0.8 * ((3 * shape.radius + shape.radiusTop) / 4), hy / 2],
                    [hy / 2, 0.8 * ((shape.radius + 3 * shape.radiusTop) / 4), hy / 2],
                  ];
            for (const [dy, half, hh] of parts) {
              const depth = shape.kind === 'box' ? hz : half;
              if (turn) {
                const c: Vec3 = [
                  at[0] + turn[1]! * dy,
                  at[1] + turn[4]! * dy,
                  at[2] + turn[7]! * dy,
                ];
                out.foliage.push(tiltedBox(c, turn, shape.yaw, half, hh, depth));
              } else out.foliage.push(plainBox([at[0], at[1] + dy, at[2]], half, hh, depth, yaw));
            }
          }
          return;
        }
        if (node.collide !== false && out.boxes) {
          const at: Vec3 = [shape.x, shape.y, shape.z];
          if (turn) out.boxes.push(...tiltedSolid(at, turn, shape.yaw, hx, hy, hz));
          else out.boxes.push(plainBox(at, hx, hy, hz, yaw));
        }
        return;
      }

      case 'hull': {
        // Drawn only (schema.ts → hullSchema): no collision, and as foliage it hides by the
        // box round its points, shrunk to 0.8.
        const color = this.color(node.color, scope, path);
        const pitch = (node.pitch ?? 0) * DEG;
        const roll = (node.roll ?? 0) * DEG;
        const turn = f.tilt
          ? multiply(f.tilt, euler((node.yaw ?? 0) * DEG, pitch, roll))
          : pitch || roll
            ? euler(yaw, pitch, roll)
            : null;
        const k = f.scale;
        const points = node.points.map(([px, py, pz]) => [k * px, k * py, k * pz] as const);
        const shape: Shape = { kind: 'hull', x, y, z, yaw, pitch, roll, color, points };
        if (f.tilt) [shape.yaw, shape.pitch, shape.roll] = eulerOf(turn!);
        out.shapes?.push(shape);
        if (node.foliage && out.foliage) {
          const lo = [Infinity, Infinity, Infinity];
          const hi = [-Infinity, -Infinity, -Infinity];
          for (const p of points)
            for (let k = 0; k < 3; k++) {
              lo[k] = Math.min(lo[k]!, p[k]!);
              hi[k] = Math.max(hi[k]!, p[k]!);
            }
          const half = [0, 1, 2].map((k) => (0.8 * (hi[k]! - lo[k]!)) / 2) as Vec3;
          const mid = [0, 1, 2].map((k) => (hi[k]! + lo[k]!) / 2) as Vec3;
          if (turn) {
            const c: Vec3 = [
              x + turn[0]! * mid[0] + turn[1]! * mid[1] + turn[2]! * mid[2],
              y + turn[3]! * mid[0] + turn[4]! * mid[1] + turn[5]! * mid[2],
              z + turn[6]! * mid[0] + turn[7]! * mid[1] + turn[8]! * mid[2],
            ];
            out.foliage.push(tiltedBox(c, turn, shape.yaw, half[0], half[1], half[2]));
          } else {
            const cs = Math.cos(yaw);
            const sn = Math.sin(yaw);
            const c: Vec3 = [
              x + mid[0] * cs + mid[2] * sn,
              y + mid[1],
              z - mid[0] * sn + mid[2] * cs,
            ];
            out.foliage.push(plainBox(c, half[0], half[1], half[2], yaw));
          }
        }
        return;
      }

      case 'wall': {
        const [length, height, thick] = node.size;
        const pieces = wallPieces(length, height, node.openings);
        if (typeof pieces === 'string') this.fail(path, pieces);
        if (f.tilt && node.openings.some((o) => o.glass !== undefined))
          this.cantTilt(path, 'glass');
        const color = this.color(node.color, scope, path);
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const g = inner(f, x, y, z, node);
        for (const p of pieces) {
          const mid = (p.from + p.to) / 2;
          const [hx, hy, hz] = [(p.to - p.from) / 2, (p.top - p.bottom) / 2, thick / 2];
          const at = place(g, [mid, p.bottom + hy, 0]);
          this.box(at, g, hx, hy, hz, color, node.collide !== false, out);
        }
        node.openings.forEach((o, k) => {
          if (o.glass === undefined) return;
          out.glass?.push({
            id: `${path}/glass${k}`,
            x: x + o.along * c,
            y: y + o.bottom,
            z: z - o.along * s,
            yaw,
            width: o.width,
            height: o.top - o.bottom,
            thickness: GLASS_THICKNESS,
            color: this.color(o.glass, scope, path),
            ...(o.bulletproof ? { bulletproof: true } : {}),
          });
        });
        return;
      }

      case 'ramp':
      case 'stairs': {
        const [w, h, d] = node.size;
        const color = this.color(node.color, scope, path);
        if (f.tilt) {
          const g = inner(f, x, y, z, node);
          const flat: RampDef = {
            x: 0,
            z: 0,
            hx: w / 2,
            hz: d / 2,
            yaw: 0,
            bottom: 0,
            low: 0,
            high: h,
          };
          if (node.collide !== false) {
            const at = place(g, [0, h / 2, 0]);
            out.boxes?.push(tiltedWedge(at, g.tilt!, g.yaw, w / 2, h / 2, d / 2));
          }
          if (out.shapes) {
            const shapes =
              node.type === 'ramp'
                ? [wedgeOf(flat, color)]
                : [
                    ...stairSteps(flat, node.steps ?? stepsOf(h), color),
                    ...(node.sides ? stairSides(flat, node.sides, color) : []),
                  ];
            out.shapes.push(...shapes.map((s) => moved(g, s)));
          }
          return;
        }
        const ramp: RampDef = {
          x,
          z,
          hx: w / 2,
          hz: d / 2,
          yaw,
          bottom: y,
          low: y,
          high: y + h,
        };
        const n = node.type === 'stairs' ? (node.steps ?? stepsOf(h)) : 0;
        // Open underneath: a slab under the line of the steps, at least a step's rise thick.
        const open =
          node.type === 'stairs' && node.thickness !== undefined
            ? Math.max(node.thickness, h / n)
            : 0;
        if (node.collide !== false) {
          if (open) out.boxes?.push(stairSlab(ramp, open));
          else out.ramps?.push(ramp);
          if (node.type === 'stairs' && node.sides)
            out.ramps?.push(...stairSideSolids(ramp, node.sides));
        }
        if (!out.shapes) return;
        if (node.type === 'ramp') out.shapes.push(wedgeOf(ramp, color));
        else {
          out.shapes.push(...stairSteps(ramp, n, color, open));
          if (open) out.shapes.push(stairSoffit(ramp, open, color, n));
          if (node.sides) out.shapes.push(...stairSides(ramp, node.sides, color));
        }
        return;
      }

      case 'ladder': {
        if (f.tilt) this.cantTilt(path, 'ladders');
        const ladder: LadderDef = {
          x,
          z,
          yaw,
          halfWidth: (node.width ?? LADDER_WIDTH) / 2,
          bottom: y,
          top: y + node.height,
          ...(node.ai && { ai: true }),
        };
        out.ladders?.push(ladder);
        out.shapes?.push(...ladderParts(ladder, this.color(node.color, scope, path)));
        return;
      }

      case 'door':
        if (f.tilt) {
          this.shutDoor(node, inner(f, x, y, z, node), scope, path, stack, out);
          return;
        }
        out.doors?.push({
          id: path,
          x,
          y,
          z,
          yaw,
          width: node.size[0],
          height: node.size[1],
          thickness: node.thickness ?? DOOR_THICKNESS,
          hinge: node.hinge ?? 'left',
          key: node.key,
          open: node.open ?? false,
          color: this.color(node.color, scope, path),
          ...(node.name !== undefined && { name: node.name }),
          ...(node.look !== undefined && {
            look: this.look(node.look, scope, path, stack),
            vanishes: true,
          }),
          ...(node.rollUp && { rollUp: true }),
          ...(node.knob === false && { noKnob: true }),
          ...(node.vacancy && { vacancy: true }),
          ...(node.lamp && { lamp: node.lamp }),
        });
        return;

      case 'mover': {
        if (f.tilt) this.cantTilt(path, 'movers');
        if (!out.movers) {
          // Where it starts, as part of what's drawn: the editor shows it there.
          const ref: PrefabNode = { type: 'prefab', prefab: node.prefab, pos: [0, 0, 0] };
          const sink = { ...DRAW_ONLY, shapes: out.shapes };
          this.prefab(ref, inner(f, x, y, z, node), scope, `${path}/look`, stack, sink);
          return;
        }
        const shapes = this.look(node.prefab, scope, path, stack);
        const [dx, dy, dz] = node.travel;
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        out.movers.push({
          id: path,
          doorName: node.door,
          x,
          y,
          z,
          yaw,
          travel: [dx * c + dz * s, dy, -dx * s + dz * c],
          shapes,
        });
        return;
      }

      case 'glass':
        if (f.tilt) this.cantTilt(path, 'glass');
        out.glass?.push({
          id: path,
          x,
          y,
          z,
          yaw,
          width: node.size[0],
          height: node.size[1],
          thickness: node.thickness ?? GLASS_THICKNESS,
          color: this.color(node.color, scope, path),
          ...(node.bulletproof ? { bulletproof: true } : {}),
        });
        return;

      case 'lamp': {
        if (f.tilt) this.cantTilt(path, 'lamps');
        const k = f.scale;
        const [hx, hz] = [(k * node.size[0]) / 2, (k * node.size[1]) / 2];
        const color = this.color(node.color, scope, path);
        const hy = LAMP_THICKNESS / 2;
        out.shapes?.push({
          kind: 'box',
          x,
          y: y + hy,
          z,
          yaw,
          pitch: 0,
          roll: 0,
          color,
          hx,
          hy,
          hz,
          glow: true,
        });
        out.lamps?.push({ x, y, z, yaw, hx, hz, strength: node.strength ?? 1 });
        return;
      }

      case 'water': {
        if (f.tilt) this.cantTilt(path, 'water');
        out.water?.push({
          x,
          z,
          hx: node.size[0] / 2,
          hz: node.size[1] / 2,
          yaw,
          level: y,
          color: this.color(node.color, scope, path),
          opacity: node.opacity ?? WATER_OPACITY,
        });
        return;
      }

      case 'wire': {
        if (f.tilt) this.cantTilt(path, 'wire');
        const [w, h, d] = node.size;
        out.wires?.push({ x, y: y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, yaw });
        return;
      }

      case 'prefab':
        this.prefab(node, inner(f, x, y, z, node), scope, path, stack, out);
        return;

      default:
        if (MARKER_TYPES.has(node.type) && out.markers) {
          const { pos, ...rest } = node;
          const marker = { ...rest, id: path, x, y, z, yaw } as CompiledMarker;
          if (node.type === 'lootSpawn' && node.yaw !== undefined) marker.placed = true;
          // A patrol is named beside the spawn; it comes out with its full path.
          if (marker.type === 'enemySpawn' && marker.patrol !== undefined)
            marker.patrol = path.slice(0, path.lastIndexOf('/') + 1) + marker.patrol;
          if (marker.type === 'enemySpawn' && marker.guardPatrols !== undefined)
            marker.guardPatrols = marker.guardPatrols.map(
              (g) => path.slice(0, path.lastIndexOf('/') + 1) + g,
            );
          out.markers.push(marker);
        }
    }
  }

  /** A box drawn and maybe solid, centered at `at` and turned as frame g is. */
  private box(
    at: Vec3,
    g: Frame,
    hx: number,
    hy: number,
    hz: number,
    color: number,
    collide: boolean,
    out: Sink,
  ): void {
    const [x, y, z] = at;
    const [yaw, pitch, roll] = g.tilt ? eulerOf(g.tilt) : [g.yaw, 0, 0];
    out.shapes?.push({ kind: 'box', x, y, z, yaw, pitch, roll, color, hx, hy, hz });
    if (!collide) return;
    if (g.tilt) out.boxes?.push(...tiltedSolid(at, g.tilt, yaw, hx, hy, hz));
    else out.boxes?.push(plainBox(at, hx, hy, hz, yaw));
  }

  /** A door in something tilted: a door swings about y, so it's a panel fixed shut. */
  private shutDoor(
    node: Extract<MapNode, { type: 'door' }>,
    g: Frame,
    scope: Scope,
    path: string,
    stack: readonly string[],
    out: Sink,
  ): void {
    const [width, height] = node.size;
    const thick = (node.thickness ?? DOOR_THICKNESS) / 2;
    const color = this.color(node.color, scope, path);
    const at = place(g, [0, height / 2, 0]);
    if (node.look === undefined) {
      this.box(at, g, width / 2, height / 2, thick, color, true, out);
      return;
    }
    out.boxes?.push(...tiltedSolid(at, g.tilt!, g.yaw, width / 2, height / 2, thick));
    const look = this.look(node.look, scope, path, stack);
    out.shapes?.push(...look.map((s) => moved(g, s)));
  }

  private cantTilt(path: string, what: string): never {
    this.fail(path, `${what} can't be in a prefab or group with pitch or roll`);
  }

  /** A prefab's shapes in its own frame, flattened: a door's look. */
  private look(prefab: string, scope: Scope, path: string, stack: readonly string[]): Shape[] {
    const shapes: Shape[] = [];
    const ref: PrefabNode = { type: 'prefab', prefab, pos: [0, 0, 0] };
    this.prefab(ref, frame(0, 0, 0, 0), scope, `${path}/look`, stack, { ...DRAW_ONLY, shapes });
    return shapes;
  }

  private prefab(
    node: PrefabNode,
    f: Frame,
    parentScope: Scope,
    path: string,
    stack: readonly string[],
    out: Sink,
  ): void {
    const firstMarker = out.markers?.length ?? 0;
    this.placePrefab(node, f, parentScope, path, stack, out);
    // A copy in a loot group: its spots join the group as one (the outermost copy's wins),
    // but for the ones the prefab keeps.
    if (node.lootGroup !== undefined && out.markers) {
      for (let k = firstMarker; k < out.markers.length; k++) {
        const m = out.markers[k]!;
        if (m.type !== 'lootSpawn' || m.keep) continue;
        m.oneOf = node.lootGroup;
        m.unit = path;
      }
    }
  }

  private placePrefab(
    node: PrefabNode,
    f: Frame,
    parentScope: Scope,
    path: string,
    stack: readonly string[],
    out: Sink,
  ): void {
    const prefab = this.prefabs.get(node.prefab);
    if (!prefab) this.fail(path, `unknown prefab "${node.prefab}"`);
    if (stack.includes(prefab.id))
      this.fail(
        path,
        `prefab "${prefab.id}" contains itself (${[...stack, prefab.id].join(' > ')})`,
      );
    const scope: Record<string, number> = slotColors(prefab.colors ?? {});
    for (const [slot, ref] of Object.entries(node.colors ?? {})) {
      if (!(slot in scope)) this.fail(path, `prefab "${prefab.id}" has no color slot "${slot}"`);
      scope[slot] = this.color(ref, parentScope, path);
    }
    const inner = [...stack, prefab.id];
    if (prefab.landmark && out.landmarks) {
      this.nodes(prefab.nodes, f, scope, path, inner, { ...DRAW_ONLY, shapes: out.landmarks });
      out = { ...out, landmarks: null };
    }

    if (prefab.building) {
      if (f.tilt) this.cantTilt(path, 'buildings');
      const [cx, cz] = prefab.building.center ?? [0, 0];
      const [x, y, z] = place(f, [cx, 0, cz]);
      const b: CompiledBuilding = {
        id: path,
        prefab: prefab.id,
        x,
        y,
        z,
        yaw: f.yaw,
        hx: prefab.building.size[0] / 2,
        hz: prefab.building.size[1] / 2,
        color:
          prefab.building.color === undefined
            ? BASE_COLOR
            : this.color(prefab.building.color, scope, path),
      };
      out.buildings?.push(b);
      const base = this.terrain && concreteBase(this.terrain, b);
      if (base) {
        out.shapes?.push(base);
        const { x, y, z, hx, hy, hz, yaw } = base;
        out.boxes?.push({ x, y, z, hx, hy, hz, yaw });
      }
    }

    if (
      !prefab.instanced ||
      f.tilt ||
      !out.groups ||
      !out.shapes ||
      holdsSearchedLook(prefab.nodes, this.prefabs)
    ) {
      this.nodes(prefab.nodes, f, scope, path, inner, out);
      return;
    }
    // Instanced: collision, doors and markers go into the map as usual, but the shapes
    // are built once per color set in the prefab's own frame.
    this.nodes(prefab.nodes, f, scope, path, inner, { ...out, shapes: null });
    const key = `${prefab.id} ${Object.keys(scope)
      .sort()
      .map((k) => scope[k])
      .join(' ')}`;
    let group = out.groups.get(key);
    if (!group) {
      const shapes: Shape[] = [];
      const local: Sink = { ...DRAW_ONLY, shapes };
      this.nodes(prefab.nodes, frame(0, 0, 0, 0), scope, path, inner, local);
      group = { prefab: prefab.id, shapes, placements: [] };
      out.groups.set(key, group);
    }
    group.placements.push(
      f.scale === 1
        ? { x: f.x, y: f.y, z: f.z, yaw: f.yaw }
        : { x: f.x, y: f.y, z: f.z, yaw: f.yaw, scale: f.scale },
    );
  }
}

/** Finds a door by its id beside `from` (a node's path id), else by its path id in the map. */
function doorFinder(
  source: string,
  doors: readonly CompiledDoor[],
): (from: string, name: string) => number {
  const index = new Map(doors.map((d, i) => [d.id, i]));
  return (from, name) => {
    const dir = from.slice(0, from.lastIndexOf('/') + 1);
    const i = index.get(dir + name) ?? index.get(name);
    if (i === undefined) throw new ContentError(source, `${from}: no door "${name}"`);
    return i;
  };
}

/** Whether any of these nodes, or the prefabs they place, is a container with looks of its own. */
function holdsSearchedLook(
  nodes: readonly MapNode[],
  prefabs: PrefabLookup,
  seen = new Set<string>(),
): boolean {
  return nodes.some((n) => {
    if ('loot' in n && n.loot?.searched) return true;
    if (n.type === 'group') return holdsSearchedLook(n.nodes, prefabs, seen);
    if (n.type === 'prefab' && n.oneOf) return true;
    if (n.type !== 'prefab' || seen.has(n.prefab)) return false;
    seen.add(n.prefab);
    return holdsSearchedLook(prefabs.get(n.prefab)?.nodes ?? [], prefabs, seen);
  });
}

function frame(x: number, y: number, z: number, yaw: number, scale = 1): Frame {
  return { x, y, z, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), tilt: null, scale };
}

/** The frame of a node at (x, y, z) in f, turned by its yaw, pitch and roll in degrees. */
function inner(
  f: Frame,
  x: number,
  y: number,
  z: number,
  node: {
    yaw?: number | undefined;
    pitch?: number | undefined;
    roll?: number | undefined;
    scale?: number | undefined;
  },
): Frame {
  const yaw = (node.yaw ?? 0) * DEG;
  const pitch = (node.pitch ?? 0) * DEG;
  const roll = (node.roll ?? 0) * DEG;
  const scale = f.scale * (node.scale ?? 1);
  if (!f.tilt && !pitch && !roll) return frame(x, y, z, f.yaw + yaw, scale);
  const tilt = f.tilt ? multiply(f.tilt, euler(yaw, pitch, roll)) : euler(f.yaw + yaw, pitch, roll);
  return { ...frame(x, y, z, eulerOf(tilt)[0], scale), tilt };
}

/** A position in a frame, in the frame's parent's space. */
function place(f: Frame, [sx, sy, sz]: readonly [number, number, number]): Vec3 {
  const [lx, ly, lz] = [sx * f.scale, sy * f.scale, sz * f.scale];
  if (f.tilt) {
    const [wx, wy, wz] = turned(f.tilt, [lx, ly, lz]);
    return [f.x + wx, f.y + wy, f.z + wz];
  }
  return [f.x + lx * f.cos + lz * f.sin, f.y + ly, f.z - lx * f.sin + lz * f.cos];
}

/** A shape in frame g, in g's parent's space. */
function moved(g: Frame, s: Shape): Shape {
  const [x, y, z] = place(g, [s.x, s.y, s.z]);
  const [yaw, pitch, roll] = eulerOf(multiply(g.tilt!, euler(s.yaw, s.pitch, s.roll)));
  return { ...s, x, y, z, yaw, pitch, roll };
}

function hex(color: string): number {
  return parseInt(color.slice(1), 16);
}

function slotColors(slots: Readonly<Record<string, string>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [slot, color] of Object.entries(slots)) out[slot] = hex(color);
  return out;
}

type Vec3 = [number, number, number];
/** A rotation, by rows. */
type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

/** Yaw, then pitch, then roll, as three.js 'YXZ' turns things. */
function euler(yaw: number, pitch: number, roll: number): Mat3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  return [
    cy * cr + sy * sp * sr,
    sy * sp * cr - cy * sr,
    sy * cp,
    cp * sr,
    cp * cr,
    -sp,
    cy * sp * sr - sy * cr,
    sy * sr + cy * sp * cr,
    cy * cp,
  ];
}

/** The yaw, pitch and roll of a rotation, the inverse of euler. */
function eulerOf(m: Mat3): Vec3 {
  const pitch = Math.asin(Math.min(1, Math.max(-1, -m[5])));
  if (Math.abs(m[5]) < 0.9999999) return [Math.atan2(m[2], m[8]), pitch, Math.atan2(m[3], m[4])];
  return [Math.atan2(-m[6], m[0]), pitch, 0];
}

function multiply(a: Mat3, b: Mat3): Mat3 {
  const at = (r: number, c: number): number =>
    a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[c + 3]! + a[r * 3 + 2]! * b[c + 6]!;
  return [at(0, 0), at(0, 1), at(0, 2), at(1, 0), at(1, 1), at(1, 2), at(2, 0), at(2, 1), at(2, 2)];
}

function turned(m: Mat3, [x, y, z]: readonly [number, number, number]): Vec3 {
  return [
    m[0] * x + m[1] * y + m[2] * z,
    m[3] * x + m[4] * y + m[5] * z,
    m[6] * x + m[7] * y + m[8] * z,
  ];
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
}

function plainBox(at: Vec3, hx: number, hy: number, hz: number, yaw: number): BoxDef {
  return { x: at[0], y: at[1], z: at[2], hx, hy, hz, yaw };
}

/** A footprint's local x and z directions in the world. */
function footprintAxes(yaw: number): [Vec3, Vec3] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [
    [c, 0, -s],
    [s, 0, c],
  ];
}

/** A plane's rise per meter along directions e and g, from its normal. */
function rise(n: Vec3, e: Vec3, g: Vec3): [number, number] {
  return [-dot(n, e) / n[1], -dot(n, g) / n[1]];
}

/**
 * The solid of a box turned by r, centered at `at`: a slab (BoxSlope) over a rectangle at
 * `yaw`. Its top and underside are the pair of faces with the most floor under them, so a
 * thin board is its broad faces however steep it stands. Upright ends rather than leaning
 * ones are the only difference from the real box, and the slab is cut to the box's bounds.
 */
function tiltedBox(at: Vec3, r: Mat3, yaw: number, hx: number, hy: number, hz: number): BoxDef {
  const half = [hx, hy, hz];
  const [e, g] = footprintAxes(yaw);
  let [ex, ey, ez] = [0, 0, 0];
  let n: Vec3 = [0, 1, 0];
  let thick = hy;
  let most = -1;
  for (let k = 0; k < 3; k++) {
    const axis: Vec3 = [r[k]!, r[k + 3]!, r[k + 6]!];
    const h = half[k]!;
    ex += Math.abs(dot(axis, e)) * h;
    ey += Math.abs(axis[1]) * h;
    ez += Math.abs(dot(axis, g)) * h;
    const floor = Math.abs(axis[1]) / h;
    if (floor > most) {
      most = floor;
      n = axis[1] < 0 ? [-axis[0], -axis[1], -axis[2]] : axis;
      thick = h / Math.abs(axis[1]);
    }
  }
  const [slopeX, slopeZ] = rise(n, e, g);
  const box = plainBox(at, ex, ey, ez, yaw);
  // Turned a whole number of quarter turns: a plain box.
  if (Math.abs(slopeX) < FLAT && Math.abs(slopeZ) < FLAT) return box;
  const [topX, topZ] = [slopeX, slopeZ];
  const y = at[1];
  box.slope = { top: y + thick, topX, topZ, under: y - thick, underX: topX, underZ: topZ };
  return box;
}

/**
 * The solids of a box turned by r: one slab, or where that stands steeper than a slab can
 * collide, upright boxes stacked along it. A slab is met at the one point of its footprint
 * nearest you, which on a steep one is its foot (a step) or its top (over your head), so you
 * walked through a plate leaned on a rack (the user's notes, 2026-12-10).
 */
function tiltedSolid(at: Vec3, r: Mat3, yaw: number, hx: number, hy: number, hz: number): BoxDef[] {
  const box = tiltedBox(at, r, yaw, hx, hy, hz);
  const slope = box.slope;
  if (!slope || hypot(slope.topX, slope.topZ) < STEEP) return [box];
  const alongX = Math.abs(slope.topX) > Math.abs(slope.topZ);
  const rise = alongX ? slope.topX : slope.topZ;
  const across = alongX ? Math.abs(slope.topZ) * box.hz : Math.abs(slope.topX) * box.hx;
  const thick = slope.top - box.y + across;
  const reach = alongX ? box.hx : box.hz;
  // Each slice leans no more than SLICE; none is low enough to step up.
  const count = Math.max(
    1,
    Math.min(Math.ceil((2 * reach) / SLICE), Math.floor((2 * box.hy) / SLICE_HEIGHT)),
  );
  const h = box.hy / count;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const out: BoxDef[] = [];
  for (let k = 0; k < count; k++) {
    const mid = -box.hy + (2 * k + 1) * h;
    const ends = [(mid - h - thick) / rise, (mid + h + thick) / rise];
    const lo = Math.max(Math.min(...ends), -reach);
    const hi = Math.min(Math.max(...ends), reach);
    if (hi <= lo) continue;
    const off = (lo + hi) / 2;
    const center: Vec3 = alongX
      ? [box.x + off * c, box.y + mid, box.z - off * s]
      : [box.x + off * s, box.y + mid, box.z + off * c];
    const half = (hi - lo) / 2;
    out.push(plainBox(center, alongX ? half : box.hx, h, alongX ? box.hz : half, yaw));
  }
  return out;
}

/**
 * The solid of a wedge turned by r, centered at `at`, sloped on top as a ramp is. Stood too
 * steeply for its faces to be a top and underside, it's the solid of its box.
 */
function tiltedWedge(at: Vec3, r: Mat3, yaw: number, hx: number, hy: number, hz: number): BoxDef {
  const box = tiltedBox(at, r, yaw, hx, hy, hz);
  const up: Vec3 = [r[1], r[4], r[7]];
  const top = turned(r, [0, hz, -hy]);
  if (up[1] < MIN_UP || top[1] < MIN_UP * hypot(hy, hz)) return box;
  const [e, g] = footprintAxes(yaw);
  const [topX, topZ] = rise(top, e, g);
  const [underX, underZ] = rise(up, e, g);
  // The base's plane goes through its middle, hy down the wedge's own up from the center.
  const base: Vec3 = [-up[0] * hy, -up[1] * hy, -up[2] * hy];
  const under = at[1] + base[1] - underX * dot(base, e) - underZ * dot(base, g);
  box.slope = { top: at[1], topX, topZ, under, underX, underZ };
  return box;
}

function stepsOf(height: number): number {
  return Math.max(1, Math.round(height / STEP_HEIGHT));
}

/** A ramp drawn as a wedge. */
function wedgeOf(ramp: RampDef, color: number): Shape {
  const hy = (ramp.high - ramp.bottom) / 2;
  const { x, z, yaw, hx, hz } = ramp;
  return { kind: 'wedge', x, y: ramp.bottom + hy, z, yaw, pitch: 0, roll: 0, color, hx, hy, hz };
}

/**
 * Steps drawn over a ramp: each step's top is at the ramp's height halfway along it. Open
 * underneath (`open`, the slab's thickness), each reaches down only to the soffit under its
 * back edge, where the soffit (stairSoffit) takes over, but never short of the step below's
 * top: a thin slab would otherwise leave a strip of each riser open, the soffit's top showing
 * through it (and baked bright, being buried everywhere else).
 */
function stairSteps(ramp: RampDef, n: number, color: number, open = 0): Shape[] {
  const depth = (2 * ramp.hz) / n;
  const c = Math.cos(ramp.yaw);
  const s = Math.sin(ramp.yaw);
  const rise = ramp.high - ramp.low;
  return Array.from({ length: n }, (_, i) => {
    const lz = -ramp.hz + (i + 0.5) * depth;
    const top = ramp.low + ((i + 0.5) / n) * rise;
    const below = i ? ramp.low + ((i - 0.5) / n) * rise : ramp.bottom; // the step below's top
    const bottom = open
      ? Math.max(ramp.bottom, Math.min(below, ramp.low + ((i + 1) / n) * rise - open))
      : ramp.bottom;
    return {
      kind: 'box',
      x: ramp.x + lz * s,
      y: (bottom + top) / 2,
      z: ramp.z + lz * c,
      yaw: ramp.yaw,
      pitch: 0,
      roll: 0,
      color,
      hx: ramp.hx,
      hy: (top - bottom) / 2,
      hz: depth / 2,
    };
  });
}

/** How far along an open flight (local z) its soffit leaves the floor, and its slope. */
function soffitStart(ramp: RampDef, open: number): { from: number; k: number } {
  const k = (ramp.high - ramp.low) / (2 * ramp.hz);
  return {
    from: Math.min(ramp.hz, -ramp.hz + Math.max(0, open - (ramp.low - ramp.bottom)) / k),
    k,
  };
}

/**
 * Open stairs' solid: a slab over the footprint between the ramp's sloped top and a plane
 * `open` below it, cut off at the bottom (so near the foot it's solid to the floor).
 */
function stairSlab(ramp: RampDef, open: number): BoxDef {
  const k = (ramp.high - ramp.low) / (2 * ramp.hz);
  const mid = (ramp.low + ramp.high) / 2;
  return {
    x: ramp.x,
    y: (ramp.bottom + ramp.high) / 2,
    z: ramp.z,
    hx: ramp.hx,
    hy: (ramp.high - ramp.bottom) / 2,
    hz: ramp.hz,
    yaw: ramp.yaw,
    slope: { top: mid, topX: 0, topZ: k, under: mid - open, underX: 0, underZ: k },
  };
}

/**
 * Open stairs' soffit: a slab tilted along the flight, its underside on the plane `open`
 * below the steps' line and its top half a riser below it, under every tread, from where that plane leaves the floor to the top. Its ends are
 * square to the slope; the top end is drawn short so it doesn't poke out past the landing.
 */
function stairSoffit(ramp: RampDef, open: number, color: number, n: number): Shape {
  const { from, k } = soffitStart(ramp, open);
  const angle = Math.atan(k);
  // its top half a riser under the steps' line, the lowest any tread comes to: on the line
  // itself it would rise through the back half of every tread, a sliver at each riser's foot
  const half = (ramp.high - ramp.low) / n / 2;
  const thick = (open - half) * Math.cos(angle);
  const to = ramp.hz - thick * Math.sin(angle);
  const mid = (from + to) / 2;
  const line = ramp.low + (mid + ramp.hz) * k; // the steps' line over the middle
  const c = Math.cos(ramp.yaw);
  const s = Math.sin(ramp.yaw);
  return {
    kind: 'box',
    x: ramp.x + mid * s,
    y: line - (open + half) / 2,
    z: ramp.z + mid * c,
    yaw: ramp.yaw,
    pitch: -angle,
    roll: 0,
    color,
    hx: ramp.hx,
    hy: thick / 2,
    hz: Math.max(0.01, (to - from) / Math.cos(angle) / 2),
  };
}

/**
 * A stairs' side walls: each a box `height` tall from the bottom with a wedge on top rising
 * as the steps do, so its top is one straight slope `height` above them.
 */
function stairSides(ramp: RampDef, height: number, color: number): Shape[] {
  const c = Math.cos(ramp.yaw);
  const s = Math.sin(ramp.yaw);
  const rise = (ramp.high - ramp.low) / 2;
  return [-1, 1].flatMap((side): Shape[] => {
    const lx = side * (ramp.hx - STAIR_SIDE / 2);
    const at = { x: ramp.x + lx * c, z: ramp.z - lx * s, yaw: ramp.yaw, pitch: 0, roll: 0 };
    const size = { color, hx: STAIR_SIDE / 2, hz: ramp.hz };
    return [
      { kind: 'box', ...at, ...size, y: ramp.low + height / 2, hy: height / 2 },
      { kind: 'wedge', ...at, ...size, y: ramp.low + height + rise, hy: rise },
    ];
  });
}

/** The same walls as solids: each a thin ramp from the stairs' foot up to the wall's slope. */
function stairSideSolids(ramp: RampDef, height: number): RampDef[] {
  const c = Math.cos(ramp.yaw);
  const s = Math.sin(ramp.yaw);
  return [-1, 1].map((side) => {
    const lx = side * (ramp.hx - STAIR_SIDE / 2);
    return {
      ...ramp,
      x: ramp.x + lx * c,
      z: ramp.z - lx * s,
      hx: STAIR_SIDE / 2,
      low: ramp.low + height,
      high: ramp.high + height,
    };
  });
}

/** Two rails and rungs every 0.3 m, just in front of the wall. */
function ladderParts(l: LadderDef, color: number): Shape[] {
  const nx = Math.sin(l.yaw);
  const nz = Math.cos(l.yaw);
  const height = l.top - l.bottom;
  const at = (side: number, y: number, hx: number, hy: number): Shape => ({
    kind: 'box',
    x: l.x + nx * 0.05 + nz * side,
    y,
    z: l.z + nz * 0.05 - nx * side,
    yaw: l.yaw,
    pitch: 0,
    roll: 0,
    color,
    hx,
    hy,
    hz: 0.03,
  });
  const parts = [-1, 1].map((side) =>
    at(side * l.halfWidth, l.bottom + height / 2, 0.03, height / 2),
  );
  const rungs = Math.ceil(height / RUNG_SPACING - 1e-6) - 1;
  for (let k = 1; k <= rungs; k++)
    parts.push(at(0, l.bottom + k * RUNG_SPACING, l.halfWidth, 0.02));
  return parts;
}
