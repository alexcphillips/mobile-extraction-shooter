import type { Profile } from './profile';
import type { Settings } from './settings';
import type { Gear } from './sim/gear';
import type { ItemRef } from './sim/looting';
import type { LeaveReason } from './sim/raid';
import type { QuestRecord } from './sim/quest-record';
import type { RaidKillXp } from './xp';

/** Bumped when the client/server API changes incompatibly. */
export const PROTOCOL_VERSION = 1;

export interface HelloResponse {
  message: string;
  protocolVersion: number;
  tickRate: number;
}

/*
 * The account and raid API (session 12). Every route is under /api and speaks JSON. A
 * session is an HttpOnly cookie set by register and login. Errors are an ApiError with
 * a 4xx status.
 */

export const ACCOUNT = {
  /** Usernames: letters, digits, _ and -, unique ignoring case. */
  username: /^[A-Za-z0-9_-]{3,20}$/,
  minPassword: 8,
  maxPassword: 200,
} as const;

/** POST /api/register and POST /api/login. */
export interface LoginRequest {
  username: string;
  password: string;
}

/** A raid the server has started and not yet had the result of. */
export interface OpenRaid {
  id: string;
  /** The raid config's id. */
  raid: string;
  /** Unix time in milliseconds. */
  startedAt: number;
  /** Its room on the raid server, once the player was let in: where a reload goes back to. */
  room?: string;
}

/** GET /api/profile, and the reply to everything that changes it. */
export interface ProfileResponse {
  username: string;
  /** Goes up by one with every change; PUT /api/profile must name the one it read. */
  version: number;
  profile: Profile;
  /** While set, the gear is in the raid and the profile can't be edited. */
  raid: OpenRaid | null;
  /**
   * A number of the player's own (vendors.ts shopperSeed), for what is drawn apart for
   * each player: a pool vendor's stock.
   */
  shopper: number;
  /** The settings last saved from any device, or null if none ever were. */
  settings: SavedSettings | null;
  /**
   * The server's clock (ms) as it answered (H2), so the client works out times from this,
   * not its own clock.
   */
  now: number;
  /**
   * An admin account (2026-11-09): sees the stats overlay and its setting. Sent with
   * GET /api/profile, logging in and registering; missing from other replies.
   */
  admin?: boolean;
}

/** Settings as synced: the newest change wins, wherever it was made. */
export interface SavedSettings {
  settings: Settings;
  /** When they were changed, on the device that changed them (Unix ms). */
  at: number;
}

/** PUT /api/profile: moving things around between raids. */
export interface SaveProfileRequest {
  version: number;
  profile: Profile;
  /**
   * Admin cheat (infinite consumables): repairs needn't spend kit points. Ignored except
   * on the dev server.
   */
  freeRepairs?: boolean;
}

/**
 * POST /api/vendors/:id/buy (session 13b): buys one of a vendor's offers, by its index in
 * the vendor's list, into the stash, page `page` (from 0) first.
 */
export interface BuyRequest {
  version: number;
  offer: number;
  page?: number;
  /** How many of the offer (1 to MAX_BUY); 1 if left out. */
  times?: number;
}

/**
 * POST /api/vendors/sell (session 13b): sells items from the gear or the stash pages, all
 * or none, by their places as the stash screen sees them (stashOwner for a page).
 */
export interface SellRequest {
  version: number;
  from: ItemRef[];
  /** With one item: how many of its stack (the rest stays); all of it when left out. */
  count?: number;
}

/**
 * Quests (session 14), each naming the profile version read: POST /api/quests/:id/accept,
 * POST /api/quests/:id/hand-over (QuestHandOverRequest: the objective's items from the
 * stash) and POST /api/quests/:id/complete (QuestCompleteRequest: the rewards into the
 * stash, page `page` first).
 */
export interface QuestRequest {
  version: number;
}

export interface QuestHandOverRequest extends QuestRequest {
  objective: string;
}

export interface QuestCompleteRequest extends QuestRequest {
  page?: number;
}

