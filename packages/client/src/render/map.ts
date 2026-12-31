import type {
  CompiledDoor,
  CompiledGlass,
  CompiledMap,
  CompiledRoad,
  CompiledWater,
  HeightGridDef,
  InstancedGroup,
  Shape,
  TerrainPaint,
} from '@mes/shared';
import { WallCuts } from './wall-cuts';
import { openingProgress, shapeExtent, TICK_RATE } from '@mes/shared';
import * as THREE from 'three';
import { FaceCull } from './face-cull';
import { TriangleBuilder } from './geometry';
import { bakedMaterial, setSceneLight, shadedMaterial } from './material';
import { loadBake } from './light-bake';
import { STUDIO_LIGHT, lightOf, type Light } from './shade';

export const CHUNK = 32;

/** How long a door's swing takes to draw, in seconds. The sim snaps it at once. */
const SWING = 0.2;

/**
 * How opaque glass is drawn. Low, as the tint is pale and unlit: any more reads as fog over
 * what's behind it, worst looking out of a dim room or through two panes in a row.
 */
export const GLASS_OPACITY = 0.12;
/** How much more opaque a pane's border is, so a glazed window never passes for an open one. */
const GLASS_EDGE = 0.4;
/** How much more opaque the glare streaks across a pane are. */
const GLASS_GLARE = 0.13;

/** How long a shutter takes to roll up, in seconds. */
const ROLL = 2.5;
/** How much of a shutter's height is left when it's rolled up, before it's hidden. */
const ROLLED = 0.04;
/** A door's lamp: until its switch is used, its timer's flash and dark, and open. */
const LAMP_IDLE = 0x8a2b25;
const LAMP_FLASH = 0xffd23c;
const LAMP_DARK = 0x4a3c10;
const LAMP_OPEN = 0x35e06a;
/** Flashes per second. */
const LAMP_RATE = 2;
/** How many seconds before a door shuts again its lamp starts to flash. */
const LAMP_WARNS = 15;

/** A door's pivot at its hinge, and how far open it's drawn. */
interface DoorView {
  pivot: THREE.Object3D;
  yaw: number;
  /** +1 or −1: which way opening into +z turns it. Opening into −z turns it the other way. */
  turn: number;
  /** How far open it's drawn, −1 (into −z) to 1 (into +z). */
  shown: number;
  /** Its lamp's color, if it has one. */
  lamp: THREE.MeshBasicMaterial | null;
  /** A shutter: where its bottom starts, its height and how far it has rolled up, 0 to 1. */
  roll: { y: number; height: number; shown: number } | null;
  /** Its own mesh, drawn only while it moves; at rest it's in MapView.doorBatch. */
  mesh: THREE.Mesh;
  /** Its doorknobs, on the pivot, and the first one's instance in MapView.knobs. */
  knobs: THREE.Matrix4[];
  firstKnob: number;
}

/** A prefab moved over a door's timer. (x, y, z) is where it starts. */
interface MoverView {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  travel: readonly [number, number, number];
  door: number;
}

export interface MapView {
  root: THREE.Group;
  /** The terrain and static shapes, one mesh per chunk, in buildChunks' order. */
  chunks: THREE.Group;
  /**
   * The chunks' sealed faces (PF-6: no one outdoors can see them), a mesh per enclosed space
   * per chunk, each with its box in userData.box: showSealed draws one only while the camera
   * is in its box. Empty until the bake is applied, which takes them out of the chunks.
   */
  sealed: THREE.Group;
  /** One per instanced prefab and color set, in the order of map.instanced. */
  instanced: THREE.InstancedMesh[];
  /** Whether the baked shadows (light-bake.ts) went in, once that's settled. */
  baked: Promise<boolean>;
  /** By the sim's door index (the order of map.doors). */
  doors: DoorView[];
  movers: MoverView[];
  /** Seconds since it was built, for what flashes. */
  clock: number;
  /** Every pane of glass, one instance each by the sim's glass index; null with none. */
  glass: THREE.InstancedMesh | null;
  /** Which panes are drawn broken (gone). */
  glassBroken: boolean[];
  /** Containers with a searched look, by container id. */
  looks: Map<string, LookView>;
  /**
   * Every door at rest, merged: one draw call. Each door keeps its own run of vertices
   * (doorStarts), written where it rests and flattened to nothing while it moves, so a door
   * starting or stopping rewrites only its own.
   */
  doorBatch: THREE.Mesh;
  /** Which doors are in doorBatch, by door index. */
  batched: boolean[];
  /** Where each door's vertices start in doorBatch, and one past the last door's. */
  doorStarts: number[];
  /** Every doorknob, moved with its door; null with none. */
  knobs: THREE.InstancedMesh | null;
  /**
   * Builds the chunks' geometry again after a lost WebGL context is restored, when their
   * arrays were freed (buildMap's `free`); does nothing otherwise.
   */
  restoreChunks: () => void;
}

/** A container's two looks, and whether the searched one is showing in its chunk's mesh. */
interface LookView {
  closed: THREE.BufferGeometry;
  searched: THREE.BufferGeometry;
  shown: boolean;
  /** It's in this raid. False only for a `oneOf` container that wasn't rolled. */
  here: boolean;
  chunk: LookChunk;
}

/** The looks of the containers in one chunk, merged: one draw call, rebuilt as one changes. */
interface LookChunk {
  mesh: THREE.Mesh;
  looks: LookView[];
  stale: boolean;
}

/**
 * Builds a compiled map's scene: the terrain and static shapes merged into one mesh per
 * 32 m chunk, one instanced mesh per instanced prefab and color set, the doors at rest as
 * one mesh (and a mesh per door, drawn while it moves), one instanced see-through mesh for
 * all the glass, the looks of the containers with a searched look as one mesh per chunk,
 * and the water surface. Sets the scene light to the map's: the chunks are baked under it,
 * everything else is shaded by it on the GPU.
 */
