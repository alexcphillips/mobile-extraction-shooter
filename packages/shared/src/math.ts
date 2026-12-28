/**
 * Lengths for the hot paths. `Math.hypot` takes any number of arguments, and V8 boxes every
 * call's result: a fresh heap number each time, which across the AI and movement each tick
 * was most of a raid's garbage. These inline to plain arithmetic and allocate nothing.
 * Use them in place of `Math.hypot` anywhere that runs per tick or per frame.
 */
export function hypot(a: number, b: number): number {
  return Math.sqrt(a * a + b * b);
}

export function hypot3(a: number, b: number, c: number): number {
  return Math.sqrt(a * a + b * b + c * c);
}

/*
 * The sim's own sine, cosine, arctangent, exponential, logarithm and power
 * (docs/features/replays.md). The engine's `Math.sin` and the rest differ in the last bit
 * between the raid server's runtime, Node and a browser; these are built from arithmetic
 * and `Math.sqrt` alone, which are exact everywhere, so the same inputs give the same raid
 * on all of them. Anything that runs in a raid's tick uses these, never `Math`'s (a lint
 * rule holds it). The methods and constants are fdlibm's; each is within a few units in
 * the last place of the true value. Angles are taken up to about a million radians.
 */

const PIO2_1 = 1.5707963267341256; // The first 33 bits of pi/2;
const PIO2_2 = 6.077100506303966e-11; // the next 33 bits,
const PIO2_2T = 2.0222662487959506e-21; // and what's left of that.
const INV_PIO2 = 0.6366197723675814;
/** Past this an angle is first brought back by whole turns: less exact, the same everywhere. */
const MOST_ANGLE = 1e6;
const TWO_PI = 6.283185307179586;

/** x on [-pi/4, pi/4] (with its tail y) to its sine. */
function kSin(x: number, y: number): number {
  const z = x * x;
  const v = z * x;
  const r =
    8.33333333332248946124e-3 +
    z *
      (-1.98412698298579493134e-4 +
        z *
          (2.75573137070700676789e-6 +
            z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)));
  return x - (z * (0.5 * y - v * r) - y - v * -1.66666666666666324348e-1);
}

/** x on [-pi/4, pi/4] (with its tail y) to its cosine. */
function kCos(x: number, y: number): number {
  const z = x * x;
  const r =
    z *
    (4.16666666666666019037e-2 +
      z *
        (-1.38888888888741095749e-3 +
          z *
            (2.48015872894767294178e-5 +
              z *
                (-2.75573143513906633035e-7 +
                  z * (2.0875723212981748279e-9 + z * -1.13596475577881948265e-11)))));
  const hz = 0.5 * z;
  const w = 1 - hz;
  return w + (1 - w - hz + (z * r - x * y));
}

// The reduced angle of the last trig call: its quarter turn, the angle and its tail.
let quarter = 0;
let red = 0;
let redTail = 0;

function reduce(x: number): void {
  if (x > MOST_ANGLE || x < -MOST_ANGLE) x -= TWO_PI * Math.floor(x / TWO_PI);
  const n = Math.round(x * INV_PIO2);
  const t = x - n * PIO2_1;
  const w1 = n * PIO2_2;
  const r = t - w1;
  const w = n * PIO2_2T - (t - r - w1);
  quarter = n & 3;
  red = r - w;
  redTail = r - red - w;
}

export function dsin(x: number): number {
  if (!(x - x === 0)) return NaN;
  if (x < 0.7853981633974483 && x > -0.7853981633974483) return kSin(x, 0);
  reduce(x);
  return quarter === 0
    ? kSin(red, redTail)
    : quarter === 1
      ? kCos(red, redTail)
      : quarter === 2
        ? -kSin(red, redTail)
        : -kCos(red, redTail);
}

export function dcos(x: number): number {
  if (!(x - x === 0)) return NaN;
  if (x < 0.7853981633974483 && x > -0.7853981633974483) return kCos(x, 0);
  reduce(x);
  return quarter === 0
    ? kCos(red, redTail)
    : quarter === 1
      ? -kSin(red, redTail)
      : quarter === 2
        ? -kCos(red, redTail)
        : kSin(red, redTail);
}

const ATAN_HI = [
  4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1,
  1.570796326794896558,
];
const ATAN_LO = [
  2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17,
  6.12323399573676603587e-17,
];