/** The Hangar (H1), naming the profile version read: POST /api/hangar/:id/upgrade. */
export interface HangarRequest {
  version: number;
}

/**
 * Turning in one item towards a Hangar module's next level (2026-12-12), as many as the
 * stash has up to what it needs: POST /api/hangar/:id/turn-in.
 */
export interface TurnInRequest extends HangarRequest {
  item: string;
}

/**
 * POST /api/admin/give: puts `count` new items into the stash, page `page` first, free.
 * Only on the dev server (`wrangler dev` sets ADMIN); elsewhere the route isn't there.
 */
export interface AdminGiveRequest {
  version: number;
  item: string;
  count: number;
  page?: number;
}

/** POST /api/raids. Starting a raid while one is open counts that one as missing in action. */
export interface StartRaidRequest {
  raid: string;
}

/** PUT /api/settings: saved if newer than what the server has (replies 204 either way). */
export type SaveSettingsRequest = SavedSettings;

/**
 * How a raid ended for a player. `fault` is ours (docs/coop.md C27): the raid server
 * couldn't go on, and the player's gear stays as it went in, with nothing the raid gave.
 */
export type RaidOutcome = LeaveReason | 'killed' | 'fault';

/**
 * POST /api/raids/:id/end. Sending the same result again is harmless. Money (cash) in
 * what's kept goes into the balance (session 13b).
 */
export interface EndRaidRequest {
  how: RaidOutcome;
  /** Everything the player had when the raid ended. The server keeps what the outcome allows. */
  gear: Gear;
  /** Seconds in the raid. */
  seconds: number;
  kills: number;
  /** Each kill's enemy type and whether to the head, for PMC XP (2026-11-11; xp.ts). */
  killed?: RaidKillXp[];
  /** Of the kills, players outside their own party: for PMC XP and the rankings. */
  players?: number;
  /** Of those players, the ones killed with a shot to the head: for PMC XP and the profile's headshot share. */
  playerHeads?: number;
  /** Containers they searched first, for PMC XP. */
  searched?: number;
  /** Where they extracted, or what killed them. */
  detail?: string;
  /** The quest markers they investigated (session 14b), by path id; counted even if they died. */
  investigated?: string[];
  /** The sim's facts for the player's quests (sim/quest-record.ts): kills, zones, uses, exit. */
  record?: QuestRecord;
  /** Admin cheat: keep everything whatever the outcome. Ignored except on the dev server. */
  keepGear?: boolean;
  /** How the raid ran on the device, for the admin board (RaidPerf). */
  perf?: RaidPerf;
  /** How the player's own movement held up between their phone and the raid server (RaidNet). */
  net?: RaidNet;
  /** The spawn it started from, by id, and where the player was when it ended (x, y, z): for the admin board's maps. */
  spawn?: string;
  at?: [number, number, number];
  /** Killed by someone: the killing blow (RaidDeath). Set by the raid server. */
  death?: RaidDeath;
  /** Their shots as the raid server judged them (RaidShots). Left out when they fired none. */
  shots?: RaidShots;
  /** How hurt they were as it ended, if alive (RaidBody). Set by the raid server; only measured so far. */
  body?: RaidBody;
}

/**
 * A player's body as their raid ended, kept with the result (docs/recovery.md, RS-1): what
 * scripts/raid-injuries.mjs reports. By zone, in the order of sim/health.ts ZONE_NAMES.
 */
export interface RaidBody {
  hp: number[];
  bleeding: boolean[];
}

/** The most ShotMarks kept for a raid: the latest, so a death's last fight is there. */
export const SHOT_MARKS_KEPT = 100;

/**
 * A player's shots as the raid server judged them, kept with the raid's result: a report of
 * shots that should have landed is settled from it (scripts/raid-lag.mjs --raid). A shotgun
 * shell is one shot, a hit if any pellet struck someone. The phone's own count of what it
 * drew is RaidNetDevice's, in the result's net.
 */
