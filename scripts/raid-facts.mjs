// Reads stored raids' recordings for what they tell about play (docs/features/replays.md →
// Analytics): replays each raid that has a recording and no facts yet, on the kit of the
// build that made it (scripts/replay-kit.mjs), takes where its players went and its fights
// (packages/server/src/raid-facts.ts) and keeps them in the database (raid_facts), where
// they outlast the recording. The board's Play page draws them. Run by deploy:all, after
// the deploy; safe to run at any time.
//
//   node scripts/raid-facts.mjs [--remote] [--persist-to <dir>] [--again] [--room <room>]
//
// --remote reads and writes the deployed database, else the local one (--persist-to: a
// wrangler dev started with it). --again reads every stored raid afresh. A raid is passed
// over, and said so, when no kit of its build is kept, when its replay drifts, or while
// its recording is still coming in.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { importTs } from './mapkit/import-ts.mjs';
import { kitFor } from './replay-kit.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const { values: o } = parseArgs({
  options: {
    remote: { type: 'boolean', default: false },
    'persist-to': { type: 'string' },
    again: { type: 'boolean', default: false },
    room: { type: 'string' },
  },
});
/** A recording whose last part came this lately may still be coming in (ms). */
const SETTLED = 10 * 60_000;
/** The most one SQL statement may be (D1's limit, less some room). */
const MOST_SQL = 95_000;

function d1(...args) {
  const out = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'mes',
      o.remote ? '--remote' : '--local',
      ...(o['persist-to'] ? ['--persist-to', o['persist-to']] : []),
      '--yes',
      '--json',
      ...args,
    ],
    { cwd: resolve(ROOT, 'packages/server'), encoding: 'utf8', maxBuffer: 1 << 30 },
  );
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
}
const query = (sql) => d1('--command', sql);

const { FactsTaker, FACTS_VERSION } = await importTs(['packages/server/src/raid-facts.ts']);
if (o.room && !/^[\w:.-]+$/.test(o.room)) throw new Error(`not a room: ${o.room}`);
const rooms = query(
  'SELECT room, max(at) AS at FROM raid_recordings' +
    (o.room
      ? ` WHERE room = '${o.room}'`
      : o.again
        ? ''
        : ` WHERE room NOT IN (SELECT room FROM raid_facts WHERE v >= ${FACTS_VERSION})`) +
    ' GROUP BY room ORDER BY at',
);

const read = (r) => JSON.parse(gunzipSync(Buffer.from(r.data, 'hex')).toString('utf8'));
const passed = {
  'no kit of its build': 0,
  drifted: 0,
  'parts missing': 0,
  'still coming in': 0,
  'too big': 0,
};
const made = [];
for (const { room, at } of rooms) {
  if (Date.now() - at < SETTLED && !o.room) {
    passed['still coming in']++;
    continue;
  }
  const rows = query(
    `SELECT seg, seq, hex(data) AS data FROM raid_recordings WHERE room = '${room}' ORDER BY seg, seq`,
  );
  const taker = new FactsTaker();
  let why = '';
  let map = '';
  let build = '';
  for (const seg of new Set(rows.map((r) => r.seg))) {
    const parts = rows.filter((r) => r.seg === seg);
    if (parts.some((p, i) => p.seq !== i)) {
      why = 'parts missing';
      break;
    }
    const head = read(parts[0]);
    const kit = await kitFor(head.build, at);
    if (!kit) {
      why = 'no kit of its build';
      break;
    }
    const rec = kit.lib.joinRecording(head, parts.slice(1).map(read));
    map = rec.map;
    build = rec.build;
    const replay = new kit.lib.Replay(kit.content, kit.map(rec.map), kit.nav(rec.map), rec);
    const names = () => new Map(replay.players.map((p) => [p.account, p.name]));
    let known = names();
    while (replay.next()) {
      if (known.size !== replay.players.length) known = names();
      taker.tick(
        replay.loop.sim,
        (id) => replay.loop.accountOf(id),
        (account) => known.get(account) ?? account,
      );
    }
    if (replay.drift !== null) {
      why = 'drifted';
      break;
    }
  }
  if (why) {
    passed[why]++;
    console.log(`passed over ${room}: ${why}`);
    continue;
  }
  const facts = taker.facts(map);
  const hex = gzipSync(JSON.stringify(facts)).toString('hex');
  const sql =
    'INSERT OR REPLACE INTO raid_facts (room, map, build, at, made, v, data) VALUES ' +
    `('${room}', '${map}', '${build}', ${at}, ${Date.now()}, ${FACTS_VERSION}, X'${hex}');`;
  if (sql.length > MOST_SQL) {
    passed['too big']++;
    console.log(`passed over ${room}: its facts are ${sql.length} bytes of SQL, over D1's limit`);
    continue;
  }
  made.push(sql);
  console.log(
    `read ${room}: ${map}, ${facts.seconds} s, ${facts.players.length} players, ` +
      `${Object.values(facts.heat).reduce((n, c) => n + c.length, 0)} cells, ` +
      `${facts.fights.length} fights, ${(hex.length / 2048).toFixed(1)} KB`,
  );
}
if (made.length) {
  const dir = mkdtempSync(resolve(tmpdir(), 'raid-facts-'));
  try {
    const file = resolve(dir, 'facts.sql');
    writeFileSync(file, made.join('\n'));
    d1('--file', file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const skipped = Object.entries(passed)
  .filter(([, n]) => n)
  .map(([why, n]) => `${n} ${why}`);
console.log(
  `raid facts: ${made.length} raid(s) read` +
    (skipped.length ? `; passed over: ${skipped.join(', ')}` : ''),
);
