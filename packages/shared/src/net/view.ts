/*
 * What each player is sent (docs/coop.md, C13): only what they could see or hear. A
 * player's copy of the raid is a view of the state: their own character whole; others
 * they can see from the outside (pose and the gear that's drawn, no grids, ammo counts or
 * health); others they can only hear as a coarse position, enough for footsteps; nobody
 * else. A container's contents only within reach, ground items only inside the fog,
 * their own entries of the raid's per-player records, and the events they'd perceive.
 *
 * Seeing is a clear line from the eye to the body, tested a few ticks apart, from a little
 * either side of the eye and ahead by each one's speed, and held for a moment after it
 * closes, so someone stepping round a corner is already there. Glass and foliage are seen
 * through: hiding someone in a bush they can be seen in would make them pop. Seeing what
 * someone's flashlight falls on is seeing them.
 *
 * New state or event fields are private until listed here: a view is built from what's
 * allowed, never by taking things away.
 */
import { containerInReach, groundInReach, type LootContainer } from '../sim/looting';
import type { GroundItem } from '../sim/ground';
import { canReach } from '../sim/looting';
import type { Gear } from '../sim/gear';
import type { Item, Grid } from '../inventory/grid';
import type { RaidState } from '../sim/raid';
import {
  eyeHeight,
  eyeX,
  eyeZ,
  type Character,
  type EntityId,
  type SimEvent,
  type SimState,
} from '../sim/state';
import type { CollisionWorld } from '../world/collision-world';
import { hiddenItemId, itemSize, type ItemDb } from '../content/items';
import { revealed } from '../sim/search';
import { lightInSight, lightShines } from '../sim/flashlight';
import { MOVEMENT } from '../sim/movement';
import { hypot, hypot3 } from '../math';

/** Footsteps: below minSpeed (m/s) silent; sprinting above `sprinting`; how far each kind carries. */
export const STEP_RANGE = {
  minSpeed: 0.5,
  sprinting: 4.5,
  crouch: 10,
  walk: 30,
  sprint: 50,
  /** An enemy type's own heavy steps (EnemyDef.steps) carry this many times as far. */
  heavy: 1.5,
};

export const VIEW = {
  /** Ticks between line-of-sight tests of one pair. */
  recheck: 6,
  /** Pairs further apart than `far` m are tested every farRecheck ticks: they move less across the view. */
  far: 50,
  farRecheck: 12,
  /** Ticks someone stays seen after the last clear line: half a second. */
  grace: 15,
  /** Seconds ahead each one's points are moved by their speed, for the time a message takes. */
  lead: 0.3,
  /** Meters either side of the eye and of the body tested too: a shoulder, a peek. */
  side: 0.45,
  /** Meters either may move with a hidden pair kept hidden untested (no door turned meanwhile). */
  still: 0.25,
  /** A heard position is off by up to this fraction of its distance, at least 1 m, at most noiseMax (as the AI hears). */
  noiseError: 0.1,
  noiseMax: 8,
  /** How far sounds without a loudness of their own carry, in meters. */
  sounds: {
    swing: 15,
    throw: 20,
    bounce: 30,
    door: 30,
    switch: 30,
    doorSwitched: 60,
    voice: 40,
    wire: 15,
    pain: 20,
    click: 8,
  },
};

/** How a player perceives another character. */
export type Seen = 'self' | 'seen' | 'heard' | 'hidden';

/** One player's perception of the others, kept between ticks for the grace and the rechecks. */
export class Perception {
  /** The tick each character was last seen on. */
  private readonly lastSeen = new Map<EntityId, number>();
  /** The ray that last found each one, tried first next time. */
  private readonly lastRay = new Map<EntityId, number>();
  /** Each one's last line-of-sight test: whether it saw them, and where both were. */
  private readonly tests = new Map<
    EntityId,
    {
      seen: boolean;
      doors: number;
      mx: number;
      my: number;
      mz: number;
      tx: number;
      ty: number;
      tz: number;
      lean: number;
      height: number;
    }
  >();
  /** Doors used so far: a door turning can open a line. */
  private doors = 0;
  /** What each other character is to this player, as of the last update. */
  readonly levels = new Map<EntityId, Seen>();
  /**
   * The grenades this player sees (C21): their own, and any in a clear line from their eye
   * within the fog (glass seen through), held VIEW.grace after. Bounces and the blast are
   * heard as sounds (eventsFor) by those who don't.
   */
  readonly grenades = new Set<number>();
  private readonly grenadeSeen = new Map<number, number>();