/**
 * opts.bake: false leaves the baked light out. opts.free (PF-5): drop the merged chunks'
 * arrays from JS once they're on the GPU and the bake is settled; nothing may read a
 * chunk's geometry after (a mesh raycast, a rebuild).
 */
export function buildMap(map: CompiledMap, opts: { bake?: boolean; free?: boolean } = {}): MapView {
  const root = new THREE.Group();
  const light = lightOf(map.environment.light);
  setSceneLight(light);
  const apart = new Set(map.searchedLooks.flatMap((l) => l.closed));
  const merged = apart.size ? map.shapes.filter((s) => !apart.has(s)) : map.shapes;
  // The raid's own materials: the bake as an attribute, and lit by flashes (LT-4).
  const baked = bakedMaterial({ world: true });
  const chunkMaterial = bakedMaterial({ world: true, packed: true });
  const makeChunks = (): THREE.Group => {
    const group = buildChunks(
      map.world.terrain,
      map.terrainColor,
      merged,
      [...map.roads, ...map.marks],
      map.cliffColor,
      light,
      { paint: map.terrainPaint, relief: map.terrainRelief },
      new WallCuts(map.world.boxes, map.environment.lightAreas ?? []),
    );
    for (const c of group.children) {
      const mesh = c as THREE.Mesh;
      mesh.material = chunkMaterial;
      packColors(mesh.geometry);
    }
    return group;
  };
  const chunks = makeChunks();
  root.add(chunks);
  const sealed = new THREE.Group();
  root.add(sealed);
  const looks = new Map<string, LookView>();
  const lookChunks = new Map<string, LookChunk>();
  for (const l of map.searchedLooks) {
    const first = l.closed[0] ?? l.searched[0];
    const key = first ? `${Math.floor(first.x / CHUNK)},${Math.floor(first.z / CHUNK)}` : '';
    let chunk = lookChunks.get(key);
    if (!chunk) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), baked);
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
      chunk = { mesh, looks: [], stale: true };
      lookChunks.set(key, chunk);
    }
    const look = {
      closed: buildLook(l.closed, light),
      searched: buildLook(l.searched, light),
      shown: false,
      here: !l.rolled,
      chunk,
    };
    chunk.looks.push(look);
    looks.set(l.id, look);
  }
  for (const chunk of lookChunks.values()) mergeLooks(chunk);

  const shaded = shadedMaterial({ world: true });
  // Its own for what's instanced: one material drawn both ways makes three pick its program
  // again on every switch, every frame. Same shader, so it's the same compiled program.
  const shadedInstanced = shadedMaterial({ world: true });
  const instanced = map.instanced.map((group) => buildInstanced(group, shadedInstanced));
  for (const mesh of instanced) root.add(mesh);

  let knobCount = 0;
  const doors = map.doors.map((door) => {
    const pivot = buildDoorPanel(door, shaded);
    root.add(pivot);
    // A couch (a door with a look) never swings.
    const turn = door.look ? 0 : door.hinge === 'left' ? -Math.PI / 2 : Math.PI / 2;
    const lamp = door.lamp ? buildLamp(door, root) : null;
    const roll = door.rollUp ? { y: door.y, height: door.height, shown: 0 } : null;
    const mesh = pivot.children[0] as THREE.Mesh;
    const knobs = knobPlaces(door);
    const firstKnob = knobCount;
    knobCount += knobs.length;
    const shown = door.open ? 1 : 0;
    return { pivot, yaw: door.yaw, turn, shown, lamp, roll, mesh, knobs, firstKnob };
  });
  const doorBatch = new THREE.Mesh(new THREE.BufferGeometry(), shaded);
  doorBatch.matrixAutoUpdate = false;
  doorBatch.name = 'doors';
  root.add(doorBatch);
  const knobs = knobCount ? new THREE.InstancedMesh(buildKnob(), shadedInstanced, knobCount) : null;
  if (knobs) {
    // White until the bake darkens it, as the props.
    knobs.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(knobCount * 3).fill(1),
      3,
    );
    for (const d of doors) placeKnobs(knobs, d);
    knobs.computeBoundingSphere();
    // Room for the doors to swing.
    knobs.boundingSphere!.radius += 3;
    knobs.matrixAutoUpdate = false;
    knobs.name = 'doorknobs';
    root.add(knobs);
  }

  const movers = map.movers.map((m) => {
    const b = new TriangleBuilder(false);
    for (const s of m.shapes) b.shape(s);
    const mesh = new THREE.Mesh(b.build(), shaded);
    mesh.position.set(m.x, m.y, m.z);
    mesh.rotation.y = m.yaw;
    mesh.name = m.id;
    root.add(mesh);
    return { mesh, x: m.x, y: m.y, z: m.z, travel: m.travel, door: m.door };
  });

  const glass = map.glass.length ? buildGlass(map.glass) : null;
  if (glass) root.add(glass);
  const tough = map.glass.filter((g) => g.bulletproof);
  if (tough.length) root.add(buildBulletproof(tough));

  const water = buildWater(map.water);
  if (water) root.add(water);
  // Everything else drawn with the raid's materials gets an unbaked `bake` now (their shader
  // reads it), before the doors are first batched.
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && m.defines?.WORLD_BAKE !== undefined && m.defines.PACKED_BAKE === undefined)
      withBake((o as THREE.Mesh).geometry);
  });
  const view: MapView = {
    root,
    chunks,
    sealed,
    instanced,
    baked: Promise.resolve(false),
    doors,
    movers,
    clock: 0,
    glass,
    glassBroken: map.glass.map(() => false),
    looks,
    doorBatch,
    batched: doors.map(() => false),
    doorStarts: [],
    knobs,
    restoreChunks: () => undefined,
  };
  batchDoors(view);
  // The baked shadows (light-bake.ts), when the map has a current bake: in the browser only.
  if (typeof window !== 'undefined' && opts.bake !== false)
    view.baked = loadBake(map, view)
      .then((ok) => {
        if (!ok) return ok;
        for (const chunk of lookChunks.values()) mergeLooks(chunk);
        // The doors at rest again, from their darkened meshes; those swinging stay out.
        const moving = view.batched.map((b) => !b);
        view.batched.fill(false);
        view.doorStarts.length = 0;
        batchDoors(view, moving);
        return ok;
      })
      .catch((e: unknown) => {
        // No file is normal (a map not baked yet); a file that fails to apply is a bug.
        if (import.meta.env?.DEV) console.error('the light bake failed to apply', e);
        return false;
      });
  if (opts.free) {
    // The chunks' own attributes so far: the bake reads them, so they go once it's settled.
    const free = freeOnceUploaded([chunks, sealed]);
    void view.baked.then(free);
    // Built again from the map, baked and freed again: a restored context uploads every
    // buffer afresh, and these have no arrays left to upload.
    view.restoreChunks = () => {
      const fresh = makeChunks();
      for (const [k, c] of chunks.children.entries()) {
        const mesh = c as THREE.Mesh;
        mesh.geometry.dispose();
        mesh.geometry = (fresh.children[k] as THREE.Mesh).geometry;
      }
      const again = freeOnceUploaded([chunks, sealed]);
      // Applying the bake again only sets what it set before, on the other parts.
      void loadBake(map, view)
        .catch(() => false)
        .then(again);
    };
  }
  return view;
}

