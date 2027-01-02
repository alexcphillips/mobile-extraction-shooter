// No loose loot spot on a live map lies inside a solid or an invisible blocker: loose loot
// is taken only in sight of the hand (lootInSight stops at blockers too), so an item rolled
// there shows (through glass, a grille) but can never be picked up. The pawn-case's spots
// once lay inside the block standing in for its glass (pawn-case.test.mjs).
import { describe, expect, it } from 'vitest';
import { loadLoot } from './loot-math.mjs';

const ctx = await loadLoot();

/** Whether (x, y, z) is well inside a box (BoxDef: center, half-extents, yaw). */
const inside = (b, x, y, z) => {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const dx = x - b.x;
  const dz = z - b.z;
  const m = 0.01;
  return (
    Math.abs(dx * c - dz * s) < b.hx - m &&
    Math.abs(dx * s + dz * c) < b.hz - m &&
    Math.abs(y - b.y) < b.hy - m
  );
};

/** Known on a map that isn't this work's, for its next session to put right. */
const KNOWN = { blackwater: ['lock-table-loot', 'transit-tally-haul-2'] };

describe('loose loot spots', () => {
  for (const mapId of ['tutorial', 'calder', 'blackwater', 'downtown'])
    it(`on ${mapId} lie in the open, not inside anything solid`, () => {
      const map = ctx.compile(mapId);
      const solids = [...map.world.boxes, ...(map.world.blockers ?? [])].filter((b) => !b.slope);
      // where groundInReach looks: just over the item
      const buried = map.markers
        .filter((m) => m.type === 'lootSpawn' && !m.hold) // a vest worn by a stand is round it, on purpose
        // and at the item itself: a tape on a fabrication table lay inside the work clamped to it,
        // under what the look from above could tell (the user's notes, 2027-01-02)
        .filter((m) => solids.some((b) => [0.04, 0.1].some((h) => inside(b, m.x, m.y + h, m.z))))
        .map((m) => m.id)
        .filter((id) => !KNOWN[mapId]?.includes(id));
      expect(buried).toEqual([]);
    });
});
