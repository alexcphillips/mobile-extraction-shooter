#!/usr/bin/env node
// How each recent raid ran: frame rate, load time and rubber-banding (pulled back, jumps,
// stalls, dropped inputs), one row a raid; with --raid or --last, one raid's timeline of
// when the connection faltered (NetMark) and the player's shots as the raid server judged
// them (RaidShots, in bursts), set against how it ended. Read from the live
// database (read-only; needs this machine's wrangler sign-in). The board shows only medians.
//
//   node scripts/raid-lag.mjs [--days 1] [--who <username>] [--map <raid id>] [--local]
//   node scripts/raid-lag.mjs --raid <id, or its first characters> | --last [--who <username>]
//
// --days 1 is since midnight today (this machine's time); 2 adds yesterday, and so on.
// --local reads wrangler's local database instead. Per-minute figures match the board's.
// Raids from before the marks were kept have no timeline; from before shots were, no shots.
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

const { values: flags } = parseArgs({
  options: {
    days: { type: 'string', default: '1' },
    who: { type: 'string' },
    map: { type: 'string' },
    raid: { type: 'string' },
    last: { type: 'boolean', default: false },
    local: { type: 'boolean', default: false },
  },
});

const TICK_RATE = 30; // packages/shared/src/tick.ts
/** Seconds before the end of a raid that the timeline flags. */
const BEFORE_END = 30;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const days = Number(flags.days);
if (!(days >= 1)) throw new Error('--days must be 1 or more');

const midnight = new Date();
midnight.setHours(0, 0, 0, 0);
const since = midnight.getTime() - (days - 1) * 864e5;

const quote = (s) => `'${String(s).replaceAll("'", "''")}'`;
const where = [];
if (flags.raid) where.push(`r.id LIKE ${quote(`${flags.raid}%`)}`);
else if (!flags.last) where.push(`r.started_at >= ${since}`);
if (flags.who) where.push(`a.username = ${quote(flags.who)} COLLATE NOCASE`);
if (flags.map) where.push(`r.raid = ${quote(flags.map)}`);
const one = Boolean(flags.raid || flags.last);

const j = (path) => `json_extract(r.result, '$.${path}')`;
const sql = `SELECT r.id, r.started_at AS t, a.username AS who, r.raid AS map, r.outcome,
  ${j('detail')} AS detail, ${j('seconds')} AS secs, ${j('perf.device')} AS dev,
  ${j('perf.graphics')} AS gfx, ${j('perf.fps')} AS fps, ${j('perf.low')} AS low,
  ${j('perf.loadMs')} AS loadMs, ${j('net.corrections')} AS corr, ${j('net.pulled')} AS pulled,
  ${j('net.snaps')} AS snaps, ${j('net.held')} AS held, ${j('net.dropped')} AS dropped,
  ${one ? j('net.marks') : `json_array_length(${j('net.marks')})`} AS marks${
    one
      ? `,
  ${j('shots')} AS shots, ${j('net.shown')} AS shown, ${j('net.shownHits')} AS shownHits,
  ${j('net.lostHits')} AS lostHits`
      : ''
  }
  FROM raids r JOIN accounts a ON a.id = r.account_id
  ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
  ORDER BY r.started_at ${one ? 'DESC LIMIT 2' : ''}`;

const { stdout } = await promisify(execFile)(
  join(root, 'node_modules/.bin/wrangler'),
  ['d1', 'execute', 'mes', flags.local ? '--local' : '--remote', '--json', '--command', sql],
  { cwd: join(root, 'packages/server'), maxBuffer: 1e8, timeout: 60_000 },
).catch((e) => {
  console.error(e.stdout || e.message);
  process.exit(1);
});
const rows = JSON.parse(stdout)[0].results;

const fmt = (n, d = 1) => (n == null ? '-' : Number(n).toFixed(d));
const perMin = (n, mins) => (n == null || !mins ? null : n / mins);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const startedAt = (t, withDay) => {
  const d = new Date(t);
  return `${withDay ? `${d.getMonth() + 1}/${d.getDate()} ` : ''}${d.toTimeString().slice(0, 5)}`;
};

