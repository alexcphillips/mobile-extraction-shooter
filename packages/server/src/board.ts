import { Hono, type Context } from 'hono';
import {
  GEAR_SLOTS,
  PROFILE,
  PROFILE_FORMAT_VERSION,
  SOCIAL,
  addToStash,
  checkProfile,
  createItem,
  isMoney,
  isQuestItem,
  itemDef,
  takeOff,
  removeAt,
  stackSize,
  standingOf,
  vendorLevel,
  type Gear,
  type GearSlot,
  type Grid,
  type Item,
  type Profile,
} from '@mes/shared';
import type {
  FactsMaps,
  BoardContent,
  Day,
  Edit,
  ItemPath,
  LogEntry,
  Maps,
  Overview,
  Place,
  PlayerDetail,
  MarketDay,
  MarketOverview,
  MarketStats,
  MarketTradeRow,
  PlayerMarket,
  PlayerRow,
  PlayerStats,
  RaidDetail,
  RecordedRaid,
  StoredFacts,
  StoredRecordings,
  RaidRow,
} from './board-types';
import {
  loadEnemies,
  loadHangar,
  loadItems,
  loadQuests,
  loadVendors,
  raidDef,
  raidDefs,
  vendorDef,
} from './content';
import { body, isObject } from './errors';
import { AT_VERSION, parseProfile, profileResponse, writeProfile } from './profiles';
import { closedRaids, raidSwitches } from './raid-switches';
import { LATE_MS, raidRunning } from './social';
import { recordingParts } from './recordings';
import { TESTERS } from './testers';
import { insightRoutes } from './board-insights';
import { gearWorth as gearWorthOf, inGrid, itemsWorth } from './worth';
import { statusOf } from './market';
import { endAsMissing } from './raids';
import { wipeSql } from './wipe';

/*
 * The admin board's server. It runs on the developer's machine (scripts/admin.mjs, `npm
 * run admin`), straight on the database. The Worker never imports this file, so the
 * deployed game has no route that could reach it, and so nothing here checks who's asking.
 */

/** A change made on the board, as kept on this machine: with the profile it replaced. */
export interface LogRecord extends Omit<LogEntry, 'undoable'> {
  undo?: {
    /** The stored profile as it was. */
    data: string;
    /** The version the change left it at: undoing needs it still there. */
    version: number;
  };
}

export interface BoardDeps {
  db: D1Database;
  place: Place;
  log: { add(e: LogRecord): void; all(): LogRecord[] };
  /** Whether an item is only on this machine so far: giving it would break a live save. */
  unreleased?: (item: string) => boolean;
}

const DAY = 24 * 60 * 60 * 1000;
const DAYS = 14;
const FEED = 60;
const HISTORY = 200;
/** D1 takes at most 100 bound values in a statement. */
const CHUNK = 90;

class Refused extends Error {}

const worth = (list: readonly (Item | null | undefined)[]): number => itemsWorth(loadItems(), list);
const gearWorth = (g: Gear): number => gearWorthOf(loadItems(), g);

interface BaseRow {
  id: string;
  username: string;
  created_at: number;
  seen_at: number;
  device: string | null;
  locked_until: number;
  version: number;
  party_id: string | null;
  raid_id: string | null;
  raid: string | null;
  started_at: number | null;
}

const BASE = `SELECT a.id, a.username, a.created_at, a.seen_at, a.device, a.locked_until, p.version,
    m.party_id, r.id AS raid_id, r.raid, r.started_at
  FROM accounts a
  JOIN profiles p ON p.account_id = a.id
  LEFT JOIN party_members m ON m.account_id = a.id
  LEFT JOIN raids r ON r.account_id = a.id AND r.ended_at IS NULL`;

interface StatRow {
  account_id: string;
  outcome: string | null;
  n: number;
  kills: number | null;
  seconds: number | null;
  last: number;
}

const STATS = `SELECT account_id, outcome, count(*) AS n,
    sum(json_extract(result, '$.kills')) AS kills, sum(json_extract(result, '$.seconds')) AS seconds,
    max(CASE WHEN result IS NULL THEN started_at ELSE ended_at END) AS last
  FROM raids`;

const RAID = `SELECT r.id, r.account_id, a.username, r.raid, r.started_at, r.ended_at, r.outcome,
    json_extract(r.result, '$.seconds') AS seconds, json_extract(r.result, '$.kills') AS kills,
    json_extract(r.result, '$.detail') AS detail
  FROM raids r JOIN accounts a ON a.id = r.account_id`;

interface RaidDbRow {
  id: string;
  account_id: string;
  username: string;
  raid: string;
  started_at: number;
  ended_at: number | null;
  outcome: string | null;
  seconds: number | null;
  kills: number | null;
  detail: string | null;
}

const raidRow = (r: RaidDbRow): RaidRow => ({
  id: r.id,
  account: r.account_id,
  username: r.username,
  raid: r.raid,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  outcome: r.outcome,
  seconds: r.seconds,
  kills: r.kills,
  detail: r.detail,
});

