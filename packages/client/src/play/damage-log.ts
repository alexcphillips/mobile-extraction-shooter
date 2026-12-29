import { TICK_RATE, ZONE_NAMES, type DamageEvent, type DeathEvent } from '@mes/shared';

/**
 * What hurt you in a raid, for the results screen after a death: one row per enemy and
 * weapon (shot or knife), plus falls and bleeding.
 * Plain JSON, so it's saved with the raid for resuming.
 */
export interface DamageSource {
  /** `${entity}:shot`, `${entity}:melee`, 'fall' or 'bleeding'. */
  key: string;
  /** What to call it: the enemy type ("Jug"), "Fall" or "Bleeding". */
  name: string;
  cause: DamageEvent['cause'] | 'bleed';
  hits: number;
  /** HP lost, spillover to the chest included. */
  damage: number;
  /** What armor took. */
  absorbed: number;
  /** Zones hit, by name, in the order first hit. */
  zones: string[];
  /** The source of the hit that killed you. */
  killed: boolean;
}

export type DamageLog = DamageSource[];

function sourceFor(log: DamageLog, key: string, name: string, cause: DamageSource['cause']) {
  let s = log.find((x) => x.key === key);
  if (!s) {
    s = { key, name, cause, hits: 0, damage: 0, absorbed: 0, zones: [], killed: false };
    log.push(s);
  }
  return s;
}

/** A hit's zone by name: ZONE_NAMES, or "face" for a head hit to the face (GZ-3). */
export function zoneName(e: DamageEvent): string {
  return e.face ? 'face' : ZONE_NAMES[e.zone]!;
}

/** Records a hit you took; name is the shooter's (unused for a fall). Returns its key. */
export function logHit(log: DamageLog, e: DamageEvent, name: string): string {
  const key = e.cause === 'fall' ? 'fall' : `${e.by}:${e.cause}`;
  const s = sourceFor(log, key, e.cause === 'fall' ? 'Fall' : name, e.cause);
  // A blast hurts every zone at once, head first: one hit, not six.
  if (e.cause !== 'explosion' || e.zone === 0) s.hits++;
  s.damage += e.amount;
  s.absorbed += e.absorbed;
  const zone = zoneName(e);
  if (!s.zones.includes(zone)) s.zones.push(zone);
  return key;
}

/** Adds HP lost to bleeding. */
export function logBleed(log: DamageLog, amount: number): void {
  if (amount > 0) sourceFor(log, 'bleeding', 'Bleeding', 'bleed').damage += amount;
}

/** Marks what killed you. */
export function logKiller(log: DamageLog, key: string): void {
  for (const s of log) s.killed = s.key === key;
}

/**
 * One hit, or one tick's hits (a shotgun's pellets, a blast's zones), between you and an
 * enemy, either way: the results screen lists the fight with whoever killed you, hit by
 * hit (2026-11-10). Plain JSON, saved with the raid like DamageLog.
 */
export interface FightHit {
  tick: number;
  /** The enemy's entity; 0 for what killed you with no enemy in it (logOwnDeath). */
  other: number;
  /** You hit them (else they hit you). */
  dealt: boolean;
  cause: DamageSource['cause'];
  /** Zones hit, by name, in order. */
  zones: string[];
  hits: number;
  damage: number;
  absorbed: number;
  /**
   * Durability the armor hit lost (theirs, or yours): what it lost, never what it has left.
   * Missing in a fight saved before it was kept.
   */
  wear?: number;
  /** Their hit that killed you. */
  killing?: true;
  /** The killing hit's zone and the one its damage spilled over to, by name (DeathEvent.spill). */
  spill?: { from: string; to: string };
  /** Meters between shooter and target, when it landed (2026-11-11). */
  distance?: number;
  /** The shooter's gun (or KNIFE_ID) and the round, item ids, when known (2026-11-11). */
  weapon?: string;
  ammo?: string;
}

/** What logFight can't see in a DamageEvent: how far, and with what. */
export interface FightInfo {
  distance?: number;
  weapon?: string;
  ammo?: string;
}

export type FightLog = FightHit[];