  constructor(
    readonly viewer: EntityId,
    /** How far anyone sees: the map's fog (CompiledMap.environment.fogFar). */
    readonly range: number,
  ) {}

  /** Works out what everyone is to the viewer this tick. */
  update(state: SimState, world: CollisionWorld): void {
    this.levels.clear();
    const me = state.entities.find((e) => e.id === this.viewer);
    for (const ev of state.events)
      if (ev.type === 'door' || ev.type === 'doorSwitched') this.doors++;
    for (const e of state.entities) {
      if (e.id === this.viewer) {
        this.levels.set(e.id, 'self');
        continue;
      }
      if (!me) {
        this.levels.set(e.id, 'hidden');
        continue;
      }
      const d = hypot(e.x - me.x, e.z - me.z);
      let seen = false;
      if (d <= this.range) {
        const every = d > VIEW.far ? VIEW.farRecheck : VIEW.recheck;
        const test = this.tests.get(e.id);
        if (!test || (state.tick + e.id) % every === 0) {
          // Hidden last time, nobody moved and no door turned: still hidden, no rays.
          const lit = lightShines(e);
          const still =
            test &&
            !test.seen &&
            // its light may have been switched on or turned
            !lit &&
            test.doors === this.doors &&
            hypot3(me.x - test.mx, me.y - test.my, me.z - test.mz) < VIEW.still &&
            hypot3(e.x - test.tx, e.y - test.ty, e.z - test.tz) < VIEW.still &&
            Math.abs((me.lean ?? 0) - test.lean) < 0.05 &&
            Math.abs(me.height - test.height) < 0.05;
          if (!still) {
            const ray = inSight(world, me, e, this.lastRay.get(e.id) ?? 0);
            // Behind a corner with its light on something in view, it's sent as seen, or
            // the light would have nobody to come from.
            const seen =
              ray >= 0 ||
              (lit && lightInSight(world, e, eyeX(me), eyeHeight(me), eyeZ(me), this.range));
            if (seen) this.lastSeen.set(e.id, state.tick);
            if (ray >= 0) this.lastRay.set(e.id, ray);
            this.tests.set(e.id, {
              seen,
              doors: this.doors,
              mx: me.x,
              my: me.y,
              mz: me.z,
              tx: e.x,
              ty: e.y,
              tz: e.z,
              lean: me.lean ?? 0,
              height: me.height,
            });
          }
        }
        const at = this.lastSeen.get(e.id);
        seen = at !== undefined && state.tick - at <= VIEW.grace;
      }
      this.levels.set(e.id, seen ? 'seen' : d <= heardWithin(e) ? 'heard' : 'hidden');
    }
    this.seeGrenades(state, world, me);
    for (const id of this.tests.keys())
      if (!this.levels.has(id)) {
        this.lastSeen.delete(id);
        this.lastRay.delete(id);
        this.tests.delete(id);
      }
  }

  level(id: EntityId): Seen {
    return this.levels.get(id) ?? 'hidden';
  }

  private seeGrenades(state: SimState, world: CollisionWorld, me: Character | undefined): void {
    this.grenades.clear();
    for (const g of state.grenades) {
      if (g.by === this.viewer) {
        this.grenades.add(g.id);
        continue;
      }
      if (!me) continue;
      const ex = eyeX(me);
      const ey = eyeHeight(me);
      const ez = eyeZ(me);
      const dx = g.x - ex;
      const dy = g.y - ey;
      const dz = g.z - ez;
      const d = hypot3(dx, dy, dz);
      // A hit just short of it is what it lies on.
      if (
        d <= this.range &&
        world.raycast(ex, ey, ez, dx / d, dy / d, dz / d, d, undefined, true) >= d - 0.2
      )
        this.grenadeSeen.set(g.id, state.tick);
      const at = this.grenadeSeen.get(g.id);
      if (at !== undefined && state.tick - at <= VIEW.grace) this.grenades.add(g.id);
    }
    for (const id of this.grenadeSeen.keys())
      if (!state.grenades.some((g) => g.id === id)) this.grenadeSeen.delete(id);
  }
}

