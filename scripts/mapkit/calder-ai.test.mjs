// Calder's AI (scripts/calder-ai.mjs) on the map it's in: every scav's spawn, patrol stop and
// point of interest stands on ground the AI can walk to, clear of the spawns' sight.
import { describe, expect, it } from 'vitest';
import { readContent } from './import-ts.mjs';
import { lib, loadPrefabs } from './sim.mjs';

describe('Calder AI', () => {
  it('can reach every spawn, patrol stop and point of interest', { timeout: 60_000 }, () => {
    const file = { 'content/maps/calder.json': readContent('maps/calder.json') };
    const map = lib.loadById(lib.MAP_FORMAT, file).get('calder');
    const compiled = lib.compileMap(map, loadPrefabs());
    const nav = new lib.NavGrid(new lib.CollisionWorld(compiled.world));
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
    const bad = spots.filter(([, p]) => {
      const n = nav.nearest(...p);
      return (
        n < 0 ||
        nav.component[n] !== main ||
        Math.hypot(nav.nodeX(n) - p[0], nav.nodeZ(n) - p[2]) > 1 ||
        Math.abs(nav.nodeY(n) - p[1]) > 0.5
      );
    });
    expect(spots.length).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });
});
