import { createRng, type Rng } from '../rng';
import type { AiState, CalloutEvent, VoiceEvent } from './ai';
import type { PainEvent } from './health';
import type { CollisionWorld } from '../world/collision-world';
import { createGear, type Gear, type Hand } from './gear';
import type { DoorEvent, DoorState } from './doors';
import type { DoorSwitchedEvent, SwitchEvent, SwitchNoise } from './switches';
import type { GlassEvent } from './glass';
import type { BounceEvent, ExplosionEvent, Grenade, Smoke, ThrowEvent } from './grenades';
import type { GroundItem } from './ground';
import { createHealth, type DamageEvent, type DeathEvent, type Health } from './health';
import type { InventoryAction, InventoryEvent, LootContainer, SearchEvent } from './looting';
import type { MedRef, MedUse } from './meds';
import type { SwingEvent } from './melee';
import { MOVEMENT } from './movement';
import type { InvestigateEvent, LeaveEvent, LeftRaid, RaidState } from './raid';
import type { RecoilState } from './recoil';
import type { WavesState } from './waves';
import type { WireEvent } from './wire';
import type { Poi, SquadState } from './routes';
import type { ShotEvent } from './weapons';
import { dcos, dsin } from '../math';

export type EntityId = number;

export type MoveMode = 'ground' | 'air' | 'ladder' | 'vault';

/**
 * A vault in progress: a scripted move from the feet's start, over `top`, to the far side.
 * The capsule isn't checked against the world on the way.
 */
export interface Vaulting {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  /** The feet clear this height halfway through. */
  top: number;
  /** Capsule height before and after: after is crouched if the far side has no room to stand. */
  fromHeight: number;
  toHeight: number;
  /** Seconds into the move. */
  t: number;
}

/**
 * A sprint-slide in progress (AI-7: Jug's alone, see movement.ts slide): low, along a
 * heading set when it started, slowing as it goes.
 */
export interface Sliding {
  /** Seconds into it. */
  t: number;
  /** Its heading, a flat unit vector. */
  dx: number;
  dz: number;
}

/** A player or AI body: a vertical capsule standing at (x, y, z). */
/** What an enemy looks like: its enemy type's id, and an index into the type's outfits. */
export interface EnemyLook {
  type: string;
  outfit: number;
}