/**
 * Draws each group of sealed faces (MapView.sealed) only while the eye is in its box. No one
 * outside the box can see them, so a view from anywhere else is the same without them.
 */
export function showSealed(view: MapView, eye: THREE.Vector3): void {
  const list = view.sealed.children;
  for (let i = 0; i < list.length; i++) {
    const m = list[i]!;
    const b = m.userData.box as number[];
    m.visible =
      eye.x >= b[0]! &&
      eye.y >= b[1]! &&
      eye.z >= b[2]! &&
      eye.x <= b[3]! &&
      eye.y <= b[4]! &&
      eye.z <= b[5]!;
  }
}

/**
 * Drops each chunk attribute's JS array once it's on the GPU and the returned function has
 * been called (PF-5): three keeps the array after uploading, so the merged map, most of a
 * raid's memory, was held twice. Attributes the bake adds later (its values, split faces) go
 * as they're uploaded. After this a chunk's geometry can't be read or uploaded again.
 */
function freeOnceUploaded(groups: readonly THREE.Group[]): () => void {
  let settled = false;
  /** Each attribute uploaded before the bake settled, and its version as uploaded. */
  const waiting = new Map<THREE.BufferAttribute, number>();
  const drop = (a: THREE.BufferAttribute): void => {
    // what was uploaded, for the perf report's memory count once the array is gone
    (a as { freedBytes?: number }).freedBytes = (
      a.array as ArrayLike<number> & { byteLength: number }
    ).byteLength;
    (a as { array: unknown }).array = null;
  };
  const watch = (a: THREE.BufferAttribute): void => {
    a.onUpload(() => (settled ? drop(a) : waiting.set(a, a.version)));
  };
  const attributes = (): THREE.BufferAttribute[] =>
    groups.flatMap((group) =>
      group.children.flatMap((c) =>
        Object.values((c as THREE.Mesh).geometry.attributes).filter(
          (a): a is THREE.BufferAttribute => a instanceof THREE.BufferAttribute,
        ),
      ),
    );
  const before = new Set(attributes());
  for (const a of before) watch(a);
  return () => {
    settled = true;
    const now = new Set(attributes());
    // Uploaded already, still the chunk's (a split chunk's old position and color aren't) and
    // unchanged since (the bake rewrites a chunk's own `bake`): those wait for their upload.
    for (const [a, version] of waiting) if (now.has(a) && a.version === version) drop(a);
    for (const a of now) if (!before.has(a)) watch(a);
    // Every upload callback shares this scope, so these would keep a split chunk's old
    // attributes (and their arrays) alive for the whole raid.
    waiting.clear();
    before.clear();
  };
}

/** Baked like the chunks, so a drawer matches the merged cabinet around it. */
function buildLook(shapes: readonly Shape[], light: Light): THREE.BufferGeometry {
  const b = new TriangleBuilder(true, undefined, light);
  for (const s of shapes) b.shape(s);
  return withBake(b.build());
}

/**
 * A chunk's colors as 4 bytes a vertex instead of 3 floats, the bake (unbaked: 255) in the
 * fourth, as its light's square root (light-bake.ts → lightByte; PF-7): the merged chunks are most of the map's vertices. sRGB-encoded, as the
 * content's colors are, so the dark shades keep their steps; the shader decodes them
 * (material.ts → PACKED_BAKE).
 */
export function packColors(g: THREE.BufferGeometry): void {
  const src = g.getAttribute('color').array as Float32Array;
  const n = src.length / 3;
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const c = Math.min(1, Math.max(0, src[i * 3 + k]!));
      const e = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      out[i * 4 + k] = Math.round(e * 255);
    }
    out[i * 4 + 3] = 255;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 4, true));
}

/**
 * Gives a geometry an unbaked `bake` (1 a vertex) if it has none, as the raid's materials
 * need. A float, so mergeGeometry copies it as it is.
 */
function withBake(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.getAttribute('bake') || !g.getAttribute('position')) return g;
  const n = g.getAttribute('position').count;
  g.setAttribute('bake', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
}

/** Shows each container's look for the sim's searched flag, merging its chunk's again. */
export function updateSearchedLooks(
  view: MapView,
  containers: readonly { id: string; searched?: boolean }[],
): void {
  if (!view.looks.size) return;
  for (let i = 0; i < containers.length; i++) {
    const c = containers[i]!;
    const look = view.looks.get(c.id);
    const searched = !!c.searched;
    if (!look || (look.here && look.shown === searched)) continue;
    look.here = true;
    look.shown = searched;
    if (!look.chunk.stale) staleLooks.push(look.chunk);
    look.chunk.stale = true;
  }
  for (let i = 0; i < staleLooks.length; i++) mergeLooks(staleLooks[i]!);
  staleLooks.length = 0;
}

