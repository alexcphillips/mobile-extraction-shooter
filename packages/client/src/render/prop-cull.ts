import * as THREE from 'three';

/**
 * Draws only the instanced props a camera could see. Each instanced mesh holds every copy of
 * one prop across the whole map, so its bounds take in the map and three draws all of them
 * whenever any is on screen. This keeps each mesh's full matrices and colors and, whenever
 * the camera has moved or turned enough, packs the copies within reach and in front of it to
 * the front of the mesh's buffers (count = how many), so the draw calls stay as they were.
 *
 * The test is looser than the camera, by MOVE in reach and TURN in angle, so the props kept
 * still cover the view until the next pack. Nothing here allocates per frame.
 */

/** How far the camera moves, in meters, before the props are packed again. */
const MOVE = 2;
/** How far it turns, in radians, before they're packed again. */
const TURN = (12 * Math.PI) / 180;
/**
 * A view this much narrower than the one packed for (a scope's zoom) is packed for by
 * itself; anything between draws from the wider pack, so aiming in and out, where the field
 * of view changes every frame, packs nothing.
 */
const NARROW = 0.5;

interface Culled {
  mesh: THREE.InstancedMesh;
  /** Every copy's matrix and color, in the map's order (what the bake writes by index). */
  matrices: Float32Array;
  colors: Float32Array;
  /** Every copy's bounding sphere: center x, y, z and radius. */
  spheres: Float32Array;
  total: number;
}

const FULL = Symbol('full colors');

/**
 * A prop mesh's colors in the map's order, wherever its copies are drawn from: the bake
 * writes here. Call propColorsChanged after.
 */
export function propColors(mesh: THREE.InstancedMesh): Float32Array {
  const full = (mesh.userData as { [FULL]?: Float32Array })[FULL];
  return full ?? (mesh.instanceColor!.array as Float32Array);
}

/** Marks a prop mesh's colors changed, for propColors' writers. */
export function propColorsChanged(mesh: THREE.InstancedMesh): void {
  mesh.instanceColor!.needsUpdate = true;
  (mesh.userData as { propsDirty?: boolean }).propsDirty = true;
}

const sphere = new THREE.Sphere();
const projView = new THREE.Matrix4();
const frustum = new THREE.Frustum();
const wide = new THREE.PerspectiveCamera();
const center = new THREE.Vector3();
const forward = new THREE.Vector3();
const eye = new THREE.Vector3();

export class PropCuller {
  private readonly list: Culled[] = [];
  private readonly at = new THREE.Vector3(Infinity, 0, 0);
  private readonly facing = new THREE.Vector3();
  /** The field of view packed for, and the widest any camera has had. */
  private fov = 0;
  private widest = 0;
  private aspect = 0;
  /** Copies drawn after the last pack, of how many: for the perf page and tests. */
  drawn = 0;
  total = 0;

  /** reach: the far plane (the fog's end); nothing past it is drawn anyway. */
  constructor(
    meshes: readonly THREE.InstancedMesh[],
    private readonly reach: number,
  ) {
    for (const mesh of meshes) {
      const total = mesh.count;
      const matrices = (mesh.instanceMatrix.array as Float32Array).slice(0, total * 16);
      const colors = mesh.instanceColor
        ? (mesh.instanceColor.array as Float32Array).slice(0, total * 3)
        : new Float32Array(total * 3).fill(1);
      (mesh.userData as { [FULL]?: Float32Array })[FULL] = colors;
      mesh.geometry.computeBoundingSphere();
      const g = mesh.geometry.boundingSphere!;
      const spheres = new Float32Array(total * 4);
      const m = new THREE.Matrix4();
      for (let i = 0; i < total; i++) {
        m.fromArray(matrices, i * 16);
        center.copy(g.center).applyMatrix4(m);
        spheres[i * 4] = center.x;
        spheres[i * 4 + 1] = center.y;
        spheres[i * 4 + 2] = center.z;
        spheres[i * 4 + 3] = g.radius * m.getMaxScaleOnAxis();
      }
      // Its own culling now: three's would test the whole map's bounds.
      mesh.frustumCulled = false;
      this.list.push({ mesh, matrices, colors, spheres, total });
      this.total += total;
    }
  }