function summary(r, withDay) {
  const mins = (r.secs ?? 0) / 60;
  return {
    id: r.id.slice(0, 8),
    when: startedAt(r.t, withDay),
    who: r.who,
    map: r.map,
    outcome: r.outcome ?? 'open',
    min: fmt(mins),
    device: r.dev ? `${r.dev}/${r.gfx}` : '-',
    'fps (low)': r.fps == null ? '-' : `${fmt(r.fps, 0)} (${fmt(r.low, 0)})`,
    'load s': fmt(r.loadMs == null ? null : r.loadMs / 1000),
    'pulled m/min': fmt(perMin(r.pulled, mins), 2),
    jumps: r.snaps ?? '-',
    'stall s/min': fmt(perMin(r.held == null ? null : r.held / TICK_RATE, mins), 2),
    'dropped/min': fmt(perMin(r.dropped, mins)),
    ...(one ? {} : { marks: r.marks ?? '-' }),
  };
}

/** What a NetMark means, in words (packages/shared/src/protocol.ts NetMark). */
function describe(m) {
  const s = (ticks) => `${fmt(ticks / TICK_RATE, 2)} s`;
  switch (m.kind) {
    case 'stall':
      return ['server', `no input from the phone for ${s(m.ticks)}; ${m.amount} inputs never came`];
    case 'late':
      return ['server', `its own ticks ran ${s(m.ticks)} behind; ${m.amount} skipped`];
    case 'reset':
      return ['server', 'restarted from its last checkpoint'];
    case 'quiet':
      return ['phone', `heard no tick for ${s(m.ticks)}; then ${m.amount} at once`];
    case 'pull':
      return ['phone', `pulled back ${fmt(m.amount, 2)} m over ${s(m.ticks)}`];
    case 'jump':
      return ['phone', `jumped ${fmt(m.amount, 2)} m (too far to ease in)`];
    case 'trim':
      return ['phone', `ran too far ahead: cut ${m.amount} inputs it had shown`];
    case 'freeze':
      return ['phone', `its own frames stopped for ${fmt(m.amount / 1000, 2)} s`];
    case 'lost':
      return ['phone', `drew ${m.amount} shots striking someone that the server judged misses`];
    default:
      return ['?', JSON.stringify(m)];
  }
}

/** Shots less than this many ticks apart are one burst, one line of the timeline. */
const BURST_GAP = TICK_RATE;

/** A raid's ShotMarks as timeline rows, a burst each: what they struck and how they were judged. */
function bursts(shots) {
  const out = [];
  let burst = [];
  const close = () => {
    if (!burst.length) return;
    const hits = burst.filter((m) => m.hit === 'character');
    const struck = new Map();
    for (const m of hits) struck.set(m.target ?? '?', (struck.get(m.target ?? '?') ?? 0) + 1);
    const reach = (list) => {
      const d = list.map((m) => m.dist);
      const [lo, hi] = [Math.min(...d), Math.max(...d)];
      return hi - lo < 1 ? `${fmt(hi)} m` : `${fmt(lo)}-${fmt(hi)} m`;
    };
    const parts = [
      hits.length
        ? `${hits.length} hit (${[...struck].map(([t, n]) => `${t}${n > 1 ? ` x${n}` : ''}`).join(', ')} at ${reach(hits)})`
        : 'none hit',
    ];
    const world = burst.filter((m) => m.hit === 'world');
    if (world.length) parts.push(`${world.length} struck the map at ${reach(world)}`);
    const none = burst.length - hits.length - world.length;
    if (none) parts.push(`${none} struck nothing`);
    const capped = burst.filter((m) => m.asked > m.back);
    if (capped.length) {
      const short = Math.max(...capped.map((m) => m.asked - m.back)) / TICK_RATE;
      parts.push(`${capped.length} judged up to ${fmt(short, 2)} s later than the phone saw`);
    }
    const stale = burst.filter((m) => m.stale).length;
    if (stale) parts.push(`${stale} on a held trigger with no new input`);
    out.push({
      at: burst[0].at,
      side: 'server',
      text: `fired ${burst.length}: ${parts.join('; ')}`,
    });
    burst = [];
  };
  for (const m of shots) {
    if (burst.length && m.at - burst[burst.length - 1].at >= BURST_GAP) close();
    burst.push(m);
  }
  close();
  return out;
}

