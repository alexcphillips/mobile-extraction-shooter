import type {
  EnemyDef,
  Gear,
  HangarModuleDef,
  Item,
  ItemDef,
  MyListingStatus,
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

/** One of a player's market listings. */
export interface MarketListingRow {
  id: string;
  /** The item as it went into escrow, its count how many were listed. */
  item: Item;
  count: number;
  sold: number;
  /** Each. */
  price: number;
  fee: number;
  /** What its sales came to. */
  earned: number;
  status: MyListingStatus;
  /** Items still to go back to the seller (canceled or expired, not collected). */
  toReturn: number;
  createdAt: number;
  expiresAt: number;
}

/** A sale on the market, seen from the player's side: what they sold or bought, and with whom. */
export interface MarketTradeRow {
  id: string;
  item: string;
  count: number;
  total: number;
  at: number;
  /** The other player; null if their account is gone. */
  other: { id: string; username: string } | null;
  /** For a sale: whether the seller has collected the money. */
  collected: boolean;
}

export interface MarketStats {
  listings: number;
  up: number;
  soldOut: number;
  canceled: number;
  expired: number;
  itemsListed: number;
  itemsSold: number;
  /** Money from sales, collected or waiting. */
  earned: number;
  waiting: number;
  /** Listing fees paid. */
  fees: number;
  /** Items in canceled or expired listings not yet back in the stash. */
  toReturn: number;
  purchases: number;
  itemsBought: number;
  spent: number;
  /** Different players they've bought from, and sold to. */
  sellers: number;
  buyers: number;
}

/** A player's market: totals over everything, and their latest listings and trades. */
export interface PlayerMarket {
  /** False when this database hasn't the market yet (a deploy brings it). */
  ready: boolean;
  stats: MarketStats;
  listings: MarketListingRow[];
  sold: MarketTradeRow[];
  bought: MarketTradeRow[];
  now: number;
}

/** A day on the market: money traded, sales and listing fees taken. */
export interface MarketDay {
  at: number;
  traded: number;
  sales: number;
  fees: number;
}

/** One sale between two players, for the overview's feed. */
export interface MarketSaleRow {
  id: string;
  item: string;
  count: number;
  total: number;
  at: number;
  /** Null when the account is gone. */
  seller: { id: string; username: string } | null;
  buyer: { id: string; username: string } | null;
}

/** The whole market at a glance. "Recent" is the overview's days (DAYS). */
export interface MarketOverview {
  /** False when this database hasn't the market yet (a deploy brings it). */
  ready: boolean;
  /** Up for sale now. */
  up: { listings: number; items: number; worth: number; sellers: number };
  recent: {
    sales: number;
    items: number;
    traded: number;
    fees: number;
    listings: number;
    sellers: number;
    buyers: number;
  };
  ever: { sales: number; traded: number; fees: number; listings: number };
  /** Sale money not yet collected by sellers. */
  waiting: number;
  days: MarketDay[];
  /** Recent, most money first. */
  items: { item: string; sales: number; count: number; traded: number }[];
  sellers: { id: string; username: string; traded: number; sales: number }[];
  buyers: { id: string; username: string; traded: number; sales: number }[];
  /** Up now, most items first, with the lowest price each. */
  listed: { item: string; listings: number; count: number; cheapest: number }[];
  feed: MarketSaleRow[];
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
  | { type: 'rep'; vendor: string; rep: number }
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

// The Engagement, Content and Economy pages (board-insights.ts). Their days are UTC.

/** Halfway values of a set of raids' performance. */
export interface PerfRow {
  /** A map's raid id, or a graphics setting. */
  key: string;
  device: 'phone' | 'pc';
  raids: number;
  fps: number;
  low: number;
  loadMs: number;
  /** Share of these raids whose slowest 5% of frames were under 30 a second. */
  choppy: number;
  /**
   * Rubber-banding (RaidNet), over the raids that reported it, as totals over their minutes so
   * a few bad raids show: meters you were put right a minute, and the share of raids with a
   * jump (from the phones that sent theirs); seconds held stalled, and inputs never used, a minute
   * (the raid server's). Null with none reported.
   */
  pulled: number | null;
  snapped: number | null;
  stalled: number | null;
  dropped: number | null;
}

export interface ErrorGroup {
  key: string;
  message: string;
  stack: string | null;
  count: number;
  players: number;
  first: number;
  last: number;
  phone: number;
  pc: number;
  versions: string[];
  screens: string[];
}

export interface Engagement {
  /** Playing today, in the last 7 days and in the last 30. */
  active: { day: number; week: number; month: number };
  days: { at: number; players: number; joined: number; raids: number; minutes: number }[];
  /** Of the players old enough to tell, how many came back. */
  retention: {
    nextDay: { back: number; of: number };
    week: { back: number; of: number };
    month: { back: number; of: number };
  };
  /** Players by the week they joined: how many, and how many came back. */
  cohorts: { at: number; joined: number; nextDay: number; week: number; month: number }[];
  /** How far new players get, in order. */
  funnel: { step: string; players: number }[];
  /** Hours from joining to each level, halfway, for players joined since this was recorded. */
  levels: { level: number; players: number; hours: number }[];
  errors: { groups: ErrorGroup[]; reports: number; players: number };
  perf: { maps: PerfRow[]; graphics: PerfRow[]; raids: number };
}

export interface QuestStat {
  id: string;
  locked: number;
  available: number;
  active: number;
  ready: number;
  done: number;
  /** For active quests: the objective they're on, and how many are on it. */
  stuck: { objective: string; players: number }[];
  /** Hours from accepting to done, halfway; null before any were done while recorded. */
  hours: number | null;
}

/** Where a raid ended on its map. */
export interface MapPoint {
  x: number;
  y: number;
  z: number;
  outcome: 'extracted' | 'killed' | 'mia';
  /** Seconds into the raid. */
  seconds: number;
  /** A death someone dealt (RaidDeath): who, and where the blow came from, x and z. */
  by?: string;
  from?: [number, number];
  /** Whether a shot did it: `from` is then where it left from, else where the killer was. */
  shot?: boolean;
}

export interface MapStat {
  raid: string;
  /** The map it's played on, to draw. */
  map: string;
  /** Where raids ended, for those that said (raids from this build on). */
  points: MapPoint[];
  /** For each spawn: raids from it, and deaths in their first two minutes. */
  spawns: { spawn: string; raids: number; early: number }[];
  /**
   * Averages over raids whose worth was recorded: gear taken in, what came out (after the
   * outcome, less a paid exit) and of that what was found in raid. By outcome too.
   */
  value: {
    raids: number;
    in: number;
    out: number;
    found: number;
    extracted: number | null;
    died: number | null;
  };
  raids: number;
  players: number;
  extracted: number;
  killed: number;
  mia: number;
  /** Averages. */
  seconds: number;
  kills: number;
  exits: { id: string; n: number }[];
  deaths: { detail: string; n: number }[];
}

export interface HangarStat {
  module: string;
  /** Players at each level, from 0. */
  levels: number[];
  /** Players whose next level waits on: power, money, or items (each item short, how many). */
  power: number;
  money: number;
  ready: number;
  short: { item: string; players: number }[];
}

export interface ContentStats {
  players: number;
  quests: QuestStat[];
  maps: MapStat[];
  hangar: HangarStat[];
  /** The days the map figures cover. */
  days: number;
}

export interface ItemStat {
  item: string;
  /** In every profile: stacks counted whole. */
  held: number;
  players: number;
  found: number;
  /** What a vendor pays for one. */
  vendor: number;
  /** On the market, recently: average each, and how many sold. Null if none. */
  market: { each: number; sold: number } | null;
}

/** A vendor offer's use over the recent days; index is its place in the vendor's list then. */
export interface OfferStat {
  vendor: string;
  index: number;
  item: string;
  bought: number;
  purchases: number;
  players: number;
}

export interface Economy {
  /** Vendor offers bought, and items sold to vendors (count and players), over the days. */
  offers: OfferStat[];
  sold: { item: string; count: number; players: number }[];
  /** Money held by every player now. */
  held: number;
  days: { at: number; in: number; out: number }[];
  /** Where money came from and went, over the days: by why (profiles.ts Why, or start). */
  reasons: { why: string; in: number; out: number; changes: number }[];
  items: ItemStat[];
  /** False when this database hasn't the events yet (a deploy brings them). */
  ready: boolean;
}

/** A raid the raid server recorded (docs/features/replays.md), for the Recordings page. */
export interface RecordedRaid {
  /** The raid's room (raids.room): what its recording is kept under. */
  room: string;
  /** When its last part came. */
  at: number;
  /** How many recordings it is: one more each time the raid was carried on after a reset. */
  recordings: number;
  bytes: number;
  /** The raid played (content/raids), if a player's raid row still names the room. */
  raid: string | null;
  players: { name: string; outcome: string | null; detail: string | null; tester: boolean }[];
}

/** A room's recordings as stored: each one's parts in order, gzipped JSON in base64. */
export interface StoredRecordings {
  /** `at`: when its first part was stored, to tell which deploy of its build ran it. */
  recordings: { seg: number; at: number; parts: string[] }[];
}

/** One side's character in a fight (RaidFight). */
export interface RaidFightPart {
  /** 'player', or an enemy's type. */
  kind: string;
  /** A player's account. */
  account?: string;
  shots: number;
  hits: number;
  /** HP they took off others in the fight. */
  dealt: number;
  died: boolean;
}

/** An exchange of fire in a raid, as its replay shows it (raid-facts.ts). */
export interface RaidFight {
  /** When it began, seconds into the raid, and how long it went on. */
  t: number;
  secs: number;
  /** Where the one who shot first stood, and where the one they shot at did. */
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  range: number;
  /** Indexes into parts: who shot first, at whom, and who first hurt another (or null). */
  first: number;
  at: number;
  firstHit: number | null;
  /** The one shot at first was an AI that hadn't noticed the shooter; null for a player. */
  unaware: boolean | null;
  parts: RaidFightPart[];
}

/** What a raid's replay tells about its play (docs/features/replays.md → Analytics). */
export interface RaidFacts {
  v: number;
  map: string;
  seconds: number;
  /** Movement: the side of a cell (m), and the seconds one look is worth. */
  cell: number;
  look: number;
  players: { account: string; name: string }[];
  /** By account: [cell x, cell z, height (m), looks that found them there]. */
  heat: Record<string, number[][]>;
  fights: RaidFight[];
}

/** The maps that have raids' facts, for the Play page. */
export interface FactsMaps {
  maps: { map: string; raids: number }[];
}

/** A map's raids' facts as stored: each gzipped JSON (RaidFacts) in base64, newest first. */
export interface StoredFacts {
  raids: { room: string; at: number; build: string; data: string }[];
  /** The accounts among them that are testers: left out unless asked for. */
  testers: string[];
}