/** How far a character's movement is heard right now (0: silent). */
function heardWithin(c: Character): number {
  if (c.health.dead) return 0;
  const speed = hypot(c.vx, c.vz);
  const moving =
    (c.mode === 'ground' && speed > STEP_RANGE.minSpeed) ||
    c.mode === 'ladder' ||
    c.landingSpeed > 0;
  if (!moving) return 0;
  // Crouched as the client hears it (audio/cues.ts).
  const range =
    c.height < MOVEMENT.standHeight - 0.1
      ? STEP_RANGE.crouch
      : speed > STEP_RANGE.sprinting
        ? STEP_RANGE.sprint
        : STEP_RANGE.walk;
  return c.look ? range * STEP_RANGE.heavy : range;
}

/**
 * The rays tried, as [eye side, target side, target height]: the eye's middle and either
 * side, to the head, the chest's middle and either side, and the knees. 15 in all.
 */
const RAYS: readonly (readonly [number, number, number])[] = [0, -1, 1].flatMap((eo) =>
  (
    [
      [0, 0.92],
      [0, 0.6],
      [-1, 0.6],
      [1, 0.6],
      [0, 0.25],
    ] as const
  ).map(([to, h]) => [eo, to, h] as const),
);

/**
 * Whether any of a few points on `t` can be seen from about `me`'s eye: the ray that did
 * (an index into RAYS, tried from `first` on), or −1.
 */
function inSight(world: CollisionWorld, me: Character, t: Character, first: number): number {
  const ex = eyeX(me) + me.vx * VIEW.lead;
  const ey = eyeHeight(me);
  const ez = eyeZ(me) + me.vz * VIEW.lead;
  const tx = t.x + t.vx * VIEW.lead;
  const tz = t.z + t.vz * VIEW.lead;
  // Sideways, across the line between them.
  const dx = tx - ex;
  const dz = tz - ez;
  const d = hypot(dx, dz) || 1;
  const sx = (-dz / d) * VIEW.side;
  const sz = (dx / d) * VIEW.side;
  for (let k = 0; k < RAYS.length; k++) {
    const r = (first + k) % RAYS.length;
    const [eo, to, h] = RAYS[r]!;
    const ty = t.y + t.height * h;
    if (clear(world, ex + sx * eo, ey, ez + sz * eo, tx + sx * to, ty, tz + sz * to)) return r;
  }
  return -1;
}

function clear(
  world: CollisionWorld,
  ox: number,
  oy: number,
  oz: number,
  tx: number,
  ty: number,
  tz: number,
): boolean {
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const d = hypot3(dx, dy, dz);
  if (d < 1e-6) return true;
  return world.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d, undefined, true) === Infinity;
}

/**
 * The cell a heard position is snapped to, by how far it is from the listener: about a tenth
 * of the distance (as the AI hears), as a power of two from 1 to noiseMax m, so the cell's
 * size doesn't tell the distance exactly.
 */
export function noiseCell(d: number): number {
  const g = Math.min(VIEW.noiseMax, Math.max(1, d * VIEW.noiseError));
  // The largest power of two no greater than g, by doubling: exact on every engine.
  let cell = 1;
  while (cell * 2 <= g) cell *= 2;
  return cell;
}

function coarse(v: number, d: number): number {
  const g = noiseCell(d);
  return Math.round(v / g) * g;
}

const emptyGrid = (g: Grid): Grid => ({ ...g, items: [] });

/** An item as it's seen from outside: what it is and what's on it, nothing inside. */
function outsideItem<T extends Item>(it: T | null | undefined): T | null {
  if (!it) return null;
  const out: Item = { item: it.item, count: 1 };
  if (it.attachments) out.attachments = it.attachments;
  if (it.folded) out.folded = it.folded;
  if (it.laserOff) out.laserOff = it.laserOff;
  if (it.lightOn) out.lightOn = it.lightOn;
  if (it.fitted) out.fitted = { item: it.fitted.item, count: 1 };
  if (it.grid) out.grid = emptyGrid(it.grid);
  return out as T;
}

/** A gun as it's seen: what it is and what's on it, whether it's reloading or checked; not its ammo. */
function outsideWeapon<T extends Item & { reloading: number; triggerHeld: boolean }>(
  w: T | null,
): T | null {
  if (!w) return null;
  return {
    ...outsideItem(w)!,
    mag: 0,
    cooldown: 0,
    reloading: w.reloading,
    // How far through a reload or check it is, as the body draws it (CH-6a).
    ...((w as { actionFull?: number }).actionFull !== undefined && {
      actionFull: (w as { actionFull?: number }).actionFull,
    }),
    // A magazine check shows on the body (MC-1); its finding doesn't.
    ...((w as { checking?: number }).checking !== undefined && {
      checking: (w as { checking?: number }).checking,
    }),
    triggerHeld: w.triggerHeld,
    attachments: w.attachments,
  } as unknown as T;
}

