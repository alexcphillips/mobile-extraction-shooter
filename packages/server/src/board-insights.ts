import type { Hono } from 'hono';
import {
  cantUpgrade,
  levelOf,
  marketFloor,
  moduleLevel,
  objectiveGoal,
  objectiveProgress,
  questStatus,
  stepOpen,
  upgradeCost,
  POWER_GRID,
  powerNeeded,
  type Item,
  type Profile,
  type RaidDeath,
} from '@mes/shared';
import type {
  ContentStats,
  Economy,
  Engagement,
  ErrorGroup,
  HangarStat,
  ItemStat,
  MapStat,
  OfferStat,
  PerfRow,
  QuestStat,
} from './board-types';
import { loadHangar, loadItems, loadQuests, raidDef } from './content';
import { parseProfile } from './profiles';
import { TESTERS } from './testers';
import { everyItem } from './worth';

/*
 * The admin board's Engagement, Content and Economy pages: how players get on, where they
 * get stuck, and where money and items go. Read from the tables migration 0008 adds (events,
 * active_days, client_errors), the raids, and every profile. Days here are UTC.
 */

const DAY = 86_400_000;
/** How far back the charts and the recent figures go, in days. */
export const INSIGHT_DAYS = { chart: 30, recent: 14, perf: 30, errors: 14 } as const;

type All = <T>(sql: string, ...binds: unknown[]) => Promise<T[]>;

const today = (now: number): number => Math.floor(now / DAY);

