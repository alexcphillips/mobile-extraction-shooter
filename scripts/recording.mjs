// Runs a recorded raid again (docs/features/replays.md): reads a room's recording from the
// database, replays each of its recordings on the kit of the build that made it
// (replay-kit.mjs; without one, on the tree's packages/raid/assets) and says whether the replay matched what ran, by the state hash
// kept each second.
//
//   node scripts/recording.mjs [room] [--remote] [--persist-to <dir>]
//
// Without a room, lists the rooms that have a recording, newest first. --remote reads the
// deployed database, else the local one (--persist-to: a wrangler dev started with it).
// A recording replays exactly only on the build that made it: a warning says when there's
// no kit of it and the tree is another build.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { kitFor } from './replay-kit.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const ASSETS = resolve(ROOT, 'packages/raid/assets');
const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { remote: { type: 'boolean', default: false }, 'persist-to': { type: 'string' } },
});

function query(sql) {
  const out = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'mes',
      o.remote ? '--remote' : '--local',
      ...(o['persist-to'] ? ['--persist-to', o['persist-to']] : []),
      '--json',
      '--command',
      sql,
    ],
    { cwd: resolve(ROOT, 'packages/server'), encoding: 'utf8', maxBuffer: 1 << 30 },
  );
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
}

const room = positionals[0];
if (!room) {
  const rows = query(
    'SELECT room, count(DISTINCT seg) AS recordings, count(*) AS parts, sum(length(data)) AS bytes, max(at) AS at FROM raid_recordings GROUP BY room ORDER BY at DESC LIMIT 50',
  );
  for (const r of rows)
    console.log(
      `${new Date(r.at).toISOString()}  ${r.room}  ${r.recordings} recording(s), ${r.parts} parts, ${(r.bytes / 1024).toFixed(0)} KB`,
    );
  if (!rows.length) console.log('no recordings');
  process.exit(0);
}
if (!/^[\w:.-]+$/.test(room)) throw new Error(`not a room: ${room}`);

const rows = query(
  `SELECT seg, seq, at, hex(data) AS data FROM raid_recordings WHERE room = '${room}' ORDER BY seg, seq`,
);
if (!rows.length) throw new Error(`no recording of ${room}`);
const read = (r) => JSON.parse(gunzipSync(Buffer.from(r.data, 'hex')).toString('utf8'));
const treeBuild = readFileSync(resolve(ASSETS, 'build.txt'), 'utf8').trim();

let drifted = false;
for (const seg of new Set(rows.map((r) => r.seg))) {
  const parts = rows.filter((r) => r.seg === seg);
  if (parts[0].seq !== 0) {
    console.log(`recording ${seg}: its head is missing`);
    drifted = true;
    continue;
  }
  const head = read(parts[0]);
  let kit = await kitFor(head.build, parts[0].at);
  if (!kit) {
    console.warn(
      `recording ${seg} was made by build ${head.build || '(none)'}, which has no kit here; run on the tree, ${treeBuild}: it may drift`,
    );
    kit = await kitFor(treeBuild, Date.now());
  }
  const rec = kit.lib.joinRecording(head, parts.slice(1).map(read));
  const gaps = parts.some((p, i) => p.seq !== i);
  const from = rec.start.how === 'begin' ? 'the beginning' : 'a checkpoint';
  const again = kit.lib.replay(kit.content, kit.map(rec.map), kit.nav(rec.map), rec);
  if (again.drift !== null || gaps) drifted = true;
  console.log(
    `recording ${seg} (${rec.map}, from ${from}): ` +
      (again.drift === null ? 'matched' : `DRIFTED at tick ${again.drift}`) +
      `, to tick ${again.loop.sim.tick}, ${parts.length} parts` +
      `, ${again.loop.sim.entities.length} characters (${again.loop.sim.entities.filter((e) => e.ai).length} AI)` +
      (gaps ? ', PARTS MISSING' : ''),
  );
}
if (drifted) process.exitCode = 1;