/** The chunks updateSearchedLooks found changed, until it has merged them. */
const staleLooks: LookChunk[] = [];

function mergeLooks(chunk: LookChunk): void {
  chunk.stale = false;
  chunk.mesh.geometry.dispose();
  const here = chunk.looks.filter((l) => l.here);
  // A hidden mesh: nothing rolled in this chunk, so no draw call for it.
  chunk.mesh.visible = here.length > 0;
  chunk.mesh.geometry = here.length
    ? mergeGeometry(here.map((l) => (l.shown ? l.searched : l.closed)))
    : new THREE.BufferGeometry();
}

/**
 * Puts every door at rest (not swinging or rolling up, and not gone) in the batch, and
 * draws the others by themselves. Rebuilds the batch only when that changes.
 */
function batchDoors(view: MapView, moving?: readonly boolean[]): void {
  // The first time, and again once the bake has darkened the doors' own meshes: every
  // door's run laid out, with what doesn't move with the door (its colors) copied in.
  const fresh = view.doorStarts.length === 0 && view.doors.length > 0;
  if (fresh) layDoors(view);
  let changed = false;
  for (let i = 0; i < view.doors.length; i++) {
    const d = view.doors[i]!;
    const rest = d.pivot.visible && !moving?.[i];
    d.mesh.visible = !rest;
    if (view.batched[i] === rest && !fresh) continue;
    view.batched[i] = rest;
    if (!changed) {
      changed = true;
      view.root.updateMatrixWorld();
      rootInverse.copy(view.root.matrixWorld).invert();
    }
    placeDoor(view, i, rest);
  }
}