export interface Character {
  id: EntityId;
  kind: 'character';
  /** Feet position. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Look direction. yaw 0 faces −z; pitch is positive looking up. */
  yaw: number;
  pitch: number;
  /**
   * How far it leans (2026-11-01): −1 fully left, 1 fully right, eased towards the input
   * and cut short by walls. It moves the eye and the hit zones above the hips (see
   * bodyPoint). Missing (older saves) is 0.
   */
  lean?: number;
  mode: MoveMode;
  /** Capsule height; eases between standing, crouching and prone over a few ticks. */
  height: number;
  /**
   * Wanting to lie down, with no room for the lying body here (CH-5d, body-fit.ts): it stays
   * crouched. Missing is false.
   */
  noRoom?: boolean;
  /** Index into the world's ladders while climbing, otherwise -1. */
  ladder: number;
  /** The vault in progress while mode is 'vault', otherwise null. */
  vaulting: Vaulting | null;
  /** A sprint-slide in progress, on the ground (AI-7). Null or missing (older saves) when not. */
  slide?: Sliding | null;
  /** The jump button last tick, so holding it jumps once. */
  jumpHeld: boolean;
  /** How fast it hit the ground if it landed this tick (m/s), otherwise 0. For fall damage. */
  landingSpeed: number;
  health: Health;
  /** Everything it carries and wears. The gun in its hands is heldWeapon(c). */
  gear: Gear;
  /** A player's in a raid: see markBrought. */
  marked: boolean;
  /**
   * An enemy's type and which of its outfits it wears, picked at spawn (AI rework session 2).
   * Here rather than in `ai`, since co-op guests aren't sent the AI's state but must draw
   * the same look, and draw enemies that arrive mid-raid. Missing for players and
   * enemies saved before it.
   */
  look?: EnemyLook;
  /** How far into aiming down the sights: 0 at the hip, 1 fully aimed. */
  aim: number;
  /** Seconds left taking out what's in its hands; it can't fire, swing or aim until 0. */
  draw: number;
  /** Sprinting this tick (WS-4, set by moveCharacter): the gun is down. Missing is not. */
  sprinting?: boolean;
  /**
   * How far its gun is back up after a sprint (WS-4), 0 to 1 over raiseTimeAt; it fires
   * only at 1. Missing (older saves) is up.
   */
  raised?: number;
  /**
   * Its held gun's move speed fully aimed, as a scale (WS-4, aimMoveAt), set by
   * updateWeapon for moveCharacter's next tick. Missing is 1.
   */
  aimMove?: number;
  /** Seconds until the knife can swing again. */
  swing: number;
  /** Seconds until it can throw another grenade; missing (as in older saves) is 0. */
  throwCooldown?: number;
  /** Seconds until its gun's laser or light can be switched again; missing is 0. */
  switchWait?: number;
  /** The med it's using, or null. */
  using: MedUse | null;
  /**
   * A player's load in kg (BW-3, sim/weight.ts): what it wears, holds and carries,
   * recounted after inventory actions and every WEIGHT.recount s. Missing until counted,
   * and for enemies, which ignore weight.
   */
  load?: number;
  /**
   * A player's worn gear's cost (GZ-1, gearBurden in sim/gear.ts): aim time and move speed
   * multipliers, counted with the load. Missing is none, and enemies have none.
   */
  burden?: { aimTime: number; moveSpeed: number };
  /**
   * A player's stamina (BW-4, sim/stamina.ts), 0 to 1; missing is full, and enemies have
   * none. Winded: it ran dry, and there's no sprinting until it's back over STAMINA.recover.
   */
  stamina?: number;
  winded?: boolean;
  /** Seconds left before a player's stamina starts to refill (STAMINA.refillDelay); missing is none. */
  staminaRest?: number;
  /** Seconds to its next groan while its stomach is blacked (GZ-3, painNoise); else missing. */
  painIn?: number;
  /** The switch it's holding the use button on, and for how many seconds so far. */
  switching?: { index: number; held: number };
  /** Holding the use button at a quest spot (quest-record.ts): its marker and seconds held. */
  questing?: { marker: string; held: number };
  /** Touching barbed wire last tick (TU-2, sim/wire.ts). Missing (older saves) is false. */
  inWire?: boolean;
  /** Seconds it has stood in an extraction point; 0 when not in one. */
  extracting: number;
  /**
   * Recoil's push on where the gun points, in radians, added to yaw and pitch; it settles
   * back to 0. The frame draws part of it on the view and the rest on the gun.
   */
  recoilPitch: number;
  recoilYaw: number;
  /** The spring behind recoilPitch and recoilYaw (recoil.ts). Missing until its first shot. */
  recoil?: RecoilState;
  /**
   * Where a player's gun points off the view, in radians, added to yaw and pitch with recoil
   * (2026-11-04): idle sway plus lag behind turning, and only as far as it's aimed, so the
   * hip crosshair stays true. Shots go there and the sights are drawn there. Missing (older
   * saves, enemies) is 0.
   */
  swayYaw?: number;
  swayPitch?: number;
  /** The turning lag in swayYaw and swayPitch, before aim scales it. Missing is 0. */
  lagYaw?: number;
  lagPitch?: number;
  /**
   * A player's breath (BW-1): seconds of held breath left (missing is full), how far it's
   * steadying the sway, 0 to 1 (missing 0), and seconds left of the wobble when it ran out.
   */
  breath?: number;
  /** Breathing while aimed, refilling slowly, rather than holding: after running out or the breath button (BW-2). */
  breathOut?: boolean;
  steady?: number;
  exhale?: number;
  /** The look last tick, to measure turning. Missing is this tick's. */
  lookYaw?: number;
  lookPitch?: number;
  /** An enemy's mind; null for players. */
  ai: AiState | null;
  /** Admin cheats for testing (dev server only); missing for everyone else. */
  admin?: AdminCheats;
}

