/*
 * A copy of a graph of objects as it stands, for a raid loop's snapshot (RaidLoop.snapshot):
 * every object, array, Map, Set and typed array in it copied once, so two that pointed at
 * one thing still do in the copy, with each object's class kept. What's marked shared (the
 * content, the map, the collision world, the nav grid) is pointed at, never copied.
 * Functions are pointed at too: nothing copied may keep its state in a closure.
 */

/** Marks everything reachable from `root` as shared. */
export function markShared(root: unknown, shared: WeakSet<object>): void {
  const todo: unknown[] = [root];
  while (todo.length) {
    const o = todo.pop();
    if (typeof o !== 'object' || o === null || shared.has(o)) continue;
    shared.add(o);
    if (ArrayBuffer.isView(o) || o instanceof ArrayBuffer) continue;
    if (Array.isArray(o)) {
      for (const v of o) if (typeof v === 'object' && v !== null) todo.push(v);
    } else if (o instanceof Map) {
      for (const [k, v] of o) todo.push(k, v);
    } else if (o instanceof Set) {
      for (const v of o) todo.push(v);
    } else {
      for (const k of Object.keys(o)) {
        const v = (o as Record<string, unknown>)[k];
        if (typeof v === 'object' && v !== null) todo.push(v);
      }
    }
  }
}

export function cloneGraph<T>(
  root: T,
  shared: WeakSet<object>,
  seen = new Map<object, object>(),
): T {
  if (typeof root !== 'object' || root === null) return root;
  const o: object = root;
  if (shared.has(o)) return root;
  const done = seen.get(o);
  if (done) return done as T;
  if (ArrayBuffer.isView(o)) {
    const copy = (o as unknown as { slice(): object }).slice();
    seen.set(o, copy);
    return copy as T;
  }
  if (Array.isArray(o)) {
    const copy = new Array<unknown>(o.length);
    seen.set(o, copy);
    for (let i = 0; i < o.length; i++) copy[i] = cloneGraph(o[i], shared, seen);
    return copy as T;
  }
  if (o instanceof Map) {
    const copy = new Map<unknown, unknown>();
    seen.set(o, copy);
    for (const [k, v] of o) copy.set(cloneGraph(k, shared, seen), cloneGraph(v, shared, seen));
    return copy as T;
  }
  if (o instanceof Set) {
    const copy = new Set<unknown>();
    seen.set(o, copy);
    for (const v of o) copy.add(cloneGraph(v, shared, seen));
    return copy as T;
  }
  const proto = Object.getPrototypeOf(o) as object | null;
  const copy: Record<string, unknown> =
    proto === Object.prototype ? {} : (Object.create(proto) as Record<string, unknown>);
  seen.set(o, copy);
  for (const k of Object.keys(o))
    copy[k] = cloneGraph((o as Record<string, unknown>)[k], shared, seen);
  return copy as T;
}
