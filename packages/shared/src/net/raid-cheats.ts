import type { ItemDb, ItemDef } from '../content/items';
import { createItem } from '../sim/create-item';
import { datan2, dcos, dsin, hypot } from '../math';
import type { NavGrid } from '../nav/nav-grid';
import { straight } from '../nav/path';
import { addGround } from '../sim/ground';
import { extractBlocked, extractionsOf, insidePolygon } from '../sim/raid';
import type { Character, SimState } from '../sim/state';
import { MOVEMENT } from '../sim/movement';
import type { CollisionWorld } from '../world/collision-world';
import { CellWalk } from '../world/grid';
import { isMoney } from '../vendors';

/*
 * The admin cheats that change how a raid starts (RaidCheats; the dev server only): for
 * trying the way out, a find or the clock running out without playing a raid to get there.
 * The end-to-end tests (e2e/) lean on them.
 */

/** How long a raid lasts with the short raid cheat (s). */
export const SHORT_RAID_SECONDS = 60;

/** How far outside an extraction the cheat starts you, at least, and how far to look (m). */
const OUTSIDE = 3;
const LOOK = 40;
/** How far apart a party that all asked is put (m). */
const APART = 1;
/** How far ahead of you the find lies (m). */
const AHEAD = 0.8;

/**
 * Moves a player who has just spawned to just outside an extraction they can leave by now,
 * facing it, with nothing to walk round on the way in. False, leaving them where they are,
 * if the map has no such place.
 */
export function startByExtract(
  state: SimState,
  nav: NavGrid,
  c: Character,
  taken: readonly Character[],
): boolean {
  const walk = new CellWalk();
  const area = nav.component[nav.nearest(c.x, c.y, c.z)];
  for (const p of extractionsOf(state, c)) {
    if (extractBlocked(state, c, p)) continue;
    const goal = nav.nearest(p.x, p.y, p.z);
    if (goal < 0 || nav.component[goal] !== area) continue;
    const gx = nav.nodeX(goal);
    const gz = nav.nodeZ(goal);
    if (!insidePolygon(p.points, gx, gz)) continue;
    let best = -1;
    let bestD = LOOK;
    for (let n = 0; n < nav.nodeCount; n++) {
      if (nav.component[n] !== area) continue;
      const x = nav.nodeX(n);
      const z = nav.nodeZ(n);
      const d = hypot(gx - x, gz - z);
      if (d >= bestD || d <= OUTSIDE || insidePolygon(p.points, x, z)) continue;
      // Still outside after the first few steps in.
      const k = OUTSIDE / d;
      if (insidePolygon(p.points, x + (gx - x) * k, z + (gz - z) * k)) continue;
      if (taken.some((t) => hypot(t.x - x, t.z - z) < APART)) continue;
      if (!straight(nav, walk, n, goal, true)) continue;
      best = n;
      bestD = d;
    }
    if (best < 0) continue;
    c.x = nav.nodeX(best);
    c.y = nav.nodeY(best);
    c.z = nav.nodeZ(best);
    c.yaw = datan2(c.x - gx, c.z - gz);
    return true;
  }
  return false;
}

/** The find: the most valuable loot that fits one cell, so there's always room for it. */
function findFor(items: ItemDb): ItemDef | null {
  let best: ItemDef | null = null;
  for (const d of items.values())
    if (
      d.type === 'loot' &&
      !isMoney(items, d.id) &&
      d.size[0] * d.size[1] === 1 &&
      d.value > (best?.value ?? -1)
    )
      best = d;
  return best;
}

/** Puts a valuable find on the ground just ahead of a player, as loot of the raid's. */
export function lootAtFeet(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  c: Character,
): void {
  const def = findFor(items);
  if (!def) return;
  const x = c.x - dsin(c.yaw) * AHEAD;
  const z = c.z - dcos(c.yaw) * AHEAD;
  const y = world.groundAt(x, z, MOVEMENT.radius, c.y + 0.5);
  addGround(state, { item: createItem(items, def.id), x, y, z, yaw: c.yaw });
}