/** Testing aids an admin can turn on for their player (2026-10-30, the user's call). */
export interface AdminCheats {
  /** Takes no damage, never bleeds and can't die. */
  infiniteHealth: boolean;
  /** Firing uses no rounds, and a reload fills the gun without taking any. */
  infiniteAmmo: boolean;
  /** Enemies never notice it: not by sight, sound or being shot. */
  peaceful: boolean;
  /** Meds and repair kits work but are never used up. */
  infiniteConsumables: boolean;
  /**
   * Moves ADMIN_FAST_SCALE times as fast, whatever it carries, and its stamina never runs
   * down: for walking a map over in a raid. Missing is off.
   */
  fast?: boolean;
}

/** How many times as fast the fast cheat moves (AdminCheats.fast). */
export const ADMIN_FAST_SCALE = 2.5;

/** Only characters so far. Loot containers and ground items have their own lists. */
export type Entity = Character;

/** Things that happened during the last tick, for effects and the HUD. */
export type SimEvent =
  | ShotEvent
  | SwingEvent
  | ThrowEvent
  | BounceEvent
  | ExplosionEvent
  | DamageEvent
  | DeathEvent
  | InventoryEvent
  | SearchEvent
  | LeaveEvent
  | DoorEvent
  | SwitchEvent
  | DoorSwitchedEvent
  | GlassEvent
  | InvestigateEvent
  | SpawnRequestEvent
  | CalloutEvent
  | VoiceEvent
  | WireEvent
  | PainEvent
  | ClickEvent;

/** A gun's laser or flashlight switched on or off: a quiet click at the gun. Not for the AI. */
export interface ClickEvent {
  type: 'click';
  by: EntityId;
  x: number;
  y: number;
  z: number;
}

/**
 * An admin gun's shot (WeaponDef.spawns) asking for an enemy of that type here, facing
 * the shooter. The sim has no enemy types or loadouts, so whoever runs the raid spawns it.
 */
