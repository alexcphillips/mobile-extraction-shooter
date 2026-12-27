#!/usr/bin/env node
// Seeds the local dev database's leaderboards (features/leaderboards.md): made-up players
// (usernames seed_*, no way to sign in) with raids ended this week, last month and long
// ago (players and bosses killed), some of them friends of the look skill's claude-test,
// which gets raids of its own, and profiles copied from claude-test's with their own money,
// for the money board. The raids end through an UPDATE carrying a result, as the server
// writes an end, so the real trigger fills board_stats and enemy_kills. Local only; never
// the live database.
//
//   node scripts/seed-leaderboards.mjs          seed (run the migrations first: npm run db:migrate -w @mes/server)
//   node scripts/seed-leaderboards.mjs --clear  remove every seed_ player and what they own
//
// Seeding clears first. Clearing also resets claude-test's board tallies (a dev account).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values: flags } = parseArgs({ options: { clear: { type: 'boolean', default: false } } });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = join(root, 'packages/server');

const NAMES = [
  'harbor_rat',
  'vex',
  'kilo-two',
  'saltwater',
  'mmmBread',
  'Osprey',
  'lowtide',
  'quietfox',
  'crane_op',
  'drydock',
  'ferrous',
  'nightshift',
  'Bollard',
  'gullwing',
  'riptide',
  'pierhead',
  'tarpit',
  'anchorman',
  'Sounding',
  'bilgepump',
  'Coxswain',
  'stevedore',
  'jetty',
  'Marlinspike',
];
/** Friends of claude-test, so the friends scope has rows. */
const FRIENDS = new Set(['vex', 'quietfox', 'Bollard', 'jetty']);
const DAY = 86_400_000;

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

/** A seeded random, so every run seeds the same boards. */
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function seedSql(now) {
  const out = [];
  let n = 0;
  /** Raids for an account (a subquery or literal id), ended `ago` ms before now. */
  const raids = (account, count, survive, ago) => {
    for (let i = 0; i < count; i++) {
      const id = `seed-raid-${n++}`;
      const at = now - ago - i * 60_000;
      const extracted = rand() < survive;
      // Players killed outside the party, and the AI: now and then a boss.
      const players = rand() < survive * 0.6 ? 1 + Math.floor(rand() * 2) : 0;
      const killed = [];
      if (rand() < survive * 0.12) killed.push({ enemy: 'captain' });
      if (rand() < survive * 0.06) killed.push({ enemy: 'jug' });
      for (let k = Math.floor(rand() * 4); k > 0; k--) killed.push({ enemy: 'scav' });
      const how = extracted ? 'extracted' : 'killed';
      const result = JSON.stringify({ how, kills: players + killed.length, players, killed });
      out.push(
        `INSERT INTO raids (id, account_id, raid, started_at) SELECT ${q(id)}, id, 'calder', ${at - 1_200_000} FROM accounts WHERE ${account}`,
        `UPDATE raids SET ended_at = ${at}, outcome = ${q(how)}, result = ${q(result)} WHERE id = ${q(id)}`,
      );
    }
  };
  NAMES.forEach((name, i) => {
    const user = `seed_${name}`;
    out.push(
      `INSERT OR IGNORE INTO accounts (id, username, password, created_at) VALUES (${q(`seed-${i}`)}, ${q(user)}, 'seeded: no sign-in', ${now - 90 * DAY})`,
    );
    const who = `username = ${q(user)}`;
    // claude-test's profile with this player's own money: the money board works out its worth.
    out.push(
      `INSERT OR IGNORE INTO profiles (account_id, version, data, updated_at)
       SELECT ${q(`seed-${i}`)}, 1, json_set(p.data, '$.money', ${Math.round(4_000_000 / (1 + i * 0.4))}), ${now}
       FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE a.username = 'claude-test'`,
    );
    // Better players first, each with a different mix; a few too new for the ratio boards.
    const skill = 0.85 - i * 0.025;
    // This week: within the last hours, so it's this week whatever day it is.
    raids(who, Math.max(3, 30 - i), skill, 2 * 3_600_000);
    raids(who, 20 - (i % 7), skill - 0.1, 20 * DAY);
    raids(who, 40, skill, 120 * DAY);
    if (FRIENDS.has(name))
      out.push(
        `INSERT OR IGNORE INTO friends (id, from_account, to_account, created_at, accepted_at)
         SELECT ${q(`seed-friend-${i}`)}, a.id, ${q(`seed-${i}`)}, ${now}, ${now} FROM accounts a WHERE a.username = 'claude-test'`,
      );
  });
  // claude-test, so the page has you: a few raids this week.
  raids(`username = 'claude-test'`, 6, 0.5, 3_600_000);
  return out;
}

const clearSql = () => [
  // claude-test's seeded raids, then the seed players (their raids, stats and friends go with them).
  `DELETE FROM board_stats WHERE account_id = (SELECT id FROM accounts WHERE username = 'claude-test')`,
  `DELETE FROM enemy_kills WHERE account_id = (SELECT id FROM accounts WHERE username = 'claude-test')`,
  `DELETE FROM raids WHERE id LIKE 'seed-raid-%'`,
  `DELETE FROM profiles WHERE account_id IN (SELECT id FROM accounts WHERE username LIKE 'seed\\_%' ESCAPE '\\')`,
  `DELETE FROM accounts WHERE username LIKE 'seed\\_%' ESCAPE '\\'`,
];

const dir = mkdtempSync(join(tmpdir(), 'mes-seed-'));
try {
  const file = join(dir, 'seed.sql');
  const sql = flags.clear ? clearSql() : [...clearSql(), ...seedSql(Date.now())];
  writeFileSync(file, `${sql.join(';\n')};\n`);
  const run = spawnSync(
    join(root, 'node_modules/.bin/wrangler'),
    ['d1', 'execute', 'mes', '--local', '--file', file],
    { cwd: server, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' },
  );
  if (run.status !== 0) process.exit(run.status ?? 1);
  console.log(
    flags.clear
      ? 'cleared the seeded leaderboards'
      : `seeded ${NAMES.length} players and claude-test's raids; open Rankings in the menu`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