export interface RaidShots {
  fired: number;
  /** Of those, the ones that struck a character. */
  hit: number;
  /** Judged nearer to now than the phone said it saw: the rewind's limit (RaidLoop.judgedAt). */
  capped: number;
  /** Fired with no new input that tick: the trigger held on from the last one, in a stall. */
  stale: number;
  /** The latest SHOT_MARKS_KEPT, oldest first. */
  last: ShotMark[];
}

/** One shot of RaidShots. */
export interface ShotMark {
  /** The raid's tick it was fired on. */
  at: number;
  hit: 'none' | 'world' | 'character';
  /** Who it struck: an enemy's type by id, or 'player'. */
  target?: string;
  /** Meters to where it stopped. */
  dist: number;
  /** Ticks back it was judged at, and ticks back the phone said it saw (capped when more). */
  back: number;
  asked: number;
  /** No new input that tick (RaidShots.stale). */
  stale?: true;
}

/**
 * What killed a player and from where, kept with the raid's result for the admin board: a
 * report of being shot through a wall is settled from it. Positions are x, y, z in meters.
 */
export interface RaidDeath {
  /** The killer: an enemy's type by id, or 'player'. */
  by: string;
  /**
   * Where the killing shot left from (the shooter's eye). When no shot of that tick did it
   * (a knife, a blast, a wound of theirs bleeding out), the killer's eye as the player died.
   */
  from: [number, number, number];
  /** Where the killing shot struck them. Left out when no shot did it. */
  to?: [number, number, number];
}

/** How a raid ran on the player's device: kept with its result, for the admin board. */
export interface RaidPerf {
  /** Frames a second on average, and at the slowest 5% of frames. */
  fps: number;
  low: number;
  /** Frames counted (the first seconds, and time away, aren't). */
  frames: number;
  /** From choosing the raid to its first frame, in milliseconds. */
  loadMs: number;
  device: 'phone' | 'pc';
  /** The graphics setting it ran at. */
  graphics: string;
  /** The device's half of RaidNet, so far: sent with the rest, then kept in the result's net. */
  net?: RaidNetDevice;
}

/**
 * Rubber-banding, for the admin board: how often a player's phone had them somewhere the
 * raid server didn't. Counts over the whole raid; the board makes them a minute's.
 */
export interface RaidNet extends Partial<RaidNetDevice> {
  /** Inputs the raid server never used: lost in a stall (skipped over), or too many waiting. */
  dropped: number;
  /** Ticks the player was held waiting for an input that hadn't come (a stall). */
  held: number;
  /** Inputs merged into others, more coming in one tick than it moves a player for. */
  merged: number;
  /**
   * When it happened (scripts/raid-lag.mjs --raid): the raid server's marks and the phone's
   * (RaidNetDevice's), together in order of tick. Missing means none were kept.
   */
  marks?: NetMark[];
}

/** The most NetMarks each side keeps for a raid: the latest, so a death's are there. */
export const NET_MARKS_KEPT = 60;

/**
 * A moment the connection faltered, on the raid's own clock, so it can be set beside a death.
 * - stall (raid server): no input came from the phone for `ticks`; `amount` inputs never came.
 * - late (raid server): its own ticks ran `ticks` behind real time; `amount` it never ran.
 * - reset (raid server): it came back from a checkpoint; `ticks` were lost since it.
 * - quiet (phone): no tick came from the raid server for `ticks` frames; then `amount` at once.
 * - pull (phone): put right on `ticks` ticks in a row (each under 2 m), `amount` meters in all.
 * - jump (phone): put right too far to ease in, `amount` meters.
 * - trim (phone): so far ahead of the raid server it cut `amount` inputs it had shown.
 * - freeze (phone): its own ticks stopped for `amount` ms (a hitch, or the app put away).
 * - lost (phone): `amount` shots it drew striking someone, which the raid server judged misses.
 */
export interface NetMark {
  /** The raid's tick it began on (seconds = at / TICK_RATE, as RaidResult's seconds). */
  at: number;
  kind: NetMarkKind;
  ticks: number;
  amount: number;
}

export const NET_MARK_KINDS = [
  'stall',
  'late',
  'reset',
  'quiet',
  'pull',
  'jump',
  'trim',
  'freeze',
  'lost',
] as const;
export type NetMarkKind = (typeof NET_MARK_KINDS)[number];

