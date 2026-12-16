import { weaponDef, type ItemDb } from '@mes/shared';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clipPose } from '../bodies/clip-pose';
import { heldGeometry } from '../bodies/own';
import { loadBody, loadClips, loadSkeleton } from '../content';
import { BodyMesh, NO_WORN, bodyGeometry, type WornGear } from '../render/body-model';
import { kitLayer, type FitKit } from '../render/fit-check';
import { itemMaterial } from '../render/material';
import { DEFAULT_OUTFIT } from '../render/character';
import { Pose, compileSkeleton, holdGun, type Skeleton } from '../render/skeleton-pose';

/** The grid's spacing and the ground's size (m). */
const GRID = 0.5;
const GROUND = 40;

/** What the clip viewer shows (CH-4c): a clip on a kit, holding a gun or not. */
export interface ClipShow {
  clip: string;
  kit: FitKit;
  /** A gun held at the low ready (or aimed), else empty hands (the clip's arms). */
  gun: string | null;
  aimed: boolean;
}

/**
 * The clip viewer's 3D view (the item editor's clips tab): our body playing a clip,
 * orbited with the mouse, on ground that runs under it at the clip's speed, so a planted
 * foot should hold still on it. Playing, the time runs at `speed`; paused, `time` is set.
 */
export class ClipView {
  playing = true;
  speed = 1;
  /** Seconds into the clip. */
  time = 0;
  /** Called each frame with the time, for the scrubber. */
  onTime: ((t: number) => void) | null = null;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  private readonly orbit: OrbitControls;
  private readonly grid: THREE.CanvasTexture;
  private readonly skeleton: Skeleton;
  private readonly pose: Pose;
  private readonly gunMaterial = itemMaterial();
  private body: BodyMesh | null = null;
  private gun: THREE.Mesh | null = null;
  private show: ClipShow | null = null;
  private frame = 0;
  private last = 0;
  /** How far the ground has gone back under the body (m). */
  private travelled = 0;
  private readonly resize: ResizeObserver;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly items: ItemDb,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene.background = new THREE.Color(0x9fb4c4);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1));
    // The ground: a half-meter grid drawn into a texture, which scrolls back under the
    // body as it walks forward (−z).
    const tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const g = tile.getContext('2d')!;
    g.fillStyle = '#7d8a6a';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#56604a';
    g.fillRect(0, 0, 64, 2);
    g.fillRect(0, 0, 2, 64);
    this.grid = new THREE.CanvasTexture(tile);
    this.grid.wrapS = this.grid.wrapT = THREE.RepeatWrapping;
    this.grid.repeat.set(GROUND / GRID, GROUND / GRID);
    this.grid.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.grid.colorSpace = THREE.SRGBColorSpace;
    this.scene.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: this.grid }),
      ),
    );
    // From the front left and above, where the feet on the grid show.
    this.camera.position.set(-2.4, 2.5, -2.8);
    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.target.set(0, 0.95, 0);
    this.orbit.update();
    this.skeleton = compileSkeleton(loadSkeleton());
    this.pose = new Pose(this.skeleton);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    this.fit();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** The clip's length in seconds (0 if there's none). */
  length(): number {
    return this.show ? (loadClips().get(this.show.clip)?.length ?? 0) : 0;
  }

  set(show: ClipShow): void {
    const was = this.show;
    this.show = show;
    if (!was || JSON.stringify(was.kit) !== JSON.stringify(show.kit)) {
      if (this.body) {
        this.scene.remove(this.body.mesh);
        this.body.mesh.geometry.dispose();
      }
      const worn: WornGear = { ...NO_WORN, ...show.kit };
      const geometry = bodyGeometry(loadBody(), this.skeleton, DEFAULT_OUTFIT, worn, this.items);
      this.body = new BodyMesh(geometry, this.skeleton);
      this.scene.add(this.body.mesh);
      if (this.gun) this.body.mesh.add(this.gun);
    }
    if (!was || was.gun !== show.gun) {
      if (this.gun) {
        this.gun.removeFromParent();
        this.gun.geometry.dispose();
        this.gun = null;
      }
      if (show.gun) {
        this.gun = new THREE.Mesh(heldGeometry(this.items, show.gun), this.gunMaterial);
        this.gun.matrixAutoUpdate = false;
        this.body?.mesh.add(this.gun);
      }
    }
    if (this.time > this.length()) this.time = 0;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.orbit.dispose();
    this.body?.mesh.geometry.dispose();
    this.gun?.geometry.dispose();
    this.grid.dispose();
    this.renderer.dispose();
  }

  private fit(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const show = this.show;
    const def = show ? loadClips().get(show.clip) : undefined;
    if (show && def && this.body) {
      if (this.playing) {
        this.time += dt * this.speed;
        this.travelled += dt * this.speed * (def.speed ?? 0);
        if (def.loop) this.time %= def.length;
        else if (this.time > def.length) this.time = 0;
      }
      const layer = kitLayer(show.kit);
      clipPose(this.pose, show.clip, this.time / def.length, layer);
      if (show.gun) {
        const gun = weaponDef(this.items, show.gun);
        holdGun(
          this.pose,
          {
            kind: gun.hold ?? 'rifle',
            aim: show.aimed ? 1 : 0,
            pitch: 0,
            tilt: 0,
            kick: 0,
          },
          gun.model,
          layer,
        );
        this.gun?.matrix.fromArray(this.pose.weapon);
      }
      this.body.pose(this.pose);
      // The ground goes back (+z) as far as the clip carries the body forward; scrubbed,
      // as far as the time into it.
      if (!this.playing) this.travelled = (def.speed ?? 0) * this.time;
      // The plane's v runs along −z; a texture offset of +1 (one tile) moves the pattern a
      // tile back, toward +z.
      this.grid.offset.y = (this.travelled / GRID) % 1;
      this.onTime?.(this.time);
    }
    this.renderer.render(this.scene, this.camera);
  };
}