function outsideGear(g: Gear): Gear {
  return {
    hand: g.hand,
    primary1: outsideWeapon(g.primary1),
    primary2: outsideWeapon(g.primary2),
    sidearm: outsideWeapon(g.sidearm),
    helmet: g.helmet && { ...outsideItem(g.helmet)!, durability: 0 },
    headset: outsideItem(g.headset),
    bodyArmor: g.bodyArmor && { ...outsideItem(g.bodyArmor)!, durability: 0 },
    rig: g.rig && (outsideItem(g.rig) as Gear['rig']),
    backpack: g.backpack && (outsideItem(g.backpack) as Gear['backpack']),
    pockets: emptyGrid(g.pockets),
    vault: null,
  } as Gear;
}

/** The parts of a character anyone who can see it gets: how it stands and moves, and looks. */
const OUTSIDE = [
  'id',
  'kind',
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'yaw',
  'pitch',
  'lean',
  'mode',
  'height',
  'ladder',
  'vaulting',
  'slide',
  'jumpHeld',
  'landingSpeed',
  'look',
  'aim',
  'draw',
  'sprinting',
  'raised',
  'aimMove',
  'swing',
  'using',
  'inWire',
  'recoilPitch',
  'recoilYaw',
  'lookYaw',
  'lookPitch',
] as const;

/** What a heard character carries, as far as the listener knows: nothing. */
const UNARMED = {
  primary1: null,
  primary2: null,
  sidearm: null,
  helmet: null,
  headset: null,
  bodyArmor: null,
  rig: null,
  backpack: null,
} as const;

/** A character as `viewer` perceives it; null if they don't. */
export function characterView(
  state: SimState,
  c: Character,
  seen: Seen,
  viewer: Character | undefined,
  /** For a body: whole only in reach and sight, as the sim lets it be looted. */
  world?: CollisionWorld | null,
  /** The item list, to put stand-ins for what the viewer hasn't found (hideUnfound). */
  items?: ItemDb,
): Character | null {
  if (seen === 'self') return c;
  if (seen === 'hidden') return null;
  if (seen === 'heard') {
    const d = viewer ? hypot(c.x - viewer.x, c.z - viewer.z) : 0;
    return {
      id: c.id,
      kind: c.kind,
      x: coarse(c.x, d),
      y: coarse(c.y, d),
      z: coarse(c.z, d),
      vx: c.vx,
      vy: c.vy,
      vz: c.vz,
      yaw: 0,
      pitch: 0,
      mode: c.mode,
      height: c.height,
      ladder: c.ladder,
      landingSpeed: c.landingSpeed,
      look: c.look && { type: c.look.type, outfit: 0 },
      health: { hp: [], bleeding: [], dead: false },
      gear: outsideGear({ ...c.gear, ...UNARMED }),
    } as unknown as Character;
  }
  const out: Record<string, unknown> = {};
  for (const k of OUTSIDE) if (c[k] !== undefined) out[k] = c[k];
  out.health = { hp: [], bleeding: [], dead: c.health.dead };
  // A body in reach is looted through its gear: then it's seen whole, but for its own records.
  out.gear =
    c.health.dead && viewer && canReach(state, viewer, { kind: 'body', id: c.id }, world ?? null)
      ? bodyGear(state, c, viewer, items)
      : outsideGear(c.gear);
  return out as unknown as Character;
}

/** A container as the viewer sees it: its contents only within reach (and sight, with the world). */
export function containerView(
  l: LootContainer,
  viewer: Character | undefined,
  world?: CollisionWorld | null,
  /** The state and item list, to put stand-ins for what the viewer hasn't found. */
  hide?: { state: SimState; items: ItemDb },
): LootContainer {
  if (!viewer || !containerInReach(viewer, l, world ?? null))
    return { ...l, grid: emptyGrid(l.grid) };
  if (!hide) return l;
  const r = revealed(hide.state, viewer, { kind: 'container', id: l.id });
  return r ? { ...l, grid: hideUnfound(l.grid, r.shown, hide.items) } : l;
}