/** A fresh geometry for doorBatch: a run of vertices per door, nothing placed yet. */
function layDoors(view: MapView): void {
  const starts = view.doorStarts;
  starts.length = 0;
  starts.push(0);
  for (const d of view.doors)
    starts.push(starts.at(-1)! + d.mesh.geometry.getAttribute('position').count);
  const count = starts.at(-1)!;
  const out = new THREE.BufferGeometry();
  const first = view.doors[0]!.mesh.geometry;
  for (const name of Object.keys(first.attributes)) {
    const size = first.getAttribute(name).itemSize;
    const data = new Float32Array(count * size);
    if (name !== 'position' && name !== 'normal')
      view.doors.forEach((d, i) =>
        data.set(d.mesh.geometry.getAttribute(name).array as Float32Array, starts[i]! * size),
      );
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  view.doorBatch.geometry.dispose();
  view.doorBatch.geometry = out;
  // Doors all over the map in one mesh: its bounds would take in the map anyway.
  view.doorBatch.frustumCulled = false;
  view.doorBatch.visible = count > 0;
}

/** Writes one door's run in doorBatch: where it rests, or nothing while it moves. */
function placeDoor(view: MapView, i: number, rest: boolean): void {
  const from = view.doorStarts[i]!;
  const to = view.doorStarts[i + 1]!;
  const own = view.doors[i]!.mesh;
  const position = view.doorBatch.geometry.getAttribute('position') as THREE.BufferAttribute;
  const normal = view.doorBatch.geometry.getAttribute('normal') as THREE.BufferAttribute;
  if (rest) {
    doorMatrix.multiplyMatrices(rootInverse, own.matrixWorld);
    doorTurn.setFromMatrix4(doorMatrix);
    const pos = own.geometry.getAttribute('position');
    const nor = own.geometry.getAttribute('normal');
    for (let k = 0; k < to - from; k++) {
      doorPoint
        .fromBufferAttribute(pos, k)
        .applyMatrix4(doorMatrix)
        .toArray(position.array, (from + k) * 3);
      doorPoint
        .fromBufferAttribute(nor, k)
        .applyMatrix3(doorTurn)
        .toArray(normal.array, (from + k) * 3);
    }
    normal.addUpdateRange(from * 3, (to - from) * 3);
    normal.needsUpdate = true;
  } else (position.array as Float32Array).fill(0, from * 3, to * 3);
  position.addUpdateRange(from * 3, (to - from) * 3);
  position.needsUpdate = true;
}

const doorMatrix = new THREE.Matrix4();
const doorTurn = new THREE.Matrix3();
const doorPoint = new THREE.Vector3();
const rootInverse = new THREE.Matrix4();

/**
 * Non-indexed geometries end to end, each moved by its matrix if given. Normals are
 * turned by the matrix's 3 × 3 part, as the shaded material turns them, unnormalized.
 */
export function mergeGeometry(
  parts: readonly THREE.BufferGeometry[],
  matrices?: readonly THREE.Matrix4[],
): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const count = parts.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const names = parts[0] ? Object.keys(parts[0].attributes) : [];
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  for (const name of names) {
    const size = parts[0]!.getAttribute(name).itemSize;
    const data = new Float32Array(count * size);
    let at = 0;
    parts.forEach((g, k) => {
      const a = g.getAttribute(name);
      const m = matrices?.[k];
      if (m) turn.setFromMatrix4(m);
      for (let i = 0; i < a.count; i++, at += size) {
        if (m && name === 'position') v.fromBufferAttribute(a, i).applyMatrix4(m).toArray(data, at);
        else if (m && name === 'normal')
          v.fromBufferAttribute(a, i).applyMatrix3(turn).toArray(data, at);
        else for (let c = 0; c < size; c++) data[at + c] = a.array[i * size + c]!;
      }
    });
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.computeBoundingSphere();
  return out;
}

/**
 * One mesh per chunk: its terrain cells, every shape whose center is in it, and the stretches
 * of road (RD-1) that start in it, baked under `light` (the map's: shade.ts).
 */
/** Shapes smaller than this all round are detail: left out of far chunks. */
const DETAIL_SIZE = 0.5;
/** A chunk whose nearest point is this far from the camera is drawn without its detail. */
const DETAIL_FAR = 80;

function isDetail(s: Shape): boolean {
  const [x, y, z] = shapeExtent(s);
  return 2 * Math.max(x, y, z) < DETAIL_SIZE;
}

/**
 * Draws each chunk without its small detail (shapes under DETAIL_SIZE, last in the chunk)
 * while its nearest point is over DETAIL_FAR from the eye: a few pixels each there, in the
 * fog, and a large share of a far view's triangles.
 */
export function showDetail(view: MapView, eye: THREE.Vector3): void {
  const far2 = DETAIL_FAR * DETAIL_FAR;
  const list = view.chunks.children;
  for (let i = 0; i < list.length; i++) {
    const g = (list[i] as THREE.Mesh).geometry;
    const detail = g.userData.detail as number | undefined;
    const box = g.boundingBox;
    if (detail === undefined || !box) continue;
    const dx = Math.max(box.min.x - eye.x, 0, eye.x - box.max.x);
    const dy = Math.max(box.min.y - eye.y, 0, eye.y - box.max.y);
    const dz = Math.max(box.min.z - eye.z, 0, eye.z - box.max.z);
    g.drawRange.count = dx * dx + dy * dy + dz * dz > far2 ? detail : Infinity;
  }
}

const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();

/**
 * Leaves out the chunks whose box is out of the camera's view or past the fog. three tests a
 * sphere round each, which for a chunk with a tower in it reaches far past what's there, so
 * whole chunks nobody could see were drawn. The camera's matrices must be this frame's.
 */
export function cullChunks(view: MapView, camera: THREE.Camera): void {
  projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  const list = view.chunks.children;
  for (let i = 0; i < list.length; i++) {
    const m = list[i] as THREE.Mesh;
    const box = m.geometry.boundingBox;
    m.visible = !box || frustum.intersectsBox(box);
  }
}

export function buildChunks(
  terrain: HeightGridDef,
  terrainColor: number,
  shapes: readonly Shape[],
  roads: readonly CompiledRoad[] = [],
  cliffColor = terrainColor,
  light: Light = STUDIO_LIGHT,
  ground: { paint?: TerrainPaint | undefined; relief?: number } = {},
  cuts?: WallCuts,
): THREE.Group {
  const cells = Math.max(1, Math.round(CHUNK / terrain.cellSize));
  const size = cells * terrain.cellSize;
  const nx = Math.ceil(terrain.cols / cells);
  const nz = Math.ceil(terrain.rows / cells);
  const byChunk: Shape[][] = Array.from({ length: nx * nz }, () => []);
  for (const s of shapes) {
    const cx = Math.min(nx - 1, Math.max(0, Math.floor((s.x - terrain.minX) / size)));
    const cz = Math.min(nz - 1, Math.max(0, Math.floor((s.z - terrain.minZ) / size)));
    byChunk[cz * nx + cx]!.push(s);
  }
  // Each road's samples split into runs by the chunk each stretch starts in.
  const runs: { road: CompiledRoad; from: number; to: number }[][] = Array.from(
    { length: nx * nz },
    () => [],
  );
  const chunkOf = (x: number, z: number) =>
    Math.min(nz - 1, Math.max(0, Math.floor((z - terrain.minZ) / size))) * nx +
    Math.min(nx - 1, Math.max(0, Math.floor((x - terrain.minX) / size)));
  for (const road of roads) {
    const n = road.strip.length / 6;
    let from = 0;
    let at = chunkOf(road.strip[0]!, road.strip[2]!);
    for (let k = 1; k < n - 1; k++) {
      const c = chunkOf(road.strip[k * 6]!, road.strip[k * 6 + 2]!);
      if (c === at) continue;
      runs[at]!.push({ road, from, to: k });
      [from, at] = [k, c];
    }
    if (n > 1) runs[at]!.push({ road, from, to: n - 1 });
  }

  const group = new THREE.Group();
  const material = bakedMaterial();
  // Faces against a box or under the ground are left out: they can't be seen.
  const cull = new FaceCull(shapes, terrain);
  for (let cz = 0; cz < nz; cz++) {
    for (let cx = 0; cx < nx; cx++) {
      const b = new TriangleBuilder(true, cull, light, cuts);
      const i0 = cx * cells;
      const j0 = cz * cells;
      b.terrain(
        terrain,
        i0,
        Math.min(terrain.cols, i0 + cells),
        j0,
        Math.min(terrain.rows, j0 + cells),
        terrainColor,
        cliffColor,
        ground,
      );
      // Small detail last, so a far chunk can be drawn without it (showDetail).
      const own = byChunk[cz * nx + cx]!;
      for (const s of own) if (!isDetail(s)) b.shape(s);
      for (const r of runs[cz * nx + cx]!) b.strip(r.road.strip, r.from, r.to, r.road.color);
      const detail = b.vertices;
      for (const s of own) if (isDetail(s)) b.shape(s);
      const g = b.build();
      g.userData.detail = detail;
      g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, material);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  return group;
}

function buildInstanced(group: InstancedGroup, material: THREE.Material): THREE.InstancedMesh {
  const b = new TriangleBuilder(false);
  for (const s of group.shapes) b.shape(s);
  const mesh = new THREE.InstancedMesh(b.build(), material, group.placements.length);
  // White until the bake darkens it: there from the start, so its arrival doesn't
  // recompile the shader.
  mesh.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(group.placements.length * 3).fill(1),
    3,
  );
  const m = new THREE.Matrix4();
  const k = new THREE.Matrix4();
  group.placements.forEach((p, i) => {
    m.makeRotationY(p.yaw);
    if (p.scale !== undefined) m.multiply(k.makeScale(p.scale, p.scale, p.scale));
    mesh.setMatrixAt(i, m.setPosition(p.x, p.y, p.z));
  });
  mesh.computeBoundingSphere();
  mesh.matrixAutoUpdate = false;
  mesh.name = group.prefab;
  return mesh;
}

/**
 * Swings each drawn door towards the sim's open (on the side it opened to) or closed, over
 * SWING seconds.
 */
export function updateDoors(
  view: MapView,
  doors: readonly {
    open: boolean;
    flipped?: boolean;
    gone?: boolean;
    opening?: number;
    openingFor?: number;
    shutsAt?: number;
  }[],
  dt: number,
  tick = 0,
): void {
  view.clock += dt;
  for (const m of view.movers) {
    const s = doors[m.door];
    const t = s ? openingProgress(s) : 0;
    // Hidden on arrival: the map's own copy of what it became is the solid one.
    m.mesh.visible = t < 1;
    m.mesh.position.set(m.x + m.travel[0] * t, m.y + m.travel[1] * t, m.z + m.travel[2] * t);
  }
  for (let i = 0; i < view.doors.length; i++) {
    const d = view.doors[i]!;
    const s = doors[i];
    moving[i] = false;
    if (d.lamp) d.lamp.color.setHex(lampColor(s, view.clock, tick));
    if (d.roll) {
      const r = d.roll;
      // Up as it opens, and down again if it shuts after a while.
      const to = s?.gone ? 1 : 0;
      moving[i] = r.shown !== to;
      if (moving[i])
        r.shown = to ? Math.min(1, r.shown + dt / ROLL) : Math.max(0, r.shown - dt / ROLL);
      const left = 1 - r.shown * (1 - ROLLED);
      d.pivot.scale.y = left;
      d.pivot.position.y = r.y + r.height * (1 - left);
      d.pivot.visible = r.shown < 1;
      continue;
    }
    // A door that vanished (opened by its switch) is gone from its doorway.
    const here = !s?.gone;
    if (d.pivot.visible !== here) {
      d.pivot.visible = here;
      if (view.knobs) placeKnobs(view.knobs, d);
    }
    const target = s?.open ? (s.flipped ? -1 : 1) : 0;
    if (d.shown === target) continue;
    moving[i] = true;
    const step = dt / SWING;
    d.shown =
      target > d.shown ? Math.min(target, d.shown + step) : Math.max(target, d.shown - step);
    // Eased out, so it slows into the wall.
    const a = Math.abs(d.shown);
    const t = Math.sign(d.shown) * (1 - (1 - a) * (1 - a));
    d.pivot.rotation.y = d.yaw + d.turn * t;
    if (view.knobs) placeKnobs(view.knobs, d);
  }
  batchDoors(view, moving);
}

/** Which doors updateDoors moved this frame, by door index. */
const moving: boolean[] = [];

function lampColor(
  s: { open: boolean; opening?: number; shutsAt?: number } | undefined,
  clock: number,
  tick: number,
): number {
  // Flashing again for its last seconds, before it shuts.
  const closing = s?.shutsAt !== undefined && s.shutsAt - tick < LAMP_WARNS * TICK_RATE;
  if (s?.open && !closing) return LAMP_OPEN;
  if (s?.opening === undefined && !closing) return LAMP_IDLE;
  return (clock * LAMP_RATE) % 1 < 0.5 ? LAMP_FLASH : LAMP_DARK;
}

/** A door's lamp: lit, so it reads at a distance, and with a color of its own to change. */
function buildLamp(door: CompiledDoor, root: THREE.Object3D): THREE.MeshBasicMaterial {
  const { pos, size } = door.lamp!;
  const material = new THREE.MeshBasicMaterial({ color: LAMP_IDLE });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  const at = new THREE.Group();
  at.position.set(door.x, door.y, door.z);
  at.rotation.y = door.yaw;
  mesh.position.set(pos[0], pos[1] + size[1] / 2, pos[2]);
  at.add(mesh);
  root.add(at);
  return material;
}

/**
 * See-through and flat, drawn after what's solid and leaving the depth buffer alone. One-sided:
 * a pane is a box, so the face toward the camera is there from either side, and drawing the
 * far face too would tint what's behind it twice.
 */
function clearMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: GLASS_OPACITY,
    depthWrite: false,
  });
}