export interface SpawnRequestEvent {
  type: 'spawnRequest';
  by: EntityId;
  enemy: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Everything that changes during a raid. Plain JSON-safe data: no classes, maps or typed
 * arrays, so it can be saved, sent over the network and restored. The static map lives
 * in a CollisionWorld, not here.
 */
export interface SimState {
  tick: number;
  rng: Rng;
  nextId: EntityId;
  entities: Entity[];
  /** The raid's desks, cabinets and crates. Dead bodies are looted through their gear. */
  loot: LootContainer[];
  /** Items lying loose: rolled at loot spawns, dropped, or with nowhere else to go. */
  ground: GroundItem[];
  /** The next ground item's id (GroundItem.id). */
  nextGround: number;
  /** Grenades thrown and not yet gone off. */
  grenades: Grenade[];
  /**
   * The raid server's secret for players' spread (weapons.ts, C21): two 32-bit words, never
   * sent, and never drawn from `rng`, whose rolls players can watch. Missing in a browser
   * raid and in a phone's copy, which then guesses its spread.
   */
  shotKey?: [number, number];
  /** Smoke grenades' clouds, until they clear (2026-10-31). */
  smokes: Smoke[];
  /** Each of the world's doors, by index; filled in by the first step (see syncDoors). */
  doors: DoorState[];
  /** Each of the world's switches, by index: true once used (see tickSwitches). */
  switches: boolean[];
  /** Noises switches set off, while they last. */
  noises: SwitchNoise[];
  /**
   * Each of the world's panes of glass, by index: true once broken. Filled in by the first
   * step (see syncGlass); missing in states saved before glass.
   */
  glass: boolean[];
  /** The timer and extraction points; null outside a raid (tests, the perf scene). */
  raid: RaidState | null;
  /** Players who have left the raid alive, with what they carried. */
  left: LeftRaid[];
  /**
   * The map's hearing scale (MapFile.hearingScale, AI rework session 1): every shot's,
   * blast's and breaking pane's loudness is multiplied by it for the AI's hearing. Set when
   * the raid starts; missing is 1.
   */
  hearingScale?: number;
  /**
   * The raid's scav slots and the waves still to come, and gunfire for the trickle (AI
   * rework session 2, sim/waves.ts). Null or missing outside a raid and in raids saved
   * before waves (whose enemies all started in).
   */
  waves?: WavesState | null;
  /**
   * The map's points of interest, for PMC squads' routes, and each squad's route and what
   * it has done (AI rework session 4, sim/routes.ts). Missing outside a raid, in raids
   * saved before routes, and on maps without PMCs: squads then guard their spawn.
   */
  pois?: Poi[] | null;
  squads?: SquadState[] | null;
  /**
   * Bodies a scav has been through (AI-36), by entity id: no scav searches one again, so a
   * body isn't picked clean a visit at a time. Missing, none.
   */
  picked?: EntityId[];
  /** What happened during the last tick; cleared at the start of each. */
  events: SimEvent[];
}

/**
 * One player's controls for one tick. Look is absolute (the client owns the camera), and
 * crouch and prone are the wanted stance: hold vs. toggle is the client's setting, not the sim's.
 */
export interface PlayerInput {
  /** Move stick, −1..1 each; moveY is forward. Longer than 1 is clamped. */
  moveX: number;
  moveY: number;
  yaw: number;
  pitch: number;
  sprint: boolean;
  crouch: boolean;
  /** Lying down, the wanted stance; it wins over crouch. Left out, not prone. */
  prone?: boolean;
  /**
   * The wanted lean, −1 (left) to 1 (right); hold vs. toggle is the client's. Ignored
   * while sprinting, prone, off the ground or vaulting. Left out, upright.
   */
  lean?: number;
  /** Also vaults, when facing something low and close enough (see findVault). */
  jump: boolean;
  /**
   * Start a sprint-slide (AI-7): a press, while sprinting. Only a character whose AI's skill
   * has `slide` (Jug) can: anyone else's is ignored, players' included.
   */
  slide?: boolean;
  /** The trigger, held. */
  fire: boolean;
  /** Aiming down the sights, held (toggling is the client's setting). */
  aim: boolean;
  /** Start a reload: a press, true for one tick. */
  reload: boolean;
  /**
   * Check the magazine (MC-1, MAG_CHECK): a press, with the gun drawn and idle. Its
   * finding is the HUD's, from the gun's rounds when the check finishes (`checks`).
   */
  magCheck?: boolean;
  /**
   * With reload: the round to load, of the gun's caliber (the reload button's picker).
   * Another than the one loaded swaps them. Left out, see reloadRound.
   */
  ammo?: string | null;
  /** Inventory actions to apply at the start of the tick, in order. */
  inventory?: readonly InventoryAction[];
  /** Take out a gun slot or the knife: a press. */
  draw?: Hand | null;
  /** Throw a grenade: a press. */
  throw?: boolean;
  /**
   * With throw: which grenade, by item id (the grenade button's picker). Left out, or
   * none of it carried, the first grenade carried.
   */
  grenade?: string | null;
  /**
   * The breath button (BW-2): a press while aimed. Holding, it breathes out; breathing, it
   * holds again with what's left. Ignored with the gun down.
   */
  breathe?: boolean;
  /**
   * Switch to the optic's other sight (a press): a two-sight optic's scope and the red dot
   * riding on it (`optic.alt`). Ignored without one.
   */
  sight?: boolean;
  /** Switch the gun's laser or flashlight (a press): see switchRail. Ignored without one. */
  laser?: boolean;
  /** Start using a carried med (a press), or stop using one. */
  use?: MedRef | 'cancel' | null;
  /** Open, close or unlock a door, by its index in world.doors: a press. */
  door?: number | null;
  /** Use a switch, by its index in world.switches: sent for as long as the button is held. */
  switch?: number | null;
  /** Finish searching a loot container, by its id: a press. Opening its screen sends it today. */
  search?: string | null;
  /**
   * The container or body whose screen is open (search.ts searchKey), sent every tick it
   * is: it's searched while it's open and in reach (2026-11-06).
   */
  looting?: string | null;
  /** Investigate the quest marker in reach (session 14b): a press. */
  investigate?: boolean;
  /**
   * A co-op guest's count of its inputs (docs/coop.md, C6). Its shots' spread and kick are
   * rolled from it, and its sway timed by it, so the guest can work them out ahead of the
   * host and get the same. Left out (solo, the host), they come from the state.
   */
  seed?: number;
  /** The host's tick a co-op guest was looking at, which its shots are judged by (Rewind). */
  seen?: number;
}

/**
 * Inputs for one tick by entity. Enemies use their own (AiState.input) unless given one
 * here; anyone else with no input stands still.
 */
export type TickInputs = Readonly<Partial<Record<EntityId, PlayerInput>>>;

export function createState(seed: number): SimState {
  return {
    tick: 0,
    rng: createRng(seed),
    nextId: 1,
    entities: [],
    loot: [],
    ground: [],
    nextGround: 1,
    grenades: [],
    smokes: [],
    doors: [],
    switches: [],
    noises: [],
    glass: [],
    raid: null,
    left: [],
    events: [],
  };
}

/**
 * Adds a standing character on the highest surface at (x, z), or below y if given, with
 * nothing but pockets (and a vault: players have one, enemies don't).
 */
export function spawnCharacter(
  state: SimState,
  world: CollisionWorld,
  x: number,
  z: number,
  yaw = 0,
  y = Infinity,
  vault = true,
): Character {
  const c: Character = {
    id: state.nextId++,
    kind: 'character',
    x,
    y: world.groundAt(x, z, MOVEMENT.radius, y),
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    pitch: 0,
    mode: 'ground',
    height: MOVEMENT.standHeight,
    ladder: -1,
    vaulting: null,
    jumpHeld: false,
    landingSpeed: 0,
    health: createHealth(),
    gear: createGear(vault),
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
  fillCharacterShape(c);
  state.entities.push(c);
  return c;
}

/** The keys of T that may be left out. */
export type OptionalKeys<T> = { [K in keyof T]-?: object extends Pick<T, K> ? K : never }[keyof T];

/**
 * Every optional field of Character. Each character is given all of them (as undefined) when
 * it's spawned, in this order, so players and AI share one shape in V8. Left to come and go,
 * they came in five shapes, past the four V8 keeps fast, and every fraction the sim read from
 * a character was boxed. Clear a field with unset (unset.ts) rather than deleting it.
 */
const CHARACTER_OPTIONAL = [
  'lean',
  'slide',
  'look',
  'sprinting',
  'raised',
  'aimMove',
  'throwCooldown',
  'switchWait',
  'load',
  'burden',
  'stamina',
  'winded',
  'staminaRest',
  'painIn',
  'switching',
  'questing',
  'inWire',
  'recoil',
  'swayYaw',
  'swayPitch',
  'lagYaw',
  'lagPitch',
  'breath',
  'breathOut',
  'steady',
  'exhale',
  'lookYaw',
  'lookPitch',
  'admin',
  'noRoom',
] as const satisfies readonly OptionalKeys<Character>[];
// An optional field missing from CHARACTER_OPTIONAL is a type error here, naming it.
type MissingCharacterOptional = Exclude<
  OptionalKeys<Character>,
  (typeof CHARACTER_OPTIONAL)[number]
>;
const characterOptionalListed: [MissingCharacterOptional] extends [never]
  ? true
  : MissingCharacterOptional = true;
void characterOptionalListed;

export function fillCharacterShape(c: Character): void {
  const o = c as unknown as Record<string, unknown>;
  for (const k of CHARACTER_OPTIONAL) if (!(k in o)) o[k] = undefined;
}

export function entityById(state: SimState, id: EntityId): Entity | undefined {
  for (const e of state.entities) if (e.id === id) return e;
  return undefined;
}

/**
 * Where the eye is: shots, throws, the knife, looting and the camera start there. Leaning
 * moves it sideways and a little down (eyeX, eyeZ), so use all three together.
 */
export function eyeHeight(c: Character): number {
  return c.y + leanedHeight(c, c.height - MOVEMENT.eyeBelowTop);
}

export function eyeX(c: Character): number {
  return c.x + leanedSide(c, c.height - MOVEMENT.eyeBelowTop) * dcos(c.yaw);
}

export function eyeZ(c: Character): number {
  return c.z - leanedSide(c, c.height - MOVEMENT.eyeBelowTop) * dsin(c.yaw);
}

/** How far a point h above the feet on the center line is moved to the right by the lean. */
function leanedSide(c: Character, h: number): number {
  const up = h - c.height * MOVEMENT.leanPivot;
  return c.lean && up > 0 ? up * dsin(c.lean * MOVEMENT.leanAngle) : 0;
}

/** Height above the feet of a point h up the center line, once leaned. */
function leanedHeight(c: Character, h: number): number {
  const pivot = c.height * MOVEMENT.leanPivot;
  return c.lean && h > pivot ? pivot + (h - pivot) * dcos(c.lean * MOVEMENT.leanAngle) : h;
}
