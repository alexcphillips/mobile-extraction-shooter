/*
 * Whole numbers packed into a string: each zigzagged (small either side of 0 stays small),
 * written as 7-bit groups (a byte for anything within ±63), the bytes as base64. For big
 * generated tables (sim/zone-table.ts's ACTION_ARMS): an array literal of them costs a
 * JavaScript engine many times its size once loaded, and the raid server has 128 MB in all.
 * A string costs a byte a character, and is unpacked only when it's first used.
 */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_AT = new Int8Array(128).fill(-1);
for (let i = 0; i < B64.length; i++) B64_AT[B64.charCodeAt(i)] = i;

/** The whole numbers (each within ±2^30) as a packed string. */
export function packInts(nums: readonly number[]): string {
  const bytes: number[] = [];
  for (const n of nums) {
    if (!Number.isInteger(n) || Math.abs(n) >= 0x40000000) throw new Error(`can't pack ${n}`);
    let z = n < 0 ? -2 * n - 1 : 2 * n;
    while (z >= 0x80) {
      bytes.push((z & 0x7f) | 0x80);
      z = Math.floor(z / 0x80);
    }
    bytes.push(z);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    out += B64[a >> 2]! + B64[((a & 3) << 4) | (b >> 4)]!;
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)]! : '=';
    out += i + 2 < bytes.length ? B64[c & 63]! : '=';
  }
  return out;
}

/** The whole numbers packInts packed. */
export function unpackInts(packed: string): Int32Array {
  let len = (packed.length / 4) * 3;
  if (packed.endsWith('=')) len--;
  if (packed.endsWith('==')) len--;
  const bytes = new Uint8Array(len);
  for (let i = 0, j = 0; i < packed.length; i += 4) {
    const a = B64_AT[packed.charCodeAt(i)]!;
    const b = B64_AT[packed.charCodeAt(i + 1)]!;
    const c = B64_AT[packed.charCodeAt(i + 2)] ?? -1;
    const d = B64_AT[packed.charCodeAt(i + 3)] ?? -1;
    bytes[j++] = (a << 2) | (b >> 4);
    if (j < len) bytes[j++] = ((b & 15) << 4) | (c >> 2);
    if (j < len) bytes[j++] = ((c & 3) << 6) | d;
  }
  let count = 0;
  for (let i = 0; i < len; i++) if (bytes[i]! < 0x80) count++;
  const out = new Int32Array(count);
  for (let i = 0, k = 0; k < count; k++) {
    let z = 0;
    let scale = 1;
    let byte: number;
    do {
      byte = bytes[i++]!;
      z += (byte & 0x7f) * scale;
      scale *= 0x80;
    } while (byte >= 0x80);
    out[k] = z % 2 ? -(z + 1) / 2 : z / 2;
  }
  return out;
}
