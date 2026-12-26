import { modelShapes, type ModelPart, type ModelShape } from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { darker, tube } from './knife-hold';

/*
 * The hands on a gun in first person: a gloved fist round the grip, and the left hand where
 * it holds (a cupped hand under a handguard, a fist round a vertical grip, a wrap over the
 * right hand on a pistol). No gun says how thick its grip or handguard is, so each hand is
 * fitted to the gun's own model, measured where the hand goes.
 */

type Point = readonly [number, number, number];

/** A gun's model as triangles, to measure where a hand goes. */
class Solid {
  private readonly at: ArrayLike<number>;
  private readonly ray = new THREE.Ray();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly hit = new THREE.Vector3();

  constructor(shapes: readonly ModelShape[]) {
    const builder = new TriangleBuilder(false);
    for (const s of shapes) builder.shape(s);
    const geometry = builder.build();
    this.at = geometry.getAttribute('position').array;
    geometry.dispose();
  }

  /**
   * How far the model reaches from a point along a direction, within `max`: its furthest
   * surface, or with `nearest` its first. Null when there's none.
   */
  reach(from: Point, dir: Point, max: number, nearest = false): number | null {
    const { ray, a, b, c, at } = this;
    ray.origin.fromArray(from);
    ray.direction.fromArray(dir);
    let found: number | null = null;
    for (let i = 0; i < at.length; i += 9) {
      a.fromArray(at, i);
      b.fromArray(at, i + 3);
      c.fromArray(at, i + 6);
      if (!ray.intersectTriangle(a, b, c, false, this.hit)) continue;
      const d = this.hit.distanceTo(ray.origin);
      if (d > max) continue;
      if (found === null || (nearest ? d < found : d > found)) found = d;
    }
    return found;
  }
}

/** A hand wrapped round something: where, which way it lies, and how thick what it holds is. */
interface Wrap {
  center: THREE.Vector3;
  /** Toward the palm's side. */
  u: THREE.Vector3;
  /** Toward the back, where the thumb crosses; the fingers cross the front. */
  v: THREE.Vector3;
  /** Along what's held, toward the little finger. */
  a: THREE.Vector3;
  /** Half its width under the palm, and how far its front and back are from the center. */
  w: number;
  front: number;
  back: number;
  /**
   * The thumb: round the back onto the far side (a fist), up the back (a cupped hand), or
   * forward along the palm's side (over another hand).
   */
  thumb: 'round' | 'up' | 'along';
  /** The first finger lies forward along the palm's side, a trigger finger. */
  trigger?: boolean;
  /** The fingertips curl onto the far side. */
  tips: boolean;
}

/** A hand's shapes and its wrist, in the gun's frame. */
export interface Hand {
  shapes: ModelShape[];
  wrist: THREE.Vector3;
}

/** Each finger's place along what's held, its width, and how far its tip reaches round. */
const FINGERS: readonly Point[] = [
  [-0.034, 0.021, 0.018],
  [-0.0115, 0.022, 0.021],
  [0.0115, 0.0215, 0.019],
  [0.033, 0.019, 0.014],
];
/** The forearm from the wrist, in the hand's (v, a): the hand lies slantwise on what it holds. */
const SLANT = 0.6;

