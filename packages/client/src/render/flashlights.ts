import { FLASHLIGHT, smokeBlocks, type CollisionWorld, type Smoke } from '@mes/shared';
import * as THREE from 'three';
import { BEAM_MAP, BEAM_SLOTS, BEAM_SPREAD, beamUniforms } from './material';

/*
 * Flashlights on guns (docs/features/flashlights.md): the light they throw on the world, and
 * the glare of one shining at you. The light is part of the world's own materials
 * (material.ts); this says which beams are on and finds what's in their way.
 *
 * Yours starts at your eye, so everything you see of it is lit and it needs no shadows.
 * Anyone else's is walled by a small square of rays from its lens, cast again a few times a
 * second, a few rows of one light's a frame. Nothing is allocated per frame.
 */

/** Seconds from one cast of a light's rays to the next, and the rows of them cast a frame. */
const RECAST = 0.03;
const ROWS = 6;
/** How fast a light turns to where its gun points (per second), smoothing the sim's ticks. */
const TURN = 28;
/** The glare's rise and fall (per second): quick to blind, slower to let go. */
const RISE = 16;
const FALL = 3.2;
/** Lights further than this aren't drawn at all (m). */
const SEEN = 120;

/** The glare's radius round the lens (m), and its least and most on the screen (half-heights). */
const GLARE_RADIUS = 0.5;
const MIN_SPREAD = 0.04;
const MAX_SPREAD = 0.18;
const MAX_CORE = 0.06;

const TAN = Math.tan(BEAM_SPREAD);

/** How much a light dazzles, by how light it is where the eye is (0–1, 1 open daylight). */
export function glareInLight(light: number): number {
  const t = Math.min(1, Math.max(0, (light - 0.05) / 0.65));
  return 1 - 0.88 * t * t * (3 - 2 * t);
}

/**
 * How much a light dazzles an eye, 0–1, before what's in the way: `off`, the angle between
 * its beam and the line to the eye; `side`, between the line back to it and where the eye
 * looks (radians); `far` in meters; `light`, how light it is round the eye.
 */
export function glareOf(off: number, side: number, far: number, light: number): number {
  const { cone, middle } = FLASHLIGHT;
  if (off >= cone) return 0;
  const aimed = off <= middle ? 1 : 0.2 + 0.8 * ((cone - off) / (cone - middle)) ** 2;
  // full while it's on the screen's middle, gone once it's well behind the shoulder
  const facing = Math.min(1, Math.max(0, (1.45 - side) / 1.0));
  const near = 1 / (1 + (far / 22) ** 2);
  return aimed * facing * near * glareInLight(light);
}

/**
 * How far the glare spreads round the lens, in half-heights of the screen: enough to hide the
 * upper half of whoever holds it, smaller the further off they are, and never past MAX_SPREAD.
 */
export function glareSpread(far: number, zoom: number): number {
  return Math.min(MAX_SPREAD, Math.max(MIN_SPREAD, (GLARE_RADIUS * zoom) / far));
}

interface Beam {
  id: number;
  own: boolean;
  /** Seen this frame; one not added again goes out. */
  on: boolean;
  at: THREE.Vector3;
  dir: THREE.Vector3;
  /** Its rays: where and which way they were cast, and how far each got (a share of reach). */
  castAt: THREE.Vector3;
  f: THREE.Vector3;
  r: THREE.Vector3;
  u: THREE.Vector3;
  map: Uint8Array;
  age: number;
  /** Not shining last frame: it points where it's told at once. */
  fresh: boolean;
  /** The eased glare and lens glow, 0–1. */
  glare: number;
  glow: number;
  score: number;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
}

const UP = new THREE.Vector3(0, 1, 0);
const ray = new THREE.Vector3();
const toEye = new THREE.Vector3();
const look = new THREE.Vector3();
const seen = new THREE.Vector3();

const GLARE_VERTEX = `
  uniform vec2 uAt;
  uniform vec2 uSize;
  varying vec2 vAt;
  void main() {
    vAt = uAt + position.xy * uSize;
    gl_Position = vec4( vAt, 0.0, 1.0 );
  }`;