function median(list: number[]): number {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Whether a table (or a table's column) exists here yet: a deploy brings new ones. */
async function has(all: All, table: string, column?: string): Promise<boolean> {
  // A column added later is in the table's CREATE statement as SQLite keeps it.
  const [row] = await all<{ n: number }>(
    "SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name = ? AND sql LIKE ?",
    table,
    column ? `%${column}%` : '%',
  );
  return !!row?.n;
}

export function insightRoutes(app: Hono, all: All): void {
  // Every profile, parsed once per version.
  const cache = new Map<string, { version: number; profile: Profile | null }>();
  async function profiles(): Promise<Map<string, Profile>> {
    const versions = await all<{ account_id: string; version: number }>(
      `SELECT account_id, version FROM profiles WHERE account_id NOT IN ${TESTERS}`,
    );
    const stale = versions.filter((v) => cache.get(v.account_id)?.version !== v.version);
    for (let i = 0; i < stale.length; i += 50) {
      const ids = stale.slice(i, i + 50).map((v) => v.account_id);
      const rows = await all<{ account_id: string; version: number; data: string }>(
        'SELECT account_id, version, data FROM profiles WHERE account_id IN (SELECT value FROM json_each(?))',
        JSON.stringify(ids),
      );
      for (const r of rows) {
        let profile: Profile | null = null;
        try {
          profile = parseProfile(r.data);
        } catch {
          // Shown as broken on the player's page; left out here.
        }
        cache.set(r.account_id, { version: r.version, profile });
      }
    }
    const live = new Set(versions.map((v) => v.account_id));
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
    const out = new Map<string, Profile>();
    for (const [id, c] of cache) if (c.profile) out.set(id, c.profile);
    return out;
  }

  // -------------------------------------------------------------------------------------

  app.get('/engagement', async (c) => {
    const now = Date.now();
    const day0 = today(now);
    const ready = await has(all, 'active_days');
    const [accounts, active, raids, profileMap] = await Promise.all([
      all<{ id: string; created_at: number }>('SELECT id, created_at FROM accounts WHERE tester = 0'),
      ready
        ? all<{ account_id: string; day: number }>(
            `SELECT account_id, day FROM active_days WHERE account_id NOT IN ${TESTERS}`,
          )
        : Promise.resolve([]),
      all<{
        account_id: string;
        started_at: number;
        outcome: string | null;
        seconds: number | null;
      }>(
        `SELECT account_id, started_at, outcome, json_extract(result, '$.seconds') AS seconds
         FROM raids WHERE account_id NOT IN ${TESTERS}`,
      ),
      profiles(),
    ]);
    const daysOf = new Map<string, Set<number>>();
    for (const a of active) {
      let s = daysOf.get(a.account_id);
      if (!s) daysOf.set(a.account_id, (s = new Set()));
      s.add(a.day);
    }
    const joinedDay = new Map(accounts.map((a) => [a.id, today(a.created_at)]));
    const playedWithin = (from: number): number =>
      [...daysOf.values()].filter((s) => [...s].some((d) => d >= from)).length;

    // Each day: who played, who joined, raids and minutes in them.
    const days: Engagement['days'] = [];
    for (let d = day0 - INSIGHT_DAYS.chart + 1; d <= day0; d++)
      days.push({ at: d * DAY, players: 0, joined: 0, raids: 0, minutes: 0 });
    const at = (d: number) => days[d - (day0 - INSIGHT_DAYS.chart + 1)];
    for (const a of active) {
      const row = at(a.day);
      if (row) row.players++;
    }
    for (const d of joinedDay.values()) {
      const row = at(d);
      if (row) row.joined++;
    }
    for (const r of raids) {
      const row = at(today(r.started_at));
      if (!row) continue;
      row.raids++;
      row.minutes += (r.seconds ?? 0) / 60;
    }
    for (const d of days) d.minutes = Math.round(d.minutes);

    // Coming back: the next day, a week or more on, a month or more on.
    const back = (id: string, from: number, to = Infinity): boolean => {
      const j = joinedDay.get(id)!;
      return [...(daysOf.get(id) ?? [])].some((d) => d - j >= from && d - j <= to);
    };
    const oldEnough = (id: string, n: number) => day0 - joinedDay.get(id)! >= n;
    const rate = (n: number, to?: number) => {
      const of = accounts.filter((a) => oldEnough(a.id, n));
      return { back: of.filter((a) => back(a.id, n, to)).length, of: of.length };
    };
    const retention = { nextDay: rate(1, 1), week: rate(7), month: rate(30) };
    const cohorts: Engagement['cohorts'] = [];
    // Weeks start on Monday (1970-01-01 was a Thursday).
    const weekOf = (d: number): number => d - ((d + 3) % 7);
    for (let w = weekOf(day0) - 7 * 7; w <= weekOf(day0); w += 7) {
      const joined = accounts.filter((a) => {
        const j = joinedDay.get(a.id)!;
        return j >= w && j < w + 7;
      });
      cohorts.push({
        at: w * DAY,
        joined: joined.length,
        nextDay: joined.filter((a) => back(a.id, 1, 1)).length,
        week: joined.filter((a) => back(a.id, 7)).length,
        month: joined.filter((a) => back(a.id, 30)).length,
      });
    }

    // How far new players get.
    const raidsBy = new Map<string, { n: number; out: boolean }>();
    for (const r of raids) {
      const x = raidsBy.get(r.account_id) ?? { n: 0, out: false };
      x.n++;
      if (r.outcome === 'extracted') x.out = true;
      raidsBy.set(r.account_id, x);
    }
    const count = (f: (id: string) => boolean) => accounts.filter((a) => f(a.id)).length;
    const level = (id: string) => levelOf(profileMap.get(id)?.xp ?? 0);
    const funnel: Engagement['funnel'] = [
      { step: 'Signed up', players: accounts.length },
      { step: 'Started a raid', players: count((id) => !!raidsBy.get(id)?.n) },
      { step: 'Got out of a raid', players: count((id) => !!raidsBy.get(id)?.out) },
      { step: 'Came back the next day', players: count((id) => back(id, 1, 1)) },
      { step: 'Played 5 raids', players: count((id) => (raidsBy.get(id)?.n ?? 0) >= 5) },
      { step: 'Reached level 5', players: count((id) => level(id) >= 5) },
      { step: 'Played a week on', players: count((id) => back(id, 7)) },
    ];

    // Hours to each level, for players whose whole history was recorded (a `start` event).
    const levels: Engagement['levels'] = [];
    if (await has(all, 'events')) {
      const xp = await all<{ account_id: string; at: number; n: number; start: number }>(
        `SELECT e.account_id, e.at, e.n, s.at AS start FROM events e
         JOIN events s ON s.account_id = e.account_id AND s.kind = 'money' AND s.ref = 'start'
         WHERE e.kind = 'xp' AND e.ref != 'board' AND e.ref != 'cheat'
           AND e.account_id NOT IN ${TESTERS} ORDER BY e.at`,
      );
      const reached = new Map<number, Map<string, number>>();
      for (const x of xp) {
        const top = levelOf(x.n);
        for (let l = 2; l <= top; l++) {
          let m = reached.get(l);
          if (!m) reached.set(l, (m = new Map()));
          if (!m.has(x.account_id)) m.set(x.account_id, (x.at - x.start) / 3_600_000);
        }
      }
      for (const [l, m] of [...reached].sort((a, b) => a[0] - b[0]))
        levels.push({ level: l, players: m.size, hours: round1(median([...m.values()])) });
    }

    // Errors caught on players' devices.
    const errors: Engagement['errors'] = { groups: [], reports: 0, players: 0 };
    if (await has(all, 'client_errors')) {
      const rows = await all<{
        key: string;
        message: string;
        stack: string | null;
        device: string | null;
        version: string | null;
        screen: string | null;
        account_id: string | null;
        at: number;
      }>(
        `SELECT key, message, stack, device, version, screen, account_id, at FROM client_errors
         WHERE at >= ? AND (account_id IS NULL OR account_id NOT IN ${TESTERS})
         ORDER BY at DESC LIMIT 5000`,
        now - INSIGHT_DAYS.errors * DAY,
      );
      const groups = new Map<string, ErrorGroup & { who: Set<string> }>();
      const everyone = new Set<string>();
      for (const r of rows) {
        let g = groups.get(r.key);
        if (!g)
          groups.set(
            r.key,
            (g = {
              key: r.key,
              message: r.message,
              stack: r.stack,
              count: 0,
              players: 0,
              first: r.at,
              last: r.at,
              phone: 0,
              pc: 0,
              versions: [],
              screens: [],
              who: new Set(),
            }),
          );
        g.count++;
        g.first = Math.min(g.first, r.at);
        if (r.device === 'phone') g.phone++;
        else if (r.device === 'pc') g.pc++;
        if (r.version && !g.versions.includes(r.version) && g.versions.length < 6)
          g.versions.push(r.version);
        if (r.screen && !g.screens.includes(r.screen) && g.screens.length < 6)
          g.screens.push(r.screen);
        if (r.account_id) {
          g.who.add(r.account_id);
          everyone.add(r.account_id);
        }
      }
      errors.reports = rows.length;
      errors.players = everyone.size;
      errors.groups = [...groups.values()]
        .map(({ who, ...g }) => ({ ...g, players: who.size }))
        .sort((a, b) => b.players - a.players || b.count - a.count)
        .slice(0, 50);
    }

    // How raids ran on players' devices.
    const perfRows = await all<{
      raid: string;
      device: 'phone' | 'pc' | null;
      graphics: string | null;
      fps: number | null;
      low: number | null;
      load: number | null;
      seconds: number | null;
      pulled: number | null;
      snaps: number | null;
      held: number | null;
      dropped: number | null;
    }>(
      `SELECT raid, json_extract(result, '$.perf.device') AS device,
         json_extract(result, '$.perf.graphics') AS graphics,
         json_extract(result, '$.perf.fps') AS fps, json_extract(result, '$.perf.low') AS low,
         json_extract(result, '$.perf.loadMs') AS load,
         json_extract(result, '$.seconds') AS seconds,
         json_extract(result, '$.net.pulled') AS pulled, json_extract(result, '$.net.snaps') AS snaps,
         json_extract(result, '$.net.held') AS held, json_extract(result, '$.net.dropped') AS dropped
       FROM raids WHERE started_at >= ? AND json_extract(result, '$.perf.fps') IS NOT NULL
         AND account_id NOT IN ${TESTERS}`,
      now - INSIGHT_DAYS.perf * DAY,
    );
    // Only maps still in the game: a deleted map's raids stay in the table.
    const livePerf = perfRows.filter((r) => raidDef(r.raid));
    const perfBy = (key: (r: (typeof perfRows)[number]) => string): PerfRow[] => {
      const by = new Map<string, typeof perfRows>();
      for (const r of livePerf) {
        if (!r.device) continue;
        const k = `${key(r)}|${r.device}`;
        by.set(k, [...(by.get(k) ?? []), r]);
      }
      return [...by].map(([k, rs]) => {
        const [name, device] = k.split('|') as [string, 'phone' | 'pc'];
        return {
          key: name,
          device,
          raids: rs.length,
          fps: round1(median(rs.map((r) => r.fps ?? 0))),
          low: round1(median(rs.map((r) => r.low ?? 0))),
          loadMs: Math.round(median(rs.map((r) => r.load ?? 0))),
          choppy: rs.filter((r) => (r.low ?? 0) < 30).length / rs.length,
          ...netRates(rs),
        };
      });
    };

    return c.json<Engagement>({
      active: {
        day: playedWithin(day0),
        week: playedWithin(day0 - 6),
        month: playedWithin(day0 - 29),
      },
      days,
      retention,
      cohorts,
      funnel,
      levels,
      errors,
      perf: {
        maps: perfBy((r) => r.raid).sort((a, b) => a.key.localeCompare(b.key)),
        graphics: perfBy((r) => r.graphics ?? '?').sort((a, b) => a.key.localeCompare(b.key)),
        raids: livePerf.length,
      },
    });
  });

  // -------------------------------------------------------------------------------------

  app.get('/content-stats', async (c) => {
    const now = Date.now();
    const items = loadItems();
    const ps = [...(await profiles()).values()];

    const questEvents = (await has(all, 'events'))
      ? await all<{ account_id: string; ref: string; n: number; at: number }>(
          `SELECT account_id, ref, n, at FROM events WHERE kind = 'quest' AND account_id NOT IN ${TESTERS} ORDER BY at`,
        )
      : [];
    const accepted = new Map<string, number>();
    const hoursFor = new Map<string, number[]>();
    for (const e of questEvents) {
      const k = `${e.account_id}|${e.ref}`;
      if (e.n === 1) accepted.set(k, e.at);
      else if (accepted.has(k)) {
        hoursFor.set(e.ref, [...(hoursFor.get(e.ref) ?? []), (e.at - accepted.get(k)!) / 3.6e6]);
        accepted.delete(k);
      }
    }

    const quests: QuestStat[] = [...loadQuests().values()].map((q) => {
      const s: QuestStat = {
        id: q.id,
        locked: 0,
        available: 0,
        active: 0,
        ready: 0,
        done: 0,
        stuck: [],
        hours: hoursFor.has(q.id) ? round1(median(hoursFor.get(q.id)!)) : null,
      };
      const stuck = new Map<string, number>();
      for (const p of ps) {
        const status = questStatus(p, q);
        s[status]++;
        if (status !== 'active') continue;
        const on = q.objectives.find(
          (o) => stepOpen(p, q, o) && objectiveProgress(p, q, o) < objectiveGoal(o),
        );
        if (on) stuck.set(on.id, (stuck.get(on.id) ?? 0) + 1);
      }
      s.stuck = [...stuck]
        .map(([objective, players]) => ({ objective, players }))
        .sort((a, b) => b.players - a.players);
      return s;
    });

    const raids = await all<{
      raid: string;
      account_id: string;
      outcome: 'extracted' | 'killed' | 'mia';
      seconds: number | null;
      kills: number | null;
      exit: string | null;
      detail: string | null;
      spawn: string | null;
      at: string | null;
      death: string | null;
      worth_in: number | null;
      worth_out: number | null;
      found_out: number | null;
    }>(
      `SELECT raid, account_id, outcome, json_extract(result, '$.seconds') AS seconds,
         json_extract(result, '$.kills') AS kills, json_extract(result, '$.record.exit.at') AS exit,
         json_extract(result, '$.detail') AS detail, json_extract(result, '$.spawn') AS spawn,
         json_extract(result, '$.at') AS at, json_extract(result, '$.death') AS death, ${(await has(all, 'raids', 'worth_in')) ? 'worth_in, worth_out, found_out' : 'NULL AS worth_in, NULL AS worth_out, NULL AS found_out'}
       FROM raids WHERE started_at >= ? AND outcome IN ('extracted', 'killed', 'mia')
         AND account_id NOT IN ${TESTERS}`,
      now - INSIGHT_DAYS.chart * DAY,
    );
    const byMap = new Map<string, typeof raids>();
    for (const r of raids)
      if (raidDef(r.raid)) byMap.set(r.raid, [...(byMap.get(r.raid) ?? []), r]);
    const tally = (list: (string | null)[]) => {
      const m = new Map<string, number>();
      for (const x of list) if (x) m.set(x, (m.get(x) ?? 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    const avg = (list: number[]): number | null =>
      list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null;
    const maps: MapStat[] = [...byMap].map(([raid, rs]) => {
      const valued = rs.filter((r) => r.worth_in !== null && r.worth_out !== null);
      const profit = (f: (r: (typeof rs)[number]) => boolean) =>
        avg(valued.filter(f).map((r) => r.worth_out! - r.worth_in!));
      const spawns = new Map<string, { raids: number; early: number }>();
      for (const r of rs) {
        if (!r.spawn) continue;
        const sp = spawns.get(r.spawn) ?? { raids: 0, early: 0 };
        sp.raids++;
        if (r.outcome === 'killed' && (r.seconds ?? Infinity) < 120) sp.early++;
        spawns.set(r.spawn, sp);
      }
      const points: MapStat['points'] = [];
      for (const r of rs.slice(0, 3000)) {
        const at = r.at ? (JSON.parse(r.at) as [number, number, number]) : null;
        const death = r.death ? (JSON.parse(r.death) as RaidDeath) : null;
        if (at)
          points.push({
            x: at[0],
            y: at[1],
            z: at[2],
            outcome: r.outcome,
            seconds: r.seconds ?? 0,
            ...(death
              ? { by: death.by, from: [death.from[0], death.from[2]], shot: !!death.to }
              : {}),
          });
      }
      return {
        raid,
        map: raidDef(raid)!.map,
        points,
        spawns: [...spawns]
          .map(([spawn, x]) => ({ spawn, ...x }))
          .sort((a, b) => b.early - a.early || b.raids - a.raids),
        value: {
          raids: valued.length,
          in: avg(valued.map((r) => r.worth_in!)) ?? 0,
          out: avg(valued.map((r) => r.worth_out!)) ?? 0,
          found: avg(valued.map((r) => r.found_out ?? 0)) ?? 0,
          extracted: profit((r) => r.outcome === 'extracted'),
          died: profit((r) => r.outcome !== 'extracted'),
        },
        raids: rs.length,
        players: new Set(rs.map((r) => r.account_id)).size,
        extracted: rs.filter((r) => r.outcome === 'extracted').length,
        killed: rs.filter((r) => r.outcome === 'killed').length,
        mia: rs.filter((r) => r.outcome === 'mia').length,
        seconds: Math.round(rs.reduce((n, r) => n + (r.seconds ?? 0), 0) / rs.length),
        kills: round1(rs.reduce((n, r) => n + (r.kills ?? 0), 0) / rs.length),
        exits: tally(rs.filter((r) => r.outcome === 'extracted').map((r) => r.exit)).map(
          ([id, n]) => ({ id, n }),
        ),
        deaths: tally(rs.filter((r) => r.outcome !== 'extracted').map((r) => r.detail))
          .slice(0, 8)
          .map(([detail, n]) => ({ detail, n })),
      };
    });

    const hangar: HangarStat[] = [...loadHangar().values()]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((m) => {
        const s: HangarStat = {
          module: m.id,
          levels: Array.from({ length: m.levels.length + 1 }, () => 0),
          power: 0,
          money: 0,
          ready: 0,
          short: [],
        };
        const short = new Map<string, number>();
        for (const p of ps) {
          const at = moduleLevel(p, m.id);
          s.levels[Math.min(at, m.levels.length)]!++;
          if (at >= m.levels.length) continue;
          if (moduleLevel(p, POWER_GRID) < powerNeeded(m, at + 1)) {
            s.power++;
            continue;
          }
          const lacking = upgradeCost(p, m)!.filter((x) => x.have + x.turned < x.need);
          for (const x of lacking) short.set(x.item, (short.get(x.item) ?? 0) + 1);
          if (lacking.length) continue;
          if (cantUpgrade(p, items, m)) s.money++;
          else s.ready++;
        }
        s.short = [...short]
          .map(([item, players]) => ({ item, players }))
          .sort((a, b) => b.players - a.players);
        return s;
      });

    return c.json<ContentStats>({
      players: ps.length,
      quests,
      maps: maps.sort((a, b) => b.raids - a.raids),
      hangar,
      days: INSIGHT_DAYS.chart,
    });
  });

  // -------------------------------------------------------------------------------------

  app.get('/economy', async (c) => {
    const now = Date.now();
    const day0 = today(now);
    const items = loadItems();
    const ps = await profiles();
    const ready = await has(all, 'events');
    const since = (day0 - INSIGHT_DAYS.chart + 1) * DAY;
    const money = ready
      ? await all<{ at: number; ref: string; n: number }>(
          `SELECT at, ref, n FROM events WHERE kind = 'money' AND at >= ? AND account_id NOT IN ${TESTERS}`,
          since,
        )
      : [];
    const days: Economy['days'] = [];
    for (let d = day0 - INSIGHT_DAYS.chart + 1; d <= day0; d++)
      days.push({ at: d * DAY, in: 0, out: 0 });
    const reasons = new Map<string, Economy['reasons'][number]>();
    for (const e of money) {
      const day = days[today(e.at) - (day0 - INSIGHT_DAYS.chart + 1)];
      const r = reasons.get(e.ref) ?? { why: e.ref, in: 0, out: 0, changes: 0 };
      r.changes++;
      if (e.n > 0) {
        r.in += e.n;
        if (day) day.in += e.n;
      } else {
        r.out -= e.n;
        if (day) day.out -= e.n;
      }
      reasons.set(e.ref, r);
    }

    const stats = new Map<string, ItemStat & { who: Set<string>; sample: Item }>();
    for (const [id, p] of ps) {
      for (const item of everyItem(p)) {
        const def = items.get(item.item);
        // Cash is money, counted in what's held.
        if (!def || ('money' in def && def.money)) continue;
        let s = stats.get(item.item);
        if (!s)
          stats.set(
            item.item,
            (s = {
              item: item.item,
              held: 0,
              players: 0,
              found: 0,
              vendor: 0,
              market: null,
              who: new Set(),
              sample: { item: item.item, count: 1 },
            }),
          );
        s.held += item.count;
        if (item.found) s.found += item.count;
        s.who.add(id);
      }
    }
    const market = (await has(all, 'market_sales'))
      ? await all<{ item: string; sold: number; total: number }>(
          `SELECT l.item, sum(s.count) AS sold, sum(s.total) AS total
           FROM market_sales s JOIN market_listings l ON l.id = s.listing_id
           WHERE s.sold_at >= ? GROUP BY l.item`,
          since,
        )
      : [];
    const sold = new Map(market.map((m) => [m.item, m]));
    const list: ItemStat[] = [...stats.values()].map(({ who, sample, ...s }) => {
      let vendor = 0;
      try {
        vendor = marketFloor(items, sample);
      } catch {
        // An item a vendor can't price: left at 0.
      }
      const m = sold.get(s.item);
      return {
        ...s,
        players: who.size,
        vendor,
        market: m ? { each: Math.round(m.total / m.sold), sold: m.sold } : null,
      };
    });
    // Items sold on the market that no one holds now still show.
    for (const m of market)
      if (!stats.has(m.item))
        list.push({
          item: m.item,
          held: 0,
          players: 0,
          found: 0,
          vendor: items.has(m.item) ? marketFloor(items, { item: m.item, count: 1 }) : 0,
          market: { each: Math.round(m.total / m.sold), sold: m.sold },
        });

    const vendorEvents = ready
      ? await all<{ kind: 'offer' | 'sold'; ref: string; n: number; account_id: string }>(
          `SELECT kind, ref, n, account_id FROM events
           WHERE kind IN ('offer', 'sold') AND at >= ? AND account_id NOT IN ${TESTERS}`,
          since,
        )
      : [];
    const offers = new Map<string, OfferStat & { who: Set<string> }>();
    const soldBy = new Map<string, { item: string; count: number; who: Set<string> }>();
    for (const v of vendorEvents) {
      if (v.kind === 'offer') {
        const [vendor = '', index = '0', item = ''] = v.ref.split('/');
        const o = offers.get(v.ref) ?? {
          vendor,
          index: Number(index),
          item,
          bought: 0,
          purchases: 0,
          players: 0,
          who: new Set<string>(),
        };
        o.bought += v.n;
        o.purchases++;
        o.who.add(v.account_id);
        offers.set(v.ref, o);
      } else {
        const x = soldBy.get(v.ref) ?? { item: v.ref, count: 0, who: new Set<string>() };
        x.count += v.n;
        x.who.add(v.account_id);
        soldBy.set(v.ref, x);
      }
    }

    return c.json<Economy>({
      offers: [...offers.values()].map(({ who, ...o }) => ({ ...o, players: who.size })),
      sold: [...soldBy.values()]
        .map(({ who, ...x }) => ({ ...x, players: who.size }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 40),
      ready,
      held: [...ps.values()].reduce((n, p) => n + p.money, 0),
      days,
      reasons: [...reasons.values()].sort((a, b) => b.in + b.out - (a.in + a.out)),
      items: list.sort((a, b) => b.held * b.vendor - a.held * a.vendor),
    });
  });
}

/** Rubber-banding over raids (PerfRow's pulled, snapped, stalled, dropped). */
export function netRates(
  rs: readonly {
    seconds: number | null;
    pulled: number | null;
    snaps: number | null;
    held: number | null;
    dropped: number | null;
  }[],
): Pick<PerfRow, 'pulled' | 'snapped' | 'stalled' | 'dropped'> {
  const phone = rs.filter((r) => r.pulled !== null && r.snaps !== null && (r.seconds ?? 0) > 0);
  const server = rs.filter((r) => r.held !== null && r.dropped !== null && (r.seconds ?? 0) > 0);
  const minutes = (of: typeof rs): number => of.reduce((n, r) => n + r.seconds! / 60, 0);
  const sum = (of: typeof rs, k: 'pulled' | 'held' | 'dropped'): number =>
    of.reduce((n, r) => n + r[k]!, 0);
  const pm = minutes(phone);
  const sm = minutes(server);
  return {
    pulled: pm ? round1(sum(phone, 'pulled') / pm) : null,
    snapped: phone.length ? phone.filter((r) => r.snaps! > 0).length / phone.length : null,
    // Held ticks are thirtieths of a second.
    stalled: sm ? round1(sum(server, 'held') / 30 / sm) : null,
    dropped: sm ? round1(sum(server, 'dropped') / sm) : null,
  };
}
