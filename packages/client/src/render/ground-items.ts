import {
  suitsHold,
  CROWN,
  itemDef,
  layDown,
  modelShapes,
  type GroundHold,
  type GroundItem,
  type Item,
  type ItemDb,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { itemMaterial } from './material';

/** How much lighter the item the use button would take is drawn. */
const LIT = 1.6;

/** The side of a cell, in meters: the items in one are one mesh. */
const CELL = 32;

/** The items lying in one cell of the map, merged into one mesh. */
interface Cell {
  mesh: THREE.Mesh;
  /** What the mesh was built from, and each one's item then. */
  drawn: GroundItem[];
  items: Item[];
  /** Where each drawn item's vertices start in the mesh, and one past the last item's. */
  starts: number[];
  /** What lies in the cell now, while the list is being looked over. */
  next: GroundItem[];
}

/**
 * Items on the ground, drawn with their models (session 18b) merged into one mesh per cell
 * of the map, so a drop or a pickup rebuilds its own cell and not every item in the raid,
 * and cells out of view aren't drawn. Rebuilt only when the list changes, which is checked
 * each tick by comparing the items. Guns, knives and magazines lie on their side, body
 * armor, rigs and backpacks on their back; everything else stands as modeled, its lowest
 * point on the ground. A loot item with a `lean` (a painting) that a loose spot placed
 * facing a way stands on its picture's bottom edge, tipped back by the lean, its back's top
 * on the spot's point. One that furniture holds (GroundItem.hold) hangs, stands or is worn there.
 */
export class GroundItems {
  readonly root = new THREE.Group();
  private readonly material = itemMaterial();
  private readonly cells = new Map<number, Cell>();
  /** Each item's model, laid down, by item id. */
  private readonly laid = new Map<string, THREE.BufferGeometry>();
  private drawn: GroundItem[] = [];
  /** Each drawn one's item, so an item swapped in place on the ground counts as a change. */
  private drawnItems: Item[] = [];
  /** Each drawn item's cell, and its place in that cell's list. */
  private cellOf: Cell[] = [];
  private localOf: number[] = [];
  private lit = -1;
  /** Set when every cell wants building again (the shading changed). */
  private stale = false;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  /**
   * How dark an item lying at a point is drawn (LT-2b: StandingLight), or null for none.
   * Each item's is worked out once, when it first lies there.
   */
  private shadeAt: ((x: number, y: number, z: number) => number) | null = null;
  private readonly shades = new WeakMap<GroundItem, number>();

  /** How many cells the last update built again: for tests. */
  rebuilt = 0;

  constructor(private readonly items: ItemDb) {}

  /** Darkens items by where they lie from now on, the ones already down included. */
  setShade(at: (x: number, y: number, z: number) => number): void {
    this.shadeAt = at;
    this.stale = true;
  }

  /** Call once per tick. `lit`: the index of the item the use button would take, or -1. */
  update(ground: readonly GroundItem[], lit: number): void {
    this.rebuilt = 0;
    if (this.changed(ground)) {
      // Unlit first: a cell that isn't built again keeps its colors.
      if (this.lit >= 0 && this.lit < this.drawn.length) this.color(this.lit, 1 / LIT);
      this.lit = -1;
      this.rebuild(ground);
    }
    if (lit !== this.lit) {
      if (this.lit >= 0 && this.lit < this.drawn.length) this.color(this.lit, 1 / LIT);
      if (lit >= 0 && lit < this.drawn.length) this.color(lit, LIT);
    }
    this.lit = lit;
  }

  private changed(ground: readonly GroundItem[]): boolean {
    if (this.stale || ground.length !== this.drawn.length) return true;
    for (let i = 0; i < ground.length; i++) {
      const g = ground[i]!;
      if (g !== this.drawn[i] || g.item !== this.drawnItems[i]) return true;
    }
    return false;
  }

  /**
   * An item's model as it lies on the ground: centered on its origin, resting on y = 0. Placed
   * and leaning, it faces +z with its back's top edge at z = 0 instead.
   */
  private laidDown(id: string, placed: boolean, hold?: GroundHold): THREE.BufferGeometry {
    const def = itemDef(this.items, id);
    const lean = placed && def.type === 'loot' ? def.lean : undefined;
    if (hold && !suitsHold(def, hold)) hold = undefined;
    const key = hold ? `${id}#${hold}` : lean === undefined ? id : `${id}#lean`;
    let g = this.laid.get(key);
    if (g) return g;
    const b = new TriangleBuilder(false);
    for (const s of modelShapes(def.model)) b.shape(s);
    g = b.build();
    if (hold) {
      this.held(g, hold, def.type === 'armor' && def.slot === 'helmet');
      this.laid.set(key, g);
      return g;
    }
    if (lean !== undefined) {
      // Face up and top at -z, turned upright facing +z, then tipped back by the lean.
      g.rotateX(((90 - lean) * Math.PI) / 180);
      g.computeBoundingBox();
      const box = g.boundingBox!;
      g.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -box.min.z);
      this.laid.set(key, g);
      return g;
    }
    // As the sim sizes it for a drop (layDown).
    const lay = layDown(def);
    if (lay === 'side') g.rotateZ(Math.PI / 2);
    else if (lay === 'back') g.rotateX(Math.PI / 2);
    g.computeBoundingBox();
    const box = g.boundingBox!;
    g.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    this.laid.set(key, g);
    return g;
  }

  /**
   * Turns a model to how furniture holds it, facing +z (a loot spawn's `hold`). Guns are
   * modeled muzzle to -z with their bore at y = 0, armor where it's worn, facing -z.
   */
  private held(g: THREE.BufferGeometry, hold: GroundHold, helmet: boolean): void {
    if (hold === 'wall') g.rotateY(Math.PI / 2);
    else if (hold === 'rack') g.rotateX(Math.PI / 2).rotateY(Math.PI);
    else g.rotateY(Math.PI);
    g.computeBoundingBox();
    const box = g.boundingBox!;
    const x = -(box.min.x + box.max.x) / 2;
    if (hold === 'wall') g.translate(x, 0, -box.min.z);
    else if (hold === 'rack') g.translate(x, -box.min.y, 0);
    else g.translate(x, helmet ? CROWN - box.max.y : -box.min.y, -(box.min.z + box.max.z) / 2);
  }

  /** Sorts the list into cells, and builds again the cells whose items changed. */
  private rebuild(ground: readonly GroundItem[]): void {
    this.drawn = ground.slice();
    this.drawnItems = ground.map((g) => g.item);
    this.cellOf.length = this.localOf.length = 0;
    for (const cell of this.cells.values()) cell.next.length = 0;
    for (const g of ground) {
      const key = (Math.floor(g.x / CELL) + 32768) * 65536 + Math.floor(g.z / CELL) + 32768;
      let cell = this.cells.get(key);
      if (!cell) {
        const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
        mesh.matrixAutoUpdate = false;
        this.root.add(mesh);
        cell = { mesh, drawn: [], items: [], starts: [0], next: [] };
        this.cells.set(key, cell);
      }
      this.cellOf.push(cell);
      this.localOf.push(cell.next.length);
      cell.next.push(g);
    }
    for (const [key, cell] of this.cells) {
      if (!cell.next.length) {
        this.root.remove(cell.mesh);
        cell.mesh.geometry.dispose();
        this.cells.delete(key);
      } else if (this.stale || cellChanged(cell)) {
        this.build(cell);
        this.rebuilt++;
      }
    }
    this.stale = false;
  }

  /** One cell's mesh, from what lies in it now. */
  private build(cell: Cell): void {
    const ground = (cell.drawn = cell.next.slice());
    cell.items = ground.map((g) => g.item);
    const parts = ground.map((g) => this.laidDown(g.item.item, g.placed === true, g.hold));
    const starts = (cell.starts = [0]);
    for (const p of parts) starts.push(starts.at(-1)! + p.getAttribute('position').count);
    const n = starts.at(-1)!;
    const position = new Float32Array(n * 3);
    const normal = new Float32Array(n * 3);
    const color = new Float32Array(n * 3);
    for (let i = 0; i < ground.length; i++) {
      const g = ground[i]!;
      const src = parts[i]!;
      this.m.compose(this.p.set(g.x, g.y, g.z), this.q.setFromAxisAngle(this.up, g.yaw), ONE);
      const pos = src.getAttribute('position');
      const nor = src.getAttribute('normal');
      const start = starts[i]!;
      for (let k = 0; k < pos.count; k++) {
        this.v
          .fromBufferAttribute(pos, k)
          .applyMatrix4(this.m)
          .toArray(position, (start + k) * 3);
        this.v
          .fromBufferAttribute(nor, k)
          .applyQuaternion(this.q)
          .toArray(normal, (start + k) * 3);
      }
      color.set(src.getAttribute('color').array, start * 3);
      if (this.shadeAt) {
        let f = this.shades.get(g);
        if (f === undefined) {
          f = this.shadeAt(g.x, g.y, g.z);
          this.shades.set(g, f);
        }
        for (let j = start * 3; j < starts[i + 1]! * 3; j++) color[j]! *= f;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    // Its own bounds, so a cell out of view isn't drawn.
    geo.computeBoundingSphere();
    cell.mesh.geometry.dispose();
    cell.mesh.geometry = geo;
  }

  /** Multiplies one drawn item's colors by k. */
  private color(i: number, k: number): void {
    const cell = this.cellOf[i]!;
    const local = this.localOf[i]!;
    const attr = cell.mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const from = cell.starts[local]! * 3;
    const to = cell.starts[local + 1]! * 3;
    for (let j = from; j < to; j++) a[j]! *= k;
    // Only this item's: ranges add up until three uploads them.
    attr.addUpdateRange(from, to - from);
    attr.needsUpdate = true;
  }
}

/** Whether what lies in a cell differs from what its mesh was built from. */
function cellChanged(cell: Cell): boolean {
  if (cell.next.length !== cell.drawn.length) return true;
  for (let i = 0; i < cell.next.length; i++) {
    const g = cell.next[i]!;
    if (g !== cell.drawn[i] || g.item !== cell.items[i]) return true;
  }
  return false;
}

const ONE = new THREE.Vector3(1, 1, 1);
