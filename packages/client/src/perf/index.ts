import {
  CollisionWorld,
  FixedTimestep,
  HeightGrid,
  TICK_SECONDS,
  createRng,
  createState,
  eyeHeight,
  nextFloat,
  spawnCharacter,
  step,
  type ItemDb,
  type PlayerInput,
  type TickInputs,
} from '@mes/shared';
import * as THREE from 'three';
import { startLoop } from '../app/loop';
import type { Hud } from '../hud/hud';
import { cloneCharacter, loadCharacter } from '../render/character';
import { Controls } from '../input/controls';
import type { PerfParams } from './params';
import { Stats } from '../debug/stats';
import { FLASH, Flashes } from '../render/flashes';
import { buildChunks } from '../render/map';
import { bakedMaterial } from '../render/material';
import { GRASS, boxShapes, makeBoxes, makeTerrain } from './world';

const SKY = 0x9fb3c8;
/** The perf scene has no weapons or armor. */
const NO_ITEMS: ItemDb = new Map();
const EYE = 1.6;
const WANDER_RADIUS = 35;
const AIM_RANGE = 100;
const STRESS_RANGE = 60;

export interface PerfElements {
  canvas: HTMLCanvasElement;
  stats: HTMLElement;
  status: HTMLElement;
  hud: Hud;
}

interface Wanderer {
  object: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  tx: number;
  tz: number;
  speed: number;
  heading: number;
}

/**
 * Session 2's go/no-go scene: merged chunks, fog, animated characters wandering,
 * raycasts every tick, touch move and look, and an FPS counter. The player moves with the
 * shared simulation; the movement playground from session 3 is now in the test map.
 */