  /** Packs the props again if the camera has moved or turned enough since the last time. */
  update(camera: THREE.PerspectiveCamera): void {
    camera.getWorldDirection(forward);
    camera.getWorldPosition(eye);
    let dirty = false;
    for (const c of this.list)
      if ((c.mesh.userData as { propsDirty?: boolean }).propsDirty) dirty = true;
    if (
      !dirty &&
      eye.distanceToSquared(this.at) < MOVE * MOVE &&
      forward.dot(this.facing) > Math.cos(TURN) &&
      camera.fov <= this.fov &&
      camera.fov >= this.fov * NARROW &&
      camera.aspect === this.aspect
    )
      return;
    this.at.copy(eye);
    this.facing.copy(forward);
    // Widening (aiming out, a scope let go) packs for the widest view at once, not for each
    // frame's on the way there.
    this.widest = Math.max(this.widest, camera.fov);
    this.fov = camera.fov < this.fov * NARROW ? camera.fov : this.widest;
    this.aspect = camera.aspect;
    this.pack(camera);
  }

  private pack(camera: THREE.PerspectiveCamera): void {
    // A frustum wider than the camera's by TURN all round, and MOVE further back, so what's
    // kept covers any view until the next pack.
    const halfV = THREE.MathUtils.degToRad(this.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
    const wideV = Math.min(halfV + TURN, Math.PI / 2 - 0.05);
    const wideH = Math.min(halfH + TURN, Math.PI / 2 - 0.05);
    wide.fov = THREE.MathUtils.radToDeg(2 * wideV);
    wide.aspect = Math.tan(wideH) / Math.tan(wideV);
    wide.near = 0.1;
    wide.far = this.reach + MOVE;
    wide.updateProjectionMatrix();
    wide.position.copy(eye).addScaledVector(forward, -MOVE);
    camera.getWorldQuaternion(wide.quaternion);
    wide.updateMatrixWorld(true);
    projView.multiplyMatrices(wide.projectionMatrix, wide.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    const cx = eye.x;
    const cy = eye.y;
    const cz = eye.z;
    const far = this.reach + MOVE;
    this.drawn = 0;
    for (const c of this.list) {
      const ms = c.mesh.instanceMatrix.array as Float32Array;
      const cs = c.mesh.instanceColor?.array as Float32Array | undefined;
      const s = c.spheres;
      let n = 0;
      for (let i = 0; i < c.total; i++) {
        const r = s[i * 4 + 3]!;
        const dx = s[i * 4]! - cx;
        const dy = s[i * 4 + 1]! - cy;
        const dz = s[i * 4 + 2]! - cz;
        const d = far + r;
        if (dx * dx + dy * dy + dz * dz > d * d) continue;
        sphere.center.set(s[i * 4]!, s[i * 4 + 1]!, s[i * 4 + 2]!);
        sphere.radius = r + MOVE;
        if (!frustum.intersectsSphere(sphere)) continue;
        // From the full arrays, so packing in place never reads what it has overwritten.
        for (let k = 0; k < 16; k++) ms[n * 16 + k] = c.matrices[i * 16 + k]!;
        if (cs) {
          cs[n * 3] = c.colors[i * 3]!;
          cs[n * 3 + 1] = c.colors[i * 3 + 1]!;
          cs[n * 3 + 2] = c.colors[i * 3 + 2]!;
        }
        n++;
      }
      c.mesh.count = n;
      c.mesh.visible = n > 0;
      const im = c.mesh.instanceMatrix;
      im.clearUpdateRanges();
      im.addUpdateRange(0, n * 16);
      im.needsUpdate = true;
      if (c.mesh.instanceColor) {
        const ic = c.mesh.instanceColor;
        ic.clearUpdateRanges();
        ic.addUpdateRange(0, n * 3);
        ic.needsUpdate = true;
      }
      (c.mesh.userData as { propsDirty?: boolean }).propsDirty = false;
      this.drawn += n;
    }
  }
}
