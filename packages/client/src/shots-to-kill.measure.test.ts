import {
  CollisionWorld,
  createArmor,
  createItem,
  createState,
  DEFAULT_SKILL,
  giveWeapon,
  NavGrid,
  spawnCharacter,
  spawnEnemy,
  step,
  stow,
  TICK_RATE,
  ZONE_NAMES,
  type PlayerInput,
} from '@mes/shared';
import { describe, it } from 'vitest';
import { loadEnemies, loadItems } from './content';

// GZ-3's measurement, kept for retuning damage or enemy aim: a PMC with an AKM (PS) against
// a player standing still in the open, facing it, with no helmet. How many hits it takes to
// kill, and where they land. Skipped unless asked for:
//   MEASURE=1 npx vitest run src/shots-to-kill.measure.test.ts --silent=false
// ARMOR=none,tactical-vest,reaper-assault-rig chooses the armor (body armor or an armored rig).
// HOLD=rifle, pistol or knife arms the player (its arm zones follow); empty-handed without.
// MOVE=1 has the player strafe side to side at a walk, changing way every second, as in a
// fight: the PMC's aim error grows with its target's speed and the head moves with the body.

const items = loadItems();
const pmc = loadEnemies().types.get('pmc')!;
// ARMOR=a,b picks what the player wears (body armor or an armored rig); `none` for nothing.
const ARMORS = ((import.meta.env.ARMOR as string | undefined) ?? 'none,tactical-vest,plate-carrier')
  .split(',')
  .map((a) => (a === 'none' ? null : a));

const half = 80;
const n = Math.ceil(half / 4) * 2;
const world = new CollisionWorld({
  terrain: {
    minX: -half,
    minZ: -half,
    cellSize: 4,
    cols: n,
    rows: n,
    heights: Array((n + 1) ** 2).fill(0),
  },
  boxes: [],
  ramps: [],
  ladders: [],
});
const nav = new NavGrid(world);

// STANCE=crouch or prone has the player crouched or lying down (CH-5c).
const STANCE = import.meta.env.STANCE as string | undefined;
const still: PlayerInput = {
  moveX: 0,
  moveY: 0,
  yaw: Math.PI,
  pitch: 0,
  sprint: false,
  crouch: STANCE === 'crouch',
  prone: STANCE === 'prone',
  jump: false,
  fire: false,
  aim: false,
  reload: false,
};

const HOLD = import.meta.env.HOLD as string | undefined;
const MOVE = !!import.meta.env.MOVE;
const left: PlayerInput = { ...still, moveX: -1 };
const right: PlayerInput = { ...still, moveX: 1 };

/** Hits until the player died (NaN if it lived a minute), counting where they landed. */
function trial(
  seed: number,
  range: number,
  armor: string | null,
  zones: number[],
  killers: number[],
): number {
  const state = createState(seed);
  const enemy = spawnEnemy(state, world, 0, 0, 0, 0, { skill: { ...DEFAULT_SKILL, ...pmc.skill } });
  giveWeapon(enemy, items, 'akm', [], 'ammo-762x39');
  stow(enemy, items, { item: 'ammo-762x39', count: 600 });
  const player = spawnCharacter(state, world, 0, -range);
  // An armored rig (a container with armor) goes in the rig slot.
  if (armor && items.get(armor)?.type === 'container')
    player.gear.rig = createItem(items, armor) as typeof player.gear.rig;
  else if (armor) player.gear.bodyArmor = createArmor(items, armor);
  // What the player holds places its arm zones (HOLD=rifle|pistol|knife; default empty).
  if (HOLD === 'knife') {
    player.gear.knife = createItem(items, 'knife');
    player.gear.hand = 'knife';
  } else if (HOLD === 'pistol') giveWeapon(player, items, 'm9a3', [], 'ammo-9mm');
  else if (HOLD) giveWeapon(player, items, 'akm', [], 'ammo-762x39');
  let hits = 0;
  let last = -1;
  for (let t = 0; t < 60 * TICK_RATE && !player.health.dead; t++) {
    state.events.length = 0;
    const input = !MOVE ? still : Math.floor(t / TICK_RATE) % 2 ? left : right;
    step(state, world, items, { [player.id]: input }, nav);
    for (const e of state.events)
      if (e.type === 'damage' && e.target === player.id && e.cause === 'shot') {
        hits++;
        last = e.face ? zones.length - 1 : e.zone;
        zones[last]!++;
      }
    if (!MOVE) player.x = 0;
    player.z = -range;
  }
  if (player.health.dead && last >= 0) killers[last]!++;
  return player.health.dead ? hits : NaN;
}

describe.skipIf(!import.meta.env.MEASURE)('shots to kill (GZ-3 measurement)', () => {
  it('prints a table', () => {
    const names = [...ZONE_NAMES, 'face'];
    const rows: string[] = [];
    for (const armor of ARMORS)
      for (const range of [10, 25, 50]) {
        const zones = Array<number>(names.length).fill(0);
        const kills: number[] = [];
        const killers = Array<number>(names.length).fill(0);
        for (let seed = 1; seed <= 40; seed++) {
          const h = trial(seed, range, armor, zones, killers);
          if (!Number.isNaN(h)) kills.push(h);
        }
        kills.sort((a, b) => a - b);
        const mean = kills.reduce((a, b) => a + b, 0) / (kills.length || 1);
        const total = zones.reduce((a, b) => a + b, 0) || 1;
        const share = zones
          .map((z, i) => `${names[i]} ${Math.round((z / total) * 100)}`)
          .join(', ');
        // The shot that killed, by zone: head and face kill outright, so this is how many
        // deaths were a one-shot to the head rather than worn down.
        const headKills = killers[names.indexOf('head')]! + killers[names.length - 1]!;
        rows.push(
          `${armor ?? 'none'} | ${range} m | mean ${mean.toFixed(1)} | median ${kills[kills.length >> 1]} | killed ${kills.length}/40 | head kills ${headKills} | ${share}`,
        );
      }
    console.log('\n' + rows.join('\n'));
  });
});