/** The phone's half of RaidNet (play/coop.ts), sent with RaidPerf. */
export interface RaidNetDevice {
  /** Times your own character was put right by more than 5 cm, and the meters in all. */
  corrections: number;
  pulled: number;
  /** Of those, the ones too far to ease in, which jumped. */
  snaps: number;
  /** The phone's NetMarks (quiet, pull, jump, trim, freeze, lost), the latest NET_MARKS_KEPT. */
  marks?: NetMark[];
  /**
   * Your own shots as the phone drew them when you fired, to set beside the raid server's
   * (RaidShots): how many, and how many it had striking someone. lostHits are those the
   * raid server fired on the same input and judged a miss; a shot it fired on another input
   * (a stall) is in neither, so it is the least there were.
   */
  shown?: number;
  shownHits?: number;
  lostHits?: number;
}

/** POST /api/errors: an error caught on the player's device. */
export interface ClientErrorReport {
  message: string;
  stack?: string;
  device: 'phone' | 'pc';
  /** The build it came from. */
  version: string;
  /** Where in the game: menu, raid, a page. */
  screen: string;
}

export type ApiErrorCode =
  /** Malformed JSON or fields. */
  | 'bad-request'
  /** Well-formed, but over a sanity limit or not possible (message says which). */
  | 'invalid'
  /** No session, or it has expired. */
  | 'signed-out'
  | 'username-taken'
  | 'wrong-login'
  /** Too many wrong passwords; try again later. */
  | 'locked'
  /** Too many requests from this account or place in a short time (T2); try again soon. */
  | 'too-many'
  /** The gear is in a raid. */
  | 'in-raid'
  /** That raid has already ended differently (for example counted as missing). */
  | 'raid-over'
  /** That map is switched off for now. */
  | 'raid-closed'
  /** The profile changed since it was read; read it again. */
  | 'stale'
  | 'not-found';

export interface ApiError {
  error: ApiErrorCode;
  message?: string;
}

/*
 * Friends, presence and the party (docs/coop.md, C1–C3). Accounts are named by their id;
 * usernames are only for showing and for asking someone by name.
 */

export const SOCIAL = {
  maxFriends: 100,
  /** Friend requests you've sent that haven't been answered. */
  maxOutgoing: 20,
  /** Seen within this long counts as online (ms): the menu says it's there every 10 s. */
  onlineMs: 60_000,
  /** How often the menu says it's there, and picks up the party and invites (ms). */
  heartbeatMs: 10_000,
  maxParty: 4,
  /** A party invite not answered in this long lapses (ms). */
  inviteMs: 5 * 60_000,
  /**
   * Away this long (not on the menu, not in a raid) and you drop out of your party, so a party
   * from last night isn't still waiting on ready when you come back (ms).
   */
  awayMs: 30 * 60_000,
  /**
   * The longest raid (the tutorial's 30 minutes): an open raid this recent shows its player as
   * in a raid, and isn't away (ms).
   */
  longestRaidMs: 30 * 60_000,
  /** How long a started raid stays on offer to the members (ms). */
  startMs: 60_000,
  /** A party's join code: letters and digits without look-alikes (0/O, 1/I/L). */
  code: /^[A-HJKMNP-Z2-9]{8}$/,
} as const;

/** The kind of device someone plays on: it decides who hosts a co-op raid (a PC first). */
export type Device = 'phone' | 'pc';

/** What a friend is doing now. */
export type Activity = 'offline' | 'menu' | 'raid';

/** The raid a friend is in. It never names the room: the server finds that itself. */
export interface FriendRaid {
  /** The raid's id in content/raids. */
  raid: string;
  /** Whether they've been let into its room; false while they wait in the queue. */
  started: boolean;
}

export interface Friend {
  /** The friend's account id. */
  id: string;
  username: string;
  activity: Activity;
  /** Their raid while `activity` is `raid`, otherwise null. */
  raid: FriendRaid | null;
  /** The device they were last seen on, or null if never. */
  device: Device | null;
  /** Whether they're in a party with anyone (yours or another). */
  inParty: boolean;
}