export async function startPerfTest(el: PerfElements, params: PerfParams): Promise<void> {
  const renderer = new THREE.WebGLRenderer({
    canvas: el.canvas,
    antialias: params.antialias,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(params.pixelRatio);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, params.fogFar * 0.4, params.fogFar);
  // The far plane follows the fog distance.
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, params.fogFar);
  camera.rotation.order = 'YXZ';

  const terrainDef = makeTerrain();
  const boxes = makeBoxes(params.boxes, 1, new HeightGrid(terrainDef));
  const world = new CollisionWorld({ terrain: terrainDef, boxes, ramps: [], ladders: [] });
  const terrain = world.terrain;
  const chunks = buildChunks(terrainDef, GRASS, boxShapes(boxes, 1));
  scene.add(chunks);
  const lit = params.lit || params.shadows > 0 || params.lights > 0;
  const lighting = lit ? new Lighting(scene, renderer, params) : null;
  lighting?.light(chunks, false);
  // LT-4: the raid's materials, and flashes held on round the spawn.
  const flashes = params.flashes === null ? null : new Flashes(world);
  if (flashes) {
    const raid = bakedMaterial({ world: true });
    chunks.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = raid;
      const n = o.geometry.getAttribute('position').count;
      o.geometry.setAttribute(
        'bake',
        new THREE.BufferAttribute(new Uint8Array(n).fill(255), 1, true),
      );
    });
    for (let i = 0; i < params.flashes!; i++) {
      const a = (i / 4) * Math.PI * 2;
      const kind = { ...FLASH.explosion, ms: 1e12 };
      flashes.add(0, Math.cos(a) * 6, 1.4, Math.sin(a) * 6, kind);
    }
  }

  const r = createRng(2);
  const rng = (): number => nextFloat(r);
  const controls = new Controls(el.canvas, el.hud);
  const sim = createState(1);
  const player = spawnCharacter(sim, world, 0, 0);
  const input: PlayerInput = {
    moveX: 0,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
  };
  const inputs: TickInputs = { [player.id]: input };
  // The player's eye at the previous and latest tick, for interpolation.
  const prevEye = new THREE.Vector3(player.x, eyeHeight(player), player.z);
  const eye = prevEye.clone();

  const wanderers: Wanderer[] = [];
  let charTris = 0;
  try {
    el.status.textContent = 'loading character…';
    const template = await loadCharacter('/characters/mannequin.glb');
    charTris = template.triangles;
    const walk = template.clips.get('Walk_Loop');
    const run = template.clips.get('Jog_Fwd_Loop');
    for (let i = 0; i < params.chars; i++) {
      const object = cloneCharacter(template).root;
      lighting?.light(object, true);
      const mixer = new THREE.AnimationMixer(object);
      const running = i % 3 === 0;
      const clip = running ? run : walk;
      if (clip) mixer.clipAction(clip).play().time = rng() * clip.duration;
      const a = rng() * Math.PI * 2;
      const d = 8 + rng() * 20;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      scene.add(object);
      wanderers.push({
        object,
        mixer,
        x,
        z,
        prevX: x,
        prevZ: z,
        tx: x,
        tz: z,
        speed: running ? 4 : 1.4,
        heading: 0,
      });
    }
    el.status.textContent = '';
  } catch (err) {
    el.status.textContent = `character failed: ${err instanceof Error ? err.message : String(err)}`;
  }

  // Per-tick results, shown in the stats line.
  let aimDist = Infinity;
  let seenBy = 0;
  let rayCount = 0;
  const raysPerTick = 1 + wanderers.length + params.rays;
  const stats = new Stats(
    el.stats,
    renderer,
    `boxes ${params.boxes}  chars ${wanderers.length} (${charTris} tris each)  rays/tick ${raysPerTick}  fog ${params.fogFar}  aa ${params.antialias ? 'on' : 'off'}` +
      (lit
        ? `\nlit  shadows ${params.shadows ? `${params.shadows} over ${params.shadowArea} m` : 'off'}  lights ${params.lights}`
        : '') +
      (flashes ? `\nraid materials  flashes ${params.flashes}` : ''),
    () =>
      `aim ${aimDist === Infinity ? '—' : `${aimDist.toFixed(1)} m`}  seen by ${seenBy}/${wanderers.length}  rays ${rayCount}\n` +
      `${player.mode}${player.height < 1.79 ? ' crouched' : ''}  y ${player.y.toFixed(2)}  ` +
      `speed ${Math.hypot(player.vx, player.vz).toFixed(1)} m/s`,
  );

  function tick(): void {
    const t0 = performance.now();
    controls.update();

    input.moveX = controls.moveX;
    input.moveY = controls.moveY;
    input.yaw = controls.yaw;
    input.pitch = controls.pitch;
    input.sprint = controls.sprint;
    input.crouch = controls.crouch;
    input.prone = controls.prone;
    input.jump = controls.jump;
    prevEye.copy(eye);
    step(sim, world, NO_ITEMS, inputs);
    eye.set(player.x, eyeHeight(player), player.z);

    for (const w of wanderers) {
      w.prevX = w.x;
      w.prevZ = w.z;
      let dx = w.tx - w.x;
      let dz = w.tz - w.z;
      let d = Math.hypot(dx, dz);
      if (d < 0.5) {
        const a = rng() * Math.PI * 2;
        const wr = rng() * WANDER_RADIUS;
        w.tx = Math.cos(a) * wr;
        w.tz = Math.sin(a) * wr;
        dx = w.tx - w.x;
        dz = w.tz - w.z;
        d = Math.hypot(dx, dz);
      }
      const stepLen = Math.min(d, w.speed * TICK_SECONDS);
      w.x += (dx / d) * stepLen;
      w.z += (dz / d) * stepLen;
      // Characters face −z.
      w.heading = Math.atan2(-dx, -dz);
    }

    // Raycasts: the aim ray, each character's line of sight to the player, then stress rays.
    rayCount = 0;
    const sy = Math.sin(controls.yaw);
    const cy = Math.cos(controls.yaw);
    const cp = Math.cos(controls.pitch);
    aimDist = world.raycast(
      eye.x,
      eye.y,
      eye.z,
      -sy * cp,
      Math.sin(controls.pitch),
      -cy * cp,
      AIM_RANGE,
    );
    rayCount++;
    seenBy = 0;
    for (const w of wanderers) {
      const hy = terrain.heightAt(w.x, w.z) + EYE;
      const dx = eye.x - w.x;
      const dy = eye.y - hy;
      const dz = eye.z - w.z;
      const d = Math.hypot(dx, dy, dz);
      if (world.raycast(w.x, hy, w.z, dx / d, dy / d, dz / d, d) === Infinity) seenBy++;
      rayCount++;
    }
    for (let i = 0; i < params.rays; i++) {
      const a = rng() * Math.PI * 2;
      const e = (rng() - 0.5) * 0.4;
      const ce = Math.cos(e);
      const ox = eye.x + (rng() - 0.5) * 60;
      const oz = eye.z + (rng() - 0.5) * 60;
      world.raycast(
        ox,
        terrain.heightAt(ox, oz) + EYE,
        oz,
        Math.cos(a) * ce,
        Math.sin(e),
        Math.sin(a) * ce,
        STRESS_RANGE,
      );
      rayCount++;
    }
    stats.tick(performance.now() - t0);
  }

  function render(alpha: number, dt: number): void {
    camera.position.lerpVectors(prevEye, eye, alpha);
    // Look is applied every frame, not every tick, so turning never lags.
    camera.rotation.set(controls.pitch, controls.yaw, 0);

    for (const w of wanderers) {
      const x = w.prevX + (w.x - w.prevX) * alpha;
      const z = w.prevZ + (w.z - w.prevZ) * alpha;
      w.object.position.set(x, terrain.heightAt(x, z), z);
      w.object.rotation.y = w.heading;
      w.mixer.update(dt);
    }

    lighting?.follow(camera.position, dt);
    flashes?.update(1, camera.position);
    renderer.render(scene, camera);
  }

  function resize(): void {
    const { clientWidth: w, clientHeight: h } = el.canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Draw everything once now, so geometry uploads and shader compiles happen here,
  // not as a hitch the first time something comes into view.
  const culled: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.frustumCulled) {
      o.frustumCulled = false;
      culled.push(o);
    }
  });
  renderer.render(scene, camera);
  for (const o of culled) o.frustumCulled = true;

  const loop = new FixedTimestep();
  startLoop(renderer, controls, (time, dtMs) => {
    const t0 = performance.now();
    const alpha = loop.advance(dtMs / 1000, tick);
    render(alpha, dtMs / 1000);
    stats.frame(time, dtMs, performance.now() - t0);
  });
}

