import * as THREE from 'three';
import { mergeGeometry } from '../render/map';

/** The side of a batch's square of ground, meters: what's off screen is skipped by the square. */
const CELL = 120;
/** This many placements of one shape in a square are drawn as instances of it. */
const INSTANCES = 10;

/**
 * Draws the map editor's objects in batches. The editor keeps an object for each node, to pick
 * and move it; drawn one by one, a wooded map is tens of thousands of draw calls. So those of
 * `material` are hidden (a hidden object is still picked: rays don't look at `visible`) and
 * drawn here instead, by squares of ground: shapes placed many times as instances, the rest
 * merged. What's being dragged is lifted out, and drawn as itself until the next build.
 */
export class Batches {
  readonly group = new THREE.Group();
  private readonly cells = new Map<string, THREE.Mesh[]>();
  private readonly drawn = new Map<string, THREE.Object3D[]>();

  constructor(private readonly material: THREE.Material) {}

  /** Takes over the drawing of everything in `root` (its world matrices up to date). */
  build(root: THREE.Object3D): void {
    this.clear();
    this.take(root);
    for (const key of this.cells.keys()) this.draw(key);
  }

  /** Draws these meshes as themselves again, where they are and as they move. */
  lift(meshes: ReadonlySet<THREE.Object3D>): void {
    for (const [key, all] of this.cells) {
      const rest = all.filter((m) => !meshes.has(m));
      if (rest.length === all.length) continue;
      for (const m of all) if (meshes.has(m)) reveal(m);
      this.cells.set(key, rest);
      this.draw(key);
    }
  }

  private clear(): void {
    for (const key of this.drawn.keys()) this.erase(key);
    this.cells.clear();
  }

  /** Hides what's batched under `o`; returns whether anything under it is still drawn itself. */
  private take(o: THREE.Object3D): boolean {
    let own = false;
    if (o instanceof THREE.Mesh) {
      // A mesh with others in it isn't hidden, which would hide them too.
      const plain = !o.children.length && !(o.geometry as THREE.BufferGeometry).index;
      if (o.material === this.material && plain) {
        const e = o.matrixWorld.elements;
        const key = `${Math.floor(e[12]! / CELL)},${Math.floor(e[14]! / CELL)}`;
        const cell = this.cells.get(key);
        if (cell) cell.push(o);
        else this.cells.set(key, [o]);
      } else own = true;
    } else if (!(o instanceof THREE.Group)) own = true;
    for (const c of o.children) if (this.take(c)) own = true;
    o.visible = own;
    return own;
  }

  private erase(key: string): void {
    for (const m of this.drawn.get(key) ?? []) {
      this.group.remove(m);
      if (m instanceof THREE.InstancedMesh) m.dispose();
      else (m as THREE.Mesh).geometry.dispose();
    }
    this.drawn.delete(key);
  }

  private draw(key: string): void {
    this.erase(key);
    const by = new Map<THREE.BufferGeometry, THREE.Mesh[]>();
    for (const m of this.cells.get(key)!) {
      const g = m.geometry as THREE.BufferGeometry;
      const same = by.get(g);
      if (same) same.push(m);
      else by.set(g, [m]);
    }
    const out: THREE.Object3D[] = [];
    const single: THREE.Mesh[] = [];
    for (const [g, meshes] of by) {
      if (meshes.length < INSTANCES) {
        single.push(...meshes);
        continue;
      }
      const many = new THREE.InstancedMesh(g, this.material, meshes.length);
      meshes.forEach((m, i) => many.setMatrixAt(i, m.matrixWorld));
      out.push(many);
    }
    if (single.length)
      out.push(
        new THREE.Mesh(
          mergeGeometry(
            single.map((m) => m.geometry as THREE.BufferGeometry),
            single.map((m) => m.matrixWorld),
          ),
          this.material,
        ),
      );
    for (const m of out) {
      m.raycast = () => {};
      this.group.add(m);
    }
    this.drawn.set(key, out);
  }
}

/** Shows an object and all it's in. */
export function reveal(o: THREE.Object3D): void {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) p.visible = true;
}
