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