export function datan(x: number): number {
  if (x !== x) return NaN;
  const neg = x < 0;
  let a = neg ? -x : x;
  if (a >= 7.378697629483821e19) return neg ? -1.5707963267948966 : 1.5707963267948966;
  let id = -1;
  if (a < 0.4375) {
    if (a < 7.450580596923828e-9) return x;
  } else if (a < 1.1875) {
    if (a < 0.6875) {
      id = 0;
      a = (2 * a - 1) / (2 + a);
    } else {
      id = 1;
      a = (a - 1) / (a + 1);
    }
  } else if (a < 2.4375) {
    id = 2;
    a = (a - 1.5) / (1 + 1.5 * a);
  } else {
    id = 3;
    a = -1 / a;
  }
  const z = a * a;
  const w = z * z;
  const s1 =
    z *
    (3.33333333333329318027e-1 +
      w *
        (1.42857142725034663711e-1 +
          w *
            (9.09088713343650656196e-2 +
              w *
                (6.66107313738753120669e-2 +
                  w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2)))));
  const s2 =
    w *
    (-1.99999999998764832476e-1 +
      w *
        (-1.1111110405462355788e-1 +
          w *
            (-7.69187620504482999495e-2 +
              w * (-5.83357013379057348645e-2 + w * -3.6531572744216915527e-2))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATAN_HI[id]! - (a * (s1 + s2) - ATAN_LO[id]! - a);
  return neg ? -r : r;
}

const PI_LO = 1.2246467991473532e-16;

/** The angle of (x, y), as `Math.atan2(y, x)`: signed zeros and infinities included. */
export function datan2(y: number, x: number): number {
  if (x !== x || y !== y) return NaN;
  const yNeg = y < 0 || (y === 0 && 1 / y < 0);
  const xNeg = x < 0 || (x === 0 && 1 / x < 0);
  if (y === 0) return xNeg ? (yNeg ? -Math.PI : Math.PI) : y;
  if (x === 0) return yNeg ? -1.5707963267948966 : 1.5707963267948966;
  if (x === Infinity || x === -Infinity) {
    if (y === Infinity || y === -Infinity) {
      const q = xNeg ? 2.356194490192345 : 0.7853981633974483;
      return yNeg ? -q : q;
    }
    return xNeg ? (yNeg ? -Math.PI : Math.PI) : yNeg ? -0 : 0;
  }
  if (y === Infinity || y === -Infinity) return yNeg ? -1.5707963267948966 : 1.5707963267948966;
  const ratio = (yNeg ? -y : y) / (xNeg ? -x : x);
  const z =
    ratio > 1.152921504606847e18
      ? 1.5707963267948966 + 0.5 * PI_LO
      : xNeg && ratio < 8.673617379884035e-19
        ? 0
        : datan(ratio);
  return xNeg ? (yNeg ? z - PI_LO - Math.PI : Math.PI - (z - PI_LO)) : yNeg ? -z : z;
}

/** 2^k for every k a double has (index k + 1074), each made by exact halving or doubling. */
const POW2 = new Float64Array(2098);
{
  let p = 1;
  for (let k = 0; k <= 1023; k++) {
    POW2[k + 1074] = p;
    p *= 2;
  }
  p = 1;
  for (let k = -1; k >= -1074; k--) {
    p /= 2;
    POW2[k + 1074] = p;
  }
}

const LN2_HI = 6.9314718036912381649e-1;
const LN2_LO = 1.90821492927058770002e-10;

export function dexp(x: number): number {
  if (x !== x) return NaN;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  let hi = x;
  let lo = 0;
  let k = 0;
  const a = x < 0 ? -x : x;
  if (a > 0.34657359027997264) {
    k =
      a < 1.0397207708399179
        ? x < 0
          ? -1
          : 1
        : Math.trunc(1.4426950408889634 * x + (x < 0 ? -0.5 : 0.5));
    hi = x - k * LN2_HI;
    lo = k * LN2_LO;
    x = hi - lo;
  } else if (a < 3.725290298461914e-9) return 1 + x;
  const t = x * x;
  const c =
    x -
    t *
      (1.66666666666666019037e-1 +
        t *
          (-2.77777777770155933842e-3 +
            t *
              (6.61375632143793436117e-5 +
                t * (-1.6533902205465251539e-6 + t * 4.13813679705723846039e-8))));
  if (k === 0) return 1 - ((x * c) / (c - 2) - x);
  const y = 1 - (lo - (x * c) / (2 - c) - hi);
  if (k > 1023) return y * 2 * POW2[1023 + 1074]!;
  if (k < -1021) return y * POW2[k + 1000 + 1074]! * POW2[-1000 + 1074]!;
  return y * POW2[k + 1074]!;
}

const bits = new Float64Array(1);
const words = new Uint32Array(bits.buffer);
/** Which of a double's two words is the high one here (every platform we run on: 1). */
const HIGH = (() => {
  bits[0] = 1;
  return words[1] === 0x3ff00000 ? 1 : 0;
})();

/** The natural logarithm. */
export function dlog(x: number): number {
  if (x !== x || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  let k = 0;
  // Subnormal: scaled up to a normal number first.
  if (x < 2.2250738585072014e-308) {
    x *= 18014398509481984;
    k = -54;
  }
  bits[0] = x;
  let hx = words[HIGH]!;
  hx += 0x3ff00000 - 0x3fe6a09e;
  k += (hx >>> 20) - 0x3ff;
  words[HIGH] = (hx & 0x000fffff) + 0x3fe6a09e;
  const f = bits[0]! - 1;
  const hfsq = 0.5 * f * f;
  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const t1 =
    w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1));
  const t2 =
    z *
    (6.66666666666673513e-1 +
      w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1)));
  return s * (hfsq + t2 + t1) + k * LN2_LO - hfsq + f + k * LN2_HI;
}

/**
 * x to the power y, for the sim's own uses: a positive x and any y, or any x and a small
 * whole y (multiplied out, exactly as written by hand). Not `Math.pow`'s every corner.
 */
export function dpow(x: number, y: number): number {
  if (y === 0) return 1;
  if (Number.isInteger(y) && y > 0 && y <= 8) {
    let p = x;
    for (let i = 1; i < y; i++) p *= x;
    return p;
  }
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (x < 0) return NaN;
  return dexp(y * dlog(x));
}
