import {
  AI,
  AIM,
  ARM_THROUGH,
  ammoDef,
  CollisionWorld,
  createArmor,
  createItem,
  createState,
  DEFAULT_SKILL,
  giveWeapon,
  HEAD,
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
// a player standing still in the open, facing it, with no helmet unless named. How many hits it takes to
// kill, and where they land. Skipped unless asked for:
//   MEASURE=1 npx vitest run src/shots-to-kill.measure.test.ts --silent=false
// ARMOR=none,tactical-vest,reaper-assault-rig chooses the armor (body armor or an armored rig).
// HELMET=combat-helmet and VISOR=face-shield put a helmet, and a visor on it, on the player;
// GUN=m9a3 and AMMO=ammo-9mm arm the PMC with something else, and
// ENEMY=scav gives it another enemy's skill.
// HOLD=rifle, pistol or knife arms the player (its arm zones follow); empty-handed without.
// MOVE=1 has the player strafe side to side at a walk, changing way every second, as in a
// fight: the PMC's aim error grows with its target's speed and the head moves with the body.
// AIM=off runs the aim from before AI-28 (a swing on a sine), for a before and after. Each
// trial gives the PMC its own aim phase: an enemy's aim follows one path from its id, so
// without that all forty trials would share it.
// TUNE=aimLowest=0.65,selfMoveError=0 runs with those AI numbers changed; skill.aimSettled=0
// changes the enemy's skill, accuracy=90 its gun's accuracy points, and armShare=0
// what a round keeps through an arm. RANGES=25,50 picks the
// ranges. Each part of the error taken away in turn shows what it costs.
// HIT=<seconds> has the player hit the PMC that often once it's fighting, never killing it,
// so its flinch is in the numbers; FLINCH=off runs the flinch from before it kept its aim.

if (import.meta.env.AIM === 'off') AIM.on = false;
if (import.meta.env.FLINCH === 'off') AIM.steadyFlinch = false;
const HIT = Number(import.meta.env.HIT ?? 0);

const items = loadItems();
const shooter = loadEnemies().types.get((import.meta.env.ENEMY as string | undefined) ?? 'pmc')!;
const RANGES = ((import.meta.env.RANGES as string | undefined) ?? '10,25,50')
  .split(',')
  .map(Number);
const skill: Record<string, unknown> = { ...DEFAULT_SKILL, ...shooter.skill };
// ARMOR=a,b picks what the player wears (body armor or an armored rig); `none` for nothing.
const ARMORS = ((import.meta.env.ARMOR as string | undefined) ?? 'none,tactical-vest,plate-carrier')
  .split(',')
  .map((a) => (a === 'none' ? null : a));

const HELMET = import.meta.env.HELMET as string | undefined;
const VISOR = import.meta.env.VISOR as string | undefined;
const GUN = (import.meta.env.GUN as string | undefined) ?? 'akm';
const AMMO = (import.meta.env.AMMO as string | undefined) ?? 'ammo-762x39';

for (const t of ((import.meta.env.TUNE as string | undefined) ?? '').split(',').filter(Boolean)) {
  const [name, value] = t.split('=') as [string, string];
  const gun = items.get(GUN);
  if (name.startsWith('skill.')) skill[name.slice(6)] = Number(value);
  else if (name === 'accuracy' && gun?.type === 'weapon')
    (items as Map<string, unknown>).set(GUN, {
      ...gun,
      stats: { ...gun.stats, accuracy: Number(value) },
    });
  else if (name === 'armShare') ARM_THROUGH.share = Number(value);
  else if (name in AI) (AI as unknown as Record<string, number>)[name] = Number(value);
  else throw new Error(`TUNE: no number called ${name}`);
}

const half = 110;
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
// Head and face hits it took, and the zone hit last.
let headHits = 0;
let lastZone = -1;

/** Hits until the player died (NaN if it lived a minute), counting where they landed. */
function trial(
  seed: number,
  range: number,
  armor: string | null,
  zones: number[],
  killers: number[],
): number {
  const state = createState(seed);
  const enemy = spawnEnemy(state, world, 0, 0, 0, 0, {
    skill: skill as unknown as typeof DEFAULT_SKILL,
  });
  enemy.ai!.aimPhase = seed * 1.37;
  giveWeapon(enemy, items, GUN, [], AMMO);
  stow(enemy, items, { item: AMMO, count: 600 });
  const player = spawnCharacter(state, world, 0, -range);
  // An armored rig (a container with armor) goes in the rig slot.
  if (armor && items.get(armor)?.type === 'container')
    player.gear.rig = createItem(items, armor) as typeof player.gear.rig;
  else if (armor) player.gear.bodyArmor = createArmor(items, armor);
  if (HELMET) {
    const helmet = createArmor(items, HELMET);
    if (VISOR) helmet.fitted = createItem(items, VISOR);
    player.gear.helmet = helmet;
  }
  // What the player holds places its arm zones (HOLD=rifle|pistol|knife; default empty).
  if (HOLD === 'knife') player.gear.hand = 'knife';
  else if (HOLD === 'pistol') giveWeapon(player, items, 'm9a3', [], 'ammo-9mm');
  else if (HOLD) giveWeapon(player, items, 'akm', [], 'ammo-762x39');
  let hits = 0;
  let last = -1;
  let first = -1;
  let end = 0;
  fired = 0;
  headHits = 0;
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
      // A round through an arm into the body is one hit, counted where it struck first.
      if (e.type === 'damage' && e.target === player.id && e.cause === 'shot' && !e.onward) {
        hits++;
        last = e.face ? zones.length - 1 : e.zone;
        zones[last]!++;
        lastZone = e.zone;
        if (e.zone === HEAD) headHits++;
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
      for (const range of RANGES) {
        const zones = Array<number>(names.length).fill(0);
        const kills: number[] = [];
        let seconds = 0;
        let rounds = 0;
        // Deaths to the first hit on the head or face: a one-tap.
        let oneTaps = 0;
        const killers = Array<number>(names.length).fill(0);
        for (let seed = 1; seed <= 40; seed++) {
          const h = trial(seed, range, armor, zones, killers);
          if (Number.isNaN(h)) continue;
          kills.push(h);
          if (headHits === 1 && lastZone === HEAD) oneTaps++;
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
          `${armor ?? 'none'} | ${range} m | mean ${mean.toFixed(1)} | median ${kills[kills.length >> 1]} | killed ${kills.length}/40 | ${(seconds / (kills.length || 1)).toFixed(1)} s, ${Math.round(rounds / (kills.length || 1))} fired (${Math.round((kills.reduce((a, b) => a + b, 0) / (rounds || 1)) * 100)}% hit) | head kills ${headKills} | one-taps ${oneTaps} | ${share}`,
        );
      }
    console.log('\n' + rows.join('\n'));
  });
});