function doing(r: BaseRow, now: number): PlayerRow['doing'] {
  if (r.started_at !== null && raidRunning(r.raid!, r.started_at, now)) return 'raid';
  if (now - r.seen_at <= SOCIAL.onlineMs) return 'menu';
  return r.started_at !== null ? 'lost' : 'offline';
}

type Worths = Pick<PlayerRow, 'money' | 'xp' | 'stashWorth' | 'gearWorth' | 'broken'>;

function worths(data: string): Worths {
  try {
    const p = parseProfile(data);
    return {
      money: p.money,
      xp: p.xp,
      stashWorth: worth(p.stash.flatMap(inGrid)),
      gearWorth: gearWorth(p.gear),
      broken: null,
    };
  } catch (err) {
    return { money: null, xp: 0, stashWorth: 0, gearWorth: 0, broken: message(err) };
  }
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function playerRow(r: BaseRow, w: Worths, stats: readonly StatRow[], now: number): PlayerRow {
  const s: PlayerStats = { raids: 0, extracted: 0, killed: 0, mia: 0, kills: 0, seconds: 0 };
  let last = Math.max(r.seen_at, r.started_at ?? 0);
  for (const x of stats) {
    // A wipe closed it: not a raid's end, and not the player's doing.
    if (x.outcome === 'wiped') continue;
    last = Math.max(last, x.last);
    if (x.outcome === null) continue;
    s.raids += x.n;
    s.kills += x.kills ?? 0;
    s.seconds += x.seconds ?? 0;
    if (x.outcome === 'extracted' || x.outcome === 'killed' || x.outcome === 'mia')
      s[x.outcome] += x.n;
  }
  return {
    id: r.id,
    username: r.username,
    createdAt: r.created_at,
    lastActive: last || null,
    doing: doing(r, now),
    device: r.device,
    raid: r.raid_id ? { id: r.raid_id, raid: r.raid!, startedAt: r.started_at! } : null,
    party: r.party_id,
    version: r.version,
    ...w,
    stats: s,
  };
}

/** What's wrong with a profile, or null. An item deleted from the game makes the check throw. */
function problem(p: Profile): string | null {
  try {
    return checkProfile(loadItems(), p);
  } catch (err) {
    return message(err);
  }
}

/** The item a path names and how to take it out, or null if there's nothing there. */
function locate(p: Profile, at: ItemPath): { item: Item; remove: () => void } | null {
  const gear = p.gear as unknown as Record<string, Item | null>;
  let grid: Grid | null | undefined;
  let path = at.path;
  if (at.in.startsWith('stash:')) grid = p.stash[Number(at.in.slice(6))];
  else if (at.in === 'pockets' || at.in === 'vault') grid = p.gear[at.in];
  else if ((GEAR_SLOTS as readonly string[]).includes(at.in)) {
    const slot = at.in as GearSlot;
    const item = gear[slot];
    if (!item) return null;
    if (!path.length)
      return {
        item,
        remove: () => {
          gear[slot] = null;
          if (p.gear.hand === slot) p.gear.hand = 'knife';
        },
      };
    grid = item.grid;
  }
  while (grid) {
    const here: Grid = grid;
    const [i, ...rest] = path;
    const found: Item | undefined = i === undefined ? undefined : here.items[i]?.item;
    if (!found) return null;
    if (!rest.length) return { item: found, remove: () => void removeAt(here, i!) };
    grid = found.grid;
    path = rest;
  }
  return null;
}

const whole = (n: unknown): n is number => Number.isSafeInteger(n);
const cash = (n: number): string => `$${n.toLocaleString('en')}`;

/** Changes the profile in place, and says what it did. Throws Refused if it can't. */
export function applyEdit(p: Profile, edit: Edit, raidOpen: boolean): string {
  const items = loadItems();
  const notInRaid = (): void => {
    if (raidOpen)
      throw new Refused('their gear is in a raid: wait for it to end, or close the raid first');
  };
  switch (edit.type) {
    case 'money': {
      const next = 'set' in edit ? edit.set : p.money + edit.add;
      if (!whole(next)) throw new Refused('money is a whole number');
      if (next < 0) throw new Refused(`they only have ${cash(p.money)}`);
      if (next > PROFILE.maxMoney)
        throw new Refused(`no one can have over ${cash(PROFILE.maxMoney)}`);
      // A paid extraction counts on the balance not dropping during a raid (raids.ts).
      if (next < p.money) notInRaid();
      const was = p.money;
      p.money = next;
      return `${next >= was ? 'Gave' : 'Took'} ${cash(Math.abs(next - was))} (now ${cash(next)})`;
    }
    case 'xp': {
      if (!whole(edit.set) || edit.set < 0) throw new Refused('XP is a whole number, 0 or more');
      p.xp = edit.set;
      return `Set XP to ${edit.set.toLocaleString('en')}`;
    }
    case 'give': {
      const def = items.get(edit.item);
      if (!def) throw new Refused(`no item "${edit.item}"`);
      if (isQuestItem(items, def.id)) throw new Refused(`${def.name} can't go in a stash`);
      if (isMoney(items, def.id)) throw new Refused('give money instead of cash');
      if (!whole(edit.count) || edit.count < 1) throw new Refused('give at least 1');
      const stack = stackSize(def);
      if (edit.count > stack * 50) throw new Refused(`at most ${stack * 50} at once`);
      const stacks = [];
      for (let left = edit.count; left > 0; left -= stack)
        stacks.push({ item: def.id, count: Math.min(left, stack) });
      const page = Math.min(Math.max(edit.page ?? 0, 0), p.stash.length - 1);
      const fits = addToStash(p, items, stacks, page, (db, s) => ({
        ...createItem(db, s.item, s.count),
        ...(edit.found && { found: true as const }),
      }));
      if (!fits) throw new Refused("there's no room in their stash");
      return `Gave ${edit.count} × ${def.name}`;
    }
    case 'take': {
      const name = items.get(edit.item)?.name ?? edit.item;
      if (edit.at.in === 'quest') {
        notInRaid();
        const pouch = p.gear.quest ?? [];
        const i = edit.at.path[0] ?? -1;
        if (pouch[i]?.item !== edit.item) throw new Refused(`${name} isn't there any more`);
        pouch.splice(i, 1);
        return `Took ${name}`;
      }
      if (!edit.at.in.startsWith('stash:')) notInRaid();
      const found = locate(p, edit.at);
      if (found?.item.item !== edit.item) throw new Refused(`${name} isn't there any more`);
      const n = edit.count ?? found.item.count;
      if (!whole(n) || n < 1 || n > found.item.count)
        throw new Refused(`there are ${found.item.count}`);
      if (n === found.item.count) found.remove();
      else takeOff(found.item, n);
      return `Took ${n} × ${name}`;
    }
    case 'rep': {
      const def = vendorDef(edit.vendor);
      if (!def) throw new Refused(`no vendor "${edit.vendor}"`);
      if (!Number.isFinite(edit.rep) || edit.rep < 0) throw new Refused('rep is 0 or more');
      const next = { ...standingOf(p, def.id), rep: edit.rep };
      const level = vendorLevel(def, next);
      p.vendors[def.id] = level > 1 ? { ...next, level } : next;
      return `Set rep with ${def.name} to ${edit.rep}`;
    }
    default:
      throw new Refused('no such change');
  }
}

/** The overview's days: each one's midnight, this machine's time, oldest first. */
function dayStarts(): number[] {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  return Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(midnight);
    d.setDate(d.getDate() - (DAYS - 1 - i));
    return d.getTime();
  });
}