/** The sun's direction in the perf scene, toward the light. */
const SUN = new THREE.Vector3(0.5, 0.8, 0.3).normalize();
/** How far from the player the point lights circle, and how far each reaches (meters). */
const LIGHT_RING = 10;
const LIGHT_REACH = 12;

/**
 * LT-3's real-time light, to measure before deciding on it: three's lit material, a sun
 * that can cast a shadow map over a small area round the player, and a fixed pool of point
 * lights. The pool is made once and never changes size, so shaders never recompile; every
 * light stays on, the worst case. The look isn't the game's (the colors are already shaded),
 * only the cost is.
 */
class Lighting {
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1.6);
  private readonly points: THREE.PointLight[] = [];
  private readonly shadows: boolean;
  private t = 0;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, params: PerfParams) {
    this.shadows = params.shadows > 0;
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    scene.add(this.sun, this.sun.target);
    if (this.shadows) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(params.shadows, params.shadows);
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -params.shadowArea;
      c.right = c.top = params.shadowArea;
      c.near = 1;
      c.far = 200;
      c.updateProjectionMatrix();
    }
    for (let i = 0; i < params.lights; i++) {
      const p = new THREE.PointLight(0xffd36b, 3, LIGHT_REACH, 2);
      this.points.push(p);
      scene.add(p);
    }
  }

  /** Puts three's lit material on everything under root; casting and taking shadows. */
  light(root: THREE.Object3D, skinned: boolean): void {
    const material = skinned ? this.material.clone() : this.material;
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (!o.geometry.getAttribute('normal')) o.geometry.computeVertexNormals();
      o.material = material;
      o.castShadow = this.shadows;
      o.receiveShadow = this.shadows;
    });
  }

  /** Each frame: the sun's shadow area on the player, the point lights circling them. */
  follow(at: THREE.Vector3, dt: number): void {
    this.t += dt;
    this.sun.target.position.copy(at);
    this.sun.position.copy(at).addScaledVector(SUN, 100);
    const n = this.points.length;
    for (let i = 0; i < n; i++) {
      const a = this.t * 0.7 + (i / n) * Math.PI * 2;
      this.points[i]!.position.set(
        at.x + Math.cos(a) * LIGHT_RING,
        at.y + 0.5,
        at.z + Math.sin(a) * LIGHT_RING,
      );
    }
  }
}