/** The glare is drawn out to this many times its spread, faded to nothing by there. */
const GLARE_EDGE = 3.6;
const GLARE_FRAGMENT = `
  uniform vec2 uAt;
  uniform float uAspect;
  uniform float uCore;
  uniform float uSpread;
  uniform float uGlow;
  uniform float uGlare;
  varying vec2 vAt;
  float hash( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
  // uneven rays round the lens: n of them, each its own strength, meeting without a seam
  float rays( float turn, float n, float seed ) {
    float t = turn * n;
    float k = floor( t );
    float f = fract( t );
    float a = hash( mod( k, n ) + seed );
    float b = hash( mod( k + 1.0, n ) + seed );
    return mix( a, b, f * f * ( 3.0 - 2.0 * f ) );
  }
  void main() {
    vec2 d = ( vAt - uAt ) * vec2( uAspect, 1.0 );
    float r = length( d );
    float q = r / uSpread;
    // The rays turn a little as the light crosses the view, as they do in an eye.
    float turn = fract( atan( d.y, d.x ) / 6.2831853 + 0.5 + 0.06 * ( uAt.x + uAt.y ) );
    float fine = rays( turn, 90.0, 3.0 );
    float wide = rays( turn, 23.0, 57.0 );
    // They only fray the glare's edge, each reaching a little further or less: a light seen
    // through the eye has a ragged rim, not long spikes.
    float frayed = q / ( 0.95 + 0.07 * fine * fine + 0.14 * wide * wide * wide );
    float edge = max( 0.0, 1.0 - q * q / ${(GLARE_EDGE * GLARE_EDGE).toFixed(1)} );
    edge *= edge;
    // Light, not paint: the picture clips to white where there's enough of it, so a weaker
    // glare is smaller too. A bright middle, barely frayed, melting into a foggy glow.
    float middle = 2.6 * exp( - frayed * frayed * 2.4 );
    float glow = 0.95 * exp( - q * 1.1 );
    float light = uGlare * ( middle + glow ) * edge;
    // the lens itself, seen from anywhere in front
    float c = r / uCore;
    light += uGlow * 3.0 * exp( - c * c * 2.5 );
    light += uGlow * 0.25 * exp( - c * 1.6 );
    // white-hot in the middle, cooler out where it thins
    vec3 tint = mix( vec3( 1.0, 0.97, 0.92 ), vec3( 0.66, 0.88, 0.96 ), smoothstep( 0.3, 1.8, q ) );
    vec3 lit = 1.0 - exp( - light * tint );
    // a grain too fine to see, so the long fade doesn't band in a dark room
    lit += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
    gl_FragColor = vec4( max( lit, 0.0 ), 1.0 );
  }`;

const quad = new THREE.PlaneGeometry(2, 2);
const glareMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: GLARE_VERTEX,
    fragmentShader: GLARE_FRAGMENT,
    uniforms: {
      uAt: { value: new THREE.Vector2() },
      uSize: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uCore: { value: 0 },
      uSpread: { value: 1 },
      uGlow: { value: 0 },
      uGlare: { value: 0 },
    },
    transparent: true,
    // screen: adds light without ever darkening or passing white
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor,
    depthTest: false,
    depthWrite: false,
  });

export class Flashlights {
  /** The glare, drawn over the finished picture, the gun in view included. */
  readonly glare = new THREE.Scene();
  /** Whether there's any glare or lens to draw this frame. */
  dazzles = false;
  /** Rays cast so far: for tests and the perf page. */
  casts = 0;
  private readonly beams: Beam[] = [];
  /** The light whose rays are being cast, the next row, and what they've found so far. */
  private casting: Beam | null = null;
  private row = 0;
  private readonly next = {
    from: new THREE.Vector3(),
    f: new THREE.Vector3(),
    r: new THREE.Vector3(),
    u: new THREE.Vector3(),
    map: new Uint8Array(BEAM_MAP * BEAM_MAP),
  };

  constructor(private readonly world: CollisionWorld | null = null) {
    beamUniforms.uBeamCount.value = 0;
  }

  /** Draws the glare unseen while on, so its shader is compiled before the first light. */
  warm(on: boolean): void {
    if (on && !this.beams.length) this.make(-1);
    for (const b of this.beams) b.mesh.visible = on;
    this.dazzles = on;
  }

  /** Starts a frame: a light not added before update goes out. */
  begin(): void {
    for (const b of this.beams) b.on = false;
  }

  /** Someone's light this frame, its lens at `at` shining along `dir` (unit). */
  add(id: number, own: boolean, at: THREE.Vector3, dir: THREE.Vector3): void {
    const b = this.find(id) ?? this.make(id);
    b.own = own;
    b.at.copy(at);
    if (b.fresh) b.dir.copy(dir);
    else b.dir.lerp(dir, this.turn).normalize();
    b.fresh = false;
    b.on = true;
  }

  private turn = 1;

  private find(id: number): Beam | undefined {
    for (const b of this.beams) if (b.id === id) return b;
    return undefined;
  }