function wrapHand(wrap: Wrap, glove: string): Hand {
  const { center, u, v, a, w, front: f, back: b } = wrap;
  const at = (pu: number, pv: number, pa: number): THREE.Vector3 =>
    center.clone().addScaledVector(u, pu).addScaledVector(v, pv).addScaledVector(a, pa);
  const xyz = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z];
  const hull = (name: string, points: THREE.Vector3[]): ModelPart => ({
    type: 'hull',
    name,
    pos: [0, 0, 0],
    yaw: 0,
    pitch: 0,
    roll: 0,
    points: points.map(xyz),
    color: glove,
  });
  const wrist = at(w + 0.0175, b + 0.048, 0.042);
  // Along the forearm away from the hand, and across the wrist.
  const arm = v.clone().multiplyScalar(Math.cos(SLANT)).addScaledVector(a, Math.sin(SLANT));
  const across = v.clone().multiplyScalar(Math.sin(SLANT)).addScaledVector(a, -Math.cos(SLANT));
  const back: THREE.Vector3[] = [];
  for (const side of [-1, 1])
    for (const pu of [-0.02, 0.02])
      back.push(
        wrist
          .clone()
          .addScaledVector(across, side * 0.032)
          .addScaledVector(u, pu),
      );
  for (const pa of [-0.044, 0.042])
    back.push(
      at(w, b + 0.004, pa),
      at(w + 0.024, b - 0.006, pa),
      at(w + 0.019, -f - 0.008, pa),
      at(w, -f - 0.008, pa),
    );
  const parts: ModelPart[] = [
    hull('back of the hand', back),
    tube(
      'wrist strap',
      wrist.clone().addScaledVector(arm, -0.008),
      wrist.clone().addScaledVector(arm, 0.014),
      [
        [0, 0.048, 0.068],
        [1, 0.05, 0.068],
      ],
      darker(glove),
      8,
    ),
  ];
  FINGERS.forEach(([pa, wide, tip], i) => {
    if (i === 0 && wrap.trigger) {
      parts.push(
        tube(
          'trigger finger',
          at(w + 0.009, -f + 0.012, pa),
          at(w + 0.003, -f - 0.05, pa - 0.012),
          [
            [0, 0.021, 0.021],
            [1, 0.016, 0.016],
          ],
          glove,
        ),
      );
      return;
    }
    const sides = [pa - wide / 2, pa + wide / 2];
    // From the knuckle round the front to the far side.
    parts.push(
      hull(
        'finger',
        sides.flatMap((s) => [
          at(w + 0.0195, -f, s),
          at(w + 0.0115, -f - 0.022, s),
          at(-w - 0.0075, -f - 0.022, s),
          at(-w - 0.0175, -f - 0.01, s),
          at(-w, -f, s),
        ]),
      ),
    );
    if (!wrap.tips) return;
    parts.push(
      hull(
        'fingertip',
        [sides[0]! + 0.001, sides[1]! - 0.001].flatMap((s) => [
          at(-w, -f - 0.008, s),
          at(-w - 0.016, -f - 0.009, s),
          at(-w - 0.0155, -f + tip, s),
          at(-w - 0.001, -f + tip + 0.003, s),
        ]),
      ),
    );
  });
  if (wrap.thumb === 'round') {
    const joint = at(-w - 0.0035, b + 0.01, -0.036);
    parts.push(
      tube(
        'thumb',
        at(w + 0.0075, b + 0.02, -0.012),
        joint,
        [
          [0, 0.03, 0.03],
          [1.08, 0.021, 0.021],
        ],
        glove,
      ),
      tube(
        'thumb tip',
        joint,
        at(-w - 0.016, b - 0.026, -0.04),
        [
          [-0.1, 0.02, 0.02],
          [1, 0.015, 0.015],
        ],
        glove,
      ),
    );
  } else if (wrap.thumb === 'up')
    parts.push(
      tube(
        'thumb',
        at(w + 0.008, b + 0.012, -0.012),
        at(-w + 0.012, b + 0.011, -0.04),
        [
          [0, 0.03, 0.03],
          [1, 0.019, 0.019],
        ],
        glove,
      ),
    );
  else
    parts.push(
      tube(
        'thumb',
        at(w + 0.012, b - 0.004, -0.02),
        at(w + 0.008, -f - 0.012, -0.052),
        [
          [0, 0.03, 0.03],
          [1, 0.018, 0.018],
        ],
        glove,
      ),
    );
  return { shapes: modelShapes({ parts }), wrist };
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
const X: Point = [1, 0, 0];
const Y: Point = [0, 1, 0];
const Z: Point = [0, 0, 1];
const neg = (p: Point): Point => [-p[0], -p[1], -p[2]];

/** How far under a grip's hand point the hand's middle is (m). */
const LOW = 0.01;
/** The most a hand reaches round: across a grip from its front to its back (m). */
const SPAN = 0.058;

/**
 * A fist round a grip that stands under the gun, at `p`: the grip's width, depth and lean
 * measured off the model there. `side` is 1 for the right hand, −1 for the left.
 */