/**
 * Ordinary glass: clear in the middle, with a bright border and slanting glare to show it's
 * there. For UNIT_PANE only, as the shader reads a pane's size from its matrix's scale: the
 * border is as wide on every pane, and the glare keeps its slant.
 */
export function glassMaterial(): THREE.MeshBasicMaterial {
  const material = clearMaterial();
  material.onBeforeCompile = paneShader;
  return material;
}

function paneShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec2 vPane;
      varying vec2 vPaneSize;
      varying float vPaneFace;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      mat4 paneMatrix = modelMatrix;
      #ifdef USE_INSTANCING
        paneMatrix = modelMatrix * instanceMatrix;
      #endif
      vPaneSize = vec2(length(paneMatrix[0].xyz), length(paneMatrix[1].xyz));
      vPane = vec2(position.x, position.y - 0.5) * vPaneSize;
      vPaneFace = abs(normal.z);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec2 vPane;
      varying vec2 vPaneSize;
      varying float vPaneFace;`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 inset = vPaneSize * 0.5 - abs(vPane);
      float border = min(0.035, min(vPaneSize.x, vPaneSize.y) * 0.06);
      vec2 blur = fwidth(vPane) + 1e-5;
      vec2 rim = 1.0 - smoothstep(vec2(border), border + blur, inset);
      float edge = max(rim.x, rim.y);
      // two streaks through the middle of the pane, again along a long one
      float slant = (vPane.x + vPane.y * 0.7) / (max(vPaneSize.y, 0.01) * 1.6);
      float soft = fwidth(slant) + 1e-5;
      float across = fract(slant + 0.5) - 0.5;
      float glare = 1.0 - smoothstep(0.06, 0.06 + soft, abs(across + 0.03));
      glare = max(glare, 1.0 - smoothstep(0.015, 0.015 + soft, abs(across - 0.075)));
      float cue = max(edge * ${GLASS_EDGE.toFixed(2)}, glare * ${GLASS_GLARE.toFixed(2)}) * vPaneFace;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), cue);
      diffuseColor.a += cue;`,
    );
}

