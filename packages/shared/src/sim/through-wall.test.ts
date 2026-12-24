import { describe, expect, it } from 'vitest';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { LEFT_ARM, RIGHT_ARM } from './health';
import { createCharacterHit, raycastCharacters } from './hit-zones';
import { MOVEMENT } from './movement';
import { createState, spawnCharacter } from './state';
import { TEST_ITEMS as items } from './test-items';
import { giveWeapon } from './weapons';

function world(boxes: BoxDef[]): CollisionWorld {
  return new CollisionWorld({
    terrain: {
      minX: -40,
      minZ: -40,
      cellSize: 4,
      cols: 20,
      rows: 20,
      heights: Array(21 * 21).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
  });
}

/** A wall across x, 0.2 m thick, its near side touching a column at the origin facing −z. */
const NEAR = -(MOVEMENT.radius + 0.01);
const wall = (top: number): BoxDef => ({
  x: 0,
  y: top / 2,
  z: NEAR - 0.1,
  hx: 5,
  hy: top / 2,
  hz: 0.1,
  yaw: 0,
});

/**
 * Rays from the far side (z = −5) towards the body, a grid of them over its front: how many
 * hit a zone before they reach a wall, and which zones.
 */
function hitsFromBeyond(w: CollisionWorld, checked: boolean, crouched = false) {
  const state = createState(1);
  const target = spawnCharacter(state, w, 0, 0, 0);
  giveWeapon(target, items, 'rifle', [], 'round');
  target.aim = 1;
  if (crouched) target.height = MOVEMENT.crouchHeight;
  const hit = createCharacterHit();
  const zones = new Set<number>();
  let hits = 0;
  for (let x = -0.4; x <= 0.401; x += 0.02)
    for (let y = 0.3; y <= 1.8; y += 0.02) {
      const reach = Math.min(w.raycast(x, y, -5, 0, 0, 1, 20), 20);
      const d = raycastCharacters(state, x, y, -5, 0, 0, 1, reach, 0, hit, checked ? w : undefined);
      if (d === Infinity) continue;
      hits++;
      zones.add(hit.zone);
    }
  return { hits, zones };
}

describe('zones through a wall', () => {
  it("can't be hit from its far side", () => {
    const w = world([wall(3)]);
    // The aimed arms come out of the far side of a thin wall the body is pressed to.
    const raw = hitsFromBeyond(w, false);
    expect(raw.hits).toBeGreaterThan(0);
    expect([...raw.zones].every((z) => z === LEFT_ARM || z === RIGHT_ARM)).toBe(true);
    expect(hitsFromBeyond(w, true).hits).toBe(0);
  });

  it('are hit as ever with nothing between', () => {
    const open = world([]);
    expect(hitsFromBeyond(open, true)).toEqual(hitsFromBeyond(open, false));
  });

  it('are hit over a wall they reach over', () => {
    // Crouched, the arms hold the gun over a low wall: struck above its top, they count.
    const low = world([wall(0.7)]);
    const over = hitsFromBeyond(low, true, true);
    expect(over.hits).toBeGreaterThan(0);
    expect(over).toEqual(hitsFromBeyond(low, false, true));
  });
});