/** The board on one database. */
/** The most recorded raids the Recordings page lists. */
const RECORDINGS_LISTED = 200;

/** The most raids' facts a map's page is given. */
const FACTS_LISTED = 300;

function base64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

export function makeBoard({ db, place, log, unreleased }: BoardDeps): Hono {
  const app = new Hono();
  // Reading a profile is the slow part, so each is worked out once per version.
  const known = new Map<string, { version: number; w: Worths }>();

  const all = async <T>(sql: string, ...binds: unknown[]): Promise<T[]> =>
    (
      await db
        .prepare(sql)
        .bind(...binds)
        .all<T>()
    ).results;

  async function worthsOf(rows: readonly BaseRow[]): Promise<void> {
    const old = rows.filter((r) => known.get(r.id)?.version !== r.version).map((r) => r.id);
    for (let i = 0; i < old.length; i += CHUNK) {
      const ids = old.slice(i, i + CHUNK);
      const got = await all<{ account_id: string; version: number; data: string }>(
        `SELECT account_id, version, data FROM profiles WHERE account_id IN (${ids.map(() => '?').join(',')})`,
        ...ids,
      );
      for (const g of got) known.set(g.account_id, { version: g.version, w: worths(g.data) });
    }
  }

  async function base(id: string): Promise<BaseRow> {
    const [row] = await all<BaseRow>(`${BASE} WHERE a.id = ?`, id);
    if (!row) throw new Refused('no such player');
    return row;
  }

  function record(
    r: { id: string; username: string } | null,
    says: string,
    undo?: LogRecord['undo'],
  ): LogEntry {
    const e: LogRecord = {
      id: crypto.randomUUID(),
      at: Date.now(),
      place,
      account: r?.id ?? null,
      username: r?.username ?? null,
      says,
      ...(undo && { undo }),
    };
    log.add(e);
    return shown(e);
  }

  const shown = ({ undo, ...e }: LogRecord): LogEntry => ({ ...e, undoable: !!undo });

  async function detail(id: string): Promise<PlayerDetail> {
    const r = await base(id);
    const [stats, profile, raids, friends, [sessions]] = await Promise.all([
      all<StatRow>(`${STATS} WHERE account_id = ? GROUP BY account_id, outcome`, id),
      all<{ version: number; data: string }>(
        'SELECT version, data FROM profiles WHERE account_id = ?',
        id,
      ),
      all<RaidDbRow>(
        `${RAID} WHERE r.account_id = ? ORDER BY r.started_at DESC LIMIT ?`,
        id,
        HISTORY,
      ),
      all<{ id: string; username: string }>(
        `SELECT a.id, a.username FROM friends f
         JOIN accounts a ON a.id = CASE WHEN f.from_account = ?1 THEN f.to_account ELSE f.from_account END
         WHERE (f.from_account = ?1 OR f.to_account = ?1) AND f.accepted_at IS NOT NULL
         ORDER BY a.username COLLATE NOCASE`,
        id,
      ),
      all<{ n: number }>(
        'SELECT count(*) AS n FROM sessions WHERE account_id = ? AND expires_at > ?',
        id,
        Date.now(),
      ),
    ]);
    const { data, version } = profile[0]!;
    const w = worths(data);
    return {
      // The version of the profile shown, so an edit names what was really seen.
      row: playerRow({ ...r, version }, w, stats, Date.now()),
      profile: w.broken === null ? parseProfile(data) : null,
      raids: raids.map(raidRow),
      friends,
      sessions: sessions?.n ?? 0,
      lockedUntil: r.locked_until,
    };
  }

  insightRoutes(app, all);

  app.onError((err, c) => {
    const gone = /^no item "(.+)"$/.exec(message(err));
    if (gone)
      return c.json(
        {
          message: `they have "${gone[1]}", which isn't in the game any more: take it from them first`,
        },
        422,
      );
    if (err instanceof Refused) return c.json({ message: err.message }, 422);
    console.error(err);
    return c.json({ message: message(err) }, 500);
  });

  app.get('/content', (c) =>
    c.json<BoardContent>({
      items: [...loadItems().values()],
      vendors: [...loadVendors().values()],
      quests: [...loadQuests().values()],
      hangar: [...loadHangar().values()],
      raids: raidDefs(),
      enemies: [...loadEnemies().values()],
    }),
  );

  app.get('/players', async (c) => {
    const [rows, stats] = await Promise.all([
      // Tester accounts (testers.ts) are left off the list, as from every figure here.
      all<BaseRow>(`${BASE} WHERE a.tester = 0`),
      all<StatRow>(`${STATS} GROUP BY account_id, outcome`),
    ]);
    await worthsOf(rows);
    const by = new Map<string, StatRow[]>();
    for (const s of stats) by.set(s.account_id, [...(by.get(s.account_id) ?? []), s]);
    const now = Date.now();
    return c.json(rows.map((r) => playerRow(r, known.get(r.id)!.w, by.get(r.id) ?? [], now)));
  });

  app.get('/players/:id', async (c) => c.json(await detail(c.req.param('id'))));

  app.get('/players/:id/market', async (c) => c.json(await marketOf(c.req.param('id'))));

  /** Whether this database has the market's tables yet: a deploy brings them. */
  async function marketReady(): Promise<boolean> {
    const [table] = await all<{ n: number }>(
      "SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'market_listings'",
    );
    return !!table?.n;
  }

  /** A player's market: totals over everything, and their latest listings and trades. */
  async function marketOf(id: string): Promise<PlayerMarket> {
    const now = Date.now();
    const empty: MarketStats = {
      listings: 0,
      up: 0,
      soldOut: 0,
      canceled: 0,
      expired: 0,
      itemsListed: 0,
      itemsSold: 0,
      earned: 0,
      waiting: 0,
      fees: 0,
      toReturn: 0,
      purchases: 0,
      itemsBought: 0,
      spent: 0,
      sellers: 0,
      buyers: 0,
    };
    if (!(await marketReady()))
      return { ready: false, stats: empty, listings: [], sold: [], bought: [], now };

    const ENDED = '(l.canceled_at IS NOT NULL OR l.expires_at <= ?1)';
    type Trade = {
      id: string;
      item: string;
      count: number;
      total: number;
      sold_at: number;
      collected_at: number | null;
      other_id: string | null;
      other_name: string | null;
    };
    const trades = (
      mine: 'seller_id' | 'buyer_id',
      other: 'seller_id' | 'buyer_id',
    ): Promise<Trade[]> =>
      all<Trade>(
        `SELECT s.id, l.item, s.count, s.total, s.sold_at, s.collected_at,
           a.id AS other_id, a.username AS other_name
         FROM market_sales s JOIN market_listings l ON l.id = s.listing_id
         LEFT JOIN accounts a ON a.id = s.${other}
         WHERE s.${mine} = ? ORDER BY s.sold_at DESC LIMIT ?`,
        id,
        HISTORY,
      );
    const [[ls], [sales], [buys], listings, sold, bought] = await Promise.all([
      all<Record<string, number | null>>(
        `SELECT count(*) AS listings, sum(l.count) AS itemsListed,
           sum(l.count - l.remaining) AS itemsSold, sum(l.fee) AS fees,
           sum(l.remaining = 0) AS soldOut,
           sum(l.remaining > 0 AND l.canceled_at IS NOT NULL) AS canceled,
           sum(l.remaining > 0 AND l.canceled_at IS NULL AND l.expires_at <= ?1) AS expired,
           sum(l.remaining > 0 AND l.canceled_at IS NULL AND l.expires_at > ?1) AS up,
           sum(CASE WHEN l.remaining > 0 AND l.returned_at IS NULL AND ${ENDED}
             THEN l.remaining ELSE 0 END) AS toReturn
         FROM market_listings l WHERE l.seller_id = ?2`,
        now,
        id,
      ),
      all<Record<string, number | null>>(
        `SELECT sum(total) AS earned,
           sum(CASE WHEN collected_at IS NULL THEN total ELSE 0 END) AS waiting,
           count(DISTINCT buyer_id) AS buyers
         FROM market_sales WHERE seller_id = ?`,
        id,
      ),
      all<Record<string, number | null>>(
        `SELECT count(*) AS purchases, sum(count) AS itemsBought, sum(total) AS spent,
           count(DISTINCT seller_id) AS sellers
         FROM market_sales WHERE buyer_id = ?`,
        id,
      ),
      all<{
        id: string;
        data: string;
        count: number;
        remaining: number;
        price: number;
        fee: number;
        created_at: number;
        expires_at: number;
        canceled_at: number | null;
        returned_at: number | null;
        earned: number;
      }>(
        `SELECT l.id, l.data, l.count, l.remaining, l.price, l.fee, l.created_at, l.expires_at,
           l.canceled_at, l.returned_at,
           coalesce((SELECT sum(s.total) FROM market_sales s WHERE s.listing_id = l.id), 0) AS earned
         FROM market_listings l WHERE l.seller_id = ? ORDER BY l.created_at DESC LIMIT ?`,
        id,
        HISTORY,
      ),
      trades('seller_id', 'buyer_id'),
      trades('buyer_id', 'seller_id'),
    ]);
    const stats = { ...empty };
    for (const row of [ls, sales, buys])
      for (const [k, v] of Object.entries(row ?? {})) stats[k as keyof MarketStats] = v ?? 0;
    const trade = (t: Trade): MarketTradeRow => ({
      id: t.id,
      item: t.item,
      count: t.count,
      total: t.total,
      at: t.sold_at,
      other: t.other_id ? { id: t.other_id, username: t.other_name ?? '' } : null,
      collected: t.collected_at !== null,
    });
    return {
      ready: true,
      stats,
      listings: listings
        .map((l) => {
          const status = statusOf(l, now);
          return {
            id: l.id,
            item: { ...(JSON.parse(l.data) as Item), count: l.count },
            count: l.count,
            sold: l.count - l.remaining,
            price: l.price,
            fee: l.fee,
            earned: l.earned,
            status,
            toReturn: status !== 'open' && l.returned_at === null ? l.remaining : 0,
            createdAt: l.created_at,
            expiresAt: l.expires_at,
          };
        })
        // What's up now first, then the rest newest first.
        .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open')),
      sold: sold.map(trade),
      bought: bought.map(trade),
      now,
    };
  }

  app.get('/raids/:id', async (c) => {
    const id = c.req.param('id');
    const [[row], [full]] = await Promise.all([
      all<RaidDbRow>(`${RAID} WHERE r.id = ?`, id),
      all<{ result: string | null }>('SELECT result FROM raids WHERE id = ?', id),
    ]);
    if (!row) throw new Refused('no such raid');
    const end = full?.result
      ? (JSON.parse(full.result) as Pick<RaidDetail, 'killed' | 'searched'> & { gear?: Gear })
      : null;
    return c.json<RaidDetail>({
      ...raidRow(row),
      gear: end?.gear ?? null,
      worth: end?.gear ? gearWorth(end.gear) : 0,
      killed: end?.killed ?? [],
      searched: end?.searched ?? 0,
    });
  });

  // Recorded raids (docs/features/replays.md). Testers' raids are listed too, marked: a
  // recording is for finding a bug, and a scripted raid's is as good as any for that.
  app.get('/recordings', async (c) => {
    const rooms = await all<{
      room: string;
      at: number;
      recordings: number;
      bytes: number;
    }>(
      `SELECT room, max(at) AS at, count(DISTINCT seg) AS recordings, sum(length(data)) AS bytes
       FROM raid_recordings GROUP BY room ORDER BY at DESC LIMIT ?`,
      RECORDINGS_LISTED,
    ).catch((err: unknown) => {
      if (String(err).includes('no such table'))
        throw new Refused(
          "This database has no recordings table yet: the next deploy's migration brings it.",
        );
      throw err;
    });
    const players = rooms.length
      ? await all<{
          room: string;
          raid: string;
          outcome: string | null;
          detail: string | null;
          username: string;
          tester: number;
        }>(
          `SELECT r.room, r.raid, r.outcome, json_extract(r.result, '$.detail') AS detail,
                  a.username, a.tester
           FROM raids r JOIN accounts a ON a.id = r.account_id
           WHERE r.room IN (${rooms.map(() => '?').join(',')}) ORDER BY a.username`,
          ...rooms.map((r) => r.room),
        )
      : [];
    return c.json<RecordedRaid[]>(
      rooms.map((r) => {
        const theirs = players.filter((p) => p.room === r.room);
        return {
          ...r,
          raid: theirs[0]?.raid ?? null,
          players: theirs.map((p) => ({
            name: p.username,
            outcome: p.outcome,
            detail: p.detail,
            tester: p.tester === 1,
          })),
        };
      }),
    );
  });

  app.get('/recordings/:room', async (c) => {
    const parts = await recordingParts(db, c.req.param('room'));
    if (!parts.length) throw new Refused('no recording of that raid');
    const out: StoredRecordings = { recordings: [] };
    for (const p of parts) {
      let rec = out.recordings.at(-1);
      if (rec?.seg !== p.seg) out.recordings.push((rec = { seg: p.seg, at: p.at, parts: [] }));
      // A part missing would put every later one out of place: the viewer is told by a gap.
      while (rec.parts.length < p.seq) rec.parts.push('');
      rec.parts.push(base64(p.data));
    }
    return c.json(out);
  });

  // Raids' facts (docs/features/replays.md → Analytics): the maps that have any, then one
  // map's, newest first. The page adds them up: here they're only handed over.
  app.get('/facts', async (c) => {
    const maps = await all<{ map: string; raids: number }>(
      'SELECT map, count(*) AS raids FROM raid_facts GROUP BY map ORDER BY map',
    ).catch((err: unknown) => {
      if (String(err).includes('no such table'))
        throw new Refused(
          "This database has no raid facts table yet: the next deploy's migration brings it.",
        );
      throw err;
    });
    return c.json<FactsMaps>({ maps });
  });

  app.get('/facts/:map', async (c) => {
    const [rows, testers] = await Promise.all([
      all<{ room: string; at: number; build: string; data: ArrayBuffer | number[] | Uint8Array }>(
        'SELECT room, at, build, data FROM raid_facts WHERE map = ? ORDER BY at DESC LIMIT ?',
        c.req.param('map'),
        FACTS_LISTED,
      ),
      all<{ id: string }>('SELECT id FROM accounts WHERE tester = 1'),
    ]);
    return c.json<StoredFacts>({
      raids: rows.map((r) => ({ ...r, data: base64(new Uint8Array(r.data)) })),
      testers: testers.map((t) => t.id),
    });
  });

  app.get('/overview', async (c) => {
    const days: Day[] = dayStarts().map((at) => ({ at, extracted: 0, killed: 0, mia: 0 }));
    const since = days[0]!.at;
    const [ended, feed, deaths] = await Promise.all([
      all<{ ended_at: number; outcome: 'extracted' | 'killed' | 'mia' }>(
        `SELECT ended_at, outcome FROM raids
         WHERE ended_at >= ? AND outcome IN ('extracted', 'killed', 'mia')
           AND account_id NOT IN ${TESTERS}`,
        since,
      ),
      all<RaidDbRow>(
        `${RAID} WHERE a.tester = 0 ORDER BY coalesce(r.ended_at, r.started_at) DESC LIMIT ?`,
        FEED,
      ),
      all<{ detail: string; n: number }>(
        `SELECT json_extract(result, '$.detail') AS detail, count(*) AS n FROM raids
         WHERE ended_at >= ? AND outcome IN ('killed', 'mia')
           AND json_extract(result, '$.detail') IS NOT NULL AND account_id NOT IN ${TESTERS}
         GROUP BY 1 ORDER BY n DESC LIMIT 8`,
        since,
      ),
    ]);
    for (const r of ended) days.filter((d) => d.at <= r.ended_at).at(-1)![r.outcome]++;
    return c.json<Overview>({ days, feed: feed.map(raidRow), deaths });
  });

  app.get('/market', async (c) => {
    const now = Date.now();
    const days: MarketDay[] = dayStarts().map((at) => ({ at, traded: 0, sales: 0, fees: 0 }));
    const since = days[0]!.at;
    const out: MarketOverview = {
      ready: false,
      up: { listings: 0, items: 0, worth: 0, sellers: 0 },
      recent: { sales: 0, items: 0, traded: 0, fees: 0, listings: 0, sellers: 0, buyers: 0 },
      ever: { sales: 0, traded: 0, fees: 0, listings: 0 },
      waiting: 0,
      days,
      items: [],
      sellers: [],
      buyers: [],
      listed: [],
      feed: [],
    };
    if (!(await marketReady())) return c.json(out);
    out.ready = true;

    const UP = 'l.canceled_at IS NULL AND l.remaining > 0 AND l.expires_at > ?';
    type Party = { id: string; username: string; traded: number; sales: number };
    const top = (who: 'seller_id' | 'buyer_id'): Promise<Party[]> =>
      all<Party>(
        `SELECT a.id, a.username, sum(s.total) AS traded, count(*) AS sales
         FROM market_sales s JOIN accounts a ON a.id = s.${who}
         WHERE s.sold_at >= ? GROUP BY a.id ORDER BY traded DESC LIMIT 6`,
        since,
      );
    type Num = Record<string, number | null>;
    const [
      [up],
      [recentSales],
      [recentListings],
      [everSales],
      [everListings],
      sales,
      fees,
      items,
      sellers,
      buyers,
      listed,
      feed,
    ] = await Promise.all([
      all<Num>(
        `SELECT count(*) AS listings, sum(l.remaining) AS items,
             sum(l.remaining * l.price) AS worth, count(DISTINCT l.seller_id) AS sellers
           FROM market_listings l WHERE ${UP}`,
        now,
      ),
      all<Num>(
        `SELECT count(*) AS sales, sum(count) AS items, sum(total) AS traded,
             count(DISTINCT seller_id) AS sellers, count(DISTINCT buyer_id) AS buyers
           FROM market_sales WHERE sold_at >= ?`,
        since,
      ),
      all<Num>(
        'SELECT count(*) AS listings, sum(fee) AS fees FROM market_listings WHERE created_at >= ?',
        since,
      ),
      all<Num>(
        `SELECT count(*) AS sales, sum(total) AS traded,
             sum(CASE WHEN collected_at IS NULL THEN total ELSE 0 END) AS waiting
           FROM market_sales`,
      ),
      all<Num>('SELECT count(*) AS listings, sum(fee) AS fees FROM market_listings'),
      all<{ sold_at: number; total: number }>(
        'SELECT sold_at, total FROM market_sales WHERE sold_at >= ?',
        since,
      ),
      all<{ created_at: number; fee: number }>(
        'SELECT created_at, fee FROM market_listings WHERE created_at >= ?',
        since,
      ),
      all<MarketOverview['items'][number]>(
        `SELECT l.item, count(*) AS sales, sum(s.count) AS count, sum(s.total) AS traded
           FROM market_sales s JOIN market_listings l ON l.id = s.listing_id
           WHERE s.sold_at >= ? GROUP BY l.item ORDER BY traded DESC LIMIT 8`,
        since,
      ),
      top('seller_id'),
      top('buyer_id'),
      all<MarketOverview['listed'][number]>(
        `SELECT l.item, count(*) AS listings, sum(l.remaining) AS count, min(l.price) AS cheapest
           FROM market_listings l WHERE ${UP} GROUP BY l.item ORDER BY count DESC LIMIT 8`,
        now,
      ),
      all<{
        id: string;
        item: string;
        count: number;
        total: number;
        sold_at: number;
        seller_id: string | null;
        seller_name: string | null;
        buyer_id: string | null;
        buyer_name: string | null;
      }>(
        `SELECT s.id, l.item, s.count, s.total, s.sold_at,
             sa.id AS seller_id, sa.username AS seller_name, ba.id AS buyer_id, ba.username AS buyer_name
           FROM market_sales s JOIN market_listings l ON l.id = s.listing_id
           LEFT JOIN accounts sa ON sa.id = s.seller_id LEFT JOIN accounts ba ON ba.id = s.buyer_id
           ORDER BY s.sold_at DESC LIMIT 20`,
      ),
    ]);
    const n = (v: number | null | undefined): number => v ?? 0;
    out.up = {
      listings: n(up?.listings),
      items: n(up?.items),
      worth: n(up?.worth),
      sellers: n(up?.sellers),
    };
    out.recent = {
      sales: n(recentSales?.sales),
      items: n(recentSales?.items),
      traded: n(recentSales?.traded),
      sellers: n(recentSales?.sellers),
      buyers: n(recentSales?.buyers),
      listings: n(recentListings?.listings),
      fees: n(recentListings?.fees),
    };
    out.ever = {
      sales: n(everSales?.sales),
      traded: n(everSales?.traded),
      listings: n(everListings?.listings),
      fees: n(everListings?.fees),
    };
    out.waiting = n(everSales?.waiting);
    const dayOf = (at: number): MarketDay => days.filter((d) => d.at <= at).at(-1)!;
    for (const x of sales) {
      dayOf(x.sold_at).traded += x.total;
      dayOf(x.sold_at).sales++;
    }
    for (const x of fees) dayOf(x.created_at).fees += x.fee;
    out.items = items;
    out.sellers = sellers;
    out.buyers = buyers;
    out.listed = listed;
    const party = (id: string | null, username: string | null) =>
      id ? { id, username: username ?? '' } : null;
    out.feed = feed.map((x) => ({
      id: x.id,
      item: x.item,
      count: x.count,
      total: x.total,
      at: x.sold_at,
      seller: party(x.seller_id, x.seller_name),
      buyer: party(x.buyer_id, x.buyer_name),
    }));
    return c.json(out);
  });

  app.get('/maps', async (c) => c.json(await maps()));

  async function maps(): Promise<Maps> {
    const now = Date.now();
    const [closed, switches, counts, [table]] = await Promise.all([
      closedRaids({ DB: db, ...(place === 'local' && { ADMIN: '1' }) }),
      raidSwitches(db),
      all<{ raid: string; started_at: number; ended_at: number | null }>(
        `SELECT raid, started_at, ended_at FROM raids
         WHERE started_at > ? AND account_id NOT IN ${TESTERS}`,
        now - 7 * DAY,
      ),
      all<{ n: number }>(
        "SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'raid_switches'",
      ),
    ]);
    return {
      ready: !!table?.n,
      maps: raidDefs()
        .filter((r) => !r.offline)
        .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))
        .map((r) => {
          const mine = counts.filter((x) => x.raid === r.id);
          return {
            id: r.id,
            name: r.name,
            dev: !!r.dev,
            open: !closed.includes(r.id),
            switched: switches.has(r.id),
            playing: mine.filter(
              (x) => x.ended_at === null && now < x.started_at + r.duration * 1000 + LATE_MS,
            ).length,
            week: mine.length,
          };
        }),
    };
  }

  app.post('/maps/:raid', async (c) => {
    const raw = await body(c);
    const def = raidDef(c.req.param('raid'));
    if (!def || def.offline) throw new Refused('no such map');
    if (!isObject(raw) || typeof raw.open !== 'boolean') throw new Refused('open or not?');
    if (!(await maps()).ready)
      throw new Refused("this database hasn't the map switches yet: deploy the game first");
    await db
      .prepare(
        `INSERT INTO raid_switches (raid, open, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (raid) DO UPDATE SET open = excluded.open, updated_at = excluded.updated_at`,
      )
      .bind(def.id, raw.open ? 1 : 0, Date.now())
      .run();
    record(null, `${raw.open ? 'Opened' : 'Closed'} ${def.name}`);
    return c.json(await maps());
  });

  app.get('/log', (c) =>
    c.json(
      log
        .all()
        .filter((e) => e.place === place)
        .map(shown)
        .reverse()
        .slice(0, 300),
    ),
  );

  /** The stored profile, refused if this checkout and the deployed game may disagree on it. */
  async function stored(id: string): Promise<string> {
    const [row] = await all<{ data: string }>('SELECT data FROM profiles WHERE account_id = ?', id);
    if (!row) throw new Refused('no such player');
    const was = (JSON.parse(row.data) as { formatVersion?: number }).formatVersion;
    // Saving would write this checkout's format, which the deployed game may not know yet.
    if (place === 'live' && was !== PROFILE_FORMAT_VERSION)
      throw new Refused(
        `their save is format ${was} and this checkout writes ${PROFILE_FORMAT_VERSION}: deploy first, then have them sign in`,
      );
    return row.data;
  }

  const STALE = 'they changed something just now, so nothing was done: look again and retry';

  app.post('/players/:id/edit', async (c: Context) => {
    const raw = await body(c);
    if (!isObject(raw) || typeof raw.version !== 'number' || !isObject(raw.edit))
      throw new Refused('version and edit are required');
    const edit = raw.edit as unknown as Edit;
    const id = c.req.param('id')!;
    const r = await base(id);

    if (edit.type === 'signOut') {
      await db.prepare('DELETE FROM sessions WHERE account_id = ?').bind(id).run();
      const entry = record(r, 'Signed out of every device');
      return c.json({ entry, player: await detail(id) });
    }

    const data = await stored(id);
    const current = await profileResponse(db, id);
    if (current.version !== raw.version) throw new Refused(STALE);
    const { profile, version } = current;
    const undo = { data, version: version + 1 };
    let says: string;

    if (edit.type === 'wipe') {
      await db.batch(wipeSql([r.username], Date.now()).map((sql) => db.prepare(sql)));
      says = 'Reset to a new player';
    } else if (edit.type === 'closeRaid') {
      if (!current.raid) throw new Refused("they aren't in a raid");
      const results = await db.batch([
        endAsMissing(db, id, current, Date.now()),
        writeProfile(db, id, version, profile, 'board'),
      ]);
      if (!results.at(-1)?.meta.changes) throw new Refused(STALE);
      says = `Closed their raid on ${raidDef(current.raid.raid)?.name ?? current.raid.raid} as missing in action`;
    } else {
      if (edit.type === 'give' && unreleased?.(edit.item))
        throw new Refused(
          `${itemDef(loadItems(), edit.item).name} has changes that aren't committed: deploy it first, or their save may break`,
        );
      const badBefore = problem(profile);
      says = applyEdit(profile, edit, !!current.raid);
      const bad = problem(profile);
      if (bad && !badBefore) throw new Refused(bad);
      // Nothing changes mid-raid that a raid begun since could be spoiled by.
      const raid = current.raid?.id ?? null;
      const res = await db
        .prepare(
          `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?, why = 'board'
           WHERE account_id = ? AND ${AT_VERSION}
             AND (SELECT id FROM raids WHERE account_id = ? AND ended_at IS NULL) IS ?`,
        )
        .bind(JSON.stringify(profile), Date.now(), id, id, version, id, raid)
        .run();
      if (!res.meta.changes) throw new Refused(STALE);
    }
    const entry = record(r, says, undo);
    return c.json({ entry, player: await detail(id) });
  });

  app.post('/undo/:id', async (c) => {
    const e = log.all().find((x) => x.id === c.req.param('id') && x.place === place);
    if (!e?.undo || !e.account) throw new Refused("that can't be undone");
    const r = await base(e.account);
    if (r.raid_id) throw new Refused('they are in a raid: wait for it to end');
    const data = await stored(e.account);
    const res = await db
      .prepare(
        `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?, why = 'board'
         WHERE account_id = ? AND ${AT_VERSION}`,
      )
      .bind(e.undo.data, Date.now(), e.account, e.account, e.undo.version)
      .run();
    if (!res.meta.changes)
      throw new Refused(`${e.username} has changed something since, so it can't be undone`);
    const entry = record(r, `Undid: ${e.says}`, { data, version: e.undo.version + 1 });
    return c.json({ entry, player: await detail(e.account) });
  });

  return app;
}