/*
 * What a viewer hasn't found yet (search.ts) goes to them as a stand-in of its size in its
 * place (C21): grid places stay as the sim has them, so their actions still name the right
 * cell, and the client draws a "?" there as it always did. Nothing of it is sent: not what
 * it is, how many, or what's inside a bag. Found, the real item replaces it.
 */
function hideUnfound(grid: Grid, shown: ReadonlySet<Item>, items: ItemDb): Grid {
  if (grid.items.every((g) => shown.has(g.item))) return grid;
  return {
    ...grid,
    items: grid.items.map((g) => (shown.has(g.item) ? g : { ...g, item: standIn(items, g.item) })),
  };
}

function standIn(items: ItemDb, item: Item): Item {
  const [w, h] = itemSize(items, item);
  return { item: hiddenItemId(w, h), count: 1 };
}

/** A body's gear for a viewer in reach: what it wears whole, its grids as found (hideUnfound). */
function bodyGear(state: SimState, c: Character, viewer: Character, items?: ItemDb): Gear {
  const r = items && revealed(state, viewer, { kind: 'body', id: c.id });
  if (!items || !r) return c.gear;
  const g = c.gear;
  const hide = (grid: Grid): Grid => hideUnfound(grid, r.shown, items);
  return {
    ...g,
    pockets: hide(g.pockets),
    rig: g.rig?.grid ? { ...g.rig, grid: hide(g.rig.grid) } : g.rig,
    backpack: g.backpack?.grid ? { ...g.backpack, grid: hide(g.backpack.grid) } : g.backpack,
  };
}

/** A ground item as the viewer sees it (if inside the fog): a bag's contents only in reach. */
export function groundView(
  g: GroundItem,
  viewer: Character | undefined,
  world?: CollisionWorld,
): GroundItem {
  if (!g.item.grid || (viewer && groundInReach(viewer, g, world))) return g;
  return { ...g, item: { ...g.item, grid: emptyGrid(g.item.grid) } };
}

/** Whether a ground item is inside the fog for the viewer. */
export function groundSeen(g: GroundItem, viewer: Character | undefined, range: number): boolean {
  return !!viewer && hypot(g.x - viewer.x, g.z - viewer.z) <= range;
}

/** The raid's records, the viewer's own only. */
export function raidView(raid: RaidState | null, viewer: EntityId): RaidState | null {
  if (!raid) return raid;
  const own = <T>(m: Record<string, T>): Record<string, T> =>
    String(viewer) in m ? { [viewer]: m[viewer]! } : {};
  // Who is with whom stays on the raid server: a stranger's party would be theirs to read.
  const { sides: _sides, ...rest } = raid;
  const out: RaidState = {
    ...rest,
    investigate: raid.investigate.filter((s) => s.holder === viewer),
  };
  if (raid.searches) {
    const prefix = `${viewer}|`;
    const searches: NonNullable<RaidState['searches']> = {};
    for (const k in raid.searches) if (k.startsWith(prefix)) searches[k] = raid.searches[k]!;
    out.searches = searches;
  }
  if (raid.open) out.open = own(raid.open);
  if (raid.records) out.records = own(raid.records);
  if (raid.watch) out.watch = own(raid.watch);
  if (raid.wallet) out.wallet = own(raid.wallet);
  return out;
}

/** Where an event is heard from, and how far it carries; null if it isn't a sound. */
function soundOf(
  e: SimEvent,
  state: SimState,
  world: CollisionWorld,
): { x: number; y: number; z: number; range: number } | null {
  const at = (id: EntityId) => state.entities.find((c) => c.id === id);
  const char = (id: EntityId, range: number) => {
    const c = at(id);
    return c ? { x: c.x, y: c.y, z: c.z, range } : null;
  };
  const S = VIEW.sounds;
  switch (e.type) {
    case 'shot':
      return { x: e.fromX, y: e.fromY, z: e.fromZ, range: e.loudness };
    case 'explosion':
    case 'glass':
      return { x: e.x, y: e.y, z: e.z, range: e.loudness };
    case 'swing':
      return { x: e.x, y: e.y, z: e.z, range: S.swing };
    case 'bounce':
      return { x: e.x, y: e.y, z: e.z, range: S.bounce };
    case 'throw':
      return char(e.by, S.throw);
    case 'door': {
      const d = world.doors[e.door];
      return d ? { x: d.x, y: d.y, z: d.z, range: S.door } : null;
    }
    case 'doorSwitched': {
      const d = world.doors[e.door];
      return d ? { x: d.x, y: d.y, z: d.z, range: S.doorSwitched } : null;
    }
    case 'switch': {
      const s = world.switches[e.index];
      return s ? { x: s.x, y: s.y, z: s.z, range: S.switch } : null;
    }
    case 'callout':
    case 'voice':
      return char(e.by, S.voice);
    case 'pain':
      return char(e.by, S.pain);
    case 'click':
      return { x: e.x, y: e.y, z: e.z, range: S.click };
    case 'wire':
      return char(e.target, S.wire);
    default:
      return null;
  }
}

