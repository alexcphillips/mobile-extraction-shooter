import { MOVEMENT, createHealth, type Character } from '@mes/shared';

/*
 * The character the lobby draws: kept apart from the lobby's React and three.js so it
 * can be tested without a page.
 */

/** A character standing still, for the lobby to show in some gear. */
export function standing(gear: Character['gear']): Character {
  return {
    id: 1,
    kind: 'character',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    mode: 'ground',
    height: MOVEMENT.standHeight,
    ladder: -1,
    vaulting: null,
    jumpHeld: false,
    landingSpeed: 0,
    health: createHealth(),
    gear,
    marked: false,
    aim: 0,
    draw: 0,
    swing: 0,
    using: null,
    extracting: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    ai: null,
  };
}

/**
 * You as the lobby shows you: your gear as it is, holding a gun whenever you carry one:
 * the one in hand, else the first of primary 1, primary 2 and the sidearm, and the knife
 * only when you carry no gun. A saved hand of 'knife' (left from a raid) doesn't hide a
 * gun you've just equipped.
 */
export function lobbyLook(player: Character): Character {
  const g = player.gear;
  const hand =
    g.hand !== 'knife' && g[g.hand]
      ? g.hand
      : ((['primary1', 'primary2', 'sidearm'] as const).find((s) => g[s]) ?? 'knife');
  return standing({ ...g, hand });
}
