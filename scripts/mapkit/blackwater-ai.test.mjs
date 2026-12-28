// Blackwater's AI (scripts/blackwater-ai.mjs) on the map it's in: every scav's spawn, patrol stop and PMC
// stop stands on ground the AI can walk to, and no scav's stop is in the open: the map is wide
// enough that a scav out there is seen, and sees, from most of a quarter of it.
import { describe, expect, it } from 'vitest';
import { readContent } from './import-ts.mjs';
import { lib, loadPrefabs } from './sim.mjs';

describe('Blackwater AI', () => {
  it('stands every stop on walkable ground, and the scavs in cover', { timeout: 60_000 }, () => {
    const file = { 'content/maps/blackwater.json': readContent('maps/blackwater.json') };
    const compiled = lib.compileMap(lib.loadById(lib.MAP_FORMAT, file).get('blackwater'), loadPrefabs());
    const world = new lib.CollisionWorld(compiled.world);
    const nav = new lib.NavGrid(world);
    // (compiled patrols are a list of their own, not markers)
    const stops = compiled.patrols.flatMap((m) =>
      m.points.map((p, k) => [`${m.id}#${k}`, p.pos ?? [p.x, p.y, p.z]]),
    );
    const spots = [
      ...stops,
      ...compiled.markers
        .filter((m) => ['poi', 'enemySpawn', 'playerSpawn'].includes(m.type))
        .map((m) => [m.id, [m.x, m.y, m.z]]),
    ];
    expect(stops.length).toBeGreaterThan(30);
    const home = compiled.markers.find((m) => m.type === 'playerSpawn');
    const main = nav.component[nav.nearest(home.x, home.y, home.z)];
    const lost = spots.filter(([, p]) => {
      const n = nav.nearest(...p);
      return (
        n < 0 ||
        nav.component[n] !== main ||
        Math.hypot(nav.nodeX(n) - p[0], nav.nodeZ(n) - p[2]) > 1 ||
        Math.abs(nav.nodeY(n) - p[1]) > 0.5
      );
    });
    /** Directions of 24 clear past 60 m at eye height. */
    const far = ([x, y, z]) =>
      Array.from({ length: 24 }, (_, q) => (q * Math.PI) / 12).filter(
        (a) => world.raycast(x, y + 1.6, z, Math.sin(a), 0, Math.cos(a), 60) >= 60,
      ).length;
    const bare = spots.filter(([id, p]) => /^(pt|scav)-/.test(id) && far(p) >= 6);
    // nor in view of a player spawn, or of a few steps round one: the raid would open on it
    const clear = (a, b) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d);
      return l <= 120 && world.raycast(...a, d[0] / l, d[1] / l, d[2] / l, l) >= l - 0.05;
    };
    const round = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]];
    const starts = compiled.markers.filter((m) => m.type === 'playerSpawn');
    const watched = spots.filter(
      ([id, p]) =>
        /^(pt|scav)-/.test(id) &&
        starts.some((s) =>
          round.some(([x, z]) => clear([s.x + x, s.y + 1.6, s.z + z], [p[0], p[1] + 1.6, p[2]])),
        ),
    );
    expect(watched).toEqual([]);
    expect(spots.length).toBeGreaterThan(60);
    expect(lost).toEqual([]);
    expect(bare).toEqual([]);
  });
});
