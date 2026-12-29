#!/usr/bin/env node
// How hurt players are when they extract (docs/recovery.md, roadmap RS-1): HP missing,
// bleeding and broken zones, what the meds for it cost at the medic, and that against what
// the raid gained. Doc's markup and the speed of rest are set from it. Read from the live
// database (read-only; needs this machine's wrangler sign-in). Testers are left out.
//
//   node scripts/raid-injuries.mjs [--days 30] [--who <username>] [--map <raid id>]
//                                  [--markup 3] [--testers] [--raids] [--local]
//
// --markup is Doc's price as so many times the meds. --raids lists each extraction too.
// --testers counts scripted players. --local reads wrangler's local database instead.
// Raids from before the body was kept with the result are counted, but not measured.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { importTs } from './mapkit/import-ts.mjs';

const { values: flags } = parseArgs({
  options: {
    days: { type: 'string', default: '30' },
    who: { type: 'string' },
    map: { type: 'string' },
    markup: { type: 'string', default: '3' },
    testers: { type: 'boolean', default: false },
    raids: { type: 'boolean', default: false },
    local: { type: 'boolean', default: false },
  },
});
const days = Number(flags.days);
const markup = Number(flags.markup);
if (!(days > 0)) throw new Error('--days must be over 0');
if (!(markup > 0)) throw new Error('--markup must be over 0');

const root = resolve(import.meta.dirname, '..');
const { HEALTH, ZONE_NAMES, badlyHurt, isBroken } = await importTs([
  'packages/shared/src/sim/health.ts',
]);

/** Under this many HP missing, with nothing bleeding or broken, counts as unhurt. */
const UNHURT = 10;

// What one HP, one bleeding zone and one broken zone cost to treat: the cheapest med for
// each that the medic sells for money at vendor level 1, by the share of it used.
const json = (path) => JSON.parse(readFileSync(resolve(root, 'content', path), 'utf8'));
const medic = json('vendors/medic.json');
const price = { heal: Infinity, bandage: Infinity, surgery: Infinity };
for (const offer of medic.sells) {
  if (offer.barter || (offer.level ?? 1) > 1) continue;
  const med = json(`items/${offer.item}.json`);
  if (!(med.effect in price)) continue;
  const each = (med.value * (medic.markup ?? 1)) / (med.effect === 'heal' ? med.hp : med.uses);
  price[med.effect] = Math.min(price[med.effect], each);
}
for (const [effect, each] of Object.entries(price))
  if (!Number.isFinite(each)) throw new Error(`the medic sells no ${effect} med at level 1`);

const quote = (s) => `'${String(s).replaceAll("'", "''")}'`;
const where = [`r.outcome = 'extracted'`, `r.ended_at >= ${Date.now() - days * 864e5}`];
if (!flags.testers) where.push('a.tester = 0');
if (flags.who) where.push(`a.username = ${quote(flags.who)} COLLATE NOCASE`);
if (flags.map) where.push(`r.raid = ${quote(flags.map)}`);
const sql = `SELECT r.id, r.ended_at AS t, a.username AS who, r.raid AS map, r.gained,
  json_extract(r.result, '$.body') AS body
  FROM raids r JOIN accounts a ON a.id = r.account_id
  WHERE ${where.join(' AND ')} ORDER BY r.ended_at`;

let out;
try {
  out = execFileSync(
    resolve(root, 'node_modules/.bin/wrangler'),
    ['d1', 'execute', 'mes', flags.local ? '--local' : '--remote', '--json', '--command', sql],
    { cwd: resolve(root, 'packages/server'), encoding: 'utf8', maxBuffer: 1e8, timeout: 60_000 },
  );
} catch (e) {
  console.error(e.stdout || e.message);
  process.exit(1);
}
const all = JSON.parse(out.slice(out.indexOf('[')))[0].results;

const rows = all
  .filter((r) => r.body)
  .map((r) => {
    const h = { ...JSON.parse(r.body), dead: false };
    const broken = h.hp.flatMap((_, zone) => (isBroken(h, zone) ? [zone] : []));
    // Surgery gives a broken zone its first HP back.
    const missing =
      h.hp.reduce((n, hp, zone) => n + HEALTH.maxHp[zone] - hp, 0) -
      broken.length * HEALTH.surgeryHp;
    const bleeds = h.bleeding.filter(Boolean).length;
    const meds = missing * price.heal + bleeds * price.bandage + broken.length * price.surgery;
    const state =
      broken.length || badlyHurt(h) ? 'bad' : missing >= UNHURT || bleeds ? 'light' : 'unhurt';
    return { ...r, missing, bleeds, broken, meds, state };
  });

const money = (n) => Math.round(n).toLocaleString('en-US');
/** The value a share of the way up a sorted list. */
const at = (values, share) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * share))];
};

console.log(
  `${all.length} extraction(s) in ${days} day(s), ${rows.length} with the body kept` +
    `\nTo treat at the medic: ${price.heal.toFixed(1)} an HP, ${money(price.bandage)} a bleeding zone, ` +
    `${money(price.surgery)} a broken one`,
);
if (!rows.length) process.exit(0);

console.table(
  Object.fromEntries(
    ['unhurt', 'light', 'bad', 'all'].map((state) => {
      const of = state === 'all' ? rows : rows.filter((r) => r.state === state);
      if (!of.length) return [state, { raids: 0 }];
      const mid = (pick) => at(of.map(pick), 0.5);
      return [
        state,
        {
          raids: of.length,
          share: `${Math.round((of.length / rows.length) * 100)}%`,
          'HP missing': Math.round(mid((r) => r.missing)),
          bleeding: `${Math.round((of.filter((r) => r.bleeds).length / of.length) * 100)}%`,
          broken: `${Math.round((of.filter((r) => r.broken.length).length / of.length) * 100)}%`,
          meds: money(mid((r) => r.meds)),
          Doc: money(mid((r) => r.meds) * markup),
          'Doc, worst tenth': money(at(of.map((r) => r.meds), 0.9) * markup),
          gained: money(mid((r) => r.gained ?? 0)),
        },
      ];
    }),
  ),
);
console.log(
  `HP missing, meds, Doc (${markup}x the meds) and gained are the middle raid's. Unhurt: under ` +
    `${UNHURT} HP missing, nothing bleeding. Bad: a zone broken, or the head or chest badly hurt.`,
);

if (flags.raids)
  console.table(
    rows.map((r) => ({
      id: r.id.slice(0, 8),
      when: new Date(r.t).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }),
      who: r.who,
      map: r.map,
      state: r.state,
      'HP missing': Math.round(r.missing),
      bleeds: r.bleeds,
      broken: r.broken.map((zone) => ZONE_NAMES[zone]).join(', '),
      meds: money(r.meds),
      gained: money(r.gained ?? 0),
    })),
  );
