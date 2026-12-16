/** Perf test knobs, read from the URL so limits can be probed on the phone without a rebuild. */
export interface PerfParams {
  boxes: number;
  chars: number;
  /** Extra random raycasts per tick, on top of one per character and the aim ray. */
  rays: number;
  pixelRatio: number;
  antialias: boolean;
  fogFar: number;
  /**
   * LT-3: three's lit material on the chunks and characters in place of ours, as real-time
   * shadows and lights would need. On by itself, it measures the material alone.
   */
  lit: boolean;
  /** A sun shadow map this many texels square (0: none), over shadowArea m each way of the player. */
  shadows: number;
  shadowArea: number;
  /** A fixed pool of point lights (muzzle flashes, lamps), always on round the player. */
  lights: number;
  /**
   * LT-4: the raid's own materials (the bake attribute and the flash code), with this many
   * flashes (0–4) held on round the spawn, walled by the scene's boxes. 0 still draws with
   * the raid's materials, as the baseline for them.
   */
  flashes: number | null;
}

export function readParams(search: string): PerfParams {
  const q = new URLSearchParams(search);
  const num = (key: string, fallback: number): number => {
    const v = Number(q.get(key));
    return q.has(key) && Number.isFinite(v) && v >= 0 ? v : fallback;
  };
  return {
    boxes: Math.floor(num('boxes', 2000)),
    chars: Math.floor(num('chars', 10)),
    rays: Math.floor(num('rays', 100)),
    pixelRatio: num('dpr', Math.min(window.devicePixelRatio, 2)),
    antialias: q.get('aa') !== '0',
    fogFar: num('fog', 120),
    lit: q.get('lit') === '1',
    shadows: Math.floor(num('shadows', 0)),
    shadowArea: num('shadowArea', 30),
    lights: Math.floor(num('lights', 0)),
    flashes: q.has('flashes') ? Math.min(4, Math.floor(num('flashes', 0))) : null,
  };
}
