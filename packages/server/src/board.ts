import { Hono, type Context } from 'hono';
import {
  GEAR_SLOTS,
  PROFILE,
  PROFILE_FORMAT_VERSION,
  SOCIAL,
  VAULT_ITEM,
  addToStash,
  checkProfile,
  createItem,
  isMoney,
  isQuestItem,
  itemDef,
  removeAt,
  sellPrice,
  settleHangarSpace,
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
  BoardContent,
  Day,
  Edit,
  ItemPath,
  LogEntry,
  Maps,
  Overview,
  Place,
  PlayerDetail,
  PlayerRow,
  PlayerStats,
  RaidDetail,
  RaidRow,
} from './board-types';
import {
  hangarModule,
  loadEnemies,
  loadHangar,
  loadItems,
  loadQuests,
  loadVendors,
  questDef,
  raidDef,
  raidDefs,
  vendorDef,
} from './content';
import { body, isObject } from './errors';
import { AT_VERSION, parseProfile, profileResponse, writeProfile } from './profiles';
import { closedRaids, raidSwitches } from './raid-switches';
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
/** A raid's result can come this long after its timer ends before it counts as lost. */
const LATE_MS = 2 * 60_000;

class Refused extends Error {}

/** What a vendor would pay for items and everything in them, as the stash screen counts it. */
function worth(list: readonly (Item | null | undefined)[]): number {
  const items = loadItems();
  let n = 0;
  for (const item of list) {
    if (!item) continue;
    if (items.has(item.item)) n += sellPrice(items, item);
    n += worth(item.grid?.items.map((g) => g.item) ?? []);
  }
  return n;
}

const inGrid = (g: Grid | null | undefined): Item[] => g?.items.map((i) => i.item) ?? [];

function gearWorth(g: Gear): number {
  return worth([
    ...GEAR_SLOTS.filter((s) => s !== 'knife').map((s) => g[s]),
    ...inGrid(g.pockets),
    ...inGrid(g.vault),
  ]);
}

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
  if (r.started_at !== null) {
    const ends = r.started_at + (raidDef(r.raid!)?.duration ?? 0) * 1000 + LATE_MS;
    if (now < ends) return 'raid';
  }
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
      if (def.id === VAULT_ITEM || isQuestItem(items, def.id))
        throw new Refused(`${def.name} can't go in a stash`);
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
      if (edit.at.in === 'knife') throw new Refused('everyone keeps their knife');
      const found = locate(p, edit.at);
      if (found?.item.item !== edit.item) throw new Refused(`${name} isn't there any more`);
      const n = edit.count ?? found.item.count;
      if (!whole(n) || n < 1 || n > found.item.count)
        throw new Refused(`there are ${found.item.count}`);
      if (n === found.item.count) found.remove();
      else found.item.count -= n;
      return `Took ${n} × ${name}`;
    }
    case 'quest': {
      const def = questDef(edit.quest);
      if (!def) throw new Refused(`no quest "${edit.quest}"`);
      if (edit.state === 'none') delete p.quests[def.id];
      else if (edit.state === 'done') p.quests[def.id] = { status: 'done' };
      else p.quests[def.id] = { status: 'active', progress: {} };
      const did = { none: 'Cleared', done: 'Marked done', active: 'Started afresh' };
      return `${did[edit.state]}: quest ${def.name}`;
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
    case 'hangar': {
      // The vault must come out of a raid the size it went in.
      notInRaid();
      const def = hangarModule(edit.module);
      if (!def) throw new Refused(`no Hangar module "${edit.module}"`);
      const now = p.hangar[def.id] ?? 0;
      if (!whole(edit.level) || edit.level > def.levels.length)
        throw new Refused(`${def.name} goes up to level ${def.levels.length}`);
      // Down would take stash pages away with what's on them.
      if (edit.level <= now) throw new Refused('a module only goes up');
      p.hangar[def.id] = edit.level;
      settleHangarSpace(items, p);
      return `Set ${def.name} to level ${edit.level}`;
    }
    default:
      throw new Refused('no such change');
  }
}

/** The board on one database. */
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
      all<BaseRow>(BASE),
      all<StatRow>(`${STATS} GROUP BY account_id, outcome`),
    ]);
    await worthsOf(rows);
    const by = new Map<string, StatRow[]>();
    for (const s of stats) by.set(s.account_id, [...(by.get(s.account_id) ?? []), s]);
    const now = Date.now();
    return c.json(rows.map((r) => playerRow(r, known.get(r.id)!.w, by.get(r.id) ?? [], now)));
  });

  app.get('/players/:id', async (c) => c.json(await detail(c.req.param('id'))));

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

  app.get('/overview', async (c) => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const days: Day[] = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(midnight);
      d.setDate(d.getDate() - (DAYS - 1 - i));
      return { at: d.getTime(), extracted: 0, killed: 0, mia: 0 };
    });
    const since = days[0]!.at;
    const [ended, feed, deaths] = await Promise.all([
      all<{ ended_at: number; outcome: 'extracted' | 'killed' | 'mia' }>(
        `SELECT ended_at, outcome FROM raids
         WHERE ended_at >= ? AND outcome IN ('extracted', 'killed', 'mia')`,
        since,
      ),
      all<RaidDbRow>(`${RAID} ORDER BY coalesce(r.ended_at, r.started_at) DESC LIMIT ?`, FEED),
      all<{ detail: string; n: number }>(
        `SELECT json_extract(result, '$.detail') AS detail, count(*) AS n FROM raids
         WHERE ended_at >= ? AND outcome IN ('killed', 'mia')
           AND json_extract(result, '$.detail') IS NOT NULL
         GROUP BY 1 ORDER BY n DESC LIMIT 8`,
        since,
      ),
    ]);
    for (const r of ended) days.filter((d) => d.at <= r.ended_at).at(-1)![r.outcome]++;
    return c.json<Overview>({ days, feed: feed.map(raidRow), deaths });
  });

  app.get('/maps', async (c) => c.json(await maps()));

  async function maps(): Promise<Maps> {
    const now = Date.now();
    const [closed, switches, counts, [table]] = await Promise.all([
      closedRaids({ DB: db, ...(place === 'local' && { ADMIN: '1' }) }),
      raidSwitches(db),
      all<{ raid: string; started_at: number; ended_at: number | null }>(
        'SELECT raid, started_at, ended_at FROM raids WHERE started_at > ?',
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
        writeProfile(db, id, version, profile),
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
          `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?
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
        `UPDATE profiles SET version = version + 1, data = ?, updated_at = ?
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