/** A pane's place and size, for a unit cube with its bottom at 0. */
function glassMatrix(g: CompiledGlass, m: THREE.Matrix4): THREE.Matrix4 {
  return m
    .makeRotationY(g.yaw)
    .scale(new THREE.Vector3(g.width, g.height, g.thickness))
    .setPosition(g.x, g.y, g.z);
}

const UNIT_PANE = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

/** The size of a square of the wire grid in bulletproof glass, and how thick its wire is, in meters. */
const WIRE_GRID = 0.16;
const WIRE = 0.012;

/** One square of the grid: thin tinted glass, with nearly solid wire along two edges. */
function wireTexture(): THREE.DataTexture {
  const n = 64;
  const wire = Math.round((WIRE / WIRE_GRID) * n);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const on = x < wire || y < wire;
      const shade = on ? 95 : 255;
      data.set([shade, shade, shade, on ? 225 : 45], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  // Averaged with distance, so far panes read as evenly darker instead of shimmering.
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** A bulletproof pane in its own frame, the grid in meters so every pane's squares match. */
function wiredPane(g: CompiledGlass): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(g.width, g.height, g.thickness).translate(
    0,
    g.height / 2,
    0,
  );
  const p = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const color = new Float32Array(p.count * 3);
  const tint = new THREE.Color(g.color);
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(normal.getX(i)) > 0.5;
    const flat = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(
      i,
      (side ? p.getZ(i) : p.getX(i)) / WIRE_GRID,
      (flat ? p.getZ(i) : p.getY(i)) / WIRE_GRID,
    );
    tint.toArray(color, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

function wiredMaterial(): THREE.MeshBasicMaterial {
  const material = clearMaterial();
  material.opacity = 1;
  material.map = wireTexture();
  material.vertexColors = true;
  return material;
}

/**
 * The bulletproof panes, with their wire grid so nobody takes them for glass that breaks:
 * one draw call for them all, and none on a map without any.
 */
function buildBulletproof(panes: readonly CompiledGlass[]): THREE.Mesh {
  const geometry = mergeGeometry(
    panes.map((g) => wiredPane(g).toNonIndexed()),
    panes.map((g) => new THREE.Matrix4().makeRotationY(g.yaw).setPosition(g.x, g.y, g.z)),
  );
  const mesh = new THREE.Mesh(geometry, wiredMaterial());
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  mesh.name = 'bulletproof-glass';
  return mesh;
}

/**
 * All the panes as one instanced mesh, each its own tint: one draw call. A bulletproof one
 * keeps its place in it, so the indices are the sim's, at no size (buildBulletproof draws it).
 */
function buildGlass(glass: readonly CompiledGlass[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(UNIT_PANE, glassMaterial(), glass.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  glass.forEach((g, i) => {
    mesh.setMatrixAt(i, g.bulletproof ? glassMatrix(g, m).scale(NO_SIZE) : glassMatrix(g, m));
    mesh.setColorAt(i, c.setHex(g.color));
  });
  mesh.computeBoundingSphere();
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  mesh.name = 'glass';
  return mesh;
}

/**
 * One pane on its own, with a material of its own tint, as the editor draws it. Its own
 * geometry too, as the editor disposes what it drew.
 */
export function buildGlassPane(g: CompiledGlass): THREE.Mesh {
  if (g.bulletproof) {
    const pane = new THREE.Mesh(wiredPane(g), wiredMaterial());
    pane.position.set(g.x, g.y, g.z);
    pane.rotation.y = g.yaw;
    pane.renderOrder = 1;
    pane.name = g.id;
    return pane;
  }
  const material = glassMaterial();
  material.color.setHex(g.color);
  const mesh = new THREE.Mesh(UNIT_PANE.clone(), material);
  glassMatrix(g, mesh.matrix).decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.renderOrder = 1;
  mesh.name = g.id;
  return mesh;
}

/** Stops drawing panes the sim has broken. Cheap when nothing changed. */
export function updateGlass(view: MapView, broken: readonly boolean[]): void {
  if (!view.glass) return;
  let changed = false;
  for (let i = 0; i < view.glassBroken.length; i++) {
    if (!broken[i] || view.glassBroken[i]) continue;
    view.glassBroken[i] = true;
    view.glass.setMatrixAt(i, ZERO_MATRIX);
    changed = true;
  }
  if (changed) view.glass.instanceMatrix.needsUpdate = true;
}

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const NO_SIZE = new THREE.Vector3(0, 0, 0);

/** How far a door is drawn into its frame, past the sides and top. */
const DOOR_LAP = 0.025;

/** A doorknob's color, its height up the door and how far in from the door's free edge. */
const KNOB_COLOR = 0xa8905c;
const KNOB_HEIGHT = 1;
const KNOB_INSET = 0.09;
/** Its outline from the door out to its tip: how wide, and how far out. */
const KNOB_RINGS = [
  [0.016, 0],
  [0.035, 0.044],
  [0, 0.064],
] as const;
const KNOB_SIDES = 6;

/**
 * A restroom door's vacant sign, over the knob: a steel plate, its green window (vacant) and
 * the thumb turn under it. Half width, half height, how far out, how far up, color.
 */
const VACANCY_HEIGHT = 1.16;
const VACANCY = [
  [0.05, 0.075, 0.008, 0, 0xc3c7c8],
  [0.036, 0.02, 0.012, 0.036, 0x3f9a52],
  [0.01, 0.03, 0.024, -0.03, 0x8f9496],
] as const;

/** One doorknob, sticking out along +z from the door's face at 0. */
function buildKnob(): THREE.BufferGeometry {
  const b = new TriangleBuilder(false);
  const at = ([r, z]: readonly [number, number], k: number): THREE.Vector3 => {
    const a = (k / KNOB_SIDES) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  };
  for (let i = 0; i + 1 < KNOB_RINGS.length; i++) {
    const near = KNOB_RINGS[i]!;
    const far = KNOB_RINGS[i + 1]!;
    for (let k = 0; k < KNOB_SIDES; k++) {
      b.tri(at(near, k), at(near, k + 1), at(far, k + 1), KNOB_COLOR);
      // At the tip these have no size, and tri() leaves them out.
      b.tri(at(near, k), at(far, k + 1), at(far, k), KNOB_COLOR);
    }
  }
  return b.build();
}

/** Where a door's knobs go on its pivot, one each side. None on what isn't a plain door. */
function knobPlaces(door: CompiledDoor): THREE.Matrix4[] {
  if (door.look || door.rollUp || door.noKnob) return [];
  const x = (door.hinge === 'left' ? 1 : -1) * (door.width - KNOB_INSET);
  return [0, Math.PI].map((turn) =>
    new THREE.Matrix4()
      .makeRotationY(turn)
      .setPosition(x, KNOB_HEIGHT, (turn ? -1 : 1) * (door.thickness / 2)),
  );
}

/** Moves a door's knobs to where its pivot is, or hides them with it. */
function placeKnobs(mesh: THREE.InstancedMesh, d: DoorView): void {
  if (!d.knobs.length) return;
  d.pivot.updateMatrix();
  for (let k = 0; k < d.knobs.length; k++) {
    if (d.pivot.visible) knobMatrix.multiplyMatrices(d.pivot.matrix, d.knobs[k]!);
    mesh.setMatrixAt(d.firstKnob + k, d.pivot.visible ? knobMatrix : ZERO_MATRIX);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

const knobMatrix = new THREE.Matrix4();

/** A door as the editor draws it: buildDoorPanel with its knobs in the same mesh. */
export function buildDoor(door: CompiledDoor, material: THREE.Material): THREE.Object3D {
  const pivot = buildDoorPanel(door, material);
  const places = knobPlaces(door);
  if (!places.length) return pivot;
  const panel = pivot.children[0] as THREE.Mesh;
  const knob = buildKnob();
  const plain = panel.geometry;
  panel.geometry = mergeGeometry(
    [plain, ...places.map(() => knob)],
    [new THREE.Matrix4(), ...places],
  );
  plain.dispose();
  return pivot;
}

/** A pivot at the hinge holding the door panel. Seen from +z, a left hinge is at −x. */
function buildDoorPanel(door: CompiledDoor, material: THREE.Material): THREE.Object3D {
  if (door.look) {
    // Something blocking the way (a door's look): its prefab where the door is. It never
    // swings, so it hangs from its own middle, which updateDoors leaves be.
    const look = new TriangleBuilder(false);
    for (const s of door.look) look.shape(s);
    const at = new THREE.Group();
    at.position.set(door.x, door.y, door.z);
    at.rotation.y = door.yaw;
    at.add(new THREE.Mesh(look.build(), material));
    at.name = door.id;
    return at;
  }
  const side = door.hinge === 'left' ? -1 : 1;
  // Maps size a door a hair under its doorway; drawn lapping into the frame, no light shows
  // round its edge.
  const lap = door.rollUp ? 0 : DOOR_LAP;
  const b = new TriangleBuilder(false);
  b.shape({
    kind: 'box',
    x: (-side * door.width) / 2,
    y: (door.height + lap) / 2,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    color: door.color,
    hx: door.width / 2 + lap,
    hy: (door.height + lap) / 2,
    hz: door.thickness / 2,
  });
  if (door.vacancy) {
    const x = -side * (door.width - KNOB_INSET);
    for (const face of [1, -1])
      for (const [hx, hy, out, dy, color] of VACANCY)
        b.shape({
          kind: 'box',
          x,
          y: VACANCY_HEIGHT + dy,
          z: face * (door.thickness / 2 + out / 2),
          yaw: 0,
          pitch: 0,
          roll: 0,
          color,
          hx,
          hy,
          hz: out / 2,
        });
  }
  const pivot = new THREE.Group();
  const c = Math.cos(door.yaw);
  const s = Math.sin(door.yaw);
  const hinge = (side * door.width) / 2;
  pivot.position.set(door.x + hinge * c, door.y, door.z - hinge * s);
  // Open swings the free edge towards +z.
  pivot.rotation.y = door.yaw + (door.open ? (side * Math.PI) / 2 : 0);
  pivot.add(new THREE.Mesh(b.build(), material));
  pivot.name = door.id;
  return pivot;
}

/**
 * Every body of water as one see-through mesh (MT-1): a flat rectangle each at its level,
 * colored and faded per body through vertex colors with alpha. One draw call; null with
 * none. Seen from both sides, so it shows from under the surface too.
 */
export function buildWater(water: readonly CompiledWater[]): THREE.Mesh | null {
  if (!water.length) return null;
  const pos = new Float32Array(water.length * 18);
  const col = new Float32Array(water.length * 24);
  const c = new THREE.Color();
  water.forEach((w, k) => {
    const cos = Math.cos(w.yaw);
    const sin = Math.sin(w.yaw);
    // Corners in its frame, then into the world as compile's place() does.
    const corners = [
      [-w.hx, -w.hz],
      [w.hx, -w.hz],
      [w.hx, w.hz],
      [-w.hx, -w.hz],
      [w.hx, w.hz],
      [-w.hx, w.hz],
    ] as const;
    c.setHex(w.color);
    corners.forEach(([lx, lz], i) => {
      pos.set([w.x + lx * cos + lz * sin, w.level, w.z - lx * sin + lz * cos], k * 18 + i * 3);
      col.set([c.r, c.g, c.b, w.opacity], k * 24 + i * 4);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // one pass, not three's two, which flag the material for a new program each time, every
      // frame: a flat surface looks the same
      forceSinglePass: true,
    }),
  );
  mesh.name = 'water';
  mesh.matrixAutoUpdate = false;
  return mesh;
}