/** Enough for any one fight; the oldest go first. */
const FIGHT_CAP = 500;

/** Records a hit between you and someone else; falls and your own grenade aren't a fight. */
export function logFight(
  log: FightLog,
  e: DamageEvent,
  you: number,
  tick: number,
  info?: FightInfo,
): void {
  const dealt = e.by === you;
  if (dealt === (e.target === you) || e.by === 0) return;
  // A hit doing nothing (a body already dead, a tutorial dummy) isn't part of it.
  if (e.amount <= 0 && e.absorbed <= 0) return;
  const other = dealt ? e.target : e.by;
  const last = log[log.length - 1];
  const zone = zoneName(e);
  if (
    last &&
    last.tick === tick &&
    last.other === other &&
    last.dealt === dealt &&
    last.cause === e.cause
  ) {
    if (e.cause !== 'explosion') last.hits++;
    last.damage += e.amount;
    last.absorbed += e.absorbed;
    last.wear = (last.wear ?? 0) + e.wear;
    if (!last.zones.includes(zone)) last.zones.push(zone);
    return;
  }
  log.push({
    tick,
    other,
    dealt,
    cause: e.cause,
    zones: [zone],
    hits: 1,
    damage: e.amount,
    absorbed: e.absorbed,
    wear: e.wear,
    ...info,
  });
  if (log.length > FIGHT_CAP) log.shift();
}

/** Marks their latest hit on you as the one that killed you, by spillover if it was. */
export function logKillingHit(log: FightLog, other: number, spill?: DeathEvent['spill']): void {
  for (let i = log.length - 1; i >= 0; i--) {
    const h = log[i]!;
    if (h.other === other && !h.dealt) {
      h.killing = true;
      if (spill) nameSpill(h, spill);
      return;
    }
  }
}

/**
 * Adds a tick's hit on you from a fall or your own grenade (`into`: the tick's so far). Kept
 * out of the fight unless it kills you: see logOwnDeath.
 */
export function ownHit(into: FightHit | null, e: DamageEvent, tick: number): FightHit | null {
  if (e.amount <= 0) return into;
  const zone = zoneName(e);
  if (!into)
    return {
      tick,
      other: 0,
      dealt: false,
      cause: e.cause,
      zones: [zone],
      hits: 1,
      damage: e.amount,
      absorbed: e.absorbed,
      wear: e.wear,
    };
  into.damage += e.amount;
  into.absorbed += e.absorbed;
  into.wear = (into.wear ?? 0) + e.wear;
  if (!into.zones.includes(zone)) into.zones.push(zone);
  return into;
}

/** Ends the fight with a death no enemy's hit made: a fall, your own grenade or bleeding. */
export function logOwnDeath(log: FightLog, death: FightHit, spill?: DeathEvent['spill']): void {
  log.push({ ...death, killing: true });
  if (spill) nameSpill(log[log.length - 1]!, spill);
}

function nameSpill(h: FightHit, spill: NonNullable<DeathEvent['spill']>): void {
  h.spill = { from: ZONE_NAMES[spill.from]!, to: ZONE_NAMES[spill.to]! };
}

/** What a row with no enemy in it is called. */
export function ownDeathName(h: FightHit): string {
  return h.cause === 'bleed' ? 'Bleeding' : h.cause === 'fall' ? 'Fall' : 'Your own grenade';
}

/** Hits more than 30 s apart are separate fights. */
export const COMBAT_GAP_TICKS = 30 * TICK_RATE;

/**
 * The latest fight, with everyone in it, newest hit first (2026-11-11): back from the last
 * hit while each is within COMBAT_GAP_TICKS of the one after it. A death with no enemy in it
 * is on top of the latest fight however long after: you bleed out from that fight's wounds.
 */
export function lastCombat(log: FightLog, gap = COMBAT_GAP_TICKS): FightHit[] {
  const out: FightHit[] = [];
  for (let i = log.length - 1; i >= 0; i--) {
    const h = log[i]!;
    const next = out[out.length - 1];
    if (next && next.other !== 0 && next.tick - h.tick > gap) break;
    out.push(h);
  }
  return out;
}
