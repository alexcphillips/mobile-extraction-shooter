import {
  advanceTutorial,
  startTutorial,
  type CompiledTutorial,
  armorDef,
  hearingOf,
  type NightVisionDef,
  CollisionWorld,
  FixedTimestep,
  GRAPHICS_QUALITY,
  grenadeDef,
  grenadeEffect,
  smokeBlocks,
  smokeRadius,
  ammoDef,
  currentSight,
  brokenArms,
  createCharacterHit,
  createRayHit,
  createRng,
  createState,
  equipLoadout,
  pickLoadout,
  gunRecoil,
  MOVEMENT,
  eyeHeight,
  eyeX,
  eyeZ,
  nextInt,
  pick,
  raycastCharacters,
  resetEnemy,
  killCharacter,
  restoreHealth,
  shootCharacter,
  spawnCharacter,
  openExtractions,
  spawnEnemy,
  step,
  weaponDef,
  type Character,
  type Hand,
  type EntityId,
  type EnemyDef,
  type EnemySpawnOptions,
  type Outfit,
  type SpawnRequestEvent,
  type CompiledMap,
  type RaidDef,
  type PlayerInput,
  type Zone,
  heldWeapon,
  lightAim,
  lightShines,
  type LightAim,
  jumpAt,
  statAt,
  weaponStats,
  createWeaponStats,
  entityById,
  loadedAmmo,
  placeLootContainers,
  searchKey,
  lootContainerById,
  type InventoryAction,
  type Item,
  type Owner,
  type RaidTab,
  type RaidUi,
  drawTime,
  KNIFE,
  KNIFE_ID,
  type MedRef,
  TICK_RATE,
  TICK_SECONDS,
  fillLootContainers,
  gearItems,
  markBrought,
  settleFound,
  keptItems,
  rollEnemyLoot,
  startEnemies,
  rollLootSpawns,
  startRaid,
  itemDef,
  type LeaveReason,
  type GraphicsQuality,
  findKey,
  keyName,
  syncDoors,
  syncGlass,
  investigateInReach,
  investigatedBy,
  questingProgress,
  spotBlocked,
  keptGear,
  objectiveText,
  raidObjectives,
  raidProgress,
  raidXp,
  type PlayerKills,
  type RaidKillXp,
  startQuests,
  type Profile,
  totalHp,
  isBleeding,
  BREATH,
  keyBindings,
  hypot,
  hypot3,
  type DeathEvent,
  ZONE_NAMES,
} from '@mes/shared';
import * as THREE from 'three';
import { startLoop, tickWhileHidden } from '../app/loop';
import { pause } from '../app/pause';
import { SoundCues } from '../audio/cues';
import { sounds } from '../audio/sounds';
import {
  checkEnemySpawns,
  checkLootContainers,
  loadEnemies,
  loadItems,
  loadLootContainers,
  loadLootBlends,
  loadLootTables,
  ensureMap,
  loadMap,
  loadQuests,
  loadRaid,
} from '../content';
import { Stats } from '../debug/stats';
import { HandsHud } from '../hud/hands';
import type { Hud } from '../hud/hud';
import { AIM_FOV, FOV, aimedFov, gunFov, gunToWorld, type OpticOverlay } from '../hud/optic';
import { EnemyBars } from '../hud/enemy-bars';
import type { RaidHud } from '../hud/raid-hud';
import type { HitDirection } from '../hud/hit-direction';
import type { Vitals } from '../hud/vitals';
import type { MagCheckReadout } from '../hud/mag-check';
import { Controls } from '../input/controls';
import { keyLabel } from '../input/key-labels';
import { inputMode } from '../input/mode';
import { PadRumble } from '../input/pad-rumble';
import { HIP_FOLLOW, PAD_FOLLOW, bearing, followRate } from '../input/aim-follow';
import { anyCheat, applySimCheats, cheatQuery, readCheats, simCheats } from '../admin-cheats';
import { buildDebug } from '../render/debug';
import {
  lastCombat,
  logBleed,
  logFight,
  logHit,
  logKiller,
  logKillingHit,
  logOwnDeath,
  ownDeathName,
  ownHit,
  type FightHit,
  type DamageLog,
  type FightInfo,
  type FightLog,
} from './damage-log';
import { CapsuleBody } from '../render/capsule-body';
import { DEFAULT_OUTFIT, loadCharacter } from '../render/character';
import { CharacterBody, CharacterRig } from '../render/character-body';
import { wantsOwnBody, type BodyMaker, type GameBody } from '../render/game-body';
import { OwnBody } from '../render/own-body';
import { Effects } from '../render/effects';
import { TRACER_COLOR } from '../render/effects';
import { GrenadeViews } from '../render/grenades';
import { GroundItems } from '../render/ground-items';
import { LandmarkPass } from '../render/landmarks';
import {
  buildMap,
  cullChunks,
  showDetail,
  showSealed,
  updateDoors,
  updateGlass,
  updateSearchedLooks,
} from '../render/map';
import { AiDebug, buildNavOverlay } from '../render/nav-debug';
import { Lasers } from '../render/lasers';
import { Viewmodel } from '../render/viewmodel';
import { Shading, StandingLight, indoorLight } from '../render/light-bake';
import { FLASH, Flashes } from '../render/flashes';
import { Flashlights } from '../render/flashlights';
import { DynamicResolution } from '../render/dynamic-resolution';
import { useQuietSorts } from '../render/render-sort';
import { settings } from '../settings';
import { errorScreen, reportError } from '../errors';
import { deviceKind } from '../social';
import { FrameRecord } from './frame-record';
import type { RaidContext, RaidScreenHandle } from '../ui/raid';
import type { RaidKill, RaidResult } from '../ui/results';
import { CoopGuest, type CoopOptions, type WatchStrip, type Welcome } from './coop';
import { WatchBar } from './watch-bar';
import { watchUrl } from '../net/watch-link';
import { giveUp, skipTutorial } from './give-up';
import { fetchNavBake, navFromBake } from '../nav-load';
import { TutorialCard } from '../hud/tutorial-card';
import { groundIndex, lootableInReach } from './loot';
import { SpotHold } from './spot-hold';
import { showNightVision, showVision } from '../render/vision';
import type { NOTE_GUN, NoteGun } from '../dev-notes';
import { nightVisionOn, resetNightVision, toggleNightVision } from './night-vision';
import { PropCuller } from '../render/prop-cull';
import { DEV_OR_PERF } from '../dev/perf-build';

export interface PlayElements {
  canvas: HTMLCanvasElement;
  stats: HTMLElement;
  hud: Hud;
  optic: OpticOverlay;
  vitals: Vitals;
  /** Where hits on you came from (TU-1). */
  hitDirection: HitDirection;
  /** A magazine check's finding (MC-1). */
  magCheck: MagCheckReadout;
  /** The raid timer and the extraction countdown. */
  raidHud: RaidHud;
  /** Where the raid screen (inventory, map, quests) opens. */
  raid: HTMLElement;
  /** Where the results screen opens when the raid ends for you. */
  results: HTMLElement;
  /** For the enemy health bars admin cheat. */
  enemyBars: HTMLElement;
  /** Where the tutorial's prompt card and marker go (TU-3). */
  tutorial: HTMLElement;
}

/** What dev-only extras in a raid get (the map notes, dev-notes.ts, 2026-10-30). */
export interface DevHooks {
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** The map as drawn. */
  view: THREE.Object3D;
  /**
   * Opens or closes a dev screen: while open, you stand still and have the cursor, as with
   * the inventory. Call it from the key or click that opens or closes it.
   */
  screen(open: boolean): void;
}

export interface PlayOptions {
  /** The sim's seed, instead of the clock (?seed, dev and perf builds): a raid that repeats. */
  seed?: number | null;
  /**
   * The sim held until the perf report starts it, then a tick every second frame whatever
   * the frame's time, as a phone at 60 frames a second runs it (?stepped, dev and perf builds):
   * with a seed, the same raid every run (PF-3).
   */
  stepped?: boolean;
  /** A raid config's id, in content/raids. */
  raid: string;
  /**
   * Play-testing from the map editor (dev only): this map as edited and this raid config
   * instead of `raid`'s. Nothing is saved or sent, and a raid saved on the phone is left alone.
   */
  test: { map: CompiledMap; raid: RaidDef } | null;
  /** The raid's id on the server, which its result is sent to. */
  serverRaid: string;
  /**
   * The profile from the server as the raid started: the player wears its gear, and its
   * active quests set up markers and quest items.
   */
  profile: Profile;
  /** Debug: the raid timer in seconds, instead of the raid's. */
  duration: number | null;
  /** A player spawn's id; otherwise one is picked at random. */
  spawn: string | null;
  /**
   * Debug: start at this x, z instead of a spawn (facing the spawn's way): on the highest
   * floor at or below y if given, else on the floor nearest the ground.
   */
  at: [number, number] | [number, number, number] | null;
  /**
   * Show markers, zones, patrols and what enemies are thinking, and buttons (and keys 7
   * and 8) for hurt me and heal me.
   */
  debug: boolean;
  /** Show the navigation grid. */
  nav: boolean;
  /** Draw the simulation's hit-zone capsules, see-through, over enemies' bodies. */
  hitZones: boolean;
  /** Bring dead enemies back at their spawn, with a new loadout, after a few seconds. */
  respawn: boolean;
  /** Enemies never notice you: the admin cheat, from ?peaceful. */
  peaceful: boolean;
  /** Shown in the stats header, e.g. "standalone". */
  note: string;
  /**
   * The raid on the raid server (docs/coop.md C17): every raid that brings loot out. Left
   * out, it runs here: the tutorial, and a play-test from an editor (nothing is saved).
   */
  coop?: CoopOptions | null;
  /** Says what a raid on the raid server is waiting for while it connects. */
  status?: (text: string) => void;
  /**
   * The tutorial (TU-3) in its offline raid (`raid`), wearing the profile's gear (its kit):
   * its steps' prompts on screen as they come. Nothing is saved or sent; `leave` is called
   * to skip it or, from the results, to go on.
   */
  tutorial?: { def: CompiledTutorial; leave: () => void } | null;
}

/** How far into aiming a red dot's reticle shows, once the sight has come up to the eye. */
const RETICLE_IN = 0.95;
/** How far into aiming a scope switches to its full-screen zoom. */
const SCOPE_IN = 0.9;
const DEG = Math.PI / 180;
/** How often a raid on the raid server is sent how it runs here (RaidPerf), for the admin board. */
const PERF_EVERY_MS = 30_000;
/**
 * Sooner than that when there are new NetMarks, no more often than this: the raid server makes
 * the result the tick you die, so what reached it by then is what's kept.
 */
const PERF_MARKS_MS = 2_000;
/**
 * The view's jump per shot at a middling stability (jumpAt's 1×), in degrees: up, and the
 * most either way sideways. Display only, like the gun's kick: the reticle stays where shots go.
 */
const SHOT_JUMP_UP = 0.5;
const SHOT_JUMP_SIDE = 0.25;
/** Milliseconds for the view's jump to fade to a third. */
const SHOT_JUMP_FADE = 60;
/** The view tilts this much of the body's lean angle. */
const LEAN_ROLL = 0.35;
/** With ?respawn, dead enemies come back at their spawn after this long. */
const ENEMY_RESPAWN_MS = 6000;
/** How long after you die the results screen comes up. */
const RESULTS_AFTER_DEATH_MS = 1500;
/** How much aim assist slows looking while the crosshair is on an enemy. */
const ASSIST = { off: 1, low: 0.8, medium: 0.6, high: 0.45 } as const;
/**
 * The same with a controller (CP-1): a stick can't flick back onto a target as a thumb or
 * mouse can, so it slows more. A first guess, for the user to tune with the real pad.
 */
const PAD_ASSIST = { off: 1, low: 0.7, medium: 0.5, high: 0.35 } as const;
/** The point on a target that rotational aim assist follows: about chest height. */
const FOLLOW_HEIGHT = 0.7;

/** The primary △ takes out: the other one if you carry it, else whichever you carry. */
function otherPrimary(gear: Character['gear']): Hand | null {
  const first = gear.primary1 ? 'primary1' : null;
  const second = gear.primary2 ? 'primary2' : null;
  if (gear.hand === 'primary1') return second;
  if (gear.hand === 'primary2') return first;
  return first ?? second;
}

/** What an enemy spawn takes from its type. */
function typeOptions(type: EnemyDef): EnemySpawnOptions {
  return {
    skill: type.skill,
    faction: type.faction,
    outfits: type.outfits?.length ?? 1,
    type: type.id,
    voiced: !!(type.voice?.breathe || type.voice?.mutter),
    limbHealth: type.limbHealth,
  };
}

