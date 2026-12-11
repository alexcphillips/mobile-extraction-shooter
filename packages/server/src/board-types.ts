import type {
  EnemyDef,
  Gear,
  HangarModuleDef,
  ItemDef,
  Profile,
  QuestDef,
  RaidDef,
  VendorDef,
} from '@mes/shared';

/*
 * What the admin board's page and its server (board.ts, run by scripts/admin.mjs) send
 * each other. Times are Unix milliseconds.
 */

/** Which database: the deployed game's, or this machine's dev one. */
export type Place = 'live' | 'local';

/** What a player is doing: `lost` is a raid still open long after it must have ended. */
export type Doing = 'menu' | 'raid' | 'lost' | 'offline';

export interface PlayerStats {
  raids: number;
  extracted: number;
  killed: number;
  mia: number;
  kills: number;
  /** Time in raids, in seconds. */
  seconds: number;
}

export interface PlayerRow {
  id: string;
  username: string;
  createdAt: number;
  /** When they were last known to be playing; null if never since joining. */
  lastActive: number | null;
  doing: Doing;
  device: string | null;
  /** The raid they're in. */
  raid: { id: string; raid: string; startedAt: number } | null;
  party: string | null;
  version: number;
  /** Null when the stored profile can't be read: `broken` says why. */
  money: number | null;
  xp: number;
  stashWorth: number;
  gearWorth: number;
  broken: string | null;
  stats: PlayerStats;
}

export interface RaidRow {
  id: string;
  account: string;
  username: string;
  raid: string;
  startedAt: number;
  endedAt: number | null;
  /** extracted, killed, mia or wiped; null while open. */
  outcome: string | null;
  seconds: number | null;
  kills: number | null;
  detail: string | null;
}

export interface RaidDetail extends RaidRow {
  /** Everything they had when it ended. */
  gear: Gear | null;
  worth: number;
  killed: { enemy: string; head?: true }[];
  searched: number;
}

export interface PlayerDetail {
  row: PlayerRow;
  profile: Profile | null;
  raids: RaidRow[];
  friends: { id: string; username: string }[];
  sessions: number;
  lockedUntil: number;
}

export interface Day {
  /** Midnight, this machine's time. */
  at: number;
  extracted: number;
  killed: number;
  mia: number;
}

export interface Overview {
  days: Day[];
  feed: RaidRow[];
  /** What ended raids badly, most first. */
  deaths: { detail: string; n: number }[];
}

export interface MapRow {
  id: string;
  name: string;
  /** Still being built: closed in the live game unless switched on. */
  dev: boolean;
  open: boolean;
  /** Switched by hand, rather than as its content file says. */
  switched: boolean;
  playing: number;
  /** Raids begun in the last 7 days. */
  week: number;
}

export interface Maps {
  maps: MapRow[];
  /** False when this database hasn't the switches yet (a deploy brings them). */
  ready: boolean;
}

export interface Check {
  name: string;
  state: 'good' | 'warn' | 'bad';
  says: string;
}

export interface Health {
  checks: Check[];
  at: number;
}

export interface DeployInfo {
  at: number;
  version: string;
  /** The commit it was deployed from; `guess` when only the time says so. */
  commit: { hash: string; subject: string; guess: boolean; dirty: boolean } | null;
  /** Commits here since that one. */
  behind: number | null;
}

/** What the page needs of the game's content. */
export interface BoardContent {
  items: ItemDef[];
  vendors: VendorDef[];
  quests: QuestDef[];
  hangar: HangarModuleDef[];
  raids: RaidDef[];
  enemies: EnemyDef[];
}

/**
 * Where an item is in a profile: a gear slot, `pockets`, `vault`, `quest` or `stash:<page>`,
 * then indexes into that grid and the grids of bags in it. No indexes: what's in the slot.
 */
export interface ItemPath {
  in: string;
  path: number[];
}

/** A change to one player. */
export type Edit =
  | { type: 'money'; add: number }
  | { type: 'money'; set: number }
  | { type: 'xp'; set: number }
  | { type: 'give'; item: string; count: number; page?: number; found?: boolean }
  /** `item` is the id expected there; `count` left out takes the whole stack. */
  | { type: 'take'; at: ItemPath; item: string; count?: number }
  | { type: 'quest'; quest: string; state: 'active' | 'done' | 'none' }
  | { type: 'rep'; vendor: string; rep: number }
  | { type: 'hangar'; module: string; level: number }
  | { type: 'closeRaid' }
  | { type: 'wipe' }
  | { type: 'signOut' };

export interface EditRequest {
  /** The profile version the board showed. */
  version: number;
  edit: Edit;
}

export interface LogEntry {
  id: string;
  at: number;
  place: Place;
  account: string | null;
  username: string | null;
  says: string;
  /** Whether it can still be tried to undo. */
  undoable: boolean;
}
