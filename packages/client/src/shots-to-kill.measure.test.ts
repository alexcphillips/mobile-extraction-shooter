import {
  AIM,
  ammoDef,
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
  updateAi,
  TICK_RATE,
  ZONE_NAMES,
  shootCharacter,
  STOMACH,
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
// AIM=off runs the aim from before AI-28 (a swing on a sine), for a before and after. Each
// trial gives the PMC its own aim phase: an enemy's aim follows one path from its id, so
// without that all forty trials would share it.
// HIT=<seconds> has the player hit the PMC that often once it's fighting, never killing it,
// so its flinch is in the numbers; FLINCH=off runs the flinch from before it kept its aim.

if (import.meta.env.AIM === 'off') AIM.on = false;
if (import.meta.env.FLINCH === 'off') AIM.steadyFlinch = false;
const HIT = Number(import.meta.env.HIT ?? 0);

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

// The last trial's seconds from the PMC's first shot to the kill, and rounds it fired.
let tookS = 0;
let fired = 0;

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
  enemy.ai!.aimPhase = seed * 1.37;
  giveWeapon(enemy, items, 'akm', [], 'ammo-762x39');
  stow(enemy, items, { item: 'ammo-762x39', count: 600 });
  const player = spawnCharacter(state, world, 0, -range);
  // An armored rig (a container with armor) goes in the rig slot.
  if (armor && items.get(armor)?.type === 'container')
    player.gear.rig = createItem(items, armor) as typeof player.gear.rig;
  else if (armor) player.gear.bodyArmor = createArmor(items, armor);
  // What the player holds places its arm zones (HOLD=rifle|pistol|knife; default empty).
  if (HOLD === 'knife') player.gear.hand = 'knife';
  else if (HOLD === 'pistol') giveWeapon(player, items, 'm9a3', [], 'ammo-9mm');
  else if (HOLD) giveWeapon(player, items, 'akm', [], 'ammo-762x39');
  let hits = 0;
  let last = -1;
  let first = -1;
  let end = 0;
  fired = 0;
  for (let t = 0; t < 60 * TICK_RATE && !player.health.dead; t++) {
    state.events.length = 0;
    const input = !MOVE ? still : Math.floor(t / TICK_RATE) % 2 ? left : right;
    if (HIT && enemy.ai!.seesTarget && t % Math.round(HIT * TICK_RATE) === 0) {
      enemy.health.hp.fill(1e6);
      state.events.length = 0;
      shootCharacter(state, items, enemy, STOMACH, ammoDef(items, 'ammo-45acp'), player.id);
      // It hears of a hit in the tick it lands; step clears the events first.
      updateAi(state, world, items, nav);
    }
    step(state, world, items, { [player.id]: input }, nav);
    end = t;
    for (const e of state.events) {
      if (e.type === 'shot' && e.by === enemy.id) {
        fired++;
        if (first < 0) first = t;
      }
      if (e.type === 'damage' && e.target === player.id && e.cause === 'shot') {
        hits++;
        last = e.face ? zones.length - 1 : e.zone;
        zones[last]!++;
      }
    }
    if (!MOVE) player.x = 0;
    player.z = -range;
  }
  tookS = first < 0 ? 0 : (end - first) / TICK_RATE;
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
        let seconds = 0;
        let rounds = 0;
        const killers = Array<number>(names.length).fill(0);
        for (let seed = 1; seed <= 40; seed++) {
          const h = trial(seed, range, armor, zones, killers);
          if (Number.isNaN(h)) continue;
          kills.push(h);
          seconds += tookS;
          rounds += fired;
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
          `${armor ?? 'none'} | ${range} m | mean ${mean.toFixed(1)} | median ${kills[kills.length >> 1]} | killed ${kills.length}/40 | ${(seconds / (kills.length || 1)).toFixed(1)} s, ${Math.round(rounds / (kills.length || 1))} fired | head kills ${headKills} | ${share}`,
        );
      }
    console.log('\n' + rows.join('\n'));
  });
});