/** The outfit an enemy of this type was given at spawn (Character.look). */
function outfitOf(type: EnemyDef, outfit: number): Outfit {
  const outfits = type.outfits;
  if (!outfits) return DEFAULT_OUTFIT;
  return outfits[outfit] ?? outfits[0]!;
}

/**
 * A solo raid from a config in content/raids, on the shared simulation. You start at a
 * random player spawn wearing your profile's gear, from the server. Containers and
 * enemies' pockets are rolled from loot tables, and every enemy spawn has an enemy of its
 * type with a rolled loadout, which guards its spawn or walks its patrol, and fights you
 * once it notices you. The dead stay down. It ends for you when you extract, die or run
 * out of time, with a results screen. On the raid server it starts from the welcome's view
 * and runs there; here only the tutorial and a play-test run. Your active quests' markers on
 * this map show through walls until investigated, and their quest items lie at one of
 * their spots (session 14b).
 */
export async function startPlay(el: PlayElements, options: PlayOptions): Promise<void> {
  // How the raid runs on this device, from now: sent with its result (RaidPerf).
  const frames = new FrameRecord(performance.now());
  errorScreen.current = `raid:${options.raid}`;
  const coop = options.coop ?? null;
  const status = options.status ?? (() => {});
  // A guest connects first: the host's raid is where it starts from, like a saved raid.
  let guest: CoopGuest | null = null;
  let welcome: Welcome | null = null;
  // Admin cheats (dev builds only); ?peaceful turns that one on too. Read again when
  // resuming, so a change on the admin page applies.
  const cheats = readCheats();
  cheats.peaceful ||= options.peaceful;
  /** Watching someone's raid (Phase 7): their view and HUD, with no part in it. */
  const watching = coop?.role === 'watch' ? coop : null;
  if (watching) {
    ({ guest, welcome } = await CoopGuest.watch(watching.target, status, watching.replay));
    status('');
  } else if (coop?.role === 'server') {
    // On the raid server (C14): your gear and quests went from the database, not from here.
    // The cheats go with the socket; the dev server alone applies them (raid-rooms.ts).
    ({ guest, welcome } = await CoopGuest.server(coop.room, status, cheatQuery(cheats)));
    status('');
    // Its result is the raid server's (C16), with how the raid ran here, sent now and then.
    const server = guest;
    let sentAt = performance.now();
    let marksSent = 0;
    const sendPerf = setInterval(() => {
      if (server.lost) return clearInterval(sendPerf);
      const news = server.marksChanged !== marksSent;
      if (!news && performance.now() - sentAt < PERF_EVERY_MS) return;
      const perf = frames.result();
      if (!perf) return;
      sentAt = performance.now();
      marksSent = server.marksChanged;
      const round = (n: number): number => Math.round(n * 100) / 100;
      const net = {
        ...server.net,
        pulled: round(server.net.pulled),
        marks: server.net.marks.map((m) => ({ ...m, amount: round(m.amount) })),
      };
      server.perf({ ...perf, device: deviceKind(), graphics: settings.current.graphics, net });
    }, PERF_MARKS_MS);
  }
  const tutorialMode = options.tutorial ?? null;
  const raid = options.test?.raid ?? loadRaid(options.raid);
  // The map's nav bake (PT-17) downloads while the map compiles; a test map has none.
  const recorded = watching?.replay;
  const navBake = options.test?.map
    ? Promise.resolve(null)
    : recorded
      ? Promise.resolve(recorded.nav)
      : fetchNavBake(raid.map);
  // The map's own file is fetched here unless the deploy screen showed it already.
  const given = options.test?.map ?? recorded?.map;
  if (!given) await ensureMap(raid.map);
  const map = given ?? loadMap(raid.map);
  const items = loadItems();
  const lootTables = loadLootTables();
  const { types, loadouts } = loadEnemies();
  checkEnemySpawns(map);
  checkLootContainers(map);
  const lootKinds = loadLootContainers();
  const lootBlends = loadLootBlends();
  const quests = [...loadQuests().values()];
  const world = new CollisionWorld(map.world);
  const navStart = performance.now();
  const { nav, baked: navBaked } = navFromBake(world, map.world, await navBake);
  const navMs = performance.now() - navStart;

  // The graphics setting: antialiasing is fixed with the context, so a change to it waits
  // for the next raid; the pixel ratio follows a change at once (below, with resize).
  const graphics = (): (typeof GRAPHICS_QUALITY)[GraphicsQuality] =>
    GRAPHICS_QUALITY[settings.current.graphics];
  const renderer = new THREE.WebGLRenderer({
    canvas: el.canvas,
    antialias: graphics().antialias,
    powerPreference: 'high-performance',
  });
  // Night vision's softness draws the scene at a lower resolution (GZ-5): cheaper, not dearer.
  let nvScale = 1;
  // Lowered while the GPU is behind, never under one device pixel a CSS pixel.
  // It starts where this device's last raid settled at this graphics setting, so a phone
  // that can't hold full resolution doesn't spend each raid's first seconds finding out.
  const scaleKey = `mes.resolution.${settings.current.graphics}`;
  const savedScale = (): number => {
    try {
      return Number(localStorage.getItem(scaleKey) ?? 1);
    } catch {
      return 1;
    }
  };
  const dynamic = new DynamicResolution(savedScale());
  const pixelRatio = (): number => {
    const chosen = Math.min(window.devicePixelRatio, graphics().pixelRatio);
    return Math.max(Math.min(chosen, 1), chosen * dynamic.scale) * nvScale;
  };
  renderer.setPixelRatio(pixelRatio());
  // Landmarks past the fog, the world over them, then the gun over it, depth cleared
  // between each, so the gun never pokes into walls.
  renderer.autoClear = false;
  // three's order, sorted without boxing a number per comparison (render-sort.ts).
  useQuietSorts(renderer);
  // Count every pass in the stats.
  renderer.info.autoReset = false;
  const { sky, fogNear, fogFar } = map.environment;
  const scene = new THREE.Scene();
  // The sky is the clear color, not the scene's background: a background clears the
  // screen, which would wipe the landmarks drawn before the world.
  renderer.setClearColor(sky);
  scene.fog = new THREE.Fog(sky, fogNear, fogFar);
  // The far plane follows the fog distance.
  // The near plane is as far out as a wall allows: each halving of it halves the depth there is
  // to tell two faces close together apart, far off (bus windows tore, 2026-12-09).
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, fogFar);
  // The gun view's own camera (2026-11-18): the camera's place and turn, but looking
  // through a scope it keeps the aimed field of view while the world zooms, so the gun and
  // scope stay their size. Near enough for an eyepiece brought up to the eye.
  const gunCamera = new THREE.PerspectiveCamera(FOV, 1, 0.005, 10);
  camera.rotation.order = 'YXZ';
  const landmarks = new LandmarkPass(map);

  // A build drops the merged map's JS copies once they're on the GPU (PF-5); the dev server
  // keeps them for the note gun, which picks what's drawn.
  const mapView = buildMap(map, { free: !import.meta.env.DEV });
  // Only the props within the fog and in view go to the GPU (PF-6).
  const props = new PropCuller(mapView.instanced, fogFar);
  scene.add(mapView.root);
  // three uploads every buffer again when a lost context comes back (iOS can drop it).
  // Restoring also resets the clear color, the sky, to black.
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    renderer.setClearColor(sky);
    mapView.restoreChunks();
  });
  // The raid's open extraction points, drawn once it has them: built again when they
  // change (the raid starting, or a co-op guest getting the host's pick).
  const groundItems = new GroundItems(items);
  scene.add(groundItems.root);
  if (options.debug) scene.add(buildDebug(map, world.terrain));
  if (options.nav) scene.add(buildNavOverlay(nav));
  const aiDebug = options.debug ? new AiDebug() : null;
  if (aiDebug) scene.add(aiDebug.root);
  const effects = new Effects();
  scene.add(effects.root);
  const grenades = new GrenadeViews(items, world);
  scene.add(grenades.root);
  const viewmodel = new Viewmodel();
  // What moves takes the bake's darkness where it stands (LT-2b), once the bake is applied.
  const standing = new StandingLight(world, map.environment.light, indoorLight(map));
  const gunShading = new Shading();
  // Shots and explosions light the world for a moment (LT-4).
  const flashes = new Flashes(world);
  const flashlights = new Flashlights(world);
  void mapView.baked.then((ok) => {
    if (!ok) return;
    standing.on = true;
    groundItems.setShade((x, y, z) => standing.at(x, y, z));
  });
  const lasers = new Lasers();
  scene.add(lasers.root);
  const cues = new SoundCues(sounds(), world, items, types);
  // Rendered now rather than as each is first heard (if audio is unlocked yet).
  sounds().prepare();
  // The bodies: ours (the default, CH-5c), or the pack's with ?body=pack for comparing.
  const makeBody: BodyMaker = wantsOwnBody()
    ? (outfit, c) => new OwnBody(outfit, c)
    : await (async (): Promise<BodyMaker> => {
        const rig = new CharacterRig(await loadCharacter('/characters/mannequin.glb'));
        return (outfit, c) => new CharacterBody(rig, outfit, c);
      })();

  const controls = new Controls(el.canvas, el.hud);
  const rumble = new PadRumble();
  controls.pad.onSoundLocked = () =>
    el.raidHud.note('No sound yet: click or press a key once', performance.now(), 5000);
  // On the raid server: its view of the raid, and who you are in it.
  const joined = welcome && { spawn: welcome.spawn, player: welcome.you, sim: welcome.state };
  const sim = joined?.sim ?? createState(options.seed ?? Date.now() >>> 0);
  // How far noises carry for the AI on this map (AI rework session 1).
  sim.hearingScale = map.hearingScale ?? 1;
  const spawns = map.markers.filter((m) => m.type === 'playerSpawn');
  // A map with no spawns yet (one being laid out) can still be played from ?at (the editor's
  // camera target): a stand-in spawn there, facing north, with every extraction open.
  const atSpawn = (): (typeof spawns)[number] => {
    if (!options.at)
      throw new Error('the map has no player spawn: place one, or play from the camera target');
    const [x, z, y] = options.at;
    return { type: 'playerSpawn', id: 'at', x, z, y: y ?? world.terrain.heightAt(x, z), yaw: 0 };
  };
  const spawn =
    spawns.find((m) => m.id === (joined?.spawn ?? options.spawn)) ??
    (spawns.length ? pick(createRng(Date.now() >>> 0), spawns) : atSpawn());
  let player: Character;
  if (joined) {
    const found = sim.entities.find((e) => e.id === joined.player);
    if (!found) throw new Error('the raid server sent no player');
    player = found;
    controls.yaw = player.yaw;
    controls.pitch = player.pitch;
  } else {
    // Below the spawn's height plus a little, so a spawn under a roof stays inside.
    const [startX, startZ, startY] = options.at ?? [spawn.x, spawn.z];
    player = spawnCharacter(
      sim,
      world,
      startX,
      startZ,
      spawn.yaw,
      // ?at without a height stands you on the floor nearest the ground there, not on a roof.
      startY ?? (options.at ? world.terrain.heightAt(startX, startZ) + 1 : spawn.y + 0.5),
    );
    player.gear = structuredClone(options.profile.gear);
    markBrought(player);
    placeLootContainers(sim, map, lootKinds);
    fillLootContainers(sim, map, items, lootTables, lootKinds, lootBlends);
    rollLootSpawns(sim, map, items, lootTables, lootBlends);
    startRaid(sim, map, options.duration ?? raid.duration);
    // Your extractions: those your spawn allows, rotating ones picked for it.
    openExtractions(sim, player, spawn);
    if (!tutorialMode)
      startQuests(sim, map, items, player.id, {
        ...raidObjectives(options.profile, quests, raid.map),
        balance: options.profile.money,
      });
    controls.yaw = spawn.yaw;
  }
  // On the raid server your character comes with the cheats it gave you, which this copy
  // keeps: none means the server isn't the dev server (or joined before they were sent).
  if (!guest) applySimCheats(player, cheats);
  if (anyCheat(cheats))
    el.raidHud.note(
      guest && !player.admin && simCheats(cheats)
        ? 'Admin cheats are off on this server'
        : 'Admin cheats on',
      performance.now(),
    );
  const held = heldWeapon(player);
  if (held) viewmodel.setGun(held, items);
  // The tutorial's steps (TU-3), followed after every tick; its card shows the one on.
  const tutorialProgress = tutorialMode ? startTutorial(player) : null;
  const tutorialCard = tutorialMode
    ? new TutorialCard(el.tutorial, tutorialMode.def, el.hud, tutorialMode.leave)
    : null;
  tutorialCard?.show(0);
  skipTutorial.set(tutorialMode && tutorialMode.leave);
  /** A dev screen (a note being written) is open. */
  let devScreen = false;
  // Map notes and the note gun in every raid on the dev server; a build leaves them out.
  let noteGun: NoteGun | null = null;
  let noteGunModel: typeof NOTE_GUN | null = null;
  if (import.meta.env.DEV) {
    const dev: DevHooks = {
      scene,
      camera,
      view: mapView.root,
      screen: (open) => {
        devScreen = open;
        controls.reset();
        controls.cursor.want(!open);
      },
    };
    import('../dev-notes')
      .then((m) => {
        noteGunModel = m.NOTE_GUN;
        noteGun = m.showNotes(raid.map, dev);
      })
      .catch((err: unknown) => console.error('map notes failed', err));
  }
  /** What each quest marker on this map is for, shown under the crosshair. */
  const markerText = new Map<string, string>();
  for (const q of quests) {
    for (const o of q.objectives) {
      if ((o.type === 'investigate' || o.type === 'use') && o.map === raid.map)
        markerText.set(o.marker, objectiveText(items, o));
    }
  }
  // Locked doors cut the nav grid now, not in the first frame.
  syncDoors(sim, world, nav);
  syncGlass(sim, world);
  updateGlass(mapView, sim.glass);
  updateSearchedLooks(mapView, sim.loot);

  // Enemies: their type's skill, and its loadout (or the spawn's) rolled.
  const patrols = new Map(map.patrols.map((p) => [p.id, p]));
  const names = new Map<number, string>();
  /** Each enemy's type once seen, for a kill after it's out of your view. */
  const typeOf = new Map<number, string>();
  const enemies: {
    c: Character;
    body: GameBody;
    zones: CapsuleBody | null;
    diedAt: number;
    arm: () => void;
  }[] = [];
  const enemyChars: Character[] = [];
  const bodyOf = new Map<number, GameBody>();
  const enemyBars = cheats.enemyHealth ? new EnemyBars(el.enemyBars) : null;
  el.enemyBars.hidden = !enemyBars;
  /**
   * Draws an enemy of a type that's in the state, armed by `arm` (if it isn't yet).
   */
  function addEnemy(c: Character, name: string, outfit: Outfit, arm: () => void): void {
    const body = makeBody(outfit, c);
    scene.add(body.root);
    const zones = options.hitZones ? new CapsuleBody(0.45) : null;
    if (zones) scene.add(zones.root);
    enemies.push({ c, body, zones, diedAt: 0, arm });
    enemyChars.push(c);
    bodyOf.set(c.id, body);
    names.set(c.id, name);
    if (c.look) typeOf.set(c.id, c.look.type);
    enemyBars?.add(c);
  }
  // A new raid puts its enemies in (sim/waves.ts): the bosses and a third of the scavs now,
  // the rest of the scavs in waves. On the raid server they're in its state already.
  // With the no enemies cheat none come in, now or later; the tutorial needs its own.
  if (!joined && (!cheats.noEnemies || tutorialMode))
    startEnemies(sim, world, map, items, { types, loadouts, tables: lootTables, patrols });
  /** Arming for ?respawn: its type's loadout and loot (not a spawn's own). */
  const armOf = (c: Character, type: EnemyDef) => (): void => {
    equipLoadout(c, items, loadouts.get(pickLoadout(type.loadout, sim.rng))!, sim.rng);
    rollEnemyLoot(c, items, lootTables, type.loot, undefined, sim.rng);
  };
  /**
   * Draws everyone in the state not drawn yet: at the start, and each tick for those
   * arriving in waves or from a spawner gun, or coming into view on the raid server. A
   * character with no look is another player (C21: the welcome names only the party).
   */
  function drawNewEnemies(all: boolean): void {
    for (let i = 0; i < sim.entities.length; i++) {
      const c = sim.entities[i]!;
      if (bodyOf.has(c.id) || c.id === player.id) continue;
      if (!c.look) {
        if (!guest) continue;
        addOther(c);
      } else {
        const type = types.get(c.look.type);
        if (!type) continue;
        addEnemy(c, type.name, outfitOf(type, c.look.outfit), armOf(c, type));
      }
      // In a raid, one body a tick: building a whole wave's in one frame is a hitch, and
      // the rest are a tick or two late where no one is looking yet.
      if (!all) return;
    }
  }
  // The other players on the raid server, drawn like enemies but never armed or brought back.
  const others: { c: Character; body: GameBody }[] = [];
  /** The player's party mates in the raid, whom aim assist never helps aim at. */
  const mates = new Set<number>(welcome?.mates ?? []);
  /** Another player; named if in the party (a stranger's name comes with a death: DeathEvent.name). */
  function addOther(c: Character, name?: string): void {
    const body = makeBody(DEFAULT_OUTFIT, c);
    scene.add(body.root);
    others.push({ c, body });
    bodyOf.set(c.id, body);
    if (name) names.set(c.id, name);
  }
  if (guest && welcome) {
    for (const [id, name] of Object.entries(welcome.players)) {
      const c = sim.entities.find((e) => e.id === Number(id));
      if (c && c !== player) addOther(c, name);
    }
  }
  drawNewEnemies(true);
  /** The view jumped (a watcher changed player): the next frame starts there, not eased. */
  let viewJumped = false;
  const watchBar: WatchStrip | null =
    watching && guest
      ? watching.replay
        ? watching.replay.bar(document.body, () => watching.over('left'), scene)
        : new WatchBar(document.body, guest, () => watching.over('left'))
      : null;
  if (guest && watching) {
    // A whole new view, perhaps another player's (the one watched went out, or a swap).
    guest.onView = (w) => {
      for (const [id, name] of Object.entries(w.players)) names.set(Number(id), name);
      mates.clear();
      for (const id of w.mates) mates.add(id);
      const next = sim.entities.find((e) => e.id === w.you);
      if (!next || next === player) return;
      // Through their eyes now: their body goes, and the one watched before gets one
      // (drawNewEnemies, each tick).
      const at = others.findIndex((o) => o.c.id === w.you);
      if (at >= 0) {
        const { body } = others.splice(at, 1)[0]!;
        scene.remove(body.root);
        body.dispose();
      }
      bodyOf.delete(w.you);
      player = next;
      viewJumped = true;
      // The screens were the last player's: this one's come with their view.
      closeScreen();
      hands.closePickers();
    };
    for (const [id, name] of Object.entries(welcome?.players ?? {})) names.set(Number(id), name);
    watchBar!.update(player.id, names);
  }
  guest?.start();

  /** An admin spawner gun's shot landed: an enemy of its type there, armed, facing back. */
  function spawnRequested(e: SpawnRequestEvent): void {
    const type = types.get(e.enemy);
    if (!type) return;
    const c = spawnEnemy(sim, world, e.x, e.y, e.z, e.yaw, typeOptions(type));
    armOf(c, type)();
    drawNewEnemies(true);
  }

  const input: PlayerInput = {
    moveX: 0,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
  };
  const inputs: Record<EntityId, PlayerInput> = { [player.id]: input };
  // What the frame draws between ticks: the eye, aim, recoil and how far drawn what's in
  // hand is, from the last two ticks.
  // The view between ticks. Look comes from the controls, every frame.
  const prev = {
    x: eyeX(player),
    y: eyeHeight(player),
    z: eyeZ(player),
    lean: 0,
    aim: 0,
    rp: 0,
    ry: 0,
    sp: 0,
    sy: 0,
    drawn: 1,
    steps: 0,
    yaw: 0,
    pitch: 0,
  };
  const cur = { ...prev };

  const stats = new Stats(
    el.stats,
    renderer,
    `${raid.name}  ${map.name}  spawn ${spawn.id}${options.debug ? '  debug' : ''}  ` +
      `nav ${nav.nodeCount} nodes ${navMs.toFixed(0)} ms${navBaked ? ' baked' : ''}  ${options.note}`,
    () =>
      `${awarenessSummary()}  ${player.mode}${player.height < 1.19 ? ' prone' : player.height < 1.79 ? ' crouched' : ''}  ` +
      `x ${player.x.toFixed(1)} y ${player.y.toFixed(2)} z ${player.z.toFixed(1)}  ` +
      `speed ${hypot(player.vx, player.vz).toFixed(1)} m/s` +
      `${controls.sprint ? '  sprint' : ''}${controls.aim ? '  aim' : ''}${input.fire ? '  fire' : ''}`,
  );

  // The perf report (scripts/perf-report.mjs, PF-1) reads the renderer and the scene and turns
  // the view through this; dev and perf builds only, so a player's build leaves it out.
  // stepping.go starts a ?stepped raid's sim.
  const stepping = { go: false };
  if (DEV_OR_PERF)
    (globalThis as { __raid?: unknown }).__raid = {
      renderer,
      scene,
      camera,
      controls,
      sim,
      enemies,
      step: stepping,
    };

  /** How many enemies are on edge, e.g. "1 alert 2 suspicious"; "calm" if none. */
  function awarenessSummary(): string {
    let alert = 0;
    let suspicious = 0;
    let searching = 0;
    for (const c of enemyChars) {
      if (c.health.dead || !c.ai) continue;
      if (c.ai.awareness === 'alert') alert++;
      else if (c.ai.awareness === 'suspicious') suspicious++;
      else if (c.ai.awareness === 'searching') searching++;
    }
    const parts = [];
    if (alert) parts.push(`${alert} alert`);
    if (suspicious) parts.push(`${suspicious} suspicious`);
    if (searching) parts.push(`${searching} searching`);
    return parts.length ? parts.join(' ') : 'calm';
  }

  // Scratch for the aim-assist check.
  const aimHit = createCharacterHit();
  const aimWorld = createRayHit();
  /** The knife, if it's in hand. */
  const knifeOut = (): boolean => player.gear.hand === 'knife';

  /**
   * Whether the crosshair (with recoil) is on someone living in range (the knife's reach
   * with the knife out) and in sight: the AI and other players alike, so assist never tells
   * one from the other (C19), but never a party mate.
   */
  function onTarget(): boolean {
    const w = heldWeapon(player);
    let range: number;
    if (w) range = statAt('range', weaponDef(items, w.item).stats.range);
    else if (knifeOut()) range = KNIFE.reach;
    else return false;
    const yaw = controls.yaw + player.recoilYaw + (player.swayYaw ?? 0);
    const pitch = controls.pitch + player.recoilPitch + (player.swayPitch ?? 0);
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp;
    const dy = Math.sin(pitch);
    const dz = -Math.cos(yaw) * cp;
    const ex = eyeX(player);
    const ey = eyeHeight(player);
    const ez = eyeZ(player);
    const wall = world.raycast(ex, ey, ez, dx, dy, dz, range, aimWorld);
    const reach = Math.min(wall, range);
    const d = raycastCharacters(sim, ex, ey, ez, dx, dy, dz, reach, player.id, aimHit, world);
    // No help aiming at a party mate, or at someone hidden in smoke.
    return (
      d < Infinity &&
      !mates.has(aimHit.id) &&
      !smokeBlocks(sim.smokes, ex, ey, ez, ex + dx * d, ey + dy * d, ez + dz * d)
    );
  }

  // Rotational aim assist on a pad: the bearing to the target under the crosshair, a tick
  // ago and now, by target (input/aim-follow.ts).
  let followId = 0;
  const followPrev = { yaw: 0, pitch: 0 };
  const followNow = { yaw: 0, pitch: 0 };
  const followOut = { yaw: 0, pitch: 0 };
  function followTarget(target: boolean): void {
    const share = PAD_FOLLOW[settings.current.aimAssist] * (controls.aim ? 1 : HIP_FOLLOW);
    const c = target && inputMode.gamepad && share > 0 ? entityById(sim, aimHit.id) : undefined;
    if (!c) {
      followId = 0;
      controls.followYaw = controls.followPitch = 0;
      return;
    }
    bearing(
      eyeX(player),
      eyeHeight(player),
      eyeZ(player),
      c.x,
      c.y + c.height * FOLLOW_HEIGHT,
      c.z,
      followNow,
    );
    if (followId === c.id) followRate(followPrev, followNow, 1 / TICK_RATE, share, followOut);
    else followOut.yaw = followOut.pitch = 0;
    controls.followYaw = followOut.yaw;
    controls.followPitch = followOut.pitch;
    followId = c.id;
    followPrev.yaw = followNow.yaw;
    followPrev.pitch = followNow.pitch;
  }

  const debugRng = createRng(1);
  const muzzle = new THREE.Vector3();
  const gunPoint = new THREE.Vector3();
  const viewInverse = new THREE.Quaternion();

  // Debug: where the sim will fire (cyan: its eye, look and recoil, without spread, to the
  // first surface) and where the player's last shots landed (magenta). Drawn over
  // everything, so on the phone you can see whether they line up with the crosshair.
  function debugMarker(color: number): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ color: color, depthTest: false, fog: false }),
    );
    m.renderOrder = 10;
    m.visible = false;
    scene.add(m);
    return m;
  }
  const aimMarker = options.debug ? debugMarker(0x00e5ff) : null;
  const shotMarkers = options.debug ? Array.from({ length: 5 }, () => debugMarker(0xff00ff)) : [];
  let nextShotMarker = 0;
  const markerHit = createRayHit();

  /** How far a laser reaches (m), and how far away someone else's is drawn. */
  const LASER_RANGE = 100;
  const LASER_SEEN = 60;
  /** How many times worse a flashlight dazzles through night vision. */
  const NIGHT_GLARE = 1.8;
  const laserHit = createRayHit();
  const laserFrom = new THREE.Vector3();
  const laserDir = new THREE.Vector3();
  /**
   * How far a laser goes along a unit direction before it lands on something (through
   * glass, as light does) or someone other than skip, or Infinity within range.
   */
  function laserReach(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    skip: number,
  ): number {
    const wall = world.raycast(ox, oy, oz, dx, dy, dz, LASER_RANGE, laserHit, true);
    const reach = Math.min(wall, LASER_RANGE);
    return Math.min(wall, raycastCharacters(sim, ox, oy, oz, dx, dy, dz, reach, skip));
  }
  /** Someone else's lasers, along their gun, when they're near enough to see. */
  function bodyLasers(c: Character, body: GameBody, viewer: Character): void {
    if (c === viewer || c.health.dead || !body.laserCount || !body.root.visible) return;
    if (heldWeapon(c)?.laserOff) return;
    if (camera.position.distanceToSquared(body.root.position) > LASER_SEEN ** 2) return;
    for (let i = 0; i < body.laserCount; i++) {
      body.laserRay(i, laserFrom, laserDir);
      const { x, y, z } = laserFrom;
      const d = laserReach(x, y, z, laserDir.x, laserDir.y, laserDir.z, c.id);
      lasers.add(x, y, z, laserDir.x, laserDir.y, laserDir.z, d);
    }
  }
  const lightAt = new THREE.Vector3();
  const lightDir = new THREE.Vector3();
  const lightFrom: LightAim = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  /** Someone else's flashlight, from the lens on their gun when they're in view. */
  function bodyLight(c: Character, body: GameBody, viewer: Character): void {
    if (c === viewer || !lightShines(c)) return;
    const a = lightAim(c, lightFrom);
    const drawn =
      body.root.visible &&
      frustum.containsPoint(lightAt.set(a.x, a.y, a.z)) &&
      body.lightLens(lightAt);
    if (!drawn) lightAt.set(a.x, a.y, a.z);
    // A gun held through a wall doesn't light the far side: back to this side of it.
    const ex = eyeX(c);
    const ey = eyeHeight(c);
    const ez = eyeZ(c);
    lightDir.set(lightAt.x - ex, lightAt.y - ey, lightAt.z - ez);
    const out = lightDir.length();
    if (out > 1e-3) {
      lightDir.divideScalar(out);
      const d = world.raycast(ex, ey, ez, lightDir.x, lightDir.y, lightDir.z, out + 0.05);
      if (d < out + 0.05) lightAt.set(ex, ey, ez).addScaledVector(lightDir, Math.max(0, d - 0.05));
    }
    aimLight(a.yaw, a.pitch);
    flashlights.add(c.id, false, lightAt, lightDir);
  }
  function aimLight(yaw: number, pitch: number): void {
    const cp = Math.cos(pitch);
    lightDir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  }
  /** Keeps a marker about the same size on screen at any distance. */
  function placeMarker(m: THREE.Mesh, x: number, y: number, z: number, size: number): void {
    m.position.set(x, y, z);
    m.scale.setScalar(Math.max(0.01, camera.position.distanceTo(m.position) * size));
    m.visible = true;
  }

  // The hand-slot and heal buttons. A med picked from the heal button's picker is used
  // next tick.
  let picked: MedRef | 'cancel' | null = null;
  // Rounds picked from the reload button's picker, loaded with the next tick's reload.
  // The grenade picked is named on screen too (on a desktop, where the button is hidden).
  const hands = new HandsHud(
    el.hud,
    (ref) => (picked = ref),
    (name) => el.raidHud.note(`Grenade · ${name}`, performance.now()),
  );
  controls.picker = hands;
  // The gray of standing in smoke.
  const smokeVeil = document.getElementById('smoke-veil')!;
  let veilShown = -1;
  // A mask's narrower view and muffled sound (AI-7), by the helmet they were last set for.
  const maskEl = document.getElementById('mask-view')!;
  let maskFor: string | null = null;
  maskEl.classList.remove('on');
  sounds().setMuffle(null);
  // GZ-2: what the helmet takes of the view (one element over the screen, set when the
  // helmet changes, so nothing per frame), and how well the head's gear hears.
  const helmetEl = document.getElementById('helmet-view') ?? document.createElement('div');
  helmetEl.id = 'helmet-view';
  maskEl.after(helmetEl);
  helmetEl.classList.remove('on');
  // What the hearing and the helmet's view were last set from: compared by field, so no
  // key string is built each frame.
  let hearHelmet: string | null = null;
  let hearHeadset: string | null = null;
  let hearOn = false;
  let viewHelmet: string | null = null;
  // −1: never set, so the first frame sets it.
  sounds().setHearing(0);
  // GZ-5: night vision, switched by the player (N, or the helmet's details), drawn while on
  // and goggles are fitted.
  const nvEl = document.getElementById('nv-view') ?? document.createElement('div');
  nvEl.id = 'nv-view';
  helmetEl.after(nvEl);
  let nvFor: string | null = null;
  showNightVision(nvEl, null);
  resetNightVision();

  // Debug actions: hurt me, heal me; on screen and keys 7 and 8.
  if (options.debug) {
    const bar = document.createElement('div');
    bar.className = 'debug-actions';
    ['hurt', 'heal'].forEach((label, i) => {
      const b = document.createElement('button');
      b.textContent = `${i + 7} ${label}`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        controls.pressDebug(i);
      });
      bar.append(b);
    });
    document.body.append(bar);
  }

  // The raid screen: inventory and looting, map and quests. The raid keeps running while
  // it's open; you stand still. Its actions are sent with the next tick's input.
  let screen: RaidScreenHandle | null = null;
  let opening = false;
  let screenOpen = false;
  // The hand last frame: switching weapons lets go of a toggled aim (2026-11-16).
  let lastHand: string | null = null;
  // What the open screen shows beside your gear (a container or body is searched while open).
  let openTarget: Owner | null = null;
  const pending: InventoryAction[] = [];
  input.inventory = pending;
  let inventoryChanged = false;
  /** Whether "No room to lie down" is up for this try (CH-5d), so it shows once a try. */
  let noRoomShown = false;
  /**
   * The last item on the ground the use button went for, to name it if there's no room. Kept
   * past its tick (the raid server's answer comes a round trip later), until the raid screen
   * opens, whose own moves can be refused too.
   */
  let taking: string | null = null;
  const useButton = el.hud.button('interact');
  let useLabel = '';
  const spotHold = new SpotHold();
  const nameOf = (o: Owner): string => {
    if (o.kind === 'container') {
      const l = lootContainerById(sim, o.id);
      return l ? (lootKinds.get(l.def)?.name ?? l.def) : 'Container';
    }
    if (o.kind === 'ground') return 'On the ground';
    return o.kind === 'body' ? `${names.get(o.id) ?? 'Body'} (dead)` : 'You';
  };
  /** The raid screen's tab: yours, said for those watching; or, watching, theirs. */
  let screenTab: RaidTab = 'inventory';
  let screenCtx: RaidContext | null = null;
  function openScreen(target: Owner | null): void {
    controls.reset();
    taking = null;
    screenOpen = true;
    openTarget = target;
    controls.cursor.want(false);
    if (screen) {
      screen.setTarget(target);
      el.raid.hidden = false;
      return;
    }
    if (opening) return;
    opening = true;
    import('../ui/raid')
      .then((ui) => {
        opening = false;
        if (!screenOpen) return;
        // It opens on the inventory tab; a watcher's opens on the tab they're on.
        if (!watching) screenTab = 'inventory';
        screenCtx = {
          sim,
          player,
          items,
          world,
          map,
          profile: options.profile,
          quests,
          nameOf,
          ...(watching
            ? // Their screen, shown as it is: nothing done here reaches their raid.
              { send: () => {}, use: () => {}, close: () => {}, tab: screenTab }
            : {
                send: (a) => pending.push(a),
                // Started or stopped from the inventory: sent like the heal button's picker.
                use: (u) => (picked = u),
                close: closeScreen,
                onTab: (t) => (screenTab = t),
              }),
        };
        screen = ui.openRaidScreen(el.raid, screenCtx, openTarget);
      })
      .catch((err: unknown) => {
        opening = false;
        screenOpen = false;
        console.error('raid screen failed', err);
        reportError(err);
      });
  }
  function closeScreen(): void {
    screenOpen = false;
    openTarget = null;
    // From the key or click that closed it, if it was one: browsers only lock on a gesture.
    if (!ended) controls.cursor.want(true);
    pending.length = 0;
    screen?.hide();
    // A fresh handle next time, so it opens on the inventory tab.
    screen = null;
    screenCtx = null;
  }

  const sameOwner = (a: Owner | null, b: Owner | null): boolean =>
    a?.kind === b?.kind &&
    (a as { id?: unknown } | null)?.id === (b as { id?: unknown } | null)?.id;
  /**
   * Watching (Phase 7): the screens the watched player has open are opened here too, from
   * their word of them (net/raid-ui.ts); what the screens show is in their view already.
   */
  function showTheirScreens(ui: RaidUi): void {
    if (!ui.screen) {
      if (screenOpen) closeScreen();
    } else {
      if (!screenOpen || !sameOwner(openTarget, ui.screen.target)) openScreen(ui.screen.target);
      if (screenTab !== ui.screen.tab) {
        screenTab = ui.screen.tab;
        if (screenCtx) screenCtx.tab = screenTab;
        screen?.refresh();
      }
    }
    if (hands.pickerKind !== ui.picker) {
      hands.closePickers();
      if (ui.picker === 'heal') hands.showPicker(player, items);
      else if (ui.picker === 'grenade') hands.showGrenadePicker(player, items);
    }
  }

  // The raid ends for you when you extract, die or run out of time; the results screen
  // comes up a moment later after a death, so you see it happen.
  let kills = 0;
  /** Who you killed and when, oldest first (for the results' kill list). */
  const killList: RaidKill[] = [];
  /** Your kills' enemy types and headshots, for PMC XP (2026-11-11). */
  const xpKills: RaidKillXp[] = [];
  /** Real players you killed outside your party, for PMC XP. */
  const xpPlayers: PlayerKills = { count: 0, heads: 0 };
  /** Containers you searched first, for PMC XP. */
  let searched = 0;
  /** The enemy type that killed you, if one did. */
  let killedBy: string | null = null;
  /** What hurt you, to tell what killed you. */
  const taken: DamageLog = [];
  // Fetch the screens a raid opens later (inventory, settings, results) now, while the
  // build this page came from is still the one deployed: a deploy mid-raid would leave their
  // chunks missing (2026-11-10, "settings failed" while spectating). Failing here reloads
  // (app/stale-build.ts), before the raid has much to lose.
  void Promise.all([import('../ui/raid'), import('../ui/results'), import('../ui/menu')]).catch(
    () => undefined,
  );
  /** Hits between you and enemies, for the last fight on the results. */
  const fight: FightLog = [];
  /** The enemy that killed you, if one did. */
  let killerId = 0;
  /** Where the killing damage spilled over from and to, if it did. */
  let killSpill: DeathEvent['spill'];
  /** HP lost since you last weren't bleeding, and where you bled as the tick began. */
  let bled = 0;
  const bleedingFrom: boolean[] = [];
  let ended: RaidResult | null = null;
  let resultsAt = 0;
  // Giving up from the settings screen kills you on the next tick.
  let givingUp = false;
  let gaveUp = false;
  if (!tutorialMode && !watching)
    giveUp.set(() => {
      givingUp = true;
      // The results screen wants the cursor free.
      controls.cursor.want(false);
    });
  /** The latest fight, everyone in it, newest hit first, each with the other's name. */
  const combatOf = (): NonNullable<RaidResult['combat']> =>
    lastCombat(fight).map((h) => ({
      ...h,
      name: h.other === 0 ? ownDeathName(h) : (names.get(h.other) ?? 'Someone'),
    }));
  /** How far apart, and the shooter's gun and round (or knife), as a hit lands. */
  const fightInfo = (e: { by: number; target: number; cause: string }): FightInfo => {
    const from = sim.entities.find((c) => c.id === e.by);
    const to = sim.entities.find((c) => c.id === e.target);
    const info: FightInfo = {};
    if (from && to) info.distance = hypot3(from.x - to.x, from.y - to.y, from.z - to.z);
    if (from && e.cause === 'melee') info.weapon = KNIFE_ID;
    const gun = from && e.cause === 'shot' ? heldWeapon(from) : null;
    if (gun) {
      info.weapon = gun.item;
      const round = loadedAmmo(gun);
      if (round) info.ammo = round;
    }
    return info;
  };
  function endRaid(how: LeaveReason | 'killed', detail: string, now: number, place?: string): void {
    // Their raid ending isn't yours: the raid server says when there's no one left to watch.
    if (watching) return;
    if (ended) return;
    el.hitDirection.clear();
    giveUp.set(null);
    skipTutorial.set(null);
    tutorialCard?.close();
    if (tutorialMode) {
      // Nothing to keep, lose or save.
      ended = {
        how,
        detail,
        seconds: sim.tick / TICK_RATE,
        kills,
        kept: [],
        lost: [],
        quests: [],
        keptAll: false,
        tutorial: true,
      };
      resultsAt = now + (how === 'killed' ? RESULTS_AFTER_DEATH_MS : 0);
      closeScreen();
      return;
    }
    const survived = how === 'extracted';
    const keepAll = survived;
    const kept = keptItems(player.gear, keepAll);
    const seconds = sim.tick / TICK_RATE;
    const investigated = investigatedBy(sim, player.id);
    const record = sim.raid?.records?.[player.id];
    // What the server will give, worked out the same way (xp.ts).
    const xp = raidXp(how, seconds, xpKills, searched, types, xpPlayers);
    // What the server will count, worked out the same way on copies of what it's sent
    // (settled, so found-in-raid value counts): quest items it takes.
    const settled = keptGear(structuredClone(player.gear), keepAll);
    settleFound(settled, xp.runThrough, survived);
    const done = raidProgress(
      structuredClone(options.profile),
      quests,
      items,
      raid.map,
      { how, investigated, ...(record ? { record } : {}) },
      settled,
      types,
    );
    const isQuestItem = (i: Item): boolean => itemDef(items, i.item).type === 'quest';
    ended = {
      // Out, with others of the party in it: what's left of them can be watched (Phase 7).
      ...(coop?.role === 'server' && mates.size
        ? { spectate: watchUrl({ room: coop.room }, options.raid) }
        : {}),
      how,
      detail,
      seconds,
      kills,
      killList: [...killList].reverse(),
      map: raid.name,
      ...(place ? { place } : {}),
      kept: kept.filter((i) => !isQuestItem(i)),
      lost: gearItems(player.gear).filter((i) => !kept.includes(i)),
      quests: [
        ...done.map((d) => ({ quest: d.quest.name, text: objectiveText(items, d.objective) })),
        // Quest items newly banked (got out with, and a later step needs them).
        ...(settled.quest ?? [])
          .filter((x) => !player.gear.quest?.some((y) => y.item === x.item && y.banked))
          .map((x) => ({
            quest: 'Quest item banked',
            text: `${itemDef(items, x.item).name}: kept now, even if you die, until it's used`,
          })),
      ],
      ...(how === 'killed' ? { combat: combatOf(), killedBy: killedBy ?? detail } : {}),
      keptAll: keepAll,
      xp: { ...xp, before: options.profile.xp },
    };
    // The raid server sends the API its own result (C16): nothing is sent from here.
    resultsAt = now + (how === 'killed' ? RESULTS_AFTER_DEATH_MS : 0);
    closeScreen();
  }
  /**
   * The raid server ended the raid for a fault of its own (C27): nothing is lost and nothing
   * gained. What's shown as kept is the gear as it went in, which is what the API keeps.
   */
  function endAsFault(now: number): void {
    if (watching || ended) return;
    el.hitDirection.clear();
    giveUp.set(null);
    skipTutorial.set(null);
    tutorialCard?.close();
    const went = options.profile.gear;
    ended = {
      how: 'fault',
      detail: 'The raid server failed. Your gear is back as it went in.',
      seconds: sim.tick / TICK_RATE,
      kills: 0,
      map: raid.name,
      kept: gearItems(went).filter((i) => itemDef(items, i.item).type !== 'quest'),
      lost: [],
      quests: [],
      keptAll: true,
    };
    resultsAt = now;
    closeScreen();
  }
  let resultsShown = false;
  function showResults(result: RaidResult): void {
    if (resultsShown) return;
    resultsShown = true;
    errorScreen.current = 'results';
    // Done with the raid server's raid: stop sending.
    guest?.close();
    import('../ui/results')
      .then((ui) => {
        // The next raid starts from the page.
        ui.showResults(el.results, result, items, () =>
          tutorialMode
            ? (flashes.clear(), flashlights.clearAll(), tutorialMode.leave())
            : location.reload(),
        );
        // Nothing more to play: stop drawing.
        pause.set('ended', true);
      })
      .catch((err: unknown) => {
        console.error('results screen failed', err);
        reportError(err);
      });
  }

  /** The view's sideways jolt from the last hit (TU-1), radians; it fades each frame. */
  let punchRoll = 0;
  /** The view's jump from the viewer's own shots (STABILITY), radians; it fades each frame. */
  let jumpPitch = 0;
  let jumpYaw = 0;
  const jumpStats = createWeaponStats();
  /**
   * The other players in your view are drawn, the rest hidden. One who drops out of your view
   * (out of sight and unheard: net/view.ts) comes back as a new object with the same id, so
   * each is found again by id, or their body would stay hidden on the old one.
   */
  function showOthers(): void {
    for (let oi = 0; oi < others.length; oi++) {
      const o = others[oi]!;
      let now: Character | undefined;
      for (let ci = 0; ci < sim.entities.length; ci++) {
        const c = sim.entities[ci]!;
        if (c.id === o.c.id) {
          now = c;
          break;
        }
      }
      if (now) {
        o.c = now;
        // Back in view: there at once, not sliding over from where you last saw them.
        if (!o.body.root.visible) o.body.tick(now);
      }
      o.body.root.visible = !!now;
    }
  }
  /** Where the view is after a tick: through your eyes. */
  function follow(): void {
    const v = player;
    // Put right by the raid server, you're eased there, not jumped.
    const ease = guest ? guest.ease : null;
    cur.x = eyeX(v) + (ease?.x ?? 0);
    cur.y = eyeHeight(v) + (ease?.y ?? 0);
    cur.z = eyeZ(v) + (ease?.z ?? 0);
    cur.lean = v.lean ?? 0;
    cur.aim = v.aim;
    cur.rp = v.recoilPitch;
    cur.ry = v.recoilYaw;
    cur.sp = v.swayPitch ?? 0;
    cur.sy = v.swayYaw ?? 0;
    const total = drawTime(items, v.gear, v.gear.hand);
    cur.drawn = total > 0 ? 1 - v.draw / total : 1;
    cur.yaw = v.yaw;
    cur.pitch = v.pitch;
  }

  let watchOver = false;
  function tick(): void {
    const t0 = performance.now();
    const now = performance.now();
    // Settings are open over a party raid, which goes on: hands off the controls.
    // Watching, too: nothing here moves anyone.
    if (pause.paused || watching) controls.reset();
    controls.update();
    // Dead, or out of the raid, or watching someone else's: no more control.
    const dead = player.health.dead || ended !== null || !!watching;
    // Aim assist is for thumbs, on a touchscreen or a controller: a mouse gets none (C19).
    const target = !dead && !inputMode.desktop && onTarget();
    controls.assist = target
      ? (inputMode.gamepad ? PAD_ASSIST : ASSIST)[settings.current.aimAssist]
      : 1;
    followTarget(target);
    // Mid-burst, assist only slows turning sideways, never pulling down against recoil.
    controls.assistPitch = (player.recoil?.shots ?? 0) > 0 ? 1 : controls.assist;
    let fire = controls.fire;
    const held = heldWeapon(player);
    noteGun?.tick(
      controls.fire,
      !dead && !screenOpen && !devScreen && !pause.paused && !controls.cursor.resuming,
      !!controls.draw || controls.swapPrimary,
    );
    const noting = !!noteGun?.out;
    if (noting) fire = false;
    // Fire aims too (a setting): the trigger waits for the gun to come all the way up.
    if (controls.fireWaitsForAim && !!held && player.aim < 1) fire = false;
    input.moveX = controls.moveX;
    input.moveY = controls.moveY;
    input.yaw = controls.yaw;
    input.pitch = controls.pitch;
    input.sprint = controls.sprint;
    input.crouch = controls.crouch;
    input.prone = controls.prone;
    input.lean = controls.lean;
    input.jump = controls.jump;
    input.fire = fire;
    // A new weapon starts at the hip (a lean stays, without aim on lean's aim), and the knife
    // or empty hands can't aim at all (controls.canAim gates every aim, aim on lean too).
    if (lastHand !== null && player.gear.hand !== lastHand) controls.dropAim();
    lastHand = player.gear.hand;
    controls.canAim = !!held && !noting;
    controls.tapFire = !!held && weaponDef(items, held.item).fireMode === 'semi';
    input.aim = controls.aim && !!held && !noting;
    input.reload = controls.reload;
    input.magCheck = controls.magCheck;
    input.draw = controls.draw ?? (controls.swapPrimary ? otherPrimary(player.gear) : null);
    input.throw = controls.throw;
    input.grenade = hands.grenadeChoice;
    input.breathe = controls.breathe;
    input.sight = controls.sight;
    input.laser = controls.laser;
    if (controls.throwPick && !dead) hands.showGrenadePicker(player, items);
    // A tap on the heal button uses what it shows, or stops a med being used.
    input.use = controls.heal ? (player.using ? 'cancel' : hands.choice) : picked;
    picked = null;
    if (controls.healPick && !dead) hands.showPicker(player, items);

    // The use button takes the item on the ground near the crosshair, opens, closes or
    // unlocks a door, or loots what's in reach, and shuts the raid screen when it's
    // open; the bag button opens your inventory.
    // What's under the crosshair is worked out for a watcher too: it's on their HUD.
    const gone = player.health.dead || ended !== null;
    const lootable =
      gone || screenOpen
        ? null
        : lootableInReach(sim, world, map.searchedLooks, player, controls.yaw, controls.pitch);
    // A locked door names its key under the crosshair, and unlocks if you carry it.
    const doorIndex = lootable?.kind === 'door' ? lootable.index : -1;
    const door = doorIndex >= 0 ? sim.doors[doorIndex]! : null;
    const doorKey = door?.locked ? keyName(items, world, doorIndex) : null;
    const switchIndex = lootable?.kind === 'switch' ? lootable.index : -1;
    const switchUseTime = switchIndex >= 0 ? world.switches[switchIndex]!.useTime : 0;
    const key = doorIndex >= 0 ? world.doors[doorIndex]!.key : undefined;
    const hasKey = !!door?.locked && key !== undefined && !!findKey(player.gear, key);
    // A quest marker in reach beats a container, body or switch, but not aiming at an item or
    // door. One that can't be used yet (its item missing) beats nothing you could use instead.
    const near =
      gone || screenOpen || lootable?.kind === 'ground' || lootable?.kind === 'door'
        ? null
        : investigateInReach(sim, player);
    const blocked = near ? spotBlocked(sim, player, near) : null;
    const spot = blocked && lootable ? null : near;
    const label = spot
      ? (spot.action ?? 'investigate')
      : switchIndex >= 0
        ? 'activate'
        : !lootable
          ? 'use'
          : door
            ? door.locked
              ? hasKey
                ? 'unlock'
                : 'locked'
              : door.open
                ? 'close'
                : 'open'
            : lootable.kind === 'ground'
              ? 'take'
              : 'loot';
    if (label !== useLabel) {
      useLabel = label;
      useButton.textContent = label;
      useButton.classList.toggle('idle', !lootable && !spot);
    }
    // The pad's □ uses only when there's something to use, else reloads (CP-1).
    controls.canUse = label !== 'use' && label !== 'locked';
    controls.screenOpen = screenOpen;
    controls.uiOpen = screenOpen || !!ended || devScreen;

    const onSpot = spotHold.update(
      !dead && spot ? spot.marker : null,
      controls.interact,
      controls.interactHeld,
    );
    input.door = null;
    input.search = null;
    input.investigate = false;
    input.switch =
      !dead && !spot && switchIndex >= 0 && (controls.interact || controls.interactHeld)
        ? switchIndex
        : null;
    if (!dead && controls.interact && screenOpen) {
      closeScreen();
    } else if (onSpot) {
      input.investigate = true;
    } else if (!dead && controls.interact && lootable?.kind === 'door') {
      input.door = lootable.index;
    } else if (!dead && controls.interact && lootable?.kind === 'ground') {
      // Picked up next tick: into an empty gear slot it fits, else into what you carry.
      const id = lootable.g.item.item;
      pending.push({
        type: 'quick',
        from: { owner: { kind: 'ground' }, ground: lootable.g.id, item: id },
        to: { kind: 'self' },
      });
      taking = itemDef(items, id).name;
    } else if (!dead && controls.interact && lootable) {
      if (lootable.kind === 'container') {
        // The only place a search completes: a timed search would send this when it ends.
        input.search = lootable.c.id;
        openScreen({ kind: 'container', id: lootable.c.id });
      } else if (lootable.kind === 'body') openScreen({ kind: 'body', id: lootable.c.id });
    } else if (!dead && controls.bag) {
      if (screenOpen) closeScreen();
      else openScreen(null);
    }
    // Searched for as long as it's open (search.ts).
    input.looting = screenOpen && openTarget ? searchKey(openTarget) : null;
    if (screenOpen) {
      if (gone) closeScreen();
      input.moveX = input.moveY = 0;
      input.sprint = input.jump = input.fire = input.aim = input.reload = false;
      input.magCheck = false;
      input.throw = false;
    }
    // Jumping lets go of a ladder, and ends sprint lock with it.
    if (controls.jump && player.mode === 'ladder') controls.unlockSprint();
    // A sprint lock that runs dry drops to a walk (BW-4).
    if (player.winded) controls.unlockSprint();

    if (guest) {
      // A guest's hurt and heal would be undone by the host's next tick.
    } else if (options.debug && controls.debug === 0) {
      // An AKM round to a random zone, armor and bleeding included.
      const zone = nextInt(debugRng, 6) as Zone;
      shootCharacter(sim, items, player, zone, ammoDef(items, 'ammo-762x39'), 0);
      el.vitals.hurtFlash();
    } else if (options.debug && controls.debug === 1) {
      restoreHealth(player, items);
    }
    if (givingUp) {
      givingUp = false;
      if (!dead) {
        // A guest's character is the host's to kill.
        if (guest) guest.giveUp();
        else killCharacter(sim, player, 0);
        gaveUp = true;
      }
    }

    prev.x = cur.x;
    prev.y = cur.y;
    prev.z = cur.z;
    prev.lean = cur.lean;
    prev.aim = cur.aim;
    prev.rp = cur.rp;
    prev.ry = cur.ry;
    prev.sp = cur.sp;
    prev.sy = cur.sy;
    prev.drawn = cur.drawn;
    prev.yaw = cur.yaw;
    prev.pitch = cur.pitch;
    inventoryChanged = false;
    // HP lost this tick that no hit explains is bleeding (healing the same tick hides some).
    const bleeding = isBleeding(player.health);
    const hpBefore = bleeding ? totalHp(player.health) : -1;
    if (!bleeding) bled = 0;
    // Death clears the wounds, so what bled is read before the tick.
    for (let z = 0; z < ZONE_NAMES.length; z++) bleedingFrom[z] = player.health.bleeding[z]!;
    if (guest) {
      // The raid runs on the raid server: send this tick's input, take what came back, and
      // run your own character ahead of it.
      guest.tick(sim, player, input, world, items);
      syncDoors(sim, world, nav);
      syncGlass(sim, world);
    } else {
      step(sim, world, items, inputs, nav);
    }
    pending.length = 0;
    // Lying, a turn the body won't fit is refused (CH-5d): the view stops where the body did.
    if (!dead && player.height < MOVEMENT.crouchHeight && player.yaw !== input.yaw)
      controls.yaw = player.yaw;
    if (player.noRoom && !noRoomShown) el.raidHud.warn('No room to lie down', now);
    noRoomShown = !!player.noRoom;
    if (tutorialMode && advanceTutorial(tutorialMode.def, tutorialProgress!, sim, player.id))
      tutorialCard!.show(tutorialProgress!.step);
    follow();
    if (viewJumped) {
      viewJumped = false;
      Object.assign(prev, cur);
    }
    watchBar?.update(player.id, names);
    if (watching) {
      if (guest?.theirUi) showTheirScreens(guest.theirUi);
    } else
      guest?.ui({
        screen: screenOpen ? { tab: screenTab, target: openTarget } : null,
        picker: hands.pickerKind,
      });
    const viewer = player;

    cues.tick(sim, viewer, controls.yaw);
    prev.steps = cur.steps;
    cur.steps = cues.steps(viewer.id);
    grenades.tick(sim.grenades);
    grenades.tickSmokes(sim.smokes);
    let hitLost = 0;
    let lastHit = 'bleeding';
    let own: FightHit | null = null;
    let died = false;
    // The last blast this tick, for where its hits came from (its event comes first).
    let blastX = viewer.x;
    let blastZ = viewer.z;
    for (let evI = 0; evI < sim.events.length; evI++) {
      const e = sim.events[evI]!;
      // Being hit (TU-1): where from, for the arcs; any hit, even one doing no damage.
      if (e.type === 'shot' && e.hit === 'character' && e.target === viewer.id) {
        el.hitDirection.hit(viewer.x, viewer.z, e.fromX, e.fromZ, now / 1000);
      } else if (e.type === 'swing' && e.hit === 'character' && e.target === viewer.id) {
        const by = entityById(sim, e.by);
        if (by) el.hitDirection.hit(viewer.x, viewer.z, by.x, by.z, now / 1000);
      } else if (e.type === 'explosion') {
        blastX = e.x;
        blastZ = e.z;
      } else if (e.type === 'damage' && e.cause === 'explosion' && e.target === viewer.id) {
        el.hitDirection.hit(viewer.x, viewer.z, blastX, blastZ, now / 1000);
      }
      if (e.type === 'shot' && e.by === player.id && e.pellet === 0) {
        const gun = heldWeapon(player);
        rumble.fired(gun ? statAt('recoilUp', weaponDef(items, gun.item).stats.recoilUp) : 1, now);
      }
      if (e.type === 'shot') {
        const color = TRACER_COLOR;
        if (e.by === viewer.id) {
          if (e.pellet === 0) {
            const gun = heldWeapon(viewer);
            const jump = gun ? jumpAt(weaponStats(items, gun, jumpStats).points.stability) : 1;
            viewmodel.fired(now, jump);
            jumpPitch = Math.min(
              3 * SHOT_JUMP_UP * jump * DEG,
              jumpPitch + SHOT_JUMP_UP * jump * DEG,
            );
            jumpYaw += (Math.random() * 2 - 1) * SHOT_JUMP_SIDE * jump * DEG;
          }
          viewmodel.muzzleWorld(muzzle);
          if (e.pellet === 0) {
            const kind = viewmodel.suppressedShot ? FLASH.suppressed : FLASH.shot;
            flashes.add(now, muzzle.x, muzzle.y, muzzle.z, kind);
          }
          effects.tracer(now, muzzle.x, muzzle.y, muzzle.z, e.toX, e.toY, e.toZ, color);
        } else {
          if (e.pellet === 0) {
            const body = bodyOf.get(e.by);
            body?.fired();
            const kind = body?.suppressed ? FLASH.suppressed : FLASH.shot;
            flashes.add(now, e.fromX, e.fromY, e.fromZ, kind);
          }
          effects.tracer(now, e.fromX, e.fromY, e.fromZ, e.toX, e.toY, e.toZ, color);
        }
        if (e.hit !== 'none') effects.impact(now, e.toX, e.toY, e.toZ, e.hit === 'character');
        if (e.by === player.id && e.hit !== 'none' && shotMarkers.length) {
          const m = shotMarkers[nextShotMarker++ % shotMarkers.length]!;
          placeMarker(m, e.toX, e.toY, e.toZ, 0.006);
        }
      } else if (e.type === 'swing') {
        if (e.by === viewer.id) viewmodel.swung(now, KNIFE.swingTime);
        else bodyOf.get(e.by)?.swung();
        if (e.hit !== 'none') effects.impact(now, e.x, e.y, e.z, e.hit === 'character');
      } else if (e.type === 'glass') {
        const g = map.glass[e.glass];
        if (g) {
          const ex = (Math.cos(g.yaw) * g.width) / 2;
          const ez = (-Math.sin(g.yaw) * g.width) / 2;
          effects.shatter(
            now,
            g.x - ex,
            g.z - ez,
            g.x + ex,
            g.z + ez,
            g.y,
            g.y + g.height,
            g.color,
          );
        }
      } else if (e.type === 'explosion') {
        const effect = grenadeEffect(grenadeDef(items, e.item));
        grenades.explode(now, e.x, e.y, e.z, e.radius, effect);
        if (effect !== 'smoke') flashes.add(now, e.x, e.y + 0.5, e.z, FLASH.explosion);
        if (!player.health.dead) {
          rumble.blast(hypot3(e.x - player.x, e.y - player.y, e.z - player.z), e.radius, now);
        }
      } else if (e.type === 'damage') {
        if (e.amount > 0) bodyOf.get(e.target)?.hit();
        // A hit always shows, even one doing no damage (TU-1); a fall only when it hurts.
        const felt = e.amount > 0 || e.cause !== 'fall';
        if (e.target === viewer.id && felt) {
          el.vitals.hurtFlash();
          // The view jolts sideways a little, the way the sim's punch threw the aim (cut to a
          // tenth with PUNCH, 2026-11-10).
          punchRoll = (viewer.recoilYaw >= 0 ? -1 : 1) * Math.min(0.4, 0.15 + e.amount / 200) * DEG;
        }
        if (e.target === player.id) {
          if (felt) rumble.hurt(e.amount, now);
          hitLost += e.amount;
          const by = e.by === player.id ? 'Your own grenade' : names.get(e.by);
          lastHit = logHit(taken, e, by ?? 'Someone');
          if (e.by === 0 || e.by === player.id) own = ownHit(own, e, sim.tick);
        }
        // Only yours, either way: the lookups are for those (logFight checks the rest).
        if ((e.by === player.id) !== (e.target === player.id) && e.by !== 0)
          logFight(fight, e, player.id, sim.tick, fightInfo(e));
      } else if (e.type === 'death' && e.by === player.id && e.target !== player.id) {
        if (e.name) names.set(e.target, e.name);
        kills++;
        killList.push({ name: names.get(e.target) ?? 'Unknown', tick: sim.tick });
        const enemy = entityById(sim, e.target)?.look?.type ?? typeOf.get(e.target);
        if (enemy) xpKills.push(e.head ? { enemy, head: true } : { enemy });
        // The raid server names the dead only when they're a player (DeathEvent.name).
        else if (e.name && !mates.has(e.target)) {
          xpPlayers.count++;
          if (e.head) xpPlayers.heads++;
        }
      } else if (e.type === 'search' && e.by === player.id) {
        searched++;
      } else if (e.type === 'death' && e.target === player.id) {
        if (e.name) names.set(e.by, e.name);
        killedBy = names.get(e.by) ?? null;
        if (e.by !== 0 && e.by !== player.id) killerId = e.by;
        killSpill = e.spill;
        died = true;
      } else if (e.type === 'leave' && e.by === player.id) {
        const at = sim.raid?.extractions.find((p) => p.id === e.at);
        endRaid(e.how, at ? `at ${at.name}` : 'Time ran out', now, at?.name);
      } else if (e.type === 'investigate' && e.by === player.id) {
        el.raidHud.note(`Investigated · ${markerText.get(e.marker) ?? 'quest marker'}`, now);
        if (screen) screen.refresh();
      } else if (e.type === 'switch' && e.by === player.id) {
        el.raidHud.note(`${world.switches[e.index]?.name ?? 'Switch'} on`, now);
      } else if (e.type === 'door' && e.by === player.id && e.result === 'blocked') {
        el.raidHud.warn('Someone’s in the doorway', now);
      } else if (e.type === 'spawnRequest' && !guest) {
        spawnRequested(e);
      } else if (e.type === 'inventory' && e.by === player.id) {
        inventoryChanged = true;
        // Someone else got to it first, or it's out of reach now (C21).
        const why = e.gone
          ? 'Not there any more'
          : e.room
            ? taking
              ? `No room for ${taking}`
              : 'No room'
            : null;
        // The open screen covers the HUD's line.
        if (why && screen) screen.say(why);
        else if (why) el.raidHud.warn(why, now);
      }
    }

    if (hpBefore >= 0) {
      const lost = hpBefore - totalHp(player.health) - hitLost;
      if (bleeding) {
        logBleed(taken, lost);
        bled += Math.max(0, lost);
      }
    }
    // The death event comes before the hit that caused it, so this waits for the loop.
    if (died) logKiller(taken, lastHit);
    // A hit, not your bleeding, finished you.
    if (died && killerId && lastHit.startsWith(`${killerId}:`))
      logKillingHit(fight, killerId, killSpill);
    if (died && !killerId && !gaveUp) {
      if (!own && bleeding)
        own = {
          tick: sim.tick,
          other: 0,
          dealt: false,
          cause: 'bleed',
          zones: ZONE_NAMES.filter((_, z) => bleedingFrom[z]),
          hits: 1,
          damage: bled,
          absorbed: 0,
        };
      if (own) logOwnDeath(fight, own, killSpill);
    }

    // Gone from the raid: PMC squads that extracted (AI rework session 4).
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]!;
      if (sim.entities.includes(e.c)) continue;
      scene.remove(e.body.root);
      e.body.dispose();
      if (e.zones) scene.remove(e.zones.root);
      enemies.splice(i, 1);
      enemyChars.splice(enemyChars.indexOf(e.c), 1);
      bodyOf.delete(e.c.id);
      enemyBars?.remove(e.c);
    }
    // Scavs arriving in waves (sim/waves.ts), here and on co-op guests.
    drawNewEnemies(false);
    for (let enI = 0; enI < enemies.length; enI++) {
      const e = enemies[enI]!;
      e.body.tick(e.c);
      if (!e.c.health.dead) e.diedAt = 0;
      else if (!e.diedAt) e.diedAt = now;
      else if (options.respawn && !guest && now - e.diedAt > ENEMY_RESPAWN_MS) {
        restoreHealth(e.c, items);
        resetEnemy(e.c, world);
        e.arm();
      }
    }
    // Out of your view (or gone from the raid): not drawn.
    showOthers();
    for (let oi = 0; oi < others.length; oi++) others[oi]!.body.tick(others[oi]!.c);
    // Redraw the raid screen when the inventory changed, and now and then for what's in
    // reach and what enemies took from their dead; more often while a med or repair is in
    // use, for its progress.
    // More often while using something or searching, so it shows as it goes.
    const often = player.using || input.looting;
    if (screen && (inventoryChanged || sim.tick % (often ? 3 : 10) === 0)) screen.refresh();
    // From the state, not the death event: a debug hurt or giving up kills outside the tick.
    if (player.health.dead) {
      const killer = taken.find((s) => s.killed)?.key;
      const how = gaveUp
        ? 'Gave up'
        : killer === `${player.id}:explosion`
          ? 'By your own grenade'
          : killer === 'bleeding'
            ? 'Bled out'
            : killer === 'fall'
              ? 'From a fall'
              : 'From bleeding or a fall';
      endRaid('killed', killedBy ? `by a ${killedBy}` : how, now);
    }
    // After the death check: the raid server closes a dead player's connection right after
    // the tick that killed them, and both can land in one frame.
    if (guest?.lost === 'fault' && !ended) endAsFault(now);
    if (guest?.lost && !ended)
      endRaid(
        'mia',
        guest.lost === 'moved'
          ? 'The raid was opened in another window'
          : 'Lost the connection to the raid',
        now,
      );
    if (watching && guest?.lost && !watchOver) {
      watchOver = true;
      watchBar?.remove();
      watching.over(guest.lost);
    }
    el.vitals.update(player, items, now);
    el.magCheck.update(player, items, now);
    el.raidHud.update(sim, player, ended !== null);
    const flipping = player.switching;
    el.raidHud.setUse(
      flipping
        ? flipping.held / world.switches[flipping.index]!.useTime
        : questingProgress(sim, player),
    );
    // Held breath left, while aimed and not full (BW-1).
    const breather = player;
    const breath = breather.breath ?? BREATH.hold;
    el.raidHud.setBreath(
      !breather.health.dead && breather.aim >= 0.5 && breath < BREATH.hold
        ? breath / BREATH.hold
        : null,
    );
    // Stamina, while not full (BW-4).
    el.raidHud.setStamina(
      !breather.health.dead && breather.stamina !== undefined ? breather.stamina : null,
      !!breather.winded,
    );
    // The item the use button would take: lit up, and named under the crosshair. The tick
    // may have moved it along the list, or taken it.
    const groundAt = lootable?.kind === 'ground' ? groundIndex(sim.ground, lootable) : -1;
    const onGround = lootable?.kind === 'ground' && groundAt >= 0;
    groundItems.update(sim.ground, groundAt);
    const prompt = onGround
      ? groundLabel(lootable.g.item)
      : spot // The use button's, over a switch, container or body aimed at.
        ? blocked === 'missing'
          ? `Needs ${itemDef(items, spot.item!).name}${(spot.count ?? 1) > 1 ? ` ×${spot.count}` : ''}`
          : (blocked ?? holdText(spot.seconds ?? 0, markerText.get(spot.marker) ?? ''))
        : switchIndex >= 0
          ? `${switchUseTime > 0 ? 'Hold to activate ' : ''}${world.switches[switchIndex]!.name}`
          : door?.opening !== undefined
            ? `Opening in ${Math.ceil(door.opening)} s`
            : doorKey
              ? hasKey
                ? `Unlock with ${doorKey}`
                : `Locked · needs ${doorKey}`
              : '';
    // Desktop has no use button to say what its use key does, so the prompt says it (□ on a pad).
    if (!inputMode.touch && useLabel !== 'use' && useLabel !== 'locked') {
      // A door a switch is opening says so rather than offering to open it.
      const verb = useLabel[0]!.toUpperCase() + useLabel.slice(1);
      el.raidHud.setPrompt(
        onGround
          ? `Take ${prompt}`
          : lootable?.kind === 'ground'
            ? '' // Taken this tick: nothing to name.
            : spot
              ? prompt || verb
              : lootable?.kind === 'container'
                ? `Loot ${nameOf({ kind: 'container', id: lootable.c.id })}`
                : lootable?.kind === 'body'
                  ? `Loot ${nameOf({ kind: 'body', id: lootable.c.id })}`
                  : switchIndex >= 0
                    ? switchUseTime > 0
                      ? prompt
                      : `${verb} ${prompt}`
                    : prompt || `${verb}${door ? ' door' : ''}`,
        now,
        inputMode.gamepad ? '□' : keyLabel(keyBindings(settings.current).use[0] ?? ''),
      );
    } else el.raidHud.setPrompt(prompt, now);
    hands.update(player, items);
    // The mouse is captured unless a screen needs the cursor.
    // Never for a watcher, who has only the strip's buttons to press.
    controls.cursor.want(!screenOpen && !ended && !hands.pickerOpen && !devScreen && !watching);
    if (ended && resultsAt && now >= resultsAt) {
      resultsAt = 0;
      // Dead, you're out of the raid: straight to the results (docs/coop.md).
      showResults(ended);
    }
    stats.tick(performance.now() - t0);
  }

  /** A quest spot's prompt: "Hold to place the radio" for a held one. */
  function holdText(seconds: number, text: string): string {
    return seconds > 0 && text ? `Hold to ${text[0]!.toLowerCase()}${text.slice(1)}` : text;
  }

  /** An item's name, with its count if it's a stack. */
  function groundLabel(item: Item): string {
    const name = itemDef(items, item.item).name;
    return item.count > 1 ? `${name} ×${item.count}` : name;
  }

  function resize(): void {
    const { clientWidth: w, clientHeight: h } = el.canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    gunCamera.aspect = w / h;
    gunCamera.updateProjectionMatrix();
  }
  // Resizing the drawing buffer clears it, so it's only ever done just before a frame is
  // drawn: done after one, the phone shows the emptied canvas until the next (a pale flash
  // each time the dynamic resolution stepped).
  let sizeStale = false;
  const sizeNow = new THREE.Vector2();
  window.addEventListener('resize', () => {
    sizeStale = true;
  });
  resize();
  settings.subscribe(() => {
    sizeStale = true;
  });

  function render(): void {
    if (sizeStale) {
      sizeStale = false;
      // setPixelRatio sizes the buffer itself: sizing it again when the canvas hasn't
      // changed would allocate it twice
      if (renderer.getPixelRatio() !== pixelRatio()) renderer.setPixelRatio(pixelRatio());
      renderer.getSize(sizeNow);
      if (sizeNow.x !== el.canvas.clientWidth || sizeNow.y !== el.canvas.clientHeight) resize();
    }
    renderer.info.reset();
    renderer.clear();
    if (landmarks.render(renderer, camera)) renderer.clearDepth();
    props.update(camera);
    showSealed(mapView, camera.position);
    showDetail(mapView, camera.position);
    camera.updateMatrixWorld();
    cullChunks(mapView, camera);
    watchBar?.draw?.(camera);
    renderer.render(scene, camera);
    renderer.clearDepth();
    gunCamera.position.copy(camera.position);
    gunCamera.quaternion.copy(camera.quaternion);
    renderer.render(viewmodel.scene, gunCamera);
    if (flashlights.dazzles) renderer.render(flashlights.glare, camera);
  }

  // The items lying about are built now, not in the first tick, where building every loose
  // item's model was the raid's longest frame.
  groundItems.update(sim.ground, -1);
  // Draw everything once now, so uploads and shader compiles don't hitch later.
  const culled: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.frustumCulled) {
      o.frustumCulled = false;
      culled.push(o);
    }
  });
  grenades.warm(true);
  lasers.begin(camera);
  lasers.add(camera.position.x, camera.position.y, camera.position.z, 0, 0, -1, 1);
  lasers.end();
  flashlights.warm(true);
  render();
  flashlights.warm(false);
  grenades.warm(false);
  lasers.begin(camera);
  lasers.end();
  for (const o of culled) o.frustumCulled = true;

  const loop = new FixedTimestep();
  // A party raid goes on with settings open, and on a PC with this tab behind another.
  if (coop) {
    pause.live = true;
    tickWhileHidden((seconds) => {
      if (!pause.stopped) loop.advance(seconds, tick);
    });
  }
  /** How far the gun is lowered for using a med, eased each frame. */
  let lowered = 0;
  /** How far the hands are into the sprint's carry, and the footfalls it moves with, eased. */
  let running = 0;
  let runSteps = 0;
  const frustum = new THREE.Frustum();
  const tmpSmoke = new THREE.Vector3();
  const viewProjection = new THREE.Matrix4();
  startLoop(renderer, controls, (time, dtMs) => {
    const t0 = performance.now();
    if (!ended) frames.frame(time, dtMs);
    controls.frame(dtMs);
    const alpha = loop.advance(
      options.stepped ? (stepping.go ? TICK_SECONDS / 2 : 0) : dtMs / 1000,
      tick,
    );
    const lerp = (a: number, b: number): number => a + (b - a) * alpha;
    camera.position.set(lerp(prev.x, cur.x), lerp(prev.y, cur.y), lerp(prev.z, cur.z));
    // Look is applied every frame, not every tick, so turning never lags. Recoil is the
    // sim's, so it's interpolated between ticks.
    const v = player;
    if (watching) {
      // Their look, as the raid server has it, eased between ticks (the short way round).
      const turn = cur.yaw - prev.yaw;
      controls.yaw = prev.yaw + (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) * alpha;
      controls.pitch = lerp(prev.pitch, cur.pitch);
    }
    const yaw = controls.yaw;
    const pitch = controls.pitch;
    // Leaning tilts the view a third as far as the body (about 10°), towards the lean.
    // A hit's jolt (TU-1) fades in about a fifth of a second.
    punchRoll *= Math.exp(-dtMs / 70);
    jumpPitch *= Math.exp(-dtMs / SHOT_JUMP_FADE);
    jumpYaw *= Math.exp(-dtMs / SHOT_JUMP_FADE);
    const roll = -lerp(prev.lean, cur.lean) * MOVEMENT.leanAngle * LEAN_ROLL + punchRoll;
    const aim = lerp(prev.aim, cur.aim);
    const w = heldWeapon(v);
    // The sight it's aimed with (its `sight`): an optic, the red dot riding on a scope.
    const optic = w ? currentSight(w, items).look : null;
    const zoom = optic?.zoom ?? 1;
    // A scope snaps to its zoom behind the mask once aimed; until then it's like irons.
    const scoped = zoom > 1 && aim >= SCOPE_IN;
    const fov = scoped ? aimedFov(zoom) : FOV + (AIM_FOV - FOV) * aim;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // The gun keeps its own field of view (GUN_FOV); what's drawn from it into the world
    // (tracers, laser beams) and where it points are matched to the world's view.
    const gunView = gunFov(aim, scoped);
    viewmodel.toWorld = gunToWorld(fov, gunView);
    if (gunCamera.fov !== gunView) {
      gunCamera.fov = gunView;
      gunCamera.updateProjectionMatrix();
    }
    // Looking turns the view less when zoomed in, so it moves as fast on the screen.
    controls.zoom = scoped ? Math.tan((AIM_FOV / 2) * DEG) / Math.tan((fov / 2) * DEG) : 1;
    // Aimed, recoil's first few degrees climb the sights and the rest the view (gunRecoil);
    // sway is all the gun's. The view's share is eased between ticks, so it stays smooth;
    // the sights' isn't (below). The shot's jump (STABILITY) moves only the view, divided by
    // the zoom so a scope shows it as big as iron sights do.
    const rp = lerp(prev.rp, cur.rp);
    const ry = lerp(prev.ry, cur.ry);
    camera.rotation.set(
      pitch + rp - gunRecoil(rp, aim, controls.zoom) + jumpPitch / controls.zoom,
      yaw + ry - gunRecoil(ry, aim, controls.zoom) + jumpYaw / controls.zoom,
      roll,
    );
    const alive = !v.health.dead;
    el.hitDirection.update(yaw, camera.position.x, camera.position.z, time / 1000);
    el.optic.set(optic);
    el.optic.visible = alive && aim >= (zoom > 1 ? SCOPE_IN : RETICLE_IN);
    // Where the gun points, from the camera: the sim's aim, so the reticle is where shots go.
    // Recoil here is the last tick's, not eased between ticks: the next round fires with it,
    // and in a burst it moves too far in a tick for the eased value to stay true (2026-11-04).
    const aimYaw = yaw + cur.ry + lerp(prev.sy, cur.sy);
    const aimPitch = pitch + cur.rp + lerp(prev.sp, cur.sp);
    const aimCos = Math.cos(aimPitch);
    gunPoint
      .set(-Math.sin(aimYaw) * aimCos, Math.sin(aimPitch), -Math.cos(aimYaw) * aimCos)
      .applyQuaternion(viewInverse.copy(camera.quaternion).invert());
    const pointYaw = Math.atan2(-gunPoint.x, -gunPoint.z);
    const pointPitch = Math.asin(gunPoint.y);
    const perHalfHeight = 50 / (-gunPoint.z * Math.tan((fov / 2) * DEG));
    el.optic.aimAt(gunPoint.x * perHalfHeight, -gunPoint.y * perHalfHeight);
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    for (let enI = 0; enI < enemies.length; enI++) {
      const e = enemies[enI]!;
      e.body.update(e.c, items, alpha, dtMs / 1000, camera, frustum);
      e.body.light(standing, dtMs / 1000);
      e.zones?.update(e.c, items);
    }
    for (let oi = 0; oi < others.length; oi++) {
      const o = others[oi]!;
      o.body.update(o.c, items, alpha, dtMs / 1000, camera, frustum);
      o.body.light(standing, dtMs / 1000);
    }
    aiDebug?.update(enemyChars);
    tutorialCard?.update(camera, player, alive && !screenOpen && !ended);
    enemyBars?.update(camera, alive && !screenOpen && !ended);
    updateDoors(mapView, sim.doors, dtMs / 1000, sim.tick);
    updateSearchedLooks(mapView, sim.loot);
    updateGlass(mapView, sim.glass);
    if (aimMarker) {
      const yaw = player.yaw + player.recoilYaw + (player.swayYaw ?? 0);
      const pitch = player.pitch + player.recoilPitch + (player.swayPitch ?? 0);
      const cp = Math.cos(pitch);
      const dx = -Math.sin(yaw) * cp;
      const dy = Math.sin(pitch);
      const dz = -Math.cos(yaw) * cp;
      const ex = eyeX(player);
      const ey = eyeHeight(player);
      const ez = eyeZ(player);
      const d = Math.min(200, world.raycast(ex, ey, ez, dx, dy, dz, 200, markerHit));
      placeMarker(aimMarker, ex + dx * d, ey + dy * d, ez + dz * d, 0.01);
    }
    const knife = v.gear.hand === 'knife';
    const tool = noteGun?.out ? noteGunModel : null;
    viewmodel.visible = alive && (!!w || knife || !!tool);
    if (tool) viewmodel.setTool('note gun', tool.shapes, tool.grip);
    else if (w) viewmodel.setGun(w, items);
    else if (knife) viewmodel.setKnife();
    viewmodel.checking = tool ? 0 : (w?.checking ?? 0);
    // Lowered for a med; in the running carry while sprinting until the gun is back up (WS-4).
    const settle = 1 - Math.exp(-dtMs / 90);
    lowered += ((v.using ? 1 : 0) - lowered) * settle;
    running += ((v.using ? 0 : 1 - (v.raised ?? 1)) - running) * settle;
    if (running < 1e-3) running = 0;
    // The hands follow the feet a little late, which also smooths a step cut short by a jump.
    const stepsNow = lerp(prev.steps, cur.steps);
    if (Math.abs(stepsNow - runSteps) > 2)
      runSteps = stepsNow; // watching someone else now
    else runSteps += (stepsNow - runSteps) * (1 - Math.exp(-dtMs / 45));
    viewmodel.running = running;
    viewmodel.steps = runSteps;
    flashes.update(performance.now(), camera.position);
    if (standing.on) {
      const { x, y, z } = camera.position;
      viewmodel.shade(gunShading.update(standing, x, y, z, dtMs / 1000));
    }
    viewmodel.update(
      camera,
      time,
      dtMs,
      aim,
      1 + brokenArms(v.health) * 2,
      tool ? 0 : (w?.reloading ?? 0),
      lerp(prev.drawn, cur.drawn),
      lowered,
      // The world view draws an angle bigger or smaller on screen than the gun's view does
      // (zoomed through a scope, wider from the hip), so the gun's pointing is scaled to land
      // on the same spot: the eyepiece stays round the reticle, the muzzle on the shot.
      Math.atan(Math.tan(pointYaw) / viewmodel.toWorld),
      Math.atan(Math.tan(pointPitch) / viewmodel.toWorld),
      scoped,
    );
    // Lasers, while switched on: yours lands where your shots go, from the lens on the gun you see (no beam
    // through a scope, where the zoom puts the gun's lens off its place), and only with the
    // gun up; everyone else's runs along their gun.
    lasers.begin(camera);
    const ready =
      alive && !!w && !w.laserOff && !w.reloading && !v.using && cur.drawn >= 1 && running < 0.2;
    if (ready && viewmodel.laserCount) {
      const { x: ox, y: oy, z: oz } = camera.position;
      const dx = -Math.sin(aimYaw) * aimCos;
      const dy = Math.sin(aimPitch);
      const dz = -Math.cos(aimYaw) * aimCos;
      const d = laserReach(ox, oy, oz, dx, dy, dz, v.id);
      const end = Math.min(d, LASER_RANGE);
      for (let i = 0; i < viewmodel.laserCount; i++) {
        const from = viewmodel.laserWorld(i, laserFrom);
        laserDir.set(ox + dx * end - from.x, oy + dy * end - from.y, oz + dz * end - from.z);
        const len = laserDir.length();
        laserDir.divideScalar(len);
        const at = d < Infinity ? len : Infinity;
        lasers.add(from.x, from.y, from.z, laserDir.x, laserDir.y, laserDir.z, at, !scoped);
      }
    }
    for (let enI = 0; enI < enemies.length; enI++)
      bodyLasers(enemies[enI]!.c, enemies[enI]!.body, v);
    for (let oi = 0; oi < others.length; oi++) bodyLasers(others[oi]!.c, others[oi]!.body, v);
    lasers.end();
    // Flashlights: yours from your eye, where your gun points, aside with the gun lowered.
    flashlights.begin();
    if (alive && lightShines(v)) {
      const down = Math.max(running, lowered, w?.reloading ? 0.5 : 0);
      aimLight(aimYaw + 0.5 * down, Math.max(-1.5, aimPitch - 0.6 * down));
      flashlights.add(v.id, true, camera.position, lightDir);
    }
    for (let enI = 0; enI < enemies.length; enI++)
      bodyLight(enemies[enI]!.c, enemies[enI]!.body, v);
    for (let oi = 0; oi < others.length; oi++) bodyLight(others[oi]!.c, others[oi]!.body, v);
    flashlights.update(
      dtMs / 1000,
      camera,
      standing.on ? gunShading.value : 1,
      sim.smokes,
      nvFor ? NIGHT_GLARE : 1,
      alive && !ended,
    );
    effects.update(performance.now());
    grenades.update(performance.now(), alpha);
    // Wearing a mask (AI-7, Jug's): the view's edges hidden and every sound muffled, until
    // the raid is over.
    const helmet = alive && !ended ? (v.gear.helmet?.item ?? null) : null;
    if (helmet !== maskFor) {
      maskFor = helmet;
      const mask = helmet ? armorDef(items, helmet).mask : undefined;
      maskEl.classList.toggle('on', !!mask?.edge);
      if (mask?.edge) maskEl.style.setProperty('--edge', `${mask.edge * 100}%`);
      sounds().setMuffle(mask?.muffle ?? null);
    }
    if (helmet !== viewHelmet) {
      viewHelmet = helmet;
      showVision(helmetEl, helmet ? armorDef(items, helmet).vision : undefined);
    }
    if (controls.nightVision) toggleNightVision();
    const fitted = alive && !ended ? v.gear.helmet?.fitted : undefined;
    const goggles =
      nightVisionOn() && fitted && items.get(fitted.item)?.type === 'nightVision'
        ? (items.get(fitted.item) as NightVisionDef)
        : null;
    if ((goggles?.id ?? null) !== nvFor) {
      nvFor = goggles?.id ?? null;
      showNightVision(nvEl, goggles);
      renderer.domElement.style.filter = goggles ? `brightness(${goggles.gain})` : '';
      nvScale = goggles ? 1 - 0.6 * goggles.softness : 1;
      sizeStale = true;
    }
    const headset = alive && !ended ? (v.gear.headset?.item ?? null) : null;
    const hearing = alive && !ended;
    if (helmet !== hearHelmet || headset !== hearHeadset || hearing !== hearOn) {
      hearHelmet = helmet;
      hearHeadset = headset;
      hearOn = hearing;
      sounds().setHearing(alive && !ended ? hearingOf(items, v.gear) : 0);
    }
    // In a smoke cloud: grayer the deeper in, so being inside one hides the world too.
    let veil = 0;
    for (let si = 0; si < sim.smokes.length; si++) {
      const s = sim.smokes[si]!;
      const r = smokeRadius(s);
      if (r <= 0) continue;
      const d = camera.position.distanceTo(tmpSmoke.set(s.x, s.y, s.z)) / r;
      veil = Math.max(veil, Math.min(0.95, (1 - d) * 2.5));
    }
    const veilStep = Math.round(veil * 50) / 50;
    if (veilStep !== veilShown) {
      veilShown = veilStep;
      smokeVeil.style.opacity = String(veilStep);
    }
    render();
    const workMs = performance.now() - t0;
    stats.frame(time, dtMs, workMs);
    if (dynamic.frame(time, dtMs, workMs)) {
      try {
        localStorage.setItem(scaleKey, String(dynamic.scale));
      } catch {
        // private browsing, or storage full: the next raid starts at full resolution
      }
      sizeStale = true; // sized as the next frame starts: this one is still to be shown
    }
  });
}