/** A friend request, either way round. */
export interface FriendRequest {
  id: string;
  /** The other account: who sent it (incoming) or who it's to (outgoing). */
  account: string;
  username: string;
  /** Unix ms. */
  at: number;
}

/** GET /api/friends, and the reply to every friends route. */
export interface FriendsResponse {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

/**
 * POST /api/friends/requests: asks someone by username. If they've already asked you,
 * this accepts theirs. POST /api/friends/requests/:id/accept and /decline answer one
 * (decline also takes back one you sent); DELETE /api/friends/:account unfriends.
 */
export interface FriendRequestRequest {
  username: string;
}

/** POST /api/presence: the menu is showing, on this kind of device. Replies with the party. */
export interface PresenceRequest {
  device: Device;
}

export interface PartyMember {
  id: string;
  username: string;
  ready: boolean;
  device: Device | null;
  online: boolean;
  /** Their PMC level, so the leader sees who is too low for a locked map (2026-11-11). */
  level: number;
  /**
   * Changes when their gear does, so the lobby fetches how they look (GET
   * /api/party/looks) only then, not with every heartbeat. Empty with no profile.
   */
  look: string;
}

/** A party member's gear as the lobby draws them: wornGear, nothing packed. */
export interface PartyLook {
  id: string;
  look: string;
  gear: Gear;
}

/** GET /api/party/looks: how your party's members look, you included. */
export interface PartyLooksResponse {
  looks: PartyLook[];
}

export interface Party {
  id: string;
  /** For the invite link, /join/<code>. */
  code: string;
  /** The leader's account id: they pick the raid and start it. */
  leader: string;
  /** The raid config the leader picked, or null for none yet. */
  raid: string | null;
  /** In the order they joined; the leader first. */
  members: PartyMember[];
  /** A raid the leader started in the last SOCIAL.startMs, which every member joins. */
  start: PartyStart | null;
}

/** POST /api/party/start: the leader starts the party's raid (C5). */
export interface PartyStart {
  /** Names this raid: its room on the raid server is party:<session>. */
  session: string;
  /** The raid config. */
  raid: string;
  /** Unix ms. */
  at: number;
}

/** An invite to someone's party, from a friend. */
export interface PartyInvite {
  id: string;
  from: string;
  username: string;
  /** How many are in that party now. */
  size: number;
  /** Unix ms; it lapses SOCIAL.inviteMs after. */
  at: number;
}

/**
 * GET /api/party, POST /api/presence, and the reply to every party route. On your own
 * you're in no party (null): the first invite or POST /api/party makes one, you leading.
 */
export interface PartyResponse {
  party: Party | null;
  invites: PartyInvite[];
  /** Your friends, and how many are online (in the menu or a raid, as FriendsResponse has it), for the menu's Friends button (UX-5). */
  friendCount: number;
  friendsOnline: number;
  /** Friends you could invite now: in the menu, not in a raid and not in your party (the lobby's invite figure). */
  friendsFree: number;
  /** Friend requests to you, not yet answered. */
  friendRequests: number;
  /** The raids that can't be started now, by id: switched off, or still being built. */
  closedRaids: string[];
}

/**
 * Party routes: POST /api/party (make one, for its link), POST /api/party/invites
 * (PartyInviteRequest), POST /api/party/invites/:id/accept and /decline, POST
 * /api/party/join (PartyJoinRequest, by link), POST /api/party/leave, POST
 * /api/party/kick (PartyKickRequest, the leader), POST /api/party/ready
 * (PartyReadyRequest), POST /api/party/raid (PartyRaidRequest, the leader).
 */
export interface PartyInviteRequest {
  /** A friend's account id. */
  friend: string;
}

export interface PartyJoinRequest {
  code: string;
}

export interface PartyKickRequest {
  account: string;
}

export interface PartyReadyRequest {
  ready: boolean;
}

export interface PartyRaidRequest {
  raid: string;
}
