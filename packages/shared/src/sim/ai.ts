import type { EnemySkill, Faction } from '../content/enemies';
import {
  bodyArmorOf,
  grenadeDef,
  grenadeEffect,
  itemDef,
  statAt,
  weaponDef,
  type GrenadeDef,
  type ItemDb,
} from '../content/items';
import { NAV, SPOT_COVER, SPOT_FORBID, SPOT_HOLD, type NavGrid } from '../nav/nav-grid';
import { findPath, type Avoid } from '../nav/path';
import { chance, nextFloat, nextIntIn, nextRange } from '../rng';
import { TICK_SECONDS } from '../tick';
import { createRayHit, type CollisionWorld } from '../world/collision-world';
import { closeDoor, doorAhead, doorSide, openDoorAhead, shuts, useDoor } from './doors';
import { factionOf, hostile } from './factions';
import { lightShines } from './flashlight';
import { breakGlass, glassHit } from './glass';
import {
  GRENADE,
  dropGrenade,
  predictThrow,
  smokeBlocks,
  throwable,
  type Grenade,
} from './grenades';
import { brokenArms, HEALTH, LEFT_ARM, RIGHT_LEG, TOTAL_HP, totalHp } from './health';
import { zoneToTreat, type MedRef } from './meds';
import {
  HIT_CAPSULES,
  bodyPoint,
  capsuleEnds,
  createCharacterHit,
  raycastCharacters,
} from './hit-zones';
import { MOVEMENT } from './movement';
import {
  entityById,
  eyeHeight,
  eyeX,
  eyeZ,
  spawnCharacter,
  type Character,
  type EntityId,
  type PlayerInput,
  type SimState,
} from './state';
import {
  QUICK_GRIDS,
  carriedGrid,
  chestArmor,
  equip,
  heldWeapon,
  switchHand,
  unequip,
} from './gear';
import { canReload, createWeaponStats, weaponStats } from './weapons';
import { loadNoise } from './weight';
import {
  ROUTES,
  chooseExtraction,
  extractSpot,
  inExtraction,
  nearestStop,
  pickBody,
  pickContainer,
  pickStop,
  reachable,
  searchTime,
  squadState,
  temperOf,
  stopToward,
  takeLoot,
  lootInReach,
  type LootTarget,
  type Poi,
  type SquadState,
} from './routes';
import { searchContainer } from './looting';
import { timeLeft } from './raid';
import { datan, datan2, dcos, dexp, dpow, dsin, hypot, hypot3 } from '../math';

/*
 * Enemy AI. Session 7: getting around, seeing and hearing. Session 8: fighting. Each
 * enemy is an ordinary character that writes its own PlayerInput every tick, so it moves
 * and shoots through exactly the same code as a player. All its state is plain data in
 * the character, so it saves, restores and runs on a co-op server like everything else.
 *
 * Awareness: unaware → suspicious (heard or glimpsed something) → alert (knows where you
 * are) → searching (lost you) → unaware.
 *
 * Fighting (alert): it engages while it can see you: a reaction time before the first
 * shot, then aim that wanders less the longer it watches you, fired in bursts. After a
 * while in the open, when hit, or to reload, it takes cover nearby and peeks out again.
 * When it loses sight of you it pushes to where you were or holds the angle, then
 * searches. If you're somewhere it can't walk to, it holds the ways up instead, moves
 * about near them, and gives up after a while.
 */

const DEG = Math.PI / 180;

/** AI tuning. Distances in meters, times in seconds, rates per second. */
export const AI = {
  /** One spawning off its marker stands no more than this above or below it. */
  spawnRise: 1.2,
  /** Sight and hearing are checked every this many ticks, staggered across enemies. */
  perceiveEvery: 3,
  sightRange: 70,
  /** The whole field of view, in degrees. */
  fov: 120,
  /** Seconds to notice someone in plain view closer than nearRange. */
  reaction: 0.5,
  nearRange: 8,
  /**
   * Beyond nearRange the rate falls as (nearRange / distance) to this power: in plain view
   * straight ahead, walking, about 3 s at 25 m, 9 s at 50 m and 16 s at 70 m to notice
   * fully (2026-11-01; it was a square root down to 8% at 70 m, which noticed you about
   * 60 m away in 3 s, crouched or not).
   */
  farFalloff: 1.6,
  /**
   * Players first (2026-11-08, the user's call): choosing whom to notice, a player counts
   * playerFirst times as noticeable as an AI, so at similar distances it's you. Fighting an
   * AI, it turns on a player it can see within playerSwitch meters who is no further than
   * playerCloser times the one it's fighting, or once it has lost sight of that one.
   */
  playerFirst: 1.5,
  playerSwitch: 45,
  playerCloser: 1.25,
  /**
   * AI fights stay local (2026-11-08, the user's call): it ignores a hostile AI further off
   * than this unless it's already fighting it (one shot at it, say). Players are seen out to
   * sightRange as ever.
   */
  aiEngage: 35,
  /** Within this angle from straight ahead, full rate; at the edge of view, peripheralRate. */
  centerAngle: 25,
  peripheralRate: 0.35,
  crouchedRate: 0.6,
  /** Prone on top of crouched. */
  proneRate: 0.6,
  stillRate: 0.7,
  sprintingRate: 1.3,
  /** Leaning all the way (2026-11-01), less for a part lean: a peek is harder to notice. */
  leaningRate: 0.75,
  /**
   * Someone in a room left dark on purpose is noticed at darkRate, and past darkRange not seen
   * at all, by an enemy without night vision. Firing gives them away until the burst is over:
   * its flashes light the room.
   */
  darkRate: 0.35,
  darkRange: 14,
  /** An enemy that's already on edge notices faster. */
  waryRate: 1.6,
  /** In view this close is noticed at once. */
  instantRange: 2.5,
  /** Noticing fades this fast while nobody is in view. */
  forget: 0.15,
  /** Noticing this much (out of 1) is a glimpse: suspicious. 1 is alert. */
  glimpse: 0.3,
  /**
   * Shots are heard within their loudness: suspicious and turns to look. Within this
   * fraction of it, walks over to investigate; within alertShot, alert.
   */
  investigateShot: 0.5,
  alertShot: 0.15,
  /** A shot with walls or ground between it and the listener is heard as this much as loud. */
  muffled: 0.5,
  /** A shot passing or landing this close is being shot at: alert. */
  nearMiss: 3,
  /**
   * An enemy spawn this close to a player spawn, or in sight of it, is flagged: a raid
   * should start out of the enemies' sight (see exposedSpawns).
   */
  spawnClearance: 60,
  /** Footsteps are heard this far away. Crouch-walking and standing still are silent. */
  sprintSteps: 25,
  walkSteps: 12,
  /**
   * A player reloading or using a med is heard this far by every enemy (by its hearing),
   * further with skill.listen.
   */
  handSteps: 10,
  /** Where a noise came from is off by up to this fraction of its distance, at most noiseErrorMax. */
  noiseError: 0.1,
  noiseErrorMax: 8,
  /**
   * Gunfire and blasts (2026-11-01, the user's report: one shot pulled every enemy on the
   * map to it, single file through a held door): at most this many go to check the same
   * one, anything placed within responderRadius of a spot already being checked, the
   * nearest first. The rest turn to look and stay where they are. The radius is over twice
   * noiseErrorMax, so the same noise placed by two listeners always counts as one.
   */
  responders: 2,
  responderRadius: 20,
  /**
   * A blast is heard as far as its loudness, but only those within this of it (× the map's
   * hearing scale, × muffled through walls) go to check it; further off they turn to look
   * and stay (the user's call: a grenade brought the whole map).
   */
  blastReach: 250,
  /**
   * Going to check gunfire or a blast, it stops at the first spot within watchRange that
   * can see where it came from (watchHeight above it), watches it aimed for watchTime, then
   * creeps in aimed (aiming slows it). Footsteps and glimpses are walked straight up to.
   */
  watchRange: 12,
  watchHeight: 1,
  watchTime: 6,
  /** After losing sight while alert, it still knows where you went for this long... */
  intuition: 1,
  /** ...and starts searching after this long. */
  loseTrack: 4,
  /**
   * Stick push for all its moving about: a full walk. Like Tarkov's AI it never slow-walks
   * or crouch-walks to hide its steps: it walks, sprints, and only crouches fighting.
   */
  walkPace: 1,
  /**
   * Sprints (skill.sprints) to a shot or blast it is going to check while further than this
   * from it, walking the rest; and on any calm walk (patrol, route, guard, loot, catching up
   * with its squad) to somewhere further than travelSprint.
   */
  noiseSprint: 20,
  travelSprint: 35,
  /**
   * Nobody sprints blind into a room (the user's call): with a doorway this far ahead on its
   * path, or, hunting someone thought to be within blindNear, a corner it can't see round,
   * it drops to a walk until blindWalk seconds after, coming through aimed if hunting. Not
   * running from a grenade or to cover, nor a charger (Jug).
   */
  blindAhead: 5,
  blindNear: 15,
  blindWalk: 2.5,
  /** Turning speed in radians per second, calm and on edge. */
  turnRate: 2.5,
  alertTurnRate: 6,
  /** Turns to look at something suspicious for this long before going to check it. */
  lookTime: 1.5,
  /** Looks around this long where the noise was, or at a noise not worth checking. */
  scanTime: 5,
  calmTime: 3,
  /**
   * Erratic movement (AI rework session 2, scavs): with skill.erratic 1, a quirk about
   * every quirkEvery seconds (×0.5–1.5) while walking about: a stop lasting its range in
   * seconds; never a sprint (the user's call: a sprint means something) nor a crouch-walk.
   * While fighting only crouches, as often.
   */
  quirkEvery: 6,
  quirkStop: [0.6, 1.8] as const,
  quirkCrouch: [1.2, 3] as const,
  /** Spots to check when searching, each within searchRadius of where you were last seen. */
  searchSpots: 3,
  searchRadius: 12,
  searchScan: 2.5,
  /** Guarding: looks a new way every guardLook seconds or so, within guardArc of its spawn's. */
  guardLook: 5,
  guardArc: 70,
  /** Without a gun, an alert enemy closes in to this distance and holds. */
  approachRange: 10,
  /** With one, it closes in until within the gun's range × engageRange, at most maxEngage. */
  engageRange: 0.3,
  maxEngage: 45,
  /** Lost sight for longer than this: it reacts from scratch when it sees you again... */
  reacquire: 1,
  /** ...if you're more than this far from where it last saw you; otherwise it fires again after quickReaction. */
  relocated: 2,
  quickReaction: 0.15,
  /**
   * Out of sight for no longer than this (a flicker of sight round the edge of low cover),
   * it fires on with no fresh reaction (2026-11-08: Jug stood beside a counter seeing you
   * for a moment at a time, each one restarting quickReaction, and never fired).
   */
  blink: 0.3,
  /**
   * Degrees added to its settled aim error by a target crossing its view at trackFull (the
   * most it adds), side to side only: tracking a mover misses ahead or behind, not over or
   * under (2026-12-12: up and down it swung a strafer's chest aim into the face). By how fast
   * they cross, not how fast they go (2026-12-30): far off, a mover hardly crosses at all.
   */
  targetMoveError: 2.5,
  /** Radians a second: a sprint across its view at 10 m. */
  trackFull: 0.56,
  /**
   * Degrees more, at any range, for one crossing at a sprint: how far to lead them is a
   * guess. Without it, strafing far off hardly beat standing still.
   */
  leadError: 0.6,
  /** Degrees added while it moves itself... */
  selfMoveError: 0.5,
  /**
   * ...so with a target further than standRange it stands to shoot, from standBefore seconds
   * ahead of a burst until the burst is done, and moves between bursts.
   */
  standRange: 20,
  standBefore: 0.25,
  /** Degrees added in one go when it's hit (flinch). */
  hitFlinch: 3,
  /**
   * ...but hits never take it further off than this many degrees past its error on a fresh
   * sight (skill.aimError), or someone hit steadily could hardly shoot back.
   */
  flinchMost: 3,
  /**
   * Fighting someone out of its sight, it turns to another shooting at it only once it has
   * neither seen nor been shot at by them for this long (s). Otherwise a group shooting at
   * it in cover turned it to a new one with every shot.
   */
  turnAfter: 3,
  /**
   * Hit, it can't fire for at least this long (s): landing the first hit earns a moment.
   * Not again until flinchGap after, or automatic fire would keep it from ever shooting.
   */
  flinchDelay: 0.2,
  flinchGap: 1,
  /**
   * Degrees added to its settled aim error against another AI, not a player (the user's
   * call: scavs and PMCs fighting each other last longer, so their fights are heard across
   * the map, and a PMC doesn't clear a place in a few shots). Measured by the raid runner
   * (client/src/raid-runner.measure.test.ts: fight lengths, and who kills whom).
   */
  vsAiError: 2,
  /**
   * A scav's instead, against another AI: worse than a PMC's, so PMCs win most of their
   * fights with scavs rather than being ground down by groups of them (the user's call).
   */
  scavVsAiError: 3.5,
  /**
   * Where on a body it aims (2026-11-08, the user's call: torso and head, not legs): the
   * upper chest, this share of the body's height (1.35 m of a 1.8 m body: the chest zone is
   * 0.85–1.49 m, the forearms of a rifle hold cross it at 1.08–1.31, the legs end at 0.96).
   * Its aim wanders aimVertical as much up and down as across. Measured standing in the open
   * (PMC at 10 / 15 / 25 m): chest 84 / 70 / 43%, arms 16 / 25 / 45%, head 0 / 5 / 13%, legs
   * none (were 0 / 8 / 18%, aiming at 0.6 with 0.7 vertical wander).
   * GZ-3 (2026-11-12, client/src/shots-to-kill.measure.test.ts: a PMC's AKM on someone
   * standing still facing it, hits that landed, at 10 / 25 / 50 m): thorax 30 / 41 / 38%,
   * stomach 17 / 9 / 13%, face 13 / 18 / 7%, head 9 / 2 / 4%, arms 27 / 26 / 33%, legs 5 / 4 /
   * 5%. Kept here, over the thorax: aiming at the middle of the torso (0.65) put a fifth of
   * hits in the legs and took twice the hits to kill through a plate carrier.
   */
  aimHeight: 0.75,
  aimVertical: 0.45,
  /**
   * It aims lower the less sure its shot is, as a shooter goes for center mass (2026-12-12,
   * the user's call: face shots ended most fights). The top of its error (vertical wander
   * with its hold's, hipError, in radians times the range) stays
   * aimChinGap meters under the bottom of the head's capsule where it is now (a runner's
   * head drops and leans into the run; a fixed share of standing height left the aim a few
   * centimeters under a strafer's face at 3–5 m); never lower than aimLowest.
   * Aiming at the upper chest with error that reached the face put head or face in 60–90%
   * of deaths (shots-to-kill.measure.test.ts, rifle held, still and strafing): a wander up
   * killed outright while one down only wounded. A sure shot still aims at aimHeight.
   * CH-3g fitted the head's capsule to the skull, its bottom 7 cm higher (the neck under it
   * is a capsule of its own): the gap keeps the aim where it was measured.
   */
  aimChinGap: 0.07,
  aimLowest: 0.65,
  /**
   * Degrees of aim error added, at once, while all it can see of its target is the head
   * (over cover or round a corner). A head is a small mark: it takes a few bursts to find
   * it rather than the first, so a head over cover has time to drop or move (the user's
   * call: head and face were hit too often). Any head or face hit still kills unless a
   * helmet stops it; this changes how soon, not how hard.
   */
  headOnlyError: 2,
  /**
   * Degrees more while its gun isn't up, as a share of the gun's hip-fire, and for each
   * broken arm: rounds go where a gun points (weapons.ts), so its hold is what's off.
   */
  hipError: 0.3,
  armError: 0.3,
  /** How much of its own recoil it pulls against, up and sideways. */
  recoilControl: 1,
  /** Only fires while facing within this many degrees of where it's aiming. */
  fireCone: 8,
  /** Rounds per burst from an automatic, within closeRange and beyond it. */
  closeRange: 15,
  closeBurst: [3, 6],
  farBurst: [2, 3],
  /** Seconds between bursts, and between pulls of a semi-automatic. */
  burstPause: [0.35, 0.8],
  semiPause: [0.25, 0.5],
  /**
   * Aims down the sights at targets further than this; closer, it fires from the hip. Not
   * further (2026-12-12): at 9–12 m a hip cone is wider than a body, so a wander up through
   * it ended a quarter to two thirds of fights in the face.
   */
  aimDownRange: 8,
  /** Sidesteps while fighting in range: stick push and how long each way. */
  strafePace: 0.5,
  strafeTime: [0.8, 2],
  /** Seconds in the open while fighting before it looks for cover. */
  expose: [3, 6],
  /** Cover: searched for within coverRadius, at most coverSamples spots tried, never this close to the threat. */
  coverRadius: 10,
  coverSamples: 12,
  coverMinThreat: 4,
  /**
   * The grid's own cover is looked at before any spot at random (AI-32): this many of its
   * nodes, the nearest first. 0 for the random spots alone.
   */
  coverTry: 24,
  /** A spot is only cover if it's still hidden this far either side of it. */
  coverMargin: 0.4,
  /** A spot tried in the threat's view moves this far behind what's on the way to it. */
  coverBehind: 0.7,
  /** Cover searches across all enemies in one tick; the rest wait a tick. */
  coversPerTick: 1,
  /** Seconds in cover before peeking out, and peeking before giving up on it. */
  coverTime: [1.5, 3],
  peekTime: 1.5,
  /** Seconds to get down in cover before seeing its target means the cover is no good. */
  settleInCover: 0.5,
  /** Holding an angle where you vanished (reachable) before searching. */
  holdAngle: 8,
  /** Unreachable: holds a way up this long, then moves to a spot within loiterRadius of it... */
  holdTime: 8,
  loiterRadius: 8,
  /** ...and gives up after this long without seeing you. */
  giveUp: 45,
  /** Waypoints count as reached this close; the end of a path at `arrive`. */
  waypoint: 0.5,
  /** The same, having just been stuck. */
  waypointTight: 0.2,
  /** ...or going up or down to it still, by this much (m): a stair is entered on its line. */
  waypointLevel: 0.25,
  /**
   * ...and this close where turning for the next one from here runs into something (a rail's
   * end at a stair's head, which it would then slide along back down), looked for this far on.
   */
  waypointBlocked: 0.1,
  waypointLook: 0.9,
  /** ...and only this close in height: not from the floor above or below (2026-12-08). */
  waypointRise: 1.2,
  arrive: 0.7,
  /** Patrol points walked through (no wait) count as reached this close, so it doesn't slow. */
  passBy: 1.2,
  /**
   * Covering less than stuckSpeed × stuckTime in stuckTime means stuck: plan again, then
   * give up. By ground covered, not speed (2026-11-08): a PMC leader jittered against
   * scenery at 0.3–1.3 m/s for 12 minutes without moving, so never counted as stuck.
   */
  stuckSpeed: 0.3,
  stuckTime: 1.5,
  /** Stuck, it sidesteps this many seconds before going on (AI rework session 4). */
  unstickTime: 0.6,
  /** Path searches across all enemies in one tick; the rest wait a tick. */
  plansPerTick: 2,
  /**
   * Stranded on an island of the nav grid (this many nodes or fewer: a tabletop it climbed
   * onto by a chair the grid doesn't link) with no way to where it's going, it walks
   * straight off the edge to the nearest real floor within offReach across and offDrop
   * down (2026-11-08: two PMC squads on Northpoint stood on a dining table to the end of
   * the raid).
   */
  island: 64,
  offReach: [0.6, 1, 1.8, 2.6] as const,
  offDrop: 1.5,
  /** Up on something with no node of its own counts from this far above the floor's node. */
  perched: 0.6,
  /** Stepping off this long without getting down, it stops trying for offRetry. */
  offGiveUp: 4,
  offRetry: 20,
  /** A goal that moves further than this needs a new path. */
  replanDistance: 1.5,
  /**
   * A grenade it can see within its radius plus this is run from, to a spot this far
   * outside the radius, the nearest of fleeDirections around the grenade.
   */
  fleeMargin: 2,
  fleeDirections: 12,
  /**
   * Of the spots outside the blast, one out of the thrower's sight counts as this many
   * meters nearer (2026-11-08): it breaks for cover when there's some about, but a grenade
   * still flushes it into the open rather than send it the long way round.
   */
  fleeHidden: 4,
} as const;

/**
 * How a squad fights (AI rework session 5; design.md → AI → PMCs → Fighting). Distances in
 * meters, times in seconds, angles in degrees; first guesses to tune in play.
 */
export const TACTICS = {
  /** A squad member spotting someone calls out, unless a mate did within this long. */
  calloutGap: 4,
  /**
   * Its target out of sight of the whole squad for AI.intuition, the squad splits: the
   * last half (rounded down) by place flank, the rest hold and fire at its cover...
   */
  suppressTime: [6, 10] as const,
  /** ...in bursts of this many rounds, this many seconds apart... */
  suppressBurst: [4, 8] as const,
  suppressPause: [0.3, 0.7] as const,
  /** ...only where its rounds would hit this close short of where it last saw it, or past it. */
  coverSlack: 2.5,
  /**
   * A holder whose rounds can't get there for repositionAfter moves to a spot within
   * vantageRadius they can from, at least vantageMin from where it lost its target, the
   * nearest of vantageSamples tried (2026-11-08, an AI-5 loose end: it just watched).
   */
  repositionAfter: 1,
  vantageRadius: 8,
  vantageMin: 6,
  vantageSamples: 12,
  /**
   * A flanker goes to a spot that sees where its target was at least flankAngle off the
   * line from the holders, flankRange from it, the nearest of flankSamples tried...
   */
  flankAngle: 45,
  flankRange: [6, 18] as const,
  flankSamples: 16,
  /** ...that still sees it this far either side... */
  flankMargin: 0.4,
  /**
   * ...going round, not past it: its way keeps flankShun from where it last saw it (each
   * meter of path inside costs flankShunCost more), as from fire (2026-11-08).
   */
  flankShun: 4.5,
  flankShunCost: 2,
  /** ...sprinting while further than this from it, giving up after flankTime, there this close... */
  sprintFrom: 8,
  flankTime: 20,
  flankArrive: 0.4,
  /** ...and watches from there this long before searching. */
  flankWatch: 6,
  /**
   * Hearing its target reload or heal (skill.listen): it pushes to it for this long, not
   * taking cover, sprinting while further than rushSprint from where it heard it.
   */
  rushTime: 5,
  rushSprint: 4,
  /**
   * A scav fighting a player climbRise or more above it, within climbRange across, for
   * climbAfter seconds goes up after them, one scav at a time, for up to climbTime (the
   * user's call, 2026-12-10: they stood at the foot of the stairs trading shots for good).
   * Within climbLevel of their height it's up.
   */
  climbRise: 1.5,
  climbRange: 40,
  climbAfter: 10,
  climbTime: 20,
  climbLevel: 0.2,
  /**
   * Grenades (AI-6; design.md → AI → PMCs → Fighting): an enemy carrying a frag that has
   * lost its target for throwAfter, but no longer than throwFresh, may throw it at where it
   * was, about throwRate times a second while it holds the angle, holds a way up, fires at
   * its cover or waits in cover; never while pushing at it (the user's call, 2026-11-08)...
   */
  throwAfter: 1.5,
  throwFresh: 12,
  throwRate: 0.4,
  /**
   * ...at least throwMin from it (the user's call, 2026-11-08: not from close up; outside a
   * frag's blast, which it would run from though it can't be hurt by its own), when an arc first lands within throwSlack of the spot, with a clear line from
   * there to it...
   */
  throwMin: 10,
  throwSlack: 2.5,
  /**
   * ...and the area's token is free: no grenade of any AI's live, or about to be thrown,
   * within tokenRadius of the spot. Each thrower waits throwGap before its next, or retry
   * after finding no arc.
   */
  tokenRadius: 20,
  throwGap: 20,
  retry: 2,
  /** It gives up turning to throw after this long. */
  throwTurn: 1.5,
  /**
   * An edge for PMCs in AI fights (2026-11-08, the user's request: they should come out
   * ahead of scavs; it never touches how either treats a player): a scav notices a PMC at
   * scavSpotsPmc its usual rate and takes scavReactsPmc times as long to fire at one.
   */
  scavSpotsPmc: 0.6,
  scavReactsPmc: 1.6,
  /**
   * And for bosses against PMCs (2026-11-08, the user's go-ahead: PMCs killed Jug in every
   * raid): a PMC notices a boss at pmcSpotsBoss its usual rate, and takes pmcReactsBoss
   * seconds longer to fire at one (about 1.25 s in all). Never towards players.
   */
  pmcSpotsBoss: 0.6,
  pmcReactsBoss: 0.8,
  /** Open ground, for a leaving squad's sprint: openRays of 8 rays clear for openReach. */
  openReach: 12,
  openRays: 6,
  /**
   * A PMC (skill.sprintToCover) doesn't go for cover from a target it sees this close, and
   * turns to fight one that comes this close on its way (2026-11-08: two in three PMCs that
   * died on Northpoint died going to cover, most to a scav 2–6 m off).
   */
  closeFight: 8,
};

/**
 * How a squad's leader travels its route (AI-23; features/ai.md → Walking and sprinting):
 * its pace and where it looks come from the ground it's on (NavGrid.clearance), not one
 * walk along the path. Distances in meters, times in seconds, angles in degrees; first
 * guesses to tune in play.
 */
export const TRAVEL = {
  /** Ground this far or more from anything solid, with no roof, is open: crossed at a run... */
  open: 3,
  /** ...and this close to something solid, or under a roof, is tucked in: where a run ends. */
  tucked: 1.5,
  /**
   * A crossing is run only if this long. It's looked for along the path, a point a `step`,
   * as far as `scan`, and counts once it starts within `edgeAhead`.
   */
  dashMin: 8,
  step: 1,
  scan: 40,
  edgeAhead: 2.5,
  /** At the edge of a crossing it stands looking over it this long, sweeping `edgeSweep` either way... */
  edgeHalt: [1.2, 2.5] as const,
  edgeSweep: 50,
  /**
   * ...and across, it runs on up to `runIn` seconds for something to stop by, then stands
   * looking about (`coverSweep` either way) this long.
   */
  runIn: 0.8,
  coverHalt: [1, 2.2] as const,
  coverSweep: 110,
  /** No two of those halts closer together than this. */
  haltGap: 3,
  /**
   * A doorway this close ahead on its path stops it this long, facing it, before it goes
   * through; then none for doorAgain (the door it has just come through).
   */
  doorAhead: 2,
  doorHalt: [0.7, 1.4] as const,
  doorSweep: 12,
  doorAgain: 5,
  /**
   * Every so often, off open ground, it stops to listen this long, looking about; majorRate
   * times as often within majorNear of a major place it's heading for.
   */
  listenEvery: [25, 50] as const,
  listenHalt: [2.5, 4.5] as const,
  listenSweep: 90,
  majorNear: 60,
  majorRate: 0.5,
  /** How fast a halt's look sweeps, in radians of its sine a second. */
  sweepRate: 1.6,
  /**
   * Careful ground, walked with no runs: within nearStop of where it's going, or within
   * heardNear of anything it heard in the last heardFor.
   */
  nearStop: 20,
  heardNear: 35,
  heardFor: 90,
  /**
   * Walking, it looks off the path every glanceEvery or so for glanceFor: the way of what
   * it last heard (heardChance, while that's fresh), behind it (behindChance; it slows to
   * do it), else the one of glanceSides it sees furthest along, out to glanceReach.
   */
  glanceEvery: [2.5, 6] as const,
  glanceFor: [0.7, 1.5] as const,
  glanceSides: [-55, -30, 30, 55] as const,
  glanceReach: 40,
  heardChance: 0.5,
  behindChance: 0.12,
} as const;

/**
 * How a squad works a place on its route (AI-25; features/ai.md → Working a place). Distances
 * in meters, times in seconds, angles in degrees; first guesses to tune in play.
 */
/**
 * Contact (AI-26, skill.contact): how an enemy that judges the threat fights one it sees.
 */
export const CONTACT = {
  /** Off for the raid runner's before and after. */
  on: true as boolean,
  /** A target with a gun up, turned within this of it (degrees), is a threat to it. */
  facing: 50,
  /** Seconds before it looks for cover again after finding none. */
  again: 1.5,
  /** Seconds it fires from a peek before going back behind cover. */
  peekFire: [1.2, 2.5] as const,
  /** Hit on a peek, it keeps this far (m) from that cover for this long (s). */
  burnRadius: 2.5,
  burnFor: 20,
  /** Out of its gun's range of a threat, the cover it goes to is looked for this far toward it (m). */
  boundStep: 9,
  /** A peek steps out this far from its cover (m), the nearest that sees first. */
  peekReach: [1, 1.5, 2.5] as const,
  /** Holding an angle, low cover it can see over is looked for within this (m). */
  angleRadius: 8,
};

/**
 * The read of a fight (AI-27, skill.contact; features/ai.md → Reading a fight): what a PMC
 * weighs when its target goes out of sight, and how long it stays wary after. Times in
 * seconds, distances in meters; first guesses to tune in play.
 */
export const READ = {
  /** Off for the raid runner's before and after. */
  on: true as boolean,
  /** Mates within this of it count on its side; anyone hostile within `group` of its target, on the other. */
  near: 40,
  group: 15,
  /** The score: each one more of them than of the other side, */
  numbers: 1,
  /** each whole share of its side's health above (or below) hpEven, */
  health: 3,
  hpEven: 0.6,
  /** a target it saw badly hurt (below hurtShare of its health), */
  hurtTarget: 1.5,
  hurtShare: 0.5,
  /** a target with its hands full (reloading, treating itself), */
  busy: 1,
  /** having seen the target before the target turned on it, */
  first: 0.5,
  /** standing by cover on the other's side, against the other by none (AI-33), */
  cover: 0.75,
  /** and up to this either way that nobody can account for. */
  dice: 0.4,
  /** At this or over it presses; at `back` or under, the squad gives the fight up. */
  press: 1.5,
  back: -1.5,
  /** A squad's read stands for this long: its members take it rather than make their own. */
  keep: 8,
  /** Below this share of its health (or with nothing left to fire) it breaks off to cover. */
  breakHp: 0.45,
  /** Breaking off, cover is looked for this far back from the threat, and taken only at least backMin further from it. */
  backStep: 8,
  backMin: 3,
  /** Giving the fight up: only once nobody of the squad has seen the target for this long. */
  awayUnseen: 3,
  /** Wary for this long after a fight, a mate's death or a body found, */
  waryFor: 240,
  /** reacting in this share of its time, stopping to listen this much sooner, */
  waryReaction: 0.75,
  waryListen: 0.5,
  /** and reading a stop within this of where the threat was as one with signs of someone. */
  waryNear: 60,
};

/**
 * The hand on the gun (AI-28; features/ai.md → How it aims): where inside its aim error an
 * enemy's aim sits from moment to moment. Times in seconds; tuned against
 * shots-to-kill.measure.test.ts, still and strafing.
 */
export const AIM = {
  /** Off (the old swing on a sine, all recoil pulled out) for a before and after. */
  on: true as boolean,
  /** Every so often it corrects: its aim goes for a new spot inside its error, */
  correct: [0.25, 0.45] as const,
  /**
   * easing there over about this long (a flick, on a fresh sight, lands at once). Short:
   * every pass between spots crosses the middle, and at 0.09 it hit a still target with a
   * third fewer rounds than the old swing did.
   */
  ease: 0.04,
  /** Its error up by this many degrees at once is a fresh sight: a flick. */
  flick: 0.5,
  /**
   * A hit from a target in its sight widens its error without moving its aim, which only its
   * next correction does. Off (each hit a flick, and no flinchDelay) for a before and after:
   * the flick swung an aim that was missing onto the face in the tick it fired.
   */
  steadyFlinch: true as boolean,
  /** It reads a target's change of pace over about this long, */
  read: 0.25,
  /** and until it has, its aim trails by this many seconds of the change. */
  trail: 0.1,
  /**
   * Firing without a break it pulls out less of its recoil side to side: down by `loosen`
   * after `climbOver`. Never up and down: the climb left in walked long bursts into the head
   * (34 of 40 kills at 10 m through a plate carrier, from none), against the user's call on
   * head hits.
   */
  loosen: 0.2,
  climbOver: 1,
  /** getting it back this many times as fast once it stops. */
  recover: 3,
};

/**
 * Holding for footsteps (AI-29; features/ai.md → Hearing them come): steps heard close and
 * out of sight are waited for, not walked up to. Distances in meters, times in seconds;
 * first guesses to tune in play.
 */
/**
 * Spots to hold, and spots marked by hand (AI-32b; docs/features/ai.md → Cover and firing
 * spots).
 */
export const SPOTS = {
  /** Off for a before and after: holds search all cover, and hand marks are ignored. */
  on: true as boolean,
  /** A hand-marked spot counts as this much nearer than it is, so it's tried first. */
  first: 0.3,
};

/**
 * Doors (AI-39; features/ai.md → Doors). Meters and seconds; first guesses to tune in play.
 */
export const DOORS = {
  /** Off for a before and after: doors are opened from the middle and left open. */
  on: true as boolean,
  /** The door it came in by is one within this of where it noted the doorway. */
  find: 3.5,
  /** It shuts it from this far inside, at the middle of the doorway, */
  shutFrom: 1.2,
  /** and gives up after this long (someone in the doorway, or no way to it). */
  shutMost: 6,
  /** A squad remembers this many doors it shut. */
  keep: 8,
  /** One of them heard opening within this is checked like footsteps. */
  heard: 14,
  /** Expecting someone, it goes to the side of a closed door from this far off: */
  from: 2.4,
  /** this far past the frame's edge, and this far back from the doorway, */
  side: 0.45,
  back: 0.7,
  /** opens it from there and looks in this long before it goes through. */
  look: 0.7,
  /** It gives the side up after this long (something in the way). */
  most: 3,
  /** Wary of something heard within this, it expects someone behind a door. */
  expectNear: 25,
};

export const HOLD = {
  /** Off for a before and after. */
  on: true as boolean,
  /** Steps within this of it, with no line of sight to them, are held for. */
  near: 14,
  /** It waits this long aimed at the opening, then creeps in. */
  wait: [6, 12] as const,
  /** One of a group holds: not with a mate holding already within this. */
  group: 25,
  /** Its spot: cover that sees the opening within this of it (else where it stands), */
  radius: 6,
  /** and never this close to the opening itself. */
  back: 2.5,
  /** A group says it has heard someone at most this often. */
  sayGap: 8,
};

/**
 * Shot at from nowhere (AI-38; features/ai.md → Shot at from nowhere). Meters and seconds;
 * first guesses to tune in play.
 */
export const NOWHERE = {
  /** Off for a before and after: it turns and goes at the shooter as before. */
  on: true as boolean,
  /** A shooter in plain view nearer than this is no surprise: it turns and fights. */
  far: 25,
  /** It stays down behind its cover (or low, with none) this long before it looks out. */
  stay: [4, 8] as const,
  /** Where it thinks the shot came from is off by up to this share of the distance, */
  fuzz: 0.15,
  /** and never by more than this. */
  fuzzMost: 10,
  /** Squad mates within this of it take cover with it. */
  group: 20,
};

/**
 * Scavs go through the dead (AI-36, skill.scavenges; features/ai.md → Scavs take from the
 * dead). Meters; first guesses to tune in play.
 */
export const SCAVENGE = {
  /** Off for a before and after. */
  on: true as boolean,
  /** A body it can see within this, */
  range: 14,
  /** with nobody alert or searching within this of it. */
  quiet: 30,
  /** It takes this many things, the most valuable for their size, */
  take: [1, 2] as const,
};

/**
 * The other gun (AI-35; features/ai.md → The other gun). Meters and seconds; first guesses
 * to tune in play.
 */
export const OTHER_GUN = {
  /** Off for a before and after: it waits out the reload as before. */
  on: true as boolean,
  /** Its long gun empty with its target in sight within this, it draws its sidearm, */
  near: 12,
  /** unless the reload under way has less than this left. */
  worth: 0.7,
  /** Its target out of sight this long (or gone), the long gun comes back out to reload. */
  back: 1.5,
};

/**
 * Drawn to gunfire (HB-4, skill.drawn; features/bosses/marshal.md). First guesses to tune
 * in play.
 */
export const DRAWN = {
  /** Off for a before and after: it hears gunfire as its kind otherwise would. */
  on: true as boolean,
  /**
   * Not in a raid's first this many seconds: the first shots are fired near the spawns, and
   * it is kept off those early on.
   */
  after: 240,
};

/** Whether it goes to any gunfire it hears just now (skill.drawn, once DRAWN.after is up). */
function isDrawn(state: SimState, ai: AiState): boolean {
  return DRAWN.on && !!ai.skill.drawn && state.tick * DT >= DRAWN.after;
}

/**
 * A lookout (AI-34, skill.lookout; features/ai.md → Lookouts). Meters and seconds; first
 * guesses to tune in play.
 */
export const LOOKOUT = {
  /** Off for a before and after: it fights as its type does. */
  on: true as boolean,
  /** A target nearer than this is fought as its type fights: no slow shots, no perch. */
  near: 18,
  /** Between its shots. */
  gap: [1.6, 3] as const,
  /** After this many it moves to another perch, or ducks. */
  shots: [2, 4] as const,
  /** Another perch: one of the map's overwatch spots within this of where it's posted, */
  move: 30,
  /** and not this near where it stands. */
  apart: 3,
  /** With none, down where it is for this long. */
  down: [3, 6] as const,
  /** Its first shot at a new target lands this far to its side: the tell. */
  missBy: 1.1,
  /** A target out of sight is watched for this long, then left: it never goes looking. */
  watch: 12,
};

/**
 * A scav's nerve (AI-30, skill.nerve; features/ai.md → Scavs lose their nerve). Times in
 * seconds; first guesses to tune in play.
 */
export const NERVE = {
  /** Off for the raid runner's before and after. */
  on: true as boolean,
  /** Below this share of its health, or the last of its group, it breaks contact, */
  hurt: 0.5,
  /** hides this long (and until it has bandaged, if it carries one), */
  hide: [6, 12] as const,
  /** and doesn't break again for this long. */
  again: 60,
  /** A gun turned on it, it goes for cover in this share of its usual time in the open, */
  threat: 0.35,
  /** unless it's one of the share that stand their ground anyway. */
  stays: 0.3,
};

/** Body language (AI-31; features/ai.md → Leaning and crouching). */
export const LEAN = {
  /** Off (no lean on a peek or an angle, no crouch while holding) for a before and after. */
  on: true as boolean,
};

export const PLACE = {
  /**
   * Heading for a loot stop, the first time it sees it from viewMin to viewRange away, off
   * open ground (or anywhere, this close to viewMin), it stops to watch it this long.
   */
  viewRange: 28,
  viewMin: 10,
  viewLate: 4,
  viewHalt: [3, 6] as const,
  viewSweep: 25,
  /** Signs of someone there (a body, a searched container) in sight within this of the stop: it watches signsLonger times as long. */
  signRange: 25,
  signsLonger: 2,
  /** A doorway passed this long or less before it arrives is the way it came in. */
  doorFresh: 20,
  /** Alone, it looks up between containers this long, sweeping this far either way. */
  between: [1.2, 2.8] as const,
  betweenSweep: 80,
  /**
   * Done searching, it may hold a spot over the way it came in before moving on: this
   * likely (a major place; one with signs of someone), at the grid's cover within
   * holdRadius of the stop that sees the way in from at least holdOff away, this long.
   */
  holdChance: 0.3,
  holdMajor: 0.5,
  holdSigns: 0.8,
  holdRadius: 12,
  holdOff: 4,
  holdTime: [15, 40] as const,
  /**
   * Leaving, its path keeps off the doorway it came in by (within leaveRadius, each node
   * there costing leaveCost meters more) for leaveFor: another way out where there's one.
   */
  leaveRadius: 2.5,
  leaveCost: 8,
  leaveFor: 30,
} as const;

/**
 * How Jug fights (AI-7; design.md → AI → Jug), through his skill's `bold`, `charge`, `slide`
 * and `relentless`. Distances in meters, times in seconds; first guesses to tune in play.
 */
export const JUG = {
  /** Bold: it looks this long at what it heard before going to it (others AI.lookTime). */
  boldLook: 0.4,
  /** Charging: it walks at a target it sees, firing, down to this far... */
  chargeClose: 4,
  /** ...and out of sight sprints to where it was, while further than this. */
  chargeSprint: 6,
  /**
   * Sliding: sprinting at its target, seen or where it was, from this far off, when nothing
   * is in the way for slideClear along where it's going (a slide is about 3.8 m), and no
   * sooner than slideGap after the last.
   */
  slideRange: [4, 10] as const,
  slideClear: 4,
  slideGap: 3,
  /**
   * The hunt (relentless): the way its quarry goes, a point each time it has gone trailStep
   * from the last, the newest trailMax kept (the oldest dropped). It walks them in turn,
   * dropping each it gets within trailReach of, and sprints while the newest is further than
   * trailSprint.
   */
  trailStep: 1.5,
  trailMax: 80,
  trailReach: 1,
  trailSprint: 8,
  /**
   * On its perception ticks it skips ahead to the newest point it can see within trailSee,
   * looking at no more than trailLooks of them, newest first.
   */
  trailSee: 25,
  trailLooks: 16,
  /**
   * Volume of fire (skill.charge, 2026-11-08): bursts of this many rounds, with pauses of
   * this many seconds between (others: AI.closeBurst, farBurst and burstPause, the pause
   * growing with distance). Against a PMC squad he held the trigger a third of the time
   * he saw them, and died in about 3 s of fighting having fired 3–19 rounds.
   */
  burst: [10, 18] as const,
  burstPause: [0.1, 0.3] as const,
  /**
   * Suppression (AI-8, skill.charge): its target gone behind cover it still knows it's
   * behind (within pinSlack of where it last saw it), for no longer than pinFresh, it holds
   * the trigger down at that spot while its rounds would land there, walking in. It reloads
   * only when empty, whether or not it's suppressing.
   */
  pinFresh: 8,
  pinSlack: 3,
  /**
   * Kicking doors (AI-8, skill.smash): alert, it kicks a closed, unlocked door in its way
   * open from kickReach (others open one from DOOR.aiReach), without slowing, heard within
   * kickLoudness. Smashing glass: alert, it breaks a whole pane within smashReach ahead of
   * it or towards where it's after.
   */
  kickReach: 2,
  kickLoudness: 30,
  smashReach: 1.6,
  /**
   * Charging at grenades (AI-8, skill.charge): a hostile's grenade it can see within
   * baitRange, while it can't see its target, draws it at a sprint for baitTime.
   */
  baitRange: 20,
  baitTime: 4,
  /**
   * Enraged (AI-8, skill.enrage): losing rageDamage HP within rageWindow to hits from
   * someone it can't see, it drops a smoke at its feet (if it has one), fires blind down
   * the line the hits came from for rageFire, then sprints at where they came from through
   * the smoke for up to rageCharge. Not again for rageGap.
   */
  rageDamage: 30,
  rageWindow: 2,
  rageFire: 2,
  rageCharge: 6,
  rageGap: 15,
  /**
   * Stagger (AI-8, skill.stagger): a shot by a round of staggerRound damage or more (before
   * armor and the zone's multiplier) throws its aim off by staggerAim degrees, and it
   * can't fire, sprint or slide for staggerTime, moving at staggerPace.
   */
  staggerRound: 60,
  staggerAim: 12,
  staggerTime: 0.6,
  staggerPace: 0.3,
  /**
   * Breathing and muttering (AI-8, an enemy type with those voice lines): a breath every
   * breathEvery seconds, every mutterEvery-th a mutter instead, while calm, or hunting
   * someone it hasn't seen for quietAfter. Not while firing.
   */
  breathEvery: 4,
  mutterEvery: 3,
  quietAfter: 5,
};

/**
 * An enemy breathing or muttering (AI-8, Jug): a voice line the client plays from its
 * type's voice, if it has one.
 */
/**
 * Ambushes (PT-16, the Captain: skill.ambush) and the crew driving targets onto them
 * (skill.drive). Distances in meters.
 */
export const AMBUSH = {
  /** The corner it watches is at least this far along its target's way to it. */
  near: 5,
  /** Its spot is this far from the corner, min and max. */
  range: [4, 13] as const,
  /** Spots tried round the corner: three rings of a third each, near to far. */
  samples: 36,
  /** At least this many degrees off the way on from the corner: side-on, not down its line. */
  side: 25,
  /** Seconds holding an ambush before it pushes (or, falling back, plans again). */
  hold: 15,
  /** A fix this far from the one it planned on plans again at once... */
  drift: 8,
  /** ...and it keeps its spot if the new corner is within this of the old. */
  sameCorner: 2.5,
  /** Once in place, aimed at the corner, it reacts this much quicker (of its reaction). */
  ready: 0.45,
  /** Falling back (a crew member down, or badly hurt): its spot this much further from the target. */
  back: 8,
  /** Badly hurt: below this fraction of its health. */
  hurt: 0.5,
  /**
   * Pushing (an ambush held its time with its target aboard and unseen): each bound goes to
   * the next corner on its way to the target at least boundMin along it, or, on a straight
   * way, at most boundMax; never closer to the target than boundStop.
   */
  boundMin: 4,
  boundMax: 10,
  boundStop: 6,
  /** Its spot this far back from the corner, round which it watches the stretch past it. */
  cornerBack: 1,
  /** Seconds holding each new angle before the next bound, min and max. */
  boundHold: [2.5, 5] as const,
  /** Seconds before trying again when no spot was found. */
  retry: 2,
  /** The crew keep this far off the line their leader watches, at this cost per node in it. */
  shun: 3,
  shunCost: 8,
} as const;

export interface VoiceEvent {
  type: 'voice';
  by: EntityId;
  line: 'breathe' | 'mutter' | 'heard' | TalkLine;
}

/** What a squad member tells its mates in a fight (AI-37): each said only when true. */
export type TalkLine = 'reloading' | 'mateDown' | 'pushing' | 'fallingBack' | 'lostSight';

/**
 * Talk in a fight (AI-37; features/ai.md → Talk you can act on). Meters and seconds; first
 * guesses to tune in play.
 */
export const TALK = {
  /** Off for a before and after: only the spotting shout, the grenade shout and `heard`. */
  on: true as boolean,
  /** Said to a mate: only with one alive within this. */
  earshot: 30,
  /** A squad says one thing at a time: this long between any two lines, */
  gap: 2.5,
  /** and this long before the same line again. */
  again: 12,
};

/**
 * Treating itself (skill.heals, 2026-11-08, PMCs; design.md → AI → PMCs → Healing).
 */
export const HEAL = {
  /** A medkit once below this share of its full HP, or any zone below zoneShare of its own. */
  hpShare: 0.7,
  zoneShare: 0.5,
  /** Fighting, only once its target has been out of sight this long. */
  unseen: 1,
  /** Spots tried for cover to treat itself in (others AI.coverSamples): it matters more. */
  coverSamples: 24,
};

/** A squad member shouting that it has spotted someone (AI rework session 5). */
export interface CalloutEvent {
  type: 'callout';
  by: EntityId;
  target: EntityId;
}

export type Awareness = 'unaware' | 'suspicious' | 'alert' | 'searching';

/** What it's doing, within its awareness state. */
export type AiActivity =
  | 'patrol' // walking to the next patrol point
  | 'wait' // standing at a patrol point, looking around
  | 'guard' // no patrol: standing at its spawn, looking around
  | 'look' // suspicious: turned to look at what it noticed
  | 'investigate' // suspicious: walking over to check it
  | 'watch' // suspicious: stopped short of gunfire or a blast, watching where it was, aimed
  | 'creep' // suspicious: done watching, creeping in to check it, aimed
  | 'await' // suspicious: holding the opening it heard steps beyond, aimed (AI-29)
  | 'scan' // looking around where it was, or at a noise not worth checking
  | 'engage' // alert: fighting you, or pushing to (or holding) where it last saw you
  | 'takeCover' // alert: moving to cover
  | 'cover' // alert: in cover, reloading
  | 'peek' // alert: out of cover to look for you again
  | 'suppress' // alert, a squad member (AI-5): holding, firing at where it lost you
  | 'flank' // alert, a squad member (AI-5): going to a spot that sees where it lost you from the side
  | 'ambush' // alert, skill.ambush (PT-16): going to, or holding, a spot watching the corner you'll come round
  | 'advance' // alert, skill.ambush (PT-16): working toward you corner by corner, holding each new angle
  | 'hold' // alert, can't reach you: holding a way up
  | 'loiter' // alert, can't reach you: moving to another spot near the way up
  | 'search' // walking to a spot to check
  | 'searchScan' // looking around a searched spot
  | 'follow' // a squad member (AI-3): keeping its place beside its leader
  | 'route' // a squad's leader (AI-4): walking to its next point of interest, or its extraction
  | 'loot' // a squad member (AI-4): walking to a container or body and searching it
  | 'scavenge' // a calm scav (AI-36): walking to a body nobody is fighting over and going through it
  | 'extract'; // a squad member (AI-4): standing in its extraction zone until it leaves

export interface AiState {
  awareness: Awareness;
  activity: AiActivity;
  /** The controls it gives itself, read by movement and weapons like a player's. */
  input: PlayerInput;
  /** How well it fights, from its enemy type. */
  skill: EnemySkill;
  /** Who it sides with, from its enemy type (see factions.ts). Missing (older saves) is scav. */
  faction?: Faction;
  homeX: number;
  homeY: number;
  homeZ: number;
  homeYaw: number;
  /** Patrol points as flat x, y, z; empty to guard its spawn. */
  patrol: number[];
  /** Seconds to stand at each point; 0 walks through it. */
  patrolWaits: number[];
  /** Each visit to a point goes to a random spot within its radius. */
  patrolRadii: number[];
  /** The points before this are the way in, walked once. */
  patrolRepeatFrom: number;
  patrolLoop: boolean;
  patrolIndex: number;
  /** Where it's going for the current point; legSet false means not picked yet. */
  legSet: boolean;
  legX: number;
  legY: number;
  legZ: number;
  /** +1 or −1: which way along a back-and-forth patrol. */
  patrolStep: number;
  /** Counts down the current activity. */
  timer: number;
  /** How much it has noticed whoever it can see, 0..1. */
  notice: number;
  /** Who it's alert to, or 0. */
  target: EntityId;
  /** Whether it saw its target at the last look. */
  seesTarget: boolean;
  /** Seconds since it last saw its target. */
  unseen: number;
  /** Where whatever it's interested in is: what it noticed, heard, or last saw. */
  focusX: number;
  focusY: number;
  focusZ: number;
  /** Whether what it's suspicious of is worth walking over to. */
  investigate: boolean;
  /**
   * Whether it's gunfire or a blast, approached with care: it stops short to watch
   * before creeping in (2026-11-01). Missing (older saves) is false.
   */
  cautious?: boolean;
  /** Which way it looks around from while standing. */
  lookYaw: number;
  /** The current path as flat x, y, z waypoints, and the next one to reach. */
  path: number[];
  pathIndex: number;
  /** Where the path goes; hasGoal false means it needs planning. */
  hasGoal: boolean;
  goalX: number;
  goalY: number;
  goalZ: number;
  stuck: number;
  /**
   * Stepping off an island (stepOff): seconds spent at it so far, and the tick it may try
   * again after giving up. Missing is none.
   */
  offFor?: number;
  offAgain?: number;
  /** Where it was when the current stuck window started. Missing (older saves) is here. */
  stuckX?: number;
  stuckZ?: number;
  replans: number;
  searchLeft: number;
  /** Whether its target stands somewhere it can walk to, last it checked. */
  reachable: boolean;
  /** After losing sight: true pushes to where it last saw you, false holds the angle. */
  push: boolean;
  /** Seconds before it may fire at what it sees. */
  reaction: number;
  /** How far its aim wanders, in radians, and where in the wander it started. */
  aimError: number;
  aimPhase: number;
  /** Seconds left holding the trigger, and until the next burst. */
  burst: number;
  pause: number;
  /** Seconds fighting in the open, and how long before it looks for cover. */
  exposed: number;
  exposeLimit: number;
  /** Sidestepping: −1 left, 0 not, 1 right; and for how long. */
  strafe: number;
  strafeTimer: number;
  /** Hit since it last thought about cover. */
  hurt: boolean;
  /** Its cover, or the spot it holds; low cover is crouched behind and peeked over standing. */
  coverX: number;
  coverY: number;
  coverZ: number;
  coverLow: boolean;
  /** Where it was fighting from before taking cover, to peek out to. */
  peekX: number;
  peekY: number;
  peekZ: number;
  /** The closest it can get to an unreachable target: the way up it holds. */
  wayX: number;
  wayY: number;
  wayZ: number;
  /**
   * Running from a grenade: its id and where it runs to; null or missing (older saves)
   * when not. Whatever it was doing waits until the grenade has gone off.
   */
  flee?: { grenade: number; x: number; y: number; z: number } | null;
  /**
   * An erratic enemy's current quirk (AI rework session 2, skill.erratic): 'stop' or
   * 'crouch' for quirkTime more seconds; quirkNext counts down to the next. Missing
   * (older saves, and enemies that aren't erratic) is none.
   */
  quirk?: Quirk | null;
  quirkTime?: number;
  quirkNext?: number;
  /**
   * A PMC's squad (AI rework session 3): its id, shared by its members, who are allies
   * (factions.ts hostile). Missing for an enemy on its own.
   */
  squad?: number;
  /**
   * Its place in the squad: the living member with the lowest leads, the rest follow it
   * in formation (in this order). Missing is 0.
   */
  squadSlot?: number;
  /**
   * A follower's: the leader's heading its place was last worked out from, and whether its
   * side of the formation is swapped (−1) since the leader turned back. Missing is none, 1.
   */
  followYaw?: number;
  followSide?: number;
  /**
   * A squad member's (AI rework session 4): the container or body it's going to search, or
   * searching; null or missing when none.
   */
  loot?: LootTarget | null;
  /** How many more items it takes this raid (ROUTES.lootTake); rolled at its first search. */
  lootLeft?: number;
  /** A squad's leader: back on the route at the nearest stop, after a fight or a check. */
  reroute?: boolean;
  /**
   * Stuck: seconds left sidestepping, and which way (1 right, −1 left). Missing (older
   * saves) is none.
   */
  unstick?: number;
  unstickSide?: number;
  /**
   * A leaving squad's leader whose way out kept stopping short: the stop it goes by first
   * (an index into SimState.pois), and how many it has tried.
   */
  detour?: number | undefined;
  detours?: number;
  /** A squad's leader: paths that got only part way to its stop so far (ROUTES.partial). */
  legTries?: number;
  /** A squad member hunting someone it lost: seconds left before it gives up. */
  hunt?: number | undefined;
  /**
   * Heard its target reload or heal (AI rework session 5): seconds left pushing at it.
   * Missing is none.
   */
  rush?: number;
  /**
   * A scav's: how long it has fought a player on a floor above it, and the seconds left
   * going up after them (TACTICS.climbAfter). Missing is 0.
   */
  below?: number;
  climb?: number;
  /**
   * A squad member: whether it has taken its part (holding or flanking) since it last saw
   * its target, so it splits from the squad once per time it loses it. Missing is false.
   */
  planned?: boolean;
  /**
   * Holding for a squad that flanks only when its target is pinned (skill.pinFlank, MT-12):
   * seconds until it looks for a flanking spot again, having found none. Missing is 0.
   */
  pinTry?: number;
  /** The tick it last called out a target it spotted (AI rework session 5). */
  calledAt?: number;
  /**
   * About to throw a grenade (AI-6): the item, the spot it's thrown at, the look it's
   * thrown along (before the throw's loft) and seconds left to turn to it. It holds its
   * area's token meanwhile. Null or missing when not.
   */
  toss?: {
    item: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    time: number;
  } | null;
  /** The tick it may next think about throwing one. Missing is any time. */
  nextThrow?: number;
  /** The tick it may next slide (AI-7, skill.slide). Missing is any time. */
  nextSlide?: number;
  /**
   * A relentless enemy's quarry (AI-7, Jug): who last hit it, hunted until one of them is
   * dead, and the way the quarry has gone since it was last seen, as flat x, y, z points
   * (JUG.trailStep apart). Missing or 0 when not hunting.
   */
  quarry?: EntityId;
  trail?: number[];
  /**
   * A holder (suppress): seconds its rounds couldn't reach where it lost its target, and
   * the spot it's moving to that they can from (null or missing when none).
   */
  blocked?: number;
  vantage?: { x: number; y: number; z: number } | null;
  /**
   * Alerted without seeing its target, and not seen it since (skill.sprints: it sprints to
   * close the gap). Missing is false.
   */
  aggro?: boolean;
  /** Seconds left walking, not sprinting, past a blind doorway or corner. Missing is 0. */
  blindFor?: number;
  /** On open ground, as it last looked (a leaving squad sprints across it). Missing is false. */
  open?: boolean;
  /** Where it last saw its target (AI-8: what it suppresses). Missing until it has. */
  seenX?: number;
  seenY?: number;
  seenZ?: number;
  /** The newest grenade it has charged at (AI-8, skill.charge). Missing is none. */
  bait?: number;
  /**
   * Enraged (AI-8, skill.enrage): who hurt it, where from, and seconds since; null or
   * missing when not. rageHurt is HP lost to unseen hits since the tick rageSince, and
   * nextRage the tick it may next be enraged.
   */
  rage?: { by: EntityId; x: number; y: number; z: number; time: number } | null;
  rageHurt?: number;
  rageSince?: number;
  nextRage?: number;
  /**
   * Treating itself in a fight (skill.heals): whether it has looked for cover to do it in
   * yet. Missing is false.
   */
  healCover?: boolean;
  /** Seconds left staggered by a heavy round (AI-8, skill.stagger). Missing is none. */
  stagger?: number;
  /** Breathes and mutters (AI-8): its type has those voice lines. Missing is false. */
  voiced?: boolean;
  /*
   * The tutorial's flags (TU-2, 2026-11-09), from its spawn. Missing is false.
   */
  /** Hears nothing (footsteps, hands, shots, blasts, doors, glass); a hit still alarms it. */
  deaf?: boolean;
  /** Notices nobody by sight or sound; cleared once it's hit or set alight. */
  passive?: boolean;
  /** Its hits do no damage (health.ts woundZone), but are hits in every other way. */
  harmless?: boolean;
  /**
   * Its ground to sense (PT-16, skill.aboard): its spawn's zone's outline, as flat x, z.
   * Missing is none.
   */
  ground?: number[];
  /** Seconds to its next fix on someone on its ground (skill.aboard). Missing is now. */
  fixIn?: number;
  /** Its target was on its ground at the last fix, so more are coming. Missing is false. */
  fixed?: boolean;
  /**
   * The ambush it's setting or holding (skill.ambush, PT-16): its spot (x, y, z), the
   * corner it watches (px, py, pz), where its target was known to be when it planned it
   * (fx, fz), whether it's in place, and its squad's living count then. Null or missing
   * when none.
   */
  ambush?: {
    x: number;
    y: number;
    z: number;
    px: number;
    py: number;
    pz: number;
    fx: number;
    fz: number;
    set: boolean;
    crew: number;
  } | null;
  /** Seconds before it may plan another ambush, having found no spot. Missing is any time. */
  ambushAgain?: number;
  /**
   * An ambusher out of bounds to make, its target still unseen (PT-16): closing in on where
   * it's known to be, walking and aimed, until it sees it. Missing is false.
   */
  closeIn?: boolean;
  /**
   * Its current bound toward its target (skill.ambush, PT-16): the spot at the next corner
   * (x, y, z), the stretch past it it watches from there (lx, ly, lz), whether it's there,
   * and its squad's living count when it set off. Null or missing when none.
   */
  bound?: {
    x: number;
    y: number;
    z: number;
    lx: number;
    ly: number;
    lz: number;
    set: boolean;
    crew: number;
  } | null;
  /**
   * Travelling a route (AI-23, TRAVEL). The ground under it and ahead on its path, as
   * AHEAD_* bits, kept up on its perception ticks.
   */
  ahead?: number | undefined;
  /** Standing to look or listen until this tick, about haltYaw, sweeping haltSweep radians either way. */
  haltTill?: number;
  haltYaw?: number;
  haltSweep?: number;
  /** Running a crossing: 1 setting off for it, 2 out on it, 3 across and running on (till runTill) for somewhere to stop. Missing or 0, not. */
  dash?: number;
  runTill?: number;
  /** No halt for a doorway before this tick. */
  doorTill?: number;
  /** The tick of its next halt to listen. */
  listenAt?: number;
  /** Looking off its path by `glance` radians until glanceTill; the next look is at glanceAt. */
  glance?: number;
  glanceTill?: number;
  glanceAt?: number;
  /** Where and when (the tick) it last heard something. */
  heardX?: number;
  heardZ?: number;
  heardTick?: number;
  /** A follower's own place in a loose squad (AI-24, SQUAD.looseBack, looseSide); missing, not rolled yet. */
  looseBack?: number | undefined;
  looseSide?: number | undefined;
  /** A leader across a crossing waits for its squad until this tick (SQUAD.coverWait). */
  waitTill?: number | undefined;
  /**
   * Working a place (AI-25, PLACE). The stop (index into SimState.pois) it has stopped to
   * watch from outside; the way it came in to stop inStop (a doorway, with inDoor), and
   * the last doorway it stopped at on its route, with the tick.
   */
  viewed?: number | undefined;
  inStop?: number | undefined;
  inX?: number;
  inY?: number;
  inZ?: number;
  inDoor?: boolean;
  doorX?: number;
  doorY?: number;
  doorZ?: number;
  doorTick?: number;
  /**
   * Doors (AI-39). The stop whose way in it has seen to, the door it's going to shut and the
   * tick it gives that up; the door it's at the side of, its spot there, the tick it gives
   * that up, the tick it's done looking in once it has opened it, and the last door it
   * came through that way.
   */
  shutFor?: number | undefined;
  shutDoor?: number | undefined;
  shutTill?: number | undefined;
  stack?: number | undefined;
  stackX?: number;
  stackZ?: number;
  stackTill?: number;
  stackOpen?: number | undefined;
  stacked?: number | undefined;
  /** The stop it has seen signs of someone at, and the one it has held (or passed up holding). */
  signs?: number | undefined;
  held?: number | undefined;
  /** Waiting at a stop, it's holding the spot in coverX, Y, Z over the way in. */
  overlook?: boolean;
  /** Its path keeps off the doorway it came in by until this tick. */
  leaveTill?: number | undefined;
  /** Its hand (AI-28): where in its error its aim is (aimO*) and is going (aimG*), as shares of it, */
  aimOx?: number | undefined;
  aimOy?: number | undefined;
  aimGx?: number | undefined;
  aimGy?: number | undefined;
  /** the tick of its next correction, its error when it last aimed (a jump is a flick), */
  aimNext?: number | undefined;
  aimWas?: number | undefined;
  /** the tick from which a hit can hold its fire again (AI.flinchGap), */
  flinchTill?: number | undefined;
  /** how fast it thinks its target is going (m/s), */
  estVx?: number | undefined;
  estVz?: number | undefined;
  /** and how long it has been firing without a break (s). */
  fireFor?: number | undefined;
  /** Leaning out from its cover (AI-31): −1 left, 1 right, on a peek or holding an angle. */
  leanTo?: number | undefined;
  /** Crouched while it holds a spot (AI-31): what it watches is in sight from down there. */
  duck?: boolean | undefined;
  /**
   * A lookout's (AI-34): the tick of its next shot, its shots from this perch and how many
   * it fires from one, who has had its first miss, the perch it's moving to, and the tick
   * it stays down until.
   */
  nextShot?: number | undefined;
  shots?: number | undefined;
  shotsFor?: number | undefined;
  warned?: EntityId | undefined;
  perchX?: number | undefined;
  perchY?: number | undefined;
  perchZ?: number | undefined;
  downTill?: number | undefined;
  /** Its nerve (AI-30): the tick it last broke contact, the tick it hides until, */
  brokeTick?: number | undefined;
  hideTill?: number | undefined;
  /** and the most its group has numbered while it fought. */
  crewWas?: number | undefined;
  /** The tick it last said something to its squad (AI-29, AI-37), and what (a TalkLine). */
  saidAt?: number | undefined;
  saidLine?: TalkLine | undefined;
  /** Shot at from nowhere (AI-38): the tick it stays down until. */
  pinTill?: number | undefined;
  /** Its gun was reloading last tick (AI-37): the line is said as a reload starts. */
  reloadSaid?: boolean | undefined;
  /** The squad's read of the fight (AI-27) and the tick it was made. */
  stance?: 'press' | 'hold' | 'back' | undefined;
  stanceTick?: number | undefined;
  /** Broken off to cover to treat itself: it stays there until it has. */
  breaking?: boolean | undefined;
  /** Whether it saw this target before the target turned on it. */
  first?: boolean | undefined;
  /** Wary until this tick: where the threat was is heardX, Z. */
  waryTill?: number | undefined;
  /** Out from cover on a peek (AI-26): it fires for exposeLimit, then back behind. */
  peeked?: boolean | undefined;
  /** The tick it may next look for cover, after finding none. */
  coverAgain?: number | undefined;
  /** Cover it was hit peeking from, or seen in, kept away from until burnTill (a tick). */
  burnX?: number | undefined;
  burnZ?: number | undefined;
  burnTill?: number | undefined;
  /** Holding an angle over low cover (true), or found none to hold from (false). */
  angle?: boolean | undefined;
}

export type Quirk = 'stop' | 'crouch';

export interface PatrolDef {
  points: readonly { x: number; y: number; z: number; wait: number; radius: number }[];
  repeatFrom: number;
  loop: boolean;
}

export interface EnemySpawnOptions {
  patrol?: PatrolDef | undefined;
  /** Spawns at a random clear spot within this many meters. */
  radius?: number | undefined;
  /** How well it fights; DEFAULT_SKILL if left out. */
  skill?: EnemySkill | undefined;
  /** Who it sides with; scav if left out. */
  faction?: Faction | undefined;
  /** How many outfits its type has: one is picked at random. 1 if left out. */
  outfits?: number | undefined;
  /** Its enemy type's id, put in Character.look with the outfit for drawing. */
  type?: string | undefined;
  /** Breathes and mutters now and then (AI-8): its type has those voice lines. */
  voiced?: boolean | undefined;
  /** Its arms' and legs' HP as a multiple of everyone's (the enemy type's limbHealth). */
  limbHealth?: number | undefined;
  /** The tutorial's flags (TU-2), from its spawn: see AiState.deaf, passive and harmless. */
  deaf?: boolean | undefined;
  passive?: boolean | undefined;
  harmless?: boolean | undefined;
}

/** A middling enemy, for tests and enemies with no type. */
export const DEFAULT_SKILL: EnemySkill = {
  reaction: 0.6,
  aimError: 6,
  aimSettled: 0.8,
  aimSettle: 1.5,
  holdChance: 0.4,
};

function createInput(): PlayerInput {
  return {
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
}

/**
 * Adds an enemy at a spawn, guarding it or walking a patrol from its first point. With a
 * radius it stands at a random clear spot within it; that spot is its home.
 */
/** The keys of T that may be left out. */
type OptionalKeys<T> = { [K in keyof T]-?: object extends Pick<T, K> ? K : never }[keyof T];

/**
 * Every optional field of AiState. Each AI state is given all of them (as undefined) when
 * it's made, in this order, so they all have one shape in V8. Left to come and go, they came
 * in nearly as many shapes as there were AI, and V8 then boxes every fraction it reads from
 * one: most of the sim's garbage. Leave a field undefined rather than deleting it.
 */
const AI_OPTIONAL = [
  'faction',
  'cautious',
  'offFor',
  'offAgain',
  'stuckX',
  'stuckZ',
  'flee',
  'quirk',
  'quirkTime',
  'quirkNext',
  'squad',
  'squadSlot',
  'followYaw',
  'followSide',
  'loot',
  'lootLeft',
  'reroute',
  'unstick',
  'unstickSide',
  'detour',
  'detours',
  'legTries',
  'hunt',
  'rush',
  'below',
  'climb',
  'planned',
  'pinTry',
  'calledAt',
  'toss',
  'nextThrow',
  'nextSlide',
  'quarry',
  'trail',
  'blocked',
  'vantage',
  'aggro',
  'blindFor',
  'open',
  'seenX',
  'seenY',
  'seenZ',
  'bait',
  'rage',
  'rageHurt',
  'rageSince',
  'nextRage',
  'healCover',
  'stagger',
  'voiced',
  'deaf',
  'passive',
  'harmless',
  'ground',
  'fixIn',
  'fixed',
  'ambush',
  'ambushAgain',
  'closeIn',
  'bound',
  'ahead',
  'haltTill',
  'haltYaw',
  'haltSweep',
  'dash',
  'runTill',
  'doorTill',
  'listenAt',
  'glance',
  'glanceTill',
  'glanceAt',
  'heardX',
  'heardZ',
  'heardTick',
  'looseBack',
  'looseSide',
  'waitTill',
  'viewed',
  'inStop',
  'inX',
  'inY',
  'inZ',
  'inDoor',
  'doorX',
  'doorY',
  'doorZ',
  'doorTick',
  'shutFor',
  'shutDoor',
  'shutTill',
  'stack',
  'stackX',
  'stackZ',
  'stackTill',
  'stackOpen',
  'stacked',
  'signs',
  'held',
  'overlook',
  'leaveTill',
  'leanTo',
  'duck',
  'nextShot',
  'shots',
  'shotsFor',
  'warned',
  'perchX',
  'perchY',
  'perchZ',
  'downTill',
  'brokeTick',
  'hideTill',
  'crewWas',
  'saidAt',
  'saidLine',
  'pinTill',
  'reloadSaid',
  'aimOx',
  'aimOy',
  'aimGx',
  'aimGy',
  'aimNext',
  'aimWas',
  'flinchTill',
  'estVx',
  'estVz',
  'fireFor',
  'stance',
  'stanceTick',
  'breaking',
  'first',
  'waryTill',
  'peeked',
  'coverAgain',
  'burnX',
  'burnZ',
  'burnTill',
  'angle',
] as const satisfies readonly OptionalKeys<AiState>[];
// An optional field missing from AI_OPTIONAL is a type error here, naming it.
type MissingAiOptional = Exclude<OptionalKeys<AiState>, (typeof AI_OPTIONAL)[number]>;
const aiOptionalListed: [MissingAiOptional] extends [never] ? true : MissingAiOptional = true;
void aiOptionalListed;

function fillAiShape(ai: AiState): void {
  const o = ai as unknown as Record<string, unknown>;
  for (const k of AI_OPTIONAL) if (!(k in o)) o[k] = undefined;
}

export function spawnEnemy(
  state: SimState,
  world: CollisionWorld,
  x: number,
  y: number,
  z: number,
  yaw: number,
  options: EnemySpawnOptions = {},
): Character {
  const {
    patrol,
    radius = 0,
    skill = DEFAULT_SKILL,
    faction = 'scav',
    outfits = 1,
    type,
    voiced = false,
    limbHealth = 1,
  } = options;
  let sx = x;
  let sz = z;
  const floor = world.groundAt(x, z, MOVEMENT.radius, y + 0.5);
  const [feet, head] = [floor + MOVEMENT.stepUp, floor + MOVEMENT.standHeight];
  // A marker inside something (a crate put on it) has no line out to anywhere.
  const inside = radius > 0 && world.overlaps(x, z, 0.05, feet, head);
  for (let tries = 0; radius > 0 && tries < 10; tries++) {
    const r = radius * Math.sqrt(nextFloat(state.rng));
    const a = nextFloat(state.rng) * Math.PI * 2;
    const tx = x + dcos(a) * r;
    const tz = z + dsin(a) * r;
    const ground = world.groundAt(tx, tz, MOVEMENT.radius, y + 0.5);
    const low = ground + MOVEMENT.stepUp;
    // On the spot's own floor and its side of the walls: past a tunnel's wall is a pit.
    if (
      Math.abs(ground - floor) <= AI.spawnRise &&
      !world.overlaps(tx, tz, MOVEMENT.radius, low, ground + MOVEMENT.standHeight) &&
      (inside || clearLine(world, x, floor + 1, z, tx, ground + 1, tz, true))
    ) {
      sx = tx;
      sz = tz;
      break;
    }
  }
  // Below the spawn's height plus a little, so a spawn under a roof stays inside.
  const c = spawnCharacter(state, world, sx, sz, yaw, y + 0.5, false);
  // Only rolled when there's a choice, so a type with one outfit draws nothing from the RNG.
  const outfit = outfits > 1 ? Math.floor(nextFloat(state.rng) * outfits) : 0;
  if (type !== undefined) c.look = { type, outfit };
  c.ai = {
    awareness: 'unaware',
    activity: 'guard',
    // Facing its spawn's way from the first tick (it faced −z for a tick before: AI-7).
    input: { ...createInput(), yaw },
    skill: { ...skill },
    faction,
    homeX: c.x,
    homeY: c.y,
    homeZ: c.z,
    homeYaw: yaw,
    patrol: patrol ? patrol.points.flatMap((p) => [p.x, p.y, p.z]) : [],
    patrolWaits: patrol ? patrol.points.map((p) => p.wait) : [],
    patrolRadii: patrol ? patrol.points.map((p) => p.radius) : [],
    patrolRepeatFrom: patrol?.repeatFrom ?? 0,
    patrolLoop: patrol?.loop ?? true,
    patrolIndex: 0,
    legSet: false,
    legX: 0,
    legY: 0,
    legZ: 0,
    patrolStep: 1,
    timer: 0,
    notice: 0,
    target: 0,
    seesTarget: false,
    unseen: 0,
    focusX: 0,
    focusY: 0,
    focusZ: 0,
    investigate: false,
    cautious: false,
    lookYaw: yaw,
    path: [],
    pathIndex: 0,
    hasGoal: false,
    goalX: 0,
    goalY: 0,
    goalZ: 0,
    stuck: 0,
    replans: 0,
    searchLeft: 0,
    reachable: true,
    push: true,
    reaction: 0,
    aimError: 0,
    // Each enemy's aim wanders differently.
    aimPhase: c.id * 2.4,
    burst: 0,
    pause: 0,
    exposed: 0,
    exposeLimit: 0,
    strafe: 0,
    strafeTimer: 0,
    hurt: false,
    coverX: 0,
    coverY: 0,
    coverZ: 0,
    coverLow: false,
    peekX: 0,
    peekY: 0,
    peekZ: 0,
    wayX: 0,
    wayY: 0,
    wayZ: 0,
  };
  fillAiShape(c.ai);
  if (voiced) c.ai.voiced = true;
  if (options.deaf) c.ai.deaf = true;
  if (options.passive) c.ai.passive = true;
  if (options.harmless) c.ai.harmless = true;
  // Tougher limbs (Jug, 2026-11-08): more HP, kept in the state like any other.
  for (let z = LEFT_ARM; z <= RIGHT_LEG; z++) c.health.hp[z] = HEALTH.maxHp[z]! * limbHealth;
  calmDown(c, c.ai, false);
  return c;
}

/** Puts an enemy back at its spawn, unaware, as if it had just spawned. */
export function resetEnemy(c: Character, world: CollisionWorld): void {
  const ai = c.ai;
  if (!ai) return;
  c.x = ai.homeX;
  c.z = ai.homeZ;
  c.y = world.groundAt(c.x, c.z, MOVEMENT.radius, ai.homeY + 0.5);
  c.vx = c.vy = c.vz = 0;
  c.yaw = ai.input.yaw = ai.homeYaw;
  c.pitch = ai.input.pitch = 0;
  c.mode = 'ground';
  ai.patrolIndex = 0;
  ai.patrolStep = 1;
  calmDown(c, ai, false);
}

const DT = TICK_SECONDS;
const PERCEIVE_DT = AI.perceiveEvery * DT;
const HALF_FOV_COS = dcos((AI.fov / 2) * DEG);
const CENTER_COS = dcos(AI.centerAngle * DEG);

/** How far above a goal's given height its ground may be (patrol points on a slope). */
const GOAL_RISE = 1.5;

// Path and cover searches left this tick, shared by every enemy.
let plansLeft = 0;
let coversLeft = 0;
// The world they walk in, for moveTo.
let walked: CollisionWorld;

/**
 * Every enemy perceives (sight and footsteps every few ticks, shots and hits every tick,
 * from this tick's events) and decides its input for the next tick, opening a door in its
 * way straight away. Runs at the end of the tick, after everything has moved and fired.
 */
export function updateAi(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): void {
  walked = world;
  plansLeft = AI.plansPerTick;
  coversLeft = AI.coversPerTick;
  tickNow = state.tick;
  for (const c of state.entities) {
    const ai = c.ai;
    if (!ai) continue;
    const input = ai.input;
    input.moveX = input.moveY = 0;
    input.fire = input.aim = input.reload = input.crouch = input.sprint = false;
    input.throw = input.slide = false;
    input.use = null;
    input.lean = 0;
    input.draw = null;
    if (c.health.dead) continue;
    {
      if ((state.tick + c.id) % AI.perceiveEvery === 0) {
        // Passive (the tutorial's scav, TU-2): nothing is noticed until it's hit.
        if (!ai.passive) look(state, c, ai, world, items, nav);
        if (!ai.deaf && !ai.passive) listenForSteps(state, c, ai, world, items, nav);
        if (!ai.deaf && !ai.passive) listenForHands(state, c, ai);
        if (ai.squad !== undefined) shareTarget(state, c, ai);
        if (ai.ground && ai.skill.aboard && !ai.passive) senseAboard(state, c, ai, nav);
        if (ai.quarry) track(state, c, ai);
        if (ai.awareness === 'alert') considerThrow(state, c, ai, world, items);
        if (ai.awareness === 'unaware' && ai.skill.scavenges)
          considerBody(state, c, ai, world, nav);
        // Out in the open on the way out (skill.sprints): sprinting across it.
        if (ai.skill.sprints)
          ai.open = !!squadState(state, ai.squad)?.leaving && openAround(world, c);
      }
      hearEvents(state, c, ai, world, nav);
      behave(state, c, ai, world, items, nav);
      // Out of a fight, it tops its gun up (2026-11-08: PMCs walked into the next fight
      // half empty). Its reloads never run out (features/reloading.md → Enemies).
      if (ai.awareness === 'unaware' && !c.using) reloadIfLow(state, c, items, 1);
      otherGun(state, c, ai);
      // An empty gun going back in, in a fight: said as the reload starts (AI-37).
      const held = heldWeapon(c);
      const loading = !!held && held.reloading > 0;
      if (loading && !ai.reloadSaid && ai.awareness === 'alert' && held.mag === 0)
        say(state, c, ai, 'reloading');
      ai.reloadSaid = loading;
      if (ai.voiced) breathe(state, c, ai);
    }
    // A closed door on the way to the next waypoint opens as it gets there; Jug, alert,
    // kicks it open from further off (AI-8).
    const i = ai.pathIndex * 3;
    const going = ai.hasGoal && i < ai.path.length && (input.moveX !== 0 || input.moveY !== 0);
    // Expecting someone behind it, a PMC opens it from the side of the frame (AI-39).
    if (sideOfDoor(state, c, ai, world, items, nav, going ? i : -1)) continue;
    if (going) {
      const kick = !!ai.skill.smash && ai.awareness === 'alert';
      const used = openDoorAhead(
        state,
        world,
        items,
        c,
        ai.path[i]!,
        ai.path[i + 2]!,
        kick ? JUG.kickReach : undefined,
      );
      if (used >= 0) unshut(state, ai, used);
    }
  }
}

/**
 * Breathing and muttering through the mask (AI-8; design.md → AI → Jug → Tells): now and
 * then while calm, or hunting someone who has gone quiet. By the tick, not the RNG, so it
 * changes no other roll.
 */
function breathe(state: SimState, c: Character, ai: AiState): void {
  if (c.health.dead || ai.input.fire) return;
  const quiet = ai.awareness !== 'alert' || (!ai.seesTarget && ai.unseen >= JUG.quietAfter);
  if (!quiet) return;
  const every = Math.round(JUG.breathEvery / DT);
  const t = state.tick + c.id * 37;
  if (t % every !== 0) return;
  const line = Math.floor(t / every) % JUG.mutterEvery === 0 ? 'mutter' : 'breathe';
  state.events.push({ type: 'voice', by: c.id, line });
}

// ---------------------------------------------------------------------------- perception

/**
 * Sight: notices whoever hostile it can see best (players, and other factions' enemies:
 * AI rework session 1), and keeps track of its target while alert.
 */
function look(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): void {
  let best: Character | undefined;
  let bestRate = 0;
  let bestPick = 0;
  // The nearest player it can see, for turning on mid-fight with an AI.
  let player: Character | undefined;
  let playerD = Infinity;
  const saw = ai.seesTarget;
  ai.seesTarget = false;
  for (let ei = 0; ei < state.entities.length; ei++) {
    const e = state.entities[ei]!;
    if (e.health.dead || e.admin?.peaceful || !hostile(c, e)) continue;
    // Another AI further off than aiEngage isn't its business, unless it's fighting it.
    if (e.ai && e.id !== ai.target && hypot3(e.x - c.x, e.y - c.y, e.z - c.z) > AI.aiEngage)
      continue;
    const rate = sightRate(state, c, ai, e, world);
    if (e.id === ai.target && rate > 0) ai.seesTarget = true;
    // Picked by how noticeable, a player first at similar distances.
    const pick = e.ai ? rate : rate * AI.playerFirst;
    if (pick > bestPick) {
      bestPick = pick;
      bestRate = rate;
      best = e;
    }
    if (rate > 0 && !e.ai) {
      const d = hypot(e.x - c.x, e.z - c.z);
      if (d < playerD) {
        playerD = d;
        player = e;
      }
    }
  }

  if (ai.awareness === 'alert') {
    const target = entityById(state, ai.target);
    if (!target || target.health.dead) {
      calmDown(c, ai);
      return;
    }
    // Fighting an AI with a player in view and near enough: it turns on the player.
    if (target.ai && player && playerD <= AI.playerSwitch) {
      const td = hypot(target.x - c.x, target.z - c.z);
      if (!ai.seesTarget || playerD <= td * AI.playerCloser) {
        turnOn(ai, player);
        return;
      }
    }
    if (ai.seesTarget && !saw) {
      ai.closeIn = false;
      // Back in sight. Where it last saw you (focus, still) it's ready for; somewhere
      // else after a while takes a fresh reaction, and aim off by about how far you went.
      const moved = hypot(target.x - ai.focusX, target.z - ai.focusZ);
      if (
        (ai.activity === 'ambush' && ai.ambush?.set) ||
        (ai.activity === 'advance' && ai.bound?.set) ||
        (ai.activity === 'cover' && ai.angle)
      ) {
        // In place on an ambush (PT-16), aimed at the corner you came round: quicker, and
        // its aim already near where you appear.
        ai.reaction = reactionTo(ai, target) * AMBUSH.ready;
        ai.aimError = Math.min(
          Math.max(ai.aimError, ai.skill.aimSettled * DEG),
          (ai.skill.aimError + ai.skill.aimSettled) * 0.5 * DEG,
        );
        ai.ambush = null;
        ai.bound = null;
      } else if (ai.unseen > AI.reacquire && moved > AI.relocated) {
        const d = Math.max(1, hypot(target.x - c.x, target.z - c.z));
        ai.reaction = reactionTo(ai, target);
        ai.aimError = Math.max(
          ai.aimError,
          Math.min(ai.skill.aimError * DEG, 2 * datan2(moved, d)),
        );
      } else if (ai.unseen > AI.blink) {
        ai.reaction = Math.max(ai.reaction, AI.quickReaction);
      }
    } else if (saw && !ai.seesTarget && reads(ai)) {
      readLoss(state, c, ai, world, items, nav, target);
      // What it's about to do, said (AI-37): after it, off out of it, or it has lost it.
      if (ai.breaking) say(state, c, ai, 'fallingBack');
      else if (ai.stance === 'press' && ai.push) say(state, c, ai, 'pushing');
      else lostIt(state, c, ai);
    } else if (saw && !ai.seesTarget) {
      // Holds the angle only if it can see where it last saw you (focus, not yet moved on).
      ai.push =
        !chance(state.rng, ai.skill.holdChance) ||
        !clearLine(world, c.x, eyeHeight(c), c.z, ai.focusX, ai.focusY + 1.2, ai.focusZ);
      // Or rushes your position (skill.pushChance, 2026-11-08): one of a squad at a time.
      if (
        ai.skill.pushChance &&
        ai.reachable &&
        !mateRushing(state, c, ai) &&
        chance(state.rng, ai.skill.pushChance)
      ) {
        ai.push = true;
        ai.rush = TACTICS.rushTime;
      }
      if (ai.rush) say(state, c, ai, 'pushing');
      else lostIt(state, c, ai);
    }
    if (ai.seesTarget) ai.aggro = false;
    // Seeing it again, it may take its part in the squad's plan afresh next time it loses it.
    if (ai.seesTarget) {
      ai.planned = false;
      ai.seenX = target.x;
      ai.seenY = target.y;
      ai.seenZ = target.z;
    }
    // Knows roughly where you went for a moment after losing sight of you.
    if (ai.seesTarget || ai.unseen < AI.intuition) setFocus(ai, target.x, target.y, target.z);
    ai.unseen = ai.seesTarget ? 0 : ai.unseen + PERCEIVE_DT;
    checkReachable(ai, c, target, nav);
    if (!ai.reachable && ai.unseen >= AI.giveUp && ai.quarry !== ai.target) {
      calmDown(c, ai);
      return;
    }
    // Out of sight for only a moment (past a post), it's still after them, not the next one.
    if (ai.seesTarget || !best || ai.unseen <= AI.blink) return;
  }

  if (!best) {
    ai.notice = Math.max(0, ai.notice - AI.forget * PERCEIVE_DT);
    return;
  }
  ai.notice = Math.min(1, ai.notice + bestRate * PERCEIVE_DT);
  if (ai.notice >= 1) {
    const was = ai.awareness;
    alarm(ai, best, best.x, best.y, best.z);
    // Mid-fight, seen from now: a shot heard before its next look mustn't turn it away again.
    if (was === 'alert') ai.seesTarget = true;
    if (was !== 'alert' && ai.squad !== undefined) callout(state, c, ai, best);
  } else if (ai.notice >= AI.glimpse || ai.awareness !== 'unaware')
    suspect(c, ai, best.x, best.y, best.z, true);
}

/**
 * Whether it can walk to where its target stands. Somewhere with no nav node (climbing a
 * ladder, in the air) keeps the last answer.
 */
function checkReachable(ai: AiState, c: Character, target: Character, nav: NavGrid): void {
  const there = nav.nearest(target.x, target.y, target.z);
  const here = nav.nearest(c.x, c.y, c.z);
  if (there >= 0 && here >= 0) ai.reachable = nav.component[there] === nav.component[here];
}

// Scratch for where a target's head and chest are, leaned.
const headPoint = { x: 0, y: 0, z: 0 };
const chestPoint = { x: 0, y: 0, z: 0 };

/**
 * Whether it has just fired, its burst not yet over (recoil.ts): its flashes show it in the
 * dark. Not the gun's cooldown, which can be out every time sight looks, the two in step.
 */
function flashing(e: Character): boolean {
  return !!e.recoil && e.recoil.shots > 0;
}

/**
 * How fast it notices e (per second), or 0 if it can't see e: not through smoke
 * (2026-10-31).
 */
function sightRate(
  state: SimState,
  c: Character,
  ai: AiState,
  e: Character,
  world: CollisionWorld,
): number {
  // From its eye where a lean has put it (AI-31): leaned out, it sees round the edge.
  const ox = eyeX(c);
  const oy = eyeHeight(c);
  const oz = eyeZ(c);
  const dx = e.x - ox;
  const dz = e.z - oz;
  const across = hypot(dx, dz);
  if (across > AI.sightRange) return 0;
  const dark =
    world.isDark(e.x, e.y + 1, e.z) &&
    !flashing(e) &&
    !lightShines(e) &&
    c.gear.helmet?.fitted === undefined;
  if (dark && across > AI.darkRange) return 0;
  const ahead = across > 1e-6 ? (dx * -dsin(c.yaw) + dz * -dcos(c.yaw)) / across : 1;
  const halfFov = ai.skill.fov === undefined ? HALF_FOV_COS : dcos((ai.skill.fov / 2) * DEG);
  if (ahead < halfFov) return 0;
  // In sight if the head or the middle of the body is, leaned out from cover or not.
  const h = headPoint;
  const b = chestPoint;
  bodyPoint(e, e.height - 0.12, h);
  bodyPoint(e, e.height * 0.6, b);
  if (!clearLine(world, ox, oy, oz, h.x, h.y, h.z) && !clearLine(world, ox, oy, oz, b.x, b.y, b.z))
    return 0;
  if (
    smokeBlocks(state.smokes, ox, oy, oz, h.x, h.y, h.z) &&
    smokeBlocks(state.smokes, ox, oy, oz, b.x, b.y, b.z)
  )
    return 0;
  const d = hypot(across, h.y - oy);
  if (d < AI.instantRange) return Infinity;

  let rate = 1 / AI.reaction;
  if (dark) rate *= AI.darkRate;
  if (d > AI.nearRange) rate *= dpow(AI.nearRange / d, AI.farFalloff);
  if (ahead < CENTER_COS) {
    const edge = (CENTER_COS - ahead) / (CENTER_COS - halfFov);
    rate *= 1 - (1 - AI.peripheralRate) * edge;
  }
  if (e.height < MOVEMENT.standHeight - 0.1) rate *= AI.crouchedRate;
  if (e.height < MOVEMENT.crouchHeight - 0.1) rate *= AI.proneRate;
  if (e.lean) rate *= 1 - (1 - AI.leaningRate) * Math.abs(e.lean);
  const speed = hypot(e.vx, e.vz);
  if (speed < 0.2) rate *= AI.stillRate;
  else if (speed > MOVEMENT.walkSpeed + 0.5) rate *= AI.sprintingRate;
  if (ai.awareness !== 'unaware') rate *= AI.waryRate;
  // Scavs are slower to spot a PMC (2026-11-08): PMCs come out of AI fights ahead.
  if (scavSeesPmc(ai, e)) rate *= TACTICS.scavSpotsPmc;
  if (pmcSeesBoss(ai, e)) rate *= TACTICS.pmcSpotsBoss;
  return rate;
}

/**
 * Leaving the raid across open ground (skill.sprints, 2026-11-08): it sprints, at full
 * stick, this tick. ai.open is kept up on its perception ticks while its squad leaves.
 */
function sprintOpen(ai: AiState): void {
  if (!ai.skill.sprints || !ai.open) return;
  const d = hypot(wishX, wishZ);
  if (d < 1e-6) return;
  wishX /= d;
  wishZ /= d;
  ai.input.sprint = true;
}

/**
 * Sprinting this tick at full stick (skill.sprints) while further than `from` from where
 * it is going: long trips, catching up, rushing to gunfire.
 */
function sprintFar(ai: AiState, d: number, from: number): void {
  if (!ai.skill.sprints || d <= from) return;
  const w = hypot(wishX, wishZ);
  if (w < 1e-6) return;
  wishX /= w;
  wishZ /= w;
  ai.input.sprint = true;
}

/** As sprintFar, for getting about calm or to gunfire: not an enemy that walks those. */
function sprintAbout(ai: AiState, d: number, from: number): void {
  if (!ai.skill.walksAbout) sprintFar(ai, d, from);
}

/**
 * A squad on its route walks it (the user's call: PMCs zoomed between loot spots), sprinting
 * only to get out with little time left (ROUTES.leaveBy). Fights, gunfire and catching up
 * sprint as before.
 */
function sprintRoute(state: SimState, ai: AiState, sq: SquadState, d: number): void {
  if (sq.leaving && timeLeft(state) < ROUTES.leaveBy) sprintAbout(ai, d, AI.travelSprint);
}

/** Drops a sprint to a walk for a doorway or blind corner ahead (AI.blindAhead). */
function slowForBlind(state: SimState, c: Character, ai: AiState, world: CollisionWorld): void {
  if (ai.blindFor) ai.blindFor = Math.max(0, ai.blindFor - DT);
  if (ai.flee || ai.toss || ai.skill.charge || ai.activity === 'takeCover') return;
  const hunting =
    (ai.awareness === 'alert' && !ai.seesTarget) ||
    ai.activity === 'investigate' ||
    ai.activity === 'search';
  if (
    ai.input.sprint &&
    // At once as it sets off, then on its perception ticks.
    (!c.sprinting || (state.tick + c.id) % AI.perceiveEvery === 0) &&
    blindAhead(c, ai, world, hunting)
  )
    ai.blindFor = AI.blindWalk;
  if (!ai.blindFor) return;
  ai.input.sprint = false;
  if (hunting && !c.using && (wishX !== 0 || wishZ !== 0)) ai.input.aim = true;
}

/** Whether its path, in the next AI.blindAhead meters, has a doorway or (hunting) a corner it can't see round. */
function blindAhead(
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  hunting: boolean,
  reach: number = AI.blindAhead,
): boolean {
  if (!ai.hasGoal) return false;
  const corners = hunting && hypot(ai.focusX - c.x, ai.focusZ - c.z) < AI.blindNear;
  const eye = eyeHeight(c);
  const step = 0.5;
  // Every point it looks at is within reach (and a step) of it: the doors there.
  const near = world.doorsNear(c.x, c.z, reach + step);
  let x = c.x;
  let y = c.y;
  let z = c.z;
  let gone = 0;
  for (let i = ai.pathIndex * 3; i + 2 < ai.path.length; i += 3) {
    const dx = ai.path[i]! - x;
    const dy = ai.path[i + 1]! - y;
    const dz = ai.path[i + 2]! - z;
    const n = Math.max(1, Math.ceil(hypot(dx, dz) / step));
    for (let k = 1; k <= n; k++) {
      const px = x + (dx * k) / n;
      const py = y + (dy * k) / n;
      const pz = z + (dz * k) / n;
      for (let q = 0; q < near; q++) {
        const j = world.near[q]!;
        const d = world.doors[j]!;
        if (Math.abs(d.x - px) > d.width || Math.abs(d.z - pz) > d.width) continue;
        if (Math.abs(d.y - py) > 1 || world.isDoorGone(j)) continue;
        if (world.doorDistance(j, false, px, pz) < step) return true;
      }
      if (corners && !clearLine(world, c.x, eye, c.z, px, py + AI.watchHeight, pz)) return true;
      gone += hypot(dx, dz) / n;
      if (gone >= reach) return false;
    }
    x += dx;
    y += dy;
    z += dz;
  }
  return false;
}

/**
 * Whether (x, z) is on its ground (skill.territory): within that of a point of its patrol,
 * or of its spawn without one. Always, for an enemy without a territory.
 *
 * With a ground to sense (PT-16, the ship), that zone is its ground all over, and nothing
 * else is: no reach round its patrol, no roam past it (the user's call: gunfire from the
 * quay mustn't lure the Captain or his crew off her). Noise off it gets a look, not a
 * visit; a chase stops at her rail.
 */
function onGround(ai: AiState, x: number, z: number, beyond = 0): boolean {
  if (ai.skill.territory === undefined) return true;
  if (ai.ground) return insideOutline(ai.ground, x, z);
  const r = ai.skill.territory + beyond;
  const p = ai.patrol;
  if (p.length === 0) return hypot(x - ai.homeX, z - ai.homeZ) <= r;
  for (let i = 0; i < p.length; i += 3) if (hypot(x - p[i]!, z - p[i + 2]!) <= r) return true;
  return false;
}

/** Whether a squad mate of c is rushing its target already. */
function mateRushing(state: SimState, c: Character, ai: AiState): boolean {
  if (ai.squad === undefined) return false;
  for (const e of state.entities) {
    const m = e.ai;
    if (e !== c && m && m.squad === ai.squad && !e.health.dead && (m.rush ?? 0) > 0) return true;
  }
  return false;
}

/** What a scav breaks off to go up after its target. */
const CLIMB_FROM: readonly AiState['activity'][] = [
  'engage',
  'takeCover',
  'cover',
  'peek',
  'suppress',
  'flank',
];

/**
 * Whether a scav is going up after a player on a floor above it, starting it once it has
 * fought them from below for TACTICS.climbAfter and no other scav is going up at them.
 */
function pushUp(state: SimState, c: Character, ai: AiState): boolean {
  if ((ai.faction ?? 'scav') !== 'scav' || ai.skill.charge || ai.skill.ambush || ai.harmless)
    return false;
  const target = ai.target ? entityById(state, ai.target) : undefined;
  if (ai.awareness === 'unaware' || !target || target.ai || target.health.dead) {
    ai.climb = ai.below = 0;
    return false;
  }
  if (ai.awareness !== 'alert') return false;
  // Where it knows them to be: their height as it last saw it, not where they've gone since.
  const rise = (ai.seesTarget ? target.y : ai.focusY) - c.y;
  if ((ai.climb ?? 0) > 0) {
    ai.climb! -= DT;
    if (ai.climb! <= 0 || rise < TACTICS.climbLevel || !ai.reachable) ai.climb = ai.below = 0;
    return ai.climb! > 0;
  }
  if (rise < TACTICS.climbRise) {
    ai.below = 0;
    return false;
  }
  ai.below = (ai.below ?? 0) + DT;
  if (
    ai.below < TACTICS.climbAfter ||
    !ai.reachable ||
    !CLIMB_FROM.includes(ai.activity) ||
    hypot(ai.focusX - c.x, ai.focusZ - c.z) > TACTICS.climbRange ||
    !mayGo(ai, ai.focusX, ai.focusZ)
  )
    return false;
  for (const e of state.entities) {
    const m = e.ai;
    if (e !== c && m && m.target === ai.target && !e.health.dead && (m.climb ?? 0) > 0)
      return false;
  }
  ai.climb = TACTICS.climbTime;
  ai.activity = 'engage';
  ai.hasGoal = false;
  ai.hurt = false;
  return true;
}

/**
 * Whether c stands on open ground (2026-11-08): of 8 rays at chest height, at least
 * TACTICS.openRays reach TACTICS.openReach without hitting anything.
 */
function openAround(world: CollisionWorld, c: Character): boolean {
  let clear = 0;
  const y = c.y + 1.2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    if (world.raycast(c.x, y, c.z, dcos(a), 0, dsin(a), TACTICS.openReach) === Infinity) clear++;
  }
  return clear >= TACTICS.openRays;
}

/** Whether ai is a scav's and e a PMC (AI against AI only: never a player). */
function scavSeesPmc(ai: AiState, e: Character): boolean {
  return (ai.faction ?? 'scav') === 'scav' && e.ai?.faction === 'pmc';
}

/** Whether ai is a PMC's and e a boss (AI against AI only). */
function pmcSeesBoss(ai: AiState, e: Character): boolean {
  return ai.faction === 'pmc' && e.ai?.faction === 'boss';
}

/**
 * Seconds from seeing target to its first shot: its skill's, longer for a scav at a PMC
 * and a PMC at a boss.
 */
function reactionTo(ai: AiState, target: Character): number {
  return (
    ai.skill.reaction *
      (scavSeesPmc(ai, target) ? TACTICS.scavReactsPmc : 1) *
      (wary(ai, tickNow) ? READ.waryReaction : 1) +
    (pmcSeesBoss(ai, target) ? TACTICS.pmcReactsBoss : 0)
  );
}

// This tick, for what has no state to hand (set by updateAi).
let tickNow = 0;

/** Whether it's wary still (AI-27): after a fight, a mate's death or a body found. */
function wary(ai: AiState, tick: number): boolean {
  return ai.waryTill !== undefined && ai.waryTill > tick;
}

/** Wary from now, of a threat last known at (x, z): kept as somewhere it heard something. */
function markWary(state: SimState, ai: AiState, x: number, z: number): void {
  ai.waryTill = state.tick + Math.round(READ.waryFor / DT);
  ai.heardX = x;
  ai.heardZ = z;
  ai.heardTick = state.tick;
}

/** Whether what it last heard still counts: for TRAVEL.heardFor, or as long as it's wary. */
function heardFresh(ai: AiState, tick: number): boolean {
  if (ai.heardTick === undefined) return false;
  return tick - ai.heardTick < (wary(ai, tick) ? READ.waryFor : TRAVEL.heardFor) / DT;
}

/** Whether it reads the fight (AI-27) rather than rolling for it. */
function reads(ai: AiState): boolean {
  return READ.on && judges(ai);
}

// readFight's scratch: who the other side is, by id.
const foes: EntityId[] = [];

/**
 * The squad's read of its fight with target (AI-27): a mate's, if one made it within
 * READ.keep, else its own, from who is left on each side nearby, how hurt its side is,
 * whether it saw the target hurt or with its hands full, and who saw whom first.
 */
function readFight(
  state: SimState,
  c: Character,
  ai: AiState,
  nav: NavGrid,
  target: Character,
): void {
  const keep = READ.keep / DT;
  if (ai.squad !== undefined)
    for (const e of state.entities) {
      const m = e.ai;
      if (e === c || !m || m.squad !== ai.squad || e.health.dead) continue;
      if (m.stance && m.stanceTick !== undefined && state.tick - m.stanceTick < keep) {
        ai.stance = m.stance;
        ai.stanceTick = m.stanceTick;
        return;
      }
    }
  let mine = 0;
  let hp = 0;
  foes.length = 0;
  if (!target.health.dead) foes.push(target.id);
  for (const e of state.entities) {
    const m = e.ai;
    if (e.health.dead || e === target) continue;
    // By its target: with it, as far as the squad can tell.
    if (hostile(c, e) && hypot(e.x - target.x, e.z - target.z) < READ.group && !foes.includes(e.id))
      foes.push(e.id);
    if (!m) continue;
    const mate = e === c || (ai.squad !== undefined && m.squad === ai.squad);
    if (mate) {
      if (hypot(e.x - c.x, e.z - c.z) > READ.near) continue;
      mine++;
      hp += totalHp(e.health) / TOTAL_HP;
      if (m.awareness === 'alert' && m.target && !foes.includes(m.target)) foes.push(m.target);
    } else if (m.awareness === 'alert' && m.target && !foes.includes(e.id)) {
      // After one of the squad: on the other side.
      const after = m.target === c.id ? c : entityById(state, m.target);
      if (after === c || (ai.squad !== undefined && after?.ai?.squad === ai.squad)) foes.push(e.id);
    }
  }
  const tw = heldWeapon(target);
  // Its squad's temperament leans the read (AI-33).
  const lean = temperOf(squadState(state, ai.squad));
  const score =
    (mine - foes.length) * READ.numbers +
    // Who has something to fight from behind (AI-33): its own side of some, or the target's.
    ((byCover(nav, c, target) ? 1 : 0) - (byCover(nav, target, c) ? 1 : 0)) *
      READ.cover *
      lean.cover +
    (hp / Math.max(1, mine) - READ.hpEven) * READ.health +
    (totalHp(target.health) < TOTAL_HP * READ.hurtShare ? READ.hurtTarget : 0) +
    (target.using || (tw?.reloading ?? 0) > 0 ? READ.busy : 0) +
    (ai.first ? READ.first : 0) +
    nextRange(state.rng, -READ.dice, READ.dice);
  ai.stance =
    score >= READ.press + lean.press ? 'press' : score <= READ.back + lean.back ? 'back' : 'hold';
  ai.stanceTick = state.tick;
}

/** Whether a stands by cover on the side toward b, by the grid's marks (no ray). */
function byCover(nav: NavGrid, a: Character, b: Character): boolean {
  const n = nav.nearest(a.x, a.y, a.z);
  if (n < 0) return false;
  const o = Math.round(datan2(b.z - a.z, b.x - a.x) / (Math.PI / 4)) & 7;
  const ways = (1 << OCTANT[o]!) | (1 << OCTANT[(o + 1) & 7]!) | (1 << OCTANT[(o + 7) & 7]!);
  return (nav.cover[n]! & ways) !== 0;
}

/** Whether it's too worn to stay in the fight: badly hurt, or with nothing left to fire. */
function worn(state: SimState, c: Character, items: ItemDb): boolean {
  if (totalHp(c.health) < TOTAL_HP * READ.breakHp) return true;
  const w = heldWeapon(c);
  return !!w && w.mag === 0 && w.reloading === 0 && !canReload(state, c, items, w);
}

/**
 * Its target just out of sight, what it does about it by the read (AI-27), in place of the
 * hold and push rolls: worn, it breaks off; pressing, it goes after it (at a run for one
 * hurt or with its hands full, one of a squad at a time); holding, it holds the angle if it
 * can see where the target was and works round by bounds if it can't; the fight given up,
 * it holds until nobody has seen the target for a while (giveUp).
 */
function readLoss(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
  target: Character,
): void {
  readFight(state, c, ai, nav, target);
  const sees = clearLine(world, c.x, eyeHeight(c), c.z, ai.focusX, ai.focusY + 1.2, ai.focusZ);
  if (worn(state, c, items)) {
    // Its mates hold meanwhile rather than push on without it.
    ai.breaking = true;
    ai.push = false;
    if (ai.stance === 'press') ai.stance = 'hold';
    ai.stanceTick = state.tick;
    return;
  }
  if (ai.stance === 'press') {
    ai.push = true;
    const tw = heldWeapon(target);
    const opening =
      target.using ||
      (tw?.reloading ?? 0) > 0 ||
      totalHp(target.health) < TOTAL_HP * READ.hurtShare;
    if (opening && ai.reachable && !mateRushing(state, c, ai)) ai.rush = TACTICS.rushTime;
  } else {
    ai.push = ai.stance === 'hold' && !sees;
  }
}

/**
 * The fight given up (AI-27, the squad's read 'back'): once none of the squad fighting this
 * target has seen it for READ.awayUnseen, all of them leave it, wary. Returns whether so.
 */
function giveUp(state: SimState, c: Character, ai: AiState): boolean {
  if (ai.stance !== 'back' || ai.unseen < READ.awayUnseen) return false;
  if (ai.squad !== undefined)
    for (const e of state.entities) {
      const m = e.ai;
      if (e === c || !m || m.squad !== ai.squad || e.health.dead) continue;
      if (m.awareness === 'alert' && m.target === ai.target && m.unseen < READ.awayUnseen)
        return false;
    }
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || e.health.dead || m.awareness !== 'alert' || m.target !== ai.target) continue;
    if (e !== c && (ai.squad === undefined || m.squad !== ai.squad)) continue;
    if (e !== c && e.using) continue;
    markWary(state, m, m.focusX, m.focusZ);
    calmDown(e, m);
  }
  say(state, c, ai, 'fallingBack');
  return true;
}

/**
 * Whether nothing solid is between two points (glass is seen and heard through), nor
 * foliage unless throughLeaves (for sound and blasts).
 */
export function clearLine(
  world: CollisionWorld,
  ox: number,
  oy: number,
  oz: number,
  tx: number,
  ty: number,
  tz: number,
  throughLeaves = false,
): boolean {
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const d = hypot3(dx, dy, dz);
  if (d < 1e-6) return true;
  // Glass is seen and heard through. Foliage hides (MT-3) but sound and blasts pass it.
  if (world.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d, undefined, true) !== Infinity)
    return false;
  return throughLeaves || !world.foliageWithin(ox, oy, oz, dx / d, dy / d, dz / d, d);
}

/** Whether bulletproof glass stops a shot from c's eye at (x, y, z) that it can see through. */
function shotStopped(
  world: CollisionWorld,
  c: Character,
  x: number,
  y: number,
  z: number,
): boolean {
  const ox = eyeX(c);
  const oy = eyeHeight(c);
  const oz = eyeZ(c);
  const dx = x - ox;
  const dy = y - oy;
  const dz = z - oz;
  const d = hypot3(dx, dy, dz);
  return d > 1e-6 && world.bulletproofWithin(ox, oy, oz, dx / d, dy / d, dz / d, d);
}

/**
 * How far the nearest living player is from an eye at (x, eye, z); 0 if one can see it
 * (within sight range). Infinity with none. For spawning enemies out of players' way.
 */
export function playerDistance(
  state: SimState,
  world: CollisionWorld,
  x: number,
  eye: number,
  z: number,
): number {
  let best = Infinity;
  for (const e of state.entities) {
    if (e.ai || e.health.dead) continue;
    const ey = eyeHeight(e);
    const d = hypot3(e.x - x, ey - eye, e.z - z);
    if (d <= AI.sightRange && clearLine(world, e.x, ey, e.z, x, eye, z)) return 0;
    if (d < best) best = d;
  }
  return best;
}

/** An enemy spawn too near a player spawn. Ids are the markers' path ids. */
export interface ExposedSpawn {
  enemy: string;
  player: string;
  distance: number;
  /** Whether they can see each other, standing. */
  seen: boolean;
}

/**
 * Enemy spawns too near a player spawn: within `clearance` (the map's enemyClearance, else
 * AI.spawnClearance), or within sight range with nothing between their standing eyes.
 */
export function exposedSpawns(
  markers: readonly { type: string; id: string; x: number; y: number; z: number }[],
  world: CollisionWorld,
  clearance: number = AI.spawnClearance,
): ExposedSpawn[] {
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const ground = (m: { x: number; y: number; z: number }): number =>
    world.groundAt(m.x, m.z, MOVEMENT.radius, m.y + 0.5) + eye;
  const out: ExposedSpawn[] = [];
  for (const p of markers) {
    if (p.type !== 'playerSpawn') continue;
    const py = ground(p);
    for (const e of markers) {
      if (e.type !== 'enemySpawn') continue;
      const distance = hypot(e.x - p.x, e.z - p.z);
      if (distance > Math.max(clearance, AI.sightRange)) continue;
      const seen = distance <= AI.sightRange && clearLine(world, p.x, py, p.z, e.x, ground(e), e.z);
      if (seen || distance < clearance) out.push({ enemy: e.id, player: p.id, distance, seen });
    }
  }
  return out;
}

/**
 * How much further a character's footsteps carry for its chest armor (GZ-4: a carrier's
 * noise) and, a player's, for its load (BW-3): quieter light, louder heavy.
 */
function stepNoise(items: ItemDb, e: Character): number {
  const chest = chestArmor(items, e.gear);
  const armor = (chest && bodyArmorOf(itemDef(items, chest.item))?.noise) || 1;
  return armor * (e.ai || e.load === undefined ? 1 : loadNoise(e.load));
}

/**
 * Footsteps: sprinting and walking are heard nearby; crouching is silent. Players' only:
 * enemies don't go looking for each other (AI rework session 1), they fight on sight.
 */
function listenForSteps(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): void {
  for (const e of state.entities) {
    if (e.ai || e.health.dead || e.admin?.peaceful || e.mode !== 'ground') continue;
    if (e.height < MOVEMENT.standHeight - 0.1) continue;
    const speed = hypot(e.vx, e.vz);
    const range =
      (speed > MOVEMENT.walkSpeed + 0.5 ? AI.sprintSteps : speed > 1 ? AI.walkSteps : 0) *
      (ai.skill.hearing ?? 1) *
      stepNoise(items, e);
    const d = hypot3(e.x - c.x, e.y - c.y, e.z - c.z);
    if (d > range) continue;
    if (ai.awareness === 'alert') {
      if (e.id === ai.target) setFocus(ai, e.x, e.y, e.z);
    } else {
      const was = ai.awareness;
      heardAt(state, c, ai, e, d, true);
      if (HOLD.on && ai.awareness === 'suspicious') {
        // Heard someone: it says so (a scav's tell, AI-29), and close by and out of
        // sight, waits for them rather than walk up to them.
        if (was === 'unaware') sayHeard(state, c, ai);
        holdFor(state, c, ai, world, nav, e, d);
      }
    }
  }
}

/** Says it has heard someone (voice.heard), once for a group every HOLD.sayGap. */
function sayHeard(state: SimState, c: Character, ai: AiState): void {
  const gap = HOLD.sayGap / DT;
  if (ai.squad !== undefined)
    for (const e of state.entities) {
      const m = e.ai;
      if (m && m.squad === ai.squad && !e.health.dead && state.tick - (m.saidAt ?? -Infinity) < gap)
        return;
    }
  if (state.tick - (ai.saidAt ?? -Infinity) < gap) return;
  ai.saidAt = state.tick;
  state.events.push({ type: 'voice', by: c.id, line: 'heard' });
}

/**
 * Shot at, or hit, by someone it hasn't got eyes on (AI-38): it and its squad mates nearby
 * get off the line of the shot, each to cover that hides it from that way, or down low
 * where it stands with none, and stay there a while before looking out. It has only a
 * rough fix on where the shot came from. Not one in plain view up close, nor the types
 * with a response of their own (Jug's rage, a charge, an ambush).
 */
function fromNowhere(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  by: Character,
): void {
  if (!NOWHERE.on) return;
  const d = hypot(by.x - c.x, by.z - c.z);
  if (d < NOWHERE.far && clearLine(world, c.x, eyeHeight(c), c.z, by.x, eyeHeight(by), by.z))
    return;
  takeShelter(state, c, ai, world, nav, by);
  if (ai.squad === undefined) return;
  for (const e of state.entities) {
    const m = e.ai;
    if (e === c || !m || m.squad !== ai.squad || e.health.dead) continue;
    if (hypot(e.x - c.x, e.z - c.z) > NOWHERE.group) continue;
    if (m.awareness === 'alert' && m.seesTarget) continue;
    alarm(m, by, by.x, by.y, by.z);
    takeShelter(state, e, m, world, nav, by);
  }
}

/** One enemy's part of fromNowhere. */
function takeShelter(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  by: Character,
): void {
  const k = ai.skill;
  if (k.enrage || k.charge || k.bold || k.ambush || k.drive || ai.harmless) return;
  if (ai.pinTill !== undefined && state.tick < ai.pinTill) return;
  const d = hypot(by.x - c.x, by.z - c.z);
  const off = Math.min(NOWHERE.fuzzMost, d * NOWHERE.fuzz);
  const fx = by.x + nextRange(state.rng, -off, off);
  const fz = by.z + nextRange(state.rng, -off, off);
  setFocus(ai, fx, by.y, fz);
  ai.seenX = fx;
  ai.seenZ = fz;
  ai.push = false;
  ai.aggro = false;
  ai.rush = 0;
  ai.pinTill = state.tick + Math.round(nextRange(state.rng, NOWHERE.stay[0], NOWHERE.stay[1]) / DT);
  ai.peekX = c.x;
  ai.peekY = c.y;
  ai.peekZ = c.z;
  if (coversLeft <= 0) return;
  coversLeft--;
  if (!findCover(state, c, ai, world, nav, c.x, c.y, c.z, by.x, eyeHeight(by), by.z)) return;
  ai.activity = 'takeCover';
  ai.hasGoal = false;
}

/** Whether it's keeping down after a shot from nowhere (AI-38): until its time, or it sees who. */
function pinned(state: SimState, ai: AiState): boolean {
  if (ai.pinTill === undefined) return false;
  if (state.tick < ai.pinTill && !ai.seesTarget) return true;
  ai.pinTill = undefined;
  return false;
}

/** Says it has lost its target (AI-37), unless a mate still has eyes on it. */
function lostIt(state: SimState, c: Character, ai: AiState): void {
  for (const e of state.entities) {
    const m = e.ai;
    if (e === c || !m || m.squad !== ai.squad || e.health.dead) continue;
    if (m.target === ai.target && m.seesTarget) return;
  }
  say(state, c, ai, 'lostSight');
}

/**
 * Tells its squad something that's true of it now (AI-37): only with a mate alive in
 * earshot to tell, a squad saying one thing at a time and not the same thing over. The
 * client plays the line in its type's voice (`voice.<line>`), where it has one.
 */
function say(state: SimState, c: Character, ai: AiState, line: TalkLine): void {
  if (!TALK.on || c.health.dead || ai.squad === undefined) return;
  let mate = false;
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || m.squad !== ai.squad || e.health.dead) continue;
    const since = (state.tick - (m.saidAt ?? -Infinity)) * DT;
    if (since < TALK.gap || (m.saidLine === line && since < TALK.again)) return;
    if (e !== c && hypot(e.x - c.x, e.z - c.z) <= TALK.earshot) mate = true;
  }
  if (!mate) return;
  ai.saidAt = state.tick;
  ai.saidLine = line;
  state.events.push({ type: 'voice', by: c.id, line });
}

// holdFor's scratch: its way to the steps, as flat x, y, z.
const holdWay: number[] = [];

/**
 * Steps heard from e, d away (AI-29): close and out of sight, it holds for them. The
 * opening is where its way to them passes out of its sight (the door or corner they'd
 * come through); its spot is cover nearby that sees the opening, or where it stands; there
 * it waits aimed ('await'), then creeps in. One of a group; never Jug (bold). Nothing
 * changes when they're in plain view, far off, or a search has to wait a tick.
 */
function holdFor(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  e: Character,
  d: number,
): void {
  if (d > HOLD.near || ai.activity === 'await' || ai.skill.bold || !heldWeapon(c)) return;
  const eye = eyeHeight(c);
  if (clearLine(world, c.x, eye, c.z, e.x, e.y + AI.watchHeight, e.z)) return;
  if (ai.squad !== undefined)
    for (const o of state.entities) {
      const m = o.ai;
      if (o === c || !m || m.squad !== ai.squad || o.health.dead) continue;
      if (m.activity === 'await' && hypot(o.x - c.x, o.z - c.z) < HOLD.group) return;
    }
  if (plansLeft <= 0 || coversLeft <= 0) return;
  const here = nav.nearest(c.x, c.y, c.z);
  const there = nav.nearest(e.x, e.y, e.z);
  if (here < 0 || there < 0 || nav.component[here] !== nav.component[there]) return;
  plansLeft--;
  if (findPath(nav, here, there, holdWay) === 'none') return;
  const n = holdWay.length / 3;
  if (n < 2) return;
  // The last point on its way that it can see from here: past it is where they'd appear.
  let last = 0;
  for (let k = 1; k < n; k++) {
    const i = k * 3;
    if (
      !clearLine(
        world,
        c.x,
        eye,
        c.z,
        holdWay[i]!,
        holdWay[i + 1]! + AI.watchHeight,
        holdWay[i + 2]!,
      )
    )
      break;
    last = k;
  }
  if (last === n - 1) return;
  const o = Math.max(1, last) * 3;
  ai.wayX = holdWay[o]!;
  ai.wayY = holdWay[o + 1]!;
  ai.wayZ = holdWay[o + 2]!;
  coversLeft--;
  ai.leanTo = undefined;
  const found =
    holdSpot(state, c, ai, world, nav, here) ||
    (findCover(state, c, ai, world, nav, c.x, c.y, c.z, e.x, eyeHeight(e), e.z, true) &&
      hypot(ai.coverX - c.x, ai.coverZ - c.z) <= HOLD.radius &&
      hypot(ai.coverX - ai.wayX, ai.coverZ - ai.wayZ) >= HOLD.back);
  if (!found) {
    ai.coverX = c.x;
    ai.coverY = c.y;
    ai.coverZ = c.z;
  }
  ai.activity = 'await';
  ai.investigate = true;
  ai.hasGoal = false;
  ai.timer = nextRange(state.rng, HOLD.wait[0], HOLD.wait[1]);
}

/**
 * A squad member that has just spotted someone shouts (design.md → AI → PMCs → Seeing you):
 * a voice line the client plays. It still fires only after its reaction time. One shout
 * for a squad at a time, so a squad seeing you together calls out once.
 */
function callout(state: SimState, c: Character, ai: AiState, target: Character): void {
  const gap = TACTICS.calloutGap / DT;
  for (const e of state.entities) {
    const m = e.ai;
    if (m && m.squad === ai.squad && !e.health.dead && state.tick - (m.calledAt ?? -Infinity) < gap)
      return;
  }
  ai.calledAt = state.tick;
  state.events.push({ type: 'callout', by: c.id, target: target.id });
}

/**
 * Hearing a player reload or use a med (AI rework session 5; design.md → AI → PMCs →
 * Fighting): every enemy within AI.handSteps (by its hearing), or skill.listen; by its
 * sound, walls or not, as for footsteps. With skill.listen, fighting that player out of
 * sight, it pushes round the corner at it; otherwise it goes to check, or (fighting it)
 * turns to where it heard it. Players' only, like footsteps.
 */
function listenForHands(state: SimState, c: Character, ai: AiState): void {
  const range = ai.skill.listen ?? AI.handSteps * (ai.skill.hearing ?? 1);
  for (const e of state.entities) {
    if (e.ai || e.health.dead || e.admin?.peaceful) continue;
    if (!e.using && !((heldWeapon(e)?.reloading ?? 0) > 0)) continue;
    const d = hypot3(e.x - c.x, e.y - c.y, e.z - c.z);
    if (d > range) continue;
    const fighting = ai.awareness === 'alert' || ai.awareness === 'searching';
    if (fighting && e.id === ai.target && !ai.skill.listen) {
      if (!(ai.awareness === 'alert' && ai.seesTarget)) setFocus(ai, e.x, e.y, e.z);
    } else if (fighting && e.id === ai.target) {
      if (ai.awareness === 'alert' && ai.seesTarget) continue;
      if (ai.awareness !== 'alert') alarm(ai, e, e.x, e.y, e.z);
      setFocus(ai, e.x, e.y, e.z);
      ai.unseen = 0;
      ai.push = true;
      ai.rush = TACTICS.rushTime;
      if (ai.activity !== 'engage') {
        ai.activity = 'engage';
        ai.hasGoal = false;
      }
    } else if (ai.awareness !== 'alert') {
      heardAt(state, c, ai, e, d, true);
    }
  }
}

/** Shots and hits from this tick's events. */
function hearEvents(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): void {
  // The map's hearing scale (AI rework session 1): guns are heard 110–190 m, about all of
  // a small map, so a map can make every noise carry less there. Jug hears further (AI-7).
  const scale = (state.hearingScale ?? 1) * (ai.skill.hearing ?? 1);
  let flinched = false;
  for (const ev of state.events) {
    if (ev.type === 'damage') {
      if (ev.target !== c.id || ev.by === 0 || ev.by === c.id) continue;
      const by = entityById(state, ev.by);
      if (by && !by.health.dead && hostile(c, by) && !by.admin?.peaceful) {
        // A hit wakes a passive enemy (TU-2): from now on it sees as any other does.
        // (cleared, not deleted, so every AI state keeps one shape: fillAiShape)
        (ai as { passive?: unknown }).passive = undefined;
        // Hurt by someone it can't see (asked before it turns to them): Jug's rage (AI-8).
        if (ai.skill.enrage && !ai.rage) hurtUnseen(state, c, ai, world, by, ev.amount);
        const blind = !ai.seesTarget || ai.target !== by.id;
        if (turnsTo(state, c, ai, by)) alarm(ai, by, by.x, by.y, by.z);
        // Still on someone it sees, its aim stays on them, whoever hit it.
        const on = ai.seesTarget ? entityById(state, ai.target) : undefined;
        if (blind) fromNowhere(state, c, ai, world, nav, by);
        ai.hurt = true;
        // One round through an arm and into the body is one hit, and so is a shell's every
        // pellet or a blast's every zone (as the player's aim punch is capped, recoil.ts).
        if (!ev.onward && !flinched) flinch(state, c, ai, on ?? by, !on);
        flinched = true;
        if (ai.skill.stagger && ev.cause === 'shot')
          staggered(ai, ev.zone, ev.amount + ev.absorbed);
        // The hunt is for players (2026-11-08): an AI that shoots it is fought where it is.
        if (ai.skill.relentless && !by.ai && ai.quarry !== by.id) startHunt(ai, by);
      }
      continue;
    }
    // Deaf, or passive until hit (TU-2): only being hurt gets through.
    if ((ai.deaf || ai.passive) && ev.type !== 'death') continue;
    if (ev.type === 'door') {
      // Jug kicking a door in (AI-8): heard like glass breaking, further. An ally's isn't
      // worth checking.
      const d = world.doors[ev.door];
      const by = entityById(state, ev.by);
      if (ev.result === 'kicked' && d && by && hostile(c, by))
        heardExplosion(state, c, ai, world, d.x, d.y + 1, d.z, JUG.kickLoudness * scale, ev.by);
      // A door its squad shut, opened by someone else close by (AI-39): checked like steps.
      else if (
        DOORS.on &&
        d &&
        by &&
        ev.result !== 'closed' &&
        ev.result !== 'locked' &&
        ai.awareness === 'unaware' &&
        by.ai?.squad !== ai.squad &&
        squadState(state, ai.squad)?.shut?.includes(ev.door)
      ) {
        const far = hypot3(d.x - c.x, d.y - c.y, d.z - c.z);
        if (far < DOORS.heard) heardNoise(state, c, ai, d.x, d.y, d.z, far, true);
      }
      continue;
    }
    if (ev.type === 'explosion') {
      heardExplosion(state, c, ai, world, ev.x, ev.y, ev.z, ev.loudness * scale, ev.by);
      continue;
    }
    if (ev.type === 'pain') {
      // A player's blacked stomach groaning (GZ-3): heard as far as sprinting footsteps,
      // walls or not, and placed as they are. Enemies' groans are for players only.
      const by = entityById(state, ev.by);
      if (!by || by.ai || by.health.dead || by.admin?.peaceful) continue;
      const d = hypot3(by.x - c.x, by.y - c.y, by.z - c.z);
      if (d > AI.sprintSteps * (ai.skill.hearing ?? 1)) continue;
      if (ai.awareness !== 'alert') heardAt(state, c, ai, by, d, true);
      else if (by.id === ai.target) setFocus(ai, by.x, by.y, by.z);
      continue;
    }
    if (ev.type === 'glass') {
      // Glass breaking: go and look, as for a blast. An ally's isn't worth it.
      const by = entityById(state, ev.by);
      if (!by || hostile(c, by))
        heardExplosion(state, c, ai, world, ev.x, ev.y, ev.z, ev.loudness * scale, ev.by);
      continue;
    }
    if (ev.type === 'death') {
      // A squad remembers who it killed, to search the body (AI rework session 4).
      if (ev.by === c.id && ev.target !== c.id && ai.squad !== undefined) {
        const sq = squadState(state, ai.squad);
        if (sq && !sq.kills.includes(ev.target)) sq.kills.push(ev.target);
      }
      // A mate's death makes the rest wary (AI-27), of where it fell, and one of them
      // says so (AI-37).
      if (ev.target !== c.id && ai.squad !== undefined) {
        const dead = entityById(state, ev.target);
        if (dead?.ai?.squad === ai.squad) {
          if (reads(ai)) markWary(state, ai, dead.x, dead.z);
          if (hypot(dead.x - c.x, dead.z - c.z) <= TALK.earshot) say(state, c, ai, 'mateDown');
        }
      }
      continue;
    }
    if (ev.type !== 'shot' || ev.by === c.id) continue;
    const by = entityById(state, ev.by);
    if (!by || by.health.dead || by.admin?.peaceful) continue;
    // An ally's shots join it in the fight; a hostile's (a player's, or another
    // faction's: AI rework session 1) are heard as below, a noise to check.
    if (!hostile(c, by)) {
      if (by.ai)
        allyShot(state, c, ai, world, by, ev.fromX, ev.fromY, ev.fromZ, ev.loudness * scale);
      continue;
    }
    const cy = c.y + c.height * 0.6;
    const miss = segmentDistance(
      c.x,
      cy,
      c.z,
      ev.fromX,
      ev.fromY,
      ev.fromZ,
      ev.toX,
      ev.toY,
      ev.toZ,
    );
    const d = hypot3(ev.fromX - c.x, ev.fromY - eyeHeight(c), ev.fromZ - c.z);
    if (miss <= AI.nearMiss) {
      const blind = !ai.seesTarget || ai.target !== by.id;
      if (turnsTo(state, c, ai, by)) alarm(ai, by, by.x, by.y, by.z);
      if (blind) fromNowhere(state, c, ai, world, nav, by);
      continue;
    }
    // A PMC squad fights AI it runs into or sees, but doesn't go looking for their fights
    // (2026-11-08, the user's call: squads walked into scav fights and died there); nor does
    // a boss off its ground (skill.territory).
    // One drawn to gunfire (skill.drawn; HB-4, the Marshal's men) goes to theirs as well.
    if (by.ai && ai.squad !== undefined && !isDrawn(state, ai)) continue;
    if (by.ai && !onGround(ai, ev.fromX, ev.fromZ)) continue;
    if (d > ev.loudness * scale) continue;
    const loud = heardLoudness(world, c, ev.fromX, ev.fromY, ev.fromZ, ev.loudness * scale);
    // A squad on a route (AI rework session 4): alert within 20%, stops and advances within
    // 70%, and further out turns its route that way without stopping.
    const routed = !!squadState(state, ai.squad);
    if (d <= loud * (routed ? ROUTES.alertShot : AI.alertShot)) {
      if (turnsTo(state, c, ai, by, true)) alarm(ai, by, by.x, by.y, by.z);
    } else if (routed && d > loud * ROUTES.advanceShot) {
      if (d <= loud && ai.awareness !== 'alert') headToward(state, c, ai, by.x, by.z, nav);
    } else if (d <= loud && ai.awareness !== 'alert') {
      heardAt(
        state,
        c,
        ai,
        by,
        d,
        // one drawn to gunfire goes to any it hears, however faint
        d <= loud * (routed ? ROUTES.advanceShot : isDrawn(state, ai) ? 1 : AI.investigateShot),
        true,
      );
    }
  }
}

/**
 * Another enemy firing joins it in the fight: alert to its target close by (they call
 * out where it is), and walks over to where the shots came from within half the shot's
 * loudness. Further away it's ignored.
 */
function allyShot(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  ally: Character,
  x: number,
  y: number,
  z: number,
  loudness: number,
): void {
  if (ai.awareness === 'alert' || !ally.ai || ally.ai.target === 0) return;
  const d = hypot3(x - c.x, y - eyeHeight(c), z - c.z);
  if (d > loudness * AI.investigateShot) return;
  const target = entityById(state, ally.ai.target);
  if (!target || target.health.dead || target.admin?.peaceful || !hostile(c, target)) return;
  // An ally's fight with AI off its ground isn't a boss's (skill.territory).
  if (target.ai && !onGround(ai, x, z)) return;
  const loud = heardLoudness(world, c, x, y, z, loudness);
  if (d <= loud * AI.alertShot) alarm(ai, target, target.x, target.y, target.z);
  else if (d <= loud * AI.investigateShot)
    heardNoise(state, c, ai, ally.x, ally.y, ally.z, d, true, true);
}

/**
 * A grenade going off: suspicious of where it went off, not of who threw it (that may be
 * far away), and goes to look if it's within AI.blastReach; further off it only turns that
 * way. Those it hurt are alarmed by the damage instead. A peaceful admin's grenades go
 * unheard.
 */
function heardExplosion(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  x: number,
  y: number,
  z: number,
  loudness: number,
  by: EntityId,
): void {
  const source = entityById(state, by);
  if (ai.awareness === 'alert' || source?.admin?.peaceful) return;
  // A squad doesn't go looking for AI's fights (as for their gunfire), nor a boss off its
  // ground.
  // One drawn to gunfire (skill.drawn) goes to theirs too, unless it's its own side's.
  const drawn = isDrawn(state, ai) && !!source?.ai && source.ai.faction !== ai.faction;
  if (source?.ai && !drawn && (ai.squad !== undefined || !onGround(ai, x, z))) return;
  const d = hypot3(x - c.x, y - eyeHeight(c), z - c.z);
  if (d > loudness) return;
  const loud = heardLoudness(world, c, x, y, z, loudness);
  if (d > loud) return;
  const reach = AI.blastReach * (state.hearingScale ?? 1) * (loud / loudness);
  heardNoise(state, c, ai, x, y, z, d, d <= reach, true);
}

/** A shot's loudness as heard by c: muffled with walls or ground in the way. */
function heardLoudness(
  world: CollisionWorld,
  c: Character,
  x: number,
  y: number,
  z: number,
  loudness: number,
): number {
  return clearLine(world, x, y, z, c.x, eyeHeight(c), c.z, true) ? loudness : loudness * AI.muffled;
}

/** Suspicious of a noise from e, d meters away. */
function heardAt(
  state: SimState,
  c: Character,
  ai: AiState,
  e: Character,
  d: number,
  investigate: boolean,
  loud = false,
): void {
  if (e.admin?.peaceful) return;
  heardNoise(state, c, ai, e.x, e.y, e.z, d, investigate, loud);
}

/**
 * Suspicious of a noise at (x, y, z), d meters away: placed with an error that grows with
 * d. A loud one (gunfire or a blast) is checked by only a few, with care.
 */
function heardNoise(
  state: SimState,
  c: Character,
  ai: AiState,
  x: number,
  y: number,
  z: number,
  d: number,
  investigate: boolean,
  loud = false,
): void {
  const off = Math.min(AI.noiseErrorMax, d * AI.noiseError) * Math.sqrt(nextFloat(state.rng));
  const around = nextFloat(state.rng) * Math.PI * 2;
  const nx = x + dcos(around) * off;
  const nz = z + dsin(around) * off;
  ai.heardX = nx;
  ai.heardZ = nz;
  ai.heardTick = state.tick;
  // A boss leaves its ground only for what's within skill.roam of it (2026-11-08): further
  // off, it turns to look and stays.
  if (investigate && ai.skill.roam !== undefined && !onGround(ai, x, z, ai.skill.roam))
    investigate = false;
  // Already going to check something, a noise not worth going to doesn't turn it that way.
  if (!investigate && responding(ai)) return;
  // A PMC's or boss's squad decides as one and isn't held to the scavs' cap (AI rework
  // session 4); a scav group is, counted as one.
  const capped =
    loud &&
    investigate &&
    ai.awareness !== 'alert' &&
    (ai.squad === undefined || factionOf(c) === 'scav') &&
    !ai.skill.bold &&
    !joinResponders(state, c, nx, nz);
  suspect(c, ai, nx, y, nz, investigate && !capped, loud);
  // Enough are going already: it looks, and stops checking anything else.
  if (capped) ai.investigate = false;
}

/**
 * Whether it's close enough to the loud noise it's going to check, and can see where it
 * was, to stop and watch. Checked on its perception ticks only.
 */
function canWatch(state: SimState, c: Character, ai: AiState, world: CollisionWorld): boolean {
  if ((state.tick + c.id) % AI.perceiveEvery !== 0) return false;
  if (hypot3(ai.focusX - c.x, ai.focusY - c.y, ai.focusZ - c.z) > AI.watchRange) return false;
  return clearLine(world, c.x, eyeHeight(c), c.z, ai.focusX, ai.focusY + AI.watchHeight, ai.focusZ);
}

/** Whether it's suspicious of something and going to check it, or about to. */
function responding(ai: AiState): boolean {
  return (
    ai.awareness === 'suspicious' &&
    ai.investigate &&
    (ai.activity === 'look' ||
      ai.activity === 'investigate' ||
      ai.activity === 'watch' ||
      ai.activity === 'creep' ||
      ai.activity === 'await')
  );
}

/**
 * Whether an enemy is free to be sent to gunfire by the trickle (sim/waves.ts): alive, not
 * fighting, not running from a grenade, and not already going to check something.
 */
export function freeToCheck(c: Character): boolean {
  const ai = c.ai;
  return (
    !!ai &&
    !c.health.dead &&
    !ai.flee &&
    !ai.deaf &&
    !ai.passive &&
    ai.awareness !== 'alert' &&
    !(ai.awareness === 'suspicious' && ai.investigate)
  );
}

/**
 * Sends an enemy to check gunfire at (x, y, z), with care (stopping short to watch), past
 * the responder cap: the trickle to a long fight (sim/waves.ts).
 */
export function checkGunfire(c: Character, x: number, y: number, z: number): void {
  suspect(c, c.ai!, x, y, z, true, true);
}

/**
 * Whether c may go to check a loud noise at (x, z): at most AI.responders of its allies go
 * to the same one, the nearest first. A group counts as one, as far off as its nearest
 * member going. A nearer enemy takes the place of the furthest going, which stays where it
 * is and looks around, with all its group.
 */
function joinResponders(state: SimState, c: Character, x: number, z: number): boolean {
  const squad = c.ai!.squad;
  let count = 0;
  let furthest: Character | null = null;
  let furthestD = -1;
  for (const e of state.entities) {
    if (e === c || !respondsTo(c, e, x, z)) continue;
    const mates = e.ai!.squad;
    // Its own group is going already: it goes along.
    if (mates !== undefined && mates === squad) return true;
    const d = hypot(e.x - x, e.z - z);
    // Counted by the nearest of its group going (the first of two as near).
    if (mates !== undefined && !nearestOfGroup(state, c, e, d, x, z)) continue;
    count++;
    if (d > furthestD) {
      furthestD = d;
      furthest = e;
    }
  }
  if (count < AI.responders) return true;
  if (!furthest || hypot(c.x - x, c.z - z) >= furthestD) return false;
  const out = furthest.ai!.squad;
  if (out === undefined) stayBack(furthest);
  else
    for (const e of state.entities) if (e.ai?.squad === out && respondsTo(c, e, x, z)) stayBack(e);
  return true;
}

/**
 * Whether e, an ally of c's held to the cap (not a PMC's or boss's squad), is going to
 * check a noise at about (x, z).
 */
function respondsTo(c: Character, e: Character, x: number, z: number): boolean {
  return (
    !!e.ai &&
    !e.health.dead &&
    responding(e.ai) &&
    !hostile(c, e) &&
    (e.ai.squad === undefined || factionOf(e) === 'scav') &&
    hypot(e.ai.focusX - x, e.ai.focusZ - z) <= AI.responderRadius
  );
}

/** Whether no one else of e's group going to (x, z) is nearer it than e, d meters off. */
function nearestOfGroup(
  state: SimState,
  c: Character,
  e: Character,
  d: number,
  x: number,
  z: number,
): boolean {
  for (const m of state.entities) {
    if (m === e || m.ai?.squad !== e.ai!.squad || !respondsTo(c, m, x, z)) continue;
    const md = hypot(m.x - x, m.z - z);
    if (md < d || (md === d && m.id < e.id)) return false;
  }
  return true;
}

/** Gives up going to check a noise: it stays where it is and looks around. */
function stayBack(c: Character): void {
  const ai = c.ai!;
  ai.investigate = false;
  if (ai.activity !== 'look') {
    ai.activity = 'scan';
    ai.timer = AI.scanTime;
    ai.lookYaw = c.yaw;
    ai.hasGoal = false;
  }
}

function segmentDistance(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t =
    len2 > 0
      ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / len2))
      : 0;
  return hypot3(ax + abx * t - px, ay + aby * t - py, az + abz * t - pz);
}

// ----------------------------------------------------------------------- awareness changes

function setFocus(ai: AiState, x: number, y: number, z: number): void {
  ai.focusX = x;
  ai.focusY = y;
  ai.focusZ = z;
}

/**
 * Something's off at (x, y, z); cautious for gunfire or a blast. Never lowers an alert.
 * Already on its way to check something, it just goes to the new spot instead.
 */
function suspect(
  c: Character,
  ai: AiState,
  x: number,
  y: number,
  z: number,
  investigate: boolean,
  cautious = false,
): void {
  if (ai.awareness === 'alert') return;
  // Bold (AI-7, Jug): straight there, never stopping short to watch.
  if (ai.skill.bold) cautious = false;
  const was = ai.awareness;
  ai.awareness = 'suspicious';
  ai.loot = null;
  setFocus(ai, x, y, z);
  if (
    investigate &&
    was === 'suspicious' &&
    (ai.activity === 'investigate' ||
      ai.activity === 'watch' ||
      ai.activity === 'creep' ||
      ai.activity === 'await')
  ) {
    if (cautious && ai.activity === 'investigate') ai.cautious = true;
    return;
  }
  // Already stopped to look: it turns to the new spot, and goes when its look is up. Looking
  // afresh each time, steady footsteps or gunfire would hold it there for as long as they last.
  const looking = was === 'suspicious' && ai.activity === 'look';
  ai.investigate = investigate || (was === 'suspicious' && ai.investigate);
  ai.cautious = investigate ? cautious : ai.investigate && !!ai.cautious;
  if (looking) return;
  ai.activity = 'look';
  ai.timer = ai.skill.bold ? JUG.boldLook : AI.lookTime;
  ai.hasGoal = false;
  ai.lookYaw = c.yaw;
}

/**
 * Already fighting, it turns on someone else it can see (a player, 2026-11-08): a new
 * target, seen now, with a fresh reaction and the squad's plan made afresh.
 */
function turnOn(ai: AiState, e: Character): void {
  ai.ambush = null;
  ai.bound = null;
  ai.closeIn = false;
  ai.target = e.id;
  ai.seesTarget = true;
  ai.unseen = 0;
  ai.notice = 1;
  ai.reaction = Math.max(ai.reaction, reactionTo(ai, e));
  ai.aimError = Math.max(ai.aimError, ai.skill.aimError * DEG);
  ai.planned = false;
  ai.push = true;
  ai.burst = 0;
  setFocus(ai, e.x, e.y, e.z);
  ai.seenX = e.x;
  ai.seenY = e.y;
  ai.seenZ = e.z;
  // Out of whatever it was doing about the other one (holding, flanking, cover).
  if (ai.activity !== 'engage' && ai.activity !== 'takeCover' && ai.activity !== 'cover') {
    ai.activity = 'engage';
    ai.hasGoal = false;
  }
}

/**
 * Whether it turns to `by`, who shot at it (or just near it: `near`), from whoever it's
 * fighting. While it can see its target, or did a moment ago (AI.turnAfter), it stays on them, or two people shooting would
 * swing it back and forth with every shot: it turns only on someone shooting at it who is
 * plainly nearer (AI.playerCloser), and on a player from an AI, never the other way.
 */
function turnsTo(state: SimState, c: Character, ai: AiState, by: Character, near = false): boolean {
  if (ai.awareness !== 'alert' || ai.target === by.id) return true;
  if (!ai.seesTarget && ai.unseen >= AI.turnAfter) return true;
  const now = entityById(state, ai.target);
  if (!now || now.health.dead) return true;
  if (near || (by.ai && !now.ai)) return false;
  if (now.ai && !by.ai) return true;
  return hypot(by.x - c.x, by.z - c.z) * AI.playerCloser < hypot(now.x - c.x, now.z - c.z);
}

/** Knows someone is there: alert. */
function alarm(ai: AiState, target: Character, x: number, y: number, z: number): void {
  // Peaceful (an admin cheat): never noticed, even when it shoots.
  if (target.admin?.peaceful) return;
  if (ai.awareness === 'alert' && ai.target !== target.id) {
    // On to someone else mid-fight: not seen yet, and as fresh a sight as any other.
    ai.seesTarget = false;
    ai.reaction = Math.max(ai.reaction, reactionTo(ai, target));
    ai.aimError = Math.max(ai.aimError, ai.skill.aimError * DEG);
    ai.burst = 0;
  }
  if (ai.awareness !== 'alert') {
    ai.hasGoal = false;
    ai.activity = 'engage';
    ai.loot = null;
    ai.hunt = undefined;
    if (ai.squad !== undefined) ai.reroute = true;
    ai.reaction = reactionTo(ai, target);
    ai.aimError = ai.skill.aimError * DEG;
    ai.burst = ai.pause = 0;
    ai.exposed = 0;
    ai.exposeLimit = (AI.expose[0] + AI.expose[1]) / 2;
    ai.hurt = false;
    ai.push = true;
    ai.reachable = true;
    ai.rush = 0;
    ai.planned = false;
    // Not seen yet: closing the gap at a sprint (skill.sprints) until it is.
    ai.aggro = true;
    // Where it knows its target is, as good as seen there.
    ai.seenX = x;
    ai.seenY = y;
    ai.seenZ = z;
  }
  ai.awareness = 'alert';
  ai.target = target.id;
  ai.notice = 1;
  ai.unseen = 0;
  setFocus(ai, x, y, z);
}

/**
 * Searching for its target, or, holding its ground (skill.anchored, MT-12) with the target
 * last known off it, going back to its patrol rather than out after it.
 */
function searchOrReturn(state: SimState, c: Character, ai: AiState): void {
  if (!mayGo(ai, ai.focusX, ai.focusZ)) calmDown(c, ai);
  else startSearch(state, ai);
}

/**
 * Whether it may go after a target at (x, z): anywhere, unless it holds its ground
 * (skill.anchored), then within skill.roam of it (2026-11-11, the user's call: the
 * foreman's crew came out for noise but never pushed you just outside the mill).
 */
function mayGo(ai: AiState, x: number, z: number): boolean {
  return !ai.skill.anchored || onGround(ai, x, z, ai.skill.roam ?? 0);
}

function startSearch(state: SimState, ai: AiState): void {
  ai.awareness = 'searching';
  ai.activity = 'search';
  ai.searchLeft = AI.searchSpots;
  ai.notice = AI.glimpse;
  ai.hasGoal = false;
  // A squad on a route hunts on until it's gone 15–20 s without seeing its target.
  if (squadState(state, ai.squad))
    ai.hunt = Math.max(2, nextRange(state.rng, ROUTES.huntTime[0], ROUTES.huntTime[1]) - ai.unseen);
}

/**
 * Back to normal: unaware, and walking its patrol or guarding. Resuming a patrol picks it
 * up at the nearest point; otherwise it carries on from patrolIndex.
 */
function calmDown(c: Character, ai: AiState, resume = true): void {
  ai.closeIn = false;
  ai.ambush = null;
  ai.bound = null;
  ai.awareness = 'unaware';
  ai.notice = 0;
  ai.target = 0;
  ai.seesTarget = false;
  ai.hasGoal = false;
  ai.replans = 0;
  ai.burst = 0;
  ai.loot = null;
  ai.hunt = undefined;
  ai.rush = 0;
  ai.dash = 0;
  ai.waitTill = undefined;
  ai.looseBack = undefined;
  ai.overlook = false;
  ai.peeked = undefined;
  ai.angle = undefined;
  ai.coverAgain = undefined;
  ai.stance = undefined;
  ai.breaking = undefined;
  ai.first = undefined;
  ai.leanTo = undefined;
  ai.duck = undefined;
  ai.shots = ai.shotsFor = ai.warned = ai.perchX = ai.downTill = undefined;
  ai.pinTill = undefined;
  if (ai.squad !== undefined && (ai.squadSlot ?? 0) > 0) {
    // A squad member keeps its place by the leader (or leads, if the leader's gone).
    ai.activity = 'follow';
    ai.legSet = false;
  } else if (ai.patrol.length > 0) {
    ai.activity = 'patrol';
    ai.legSet = false;
    let best = Infinity;
    for (let i = 0; resume && i < ai.patrol.length / 3; i++) {
      const d = hypot(ai.patrol[i * 3]! - c.x, ai.patrol[i * 3 + 2]! - c.z);
      if (d < best) {
        best = d;
        ai.patrolIndex = i;
      }
    }
  } else {
    ai.activity = 'guard';
    ai.lookYaw = ai.homeYaw;
    ai.timer = AI.guardLook;
  }
}

// ------------------------------------------------------------------------------ behavior

function behave(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): void {
  ai.timer -= DT;
  // A fight is remembered (AI-27): wary from its last moment, of where the threat was.
  if ((ai.awareness === 'alert' || ai.awareness === 'searching') && reads(ai))
    markWary(state, ai, ai.focusX, ai.focusZ);
  if (ai.stagger) ai.stagger = Math.max(0, ai.stagger - DT);
  if (ai.ambushAgain) ai.ambushAgain = Math.max(0, ai.ambushAgain - DT);
  // A push runs out while it's doing something else too (holding a way up, say); engaging
  // counts its own. Left standing it would never throw a grenade (considerThrow).
  if (ai.activity !== 'engage' && ai.rush) ai.rush = Math.max(0, ai.rush - DT);
  let faceYaw = c.yaw;
  let facePitch = 0;
  let turn: number = ai.awareness === 'unaware' ? AI.turnRate : AI.alertTurnRate;
  const climbing = pushUp(state, c, ai);

  if (fleeGrenade(state, c, ai, world, items, nav)) {
    faceYaw = fleeYaw;
    turn = AI.alertTurnRate;
    ai.input.sprint = true;
  } else if (ai.toss && throwing(state, c, ai)) {
    faceYaw = tossYaw;
    facePitch = tossPitch;
    turn = AI.alertTurnRate;
  } else if (ai.rage && raging(state, c, ai, world, items, nav)) {
    faceYaw = aimYaw;
    facePitch = aimPitch;
    turn = AI.alertTurnRate;
  } else if (
    (ai.skill.heals || (ai.skill.nerve && ai.breaking)) &&
    treating(state, c, ai, world, items, nav)
  ) {
    faceYaw = treatYaw;
    turn = AI.alertTurnRate;
  } else if (
    // Calm and stranded up on furniture (2026-11-08): down first, whatever it was doing,
    // since from there nothing looks reachable.
    ai.awareness !== 'alert' &&
    stepOff(state, c, ai, nav, AI.walkPace)
  ) {
    faceYaw = moveYaw;
    ai.hasGoal = false;
  } else
    switch (ai.activity) {
      case 'patrol': {
        if (!ai.legSet) pickLeg(state, ai, nav);
        const wait = ai.patrolWaits[ai.patrolIndex]!;
        const arrive = wait > 0 ? AI.arrive : AI.passBy;
        const r = moveTo(state, c, ai, nav, ai.legX, ai.legY, ai.legZ, AI.walkPace, false, arrive);
        faceYaw = moveYaw;
        if (r === 'moving') {
          sprintAbout(ai, hypot(ai.legX - c.x, ai.legZ - c.z), AI.travelSprint);
          break;
        }
        if (wait > 0) {
          ai.activity = 'wait';
          ai.timer = wait;
          ai.lookYaw = c.yaw;
        } else {
          nextPatrolPoint(ai);
        }
        break;
      }
      case 'wait':
        if (ai.overlook) {
          // Holding a spot over the way it came in (AI-25): to it first, then watching.
          // Right onto the spot: a little off it may not be behind anything.
          if (hypot(ai.coverX - c.x, ai.coverZ - c.z) > (ai.leanTo ? 0.15 : 0.4)) {
            const r = moveTo(
              state,
              c,
              ai,
              nav,
              ai.coverX,
              ai.coverY,
              ai.coverZ,
              AI.walkPace,
              false,
              ai.leanTo ? 0.12 : 0.3,
            );
            if (r === 'moving') {
              faceYaw = moveYaw;
              ai.timer += DT;
              break;
            }
            ai.coverX = c.x;
            ai.coverY = c.y;
            ai.coverZ = c.z;
          }
          faceYaw = yawTo(c, ai.inX!, ai.inZ!) + dsin(ai.timer * 0.7) * 0.35;
          ai.input.aim = true;
          if (ai.leanTo) {
            // At a corner: leaning round it, square to the way in (AI-32b).
            faceYaw = yawTo(c, ai.inX!, ai.inZ!);
            ai.input.lean = ai.leanTo;
            settle(c, ai);
          } else ai.input.crouch = ducks(state, c, ai, world, ai.inX!, ai.inY!, ai.inZ!);
          if (ai.timer <= 0) endStop(state, ai);
          break;
        }
        faceYaw = lookAround(ai);
        if (ai.timer <= 0) {
          // A squad on a route; a boss's with his guards (MT-12) walks his patrol.
          if (ai.squad !== undefined && squadState(state, ai.squad)) {
            // Done watching a choke: on to the next stop.
            endStop(state, ai);
          } else {
            nextPatrolPoint(ai);
            ai.activity = 'patrol';
          }
        }
        break;
      case 'guard':
        // A squad's leader with a route walks it (AI rework session 4); without, it guards.
        if (ai.squad !== undefined && squadState(state, ai.squad)) {
          ai.activity = 'route';
          ai.legSet = false;
          ai.hasGoal = false;
          break;
        }
        if (hypot(ai.homeX - c.x, ai.homeZ - c.z) > 1.5) {
          const r = moveTo(
            state,
            c,
            ai,
            nav,
            ai.homeX,
            ai.homeY,
            ai.homeZ,
            AI.walkPace,
            false,
            AI.arrive,
            ROUTES.greed,
          );
          faceYaw = moveYaw;
          if (r === 'moving') {
            sprintAbout(ai, hypot(ai.homeX - c.x, ai.homeZ - c.z), AI.travelSprint);
            break;
          }
          // As close as it gets (a long way round that runs out of search, or a spot it
          // can't stand on): it guards here, rather than planning the same way every tick
          // (AI rework session 5: one scav on Northpoint cost 5 ms a tick doing that).
          ai.homeX = c.x;
          ai.homeY = c.y;
          ai.homeZ = c.z;
          ai.hasGoal = false;
        }
        faceYaw = ai.lookYaw;
        turn = AI.turnRate / 2;
        if (ai.timer <= 0) {
          ai.lookYaw = ai.homeYaw + nextRange(state.rng, -AI.guardArc, AI.guardArc) * DEG;
          ai.timer = AI.guardLook * nextRange(state.rng, 0.6, 1.4);
        }
        break;
      case 'look':
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        if (ai.timer <= 0 && ai.investigate && tellLeader(state, c, ai)) break;
        if (ai.timer <= 0) {
          // Off its route to check something: back on it at the nearest stop afterwards.
          // A lookout keeps its perch (AI-34): it looks that way, and doesn't go.
          const goes = ai.investigate && !(ai.skill.lookout && LOOKOUT.on);
          if (goes && ai.squad !== undefined) ai.reroute = true;
          ai.activity = goes ? 'investigate' : 'scan';
          ai.timer = AI.calmTime;
          ai.lookYaw = faceYaw;
          ai.hasGoal = false;
        }
        break;
      case 'investigate': {
        if (ai.cautious && canWatch(state, c, ai, world)) {
          ai.activity = 'watch';
          ai.timer = AI.watchTime;
          ai.hasGoal = false;
          faceYaw = yawTo(c, ai.focusX, ai.focusZ);
          ai.input.aim = true;
          break;
        }
        const r = moveTo(state, c, ai, nav, ai.focusX, ai.focusY, ai.focusZ, AI.walkPace);
        faceYaw = moveYaw;
        // Rushing toward gunfire or a blast; footsteps and glimpses are walked up to.
        if (r === 'moving' && ai.cautious)
          sprintAbout(ai, hypot(ai.focusX - c.x, ai.focusZ - c.z), AI.noiseSprint);
        if (r !== 'moving') {
          ai.activity = 'scan';
          ai.timer = AI.scanTime;
          ai.lookYaw = c.yaw;
        }
        break;
      }
      case 'watch': {
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        const across = hypot(ai.focusX - c.x, ai.focusZ - c.z);
        facePitch = datan2(ai.focusY + AI.watchHeight - eyeHeight(c), across);
        ai.input.aim = true;
        reloadIfLow(state, c, items, 1);
        if (ai.timer <= 0) {
          ai.activity = 'creep';
          ai.hasGoal = false;
        }
        break;
      }
      case 'await': {
        // Back to its spot facing the opening, then waiting on it, aimed (AI-29).
        faceYaw = yawTo(c, ai.wayX, ai.wayZ);
        facePitch = datan2(
          ai.wayY + AI.watchHeight - eyeHeight(c),
          hypot(ai.wayX - c.x, ai.wayZ - c.z),
        );
        ai.input.aim = true;
        reloadIfLow(state, c, items, 1);
        if (hypot(ai.coverX - c.x, ai.coverZ - c.z) > (ai.leanTo ? 0.15 : 0.4)) {
          const r = moveTo(
            state,
            c,
            ai,
            nav,
            ai.coverX,
            ai.coverY,
            ai.coverZ,
            AI.walkPace,
            true,
            ai.leanTo ? 0.12 : 0.3,
          );
          // No way there: it holds where it is.
          if (r !== 'moving') {
            ai.coverX = c.x;
            ai.coverY = c.y;
            ai.coverZ = c.z;
            ai.leanTo = undefined;
          }
        } else if (ai.leanTo) {
          // At a corner: leaning round it at the opening (AI-32b).
          ai.input.lean = ai.leanTo;
          settle(c, ai);
        } else ai.input.crouch = ducks(state, c, ai, world, ai.wayX, ai.wayY, ai.wayZ);
        // Nobody came: in after them, aimed.
        if (ai.timer <= 0) {
          ai.activity = 'creep';
          ai.hasGoal = false;
        }
        break;
      }
      case 'creep': {
        const r = moveTo(state, c, ai, nav, ai.focusX, ai.focusY, ai.focusZ, AI.walkPace);
        faceYaw = moveYaw;
        ai.input.aim = true;
        if (r !== 'moving') {
          ai.activity = 'scan';
          ai.timer = AI.scanTime;
          ai.lookYaw = c.yaw;
        }
        break;
      }
      case 'scan':
        faceYaw = lookAround(ai);
        if (ai.timer <= 0) calmDown(c, ai);
        break;
      case 'engage': {
        const target = entityById(state, ai.target);
        if (!target || target.health.dead) {
          calmDown(c, ai);
          break;
        }
        // A scav's nerve (AI-30): badly hurt or the last of its group, it breaks contact.
        if (loseNerve(state, c, ai, world, nav, target)) break;
        // Shot at from nowhere with no cover to go to (AI-38): low where it is, and it
        // fights from down there once it sees who.
        if (ai.pinTill !== undefined && state.tick < ai.pinTill) {
          ai.input.crouch = true;
          if (!ai.seesTarget) {
            faceYaw = yawTo(c, ai.focusX, ai.focusZ);
            reloadIfLow(state, c, items, 1);
            break;
          }
        }
        // A lookout fights from its perch (AI-34).
        if (ai.skill.lookout && LOOKOUT.on && keepWatch(state, c, ai, world, items, nav, target)) {
          faceYaw = aimYaw;
          facePitch = aimPitch;
          break;
        }
        // Heard you reload or heal: pushing at you meanwhile (listenForHands).
        const rushed = (ai.rush ?? 0) > 0;
        if (rushed) ai.rush! -= DT;
        // Or going up the stairs at you (pushUp): the same, but firing on the way up.
        const rushing = rushed || climbing;
        // Jug hunting whoever hit him (AI-7): along the way they went, never searching.
        const hunting = !!ai.quarry && ai.quarry === ai.target && !!ai.trail?.length;
        if (!ai.seesTarget) {
          if (!ai.reachable) {
            if (ai.unseen >= AI.intuition && startHold(state, c, ai, world, nav, target)) break;
          } else if (rushing) {
            // Straight at it: where it heard it, or a grenade Jug charges (AI-8).
          } else if (hunting) {
            followTrail(state, c, ai, world);
          } else if (
            // Set up on the corner it'll come round rather than walk at it (PT-16); with
            // no search left this tick, waiting for the next rather than pushing.
            // No spot for one: working its way to you a corner at a time instead.
            ai.skill.ambush &&
            !ai.closeIn &&
            ai.unseen >= AI.intuition &&
            !ai.ambushAgain &&
            (setAmbush(state, c, ai, world, nav) || !ai.ambushAgain || pushOn(state, c, ai, nav))
          ) {
            break;
          } else if (
            ai.squad !== undefined &&
            !ai.planned &&
            !(ai.skill.drive && ai.fixed) &&
            ai.unseen >= AI.intuition &&
            takePart(state, c, ai, world, nav)
          ) {
            break;
          } else if (reads(ai) && giveUp(state, c, ai)) {
            break;
          } else if (
            // Judging the threat (AI-26), it works its way to you a corner at a time, as the
            // ambushers do, rather than walk at where you went.
            judges(ai) &&
            ai.push &&
            !ai.closeIn &&
            ai.unseen >= AI.intuition &&
            !ai.ambushAgain &&
            pushOn(state, c, ai, nav)
          ) {
            break;
          } else if (
            // Or, holding the angle, it holds it from behind something it can see over.
            judges(ai) &&
            !ai.push &&
            ai.angle === undefined &&
            ai.unseen >= AI.intuition &&
            coversLeft > 0 &&
            (ai.coverAgain ?? 0) <= state.tick
          ) {
            coversLeft--;
            ai.angle = findAngle(state, c, ai, world, nav);
            if (ai.angle) {
              ai.activity = 'takeCover';
              ai.hasGoal = false;
              break;
            }
          } else if (!ai.fixed && ai.unseen >= (ai.push ? AI.loseTrack : AI.holdAngle)) {
            searchOrReturn(state, c, ai);
            break;
          }
        }
        const w = heldWeapon(c);
        if (!w) {
          // Unarmed: faces you and closes in.
          faceYaw = yawTo(c, ai.focusX, ai.focusZ);
          const across = hypot(ai.focusX - c.x, ai.focusZ - c.z);
          facePitch = datan2(ai.focusY + MOVEMENT.standHeight * 0.8 - eyeHeight(c), across);
          if (!ai.seesTarget || across > AI.approachRange)
            moveTo(state, c, ai, nav, ai.focusX, ai.focusY, ai.focusZ, AI.walkPace, true);
          break;
        }
        if (climbing && ai.seesTarget) {
          // On up, firing as it goes, rather than standing off at its gun's range.
          const r = moveTo(state, c, ai, nav, target.x, target.y, target.z, AI.walkPace, true);
          if (r !== 'moving') ai.climb = ai.below = 0;
          const wx = wishX;
          const wz = wishZ;
          fight(state, c, ai, world, items, nav, target, true);
          wishX = wx;
          wishZ = wz;
        } else {
          if (climbing) ai.push = true;
          // A target that isn't a threat to it (AI-26) is shot from where it stands.
          // Out on a leaning peek (AI-31): staying leaned and still while it sees its target.
          const leaning = !!ai.leanTo && !!ai.peeked && ai.seesTarget;
          if (leaning) ai.input.lean = ai.leanTo!;
          else if (ai.unseen >= AI.intuition) ai.leanTo = undefined;
          const stand =
            leaning || (judges(ai) && ai.seesTarget && !ai.hurt && !threatens(target, c));
          fight(state, c, ai, world, items, nav, target, false, stand);
        }
        faceYaw = aimYaw;
        facePitch = aimPitch;
        // Charging (AI-7, Jug) sprints after you out of sight, like a rush, unless it knows
        // you're behind cover it can put rounds into: then it walks in firing (AI-8).
        const charging = !!ai.skill.charge && !rushing;
        const pinning = charging && pinDown(state, c, ai, world, items, target);
        if (pinning) {
          faceYaw = aimYaw;
          facePitch = aimPitch;
        }
        quarryPoint(ai, target, hunting);
        // Closing the gap when first alerted without seeing it (skill.sprints, 2026-11-08).
        const aggro = !!ai.skill.sprints && !!ai.aggro;
        if (
          (rushing || charging || aggro) &&
          !pinning &&
          !ai.seesTarget &&
          !c.slide &&
          (wishX !== 0 || wishZ !== 0) &&
          hypot(quarryX - c.x, quarryZ - c.z) >
            (charging ? JUG.chargeSprint : rushing ? TACTICS.rushSprint : TACTICS.sprintFrom)
        ) {
          // Sprinting round the corner, slowing to come round it aimed.
          faceYaw = moveYaw;
          facePitch = 0;
          ai.input.sprint = true;
        }
        if (ai.skill.slide && !pinning) {
          const s = slideIn(state, c, ai, world, nav);
          if (s === 'sprint') {
            faceYaw = datan2(-wishX, -wishZ);
            facePitch = 0;
          } else if (c.slide && !ai.seesTarget) {
            // Coming round the corner low, facing where it's after.
            faceYaw = yawTo(c, quarryX, quarryZ);
          }
        }
        if (!ai.seesTarget) break;
        ai.exposed += DT;
        // Who saw whom first (AI-27): set the first tick it has its target in sight.
        ai.first ??= !threatens(target, c);
        // Not hiding while you reload: that's the moment to push. Jug never hides (AI-7).
        // How long in the open: its own time, or judging the threat (AI-26), none from one
        // with a gun on it (a peek's worth, out on a peek) and any amount from one without.
        const judged = judges(ai);
        const threat = judged && threatens(target, c);
        const limit = !judged
          ? nervy(ai) && threatens(target, c) && !stubborn(ai)
            ? ai.exposeLimit * NERVE.threat
            : ai.exposeLimit
          : !threat
            ? Infinity
            : ai.peeked
              ? ai.exposeLimit
              : 0;
        const wantCover =
          !rushing &&
          !ai.skill.charge &&
          !(ai.skill.sprintToCover && hypot(target.x - c.x, target.z - c.z) < TACTICS.closeFight) &&
          (ai.hurt || ai.exposed >= limit || (w.mag === 0 && ai.exposed > 0.5)) &&
          (!judged || (ai.coverAgain ?? 0) <= state.tick);
        if (!wantCover || coversLeft <= 0) break;
        coversLeft--;
        // Hit on a peek: not from that cover again for a while.
        if (judged && ai.peeked && ai.hurt) {
          burn(state, ai);
        }
        ai.hurt = false;
        // Out of its gun's range of a threat, the cover is looked for nearer to it: closing
        // from cover to cover, not across the open.
        let fromX = c.x;
        let fromZ = c.z;
        const gap = hypot(target.x - c.x, target.z - c.z);
        const off = reads(ai) && worn(state, c, items);
        if (off && gap > 0) {
          // Worn (AI-27): back from it, to stay until it has seen to itself.
          if (!ai.breaking) say(state, c, ai, 'fallingBack');
          ai.breaking = true;
          ai.stance = 'hold';
          ai.stanceTick = state.tick;
          fromX -= ((target.x - c.x) / gap) * READ.backStep;
          fromZ -= ((target.z - c.z) / gap) * READ.backStep;
          coverFrom = gap + READ.backMin;
        } else if (
          threat &&
          gap >
            Math.min(
              statAt('range', weaponDef(items, w.item).stats.range) * AI.engageRange,
              AI.maxEngage,
            )
        ) {
          fromX += ((target.x - c.x) / gap) * CONTACT.boundStep;
          fromZ += ((target.z - c.z) / gap) * CONTACT.boundStep;
        }
        const found = findCover(
          state,
          c,
          ai,
          world,
          nav,
          fromX,
          c.y,
          fromZ,
          target.x,
          eyeHeight(target),
          target.z,
        );
        coverFrom = 0;
        if (found) {
          ai.activity = 'takeCover';
          ai.hasGoal = false;
          ai.peekX = c.x;
          ai.peekY = c.y;
          ai.peekZ = c.z;
        } else {
          ai.exposed = 0;
          // None about: fighting where it is for a moment, then another look, the cover it
          // was hit at counting again.
          if (judged) {
            ai.coverAgain = state.tick + Math.round(CONTACT.again / DT);
            ai.burnTill = undefined;
          }
        }
        break;
      }
      case 'takeCover': {
        const target = entityById(state, ai.target);
        const sees =
          ai.seesTarget && !!target && !target.health.dead && !!heldWeapon(c) && !c.using;
        // A PMC turns to fight a target that has come close rather than show it its back.
        if (
          sees &&
          ai.skill.sprintToCover &&
          hypot(target!.x - c.x, target!.z - c.z) < TACTICS.closeFight
        ) {
          backToFight(state, ai);
          break;
        }
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        // Topping up on the way only out of sight: a reload stops it firing.
        if (!sees) reloadIfLow(state, c, items, 1);
        // A PMC sprints there (AI rework session 5), turning to face you for the last of it;
        // seeing its target, it walks there firing instead (2026-11-08).
        const sprint =
          !!ai.skill.sprintToCover && !sees && hypot(ai.coverX - c.x, ai.coverZ - c.z) > 2;
        // Right onto the spot: a little off it may not be hidden.
        const r = moveTo(
          state,
          c,
          ai,
          nav,
          ai.coverX,
          ai.coverY,
          ai.coverZ,
          AI.walkPace,
          !sprint,
          // A corner to lean at is a spot a step wide: off it, it stands in view (AI-31).
          ai.leanTo ? 0.12 : 0.3,
        );
        if (sprint && r === 'moving') {
          faceYaw = moveYaw;
          ai.input.sprint = true;
        }
        if (sees && r === 'moving') {
          // Firing at it as it goes (fight only aims and fires: the move is moveTo's).
          const wx = wishX;
          const wz = wishZ;
          fight(state, c, ai, world, items, nav, target!, true);
          wishX = wx;
          wishZ = wz;
          faceYaw = aimYaw;
          facePitch = aimPitch;
        }
        if (r === 'failed') {
          backToFight(state, ai);
        } else if (r === 'arrived') {
          ai.activity = 'cover';
          const [min, max] = ai.skill.coverTime ?? AI.coverTime;
          ai.timer = nextRange(state.rng, min, max);
          ai.exposed = 0;
          // Hit on the way, not here: it says nothing about this cover.
          ai.hurt = false;
        }
        break;
      }
      case 'cover':
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        // Shot at from nowhere (AI-38): down behind it until it looks out.
        if (pinned(state, ai)) {
          ai.input.crouch = true;
          reloadIfLow(state, c, items, 1);
          break;
        }
        if (ai.angle && !ai.hurt) {
          // Holding the angle (AI-26): up over its cover, aimed at where it last saw its
          // target, until that shows or has plainly gone.
          const sx = ai.seenX ?? ai.focusX;
          const sz = ai.seenZ ?? ai.focusZ;
          faceYaw = yawTo(c, sx, sz);
          facePitch = datan2(
            (ai.seenY ?? ai.focusY) + AI.watchHeight - eyeHeight(c),
            hypot(sx - c.x, sz - c.z),
          );
          ai.input.aim = true;
          // At a wall's corner the angle is held leaning out (AI-31); what shows gets a
          // peek's worth of fire from there.
          if (ai.leanTo) {
            ai.input.lean = ai.leanTo;
            settle(c, ai);
          }
          reloadIfLow(state, c, items, 1);
          if (ai.seesTarget) backToFight(state, ai, !!ai.leanTo);
          else if (!ai.fixed && ai.unseen >= AI.holdAngle) searchOrReturn(state, c, ai);
          break;
        }
        // Hit holding it: down behind it, as any cover.
        ai.angle = undefined;
        ai.input.crouch = ai.coverLow;
        reloadIfLow(state, c, items, 1);
        // Time in cover. Once it has crouched and looked again, still seeing its target
        // means it's seen from somewhere else: this cover is no good.
        ai.exposed += DT;
        if (ai.seesTarget && ai.exposed > AI.settleInCover) {
          ai.breaking = undefined;
          // Not that one again for a while, or it would go straight back to it, over and
          // over in plain view.
          burn(state, ai);
          backToFight(state, ai);
        } else if (
          ai.breaking &&
          (pickMed(c, items, bandageOnly(ai)) || (ai.hideTill ?? 0) > state.tick)
        ) {
          // Broken off (AI-27, AI-30): staying behind it until it has seen to itself
          // (treating), a scav for its while in hiding too.
        } else if (ai.breaking && ai.skill.nerve && !ai.skill.contact) {
          // A scav that hid (AI-30) doesn't go back in after it: back to its ground, wary.
          markWary(state, ai, ai.focusX, ai.focusZ);
          calmDown(c, ai);
        } else if (ai.timer <= 0 && !heldWeapon(c)?.reloading) {
          ai.breaking = undefined;
          // Only a hit from here on sends it back in.
          ai.hurt = false;
          ai.activity = 'peek';
          ai.hasGoal = false;
          // Out the nearest side that sees (AI-26), not back to where it left.
          ai.leanTo = undefined;
          if (judges(ai) && !ai.coverLow) peekSpot(state, c, ai, world, nav);
          ai.timer =
            AI.peekTime + hypot(ai.peekX - c.x, ai.peekZ - c.z) / (MOVEMENT.walkSpeed * 0.8);
        }
        break;
      case 'peek': {
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        // Stands up over low cover, or steps back out to where it was fighting from.
        // Judging the threat (AI-26), right onto the spot it picked: short of it sees nothing.
        const out =
          ai.coverLow ||
          (judges(ai)
            ? hypot(ai.peekX - c.x, ai.peekZ - c.z) < 0.35
            : near(c, ai.peekX, ai.peekY, ai.peekZ)) ||
          moveTo(
            state,
            c,
            ai,
            nav,
            ai.peekX,
            ai.peekY,
            ai.peekZ,
            AI.walkPace,
            true,
            judges(ai) ? 0.3 : AI.arrive,
          ) !== 'moving';
        // There: leaning out, where that's what sees (AI-31).
        if (out && ai.leanTo) ai.input.lean = ai.leanTo;
        if (ai.seesTarget || (out && ai.timer <= 0)) backToFight(state, ai, judges(ai));
        break;
      }
      case 'suppress':
        if (ai.seesTarget) backToFight(state, ai);
        else if (pinnedFlank(state, c, ai, world, nav)) break;
        // An ambusher holding (PT-16): onto a corner as soon as it finds one.
        else if (ai.skill.ambush && !ai.ambushAgain && setAmbush(state, c, ai, world, nav)) break;
        else if (ai.timer <= 0 || !heldWeapon(c)) searchOrReturn(state, c, ai);
        else if (ai.vantage) {
          // Moving to where its rounds will reach, aimed at where it lost its target.
          const v = ai.vantage;
          const r = moveTo(state, c, ai, nav, v.x, v.y, v.z, AI.walkPace, true, 0.4);
          faceYaw = yawTo(c, ai.focusX, ai.focusZ);
          facePitch = datan2(
            ai.focusY + MOVEMENT.standHeight * 0.6 - eyeHeight(c),
            hypot(ai.focusX - c.x, ai.focusZ - c.z),
          );
          ai.input.aim = true;
          if (r !== 'moving') {
            ai.vantage = null;
            ai.blocked = 0;
            ai.hasGoal = false;
          }
        } else {
          const lands = suppress(state, c, ai, world, items);
          faceYaw = aimYaw;
          facePitch = aimPitch;
          ai.blocked = lands ? 0 : (ai.blocked ?? 0) + DT;
          if (ai.blocked >= TACTICS.repositionAfter && coversLeft > 0) {
            coversLeft--;
            ai.blocked = 0;
            if (findVantage(state, c, ai, world, nav)) ai.hasGoal = false;
          }
        }
        break;
      case 'flank': {
        if (ai.seesTarget) {
          backToFight(state, ai);
          break;
        }
        // Right onto the spot: a little off, round a corner, it may not see.
        const off = hypot(ai.coverX - c.x, ai.coverZ - c.z);
        if (off > TACTICS.flankArrive) {
          const far = off > TACTICS.sprintFrom;
          const r = moveTo(
            state,
            c,
            ai,
            nav,
            ai.coverX,
            ai.coverY,
            ai.coverZ,
            AI.walkPace,
            !far,
            TACTICS.flankArrive * 0.75,
            1,
            flankAvoid(state, ai),
          );
          if (r === 'failed' || ai.timer <= 0) {
            searchOrReturn(state, c, ai);
            break;
          }
          if (r === 'moving') {
            // Running wide, then coming up on it aimed.
            if (far) {
              faceYaw = moveYaw;
              ai.input.sprint = true;
            } else {
              faceYaw = yawTo(c, ai.focusX, ai.focusZ);
              ai.input.aim = true;
            }
            break;
          }
          // There, or as close as it gets: watches from here.
          ai.coverX = c.x;
          ai.coverY = c.y;
          ai.coverZ = c.z;
          ai.timer = TACTICS.flankWatch;
        }
        faceYaw = yawTo(c, ai.focusX, ai.focusZ);
        const across = hypot(ai.focusX - c.x, ai.focusZ - c.z);
        facePitch = datan2(ai.focusY + 1.2 - eyeHeight(c), across);
        ai.input.aim = true;
        reloadIfLow(state, c, items, 1);
        if (ai.timer <= 0) searchOrReturn(state, c, ai);
        break;
      }
      case 'ambush': {
        const target = entityById(state, ai.target);
        const a = ai.ambush;
        if (!target || target.health.dead) {
          ai.ambush = null;
          calmDown(c, ai);
          break;
        }
        if (ai.seesTarget || !a) {
          backToFight(state, ai);
          break;
        }
        // Time's up, or a fix puts its target well off where it planned from: planned
        // again, keeping its spot if you'd still come round the same corner. Time's up
        // with its target gone from its ground: searching (or back to its patrol).
        const drift = hypot(ai.focusX - a.fx, ai.focusZ - a.fz) > AMBUSH.drift;
        if (ai.timer <= 0 && !drift && !ai.fixed) {
          ai.ambush = null;
          searchOrReturn(state, c, ai);
          break;
        }
        // Held long enough with its target still aboard and unseen: it goes to it, corner
        // by corner, unless the fight is going against it.
        if (ai.timer <= 0 && !drift && !fallingBack(state, c, ai, a.crew)) {
          if (startBound(state, c, ai, nav)) break;
          if (!ai.ambushAgain) break; // no search left this tick
        }
        if (ai.timer <= 0 || drift) {
          ai.ambushAgain = 0;
          if (setAmbush(state, c, ai, world, nav)) {
            const b = ai.ambush!;
            if (hypot(b.px - a.px, b.pz - a.pz) < AMBUSH.sameCorner)
              ai.ambush = { ...a, fx: b.fx, fz: b.fz, crew: b.crew };
          } else if (ai.ambushAgain) {
            // No better one found: it keeps this one a while longer.
            ai.ambushAgain = 0;
            ai.timer = AMBUSH.hold / 2;
            a.fx = ai.focusX;
            a.fz = ai.focusZ;
          }
          // Else no search left this tick: on as it was, planning again next tick.
        }
        const now = ai.ambush!;
        const across = hypot(now.px - c.x, now.pz - c.z);
        faceYaw = yawTo(c, now.px, now.pz);
        facePitch = datan2(now.py + AI.watchHeight - eyeHeight(c), across);
        if (!now.set) {
          // Out of its target's sight: sprints there, then comes up on it aimed.
          // Sprinting only to a spot no nearer its target than it is: never a run at you.
          const off = hypot(now.x - c.x, now.z - c.z);
          const toward =
            hypot(now.x - ai.focusX, now.z - ai.focusZ) < hypot(c.x - ai.focusX, c.z - ai.focusZ);
          const far = off > TACTICS.sprintFrom && !toward;
          const r = moveTo(state, c, ai, nav, now.x, now.y, now.z, AI.walkPace, !far, 0.4);
          if (r === 'moving') {
            if (far) {
              faceYaw = moveYaw;
              facePitch = 0;
              ai.input.sprint = true;
            } else ai.input.aim = true;
            break;
          }
          if (r === 'failed') {
            ai.ambush = null;
            ai.ambushAgain = AMBUSH.retry;
            backToFight(state, ai);
            break;
          }
          now.set = true;
          ai.hasGoal = false;
        }
        ai.input.aim = true;
        reloadIfLow(state, c, items, 1);
        break;
      }
      case 'advance': {
        const target = entityById(state, ai.target);
        const b = ai.bound;
        if (!target || target.health.dead) {
          ai.bound = null;
          calmDown(c, ai);
          break;
        }
        if (ai.seesTarget || !b) {
          ai.bound = null;
          backToFight(state, ai);
          break;
        }
        // Aimed down the stretch it's working toward, walking: never a run at you.
        faceYaw = yawTo(c, b.lx, b.lz);
        facePitch = datan2(b.ly + AI.watchHeight - eyeHeight(c), hypot(b.lx - c.x, b.lz - c.z));
        ai.input.aim = true;
        if (!b.set) {
          const r = moveTo(state, c, ai, nav, b.x, b.y, b.z, AI.walkPace, true, 0.5);
          if (r === 'moving') break;
          if (r === 'failed') {
            ai.bound = null;
            backToFight(state, ai);
            break;
          }
          b.set = true;
          ai.hasGoal = false;
          ai.timer = nextRange(state.rng, AMBUSH.boundHold[0], AMBUSH.boundHold[1]);
          break;
        }
        reloadIfLow(state, c, items, 1);
        if (ai.timer > 0) break;
        // Lost a man or badly hurt on the way: back to an ambush, further back.
        if (ai.skill.ambush && fallingBack(state, c, ai, b.crew)) {
          ai.bound = null;
          ai.ambushAgain = 0;
          if (!setAmbush(state, c, ai, world, nav)) backToFight(state, ai);
          break;
        }
        // Gone from its ground: searching (or back to its patrol). Else the next bound.
        if (!ai.fixed && ai.unseen > AI.loseTrack) {
          ai.bound = null;
          searchOrReturn(state, c, ai);
          break;
        }
        if (!pushOn(state, c, ai, nav)) backToFight(state, ai);
        break;
      }
      case 'hold': {
        if (ai.seesTarget || ai.reachable) {
          backToFight(state, ai);
          break;
        }
        if (!near(c, ai.coverX, ai.coverY, ai.coverZ)) {
          const r = moveTo(state, c, ai, nav, ai.coverX, ai.coverY, ai.coverZ, AI.walkPace);
          ai.timer = AI.holdTime;
          if (r === 'moving') {
            faceYaw = moveYaw;
            break;
          }
          // There, or as close as it gets: hold here.
          ai.coverX = c.x;
          ai.coverY = c.y;
          ai.coverZ = c.z;
        }
        // Watching the way up, ready.
        faceYaw = yawTo(c, ai.wayX, ai.wayZ);
        const across = hypot(ai.wayX - c.x, ai.wayZ - c.z);
        facePitch = datan2(ai.wayY + 1 - eyeHeight(c), across);
        ai.input.aim = true;
        reloadIfLow(state, c, items, 1);
        if (
          ai.timer <= 0 &&
          randomSpotNear(state, c, nav, ai.wayX, ai.wayY, ai.wayZ, AI.loiterRadius)
        ) {
          ai.activity = 'loiter';
          ai.hasGoal = false;
          ai.coverX = spotX;
          ai.coverY = spotY;
          ai.coverZ = spotZ;
        }
        break;
      }
      case 'loiter': {
        if (ai.seesTarget || ai.reachable) {
          backToFight(state, ai);
          break;
        }
        const r = moveTo(state, c, ai, nav, ai.coverX, ai.coverY, ai.coverZ, AI.walkPace);
        faceYaw = moveYaw;
        if (r !== 'moving') {
          ai.activity = 'hold';
          ai.coverX = c.x;
          ai.coverY = c.y;
          ai.coverZ = c.z;
          ai.hasGoal = false;
          // Watching from here a while, not straight on to the next spot.
          ai.timer = AI.holdTime;
        }
        break;
      }
      case 'search': {
        if (ai.hunt !== undefined && (ai.hunt -= DT) <= 0) {
          calmDown(c, ai);
          break;
        }
        const r = moveTo(state, c, ai, nav, ai.focusX, ai.focusY, ai.focusZ, AI.walkPace);
        faceYaw = moveYaw;
        if (r !== 'moving') {
          ai.activity = 'searchScan';
          ai.timer = AI.searchScan;
          ai.lookYaw = c.yaw;
        }
        break;
      }
      case 'searchScan': {
        faceYaw = lookAround(ai);
        // A squad hunting goes on checking spots until its hunt runs out.
        const hunting = ai.hunt !== undefined && (ai.hunt -= DT) > 0;
        if (ai.hunt !== undefined && !hunting) {
          calmDown(c, ai);
          break;
        }
        if (ai.timer > 0) break;
        if ((!hunting && ai.searchLeft-- <= 0) || !pickSearchSpot(state, c, ai, nav)) {
          calmDown(c, ai);
        } else {
          ai.activity = 'search';
          ai.hasGoal = false;
        }
        break;
      }
      case 'follow': {
        const leader = squadLeader(state, c);
        if (!leader || leader === c) {
          leadSquad(c, ai);
          break;
        }
        // The leader searching a loot spot, or leaving: it helps, or goes too (AI-4).
        if (joinLeader(state, c, ai, leader, nav)) break;
        // A squad on a route keeps loose (AI-24).
        const loose = squadState(state, ai.squad) !== undefined;
        const perceives = (state.tick + c.id) % AI.perceiveEvery === 0;
        if (loose && (perceives || ai.ahead === undefined)) {
          const node = nav.nearest(c.x, c.y, c.z);
          ai.ahead =
            node >= 0 && nav.clearance[node]! >= TRAVEL.open / nav.cellSize ? AHEAD_OPEN : 0;
        }
        const onOpen = loose && (ai.ahead! & AHEAD_OPEN) !== 0;
        const l = leader.ai!;
        // Its leader searching: the last of the squad keeps watch on the way in (AI-25).
        if (
          loose &&
          l.activity === 'loot' &&
          hypot(leader.x - c.x, leader.z - c.z) < SQUAD.regroup + 3 &&
          followRank(state, c, ai) === followers(state, ai)
        ) {
          // First it shuts the door they came in by (AI-39).
          const sq = squadState(state, ai.squad)!;
          if (shutBehind(state, c, ai, world, nav, l, sq)) {
            faceYaw = moveYaw;
            ai.legSet = false;
            break;
          }
          ai.hasGoal = false;
          ai.legSet = false;
          const out =
            l.inStop !== undefined && l.inX !== undefined
              ? yawTo(c, l.inX, l.inZ!)
              : yawTo(c, leader.x, leader.z) + Math.PI;
          faceYaw = out + dsin(state.tick * DT * 0.8) * 0.9;
          break;
        }
        // Its leader running a crossing: it stays back and watches it over, then goes.
        if (
          loose &&
          !onOpen &&
          (l.dash ?? 0) > 0 &&
          state.tick >= (l.haltTill ?? 0) &&
          hypot(leader.x - c.x, leader.z - c.z) < SQUAD.boundMax
        ) {
          ai.hasGoal = false;
          ai.legSet = false;
          faceYaw = yawTo(c, leader.x, leader.z);
          break;
        }
        // Where to stand, checked on its perception ticks (a few rays).
        if (!ai.legSet || perceives) followSpot(state, c, ai, world, leader);
        const d = hypot(ai.legX - c.x, ai.legZ - c.z);
        if (ai.hasGoal || d > (loose ? SQUAD.looseSlack : SQUAD.slack)) {
          // Walking back to its place, sprinting to catch up when well behind.
          const r = moveTo(
            state,
            c,
            ai,
            nav,
            ai.legX,
            ai.legY,
            ai.legZ,
            AI.walkPace,
            false,
            loose ? SQUAD.looseArrive : SQUAD.arrive,
            ROUTES.greed,
          );
          if (r === 'moving') {
            faceYaw = moveYaw;
            if (!loose) {
              sprintFar(ai, d, SQUAD.catchUp);
              break;
            }
            // Open ground is run; the rest walked, watching its side, unless well behind.
            sprintFar(ai, d, onOpen ? SQUAD.runFrom : SQUAD.looseCatchUp);
            if (!ai.input.sprint) {
              const sector = angleDiff(ai.followYaw ?? moveYaw, ai.lookYaw);
              faceYaw += glanceOff(state, c, ai, world, sector);
            }
            break;
          }
          // As close as it gets (or no way there): here will do until the leader moves on,
          // rather than planning the same way again every tick.
          ai.hasGoal = false;
          ai.legX = c.x;
          ai.legY = c.y;
          ai.legZ = c.z;
        }
        // In place: watching its own side.
        faceYaw = ai.lookYaw;
        turn = AI.turnRate / 2;
        break;
      }
      case 'route': {
        const sq = squadState(state, ai.squad);
        if (!sq) {
          ai.activity = 'guard';
          break;
        }
        faceYaw = walkRoute(state, c, ai, world, nav, sq);
        break;
      }
      case 'loot':
        faceYaw = lootStep(state, c, ai, world, items, nav);
        break;
      case 'scavenge':
        faceYaw = scavengeStep(state, c, ai, items, nav);
        break;
      case 'extract': {
        const sq = squadState(state, ai.squad);
        if (!sq) {
          calmDown(c, ai);
          break;
        }
        if (!ai.legSet) {
          const spot = extractSpot(state, world, sq);
          ai.legX = spot?.[0] ?? sq.exX;
          ai.legY = spot?.[1] ?? sq.exY;
          ai.legZ = spot?.[2] ?? sq.exZ;
          ai.legSet = true;
          ai.hasGoal = false;
          ai.lookYaw = c.yaw;
        }
        if (ai.hasGoal || !near(c, ai.legX, ai.legY, ai.legZ)) {
          const r = moveTo(
            state,
            c,
            ai,
            nav,
            ai.legX,
            ai.legY,
            ai.legZ,
            AI.walkPace,
            false,
            0.4,
            ROUTES.greed,
          );
          if (r === 'moving') {
            faceYaw = moveYaw;
            sprintOpen(ai);
            sprintRoute(state, ai, sq, hypot(ai.legX - c.x, ai.legZ - c.z));
            break;
          }
          if (!inExtraction(state, c, sq)) {
            // Got only part way: the leader walks there as on its route (round by another
            // stop if need be), the rest follow.
            if (squadLeader(state, c) === c) {
              ai.activity = 'route';
              ai.legSet = false;
            } else calmDown(c, ai);
            break;
          }
          ai.legX = c.x;
          ai.legY = c.y;
          ai.legZ = c.z;
        }
        // Standing in it (squads.ts updateSquads counts it down), watching about.
        faceYaw = lookAround(ai);
        turn = AI.turnRate / 2;
        break;
      }
    }

  const input = ai.input;
  slowForBlind(state, c, ai, world);
  if (ai.skill.erratic) quirks(state, ai);
  // Staggered by a heavy round (AI-8): no firing, sprinting or sliding, and slowed.
  if ((ai.stagger ?? 0) > 0) {
    input.fire = input.sprint = input.slide = false;
    wishX *= JUG.staggerPace;
    wishZ *= JUG.staggerPace;
  }
  if (ai.skill.smash && ai.awareness === 'alert' && (state.tick + c.id) % AI.perceiveEvery === 0)
    smashGlass(state, c, ai, world);
  input.yaw = turnToward(c.yaw, faceYaw, turn * DT);
  input.pitch = c.pitch + Math.max(-turn * DT, Math.min(turn * DT, facePitch - c.pitch));
  // The stick is relative to where it faces; moveTo left a world direction in wishX, Z.
  const sy = dsin(input.yaw);
  const cy = dcos(input.yaw);
  input.moveX = cy * wishX - sy * wishZ;
  input.moveY = -(sy * wishX + cy * wishZ);
  wishX = wishZ = 0;
}

/**
 * An erratic enemy's quirks (AI rework session 2, scavs; design.md → AI → Scavs): now and
 * then, while walking about, it stops dead (never sneaking about crouched); while fighting it drops into a crouch. Changes this tick's wish and stance only, so
 * whatever it was doing carries on afterwards.
 */
function quirks(state: SimState, ai: AiState): void {
  const a = ai.activity;
  const fighting = a === 'engage';
  const walking = a === 'patrol' || a === 'investigate' || a === 'search' || a === 'loiter';
  if (ai.flee || (!walking && !fighting)) {
    ai.quirk = null;
    return;
  }
  const moving = wishX !== 0 || wishZ !== 0;
  const every = AI.quirkEvery / ai.skill.erratic!;
  if (ai.quirk) {
    ai.quirkTime = (ai.quirkTime ?? 0) - DT;
    // Fighting crouches only, and a crouch ends with the fight (no crouch-walking off);
    // a walking quirk ends when the walk does.
    if (ai.quirkTime <= 0 || fighting !== (ai.quirk === 'crouch') || (!fighting && !moving))
      ai.quirk = null;
  }
  if (!ai.quirk) {
    ai.quirkNext = (ai.quirkNext ?? every * nextRange(state.rng, 0.5, 1.5)) - DT;
    if (ai.quirkNext > 0 || (!moving && !fighting)) return;
    ai.quirkNext = every * nextRange(state.rng, 0.5, 1.5);
    const [quirk, range] = fighting
      ? (['crouch', AI.quirkCrouch] as const)
      : (['stop', AI.quirkStop] as const);
    ai.quirk = quirk;
    ai.quirkTime = nextRange(state.rng, range[0], range[1]);
  }
  if (ai.quirk === 'stop') {
    wishX = wishZ = 0;
    // Standing still on purpose isn't being stuck.
    ai.stuck = 0;
  } else if (ai.quirk === 'crouch') {
    ai.input.crouch = true;
  }
}

// --------------------------------------------------------------------------- healing

// Where treating wants it to face.
let treatYaw = 0;

/**
 * Treating itself (skill.heals; design.md → AI → PMCs → Healing): keeps still, crouched,
 * while a med is in use, facing where its target was. Starts one on its perception ticks
 * when it needs one and carries it: calm, at once; fighting, only once its target has been
 * out of sight HEAL.unseen, first going to cover nearby (AI.coverRadius) if there is any,
 * else where it stands. Never while it sees its target: it fights, and firing stops the
 * med. Returns whether it's about it (what it was doing waits).
 */
function treating(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): boolean {
  const alert = ai.awareness === 'alert';
  if (alert && ai.seesTarget) return false;
  treatYaw = alert ? yawTo(c, ai.focusX, ai.focusZ) : c.yaw;
  if (c.using) {
    ai.input.crouch = true;
    ai.stuck = 0;
    return true;
  }
  if ((state.tick + c.id) % AI.perceiveEvery !== 0) return false;
  if (c.draw > 0 || c.mode !== 'ground' || ai.flee) return false;
  if ((heldWeapon(c)?.reloading ?? 0) > 0) return false;
  if (alert && ai.unseen < HEAL.unseen) return false;
  const med = pickMed(c, items, bandageOnly(ai));
  if (!med) {
    ai.healCover = false;
    return false;
  }
  if (alert) {
    // On its way to cover: it treats itself there.
    if (ai.activity === 'takeCover') return false;
    // Jug never takes cover (skill.charge), to treat himself either: he does it where he is.
    if (!ai.healCover && ai.activity !== 'cover' && !ai.skill.charge) {
      ai.healCover = true;
      if (coversLeft > 0) {
        coversLeft--;
        const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
        if (
          findCover(
            state,
            c,
            ai,
            world,
            nav,
            c.x,
            c.y,
            c.z,
            ai.focusX,
            ai.focusY + eye,
            ai.focusZ,
            false,
            HEAL.coverSamples,
          )
        ) {
          ai.activity = 'takeCover';
          ai.hasGoal = false;
          ai.peekX = c.x;
          ai.peekY = c.y;
          ai.peekZ = c.z;
          return false;
        }
      }
    }
  }
  ai.input.use = med;
  ai.input.crouch = true;
  ai.hasGoal = false;
  return true;
}

/**
 * The med to use now, if it carries one in reach (pockets, then rig): a bandage while
 * bleeding, a medkit when below HEAL's shares (never with `bandage`: a scav only bandages,
 * AI-30). Never a surgery kit. Null when nothing it carries is called for.
 */
function pickMed(c: Character, items: ItemDb, bandage = false): MedRef | null {
  const h = c.health;
  let bleeding = false;
  let low = totalHp(h) < TOTAL_HP * HEAL.hpShare;
  for (let z = 0; z < h.hp.length; z++) {
    if (h.bleeding[z]) bleeding = true;
    if (h.hp[z]! > 0 && h.hp[z]! < HEALTH.maxHp[z]! * HEAL.zoneShare) low = true;
  }
  // A medkit only mends a zone with HP left (a broken limb is down to 0).
  if (low && zoneToTreat(h, 'heal') < 0) low = false;
  if (!bleeding && !low) return null;
  for (const effect of MED_ORDER) {
    if (effect === 'bandage' ? !bleeding : !low || bandage) continue;
    for (let g = 0; g < QUICK_GRIDS; g++) {
      const list = carriedGrid(c.gear, g)?.items;
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const def = items.get(list[i]!.item.item);
        if (def?.type === 'med' && def.effect === effect)
          return { grid: g, index: i, item: def.id };
      }
    }
  }
  return null;
}

/** What an AI treats, in order: no surgery kits (2026-11-08, the user's call). */
const MED_ORDER = ['bandage', 'heal'] as const;

// -------------------------------------------------------------------------------- Jug

/** Starts hunting whoever hit it (AI-7, skill.relentless), from where they are now. */
function startHunt(ai: AiState, by: Character): void {
  ai.quarry = by.id;
  if (ai.trail) ai.trail.length = 0;
  else ai.trail = [];
  ai.trail.push(by.x, by.y, by.z);
}

/**
 * The hunt, on perception ticks (AI-7; design.md → AI → Jug): keeps the way its quarry goes
 * (starting afresh from where it is whenever it sees it), and is alert to it again whenever
 * it isn't fighting anyone else. Over once the quarry is dead, gone or peaceful.
 */
function track(state: SimState, c: Character, ai: AiState): void {
  const q = entityById(state, ai.quarry!);
  const t = (ai.trail ??= []);
  if (!q || q.health.dead || q.admin?.peaceful) {
    ai.quarry = 0;
    t.length = 0;
    return;
  }
  const n = t.length;
  if (ai.target === q.id && ai.seesTarget) {
    t.length = 0;
    t.push(q.x, q.y, q.z);
  } else if (
    q.mode === 'ground' &&
    (n === 0 ||
      hypot(q.x - t[n - 3]!, q.z - t[n - 1]!) >= JUG.trailStep ||
      Math.abs(q.y - t[n - 2]!) > MOVEMENT.stepUp)
  ) {
    // The oldest dropped when it's full (shifted down in place: no allocation).
    if (n >= JUG.trailMax * 3) {
      t.copyWithin(0, 3);
      t.length -= 3;
    }
    t.push(q.x, q.y, q.z);
  }
  if (ai.awareness !== 'alert') alarm(ai, q, t[0]!, t[1]!, t[2]!);
}

/**
 * Out of sight of its quarry: on along the trail, dropping the points it has reached and
 * any older than one it can see (the newest stays, where to look once there), always
 * pushing.
 */
function followTrail(state: SimState, c: Character, ai: AiState, world: CollisionWorld): void {
  const t = ai.trail!;
  let drop = 0;
  if ((state.tick + c.id) % AI.perceiveEvery === 0) {
    const eye = eyeHeight(c);
    for (let i = t.length - 3, looks = 0; i > 0 && looks < JUG.trailLooks; i -= 3) {
      if (hypot(t[i]! - c.x, t[i + 2]! - c.z) > JUG.trailSee) continue;
      looks++;
      if (clearLine(world, c.x, eye, c.z, t[i]!, t[i + 1]! + 1, t[i + 2]!)) {
        drop = i;
        break;
      }
    }
  }
  while (
    drop + 3 < t.length &&
    hypot(t[drop]! - c.x, t[drop + 2]! - c.z) < JUG.trailReach &&
    Math.abs(t[drop + 1]! - c.y) < 1.5
  )
    drop += 3;
  if (drop > 0) {
    t.copyWithin(0, drop);
    t.length -= drop;
  }
  setFocus(ai, t[0]!, t[1]!, t[2]!);
  ai.push = true;
}

// Where quarryPoint found it after: its target seen, the newest of the trail, or the focus.
let quarryX = 0;
let quarryZ = 0;

/** Where it's after, in quarryX, quarryZ: what it sees, the hunt's newest point, or where it was. */
function quarryPoint(ai: AiState, target: Character, hunting: boolean): void {
  const t = ai.trail;
  if (ai.seesTarget) {
    quarryX = target.x;
    quarryZ = target.z;
  } else if (hunting && t && t.length >= 3) {
    quarryX = t[t.length - 3]!;
    quarryZ = t[t.length - 1]!;
  } else {
    quarryX = ai.focusX;
    quarryZ = ai.focusZ;
  }
}

/**
 * Jug's sprint-slide (AI-7; design.md → AI → Jug), after fight() has decided where it goes
 * (wishX, wishZ) and quarryPoint where it's after: going at it from JUG.slideRange away,
 * with clear floor on its own level ahead, it sprints for a tick, then slides (firing still,
 * as fight() decides). 'sprint' while it's getting up speed, 'slide' as it starts one.
 */
function slideIn(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): 'none' | 'sprint' | 'slide' {
  if (c.slide || c.mode !== 'ground' || state.tick < (ai.nextSlide ?? 0)) return 'none';
  const wish = hypot(wishX, wishZ);
  if (wish < 0.5) return 'none';
  const qx = quarryX - c.x;
  const qz = quarryZ - c.z;
  const d = hypot(qx, qz);
  if (d < JUG.slideRange[0] || d > JUG.slideRange[1]) return 'none';
  const dx = wishX / wish;
  const dz = wishZ / wish;
  // Headed at it, give or take a corner: within 50°.
  if ((dx * qx + dz * qz) / d < 0.64) return 'none';
  // Nothing in the way at the knees or chest, glass included, and floor at its own height
  // where it ends.
  const reach = JUG.slideClear;
  if (
    world.raycast(c.x, c.y + 0.5, c.z, dx, 0, dz, reach) !== Infinity ||
    world.raycast(c.x, c.y + 1, c.z, dx, 0, dz, reach) !== Infinity
  )
    return 'none';
  const ex = c.x + dx * reach;
  const ez = c.z + dz * reach;
  const n = nav.nearest(ex, c.y, ez);
  if (
    n < 0 ||
    Math.abs(nav.nodeY(n) - c.y) > MOVEMENT.stepUp ||
    hypot(nav.nodeX(n) - ex, nav.nodeZ(n) - ez) > nav.cellSize
  )
    return 'none';
  if (hypot(c.vx, c.vz) >= MOVEMENT.slideFrom) {
    ai.input.slide = true;
    ai.nextSlide = state.tick + Math.round(JUG.slideGap / DT);
    return 'slide';
  }
  // Up to a sprint first (sprinting is no firing nor aiming).
  ai.input.sprint = true;
  ai.input.fire = ai.input.aim = false;
  wishX = dx;
  wishZ = dz;
  return 'sprint';
}

/**
 * Suppression (AI-8; design.md → AI → Jug): its target out of sight behind cover it knows
 * it's still behind (within pinSlack of where it last saw it, not long ago), with its
 * rounds landing there: it holds the trigger down at that spot, every round of the drum,
 * while fight() walks it in. Leaves where to look in aimYaw, aimPitch. Returns whether it is.
 */
function pinDown(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  target: Character,
): boolean {
  if (ai.seesTarget || ai.seenX === undefined || ai.unseen > JUG.pinFresh) return false;
  const x = ai.seenX;
  const y = ai.seenY!;
  const z = ai.seenZ!;
  if (hypot(target.x - x, target.z - z) > JUG.pinSlack || Math.abs(target.y - y) > 1.5)
    return false;
  const across = hypot(x - c.x, z - c.z);
  const w = heldWeapon(c);
  if (
    !w ||
    across < JUG.chargeClose ||
    across > statAt('range', weaponDef(items, w.item).stats.range)
  )
    return false;
  const ty = y + MOVEMENT.standHeight * 0.6;
  if (!landsNear(world, c, x, ty, z)) return false;
  aimAt(state, c, ai, x, ty, z, holdError(c, weaponDef(items, w.item)));
  ai.input.fire =
    w.mag > 0 &&
    w.reloading === 0 &&
    Math.abs(angleDiff(c.yaw, aimYaw)) < AI.fireCone * DEG &&
    clearOfAllies(state, c, target, x, ty, z);
  return true;
}

/** A hit of `hit` (after armor took its share) to a zone: staggered by a heavy round (AI-8). */
function staggered(ai: AiState, zone: number, hit: number): void {
  const k = HEALTH.multiplier[zone] ?? 1;
  if (hit / k < JUG.staggerRound) return;
  ai.aimError += JUG.staggerAim * DEG;
  ai.stagger = JUG.staggerTime;
  ai.burst = 0;
}

/** The share of its aim error (radians) that's from its target moving: side to side only (aimAt). */
function sidewaysError(c: Character, target: Character): number {
  const dx = target.x - c.x;
  const dz = target.z - c.z;
  const d2 = Math.max(1, dx * dx + dz * dz);
  const d = Math.sqrt(d2);
  // Its pace across the view, in m/s; over the distance, radians a second.
  const pace = Math.abs(target.vx * dz - target.vz * dx) / d;
  return (
    DEG *
    (AI.targetMoveError * Math.min(1, pace / d / AI.trackFull) +
      AI.leadError * Math.min(1, pace / MOVEMENT.sprintSpeed))
  );
}

/**
 * Hit by `by`: its aim error jumps, and it can't fire for a moment (AI.flinchDelay). Its aim
 * stays where it was (AIM.steadyFlinch), its place in the wider error shrunk to match,
 * unless it's only now turning to them (`blind`): that's a fresh sight.
 */
function flinch(state: SimState, c: Character, ai: AiState, by: Character, blind: boolean): void {
  const was = ai.aimError;
  const most = (ai.skill.aimError + AI.flinchMost) * DEG;
  const added = Math.max(0, Math.min(AI.hitFlinch * DEG, most - was));
  ai.aimError += added;
  if (!AIM.steadyFlinch) return;
  if (ai.reaction < AI.flinchDelay && state.tick >= (ai.flinchTill ?? 0)) {
    ai.reaction = AI.flinchDelay;
    ai.flinchTill = state.tick + Math.round((AI.flinchDelay + AI.flinchGap) / DT);
  }
  if (blind || ai.aimWas === undefined) return;
  // Not a jump to aimAt, so no flick.
  ai.aimWas += added;
  const side = sidewaysError(c, by);
  const across = was / ai.aimError;
  const up = Math.max(0, was - side) / Math.max(1e-9, ai.aimError - side);
  ai.aimOx = (ai.aimOx ?? 0) * across;
  ai.aimGx = (ai.aimGx ?? 0) * across;
  ai.aimOy = (ai.aimOy ?? 0) * up;
  ai.aimGy = (ai.aimGy ?? 0) * up;
}

/**
 * Hurt by `by`, whom it can't see (AI-8; design.md → AI → Jug → Enraged): enough of that
 * in a short while and it's enraged at them.
 */
function hurtUnseen(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  by: Character,
  amount: number,
): void {
  if (state.tick < (ai.nextRage ?? 0) || sightRate(state, c, ai, by, world) > 0) return;
  if (ai.rageSince === undefined || state.tick - ai.rageSince > JUG.rageWindow / DT) {
    ai.rageSince = state.tick;
    ai.rageHurt = 0;
  }
  ai.rageHurt = (ai.rageHurt ?? 0) + amount;
  if (ai.rageHurt < JUG.rageDamage) return;
  ai.rage = { by: by.id, x: by.x, y: by.y, z: by.z, time: 0 };
  ai.rageHurt = 0;
  ai.nextRage = state.tick + Math.round(JUG.rageGap / DT);
  ai.toss = null;
  ai.hasGoal = false;
  // Firing blind: as far off as when it first sees someone.
  ai.aimError = Math.max(ai.aimError, ai.skill.aimError * DEG);
}

/**
 * One tick of being enraged: a smoke dropped at its feet first, then firing blind down the
 * line the hits came from, then a sprint at where they came from, through the smoke. Over
 * once it sees whoever hurt it (it fights them as usual), they're dead, or it gets there.
 * Leaves where to look in aimYaw, aimPitch. Returns whether it's still enraged.
 */
function raging(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): boolean {
  const r = ai.rage!;
  const by = entityById(state, r.by);
  if (by && !by.health.dead && !(ai.seesTarget && ai.target === r.by)) {
    if (r.time === 0) dropGrenade(state, c, world, items, 'smoke');
    r.time += DT;
    if (r.time <= JUG.rageFire) {
      const ty = r.y + MOVEMENT.standHeight * 0.6;
      aimAt(state, c, ai, r.x, ty, r.z);
      const w = heldWeapon(c);
      if (w) {
        reloadIfLow(state, c, items, 0);
        ai.input.fire =
          w.mag > 0 &&
          w.reloading === 0 &&
          Math.abs(angleDiff(c.yaw, aimYaw)) < AI.fireCone * DEG &&
          !shotStopped(world, c, r.x, ty, r.z) &&
          clearOfAllies(state, c, by, r.x, ty, r.z);
      }
      return true;
    }
    if (
      r.time <= JUG.rageFire + JUG.rageCharge &&
      moveTo(state, c, ai, nav, r.x, r.y, r.z, AI.walkPace) === 'moving'
    ) {
      ai.input.sprint = true;
      aimYaw = moveYaw;
      aimPitch = 0;
      return true;
    }
  }
  // Over: back to fighting, pushing on from there.
  ai.rage = null;
  if (ai.awareness === 'alert') {
    setFocus(ai, r.x, r.y, r.z);
    ai.push = true;
    ai.activity = 'engage';
  }
  ai.hasGoal = false;
  return false;
}

// Scratch for what smashGlass's rays hit.
const smashHit = createRayHit();

/**
 * Smashing glass (AI-8; design.md → AI → Jug): a whole pane within smashReach the way it's
 * going, or towards where it's after, at the knees or the chest, it breaks.
 */
function smashGlass(state: SimState, c: Character, ai: AiState, world: CollisionWorld): void {
  const wish = hypot(wishX, wishZ);
  if (wish > 0.1) smashAlong(state, c, world, wishX / wish, wishZ / wish);
  const dx = ai.focusX - c.x;
  const dz = ai.focusZ - c.z;
  const d = hypot(dx, dz);
  if (d > 0.1) smashAlong(state, c, world, dx / d, dz / d);
}

function smashAlong(
  state: SimState,
  c: Character,
  world: CollisionWorld,
  dx: number,
  dz: number,
): void {
  for (const h of SMASH_HEIGHTS) {
    if (world.raycast(c.x, c.y + h, c.z, dx, 0, dz, JUG.smashReach, smashHit) === Infinity)
      continue;
    const pane = glassHit(world, smashHit);
    if (pane >= 0) breakGlass(state, world, pane, c.id);
  }
}

/** Knee and chest height: a railing's glass, and a window over a sill. */
const SMASH_HEIGHTS = [0.6, 1.4] as const;

/**
 * Grenades make Jug charge, not run (AI-8; design.md → AI → Jug), on its perception ticks:
 * a hostile's grenade it can see within baitRange, while it can't see its target, and it
 * sprints at where the grenade is (not at who threw it), alert to the thrower. Meanwhile
 * it keeps after the grenade as it bounces and rolls.
 */
function chargeGrenade(state: SimState, c: Character, ai: AiState, world: CollisionWorld): void {
  if (ai.awareness === 'alert' && ai.seesTarget) return;
  const eye = eyeHeight(c);
  for (const g of state.grenades) {
    if (g.id <= (ai.bait ?? 0)) continue;
    const by = entityById(state, g.by);
    if (!by || by.health.dead || by.admin?.peaceful || !hostile(c, by)) continue;
    if (hypot3(g.x - c.x, g.y - c.y, g.z - c.z) > JUG.baitRange) continue;
    if (!clearLine(world, c.x, eye, c.z, g.x, g.y + 0.1, g.z)) continue;
    ai.bait = g.id;
    alarm(ai, by, g.x, g.y, g.z);
    // It knows of the grenade, not where the thrower is.
    ai.unseen = Math.max(ai.unseen, AI.intuition);
    ai.push = true;
    ai.rush = JUG.baitTime;
    ai.toss = null;
    if (ai.activity !== 'engage') {
      ai.activity = 'engage';
      ai.hasGoal = false;
    }
    return;
  }
  if ((ai.rush ?? 0) <= 0 || !ai.bait) return;
  for (const g of state.grenades) if (g.id === ai.bait) setFocus(ai, g.x, g.y, g.z);
}

// ----------------------------------------------------------------------------- squads

/**
 * PMC squads (AI rework session 3; design.md → AI → PMCs). Distances in meters, angles in
 * degrees; first guesses to tune in play.
 */
export const SQUAD = {
  /**
   * Each follower's place behind its leader, by its rank among the living followers:
   * meters back, meters to the side, and which way it watches from the leader's heading.
   * Ranks past the list stand further back in the middle.
   */
  formation: [
    [3, 2.5, 60],
    [3, -2.5, -60],
    [6, 0, 180],
  ] as const,
  /** A follower walks back to its place once this far off it... */
  slack: 2,
  /** ...and stops this close. */
  arrive: 1,
  /** Further than this from its place, it sprints to catch up (skill.sprints). */
  catchUp: 8,
  /** Its place is worked out from where the leader will be this many seconds on. */
  lead: 0.6,
  /** The leader's way turning by more than this many degrees swaps the squad's sides. */
  reverse: 120,
  /** With no clear place in formation, it keeps this close to the leader. */
  close: 2.5,
  /** A place is no good more than this above or below the leader's feet. */
  rise: 0.6,
  /**
   * A squad on a route keeps loose instead (AI-24): each follower rolls its own place, this
   * far back a rank and this far to its side (sides by turns), again after every stop and
   * fight, and drifts looseSlack off it before closing up to looseArrive...
   */
  looseBack: [4, 7] as const,
  looseSide: [1, 3.5] as const,
  looseSlack: 3.5,
  looseArrive: 1.5,
  /** ...sprints to it from this far, or from runFrom across open ground... */
  looseCatchUp: 12,
  runFrom: 4,
  /** ...never takes a place this close to a doorway (it stands off this much further back)... */
  doorClear: 1.5,
  doorBack: 2.5,
  /** ...and watches its side as it walks: this far off the heading, the last of three or more behind. */
  sector: 65,
  /** A follower looks behind this often among its looks off the path; the rear one, rearChance. */
  behindChance: 0.25,
  rearChance: 0.5,
  /**
   * Crossing by turns: while the leader runs a crossing within boundMax of a follower not
   * yet out on it, the follower stands and watches it over; across, the leader waits up to
   * coverWait for the rest to come within regroup of it.
   */
  boundMax: 25,
  coverWait: 8,
  regroup: 9,
};

/** Puts an enemy in a squad at a place (0 leads); followers start following. */
export function joinSquad(c: Character, squad: number, slot: number): void {
  const ai = c.ai!;
  ai.squad = squad;
  ai.squadSlot = slot;
  calmDown(c, ai, false);
}

/** Its squad's leader: the living member in the lowest place. Null if it has no squad. */
export function squadLeader(state: SimState, c: Character): Character | null {
  const squad = c.ai?.squad;
  if (squad === undefined) return null;
  let best: Character | null = null;
  for (const e of state.entities) {
    if (!e.ai || e.ai.squad !== squad || e.health.dead) continue;
    if (!best || (e.ai.squadSlot ?? 0) < (best.ai!.squadSlot ?? 0)) best = e;
  }
  return best;
}

/** Its leader's gone and it's next: it leads from where it stands. */
function leadSquad(c: Character, ai: AiState): void {
  ai.squadSlot = 0;
  ai.homeX = c.x;
  ai.homeY = c.y;
  ai.homeZ = c.z;
  ai.homeYaw = c.yaw;
  calmDown(c, ai, false);
}

/** How many living followers its squad has. */
function followers(state: SimState, ai: AiState): number {
  let n = 0;
  for (const e of state.entities)
    if (e.ai && e.ai.squad === ai.squad && !e.health.dead && (e.ai.squadSlot ?? 0) > 0) n++;
  return n;
}

/** Its rank among the living followers, from 1. */
function followRank(state: SimState, c: Character, ai: AiState): number {
  const slot = ai.squadSlot ?? 0;
  let rank = 0;
  for (const e of state.entities)
    if (
      e !== c &&
      e.ai &&
      e.ai.squad === ai.squad &&
      !e.health.dead &&
      (e.ai.squadSlot ?? 0) < slot
    )
      rank++;
  return rank;
}

/**
 * Where a follower stands: its place in formation behind the leader (by the way the
 * leader walks, or faces while it stands), else straight behind it, else close by on its
 * own side. Kept while the leader stands still, so a guarding leader looking about
 * doesn't shuffle its squad. Sets leg* and the way it watches (lookYaw).
 */
function followSpot(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  leader: Character,
): void {
  const moving = hypot(leader.vx, leader.vz) > 0.5;
  if (ai.legSet && !moving) return;
  const heading = moving
    ? datan2(-leader.vx, -leader.vz)
    : leader.ai?.activity === 'guard'
      ? leader.ai.homeYaw
      : leader.yaw;
  const fx = -dsin(heading);
  const fz = -dcos(heading);
  // The leader turning back on itself: the squad keeps to its sides of the way rather
  // than crossing over (each follower's sides swap, so it stays where it is).
  if (
    ai.followYaw !== undefined &&
    Math.abs(angleDiff(heading, ai.followYaw)) > SQUAD.reverse * DEG
  )
    ai.followSide = -(ai.followSide ?? 1);
  ai.followYaw = heading;
  const flip = ai.followSide ?? 1;
  const rank = followRank(state, c, ai);
  const n = SQUAD.formation.length;
  // A squad on a route keeps loose (AI-24); a scav group or a boss's guards, the formation.
  const loose = squadState(state, ai.squad) !== undefined;
  let back: number;
  let side: number;
  let watch: number;
  if (loose) {
    if (ai.looseBack === undefined) {
      ai.looseBack = nextRange(state.rng, SQUAD.looseBack[0], SQUAD.looseBack[1]);
      ai.looseSide = nextRange(state.rng, SQUAD.looseSide[0], SQUAD.looseSide[1]);
    }
    const hand = rank % 2 ? 1 : -1;
    back = ai.looseBack * rank;
    side = ai.looseSide! * hand * flip;
    watch = rank >= 2 && rank === followers(state, ai) ? 180 : SQUAD.sector * hand * flip;
  } else {
    const [back0, side0, watch0] = SQUAD.formation[Math.min(rank, n) - 1] ?? SQUAD.formation[0];
    back = back0 + 3 * Math.max(0, rank - n);
    side = side0 * flip;
    watch = watch0 * flip;
  }
  ai.legSet = true;
  ai.lookYaw = heading + watch * DEG;
  // Where the leader is about to be, so it keeps up rather than trailing.
  const lx = leader.x + leader.vx * SQUAD.lead;
  const lz = leader.z + leader.vz * SQUAD.lead;
  // Side is fz, −fx: to the right of the heading.
  if (
    standable(world, leader, lx - fx * back + fz * side, lz - fz * back - fx * side) ||
    standable(world, leader, lx - fx * back, lz - fz * back)
  ) {
    // Not in a doorway: further back, where there's room.
    if (loose && world.doorsNear(standX, standZ, SQUAD.doorClear) > 0) {
      const b = back + SQUAD.doorBack;
      const x = standX;
      const y = standY;
      const z = standZ;
      if (!standable(world, leader, lx - fx * b + fz * side, lz - fz * b - fx * side)) {
        standX = x;
        standY = y;
        standZ = z;
      }
    }
    ai.legX = standX;
    ai.legY = standY;
    ai.legZ = standZ;
    return;
  }
  const dx = c.x - leader.x;
  const dz = c.z - leader.z;
  const d = hypot(dx, dz);
  const k = d > SQUAD.close ? SQUAD.close / d : 1;
  ai.legX = leader.x + dx * k;
  ai.legY = leader.y;
  ai.legZ = leader.z + dz * k;
}

/**
 * Whether a follower can stand at (x, z) near the leader's height, in the clear and in a
 * straight line from it (not through a wall). Leaves the spot in standX, Y, Z if so.
 */
function standable(world: CollisionWorld, leader: Character, x: number, z: number): boolean {
  const ground = world.groundAt(x, z, MOVEMENT.radius, leader.y + 0.5);
  if (Math.abs(ground - leader.y) > SQUAD.rise) return false;
  if (
    world.overlaps(x, z, MOVEMENT.radius, ground + MOVEMENT.stepUp, ground + MOVEMENT.standHeight)
  )
    return false;
  if (!clearLine(world, leader.x, leader.y + 1, leader.z, x, ground + 1, z)) return false;
  // Not off a ledge onto lower ground on the way.
  if (
    Math.abs(
      world.groundAt((x + leader.x) / 2, (z + leader.z) / 2, MOVEMENT.radius, leader.y + 0.5) -
        leader.y,
    ) > SQUAD.rise
  )
    return false;
  standX = x;
  standY = ground;
  standZ = z;
  return true;
}
let standX = 0;
let standY = 0;
let standZ = 0;

/**
 * A follower wanting to check a noise tells its leader instead, who goes (unless it's
 * fighting or already checking something), and goes back to its place: the squad moves
 * as one. False if it leads or has no squad.
 */
function tellLeader(state: SimState, c: Character, ai: AiState): boolean {
  const leader = squadLeader(state, c);
  if (!leader || leader === c) return false;
  const l = leader.ai!;
  if (l.awareness !== 'alert' && !responding(l))
    suspect(leader, l, ai.focusX, ai.focusY, ai.focusZ, true, !!ai.cautious);
  calmDown(c, ai);
  return true;
}

/**
 * The whole squad knows where its target is at once (design.md → AI → PMCs → Seeing you):
 * while a member sees whoever it's fighting (or has just lost them), the rest are alert to
 * them too, and those already fighting them out of sight know where they are.
 */
function shareTarget(state: SimState, c: Character, ai: AiState): void {
  if (ai.awareness !== 'alert' || (!ai.seesTarget && ai.unseen >= AI.intuition)) return;
  const target = entityById(state, ai.target);
  if (!target || target.health.dead || target.admin?.peaceful) return;
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || e === c || m.squad !== ai.squad || e.health.dead) continue;
    if (m.awareness !== 'alert') alarm(m, target, target.x, target.y, target.z);
    else if (m.target === ai.target && !m.seesTarget) setFocus(m, target.x, target.y, target.z);
  }
}

// The squad members fighting a target, by place (takePart).
const fighters: Character[] = [];
const bySlot = (a: Character, b: Character): number =>
  (a.ai!.squadSlot ?? 0) - (b.ai!.squadSlot ?? 0);

/**
 * Its target gone from the whole squad's sight (design.md → AI → PMCs → Fighting), each
 * member fighting it takes a part: the last half by place (rounded down) flank to a spot
 * that sees where it was from the side, the rest hold where they are and fire at its
 * cover. Alone, or with a mate still seeing it, it fights on as anyone would. A flanker
 * with no flanking spot pushes in as anyone would. Returns whether it took a part; false
 * too when it has to wait a tick for a cover search.
 */
function takePart(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  fighters.length = 0;
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || m.squad !== ai.squad || e.health.dead) continue;
    if (m.awareness !== 'alert' || m.target !== ai.target) continue;
    // A mate can still see it: it fights on, told where it is (shareTarget).
    if (m.seesTarget) return false;
    fighters.push(e);
  }
  if (fighters.length < 2) {
    ai.planned = true;
    return false;
  }
  fighters.sort(bySlot);
  // Flanking only once its target is pinned (skill.pinFlank): all hold for now.
  const holders = ai.skill.pinFlank
    ? fighters.length
    : fighters.length - Math.floor(fighters.length / 2);
  const rank = fighters.indexOf(c);
  if (rank < holders) {
    ai.planned = true;
    ai.activity = 'suppress';
    ai.timer = nextRange(state.rng, TACTICS.suppressTime[0], TACTICS.suppressTime[1]);
    ai.burst = ai.pause = 0;
    ai.blocked = 0;
    ai.vantage = null;
    ai.hasGoal = false;
    ai.pinTry = 0;
    return true;
  }
  if (coversLeft <= 0) return false;
  coversLeft--;
  ai.planned = true;
  // Off the line from the holders (their middle) to where it was.
  let hx = 0;
  let hz = 0;
  for (let i = 0; i < holders; i++) {
    hx += fighters[i]!.x / holders;
    hz += fighters[i]!.z / holders;
  }
  if (!findFlank(state, c, ai, world, nav, hx, hz)) return false;
  ai.activity = 'flank';
  ai.timer = TACTICS.flankTime;
  ai.hasGoal = false;
  return true;
}

/**
 * A squad that flanks only when its target is pinned (skill.pinFlank, MT-12: the foreman's
 * crew holds their ground). Holding (suppress), a member other than the leader whose
 * target has been out of its sight pinFlank.after seconds within pinFlank.within meters of
 * where it was last known (its focus), with no mate flanking already, goes to a flanking
 * spot off the line from the others. Having found none it looks again a second later.
 * Returns whether it set off.
 */
function pinnedFlank(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  const pin = ai.skill.pinFlank;
  if (!pin || ai.squad === undefined || (ai.squadSlot ?? 0) === 0) return false;
  if ((ai.pinTry ?? 0) > 0) {
    ai.pinTry! -= DT;
    return false;
  }
  if (ai.unseen < pin.after || coversLeft <= 0) return false;
  const target = entityById(state, ai.target);
  if (!target || target.health.dead) return false;
  if (hypot(target.x - ai.focusX, target.z - ai.focusZ) > pin.within) return false;
  let hx = 0;
  let hz = 0;
  let n = 0;
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || e === c || m.squad !== ai.squad || e.health.dead) continue;
    if (m.activity === 'flank') return false;
    if (m.awareness !== 'alert' || m.target !== ai.target) continue;
    hx += e.x;
    hz += e.z;
    n++;
  }
  if (n === 0) return false;
  coversLeft--;
  if (!findFlank(state, c, ai, world, nav, hx / n, hz / n)) {
    ai.pinTry = 1;
    return false;
  }
  ai.activity = 'flank';
  ai.timer = TACTICS.flankTime;
  ai.hasGoal = false;
  return true;
}

/**
 * A spot c can walk to that sees where its target was (its focus) standing, from it and
 * flankMargin either side, flankRange from it, at least flankAngle off the line from (hx,
 * hz) to it, and not another's cover: the nearest of flankSamples tried, into coverX, Y,
 * Z. At most three rays per spot tried, and none for one further than the best so far.
 */
function findFlank(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  hx: number,
  hz: number,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const fx = ai.focusX;
  const fz = ai.focusZ;
  const fy = ai.focusY + 1.2;
  const from = hypot(hx - fx, hz - fz) > 1 ? datan2(hz - fz, hx - fx) : datan2(c.z - fz, c.x - fx);
  const minCos = dcos(TACTICS.flankAngle * DEG);
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  // By something solid first (AI-32): the grid's cover round where it was that still sees
  // it, the nearest; spots at random only where there's none.
  const marked = coverNodes(
    nav,
    c,
    here,
    fx,
    ai.focusY,
    fz,
    TACTICS.flankRange[1],
    fx,
    fz,
    TACTICS.flankRange[0],
    from,
    minCos,
  );
  for (let i = 0; i < marked; i++) {
    const n = coverList[i]!;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    if (coverDist[i]! < 2 || taken(state, c, x, z)) continue;
    const sx = x - fx;
    const sz = z - fz;
    const sd = hypot(sx, sz);
    const mx = (-sz / sd) * TACTICS.flankMargin;
    const mz = (sx / sd) * TACTICS.flankMargin;
    if (
      !clearLine(world, x, y + eye, z, fx, fy, fz) ||
      !clearLine(world, x + mx, y + eye, z + mz, fx, fy, fz) ||
      !clearLine(world, x - mx, y + eye, z - mz, fx, fy, fz)
    )
      continue;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    return true;
  }
  let best = Infinity;
  for (let i = 0; i < TACTICS.flankSamples; i++) {
    // 45°–135° to one side or the other of the holders' line.
    const off = nextRange(state.rng, TACTICS.flankAngle, 180 - TACTICS.flankAngle) * DEG;
    const a = from + (chance(state.rng, 0.5) ? off : -off);
    const r = nextRange(state.rng, TACTICS.flankRange[0], TACTICS.flankRange[1]);
    const n = nav.nearest(fx + dcos(a) * r, ai.focusY, fz + dsin(a) * r);
    if (n < 0 || nav.component[n] !== nav.component[here]) continue;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    const d = hypot(x - c.x, z - c.z);
    if (d >= best || d < 2 || taken(state, c, x, z)) continue;
    // Still far enough round once on the nav grid.
    const sx = x - fx;
    const sz = z - fz;
    const sd = hypot(sx, sz);
    if (sd < TACTICS.flankRange[0] * 0.8) continue;
    if ((sx * dcos(from) + sz * dsin(from)) / sd > minCos) continue;
    // Seeing it from a little either side too, not just past a corner's edge.
    const mx = (-sz / sd) * TACTICS.flankMargin;
    const mz = (sx / sd) * TACTICS.flankMargin;
    if (
      !clearLine(world, x, y + eye, z, fx, fy, fz) ||
      !clearLine(world, x + mx, y + eye, z + mz, fx, fy, fz) ||
      !clearLine(world, x - mx, y + eye, z - mz, fx, fy, fz)
    )
      continue;
    best = d;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
  }
  return best < Infinity;
}

// ------------------------------------------------------------------- ambushes (PT-16)

/** Whether (x, z) is inside an outline given as flat x, z (even-odd rule). */
function insideOutline(points: readonly number[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const xi = points[i]!;
    const zi = points[i + 1]!;
    const xj = points[j]!;
    const zj = points[j + 1]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Knowing who is on its ground (skill.aboard): every so often, a rough fix on a player
 * inside its ground's outline (its target first, else the nearest), off by up to the
 * skill's fuzz. The first alerts it; while it's fighting them out of sight, each one is
 * where it thinks they are. With nobody there, no fix, and in time it loses them as usual.
 */
function senseAboard(state: SimState, c: Character, ai: AiState, nav: NavGrid): void {
  ai.fixIn = (ai.fixIn ?? 0) - PERCEIVE_DT;
  if (ai.fixIn > 0) return;
  const sense = ai.skill.aboard!;
  ai.fixIn = sense.every;
  let best: Character | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (e.ai || e.health.dead || e.admin?.peaceful) continue;
    if (!insideOutline(ai.ground!, e.x, e.z)) continue;
    const d = e.id === ai.target ? -1 : hypot(e.x - c.x, e.z - c.z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  ai.fixed = !!best && (ai.awareness !== 'alert' || best.id === ai.target);
  if (!best) return;
  // Fighting someone else (an AI it met): that fight first.
  if (ai.awareness === 'alert' && best.id !== ai.target && ai.target !== 0) {
    const t = entityById(state, ai.target);
    if (t && !t.health.dead) return;
  }
  // Somewhere they could be: on ground walkable to where they are (not through the wall
  // of the passage they're in), else nearer them each try.
  const at = nav.nearest(best.x, best.y, best.z);
  let x = best.x;
  let z = best.z;
  for (let t = 0; t < 4; t++) {
    const r = sense.fuzz * Math.sqrt(nextFloat(state.rng)) * (1 - t / 4);
    const turn = nextFloat(state.rng) * Math.PI * 2;
    const tx = best.x + dcos(turn) * r;
    const tz = best.z + dsin(turn) * r;
    const n = nav.nearest(tx, best.y, tz);
    if (at >= 0 && n >= 0 && nav.component[n] !== nav.component[at]) continue;
    x = n >= 0 ? nav.nodeX(n) : tx;
    z = n >= 0 ? nav.nodeZ(n) : tz;
    break;
  }
  if (ai.awareness !== 'alert' || ai.target !== best.id) {
    alarm(ai, best, x, best.y, z);
    ai.fixed = true;
  } else if (!ai.seesTarget) {
    setFocus(ai, x, best.y, z);
    ai.seenX = x;
    ai.seenY = best.y;
    ai.seenZ = z;
    // Still on it: not giving up between fixes, and closing in again (skill.sprints).
    ai.unseen = Math.min(ai.unseen, AI.intuition);
    ai.push = true;
    if (ai.skill.drive) {
      ai.aggro = true;
      ai.planned = true;
    }
  }
}

// setAmbush's scratch: its target's way to it, as flat x, y, z.
const ambushWay: number[] = [];

/**
 * Plans an ambush (skill.ambush): the way its target (where it's known to be, its focus)
 * would come to it, the last corner on that way at least AMBUSH.near from it, and a spot
 * that sees that corner from the side while hidden from the stretch before it, so the
 * target walks round into its sights. Falling back (its squad has lost someone since the
 * last one, or it's badly hurt), the spot is further from the target than it is. Off its
 * ground (skill.anchored) it doesn't go. False (and a wait before trying again) with no
 * corner or spot, or a tick's wait for a path or cover search.
 */
function setAmbush(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  if (plansLeft <= 0 || coversLeft <= 0) return false;
  const from = nav.nearest(ai.focusX, ai.focusY, ai.focusZ);
  const here = nav.nearest(c.x, c.y, c.z);
  ai.ambushAgain = AMBUSH.retry;
  if (from < 0 || here < 0 || nav.component[from] !== nav.component[here]) return false;
  plansLeft--;
  coversLeft--;
  if (findPath(nav, from, here, ambushWay) === 'none') return false;
  const n = ambushWay.length / 3;
  if (n < 3) return false;
  // Falling back: a crew member down since the last ambush or bound, or badly hurt.
  const crew = crewCount(state, ai);
  const back = fallingBack(state, c, ai, ai.ambush?.crew ?? ai.bound?.crew);
  // The corner: from its end, back along the way to the first waypoint far enough off
  // (falling back, the last one before it: the target comes through where it stands).
  let k = n - 2;
  let along = 0;
  if (!back) {
    for (; k >= 1; k--) {
      const i = k * 3;
      along += hypot(ambushWay[i + 3]! - ambushWay[i]!, ambushWay[i + 5]! - ambushWay[i + 2]!);
      if (along >= AMBUSH.near) break;
    }
    if (k < 1) return false;
  }
  const i = k * 3;
  const px = ambushWay[i]!;
  const py = ambushWay[i + 1]!;
  const pz = ambushWay[i + 2]!;
  // The way up to it (hidden from) and the way on from it (not watched down its line).
  const wx = ambushWay[i - 3]!;
  const wy = ambushWay[i - 2]!;
  const wz = ambushWay[i - 1]!;
  const nx = ambushWay[i + 3]! - px;
  const nz = ambushWay[i + 5]! - pz;
  const nd = hypot(nx, nz) || 1;
  const sideCos = dcos(AMBUSH.side * DEG);
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const chest = 1.2;
  const fromTarget = hypot(c.x - ai.focusX, c.z - ai.focusZ);
  const pFromTarget = hypot(px - ai.focusX, pz - ai.focusZ);
  let best = Infinity;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  // Once round the corner, evenly (a little jitter each), near, middle and far in turn.
  const spin = nextFloat(state.rng) * Math.PI * 2;
  for (let t = 0; t < AMBUSH.samples; t++) {
    const turn = spin + ((t + nextFloat(state.rng) * 0.5) / AMBUSH.samples) * Math.PI * 2;
    const r =
      AMBUSH.range[0] +
      ((AMBUSH.range[1] - AMBUSH.range[0]) * ((t % 3) + nextFloat(state.rng))) / 3;
    const s = nav.nearest(px + dcos(turn) * r, py, pz + dsin(turn) * r);
    if (s < 0 || nav.component[s] !== nav.component[here]) continue;
    const x = nav.nodeX(s);
    const y = nav.nodeY(s);
    const z = nav.nodeZ(s);
    const cost = hypot(x - c.x, z - c.z);
    if (cost >= best || taken(state, c, x, z) || !mayGo(ai, x, z)) continue;
    const ox = x - px;
    const oz = z - pz;
    const od = hypot(ox, oz);
    if (od < AMBUSH.range[0] * 0.75) continue;
    // Not on the target's side of the corner; falling back, further than it is now.
    const tFrom = hypot(x - ai.focusX, z - ai.focusZ);
    if (tFrom < pFromTarget) continue;
    if (back && tFrom < fromTarget + AMBUSH.back) continue;
    // Side-on to the way on, not straight down it.
    if ((ox * nx + oz * nz) / (od * nd) > sideCos) continue;
    // Sees the corner, and the way up to it doesn't see it.
    if (!clearLine(world, x, y + eye, z, px, py + chest, pz)) continue;
    if (clearLine(world, wx, wy + eye, wz, x, y + eye, z)) continue;
    best = cost;
    sx = x;
    sy = y;
    sz = z;
  }
  if (best === Infinity) return false;
  ai.ambushAgain = 0;
  ai.ambush = {
    x: sx,
    y: sy,
    z: sz,
    px,
    py,
    pz,
    fx: ai.focusX,
    fz: ai.focusZ,
    set: false,
    crew,
  };
  ai.activity = 'ambush';
  ai.timer = AMBUSH.hold;
  ai.hasGoal = false;
  ai.planned = true;
  return true;
}

/** Its squad's living members, itself included (1 without a squad). */
function crewCount(state: SimState, ai: AiState): number {
  if (ai.squad === undefined) return 1;
  let n = 0;
  for (const e of state.entities) if (e.ai && !e.health.dead && e.ai.squad === ai.squad) n++;
  return n;
}

/**
 * Whether the fight is going against it (skill.ambush): its squad has lost someone since
 * `then` (its living count when it last planned), or it's badly hurt.
 */
function fallingBack(
  state: SimState,
  c: Character,
  ai: AiState,
  then: number | undefined,
): boolean {
  return (
    (then !== undefined && crewCount(state, ai) < then) ||
    totalHp(c.health) < TOTAL_HP * AMBUSH.hurt
  );
}

/**
 * An ambusher pushing on (PT-16): its next bound, or with none left to make (near where its
 * target is known to be, or no way round), the last of the way walking in aimed (closeIn).
 * True while bounding or waiting a tick for a path search; false once closing in.
 */
function pushOn(state: SimState, c: Character, ai: AiState, nav: NavGrid): boolean {
  if (startBound(state, c, ai, nav) || !ai.ambushAgain) return true;
  ai.bound = null;
  ai.closeIn = true;
  ai.push = true;
  return false;
}

// startBound's scratch: its way to its target, as flat x, y, z.
const boundWay: number[] = [];

/**
 * Its next bound toward its target (skill.ambush, pushing): along its way to where the
 * target is known to be, to the first turn at least AMBUSH.boundMin on, stopping
 * AMBUSH.cornerBack short of it, to watch the stretch past it; on a straight way, a stretch
 * of at most AMBUSH.boundMax, watching the rest. Never closer to the target than
 * AMBUSH.boundStop, nor off its ground. False (and a wait) with nowhere to go, or a tick's
 * wait for a path search.
 */
function startBound(state: SimState, c: Character, ai: AiState, nav: NavGrid): boolean {
  if (plansLeft <= 0) return false;
  const here = nav.nearest(c.x, c.y, c.z);
  const goal = nav.nearest(ai.focusX, ai.focusY, ai.focusZ);
  ai.ambushAgain = AMBUSH.retry;
  if (here < 0 || goal < 0 || nav.component[here] !== nav.component[goal]) return false;
  plansLeft--;
  if (findPath(nav, here, goal, boundWay) === 'none') return false;
  const n = boundWay.length / 3;
  if (n < 2) return false;
  // Along the way from it: the first waypoint past boundMin that isn't the goal is a turn.
  let along = 0;
  let k = 1;
  for (; k < n; k++) {
    const i = k * 3;
    along += hypot(boundWay[i]! - boundWay[i - 3]!, boundWay[i + 2]! - boundWay[i - 1]!);
    if (along >= AMBUSH.boundMin) break;
  }
  if (k >= n) k = n - 1;
  const i = k * 3;
  const ax = boundWay[i - 3]!;
  const az = boundWay[i - 1]!;
  const seg = hypot(boundWay[i]! - ax, boundWay[i + 2]! - az) || 1;
  const corner = k < n - 1;
  // How far back from waypoint k along its segment: short of the turn, or on a straight
  // way to the target, a bound's length at most and boundStop short of it.
  let back = Math.min(AMBUSH.cornerBack, seg / 2);
  if (!corner) back = Math.max(AMBUSH.boundStop, along - AMBUSH.boundMax);
  if (back >= seg) return false;
  const cx = boundWay[i]! - ((boundWay[i]! - ax) / seg) * back;
  const cy = boundWay[i + 1]!;
  const cz = boundWay[i + 2]! - ((boundWay[i + 2]! - az) / seg) * back;
  if (hypot(cx - ai.focusX, cz - ai.focusZ) < AMBUSH.boundStop * 0.8) return false;
  if (hypot(cx - c.x, cz - c.z) < 1.5 || !mayGo(ai, cx, cz)) return false;
  // Where it watches from there: the next waypoint past the turn, or the target's spot.
  ai.ambushAgain = 0;
  ai.ambush = null;
  ai.bound = {
    x: cx,
    y: cy,
    z: cz,
    lx: corner ? boundWay[i + 3]! : ai.focusX,
    ly: corner ? boundWay[i + 4]! : ai.focusY,
    lz: corner ? boundWay[i + 5]! : ai.focusZ,
    set: false,
    crew: crewCount(state, ai),
  };
  ai.activity = 'advance';
  ai.hasGoal = false;
  ai.planned = true;
  return true;
}

// driveAvoid's spots: along each living ambusher's line, its spot to its corner.
const driveSpots: { x: number; y: number; z: number }[] = [];
const avoidDrive: Avoid = { spots: driveSpots, radius: AMBUSH.shun, cost: AMBUSH.shunCost };

/**
 * A driver's way to its target (skill.drive): round the line its squad's ambusher is
 * watching, from its spot to its corner, so it comes at the target from the far side and
 * not into its leader's fire. Undefined with no ambush set in its squad.
 */
function driveAvoid(state: SimState, c: Character): Avoid | undefined {
  driveSpots.length = 0;
  const squad = c.ai!.squad;
  if (squad === undefined) return undefined;
  for (const e of state.entities) {
    const m = e.ai;
    if (!m || e === c || e.health.dead || m.squad !== squad) continue;
    const b = m.bound;
    const a = m.ambush ?? (b ? { x: b.x, y: b.y, z: b.z, px: b.lx, py: b.ly, pz: b.lz } : null);
    if (!a) continue;
    const len = hypot(a.px - a.x, a.pz - a.z);
    const steps = Math.max(1, Math.ceil(len / AMBUSH.shun));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      driveSpots.push({
        x: a.x + (a.px - a.x) * t,
        y: a.y + (a.py - a.y) * t,
        z: a.z + (a.pz - a.z) * t,
      });
    }
  }
  return driveSpots.length ? avoidDrive : undefined;
}

/**
 * One tick of holding and firing at where its target went out of sight (its focus, kept
 * up to date by mates who see it): aimed, in short bursts with pauses, and only while its
 * rounds would land on the cover there rather than on a wall in front of it.
 */
function suppress(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
): boolean {
  const w = heldWeapon(c)!;
  const def = weaponDef(items, w.item);
  const tx = ai.focusX;
  const ty = ai.focusY + MOVEMENT.standHeight * 0.6;
  const tz = ai.focusZ;
  const across = hypot(tx - c.x, tz - c.z);
  const settled = ai.skill.aimSettled * DEG;
  ai.aimError = settled + (ai.aimError - settled) * dexp(-DT / ai.skill.aimSettle);
  aimAt(state, c, ai, tx, ty, tz, holdError(c, def));
  ai.input.aim = across > AI.aimDownRange;
  reloadIfLow(state, c, items, 0.3);
  const ready =
    w.mag > 0 &&
    w.reloading === 0 &&
    across <= statAt('range', def.stats.range) &&
    Math.abs(angleDiff(c.yaw, aimYaw)) < AI.fireCone * DEG;
  const lands = landsNear(world, c, tx, ty, tz);
  if (ai.burst <= 0 && ai.pause <= 0 && ready && lands) {
    const rounds = Math.round(
      nextRange(state.rng, TACTICS.suppressBurst[0], TACTICS.suppressBurst[1]),
    );
    ai.burst = def.fireMode === 'semi' ? DT / 2 : ((rounds - 0.5) * 60) / def.rpm;
  }
  if (ai.burst > 0) {
    const target = entityById(state, ai.target);
    ai.input.fire = ready && (!target || clearOfAllies(state, c, target, tx, ty, tz));
    ai.burst -= DT;
    if (ai.burst <= 0)
      ai.pause = nextRange(state.rng, TACTICS.suppressPause[0], TACTICS.suppressPause[1]);
  } else {
    ai.pause -= DT;
  }
  return lands;
}

/**
 * A holder's better spot (2026-11-08): one c can walk to within vantageRadius, not too near
 * where it lost its target nor another's spot, from which a shot at that spot gets within
 * coverSlack of it, standing. The nearest of vantageSamples tried, into ai.vantage. One ray
 * per spot tried.
 */
function findVantage(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const ty = ai.focusY + MOVEMENT.standHeight * 0.6;
  // By something solid first (AI-32), the nearest it can fire from; else spots at random.
  const marked = coverNodes(
    nav,
    c,
    here,
    c.x,
    c.y,
    c.z,
    TACTICS.vantageRadius,
    ai.focusX,
    ai.focusZ,
  );
  for (let i = 0; i < marked; i++) {
    const n = coverList[i]!;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    if (coverDist[i]! < 1.5 || hypot(x - ai.focusX, z - ai.focusZ) < TACTICS.vantageMin) continue;
    if (taken(state, c, x, z)) continue;
    if (!landsFrom(world, x, y + eye, z, ai.focusX, ty, ai.focusZ)) continue;
    if (ai.vantage) {
      ai.vantage.x = x;
      ai.vantage.y = y;
      ai.vantage.z = z;
    } else ai.vantage = { x, y, z };
    return true;
  }
  let best = Infinity;
  for (let i = 0; i < TACTICS.vantageSamples; i++) {
    const r = nextRange(state.rng, 1.5, TACTICS.vantageRadius);
    const a = nextFloat(state.rng) * Math.PI * 2;
    const n = nav.nearest(c.x + dcos(a) * r, c.y, c.z + dsin(a) * r);
    if (n < 0 || nav.component[n] !== nav.component[here]) continue;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    const d = hypot(x - c.x, z - c.z);
    if (d >= best || hypot(x - ai.focusX, z - ai.focusZ) < TACTICS.vantageMin) continue;
    if (taken(state, c, x, z)) continue;
    if (!landsFrom(world, x, y + eye, z, ai.focusX, ty, ai.focusZ)) continue;
    best = d;
    if (ai.vantage) {
      ai.vantage.x = x;
      ai.vantage.y = y;
      ai.vantage.z = z;
    } else ai.vantage = { x, y, z };
  }
  return best < Infinity;
}

/** Whether a shot from c's eye at (x, y, z) gets at least within coverSlack of it. */
function landsNear(world: CollisionWorld, c: Character, x: number, y: number, z: number): boolean {
  return landsFrom(world, c.x, eyeHeight(c), c.z, x, y, z);
}

/** Whether a shot from (ox, oy, oz) at (x, y, z) gets at least within coverSlack of it. */
function landsFrom(
  world: CollisionWorld,
  ox: number,
  oy: number,
  oz: number,
  x: number,
  y: number,
  z: number,
): boolean {
  const dx = x - ox;
  const dy = y - oy;
  const dz = z - oz;
  const d = hypot3(dx, dy, dz);
  if (d < 1e-6) return true;
  if (world.bulletproofWithin(ox, oy, oz, dx / d, dy / d, dz / d, d)) return false;
  const hit = world.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d, undefined, true);
  // And at least half the way, or close to them a wall at its own muzzle would count.
  return hit >= Math.max(d - TACTICS.coverSlack, d / 2);
}

/**
 * Whether to throw a grenade (AI-6; design.md → AI → PMCs → Fighting), on its perception
 * ticks while alert: out of sight of its target for a while but not long, holding the
 * angle or a way up, firing at its cover or in cover (not pushing, flanking, rushing or
 * running from a grenade), at least throwMin from where it was, it
 * now and then picks the first frag it carries, and an arc that lands it by where its
 * target was (throwArc). Only one AI grenade at a time near any spot (the area's token,
 * tokenTaken). Then it turns and throws (throwing).
 */
function considerThrow(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
): void {
  if (ai.seesTarget || ai.flee || ai.toss || (ai.rush ?? 0) > 0) return;
  if (state.tick < (ai.nextThrow ?? 0)) return;
  const a = ai.activity;
  if (a !== 'engage' && a !== 'suppress' && a !== 'hold' && a !== 'cover') return;
  // Pushing in to where it lost its target: it goes in shooting, not throwing.
  if (a === 'engage' && ai.push) return;
  if (ai.unseen < TACTICS.throwAfter || ai.unseen > TACTICS.throwFresh) return;
  if (c.draw > 0 || (c.throwCooldown ?? 0) > 0 || c.mode !== 'ground') return;
  // Nor partway through a med: throwing would drop it.
  if (c.using || (heldWeapon(c)?.reloading ?? 0) > 0) return;
  const target = entityById(state, ai.target);
  if (!target || target.health.dead) return;
  const def = carriedFrag(c, items);
  if (!def) return;
  // Out of reach, a grenade is what it has (2026-11-08): it looks for an arc on every look
  // rather than now and then.
  if (ai.reachable && !chance(state.rng, TACTICS.throwRate * PERCEIVE_DT)) return;
  const x = ai.focusX;
  const y = ai.focusY;
  const z = ai.focusZ;
  if (hypot(x - c.x, z - c.z) < TACTICS.throwMin) return;
  if (tokenTaken(state, items, x, z)) return;
  if (!throwArc(state, world, c, def, x, y, z)) {
    ai.nextThrow = state.tick + Math.round(TACTICS.retry / DT);
    return;
  }
  ai.toss = { item: def.id, x, y, z, yaw: arcYaw, pitch: arcPitch, time: TACTICS.throwTurn };
}

/** The first frag (a grenade that blasts) in reach, pockets then rig, or null. */
function carriedFrag(c: Character, items: ItemDb): GrenadeDef | null {
  for (let g = 0; g < QUICK_GRIDS; g++) {
    const list = carriedGrid(c.gear, g)?.items;
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      const id = list[i]!.item.item;
      if (!throwable(items, id)) continue;
      const def = grenadeDef(items, id);
      if (grenadeEffect(def) === 'frag' && def.damage > 0) return def;
    }
  }
  return null;
}

/**
 * Whether the area's grenade token is taken (design.md → AI → Unreachable player): an AI's
 * blasting grenade is live within tokenRadius of (x, z), or an AI is turning to throw one
 * at a spot that close.
 */
function tokenTaken(state: SimState, items: ItemDb, x: number, z: number): boolean {
  const r = TACTICS.tokenRadius;
  for (const g of state.grenades) {
    if (hypot(g.x - x, g.z - z) > r || grenadeDef(items, g.item).damage <= 0) continue;
    if (entityById(state, g.by)?.ai) return true;
  }
  for (const e of state.entities) {
    const t = e.ai?.toss;
    if (t && !e.health.dead && hypot(t.x - x, t.z - z) <= r) return true;
  }
  return false;
}

// What throwArc found: the look to throw along (before the loft).
let arcYaw = 0;
let arcPitch = 0;
// Where predictThrow says a grenade ends up.
const landed = { x: 0, y: 0, z: 0 };
// Of the distance to the spot, how far each arc tried aims: at it, then short, since a
// grenade hops and rolls on after it lands.
const ARC_SHORT = [1, 0.9, 0.8, 0.7, 0.55] as const;

/**
 * A throw from c's eye that ends up, bounces and all (predictThrow), within throwSlack of
 * (x, y, z) (feet height) with a clear line from there to its middle, so the blast reaches
 * it: straight at it if that does, else lobbed over cover (if the ceiling allows), each
 * aimed at the spot and then short of it. Into arcYaw, arcPitch.
 */
function throwArc(
  state: SimState,
  world: CollisionWorld,
  c: Character,
  def: GrenadeDef,
  x: number,
  y: number,
  z: number,
): boolean {
  const dx = x - c.x;
  const dz = z - c.z;
  const d = hypot(dx, dz);
  if (d < 1e-3) return false;
  const h = y + 0.1 - eyeHeight(c);
  const v = def.throwSpeed;
  const g = GRENADE.gravity;
  const yaw = datan2(-dx, -dz);
  const ty = y + MOVEMENT.standHeight * 0.5;
  for (let sign = -1; sign <= 1; sign += 2) {
    for (const k of ARC_SHORT) {
      // Launch angles reaching (kd, h) at speed v: tan θ = (v² ∓ √(v⁴ − g(g(kd)² + 2hv²))) / (g kd).
      const r = d * k;
      const disc = v * v * v * v - g * (g * r * r + 2 * h * v * v);
      if (disc < 0) continue;
      const pitch = datan((v * v + sign * Math.sqrt(disc)) / (g * r)) - GRENADE.loft;
      if (pitch > MOVEMENT.pitchLimit || pitch < -MOVEMENT.pitchLimit) continue;
      if (arcLands(state, world, c, def, yaw, pitch, x, y, z, ty)) return true;
    }
  }
  // The sums leave out the loft's lift and the hops after landing, so near the edge of its
  // reach (onto a roof, say) they can all miss when other pitches don't (2026-11-08): then
  // it tries pitches across the whole range.
  for (let pitch = ARC_SWEEP[0]; pitch <= ARC_SWEEP[1]; pitch += ARC_SWEEP[2])
    if (arcLands(state, world, c, def, yaw, pitch, x, y, z, ty)) return true;
  return false;
}

/** Pitches swept when the worked-out arcs miss: from, to, step (radians). */
const ARC_SWEEP = [-0.2, 1.3, 0.08] as const;

/**
 * Whether a throw along yaw, pitch ends up within throwSlack of (x, y, z) and level with it,
 * where its blast sees the spot's middle (ty). If so, into arcYaw, arcPitch.
 */
function arcLands(
  state: SimState,
  world: CollisionWorld,
  c: Character,
  def: GrenadeDef,
  yaw: number,
  pitch: number,
  x: number,
  y: number,
  z: number,
  ty: number,
): boolean {
  predictThrow(world, c, def, yaw, pitch, landed);
  if (hypot(landed.x - x, landed.z - z) > TACTICS.throwSlack) return false;
  if (Math.abs(landed.y - y) > 1.5) return false;
  // Where it lands sees the spot (lifted off the surface, as a blast is).
  const ly = landed.y + GRENADE.lift;
  if (!clearLine(world, landed.x, ly, landed.z, x, ty, z, true)) return false;
  if (smokeBlocks(state.smokes, landed.x, ly, landed.z, x, ty, z)) return false;
  arcYaw = yaw;
  arcPitch = pitch;
  return true;
}

// Where throwing wants it to look.
let tossYaw = 0;
let tossPitch = 0;

/**
 * One tick of getting a grenade away: standing still (crouched behind low cover), it turns
 * to the throw's look (allowing for its recoil, which the throw adds) and lets go on the
 * tick its turn gets there. Seeing its
 * target again, not alert any more, or too long turning, it doesn't. Returns whether it's
 * still about it; the rest of what it was doing waits meanwhile.
 */
function throwing(state: SimState, c: Character, ai: AiState): boolean {
  const t = ai.toss!;
  t.time -= DT;
  if (t.time <= 0 || ai.seesTarget || ai.awareness !== 'alert') {
    ai.toss = null;
    return false;
  }
  tossYaw = t.yaw - c.recoilYaw;
  tossPitch = t.pitch - c.recoilPitch;
  // In the stance the arc was worked out from: crouched behind low cover stays down.
  ai.input.crouch = ai.activity === 'cover' && ai.coverLow;
  const step = AI.alertTurnRate * DT;
  if (
    Math.abs(angleDiff(c.yaw, tossYaw)) <= step &&
    Math.abs(c.pitch - tossPitch) <= step &&
    hypot(c.vx, c.vz) < AI.stuckSpeed
  ) {
    ai.input.throw = true;
    ai.input.grenade = t.item;
    ai.toss = null;
    ai.nextThrow = state.tick + Math.round(TACTICS.throwGap / DT);
    ai.hasGoal = false;
  }
  return true;
}

/** Whether the squad's leader is at its current stop (arrived there, not yet moved on). */
function atStop(sq: SquadState): boolean {
  return sq.stop >= 0 && sq.visited[sq.visited.length - 1] === sq.stop;
}

/** The leader is done with its stop (or gives it up): on to the next. */
function endStop(state: SimState, ai: AiState): void {
  const sq = squadState(state, ai.squad);
  // Out another way than it came in by (AI-25), where it came in by a door.
  if (sq && atStop(sq) && ai.inStop === sq.stop && ai.inDoor)
    ai.leaveTill = state.tick + Math.round(PLACE.leaveFor / DT);
  if (sq && atStop(sq)) sq.stop = -1;
  ai.viewed = ai.held = ai.signs = ai.inStop = undefined;
  ai.overlook = false;
  ai.leanTo = undefined;
  ai.activity = 'route';
  ai.loot = null;
  ai.legSet = false;
  ai.hasGoal = false;
}

/**
 * A squad's leader on its route (AI rework session 4): a body its squad killed nearby
 * first, then on to its stop (picking one when it needs to), or to its extraction once
 * it's leaving. Arriving, it searches a loot spot or watches a choke. Returns its heading.
 */
function walkRoute(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  sq: SquadState,
): number {
  // Little time left: straight out, whatever it was doing.
  if (!sq.leaving && sq.extract && timeLeft(state) < ROUTES.leaveBy) {
    sq.leaving = true;
    ai.legSet = false;
  }
  if (!ai.legSet) {
    const body = pickBody(state, c, sq, nav);
    if (body) {
      ai.activity = 'loot';
      ai.loot = body;
      ai.timer = ROUTES.lootMax;
      ai.hasGoal = false;
      return c.yaw;
    }
    if (!sq.leaving && ai.reroute) {
      const n = nearestStop(state, sq, c, nav);
      if (n >= 0) sq.stop = n;
    }
    ai.reroute = false;
    // Time to go after this stop.
    if (!sq.leaving && sq.stop < 0 && sq.extract && sq.leaveTick >= 0 && state.tick >= sq.leaveTick)
      sq.leaving = true;
    // Out by an extraction it can walk into now: one behind a door still shut (a switch
    // nobody has used) won't do. With none, it stays in the raid and roams on.
    if (sq.leaving && !chooseExtraction(state, world, sq, c, nav)) {
      sq.leaving = false;
      sq.extract = null;
    }
    if (!sq.leaving && sq.stop < 0) {
      sq.stop = pickStop(state, sq, c, nav);
      if (sq.stop < 0) {
        // Nowhere to go: it stands and looks about for a while.
        ai.activity = 'wait';
        ai.timer = ROUTES.chokeWait[1];
        ai.lookYaw = c.yaw;
        return c.yaw;
      }
    }
    ai.hasGoal = false;
    ai.legSet = true;
    const detour = sq.leaving && ai.detour !== undefined ? state.pois![ai.detour] : undefined;
    if (detour) {
      ai.legX = detour.x;
      ai.legY = detour.y;
      ai.legZ = detour.z;
    } else if (sq.leaving) {
      ai.legX = sq.exX;
      ai.legY = sq.exY;
      ai.legZ = sq.exZ;
    } else {
      const p = state.pois![sq.stop]!;
      ai.legX = p.x;
      ai.legY = p.y;
      ai.legZ = p.z;
      // A spot within the stop's radius (a loot spot's searching starts from wherever).
      const r = p.kind === 'choke' ? p.radius : Math.min(p.radius, 2);
      if (r > 0 && randomSpotNear(state, c, nav, p.x, p.y, p.z, r)) {
        ai.legX = spotX;
        ai.legY = spotY;
        ai.legZ = spotZ;
      }
    }
  }
  // Out of time: straight out at a run, as ever. Otherwise its pace is the ground's (AI-23),
  // leaving or not.
  const late = sq.leaving && timeLeft(state) < ROUTES.leaveBy;
  // Stopped to look or listen, or for its squad to cross: standing, its path kept.
  if (!late && (halted(state, ai) || regrouping(state, c, ai))) return haltLook;
  const r = moveTo(
    state,
    c,
    ai,
    nav,
    ai.legX,
    ai.legY,
    ai.legZ,
    AI.walkPace,
    false,
    AI.arrive,
    ROUTES.greed,
    bossAvoid(state) ?? leaveAvoid(state, ai),
  );
  if (r === 'moving') {
    if (!late) return travel(state, c, ai, world, nav, sq);
    ai.dash = 0;
    sprintOpen(ai);
    sprintRoute(state, ai, sq, hypot(ai.legX - c.x, ai.legZ - c.z));
    return moveYaw;
  }
  ai.dash = 0;
  // The end of a path that got only part way (a long way round): on from here.
  const short = r === 'failed' || hypot(ai.legX - c.x, ai.legZ - c.z) > ROUTES.partial;
  if (r === 'arrived' && short) {
    ai.legTries = (ai.legTries ?? 0) + 1;
    if (ai.legTries <= ROUTES.partialTries) return moveYaw;
  }
  ai.legTries = 0;
  ai.legSet = false;
  if (sq.leaving) {
    if (ai.detour !== undefined && !short) {
      // Round the way that wouldn't go: now for the extraction again.
      ai.detour = undefined;
      return c.yaw;
    }
    if (short) {
      // The way out keeps stopping short (too far to plan in one go, or a dead end): by
      // way of another stop, a few times, before it gives up and roams on.
      ai.detours = (ai.detours ?? 0) + 1;
      const via = ai.detours <= ROUTES.detours ? pickStop(state, sq, c, nav) : -1;
      if (via >= 0) {
        ai.detour = via;
        return c.yaw;
      }
      ai.detour = undefined;
      sq.leaving = false;
      sq.extract = null;
      return c.yaw;
    }
    ai.detours = 0;
    ai.activity = 'extract';
    return c.yaw;
  }
  sq.visited.push(sq.stop);
  if (r === 'failed') {
    sq.stop = -1;
    return c.yaw;
  }
  const p = state.pois![sq.stop]!;
  if (p.kind === 'loot') {
    ai.activity = 'loot';
    ai.loot = null;
    ai.timer = ROUTES.lootMax;
    // The way it came in (AI-25): the doorway it has just come through, else where it
    // stopped to watch the place from.
    if (ai.doorTick !== undefined && state.tick - ai.doorTick <= PLACE.doorFresh / DT) {
      ai.inStop = sq.stop;
      ai.inX = ai.doorX!;
      ai.inY = ai.doorY!;
      ai.inZ = ai.doorZ!;
      ai.inDoor = true;
    }
    // Signs of someone, or wary still of a threat that was near here (AI-27).
    const uneasy =
      wary(ai, state.tick) && hypot(ai.heardX! - p.x, ai.heardZ! - p.z) < READ.waryNear;
    if (ai.signs !== sq.stop && (uneasy || signsAt(state, c, world, sq, p)))
      readSigns(state, ai, sq, p, uneasy);
  } else {
    ai.activity = 'wait';
    ai.timer = nextRange(state.rng, ROUTES.chokeWait[0], ROUTES.chokeWait[1]);
    ai.lookYaw = c.yaw;
  }
  return c.yaw;
}

const AHEAD_OPEN = 1;
const AHEAD_TUCKED = 2;
const AHEAD_CROSSING = 4;
const AHEAD_DOOR = 8;

/**
 * The ground under a traveller and ahead on its path (TRAVEL), as AHEAD_* bits: whether
 * it's on open ground or tucked in by something, whether a crossing worth running starts
 * here or just ahead, and whether a doorway is right ahead.
 */
function groundAhead(c: Character, ai: AiState, world: CollisionWorld, nav: NavGrid): number {
  const open = TRAVEL.open / nav.cellSize;
  const here = nav.nearest(c.x, c.y, c.z);
  const clear = here < 0 ? 0 : nav.clearance[here]!;
  let flags = clear >= open ? AHEAD_OPEN : 0;
  if (clear <= TRAVEL.tucked / nav.cellSize) flags |= AHEAD_TUCKED;
  if (!ai.hasGoal) return flags;
  if (blindAhead(c, ai, world, false, TRAVEL.doorAhead)) flags |= AHEAD_DOOR;
  // Along the path: where open ground starts (here, if it's on it) and how far it goes on.
  let start = flags & AHEAD_OPEN ? 0 : -1;
  let end = 0;
  let x = c.x;
  let y = c.y;
  let z = c.z;
  let gone = 0;
  walk: for (let i = ai.pathIndex * 3; i + 2 < ai.path.length; i += 3) {
    const dx = ai.path[i]! - x;
    const dy = ai.path[i + 1]! - y;
    const dz = ai.path[i + 2]! - z;
    const leg = hypot(dx, dz);
    const n = Math.max(1, Math.ceil(leg / TRAVEL.step));
    for (let k = 1; k <= n; k++) {
      gone += leg / n;
      const node = nav.nearest(x + (dx * k) / n, y + (dy * k) / n, z + (dz * k) / n);
      const o = node >= 0 && nav.clearance[node]! >= open;
      if (o) {
        if (start < 0) start = gone;
        end = gone;
      } else if (start >= 0 || gone > TRAVEL.edgeAhead) break walk;
      if (gone >= TRAVEL.scan) break walk;
    }
    x += dx;
    y += dy;
    z += dz;
  }
  if (start >= 0 && end - start >= TRAVEL.dashMin) flags |= AHEAD_CROSSING;
  return flags;
}

// Where a halted traveller looks (halted).
let haltLook = 0;

/** Whether it's standing at a halt (TRAVEL): its look left in haltLook, and it isn't stuck. */
function halted(state: SimState, ai: AiState): boolean {
  const left = (ai.haltTill ?? 0) - state.tick;
  if (left <= 0) return false;
  ai.stuck = 0;
  haltLook = ai.haltYaw! + dsin(left * DT * TRAVEL.sweepRate) * ai.haltSweep!;
  return true;
}

/**
 * A leader across a crossing, its halt over, waiting on for a follower still further than
 * SQUAD.regroup (AI-24): looking about as at the halt. Over at waitTill, or once they're up.
 */
function regrouping(state: SimState, c: Character, ai: AiState): boolean {
  if (ai.waitTill === undefined) return false;
  if (state.tick < ai.waitTill)
    for (const e of state.entities) {
      const m = e.ai;
      if (!m || e === c || m.squad !== ai.squad || e.health.dead || m.activity !== 'follow')
        continue;
      if (hypot(e.x - c.x, e.z - c.z) <= SQUAD.regroup) continue;
      ai.stuck = 0;
      haltLook =
        ai.haltYaw! + dsin((ai.waitTill - state.tick) * DT * TRAVEL.sweepRate) * ai.haltSweep!;
      return true;
    }
  ai.waitTill = undefined;
  return false;
}

/** Stops it this tick for a time in `range`, looking about `yaw`, `sweep` degrees either way. */
function halt(
  state: SimState,
  ai: AiState,
  range: readonly [number, number],
  yaw: number,
  sweep: number,
): number {
  ai.haltTill = state.tick + Math.round(nextRange(state.rng, range[0], range[1]) / DT);
  ai.haltYaw = yaw;
  ai.haltSweep = sweep * DEG;
  wishX = wishZ = 0;
  return yaw;
}

/**
 * A squad's leader on the move along its route (AI-23): moveTo has set its way this tick.
 * It stops before a doorway, and at the edge of open ground to look over it; runs the
 * crossing and stops again by the first thing across; stops to listen now and then; and
 * walks, looking about, the rest. Near its stop or something it heard it only walks.
 * Returns its heading.
 */
function travel(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  sq: SquadState,
): number {
  const tick = state.tick;
  if (ai.ahead === undefined || (tick + c.id) % AI.perceiveEvery === 0)
    ai.ahead = groundAhead(c, ai, world, nav);
  const ahead = ai.ahead;
  const onOpen = (ahead & AHEAD_OPEN) !== 0;
  const toStop = hypot(ai.legX - c.x, ai.legZ - c.z);
  const careful =
    toStop < TRAVEL.nearStop ||
    (heardFresh(ai, tick) && hypot(ai.heardX! - c.x, ai.heardZ! - c.z) < TRAVEL.heardNear);
  const rested = ai.haltTill === undefined || tick >= ai.haltTill + TRAVEL.haltGap / DT;

  if (ahead & AHEAD_DOOR && tick >= (ai.doorTill ?? 0)) {
    ai.doorTill = tick + Math.round(TRAVEL.doorAgain / DT);
    ai.dash = 0;
    ai.ahead = undefined;
    // About where the doorway is, for the way it came in to a place (AI-25).
    ai.doorX = c.x - dsin(moveYaw) * TRAVEL.doorAhead;
    ai.doorY = c.y;
    ai.doorZ = c.z - dcos(moveYaw) * TRAVEL.doorAhead;
    ai.doorTick = tick;
    return halt(state, ai, TRAVEL.doorHalt, moveYaw, TRAVEL.doorSweep);
  }

  // A loot stop in sight for the first time, from short of it: it stops to watch it (AI-25).
  const stop = !sq.leaving && sq.stop >= 0 ? state.pois![sq.stop] : undefined;
  if (
    stop?.kind === 'loot' &&
    ai.viewed !== sq.stop &&
    toStop <= PLACE.viewRange &&
    toStop >= PLACE.viewMin &&
    (!onOpen || toStop < PLACE.viewMin + PLACE.viewLate) &&
    (tick + c.id) % AI.perceiveEvery === 0 &&
    clearLine(world, c.x, eyeHeight(c), c.z, stop.x, stop.y + 1, stop.z)
  ) {
    ai.viewed = sq.stop;
    ai.dash = 0;
    ai.inStop = sq.stop;
    ai.inX = c.x;
    ai.inY = c.y;
    ai.inZ = c.z;
    ai.inDoor = false;
    const yaw = halt(state, ai, PLACE.viewHalt, yawTo(c, stop.x, stop.z), PLACE.viewSweep);
    // A careful squad looks longer, an aggressive one barely stops (AI-33).
    ai.haltTill = tick + Math.round((ai.haltTill! - tick) * temperOf(sq).view);
    if (signsAt(state, c, world, sq, stop)) {
      readSigns(state, ai, sq, stop);
      ai.haltTill = tick + (ai.haltTill! - tick) * PLACE.signsLonger;
    }
    return yaw;
  }

  if (ai.dash) {
    if (careful) ai.dash = 0;
    else if (ai.dash === 1) {
      // Setting off: out on it, or the crossing has gone (a new path).
      if (onOpen) ai.dash = 2;
      else if (!(ahead & AHEAD_CROSSING)) ai.dash = 0;
    } else if (onOpen) ai.dash = 2;
    else if (ai.dash === 2) {
      ai.dash = 3;
      ai.runTill = tick + Math.round(TRAVEL.runIn / DT);
    }
    if (ai.dash === 3 && (ahead & AHEAD_TUCKED || tick >= ai.runTill!)) {
      ai.dash = 0;
      if (rested) {
        const yaw = halt(state, ai, TRAVEL.coverHalt, moveYaw, TRAVEL.coverSweep);
        // And for the rest of its squad to come across (AI-24).
        ai.waitTill = ai.haltTill! + Math.round(SQUAD.coverWait / DT);
        return yaw;
      }
    }
    if (ai.dash) {
      // Not while moveTo has it turning to face its way first.
      const w = hypot(wishX, wishZ);
      if (w > 0.5 && ai.skill.sprints) {
        wishX /= w;
        wishZ /= w;
        ai.input.sprint = true;
      }
      return moveYaw;
    }
  } else if (!careful && ahead & AHEAD_CROSSING) {
    if (onOpen || !rested) ai.dash = onOpen ? 2 : 1;
    else {
      ai.dash = 1;
      return halt(state, ai, TRAVEL.edgeHalt, moveYaw, TRAVEL.edgeSweep);
    }
    return moveYaw;
  }

  if (ai.listenAt === undefined) ai.listenAt = tick + listenGap(state, ai, sq, toStop);
  if (tick >= ai.listenAt && !onOpen && rested && !sq.leaving) {
    ai.listenAt = tick + listenGap(state, ai, sq, toStop);
    return halt(state, ai, TRAVEL.listenHalt, c.yaw, TRAVEL.listenSweep);
  }
  return moveYaw + glanceOff(state, c, ai, world);
}

/**
 * Whether c sees signs of someone at a stop (AI-25): a body that isn't its squad's kill, or
 * a container there searched by someone else, in sight within PLACE.signRange of the stop.
 */
function signsAt(
  state: SimState,
  c: Character,
  world: CollisionWorld,
  sq: SquadState,
  stop: Poi,
): boolean {
  const eye = eyeHeight(c);
  for (const e of state.entities) {
    if (!e.health.dead || sq.kills.includes(e.id)) continue;
    if (hypot(e.x - stop.x, e.z - stop.z) > PLACE.signRange) continue;
    if (clearLine(world, c.x, eye, c.z, e.x, e.y + 0.4, e.z)) return true;
  }
  for (const l of state.loot) {
    if (!l.searched || sq.looted.includes(l.id)) continue;
    if (Math.abs(l.y - stop.y) > ROUTES.lootRise) continue;
    if (hypot(l.x - stop.x, l.z - stop.z) > stop.radius) continue;
    if (clearLine(world, c.x, eye, c.z, l.x, l.y + 0.6, l.z)) return true;
  }
  // A door the squad shut, open again (AI-39): someone has been through.
  if (DOORS.on && sq.shut)
    for (let k = 0; k < sq.shut.length; k++) {
      const j = sq.shut[k]!;
      const d = world.doors[j];
      if (!d || !state.doors[j]?.open) continue;
      if (hypot(d.x - stop.x, d.z - stop.z) > PLACE.signRange) continue;
      if (!clearLine(world, c.x, eye, c.z, d.x, d.y + 1, d.z)) continue;
      sq.shut.splice(k, 1);
      return true;
    }
  return false;
}

/** Its squad opened door i itself: no sign of anyone, then. */
function unshut(state: SimState, ai: AiState, i: number): void {
  const shut = squadState(state, ai.squad)?.shut;
  const k = shut ? shut.indexOf(i) : -1;
  if (k >= 0) shut!.splice(k, 1);
}

/**
 * Shuts the door its leader l came in to their stop by (AI-39), once everyone of the squad
 * is inside: to the middle of the doorway from inside, and shut. True while it's at it
 * (moveYaw set); once a stop.
 */
function shutBehind(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  l: AiState,
  sq: SquadState,
): boolean {
  if (!DOORS.on || !ai.skill.contact || sq.stop < 0 || ai.shutFor === sq.stop) return false;
  if (l.inStop !== sq.stop || !l.inDoor || l.inX === undefined) return false;
  const stop = state.pois![sq.stop]!;
  if (ai.shutDoor === undefined) {
    if ((state.tick + c.id) % AI.perceiveEvery !== 0) return false;
    let best = -1;
    let bestD = Infinity;
    const n = world.doorsNear(l.inX, l.inZ!, DOORS.find);
    for (let k = 0; k < n; k++) {
      const j = world.near[k]!;
      const d = world.doors[j]!;
      if (Math.abs(d.y - l.inY!) > 1 || !shuts(state, world, j)) continue;
      const far = hypot(d.x - l.inX, d.z - l.inZ!);
      if (far < bestD) {
        bestD = far;
        best = j;
      }
    }
    if (best < 0) {
      ai.shutFor = sq.stop;
      return false;
    }
    // Everyone inside first: on the stop's side of it.
    const d = world.doors[best]!;
    const inside = doorSide(d, stop.x, stop.z);
    for (const e of state.entities)
      if (e.ai && e.ai.squad === ai.squad && !e.health.dead && doorSide(d, e.x, e.z) !== inside)
        return false;
    ai.shutDoor = best;
    ai.shutTill = state.tick + Math.round(DOORS.shutMost / DT);
    ai.hasGoal = false;
  }
  const j = ai.shutDoor;
  const d = world.doors[j]!;
  const done = (): boolean => {
    ai.shutFor = sq.stop;
    ai.shutDoor = ai.shutTill = undefined;
    ai.hasGoal = false;
    return false;
  };
  if (!shuts(state, world, j) || state.tick >= ai.shutTill!) return done();
  const side = doorSide(d, stop.x, stop.z) ? 1 : -1;
  const x = d.x + dsin(d.yaw) * side * DOORS.shutFrom;
  const z = d.z + dcos(d.yaw) * side * DOORS.shutFrom;
  if (hypot(x - c.x, z - c.z) > 0.5) {
    if (moveTo(state, c, ai, nav, x, d.y, z, AI.walkPace, false, 0.4) === 'moving') return true;
    if (hypot(x - c.x, z - c.z) > DOORS.shutFrom + 0.6) return done();
  }
  if (closeDoor(state, world, c, j)) {
    (sq.shut ??= []).push(j);
    if (sq.shut.length > DOORS.keep) sq.shut.shift();
    return done();
  }
  // Someone in the doorway: it waits, facing it.
  moveYaw = yawTo(c, d.x, d.z);
  return true;
}

/** Whether it expects someone behind a closed door on its way (AI-39). */
function expectsSomeone(state: SimState, c: Character, ai: AiState): boolean {
  if (ai.flee || ai.toss || ai.breaking || ai.activity === 'takeCover') return false;
  if (ai.awareness === 'alert') return !ai.seesTarget;
  if (ai.awareness !== 'unaware') return true;
  if (ai.signs !== undefined) return true;
  return (
    wary(ai, state.tick) &&
    heardFresh(ai, state.tick) &&
    hypot(ai.heardX! - c.x, ai.heardZ! - c.z) < DOORS.expectNear
  );
}

/**
 * Through a closed door from the side of its frame (AI-39): a PMC that expects someone
 * behind the door ahead on its path (path index i, or −1 while it isn't walking one) steps
 * beside the frame, opens it from there and looks in before it goes on. True while it's at
 * it: this tick's stick and facing are then its own.
 */
function sideOfDoor(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
  i: number,
): boolean {
  if (!DOORS.on || !ai.skill.contact) return false;
  const tick = state.tick;
  if (ai.stack === undefined) {
    if (i < 0 || !expectsSomeone(state, c, ai)) return false;
    const j = doorAhead(state, world, c, ai.path[i]!, ai.path[i + 2]!, DOORS.from);
    if (j < 0 || j === ai.stacked) return false;
    const d = world.doors[j]!;
    const cs = dcos(d.yaw);
    const sn = dsin(d.yaw);
    const mine = doorSide(d, c.x, c.z) ? 1 : -1;
    // Along the frame, the side it's nearer first.
    const along = cs * (c.x - d.x) - sn * (c.z - d.z) >= 0 ? 1 : -1;
    let found = false;
    for (let k = 0; k < 2 && !found; k++) {
      const ax = (k === 0 ? along : -along) * (d.width / 2 + DOORS.side);
      const az = mine * DOORS.back;
      const x = d.x + cs * ax + sn * az;
      const z = d.z - sn * ax + cs * az;
      const node = nav.nearest(x, c.y, z);
      if (node < 0 || hypot(nav.nodeX(node) - x, nav.nodeZ(node) - z) > 0.6) continue;
      if (!clearLine(world, c.x, c.y + 0.9, c.z, x, c.y + 0.9, z)) continue;
      ai.stackX = x;
      ai.stackZ = z;
      found = true;
    }
    if (!found) {
      ai.stacked = j;
      return false;
    }
    ai.stack = j;
    ai.stackTill = tick + Math.round(DOORS.most / DT);
    ai.stackOpen = undefined;
  }
  const j = ai.stack;
  const d = world.doors[j]!;
  const s = state.doors[j]!;
  const end = (): boolean => {
    ai.stacked = j;
    ai.stack = ai.stackOpen = undefined;
    return false;
  };
  if (c.health.dead || ai.seesTarget || s.locked || s.gone) return end();
  if (ai.stackOpen === undefined && tick >= ai.stackTill!) return end();
  const input = ai.input;
  let wx = 0;
  let wz = 0;
  if (ai.stackOpen === undefined) {
    const dx = ai.stackX! - c.x;
    const dz = ai.stackZ! - c.z;
    const far = hypot(dx, dz);
    if (s.open) ai.stackOpen = tick + Math.round(DOORS.look / DT);
    else if (far > 0.25) {
      wx = (dx / far) * AI.walkPace;
      wz = (dz / far) * AI.walkPace;
    } else {
      useDoor(state, world, items, c, j);
      if (!state.doors[j]!.open) return end();
      unshut(state, ai, j);
      ai.stackOpen = tick + Math.round(DOORS.look / DT);
    }
  } else if (tick >= ai.stackOpen) return end();
  // Aimed in through the doorway, from beside it.
  const mine = doorSide(d, c.x, c.z) ? 1 : -1;
  const lx = d.x - dsin(d.yaw) * mine * 1.5;
  const lz = d.z - dcos(d.yaw) * mine * 1.5;
  input.yaw = turnToward(c.yaw, yawTo(c, lx, lz), AI.alertTurnRate * DT);
  input.fire = input.sprint = input.slide = input.crouch = false;
  input.aim = true;
  input.lean = 0;
  const sy = dsin(input.yaw);
  const cy = dcos(input.yaw);
  input.moveX = cy * wx - sy * wz;
  input.moveY = -(sy * wx + cy * wz);
  return true;
}

/** Signs of someone at its stop: it treats the place as somewhere it heard something. */
function readSigns(
  state: SimState,
  ai: AiState,
  sq: SquadState,
  stop: Poi,
  /** Wary already of something near: that stays what it heard. */
  uneasy = false,
): void {
  ai.signs = sq.stop;
  if (uneasy) return;
  // A body or a searched container makes it wary too (AI-27).
  if (reads(ai)) markWary(state, ai, stop.x, stop.z);
  ai.heardX = stop.x;
  ai.heardZ = stop.z;
  ai.heardTick = state.tick;
}

/**
 * Done searching a stop, the leader may hold a spot over the way it came in (AI-25): the
 * nearest of the grid's cover near the stop that sees it. Once a stop; true if it holds.
 */
function overlook(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  sq: SquadState,
  stop: Poi,
): boolean {
  if (ai.held === sq.stop || ai.inStop !== sq.stop || sq.leaving) return false;
  ai.held = sq.stop;
  const temper = temperOf(sq);
  const likely =
    (ai.signs === sq.stop ? PLACE.holdSigns : stop.major ? PLACE.holdMajor : PLACE.holdChance) *
    temper.hold;
  if (!chance(state.rng, Math.min(1, likely))) return false;
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const n = coverNodes(
    nav,
    c,
    here,
    stop.x,
    stop.y,
    stop.z,
    PLACE.holdRadius,
    ai.inX!,
    ai.inZ!,
    0,
    0,
    2,
    true,
  );
  for (let i = 0; i < n; i++) {
    const node = coverList[i]!;
    const x = nav.nodeX(node);
    const y = nav.nodeY(node);
    const z = nav.nodeZ(node);
    if (hypot(x - ai.inX!, z - ai.inZ!) < PLACE.holdOff || taken(state, c, x, z)) continue;
    // Seen over what it stands behind, or round its corner leaning (AI-32b).
    const lean = clearLine(world, x, y + eye, z, ai.inX!, ai.inY! + 1, ai.inZ!)
      ? 0
      : leanSees(world, x, y, z, ai.inX!, ai.inY! + 1, ai.inZ!);
    if (lean === 0 && !clearLine(world, x, y + eye, z, ai.inX!, ai.inY! + 1, ai.inZ!)) continue;
    ai.leanTo = lean || undefined;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    ai.overlook = true;
    ai.activity = 'wait';
    ai.timer = nextRange(state.rng, PLACE.holdTime[0], PLACE.holdTime[1]) * temper.holdTime;
    ai.hasGoal = false;
    return true;
  }
  return false;
}

// leaveAvoid's one spot, and the avoid it hands out.
const leaveSpot = { x: 0, y: 0, z: 0 };
const avoidLeave: Avoid = { spots: [leaveSpot], radius: PLACE.leaveRadius, cost: PLACE.leaveCost };

/** Off the doorway it came in by, for a while after a stop (AI-25, PLACE.leaveFor). */
function leaveAvoid(state: SimState, ai: AiState): Avoid | undefined {
  if (ai.leaveTill === undefined || state.tick >= ai.leaveTill || ai.inX === undefined)
    return undefined;
  leaveSpot.x = ai.inX;
  leaveSpot.y = ai.inY!;
  leaveSpot.z = ai.inZ!;
  return avoidLeave;
}

/** Ticks to a traveller's next halt to listen: sooner near a major place it's heading for. */
function listenGap(state: SimState, ai: AiState, sq: SquadState, toStop: number): number {
  const major = sq.stop >= 0 && !!state.pois?.[sq.stop]?.major && toStop < TRAVEL.majorNear;
  const [min, max] = TRAVEL.listenEvery;
  // Sooner near a major place, and sooner still while wary (AI-27).
  const rate =
    (major ? TRAVEL.majorRate : 1) *
    (wary(ai, state.tick) ? READ.waryListen : 1) *
    temperOf(sq).listen;
  return Math.round((nextRange(state.rng, min, max) * rate) / DT);
}

/**
 * How far off its heading a walking traveller looks this tick, in radians (TRAVEL.glance*):
 * mostly ahead, and every so often toward what it last heard, behind it, or down the
 * longest view to either side, where someone could be.
 */
function glanceOff(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  /** A follower's side to watch, in radians off the heading (AI-24); left out, the longest view. */
  sector?: number,
): number {
  const tick = state.tick;
  if (tick < (ai.glanceTill ?? 0)) return ai.glance ?? 0;
  const [gapMin, gapMax] = TRAVEL.glanceEvery;
  if (ai.glanceAt === undefined)
    ai.glanceAt = tick + Math.round(nextRange(state.rng, gapMin, gapMax) / DT);
  if (tick < ai.glanceAt) return 0;
  const [forMin, forMax] = TRAVEL.glanceFor;
  ai.glanceTill = tick + Math.round(nextRange(state.rng, forMin, forMax) / DT);
  ai.glanceAt = ai.glanceTill + Math.round(nextRange(state.rng, gapMin, gapMax) / DT);
  const r = nextFloat(state.rng);
  const fresh = heardFresh(ai, tick);
  if (fresh && r < TRAVEL.heardChance) {
    ai.glance = angleDiff(moveYaw, yawTo(c, ai.heardX!, ai.heardZ!));
  } else if (
    r >
    1 -
      (sector === undefined
        ? TRAVEL.behindChance
        : Math.abs(sector) > Math.PI / 2
          ? SQUAD.rearChance
          : SQUAD.behindChance)
  ) {
    ai.glance = Math.PI + nextRange(state.rng, -0.5, 0.5);
  } else if (sector !== undefined) {
    // Its own side (the rear one's, either), as far off its way as it can look and still walk.
    const hand = Math.abs(sector) > Math.PI / 2 ? (r < 0.5 ? 1 : -1) : Math.sign(sector);
    ai.glance = hand * nextRange(state.rng, 30, 55) * DEG;
  } else {
    const eye = eyeHeight(c);
    let best = 0;
    let far = -1;
    for (const side of TRAVEL.glanceSides) {
      const yaw = moveYaw + side * DEG;
      const d = world.raycast(c.x, eye, c.z, -dsin(yaw), 0, -dcos(yaw), TRAVEL.glanceReach);
      // A little chance in it, so equal views aren't always the first.
      const seen = Math.min(d, TRAVEL.glanceReach) + nextFloat(state.rng) * 4;
      if (seen > far) {
        far = seen;
        best = side * DEG;
      }
    }
    ai.glance = best;
  }
  return ai.glance;
}

/** Whether any living squad mate of c is searching something. */
function squadLooting(state: SimState, c: Character): boolean {
  for (const e of state.entities)
    if (e !== c && !e.health.dead && e.ai?.squad === c.ai!.squad && e.ai!.activity === 'loot')
      return true;
  return false;
}

/**
 * A squad member searching (AI rework session 4): walks to a container or body, searches it
 * for a time by how much is in it, and takes what fits into its rig and backpack. The
 * leader goes on to the next thing at its loot spot (or a body), and once there's nothing
 * left waits for the rest (up to ROUTES.lootMax there) before moving on; the others go back
 * to following. Returns its heading.
 */
function lootStep(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): number {
  const sq = squadState(state, ai.squad);
  if (!sq) {
    calmDown(c, ai);
    return c.yaw;
  }
  const leads = squadLeader(state, c) === c;
  // Alone, looking up between containers (AI-25).
  if (leads && halted(state, ai)) return haltLook;
  // Alone, it shuts the door it came in by before it searches (AI-39).
  if (leads && atStop(sq) && followers(state, ai) === 0 && (ai.loot?.search ?? -1) < 0) {
    if (shutBehind(state, c, ai, world, nav, ai, sq)) return moveYaw;
  }
  if (!ai.loot) {
    const stop = atStop(sq) ? state.pois![sq.stop]! : null;
    ai.loot =
      (leads ? pickBody(state, c, sq, nav) : null) ??
      (stop?.kind === 'loot' ? pickContainer(state, c, sq, stop, nav) : null);
    if (!ai.loot) {
      if (!leads) {
        calmDown(c, ai);
      } else if (ai.timer > 0 && squadLooting(state, c)) {
        return lookAround(ai);
      } else if (!stop || !overlook(state, c, ai, world, nav, sq, stop)) {
        endStop(state, ai);
      }
      return c.yaw;
    }
    ai.hasGoal = false;
  }
  const t = ai.loot;
  if (t.search < 0) {
    if (!lootInReach(state, c, t)) {
      const r = moveTo(
        state,
        c,
        ai,
        nav,
        t.x,
        t.y,
        t.z,
        AI.walkPace,
        false,
        AI.arrive,
        ROUTES.greed,
      );
      if (r === 'moving') {
        sprintRoute(state, ai, sq, hypot(t.x - c.x, t.z - c.z));
        return moveYaw;
      }
      if (!lootInReach(state, c, t)) {
        // Can't get to it: give it up.
        doneWith(sq, t);
        ai.loot = null;
        return c.yaw;
      }
    }
    t.search = searchTime(state, t.key);
    ai.hasGoal = false;
  }
  t.search -= DT;
  if (t.search <= 0) {
    if (t.key.startsWith('c:')) searchContainer(state, c, t.key.slice(2), null);
    takeLoot(state, items, c, t.key);
    doneWith(sq, t);
    ai.loot = null;
    // Nobody to watch for it: it looks up before the next (AI-25).
    if (leads && followers(state, ai) === 0) {
      const way = ai.inStop === sq.stop ? yawTo(c, ai.inX!, ai.inZ!) : c.yaw + Math.PI;
      return halt(state, ai, PLACE.between, way, PLACE.betweenSweep);
    }
  }
  return yawTo(c, t.x, t.z);
}

/** A container the squad has searched, or a body: not searched again. */
function doneWith(sq: SquadState, t: LootTarget): void {
  if (t.key.startsWith('c:')) sq.looted.push(t.key.slice(2));
  else {
    const i = sq.kills.indexOf(Number(t.key.slice(2)));
    if (i >= 0) sq.kills.splice(i, 1);
  }
}

/**
 * A follower whose leader is searching a loot spot searches a container there too, and one
 * whose leader is leaving goes into the extraction with it. True if it did either.
 */
function joinLeader(
  state: SimState,
  c: Character,
  ai: AiState,
  leader: Character,
  nav: NavGrid,
): boolean {
  const l = leader.ai!;
  if (l.activity !== 'loot' && l.activity !== 'extract') return false;
  const sq = squadState(state, ai.squad);
  if (!sq) return false;
  if (l.activity === 'extract') {
    // Only from close by: one left far behind follows on until it's caught up.
    if (hypot(leader.x - c.x, leader.z - c.z) > ROUTES.joinExtract) return false;
    ai.activity = 'extract';
    ai.legSet = false;
    return true;
  }
  if ((state.tick + c.id) % AI.perceiveEvery !== 0 || !atStop(sq)) return false;
  const stop = state.pois![sq.stop]!;
  if (stop.kind !== 'loot') return false;
  // The last of the squad keeps watch instead (AI-25; the 'follow' case).
  if (followRank(state, c, ai) === followers(state, ai)) return false;
  const t = pickContainer(state, c, sq, stop, nav);
  if (!t) return false;
  ai.activity = 'loot';
  ai.loot = t;
  ai.hasGoal = false;
  return true;
}

/**
 * Gunfire heard far off (AI rework session 4): the squad's leader turns its route towards
 * it, to the nearest stop that way, without stopping to check. Its squad mates leave it
 * to the leader. Not while it's leaving, fighting or checking something.
 */
function headToward(
  state: SimState,
  c: Character,
  ai: AiState,
  x: number,
  z: number,
  nav: NavGrid,
): void {
  ai.heardX = x;
  ai.heardZ = z;
  ai.heardTick = state.tick;
  if (squadLeader(state, c) !== c) return;
  const sq = squadState(state, ai.squad);
  if (!sq || sq.leaving) return;
  if (ai.activity !== 'route' && ai.activity !== 'wait' && ai.activity !== 'loot') return;
  const i = stopToward(state, c, x, z, nav);
  if (i < 0 || i === sq.stop) return;
  if (atStop(sq) || ai.activity !== 'route') endStop(state, ai);
  sq.stop = i;
  ai.legSet = false;
  ai.hasGoal = false;
}

// Where fleeGrenade wants it to face.
let fleeYaw = 0;
// A flee spot at least this far outside the blast radius counts as safe.
const FLEE_SAFE = 0.5;

/**
 * A grenade close enough to hurt it (not a flash or smoke, nor placed C4), with nothing
 * between it and its eye (it saw it, or heard it land): it sprints for a walkable spot
 * outside the blast that it can reach, the nearest to it, and turns to face the grenade
 * once there. Whatever it was doing waits, planning afresh once the grenade has gone off.
 * Returns whether it's running (or waiting out the blast); false too when there's nowhere
 * to run.
 */
function fleeGrenade(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
): boolean {
  // Jug charges at grenades rather than running (AI-8).
  if (ai.skill.charge) {
    ai.flee = null;
    if ((state.tick + c.id) % AI.perceiveEvery === 0) chargeGrenade(state, c, ai, world);
    return false;
  }
  const eye = eyeHeight(c);
  let found: Grenade | null = null;
  let radius = 0;
  for (const g of state.grenades) {
    // Only what would hurt it: not smoke. Its
    // own and its allies' are run from too (AI-6), though they can't hurt it (health.ts
    // byAlly): it doesn't stand by a grenade.
    const def = grenadeDef(items, g.item);
    if (def.damage <= 0) continue;
    const r = def.radius;
    if (hypot3(g.x - c.x, g.y - c.y, g.z - c.z) > r + AI.fleeMargin) continue;
    if (ai.flee?.grenade !== g.id && !clearLine(world, c.x, eye, c.z, g.x, g.y + 0.1, g.z))
      continue;
    found = g;
    radius = r;
    break;
  }
  if (!found) {
    if (ai.flee) {
      ai.flee = null;
      ai.hasGoal = false;
    }
    return false;
  }
  // A new grenade, or this one has bounced or rolled up to where it was running: run anew.
  const f0 = ai.flee;
  if (f0?.grenade !== found.id || hypot(f0.x - found.x, f0.z - found.z) < radius + FLEE_SAFE) {
    if (!pickFleeSpot(state, c, ai, world, nav, found, radius) && f0?.grenade !== found.id)
      return false;
    ai.hasGoal = false;
  }
  const f = ai.flee!;
  const r = moveTo(state, c, ai, nav, f.x, f.y, f.z, AI.walkPace);
  // Running from it.
  if (r === 'moving') sprintFar(ai, hypot(f.x - c.x, f.z - c.z), 0);
  fleeYaw = r === 'moving' ? moveYaw : yawTo(c, found.x, found.z);
  return true;
}

/**
 * The walkable spot outside a grenade's blast nearest c that c can walk to, one out of the
 * thrower's sight counting AI.fleeHidden nearer, into ai.flee.
 */
function pickFleeSpot(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  g: Grenade,
  radius: number,
): boolean {
  const thrower = entityById(state, g.by);
  const hostileThrower = thrower && !thrower.health.dead && hostile(c, thrower) ? thrower : null;
  const from = nav.nearest(c.x, c.y, c.z);
  if (from < 0) return false;
  const dist = radius + AI.fleeMargin;
  let best = -1;
  let bestD = Infinity;
  for (let k = 0; k < AI.fleeDirections; k++) {
    const a = (k / AI.fleeDirections) * Math.PI * 2;
    const node = nav.nearest(g.x + dcos(a) * dist, c.y, g.z + dsin(a) * dist, 3);
    if (node < 0 || nav.component[node] !== nav.component[from]) continue;
    const x = nav.nodeX(node);
    const z = nav.nodeZ(node);
    if (hypot(x - g.x, z - g.z) < radius + FLEE_SAFE) continue;
    let d = hypot(x - c.x, z - c.z);
    if (
      hostileThrower &&
      d - AI.fleeHidden < bestD &&
      !clearLine(
        world,
        hostileThrower.x,
        eyeHeight(hostileThrower),
        hostileThrower.z,
        x,
        nav.nodeY(node) + 1.2,
        z,
      )
    )
      d -= AI.fleeHidden;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  if (best < 0) return false;
  ai.flee = { grenade: g.id, x: nav.nodeX(best), y: nav.nodeY(best), z: nav.nodeZ(best) };
  return true;
}

/** Sweeps the view either side of lookYaw while standing. */
function lookAround(ai: AiState): number {
  return ai.lookYaw + dsin(ai.timer * 1.2) * 0.9;
}

/**
 * On to the next point: through the way in once, then round the repeating points in a
 * loop, or back and forth between the first and last of them.
 */
function nextPatrolPoint(ai: AiState): void {
  const first = ai.patrolRepeatFrom;
  const last = ai.patrol.length / 3 - 1;
  ai.legSet = false;
  ai.hasGoal = false;
  if (ai.patrolIndex < first) {
    ai.patrolIndex++;
  } else if (ai.patrolLoop) {
    ai.patrolIndex = ai.patrolIndex >= last ? first : ai.patrolIndex + 1;
  } else {
    const next = ai.patrolIndex + ai.patrolStep;
    if (next < first || next > last) ai.patrolStep = -ai.patrolStep;
    ai.patrolIndex += ai.patrolStep;
  }
}

/** Where to go for the current patrol point: a random walkable spot within its radius. */
function pickLeg(state: SimState, ai: AiState, nav: NavGrid): void {
  const i = ai.patrolIndex;
  ai.legX = ai.patrol[i * 3]!;
  ai.legY = ai.patrol[i * 3 + 1]!;
  ai.legZ = ai.patrol[i * 3 + 2]!;
  ai.legSet = true;
  const radius = ai.patrolRadii[i]!;
  if (radius <= 0) return;
  const center = nav.nearest(ai.legX, ai.legY, ai.legZ, GOAL_RISE);
  for (let tries = 0; tries < 8; tries++) {
    const r = radius * Math.sqrt(nextFloat(state.rng));
    const a = nextFloat(state.rng) * Math.PI * 2;
    const n = nav.nearest(ai.legX + dcos(a) * r, ai.legY, ai.legZ + dsin(a) * r, GOAL_RISE);
    if (n >= 0 && (center < 0 || nav.component[n] === nav.component[center])) {
      ai.legX = nav.nodeX(n);
      ai.legY = nav.nodeY(n);
      ai.legZ = nav.nodeZ(n);
      return;
    }
  }
}

/** A random reachable spot near where the target was last seen, as the new focus. */
function pickSearchSpot(state: SimState, c: Character, ai: AiState, nav: NavGrid): boolean {
  if (!randomSpotNear(state, c, nav, ai.focusX, ai.focusY, ai.focusZ, AI.searchRadius))
    return false;
  setFocus(ai, spotX, spotY, spotZ);
  return true;
}

// What randomSpotNear found.
let spotX = 0;
let spotY = 0;
let spotZ = 0;

/** A random spot within radius of (x, y, z) that c can walk to, in spotX, Y, Z. */
function randomSpotNear(
  state: SimState,
  c: Character,
  nav: NavGrid,
  x: number,
  y: number,
  z: number,
  radius: number,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  for (let tries = 0; tries < 8; tries++) {
    const r = radius * Math.sqrt(nextFloat(state.rng));
    const a = nextFloat(state.rng) * Math.PI * 2;
    const n = nav.nearest(x + dcos(a) * r, y + 1, z + dsin(a) * r);
    if (n >= 0 && nav.component[n] === nav.component[here]) {
      spotX = nav.nodeX(n);
      spotY = nav.nodeY(n);
      spotZ = nav.nodeZ(n);
      return true;
    }
  }
  return false;
}

/** Close enough to a spot to be there, without planning a path to it. */
function near(c: Character, x: number, y: number, z: number): boolean {
  return hypot(x - c.x, z - c.z) < 1.2 && Math.abs(y - c.y) < 1;
}

// ---------------------------------------------------------------------------- fighting

// Where fight() and aimAt() want it to look.
let aimYaw = 0;
let aimPitch = 0;
// Scratch for weapon stats and the check for allies in the way.
const gunStats = createWeaponStats();
const allyHit = createCharacterHit();

/**
 * One tick of fighting with a gun: closes in to its range or sidesteps, aims with an
 * error that settles while it watches its target, and fires in bursts once it has
 * reacted. Without sight of its target it pushes to where it last saw it, or holds the
 * angle. Leaves where to look in aimYaw, aimPitch.
 */
function fight(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
  target: Character,
  /** Only aims and fires: moving is the caller's (going to cover, 2026-11-08). */
  hold = false,
  /** In its range it stands to shoot rather than sidestep (AI-26: a target that's no threat). */
  stand = false,
): void {
  const w = heldWeapon(c)!;
  const def = weaponDef(items, w.item);
  const input = ai.input;
  const sees = ai.seesTarget;
  // The middle of the body, or the head if that's all it can see over cover or round a
  // corner (leaning): of the target itself while seen, else where it was.
  let tx = ai.focusX;
  let ty = ai.focusY + MOVEMENT.standHeight * 0.6;
  let tz = ai.focusZ;
  let headOnly = false;
  // The share of its aim error that's from its target moving: side to side only (aimAt).
  const sideways = sees ? sidewaysError(c, target) : 0;
  if (sees) {
    const p = chestPoint;
    const low = aimHeightOn(c, ai, def, target, sideways);
    bodyPoint(target, low, p);
    // Aimed low (unsure, or far off) at someone behind a low wall, that point is hidden while
    // the chest over it isn't: then it's the lowest of the chest that shows, which keeps its
    // error off the face, and the head only when that's all there is.
    if (!clearLine(world, eyeX(c), eyeHeight(c), eyeZ(c), p.x, p.y, p.z)) {
      const top = aimHeightOn(c, ai, def, target, sideways, true);
      headOnly = true;
      for (let k = 1; k <= 3 && headOnly; k++) {
        bodyPoint(target, low + ((top - low) * k) / 3, p);
        headOnly = !clearLine(world, eyeX(c), eyeHeight(c), eyeZ(c), p.x, p.y, p.z);
      }
      if (headOnly) bodyPoint(target, target.height - 0.15, p);
    }
    tx = p.x;
    ty = p.y;
    tz = p.z;
  }
  const across = hypot(tx - c.x, tz - c.z);
  // Seen through bulletproof glass: it holds its fire and goes round to them.
  const stopped = sees && shotStopped(world, c, tx, ty, tz);

  // Far off it plants its feet to shoot (AI.standRange): a burst now, or about to be.
  const planted =
    sees &&
    !stopped &&
    !ai.skill.charge &&
    across > AI.standRange &&
    across <= statAt('range', def.stats.range) &&
    w.mag > 0 &&
    w.reloading === 0 &&
    ai.reaction <= AI.standBefore &&
    (ai.burst > 0 || ai.pause <= AI.standBefore);

  let moving = hold;
  if (hold) {
    // Moving already.
  } else if (planted) {
    // Its feet stay where they are.
  } else if (!sees) {
    // An ambusher (PT-16) never walks straight at where you went: it bounds or holds.
    if (ai.push && (!ai.skill.ambush || ai.closeIn) && mayGo(ai, ai.focusX, ai.focusZ))
      moving =
        moveTo(
          state,
          c,
          ai,
          nav,
          ai.focusX,
          ai.focusY,
          ai.focusZ,
          AI.walkPace,
          true,
          AI.arrive,
          1,
          ai.skill.drive ? driveAvoid(state, c) : undefined,
        ) === 'moving';
  } else if (
    // Jug walks right at you, firing (AI-7), and on round cover that shows only your head
    // rather than shooting into its edge (2026-11-08).
    (stopped ||
      (ai.skill.charge && headOnly) ||
      across >
        (ai.skill.charge
          ? JUG.chargeClose
          : Math.min(statAt('range', def.stats.range) * AI.engageRange, AI.maxEngage))) &&
    // Holding its ground (skill.anchored, MT-12), only after a target on it.
    mayGo(ai, target.x, target.z)
  ) {
    moving =
      moveTo(state, c, ai, nav, target.x, target.y, target.z, AI.walkPace, true) === 'moving';
  } else if (stand) {
    ai.hasGoal = false;
  } else if (!ai.skill.charge) {
    moving = sidestep(state, c, ai, nav);
  } else {
    // Close in with a clear shot, Jug stands and fires: sidestepping took him back behind
    // the cover he'd just come round (2026-11-08).
    ai.hasGoal = false;
  }

  if (sees) {
    ai.reaction -= DT;
    const settled =
      sideways +
      (ai.skill.aimSettled +
        (moving ? AI.selfMoveError : 0) +
        (target.ai ? ((ai.faction ?? 'scav') === 'scav' ? AI.scavVsAiError : AI.vsAiError) : 0)) *
        DEG;
    ai.aimError = settled + (ai.aimError - settled) * dexp(-DT / ai.skill.aimSettle);
  }
  aimAt(
    state,
    c,
    ai,
    tx,
    ty,
    tz,
    (headOnly ? AI.headOnlyError * DEG : 0) + holdError(c, def),
    sideways,
    sees ? target.vx : 0,
    sees ? target.vz : 0,
  );
  input.aim = sees && across > AI.aimDownRange;
  // Jug empties his drum before reloading (AI-8): volume of fire.
  reloadIfLow(state, c, items, sees || ai.skill.charge ? 0 : 0.5);

  const ready =
    sees &&
    !stopped &&
    ai.reaction <= 0 &&
    w.mag > 0 &&
    w.reloading === 0 &&
    across <= statAt('range', def.stats.range) &&
    Math.abs(angleDiff(c.yaw, aimYaw)) < AI.fireCone * DEG;
  const semi = def.fireMode === 'semi';
  if (ai.burst <= 0 && ai.pause <= 0 && ready) {
    const spray = ai.skill.spray && across <= ai.skill.spray.range ? ai.skill.spray : null;
    const [min, max] =
      spray?.burst ??
      ai.skill.burst ??
      (ai.skill.charge ? JUG.burst : across < AI.closeRange ? AI.closeBurst : AI.farBurst);
    // A semi-automatic's burst is one pull: the trigger held for a tick.
    // Held until the last round of the burst has gone: one round's time less than all of
    // them (its first goes at once), or a burst of n fired n + 1 (2026-11-08).
    ai.burst = semi ? DT / 2 : ((Math.round(nextRange(state.rng, min, max)) - 0.5) * 60) / def.rpm;
  }
  if (ai.burst > 0) {
    input.fire = ready && clearOfAllies(state, c, target, tx, ty, tz);
    ai.burst -= DT;
    // Firing on and on, less of the sideways recoil is pulled out (aimAt).
    if (input.fire) ai.fireFor = Math.min(AIM.climbOver, (ai.fireFor ?? 0) + DT);
    else restHand(ai);
    if (ai.burst <= 0) {
      const spray = ai.skill.spray && across <= ai.skill.spray.range ? ai.skill.spray : null;
      const [min, max] = semi
        ? AI.semiPause
        : (spray?.pause ??
          ai.skill.burstPause ??
          (ai.skill.charge ? JUG.burstPause : AI.burstPause));
      // Slower, steadier shots further away (not Jug's, nor a spray's).
      ai.pause = nextRange(state.rng, min, max) * (ai.skill.charge || spray ? 1 : 1 + across / 40);
    }
  } else {
    ai.pause -= DT;
    restHand(ai);
  }
}

/**
 * A number in [0, 1) from an enemy's own phase (aimPhase, from its id), the tick and which
 * draw it is: the same in every engine and after a checkpoint, with nothing more stored and
 * nothing taken from the raid's rng.
 */
function handRoll(ai: AiState, tick: number, which: number): number {
  const id = Math.round(ai.aimPhase * 1000);
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(tick + which * 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Not firing: its hold on the recoil comes back (AIM.recover). */
function restHand(ai: AiState): void {
  if (ai.fireFor) ai.fireFor = Math.max(0, ai.fireFor - DT * AIM.recover);
}

/** Radians its gun is off its aim for being at the hip or in broken arms (AI.hipError). */
function holdError(c: Character, def: ReturnType<typeof weaponDef>): number {
  const hip = c.aim < 1 ? statAt('hipFire', def.stats.hipFire) * (1 - c.aim) * AI.hipError : 0;
  return (hip + brokenArms(c.health) * AI.armError) * DEG;
}

/** How high on a seen target's body it aims, from its feet (AI.aimChinGap). */
function aimHeightOn(
  c: Character,
  ai: AiState,
  def: ReturnType<typeof weaponDef>,
  target: Character,
  /** Radians of its aim error that are side to side only (aimAt). */
  sideways: number,
  /** As high as a sure shot, however unsure it is: the lower body is behind something. */
  highest = false,
): number {
  const error = highest
    ? 0
    : (Math.max(0, ai.aimError - sideways) + holdError(c, def)) * AI.aimVertical;
  const below = error * hypot(target.x - c.x, target.z - c.z);
  const head = HIT_CAPSULES[0]!;
  capsuleEnds(target, head, chinA, chinB);
  const chin = Math.min(chinA[1]!, chinB[1]!) - head.radius - target.y;
  const h = target.height;
  return Math.max(h * AI.aimLowest, Math.min(h * AI.aimHeight, chin - AI.aimChinGap - below));
}
// Scratch: the target's head zone's ends (aimHeightOn).
const chinA = [0, 0, 0];
const chinB = [0, 0, 0];

/**
 * Looks at a point, off by its aim error, as a hand does (AI-28): on a fresh sight its aim
 * lands somewhere inside the error at once (a flick), then every so often goes for another
 * spot there (a correction), which shrinks as the error settles. A target that changes its
 * pace is trailed until the change is read (vx, vz: the target's velocity, when seen), and
 * recoil is pulled out, side to side less of it the longer it has fired without a break.
 */
function aimAt(
  state: SimState,
  c: Character,
  ai: AiState,
  x: number,
  y: number,
  z: number,
  /** Radians of error on top of its own (AI.headOnlyError). */
  extra = 0,
  /** Radians of its own error that are side to side only (AI.targetMoveError). */
  sideways = 0,
  vx = 0,
  vz = 0,
): void {
  const e = ai.aimError + extra;
  const up = Math.max(0, ai.aimError - sideways) + extra;
  if (!AIM.on) {
    const t = state.tick * DT;
    aimYaw = yawTo(c, x, z) + e * dsin(t * 2.3 + ai.aimPhase) - c.recoilYaw * AI.recoilControl;
    aimPitch =
      datan2(y - eyeHeight(c), hypot(x - c.x, z - c.z)) +
      up * AI.aimVertical * dsin(t * 3.1 + ai.aimPhase * 1.7) -
      c.recoilPitch * AI.recoilControl;
    return;
  }
  // Where in its error it is going, and how far it has got.
  const flick = ai.aimWas === undefined || ai.aimError > ai.aimWas + AIM.flick * DEG;
  ai.aimWas = ai.aimError;
  if (flick || ai.aimNext === undefined || state.tick >= ai.aimNext) {
    // Spread as a swing's is (mostly out toward the edges of its error, never past them):
    // the shots to kill and where they land stay what the old sine gave.
    // Its own draws (handRoll), not the raid's dice: aiming takes none from anything else.
    ai.aimGx = dsin(handRoll(ai, state.tick, 1) * Math.PI * 2);
    ai.aimGy = dsin(handRoll(ai, state.tick, 2) * Math.PI * 2);
    const [min, max] = AIM.correct;
    ai.aimNext = state.tick + Math.round((min + (max - min) * handRoll(ai, state.tick, 3)) / DT);
    if (flick) {
      ai.aimOx = ai.aimGx;
      ai.aimOy = ai.aimGy;
    }
  }
  const k = 1 - dexp(-DT / AIM.ease);
  const ox = (ai.aimOx = (ai.aimOx ?? 0) + (ai.aimGx! - (ai.aimOx ?? 0)) * k);
  const oy = (ai.aimOy = (ai.aimOy ?? 0) + (ai.aimGy! - (ai.aimOy ?? 0)) * k);
  // What it has read of its target's pace; the rest it trails by.
  const r = 1 - dexp(-DT / AIM.read);
  const ex = (ai.estVx = (ai.estVx ?? 0) + (vx - (ai.estVx ?? 0)) * r);
  const ez = (ai.estVz = (ai.estVz ?? 0) + (vz - (ai.estVz ?? 0)) * r);
  const px = x - (vx - ex) * AIM.trail;
  const pz = z - (vz - ez) * AIM.trail;
  // Recoil: the climb always pulled out; side to side less of it after a long burst.
  const held = ai.fireFor ?? 0;
  const loose = AI.recoilControl * (1 - AIM.loosen * (held / AIM.climbOver));
  // From where its eye is: leaned out (AI-31), that's off its middle, and so is its shot.
  const fx = eyeX(c);
  const fz = eyeZ(c);
  const bearing = px === fx && pz === fz ? c.yaw : datan2(-(px - fx), -(pz - fz));
  aimYaw = bearing + e * ox - c.recoilYaw * loose;
  aimPitch =
    datan2(y - eyeHeight(c), hypot(px - fx, pz - fz)) +
    up * AI.aimVertical * oy -
    c.recoilPitch * AI.recoilControl;
}

/** Whether a shot at (x, y, z) would reach the target before any ally. */
function clearOfAllies(
  state: SimState,
  c: Character,
  target: Character,
  x: number,
  y: number,
  z: number,
): boolean {
  // From its eye, where the round leaves: leaned out, that's off its middle.
  const ox = eyeX(c);
  const oy = eyeHeight(c);
  const oz = eyeZ(c);
  const dx = x - ox;
  const dy = y - oy;
  const dz = z - oz;
  const d = hypot3(dx, dy, dz);
  if (d < 1e-6) return true;
  if (raycastCharacters(state, ox, oy, oz, dx / d, dy / d, dz / d, d, c.id, allyHit) === Infinity)
    return true;
  if (allyHit.id === target.id) return true;
  const hit = entityById(state, allyHit.id);
  return !hit?.ai || hostile(c, hit);
}

/**
 * Steps left or right now and then while fighting, only onto ground on its own level, so
 * it never steps off a roof. Returns whether it's moving.
 */
function sidestep(state: SimState, c: Character, ai: AiState, nav: NavGrid): boolean {
  ai.strafeTimer -= DT;
  if (ai.strafeTimer <= 0) {
    const r = nextFloat(state.rng);
    ai.strafe = r < 0.4 ? -1 : r < 0.8 ? 1 : 0;
    ai.strafeTimer = nextRange(state.rng, AI.strafeTime[0], AI.strafeTime[1]);
  }
  if (ai.strafe === 0) return false;
  // To its right (or left): yaw 0 faces −z, so right is +x.
  const rx = dcos(c.yaw) * ai.strafe;
  const rz = -dsin(c.yaw) * ai.strafe;
  const px = c.x + rx;
  const pz = c.z + rz;
  const n = nav.nearest(px, c.y, pz);
  if (
    n < 0 ||
    Math.abs(nav.nodeY(n) - c.y) > MOVEMENT.stepUp ||
    hypot(nav.nodeX(n) - px, nav.nodeZ(n) - pz) > nav.cellSize
  ) {
    ai.strafe = -ai.strafe;
    return false;
  }
  wishX = rx * AI.strafePace;
  wishZ = rz * AI.strafePace;
  return true;
}

/** Reloads when the magazine is below this fraction of full (0: only when empty). */
function reloadIfLow(state: SimState, c: Character, items: ItemDb, fraction: number): void {
  const w = heldWeapon(c);
  if (!w || w.reloading > 0 || !canReload(state, c, items, w)) return;
  const full = weaponStats(items, w, gunStats).magazine;
  if (w.mag === 0 || w.mag < full * fraction) c.ai!.input.reload = true;
}

/** Back to fighting in the open, for a fresh while before looking for cover again. */
function backToFight(state: SimState, ai: AiState, peeked = false): void {
  ai.activity = 'engage';
  ai.hasGoal = false;
  ai.exposed = 0;
  // Out on a peek (AI-26): a burst or two, then back behind it.
  const [min, max] = peeked ? CONTACT.peekFire : AI.expose;
  ai.exposeLimit = nextRange(state.rng, min, max);
  ai.peeked = peeked;
  if (!peeked) ai.leanTo = undefined;
  ai.angle = undefined;
}

/** Keeps away from the cover it's in for a while (CONTACT.burnFor): it was hit or seen there. */
function burn(state: SimState, ai: AiState): void {
  ai.burnX = ai.coverX;
  ai.burnZ = ai.coverZ;
  ai.burnTill = state.tick + Math.round(CONTACT.burnFor / DT);
}

/** Right onto its spot (coverX, Z): a hand's width off a corner it leans at, its middle shows. */
function settle(c: Character, ai: AiState): void {
  const ox = ai.coverX - c.x;
  const oz = ai.coverZ - c.z;
  const off = hypot(ox, oz);
  if (off <= 0.03) return;
  const pace = Math.min(AI.walkPace, off * 2) / off;
  wishX = ox * pace;
  wishZ = oz * pace;
}

/**
 * Whether it crouches where it holds a spot (AI-31): down, as long as what it watches at
 * (x, y, z) is still in sight from there. Looked at on its perception ticks; ai.duck
 * between them.
 */
function ducks(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  x: number,
  y: number,
  z: number,
): boolean {
  if (!LEAN.on) return false;
  if (ai.duck === undefined || (state.tick + c.id) % AI.perceiveEvery === 0) {
    const eye = MOVEMENT.crouchHeight - MOVEMENT.eyeBelowTop;
    ai.duck = clearLine(world, c.x, c.y + eye, c.z, x, y + AI.watchHeight, z);
  }
  return ai.duck;
}

/**
 * A calm scav with a body in sight nearby that nobody is fighting over, and that no scav
 * has been through or is going to, sets off for the nearest (AI-36).
 */
function considerBody(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): void {
  if (!SCAVENGE.on || ai.loot || (ai.squadSlot ?? 0) > 0) return;
  const a = ai.activity;
  if (a !== 'patrol' && a !== 'guard' && a !== 'wait' && a !== 'loiter') return;
  let best: Character | undefined;
  let bestD = SCAVENGE.range;
  for (const e of state.entities) {
    if (!e.health.dead || state.picked?.includes(e.id)) continue;
    const d = hypot(e.x - c.x, e.z - c.z);
    if (d >= bestD || Math.abs(e.y - c.y) > 2) continue;
    if (!clearLine(world, c.x, eyeHeight(c), c.z, e.x, e.y + 0.3, e.z)) continue;
    let free = true;
    for (const o of state.entities) {
      const m = o.ai;
      if (o === c || o.health.dead || !m) continue;
      // Someone else's to search, or a fight still on round it.
      if (
        m.loot?.key === `b:${e.id}` ||
        (m.awareness !== 'unaware' && hypot(o.x - e.x, o.z - e.z) < SCAVENGE.quiet)
      ) {
        free = false;
        break;
      }
    }
    if (!free || !reachable(nav, c, e.x, e.y, e.z)) continue;
    best = e;
    bestD = d;
  }
  if (!best) return;
  ai.loot = { key: `b:${best.id}`, x: best.x, y: best.y, z: best.z, search: -1 };
  ai.activity = 'scavenge';
  ai.hasGoal = false;
}

/**
 * One tick of going through a body (AI-36): to it, down over it for as long as a search
 * takes, then a thing or two and a better gun, and back to what it was doing. Returns
 * where to look.
 */
function scavengeStep(
  state: SimState,
  c: Character,
  ai: AiState,
  items: ItemDb,
  nav: NavGrid,
): number {
  const t = ai.loot;
  const body = t ? entityById(state, Number(t.key.slice(2))) : undefined;
  if (!t || !body) {
    calmDown(c, ai);
    return c.yaw;
  }
  if (t.search < 0) {
    if (!lootInReach(state, c, t)) {
      const r = moveTo(state, c, ai, nav, t.x, t.y, t.z, AI.walkPace);
      if (r === 'moving') return moveYaw;
      if (!lootInReach(state, c, t)) {
        // Can't get to it: left, for good.
        (state.picked ??= []).push(body.id);
        calmDown(c, ai);
        return c.yaw;
      }
    }
    t.search = searchTime(state, t.key);
    ai.hasGoal = false;
  }
  t.search -= DT;
  ai.input.crouch = true;
  if (t.search <= 0) {
    takeLoot(state, items, c, t.key, nextIntIn(state.rng, SCAVENGE.take[0], SCAVENGE.take[1]));
    takeGun(c, body, items);
    (state.picked ??= []).push(body.id);
    calmDown(c, ai);
    return c.yaw;
  }
  return yawTo(c, t.x, t.z);
}

/**
 * Takes a body's gun if it's worth more than its own (AI-36), leaving its own in its place:
 * the better of the body's long guns for its long gun (or with none of its own), else,
 * carrying no long gun, the body's sidearm for its sidearm. The gun comes as it is, loaded.
 */
function takeGun(c: Character, body: Character, items: ItemDb): void {
  const worth = (w: { item: string } | null): number => (w ? itemDef(items, w.item).value : -1);
  const theirs = body.gear;
  const slot = worth(theirs.primary1) >= worth(theirs.primary2) ? 'primary1' : 'primary2';
  const mine = c.gear.primary1 ? 'primary1' : null;
  const from = worth(theirs[slot]) > worth(c.gear.primary1) ? slot : mine ? null : 'sidearm';
  const to = from === 'sidearm' ? 'sidearm' : 'primary1';
  if (!from || !theirs[from] || worth(theirs[from]) <= worth(c.gear[to])) return;
  const gun = unequip(body, from)!;
  const old = unequip(c, to);
  equip(c, items, to, gun);
  if (old) equip(body, items, from, old);
  switchHand(c, items, to);
}

/**
 * The other gun (AI-35): its long gun empty with its target in sight up close, it draws its
 * sidearm rather than reload in the open; with the target out of sight a moment, gone, or
 * the sidearm empty, the long gun comes back out (and reloads as any held gun does).
 */
function otherGun(state: SimState, c: Character, ai: AiState): void {
  const g = c.gear;
  const long = g.primary1;
  const side = g.sidearm;
  if (!OTHER_GUN.on || !long || !side || c.draw > 0 || c.using) return;
  const fighting = ai.awareness === 'alert' && ai.seesTarget;
  if (g.hand === 'primary1') {
    if (!fighting || long.mag > 0 || side.mag === 0) return;
    if (long.reloading > 0 && long.reloading < OTHER_GUN.worth) return;
    const target = entityById(state, ai.target);
    if (!target || hypot(target.x - c.x, target.z - c.z) > OTHER_GUN.near) return;
    ai.input.draw = 'sidearm';
  } else if (g.hand === 'sidearm') {
    if (side.mag > 0 && (fighting || (ai.awareness === 'alert' && ai.unseen < OTHER_GUN.back)))
      return;
    ai.input.draw = 'primary1';
  }
}

/**
 * A lookout's fight with a target (AI-34): from where it stands, slow aimed shots at one
 * beyond LOOKOUT.near, the first at a new target a miss; after a few, to another of the
 * map's overwatch spots, or down for a while; one out of sight is watched for a time and
 * then left. Leaves where to look in aimYaw, aimPitch. False to fight as its type does (a
 * target up close).
 */
function keepWatch(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  items: ItemDb,
  nav: NavGrid,
  target: Character,
): boolean {
  const tick = state.tick;
  const d = hypot(target.x - c.x, target.z - c.z);
  if (ai.seesTarget && d < LOOKOUT.near) {
    ai.perchX = ai.downTill = undefined;
    return false;
  }
  aimYaw = yawTo(c, ai.focusX, ai.focusZ);
  aimPitch = 0;
  wishX = wishZ = 0;
  if (ai.perchX !== undefined) {
    // To its next perch, not firing.
    const r = moveTo(state, c, ai, nav, ai.perchX, ai.perchY!, ai.perchZ!, AI.walkPace, false, 0.3);
    if (r === 'moving') aimYaw = moveYaw;
    else ai.perchX = undefined;
    reloadIfLow(state, c, items, 1);
    return true;
  }
  if (ai.downTill !== undefined) {
    if (tick < ai.downTill) {
      ai.input.crouch = true;
      reloadIfLow(state, c, items, 1);
      return true;
    }
    ai.downTill = undefined;
  }
  if (!ai.seesTarget) {
    if (ai.unseen < LOOKOUT.watch) {
      ai.input.aim = true;
      reloadIfLow(state, c, items, 1);
    } else calmDown(c, ai);
    return true;
  }
  fight(state, c, ai, world, items, nav, target, true, true);
  wishX = wishZ = 0;
  ai.input.aim = true;
  // Its first at someone new goes wide (the tell): a long shot is never the first you know.
  const warn = ai.warned !== target.id;
  if (warn) aimYaw += datan2(LOOKOUT.missBy, d) * (c.id & 1 ? 1 : -1);
  if (!ai.input.fire) return true;
  if (tick < (ai.nextShot ?? 0)) {
    ai.input.fire = false;
    return true;
  }
  ai.nextShot = tick + Math.round(nextRange(state.rng, LOOKOUT.gap[0], LOOKOUT.gap[1]) / DT);
  if (warn) ai.warned = target.id;
  ai.shotsFor ??= Math.round(nextRange(state.rng, LOOKOUT.shots[0], LOOKOUT.shots[1]));
  ai.shots = (ai.shots ?? 0) + 1;
  if (ai.shots < ai.shotsFor) return true;
  // Enough from here: another perch, or down for a while.
  ai.shots = ai.shotsFor = undefined;
  let picked = 0;
  for (const s of world.spots) {
    // one posted moves round its post; one in a squad (HB-4), round where the fight found it
    const [px, pz] = ai.squad !== undefined ? [c.x, c.z] : [ai.homeX, ai.homeZ];
    if (s.kind !== 'overwatch' || hypot(s.x - px, s.z - pz) > LOOKOUT.move) continue;
    if (hypot(s.x - c.x, s.z - c.z) < LOOKOUT.apart || taken(state, c, s.x, s.z)) continue;
    // One of them, each as likely as the next.
    if (nextFloat(state.rng) * ++picked >= 1) continue;
    ai.perchX = s.x;
    ai.perchY = s.y;
    ai.perchZ = s.z;
  }
  if (ai.perchX !== undefined) ai.hasGoal = false;
  else ai.downTill = tick + Math.round(nextRange(state.rng, LOOKOUT.down[0], LOOKOUT.down[1]) / DT);
  return true;
}

/** Whether it has a scav's nerve (AI-30). */
function nervy(ai: AiState): boolean {
  return NERVE.on && !!ai.skill.nerve;
}

/** A scav treats itself with a bandage only. */
function bandageOnly(ai: AiState): boolean {
  return !ai.skill.heals;
}

/**
 * Whether this spell in the open it stands its ground with a gun on it (NERVE.stays): the
 * longest of its rolls for time in the open are those, so nothing more is stored.
 */
function stubborn(ai: AiState): boolean {
  const [min, max] = AI.expose;
  return ai.exposeLimit > max - (max - min) * NERVE.stays;
}

/**
 * A scav losing its nerve (AI-30): badly hurt, or the last of a group it has fought beside,
 * it breaks contact, to cover further from its target, where it bandages (if it carries
 * one) and hides a while, then goes back to its ground wary ('cover'). Never with a mate of
 * its group broken off already, nor again within NERVE.again, nor turning its back on a
 * target it sees close (TACTICS.closeFight). Checked on its perception ticks. Returns
 * whether it broke.
 */
function loseNerve(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  target: Character,
): boolean {
  if (!nervy(ai) || (state.tick + c.id) % AI.perceiveEvery !== 0) return false;
  let crew = 1;
  let mateBroke = false;
  if (ai.squad !== undefined) {
    crew = 0;
    for (const e of state.entities) {
      const m = e.ai;
      if (!m || m.squad !== ai.squad || e.health.dead) continue;
      crew++;
      if (e !== c && m.breaking) mateBroke = true;
    }
  }
  ai.crewWas = Math.max(ai.crewWas ?? 0, crew);
  if (ai.breaking || mateBroke) return false;
  if (ai.brokeTick !== undefined && state.tick - ai.brokeTick < NERVE.again / DT) return false;
  const last = crew === 1 && ai.crewWas > 1;
  if (!last && totalHp(c.health) >= TOTAL_HP * NERVE.hurt) return false;
  const gap = hypot(target.x - c.x, target.z - c.z);
  if (ai.seesTarget && gap < TACTICS.closeFight) return false;
  if (coversLeft <= 0 || (ai.coverAgain ?? 0) > state.tick) return false;
  coversLeft--;
  // Back from where it knows its target to be.
  const tx = ai.seesTarget ? target.x : ai.focusX;
  const tz = ai.seesTarget ? target.z : ai.focusZ;
  const far = Math.max(1e-3, hypot(tx - c.x, tz - c.z));
  coverFrom = far + READ.backMin;
  const found = findCover(
    state,
    c,
    ai,
    world,
    nav,
    c.x - ((tx - c.x) / far) * READ.backStep,
    c.y,
    c.z - ((tz - c.z) / far) * READ.backStep,
    tx,
    (ai.seesTarget ? target.y : ai.focusY) + MOVEMENT.standHeight - MOVEMENT.eyeBelowTop,
    tz,
  );
  coverFrom = 0;
  if (!found) {
    // Nowhere to go: it fights on, and looks again shortly.
    ai.coverAgain = state.tick + Math.round(CONTACT.again / DT);
    return false;
  }
  ai.breaking = true;
  say(state, c, ai, 'fallingBack');
  ai.brokeTick = state.tick;
  const [min, max] = NERVE.hide;
  ai.hideTill = state.tick + Math.round(nextRange(state.rng, min, max) / DT);
  ai.hurt = false;
  ai.activity = 'takeCover';
  ai.hasGoal = false;
  ai.peekX = c.x;
  ai.peekY = c.y;
  ai.peekZ = c.z;
  return true;
}

/** Whether it judges the threat on contact (AI-26). */
function judges(ai: AiState): boolean {
  return CONTACT.on && !!ai.skill.contact;
}

/**
 * Whether e is a threat to c right now: a gun in its hands and not busy with something
 * else, turned toward c, or (an enemy) after c already.
 */
function threatens(e: Character, c: Character): boolean {
  if (!heldWeapon(e) || e.using) return false;
  if (e.ai && e.ai.awareness === 'alert' && e.ai.target === c.id) return true;
  return Math.abs(angleDiff(e.yaw, yawTo(e, c.x, c.z))) < CONTACT.facing * DEG;
}

/** Whether (x, z) is by the cover it was hit peeking from. */
function burned(state: SimState, ai: AiState, x: number, z: number): boolean {
  return (
    ai.burnTill !== undefined &&
    ai.burnTill > state.tick &&
    hypot(x - ai.burnX!, z - ai.burnZ!) < CONTACT.burnRadius
  );
}

/**
 * Where to step out to from its cover for a peek: the nearest spot on its level, a little
 * way off in any direction, that sees where it last saw its target, into peekX, Y, Z. False (and
 * peekX left as it was) with none. A ray per spot tried, once a peek.
 */
function peekSpot(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const sx = ai.seenX ?? ai.focusX;
  const sy = (ai.seenY ?? ai.focusY) + AI.watchHeight;
  const sz = ai.seenZ ?? ai.focusZ;
  // Leaning out from where it is, if that sees (AI-31): nothing shows but its head.
  const fromCover = leanSees(world, ai.coverX, ai.coverY, ai.coverZ, sx, sy, sz);
  if (fromCover) {
    ai.peekX = ai.coverX;
    ai.peekY = ai.coverY;
    ai.peekZ = ai.coverZ;
    ai.leanTo = fromCover;
    return true;
  }
  const start = Math.floor(nextFloat(state.rng) * 8);
  let found = false;
  for (const reach of LEAN_REACH) {
    for (let k = 0; k < 8; k++) {
      const a = ((start + k) * Math.PI) / 4;
      const px = ai.coverX + dcos(a) * reach;
      const pz = ai.coverZ + dsin(a) * reach;
      const n = nav.nearest(px, ai.coverY, pz);
      if (n < 0 || nav.component[n] !== nav.component[here]) continue;
      const x = nav.nodeX(n);
      const y = nav.nodeY(n);
      const z = nav.nodeZ(n);
      if (Math.abs(y - ai.coverY) > MOVEMENT.stepUp || hypot(x - px, z - pz) > nav.cellSize)
        continue;
      if (clearLine(world, x, y + eye, z, sx, sy, sz)) {
        // Standing in the open there: kept for want of a spot to lean from at this reach.
        if (found) continue;
        found = true;
        ai.peekX = x;
        ai.peekY = y;
        ai.peekZ = z;
        ai.leanTo = undefined;
        continue;
      }
      const lean = leanSees(world, x, y, z, sx, sy, sz);
      if (!lean) continue;
      ai.peekX = x;
      ai.peekY = y;
      ai.peekZ = z;
      ai.leanTo = lean;
      return true;
    }
    if (found) return true;
  }
  return false;
}

// How far out a peek steps (peekSpot): a cell first, where leaning is likeliest to do.
const LEAN_REACH = [0.5, ...CONTACT.peekReach] as const;

/**
 * Whether standing at (x, y, z) and leaning shows it (tx, ty, tz), which it faces: 1
 * leaning right, −1 left, 0 neither (AI-31). The eye where movement.ts's lean puts it; a
 * ray each way.
 */
function leanSees(
  world: CollisionWorld,
  x: number,
  y: number,
  z: number,
  tx: number,
  ty: number,
  tz: number,
): number {
  if (!LEAN.on) return 0;
  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const pivot = MOVEMENT.standHeight * MOVEMENT.leanPivot;
  const side = (eye - pivot) * dsin(MOVEMENT.leanAngle);
  const up = pivot + (eye - pivot) * dcos(MOVEMENT.leanAngle);
  const yaw = datan2(-(tx - x), -(tz - z));
  for (const dir of LEAN_WAYS) {
    const ex = x + dir * side * dcos(yaw);
    const ez = z - dir * side * dsin(yaw);
    if (clearLine(world, ex, y + up, ez, tx, ty, tz)) return dir;
  }
  return 0;
}
const LEAN_WAYS = [1, -1] as const;

/**
 * Cover to hold an angle from (AI-26): the nearest marked cover within CONTACT.angleRadius
 * that hides it crouched from where it last saw its target (not where that went after:
 * round the corner, mostly) and sees there standing, into
 * coverX, Y, Z. False with none.
 */
function findAngle(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const crouchedEye = MOVEMENT.crouchHeight - MOVEMENT.eyeBelowTop;
  const standingEye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const tx = ai.seenX ?? ai.focusX;
  const sy = ai.seenY ?? ai.focusY;
  const ty = sy + standingEye;
  const tz = ai.seenZ ?? ai.focusZ;
  skipBurned(state, ai);
  const marked = coverNodes(
    nav,
    c,
    here,
    c.x,
    c.y,
    c.z,
    CONTACT.angleRadius,
    tx,
    tz,
    0,
    0,
    2,
    true,
  );
  skipX = skipZ = NaN;
  for (let i = 0; i < marked; i++) {
    const n = coverList[i]!;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    if (hypot(x - tx, z - tz) < AI.coverMinThreat || taken(state, c, x, z)) continue;
    if (burned(state, ai, x, z)) continue;
    // Seen over (low cover, all of it hidden crouched), or seen round leaning out (AI-31):
    // a wall's corner, where a lean reaches less than the margin cover is hidden by, so its
    // middle is hidden there and a shoulder may show.
    if (clearLine(world, tx, ty, tz, x, y + crouchedEye, z)) continue;
    const sees = clearLine(world, x, y + standingEye, z, tx, sy + AI.watchHeight, tz);
    const over = sees && hiddenFrom(world, tx, ty, tz, x, y + crouchedEye, z) >= 3;
    const lean = sees ? 0 : leanSees(world, x, y, z, tx, sy + AI.watchHeight, tz);
    if (!over && !lean) continue;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    ai.coverLow = over;
    ai.leanTo = lean || undefined;
    return true;
  }
  return false;
}

/**
 * Its target is somewhere it can't walk to: finds the closest it can get (the way up)
 * and a spot nearby that's hidden from the target but watches the way up. False if it
 * has to wait a tick for a path or cover search.
 */
function startHold(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  target: Character,
): boolean {
  if (plansLeft <= 0 || coversLeft <= 0) return false;
  plansLeft--;
  coversLeft--;
  findPath(nav, nav.nearest(c.x, c.y, c.z), nav.nearest(target.x, target.y, target.z), ai.path);
  const end = ai.path.length - 3;
  ai.wayX = end >= 0 ? ai.path[end]! : c.x;
  ai.wayY = end >= 0 ? ai.path[end + 1]! : c.y;
  ai.wayZ = end >= 0 ? ai.path[end + 2]! : c.z;
  const ty = eyeHeight(target);
  if (
    !findCover(state, c, ai, world, nav, ai.wayX, ai.wayY, ai.wayZ, target.x, ty, target.z, true)
  ) {
    ai.coverX = ai.wayX;
    ai.coverY = ai.wayY;
    ai.coverZ = ai.wayZ;
  }
  ai.activity = 'hold';
  ai.hasGoal = false;
  return true;
}

/**
 * A spot to hold the opening at (wayX, Y, Z) from (AI-32b): the nearest of the grid's
 * spots to hold within HOLD.radius, back from the opening, that sees it over its cover or
 * round its corner leaning (leanTo), into coverX, Y, Z. False with none.
 */
function holdSpot(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  here: number,
): boolean {
  if (!SPOTS.on) return false;
  const crouchedEye = MOVEMENT.crouchHeight - MOVEMENT.eyeBelowTop;
  const standingEye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const wy = ai.wayY + AI.watchHeight;
  const n = coverNodes(nav, c, here, c.x, c.y, c.z, HOLD.radius, ai.wayX, ai.wayZ, 0, 0, 2, true);
  for (let i = 0; i < n; i++) {
    const node = coverList[i]!;
    const x = nav.nodeX(node);
    const y = nav.nodeY(node);
    const z = nav.nodeZ(node);
    if (hypot(x - ai.wayX, z - ai.wayZ) < HOLD.back || taken(state, c, x, z)) continue;
    // Its middle hidden from the opening, down behind its cover.
    if (clearLine(world, ai.wayX, wy, ai.wayZ, x, y + crouchedEye, z)) continue;
    const lean = clearLine(world, x, y + standingEye, z, ai.wayX, wy, ai.wayZ)
      ? 0
      : leanSees(world, x, y, z, ai.wayX, wy, ai.wayZ);
    if (lean === 0 && !clearLine(world, x, y + standingEye, z, ai.wayX, wy, ai.wayZ)) continue;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    ai.leanTo = lean || undefined;
    return true;
  }
  return false;
}

/**
 * Looks for cover from a threat's eye at (tx, ty, tz) within coverRadius of (cx, cy, cz):
 * a spot it can walk to where the threat can't see it crouched, not too close to the
 * threat, and not already taken by another enemy. Over low cover it can stand up to see
 * the threat. With watch, the spot must also hide it standing, and see the way up (wayX,
 * Y, Z) from there. Picks the nearest one it finds, in coverX, Y, Z and coverLow.
 */
function findCover(
  state: SimState,
  c: Character,
  ai: AiState,
  world: CollisionWorld,
  nav: NavGrid,
  cx: number,
  cy: number,
  cz: number,
  tx: number,
  ty: number,
  tz: number,
  watch = false,
  samples: number = AI.coverSamples,
): boolean {
  const here = nav.nearest(c.x, c.y, c.z);
  if (here < 0) return false;
  const crouchedEye = MOVEMENT.crouchHeight - MOVEMENT.eyeBelowTop;
  const standingEye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  // The grid's own cover first (AI-32), the nearest that hides it from where the threat
  // really is; spots at random only where there's none.
  skipBurned(state, ai);
  const marked = coverNodes(nav, c, here, cx, cy, cz, AI.coverRadius, tx, tz);
  skipX = skipZ = NaN;
  for (let i = 0; i < marked; i++) {
    const n = coverList[i]!;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    if (coverDist[i]! > AI.coverRadius + 1) break;
    if (hypot(x - tx, z - tz) < AI.coverMinThreat || taken(state, c, x, z)) continue;
    if (burned(state, ai, x, z)) continue;
    if (hiddenFrom(world, tx, ty, tz, x, y + crouchedEye, z) < 3) continue;
    const low = clearLine(world, tx, ty, tz, x, y + standingEye, z);
    if (watch && (low || !clearLine(world, x, y + standingEye, z, ai.wayX, ai.wayY + 1, ai.wayZ)))
      continue;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    ai.coverLow = low;
    return true;
  }
  let best = Infinity;
  for (let i = 0; i < samples; i++) {
    const r = nextRange(state.rng, 1.5, AI.coverRadius);
    const a = nextFloat(state.rng) * Math.PI * 2;
    let n = nav.nearest(cx + dcos(a) * r, cy, cz + dsin(a) * r);
    if (n < 0 || nav.component[n] !== nav.component[here]) continue;
    // In the threat's view, but its line there passes something solid on the way: the spot
    // just behind that instead (2026-11-08: random spots alone found the shadow of a 6 m
    // wall one time in 28, so enemies mostly fought in the open).
    if (
      hiddenFrom(world, tx, ty, tz, nav.nodeX(n), nav.nodeY(n) + crouchedEye, nav.nodeZ(n)) === 0
    ) {
      const px = nav.nodeX(n);
      const pz = nav.nodeZ(n);
      const dx = px - tx;
      const dy = nav.nodeY(n) + crouchedEye - ty;
      const dz = pz - tz;
      const full = hypot3(dx, dy, dz);
      const hit = world.raycast(
        tx,
        ty,
        tz,
        dx / full,
        dy / full,
        dz / full,
        full + 6,
        undefined,
        true,
      );
      if (hit === Infinity) continue;
      const k = (hit + AI.coverBehind) / full;
      n = nav.nearest(tx + dx * k, cy, tz + dz * k);
      if (n < 0 || nav.component[n] !== nav.component[here]) continue;
    }
    if (SPOTS.on && nav.spots[n]! & SPOT_FORBID) continue;
    const x = nav.nodeX(n);
    const y = nav.nodeY(n);
    const z = nav.nodeZ(n);
    const d = hypot(x - c.x, z - c.z);
    if (d >= best || d > AI.coverRadius + 1) continue;
    if (hypot(x - tx, z - tz) < AI.coverMinThreat || taken(state, c, x, z)) continue;
    if (burned(state, ai, x, z)) continue;
    // Hidden a little either side of the spot too, as it stops near it, not on it.
    if (hiddenFrom(world, tx, ty, tz, x, y + crouchedEye, z) < 3) continue;
    const low = clearLine(world, tx, ty, tz, x, y + standingEye, z);
    if (watch && (low || !clearLine(world, x, y + standingEye, z, ai.wayX, ai.wayY + 1, ai.wayZ)))
      continue;
    best = d;
    ai.coverX = x;
    ai.coverY = y;
    ai.coverZ = z;
    ai.coverLow = low;
  }
  return best < Infinity;
}

/** The most of the grid's cover nodes a search can look at (AI.coverTry). */
const COVER_TRY = 32;
// Scratch: coverNodes' nodes and how far each is from the searcher.
const coverList = new Int32Array(COVER_TRY);
const coverDist = new Float64Array(COVER_TRY);
/** The direction (DIR_Q, DIR_R) of each eighth of a turn from +x round through +z. */
const OCTANT = [0, 4, 1, 5, 2, 6, 3, 7] as const;

// Cover coverNodes leaves out (burned, AI-26): set by skipBurned before a search, NaN for none.
let skipX = NaN;
let skipZ = NaN;
// And how far from the threat marked cover must be (breaking off, AI-27); 0 for any.
let coverFrom = 0;

/** Has the next coverNodes leave out the cover ai was hit peeking from, while that lasts. */
function skipBurned(state: SimState, ai: AiState): void {
  const on = ai.burnTill !== undefined && ai.burnTill > state.tick;
  skipX = on ? ai.burnX! : NaN;
  skipZ = on ? ai.burnZ! : NaN;
}

/**
 * The grid's cover (AI-32, NavGrid.cover) near (cx, cy, cz): nodes on c's part of the grid,
 * on that level and within `radius` of it, with something solid on the side toward (tx, tz)
 * or either way next to it. With `inner`, `from` and `minCos`, only those at least inner
 * from the middle and further round from the bearing `from` than minCos allows (a flank).
 * With `hold`, only cover to watch from: seen over that way, or with an open end (AI-32b).
 * Never a node the map forbids; one it marks by hand comes first whatever the grid says.
 * Up to AI.coverTry, the nearest to c first, in coverList and coverDist (a hand-marked
 * one's as SPOTS.first of it). Returns how many. No rays: the caller checks each against
 * where its threat really is.
 */
function coverNodes(
  nav: NavGrid,
  c: Character,
  here: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  tx: number,
  tz: number,
  inner = 0,
  from = 0,
  minCos = 2,
  hold = false,
): number {
  const most = Math.min(AI.coverTry, COVER_TRY);
  if (most <= 0) return 0;
  const cs = nav.cellSize;
  const part = nav.component[here]!;
  const q0 = Math.floor((cx - radius - nav.minX) / cs);
  const q1 = Math.floor((cx + radius - nav.minX) / cs);
  const r0 = Math.floor((cz - radius - nav.minZ) / cs);
  const r1 = Math.floor((cz + radius - nav.minZ) / cs);
  const fromX = dcos(from);
  const fromZ = dsin(from);
  let count = 0;
  for (let r = r0; r <= r1; r++) {
    for (let q = q0; q <= q1; q++) {
      const n = nav.nodeIn(q, r, cy);
      if (n < 0) continue;
      const cover = nav.cover[n]!;
      // What the map says of it by hand (AI-32b): never here, or here first.
      const spot = SPOTS.on ? nav.spots[n]! : 0;
      if (spot & SPOT_FORBID) continue;
      const hand = (spot & (hold ? SPOT_HOLD : SPOT_COVER)) !== 0;
      if ((cover === 0 && !hand) || nav.component[n] !== part) continue;
      const x = nav.nodeX(n);
      const z = nav.nodeZ(n);
      const mx = x - cx;
      const mz = z - cz;
      const m = hypot(mx, mz);
      if (m > radius || m < inner) continue;
      // Not by cover it was hit peeking from (AI-26): those would fill the list.
      if (hypot(x - skipX, z - skipZ) < CONTACT.burnRadius) continue;
      if (coverFrom > 0 && hypot(x - tx, z - tz) < coverFrom) continue;
      if (minCos <= 1 && (mx * fromX + mz * fromZ) / m > minCos) continue;
      // Hidden from the threat's way, or one either side of it.
      const o = Math.round(datan2(tz - z, tx - x) / (Math.PI / 4)) & 7;
      const ways = (1 << OCTANT[o]!) | (1 << OCTANT[(o + 1) & 7]!) | (1 << OCTANT[(o + 7) & 7]!);
      if (!hand) {
        if (!(cover & ways)) continue;
        // To hold and watch from: cover it sees over that way, or the open end of some (a
        // wall's corner: one way shut, the next way round open).
        if (hold && SPOTS.on && !(nav.over[n]! & ways) && (cover & ways) === ways) continue;
      }
      const d = hypot(x - c.x, z - c.z) * (hand ? SPOTS.first : 1);
      if (count === most && d >= coverDist[count - 1]!) continue;
      // Into its place, nearest first; the furthest drops off a full list.
      let i = count < most ? count++ : count - 1;
      for (; i > 0 && coverDist[i - 1]! > d; i--) {
        coverList[i] = coverList[i - 1]!;
        coverDist[i] = coverDist[i - 1]!;
      }
      coverList[i] = n;
      coverDist[i] = d;
    }
  }
  return count;
}

/**
 * How hidden a spot's eye at (x, ey, z) is from a threat's at (tx, ty, tz): 3 when the
 * spot and AI.coverMargin either side of it all are, else 0 (stopping at the first in view).
 */
function hiddenFrom(
  world: CollisionWorld,
  tx: number,
  ty: number,
  tz: number,
  x: number,
  ey: number,
  z: number,
): number {
  const td = hypot(x - tx, z - tz);
  if (td < 1e-6) return 0;
  const sx = ((z - tz) / td) * AI.coverMargin;
  const sz = (-(x - tx) / td) * AI.coverMargin;
  if (clearLine(world, tx, ty, tz, x, ey, z)) return 0;
  if (clearLine(world, tx, ty, tz, x + sx, ey, z + sz)) return 0;
  if (clearLine(world, tx, ty, tz, x - sx, ey, z - sz)) return 0;
  return 3;
}

/** Whether another enemy is in or heading for cover at (x, z). */
function taken(state: SimState, c: Character, x: number, z: number): boolean {
  for (const e of state.entities) {
    const o = e.ai;
    if (e === c || !o || e.health.dead) continue;
    const a = o.activity;
    if (
      (a === 'takeCover' || a === 'cover' || a === 'hold' || a === 'flank') &&
      hypot(o.coverX - x, o.coverZ - z) < 1.2
    )
      return true;
    if (a === 'suppress' && o.vantage && hypot(o.vantage.x - x, o.vantage.z - z) < 1.2) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------- moving

// What moveTo decided this tick: a world direction scaled by pace, and the way it's going.
let wishX = 0;
let wishZ = 0;
let moveYaw = 0;

/**
 * Walks along a path to (x, y, z), planning one when the goal changes. Leaves the move in
 * wishX, wishZ and its heading in moveYaw. 'arrived' at the end of the path (or the
 * closest it can get), 'failed' if there's no way at all.
 */
function moveTo(
  state: SimState,
  c: Character,
  ai: AiState,
  nav: NavGrid,
  x: number,
  y: number,
  z: number,
  pace: number,
  strafe = false,
  arrive: number = AI.arrive,
  greed = 1,
  shun?: Avoid,
): 'moving' | 'arrived' | 'failed' {
  moveYaw = c.yaw;
  if (!ai.hasGoal || hypot3(ai.goalX - x, ai.goalY - y, ai.goalZ - z) > AI.replanDistance) {
    if (stepOff(state, c, ai, nav, pace, x, y, z)) return 'moving';
    if (plansLeft <= 0) return 'moving';
    // A goal that only moved on (a leader walking, a target running) keeps the time it has
    // been stuck: planning again every few ticks mustn't hide that it isn't getting
    // anywhere (AI rework session 4).
    const fresh = !ai.hasGoal;
    plansLeft--;
    const result = findPath(
      nav,
      nav.nearest(c.x, c.y, c.z),
      nav.nearest(x, y, z, GOAL_RISE),
      ai.path,
      shun,
      greed,
    );
    ai.hasGoal = true;
    ai.goalX = x;
    ai.goalY = y;
    ai.goalZ = z;
    ai.pathIndex = ai.path.length > 3 ? 1 : 0;
    if (fresh) ai.stuck = 0;
    if (result === 'none' && hypot(x - c.x, z - c.z) > arrive) return 'failed';
  }

  const last = ai.path.length / 3 - 1;
  while (ai.pathIndex <= last) {
    const i = ai.pathIndex * 3;
    // Having been stuck, it cuts no corner: round an open door's leaf, a cut corner puts it
    // down the wrong side of the leaf, and again on every new plan.
    const level = Math.abs(ai.path[i + 1]! - c.y) < AI.waypointLevel;
    const cut = ai.replans > 0 || !level ? AI.waypointTight : AI.waypoint;
    const reach = ai.pathIndex === last ? arrive : cut;
    const off = hypot(ai.path[i]! - c.x, ai.path[i + 2]! - c.z);
    if (off > reach) break;
    // Pushed up against something, as near as it gets will do.
    const near = off < AI.waypointBlocked || (off < AI.waypointTight && hypot(c.vx, c.vz) < 0.5);
    if (ai.pathIndex < last && !near && turnBlocked(c, ai, i + 3)) break;
    // A waypoint on the floor above or below (a ladder's other end, 2026-12-08) isn't
    // reached by standing over or under it.
    if (Math.abs(ai.path[i + 1]! - c.y) > AI.waypointRise) break;
    ai.pathIndex++;
  }
  if (ai.pathIndex > last) {
    ai.hasGoal = false;
    ai.replans = 0;
    return 'arrived';
  }
  // Fire newer than the plan across the rest of the way: plan again, round it.

  // Stuck against something (little ground covered in stuckTime, however fast it jitters):
  // plan again from here, and give up after a few tries.
  // Climbing goes up or down, not across: it isn't stuck.
  if (c.mode === 'ladder') ai.stuck = 0;
  if (ai.stuck === 0 || ai.stuckX === undefined) {
    ai.stuckX = c.x;
    ai.stuckZ = c.z;
  }
  ai.stuck += DT;
  if (
    ai.stuck > AI.stuckTime &&
    hypot(c.x - ai.stuckX, c.z - ai.stuckZ!) >= AI.stuckSpeed * AI.stuckTime
  )
    ai.stuck = 0;
  if (ai.stuck > AI.stuckTime) {
    ai.hasGoal = false;
    ai.stuck = 0;
    // Sidestep a moment, either way in turn: off a thin panel the nav grid can't see, or
    // out of a corner, rather than pressing into it again on the new path.
    ai.unstick = AI.unstickTime;
    ai.unstickSide = (c.id + ai.replans) % 2 ? 1 : -1;
    if (++ai.replans > 2) {
      ai.replans = 0;
      return 'failed';
    }
  }

  const i = ai.pathIndex * 3;
  // On a ladder: towards the wall to go up, away from it to go down, whichever floor the
  // next waypoint is on (movement.ts climbs by the push into the ladder, 2026-12-08).
  const rung = c.mode === 'ladder' ? nav.ladders[c.ladder] : undefined;
  if (rung) {
    const up = ai.path[i + 1]! > c.y + 0.05;
    wishX = up ? -rung.nx : rung.nx;
    wishZ = up ? -rung.nz : rung.nz;
    moveYaw = datan2(rung.nx, rung.nz);
    return 'moving';
  }
  const dx = ai.path[i]! - c.x;
  const dz = ai.path[i + 2]! - c.z;
  // Right under or over the next waypoint, there's no way to go: never divided by nothing.
  const d = hypot(dx, dz) || 1;
  moveYaw = datan2(-dx, -dz);
  // Turn before walking off sideways, unless it's meant to (alert, facing its target).
  const off = Math.abs(angleDiff(c.yaw, moveYaw));
  const speed = strafe || off < Math.PI / 3 ? pace : pace * 0.3;
  wishX = (dx / d) * speed;
  wishZ = (dz / d) * speed;
  if ((ai.unstick ?? 0) > 0) {
    ai.unstick! -= DT;
    // Across the way it was going, and a little back.
    const side = ai.unstickSide ?? 1;
    wishX = ((-dz / d) * side - (dx / d) * 0.3) * pace;
    wishZ = ((dx / d) * side - (dz / d) * 0.3) * pace;
  }
  return 'moving';
}

/** Whether something stands in c's way just ahead on a straight line to its path's waypoint at i. */
function turnBlocked(c: Character, ai: AiState, i: number): boolean {
  const dx = ai.path[i]! - c.x;
  const dz = ai.path[i + 2]! - c.z;
  const rise = ai.path[i + 1]! - c.y;
  const d = hypot(dx, dz);
  for (let s = 0.15; s <= Math.min(d, AI.waypointLook); s += 0.15) {
    const k = s / d;
    const low = c.y + rise * k + MOVEMENT.stepUp;
    const high = low - MOVEMENT.stepUp + MOVEMENT.standHeight;
    if (walked.overlaps(c.x + dx * k, c.z + dz * k, 0.1, low, high)) return true;
  }
  return false;
}

/**
 * On an island of the nav grid (AI.island nodes or fewer) with its goal (if given) elsewhere: wishes
 * straight at the nearest node of a real area within AI.offReach, 0.3 m to AI.offDrop
 * below, and returns true. False if it isn't stranded, or there's nowhere to
 * step down to (it plans as usual).
 */
function stepOff(
  state: SimState,
  c: Character,
  ai: AiState,
  nav: NavGrid,
  pace: number,
  x?: number,
  y?: number,
  z?: number,
): boolean {
  if (c.mode !== 'ground' || state.tick < (ai.offAgain ?? 0)) return false;
  if (!stranded(c, nav, pace, x, y, z)) {
    ai.offFor = 0;
    return false;
  }
  // Not getting down (something in the way): it stops trying for a while.
  ai.offFor = (ai.offFor ?? 0) + DT;
  if (ai.offFor > AI.offGiveUp) {
    ai.offFor = 0;
    ai.offAgain = state.tick + Math.round(AI.offRetry / DT);
    return false;
  }
  return true;
}

/**
 * Whether c is stranded on an island of the nav grid with its goal (if given) elsewhere,
 * and if so the way down into wishX, wishZ, moveYaw (for stepOff).
 */
function stranded(
  c: Character,
  nav: NavGrid,
  pace: number,
  x?: number,
  y?: number,
  z?: number,
): boolean {
  // Where it really stands, a pocket too (nearest() would look past a small one).
  const from = nav.nearest(c.x, c.y, c.z, NAV.climb, true);
  if (from < 0) return false;
  const island = nav.component[from]!;
  // Up on something with no node of its own (too narrow for the grid) counts too: the
  // nearest node is the floor a step or more below its feet.
  const perched = c.y > nav.nodeY(from) + AI.perched;
  if (!perched && (nav.componentSizes[island] ?? Infinity) > AI.island) return false;
  if (x !== undefined) {
    const to = nav.nearest(x, y!, z!, GOAL_RISE);
    if (!perched && to >= 0 && nav.component[to] === island) return false;
  }
  let best = -1;
  let bestD = Infinity;
  for (const r of AI.offReach) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const n = nav.nearest(c.x + dcos(a) * r, c.y - 0.5, c.z + dsin(a) * r);
      if (n < 0 || (!perched && nav.component[n] === island)) continue;
      if ((nav.componentSizes[nav.component[n]!] ?? 0) <= AI.island) continue;
      // Down off it: a small room's floor is level with its surroundings, a tabletop isn't.
      if (nav.nodeY(n) < c.y - AI.offDrop || nav.nodeY(n) > c.y - 0.3) continue;
      const d = hypot(nav.nodeX(n) - c.x, nav.nodeZ(n) - c.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
  }
  if (best < 0) return false;
  // Towards it, and on past it until it's off: its body is wider than the gap from the
  // edge to that node, so it would stand at the node still half on the top.
  let dx = nav.nodeX(best) - c.x;
  let dz = nav.nodeZ(best) - c.z;
  if (hypot(dx, dz) < 0.6) {
    dx = nav.nodeX(best) - nav.nodeX(from);
    dz = nav.nodeZ(best) - nav.nodeZ(from);
  }
  const d = Math.max(1e-6, hypot(dx, dz));
  wishX = (dx / d) * pace;
  wishZ = (dz / d) * pace;
  moveYaw = datan2(-dx, -dz);
  return true;
}

/**
 * A flanker's way round (2026-11-08, an AI-5 loose end: its path could pass close to its
 * target): it keeps TACTICS.flankShun from where it last saw it, set by
 * flankAvoid before each plan.
 */
const flankSpots: { x: number; y: number; z: number }[] = [];
const avoidFlank: Avoid = { spots: flankSpots, radius: 0, cost: TACTICS.flankShunCost };

function flankAvoid(state: SimState, ai: AiState): Avoid {
  // A reused object: the target's spot.
  if (!flankSpots.length) flankSpots.push({ x: 0, y: 0, z: 0 });
  flankSpots[0]!.x = ai.focusX;
  flankSpots[0]!.y = ai.focusY;
  flankSpots[0]!.z = ai.focusZ;
  avoidFlank.radius = TACTICS.flankShun;
  return avoidFlank;
}

/**
 * A squad leader's way between stops early on (ROUTES.bossPathFor): round living bosses'
 * ground (their patrols); later, or with none about, nothing.
 */
const bossSpots: { x: number; y: number; z: number }[] = [];
/** The spots, reused: asked for by every squad leader walking a route, every tick. */
const bossPool: { x: number; y: number; z: number }[] = [];
const avoidBoss: Avoid = { spots: bossSpots, radius: 0, cost: 0 };
/** Which state and tick bossSpots were last gathered for. */
let bossState: SimState | null = null;
let bossTick = -1;

function bossSpot(k: number, x: number, y: number, z: number): void {
  const s = (bossPool[k] ??= { x: 0, y: 0, z: 0 });
  s.x = x;
  s.y = y;
  s.z = z;
  bossSpots.push(s);
}

function bossAvoid(state: SimState): Avoid | undefined {
  const start = state.waves?.start;
  if (start === undefined || state.tick - start > ROUTES.bossPathFor / DT) return undefined;
  if (bossState !== state || bossTick !== state.tick) {
    bossState = state;
    bossTick = state.tick;
    bossSpots.length = 0;
    for (const e of state.entities) {
      const a = e.ai;
      if (!a || e.health.dead || a.faction !== 'boss') continue;
      if (a.patrol.length === 0) bossSpot(bossSpots.length, a.homeX, a.homeY, a.homeZ);
      for (let i = 0; i < a.patrol.length; i += 3)
        bossSpot(bossSpots.length, a.patrol[i]!, a.patrol[i + 1]!, a.patrol[i + 2]!);
    }
  }
  if (!bossSpots.length) return undefined;
  avoidBoss.radius = ROUTES.bossPathRadius;
  avoidBoss.cost = ROUTES.bossPathCost;
  return avoidBoss;
}

function yawTo(c: Character, x: number, z: number): number {
  const dx = x - c.x;
  const dz = z - c.z;
  return dx === 0 && dz === 0 ? c.yaw : datan2(-dx, -dz);
}

/** The signed smallest turn from a to b, in −π..π. */
function angleDiff(a: number, b: number): number {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function turnToward(from: number, to: number, step: number): number {
  const d = angleDiff(from, to);
  return from + Math.max(-step, Math.min(step, d));
}