if (!rows.length) {
  console.log(one ? 'No such raid.' : `No raids since ${new Date(since).toLocaleString()}.`);
  process.exit(0);
}

if (one) {
  if (flags.raid && rows.length > 1) {
    console.log(`More than one raid starts with ${flags.raid}: give more of its id.`);
    for (const r of rows) console.log(`  ${r.id}  ${startedAt(r.t, true)} ${r.who} ${r.map}`);
    process.exit(1);
  }
  const r = rows[0];
  console.log(`Raid ${r.id}`);
  console.table([summary(r, true)]);
  const marks = r.marks ? JSON.parse(r.marks) : null;
  const shots = r.shots ? JSON.parse(r.shots) : null;
  if (shots) {
    const drawn =
      r.shown == null
        ? 'its phone sent no count of its own'
        : `its phone drew ${r.shown}, ${r.shownHits} striking someone` +
          `, at least ${r.lostHits} of which the server judged misses`;
    console.log(
      `Shots: the server fired ${shots.fired}, ${shots.hit} hit; ${shots.capped} judged later ` +
        `than the phone saw, ${shots.stale} on a held trigger with no new input; ${drawn}.`,
    );
  } else console.log('Shots: none fired, or the raid is from before shots were kept.');
  const end = r.secs ?? 0;
  const ended = `${r.outcome ?? 'open'}${r.detail ? ` (${r.detail})` : ''}`;
  if (!marks && !shots) {
    console.log('No timeline: none was marked, or the raid is from before marks were kept.');
    console.log(`Ended at ${clock(end)}: ${ended}.`);
    process.exit(0);
  }
  console.log(`Timeline (raid clock; * = in the last ${BEFORE_END} s):`);
  const lines = (marks ?? []).map((m) => {
    const [side, text] = describe(m);
    return { at: m.at, side, text };
  });
  if (shots) lines.push(...bursts(shots.last));
  lines.sort((a, b) => a.at - b.at);
  for (const { at: tick, side, text } of lines) {
    const at = tick / TICK_RATE;
    const near = end - at <= BEFORE_END ? '*' : ' ';
    console.log(`${near} ${clock(at).padStart(5)}  ${side.padEnd(6)}  ${text}`);
  }
  console.log(`  ${clock(end).padStart(5)}  ended   ${ended}`);
  const close = (marks ?? []).filter((m) => end - m.at / TICK_RATE <= BEFORE_END);
  const stalled = close
    .filter((m) => m.kind === 'stall' || m.kind === 'quiet' || m.kind === 'late')
    .reduce((s, m) => s + m.ticks / TICK_RATE, 0);
  console.log(
    `In the last ${BEFORE_END} s: ${close.length} marks, ${fmt(stalled, 2)} s stalled or quiet. ` +
      "The phone's marks reach the server every 2 s, so its last 2 s may be missing.",
  );
  process.exit(0);
}

console.table(rows.map((r) => summary(r, days > 1)));

// Totals over the minutes of the raids that reported them, as the board does.
const sum = (k) => rows.reduce((s, r) => s + (r[k] ?? 0), 0);
const netMins = rows.filter((r) => r.held != null).reduce((s, r) => s + (r.secs ?? 0) / 60, 0);
if (netMins > 0) {
  console.log(
    `All ${rows.length} raids, ${fmt(netMins)} min: ` +
      `pulled ${fmt(sum('pulled') / netMins, 2)} m/min, ${sum('snaps')} jumps, ` +
      `stalled ${fmt(sum('held') / TICK_RATE / netMins, 2)} s/min, ` +
      `dropped ${fmt(sum('dropped') / netMins)} inputs/min`,
  );
}
console.log("One raid's timeline: --raid <id>, or --last.");