/** The tick's events as the viewer perceives them. */
export function eventsFor(
  state: SimState,
  world: CollisionWorld,
  perception: Perception,
): SimEvent[] {
  const v = perception.viewer;
  const me = state.entities.find((c) => c.id === v);
  const out: SimEvent[] = [];
  const sees = (id: EntityId) => {
    const l = perception.level(id);
    return l === 'self' || l === 'seen';
  };
  for (const e of state.events) {
    switch (e.type) {
      // Only the one who did it.
      case 'inventory':
      case 'search':
      case 'investigate':
      case 'leave':
      case 'spawnRequest':
        if (e.by === v) out.push(e);
        continue;
      case 'damage':
        if (e.target === v || e.by === v) out.push(e);
        else if (sees(e.target)) out.push({ ...e, amount: 0, absorbed: 0, wear: 0 });
        continue;
      case 'death':
        if (e.target === v || e.by === v || sees(e.target)) out.push(e);
        continue;
    }
    const s = soundOf(e, state, world);
    if (!s || !me) continue;
    const d = hypot3(s.x - me.x, s.y - me.y, s.z - me.z);
    if (d > s.range) continue;
    const by = 'by' in e ? e.by : 'target' in e ? e.target : undefined;
    if (by === undefined || sees(by)) {
      out.push(e);
      continue;
    }
    out.push(heardEvent(e, d, perception));
  }
  return out;
}

/** An event whose source the viewer can't see: where it came from made coarse, and who did it, unknown. */
function heardEvent(e: SimEvent, d: number, perception: Perception): SimEvent {
  const out = { ...e } as Record<string, unknown>;
  if ('by' in out) out.by = -1;
  if (e.type === 'shot') {
    out.fromX = out.toX = coarse(e.fromX, d);
    out.fromY = out.toY = coarse(e.fromY, d);
    out.fromZ = out.toZ = coarse(e.fromZ, d);
    out.hit = 'none';
    out.target = -1;
  }
  if ('x' in e && 'z' in e) {
    out.x = coarse(e.x, d);
    out.y = coarse(e.y, d);
    out.z = coarse(e.z, d);
  }
  if (
    e.type === 'callout' &&
    perception.level(e.target) !== 'self' &&
    perception.level(e.target) !== 'seen'
  )
    out.target = -1;
  return out as unknown as SimEvent;
}

/** The keys of the state each player gets their own view of (net/raid-sync.ts). */
export const PERSONAL = ['entities', 'loot', 'ground', 'left', 'raid', 'grenades'] as const;

/** Never sent at all: the server's own (AI planning, switch noises the AI hears). */
export const SERVER_ONLY = ['pois', 'squads', 'noises'] as const;

/**
 * The viewer's whole view of the personal parts of the state, as their copy should be after
 * this tick: what the sync keeps them in step with, and what the tests check against.
 */
export function personalView(
  state: SimState,
  perception: Perception,
  world?: CollisionWorld,
  /** With it, what the viewer hasn't found is sent as stand-ins (the raid server's views). */
  items?: ItemDb,
): Record<(typeof PERSONAL)[number], unknown> {
  const me = state.entities.find((c) => c.id === perception.viewer);
  const entities: Character[] = [];
  for (const e of state.entities) {
    const v = characterView(state, e, perception.level(e.id), me, world, items);
    if (v) entities.push(v);
  }
  return {
    entities,
    loot: state.loot.map((l) => containerView(l, me, world, items && { state, items })),
    ground: state.ground
      .filter((g) => groundSeen(g, me, perception.range))
      .map((g) => groundView(g, me, world)),
    left: state.left.filter((l) => l.character.id === perception.viewer),
    raid: raidView(state.raid, perception.viewer),
    grenades: state.grenades.filter((g) => perception.grenades.has(g.id)),
  };
}