function fistOnGrip(
  solid: Solid,
  p: Point,
  side: 1 | -1,
  rest: Pick<Wrap, 'thumb' | 'trigger'>,
  grow = 0,
): Wrap {
  const w = Math.max(solid.reach(p, X, 0.03) ?? 0, solid.reach(p, neg(X), 0.03) ?? 0);
  // The front and back at a height, from the point's own z.
  const section = (dy: number): [number, number] | null => {
    const from: Point = [p[0], p[1] + dy, p[2]];
    const front = solid.reach(from, neg(Z), 0.045);
    const back = solid.reach(from, Z, 0.045);
    return front === null || back === null ? null : [front, back];
  };
  const mid = section(0);
  const up = section(0.018);
  const down = section(-0.018);
  // The grip leans back toward its foot by how far its middle moves between the two heights.
  const lean = up && down ? Math.atan2((down[1] - down[0] - (up[1] - up[0])) / 2, 0.036) : 0.25;
  const rake = clamp(lean, -0.1, 0.5);
  let front = mid ? mid[0] * Math.cos(rake) : 0.024;
  let back = mid ? mid[1] * Math.cos(rake) : 0.024;
  // The web of the hand sits on the back; the fingers reach as far round the front as they can.
  back = clamp(back, 0.012, 0.035);
  front = clamp(front, 0.012, SPAN - back);
  const c = Math.cos(rake);
  const s = Math.sin(rake);
  const a = new THREE.Vector3(0, -c, s);
  return {
    // The three fingers under the first sit round the point.
    center: new THREE.Vector3(...p).addScaledVector(a, LOW),
    u: new THREE.Vector3(side, 0, 0),
    v: new THREE.Vector3(0, s, c),
    a,
    w: clamp(w || 0.015, 0.011, 0.022) + grow,
    front: front + grow,
    back,
    tips: true,
    ...rest,
  };
}

/** The left hand cupped under a handguard at `p`: the palm under it, the thumb up its left. */
function cupUnder(solid: Solid, p: Point): Wrap {
  // The underside: just under the point, else the first surface over it.
  const z = [p[2] - 0.03, p[2], p[2] + 0.03];
  let bottom = Infinity;
  for (const pz of z) {
    const below = solid.reach([p[0], p[1] + 0.004, pz], neg(Y), 0.03);
    const above = solid.reach([p[0], p[1], pz], Y, 0.06, true);
    if (below !== null) bottom = Math.min(bottom, p[1] + 0.004 - below);
    else if (above !== null) bottom = Math.min(bottom, p[1] + above);
  }
  if (bottom === Infinity) bottom = p[1];
  const side: Point = [p[0], bottom + 0.015, p[2]];
  const half = Math.max(solid.reach(side, X, 0.045) ?? 0, solid.reach(side, neg(X), 0.045) ?? 0);
  // The fingers lie this far up its right side.
  const up = 0.024;
  const wide = clamp(half || 0.022, 0.014, 0.034);
  return {
    center: new THREE.Vector3(p[0], bottom + up, p[2]),
    u: new THREE.Vector3(0, -1, 0),
    v: new THREE.Vector3(-1, 0, 0),
    a: new THREE.Vector3(0, 0, 1),
    w: up,
    front: wide,
    back: wide,
    thumb: 'up',
    tips: false,
  };
}

/** A vertical grip reaches at least this far under where the hand holds it (m). */
const GRIP_UNDER = 0.03;

/** The hands on a gun: the right on its grip, the left at its support point (if it has one). */
export function gunHands(
  shapes: readonly ModelShape[],
  hold: 'rifle' | 'pistol',
  grip: Point,
  support: Point | null,
  glove: string,
): { right: Hand; left: Hand | null } {
  const solid = new Solid(shapes);
  const fist = fistOnGrip(solid, grip, 1, { thumb: 'round', trigger: true });
  const right = wrapHand(fist, glove);
  if (!support) return { right, left: null };
  let wrap: Wrap;
  if (hold === 'pistol') {
    // Over the right hand's fingers, a little lower, the thumb forward along the frame.
    wrap = { ...fist, u: fist.u.clone().negate(), thumb: 'along', trigger: false };
    wrap.center = fist.center.clone().addScaledVector(fist.a, 0.012);
    wrap.w += 0.018;
    wrap.front += 0.02;
  } else if ((solid.reach(support, neg(Y), 0.08) ?? 0) > GRIP_UNDER)
    wrap = fistOnGrip(solid, support, -1, { thumb: 'round' });
  else wrap = cupUnder(solid, support);
  return { right, left: wrapHand(wrap, glove) };
}

/** The left hand round a magazine taken out, its middle at `p` in the magazine's frame. */
export function magazineHand(p: Point, glove: string): Hand {
  return wrapHand(
    {
      center: new THREE.Vector3(...p),
      u: new THREE.Vector3(-1, 0, 0),
      v: new THREE.Vector3(0, 0, 1),
      a: new THREE.Vector3(0, -1, 0),
      w: 0.013,
      front: 0.028,
      back: 0.026,
      thumb: 'round',
      tips: true,
    },
    glove,
  );
}