  /** A light that has gone out and faded, taken over by a new one, or one more. */
  private make(id: number): Beam {
    for (const b of this.beams)
      if (!b.on && b.glare === 0 && b.glow === 0) {
        b.id = id;
        b.age = Infinity;
        b.fresh = true;
        return b;
      }
    const mesh = new THREE.Mesh(quad, glareMaterial());
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.glare.add(mesh);
    const v = () => new THREE.Vector3();
    const b: Beam = {
      id,
      own: false,
      on: false,
      at: v(),
      dir: v(),
      castAt: v(),
      f: v(),
      r: v(),
      u: v(),
      map: new Uint8Array(BEAM_MAP * BEAM_MAP),
      age: Infinity,
      fresh: true,
      glare: 0,
      glow: 0,
      score: 0,
      mesh,
    };
    this.beams.push(b);
    return b;
  }

  /**
   * Each frame, once every light is added: lights the world by those nearest, and works out
   * the glare for an eye at the camera. `light`, how light it is there (0–1); `night`, how
   * many times worse night vision makes it (1 without); `blind` false for no glare at all.
   */
  update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    light: number,
    smokes: readonly Smoke[],
    night = 1,
    blind = true,
  ): void {
    this.turn = 1 - Math.exp(-dt * TURN);
    this.recast(dt, camera.position);
    this.shine(camera.position);
    camera.getWorldDirection(look);
    this.dazzles = false;
    for (const b of this.beams) {
      if (b.own) {
        b.glare = b.glow = 0;
        b.mesh.visible = false;
        if (!b.on) this.out(b);
        continue;
      }
      let glare = 0;
      let glow = 0;
      toEye.copy(camera.position).sub(b.at);
      const far = Math.max(0.05, toEye.length());
      toEye.divideScalar(far);
      if (blind && b.on && far < SEEN && this.clear(b.at, camera.position, far, smokes)) {
        const along = toEye.dot(b.dir);
        const side = Math.acos(Math.min(1, Math.max(-1, -toEye.dot(look))));
        const off = Math.acos(Math.min(1, Math.max(-1, along)));
        glare = Math.min(1, glareOf(off, side, far, light) * night);
        // the lens is a bright spot from anywhere in front of it
        glow = along > 0 ? 0.35 + 0.65 * along * along : 0;
      }
      const rate = glare > b.glare ? RISE : FALL;
      b.glare += (glare - b.glare) * (1 - Math.exp(-dt * rate));
      if (glare === 0 && b.glare < 0.004) b.glare = 0;
      // the lens itself is there or it isn't: only its last flicker is eased
      b.glow = glow > 0 ? glow : b.glow < 0.05 ? 0 : b.glow * Math.exp(-dt * 24);
      if (!b.on) this.out(b);
      this.place(b, camera, far);
    }
  }

  /** Gone out: its next frame on starts afresh. */
  private out(b: Beam): void {
    b.age = Infinity;
    b.fresh = true;
  }

  /** The lights' rays: the one longest due, a few rows of its square a frame. */
  private recast(dt: number, eye: THREE.Vector3): void {
    for (const b of this.beams) if (b.on && !b.own) b.age += dt;
    if (!this.casting?.on || this.casting.own) this.casting = null;
    if (!this.casting) {
      let due: Beam | null = null;
      for (const b of this.beams) {
        if (!b.on || b.own || b.age < RECAST) continue;
        if (b.at.distanceToSquared(eye) > SEEN * SEEN) continue;
        if (!due || b.age > due.age) due = b;
      }
      if (!due) return;
      this.casting = due;
      this.row = 0;
      const { from, f, r, u } = this.next;
      from.copy(due.at);
      f.copy(due.dir);
      r.crossVectors(f, UP);
      if (r.lengthSq() < 1e-6) r.set(1, 0, 0);
      r.normalize();
      u.crossVectors(r, f);
    }
    this.cast();
    if (this.row < BEAM_MAP) return;
    // done: the finished square and where it was cast from, all at once
    const b = this.casting;
    b.castAt.copy(this.next.from);
    b.f.copy(this.next.f);
    b.r.copy(this.next.r);
    b.u.copy(this.next.u);
    b.map.set(this.next.map);
    b.age = 0;
    this.casting = null;
  }

  /** The next few rows of the square being cast. */
  private cast(): void {
    const w = this.world;
    const { from, f, r, u, map } = this.next;
    const { reach } = FLASHLIGHT;
    const end = Math.min(BEAM_MAP, this.row + ROWS);
    for (; this.row < end; this.row++)
      for (let i = 0; i < BEAM_MAP; i++) {
        const s = (((i + 0.5) / BEAM_MAP) * 2 - 1) * TAN;
        const t = (((this.row + 0.5) / BEAM_MAP) * 2 - 1) * TAN;
        ray.copy(f).addScaledVector(r, s).addScaledVector(u, t).normalize();
        const d = w
          ? w.raycast(from.x, from.y, from.z, ray.x, ray.y, ray.z, reach, undefined, true)
          : reach;
        map[this.row * BEAM_MAP + i] = Math.floor((Math.min(d, reach) / reach) * 255);
        this.casts++;
      }
  }

  /** Gives the world's materials the beams that matter most: yours first, then the nearest. */
  private shine(eye: THREE.Vector3): void {
    const u = beamUniforms;
    for (const b of this.beams)
      b.score = b.on && !b.own && b.age !== Infinity ? 1 / (1 + b.at.distanceToSquared(eye)) : 0;
    // slot 0 is yours alone: the gun in your hands leaves it out
    u.uBeam.value[0]!.w = 0;
    for (const b of this.beams)
      if (b.own && b.on) {
        u.uBeam.value[0]!.set(b.at.x, b.at.y, b.at.z, 1);
        u.uBeamDir.value[0]!.copy(b.dir);
      }
    let n = 1;
    let changed = false;
    const data = u.uBeamMap.value.image.data as Uint8Array;
    for (; n < BEAM_SLOTS; n++) {
      let best: Beam | null = null;
      for (const b of this.beams) if (b.score > 0 && (!best || b.score > best.score)) best = b;
      if (!best) break;
      best.score = 0;
      u.uBeam.value[n]!.set(best.at.x, best.at.y, best.at.z, 1);
      u.uBeamDir.value[n]!.copy(best.dir);
      u.uBeamFrom.value[n]!.copy(best.castAt);
      u.uBeamF.value[n]!.copy(best.f);
      u.uBeamR.value[n]!.copy(best.r);
      u.uBeamU.value[n]!.copy(best.u);
      data.set(best.map, n * BEAM_MAP * BEAM_MAP);
      changed = true;
    }
    u.uBeamCount.value = n > 1 || u.uBeam.value[0]!.w > 0 ? n : 0;
    if (changed) u.uBeamMap.value.needsUpdate = true;
  }

  /** Whether an eye sees the lens: no wall between (glass is seen through), nor smoke. */
  private clear(
    at: THREE.Vector3,
    eye: THREE.Vector3,
    far: number,
    smokes: readonly Smoke[],
  ): boolean {
    if (smokes.length && smokeBlocks(smokes, at.x, at.y, at.z, eye.x, eye.y, eye.z)) return false;
    const w = this.world;
    if (!w) return true;
    return (
      w.raycast(at.x, at.y, at.z, toEye.x, toEye.y, toEye.z, far, undefined, true) === Infinity
    );
  }

  /** Draws a light's lens and glare where it is on the screen. */
  private place(b: Beam, camera: THREE.PerspectiveCamera, far: number): void {
    const { mesh } = b;
    mesh.visible = false;
    if (b.glare === 0 && b.glow === 0) return;
    seen.copy(b.at).applyMatrix4(camera.matrixWorldInverse);
    if (seen.z > -0.05) return;
    seen.applyMatrix4(camera.projectionMatrix);
    const m = mesh.material.uniforms;
    const zoom = 1 / Math.tan((camera.fov / 2) * (Math.PI / 180));
    const core = Math.min(MAX_CORE, Math.max(0.012, (0.11 * zoom) / far));
    const spread = glareSpread(far, zoom);
    // only the pixels round it are drawn, never the whole screen
    const size = b.glare > 0 ? spread * GLARE_EDGE : core * 3.5;
    (m.uAt!.value as THREE.Vector2).set(seen.x, seen.y);
    (m.uSize!.value as THREE.Vector2).set(size / camera.aspect, size);
    m.uAspect!.value = camera.aspect;
    m.uCore!.value = core;
    m.uSpread!.value = spread;
    m.uGlow!.value = b.glow;
    m.uGlare!.value = b.glare;
    mesh.visible = true;
    this.dazzles = true;
  }

  /** None shining (out of the raid). */
  clearAll(): void {
    for (const b of this.beams) {
      b.on = false;
      b.glare = b.glow = 0;
      this.out(b);
      b.mesh.visible = false;
    }
    this.dazzles = false;
    beamUniforms.uBeamCount.value = 0;
  }
}
