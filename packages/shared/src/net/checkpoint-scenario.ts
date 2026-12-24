import type { CompiledMap } from '../content/compile';
import { createGear } from '../sim/gear';
import type { PlayerInput } from '../sim/state';
import { TEST_ITEMS } from '../sim/test-items';
import { createWeapon } from '../sim/weapons';
import { RaidLoop, type RaidContent, type RaidJoiner } from './raid-loop';

/*
 * The small raid the checkpoint fixtures are saved from and resumed in (C29): the test
 * items, a flat map with two spawns, two armed players a few seconds in. Used by
 * scripts/checkpoint-fixture.mjs, which saves a fixture of the current version, and by
 * checkpoint.test.ts, which resumes every version's. Not part of the game.
 */

const world = {
  terrain: {
    minX: -40,
    minZ: -40,
    cellSize: 4,
    cols: 20,
    rows: 20,
    heights: Array<number>(21 * 21).fill(0),
  },
  boxes: [],
  ramps: [],
  ladders: [],
};

export const SCENARIO_MAP = {
  id: 'flat',
  world,
  markers: [
    { type: 'playerSpawn', id: 'west', x: -30, z: 0, y: 0, yaw: 0 },
    { type: 'playerSpawn', id: 'east', x: 30, z: 0, y: 0, yaw: 0 },
  ],
  zones: [],
  doors: [],
  glass: [],
  movers: [],
  patrols: [],
} as unknown as CompiledMap;

export const SCENARIO_CONTENT: RaidContent = {
  items: TEST_ITEMS,
  enemies: new Map(),
  loadouts: new Map(),
  lootTables: new Map(),
  lootContainers: new Map(),
  lootBlends: new Map(),
};

export const SCENARIO_NAV = new Uint8Array(0);

export const SCENARIO_PLAYERS = ['a', 'b'] as const;

function joiner(account: string): RaidJoiner {
  const gear = createGear(false);
  gear.primary1 = createWeapon(TEST_ITEMS, 'rifle', [], 'round');
  return {
    raid: `raid-${account}`,
    account,
    name: account,
    gear,
    objectives: null,
    group: account,
  };
}

/** A player's input: walking, turning, a burst now and then. */
export function scenarioInput(seed: number): PlayerInput {
  return {
    moveX: 0,
    moveY: 1,
    yaw: seed / 40,
    pitch: 0,
    sprint: false,
    crouch: false,
    jump: false,
    fire: seed % 30 < 4,
    aim: false,
    reload: false,
    seed,
  };
}

/** The scenario's raid, three seconds in. */
export function scenarioRaid(): RaidLoop {
  const r = new RaidLoop(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, 600, 7);
  for (const p of SCENARIO_PLAYERS) {
    r.join(joiner(p));
    r.connection(p, true);
  }
  r.begin();
  for (let i = 1; i <= 90; i++) {
    for (const p of SCENARIO_PLAYERS) r.receive(p, { t: 'input', i: [scenarioInput(i)] });
    r.tick();
  }
  return r;
}

/** The scenario's checkpoint as the raid server stores it: JSON. */
export function scenarioCheckpoint(): string {
  return JSON.stringify(scenarioRaid().checkpoint());
}
