#!/usr/bin/env node
// Scripts index: builds scripts/INDEX.md, one line per script taken from the first sentence
// of its header comment, grouped (map gates, map generators per map, guns, shots, raid
// server, admin, the map kit's modules and the rest). Look a script up there before searching.
//
//   node scripts/index.mjs [--check]
//
// --check writes nothing: it exits 1 if INDEX.md is out of date or any script has no header
// comment (check.mjs runs it). Without it, INDEX.md is rewritten; a script with no header is
// still listed, flagged, and the run exits 1. A new script's group comes from GROUPS below:
// add a rule there when a script lands in "Other" but belongs elsewhere.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DIR = resolve(ROOT, 'scripts');
const OUT = resolve(DIR, 'INDEX.md');
const MAPS = readdirSync(resolve(ROOT, 'content/maps'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5));

/** The scripts indexed: top level, the raid bench and spike, bot raids, and the kits' modules. */
function listScripts() {
  const out = [];
  const add = (sub, pred) => {
    const dir = resolve(DIR, sub);
    if (!existsSync(dir)) return;
    for (const f of readdirSync(dir).sort())
      if (/^[^.].*\.(mjs|ts)$/.test(f) && !/\.test\.|vitest\.config/.test(f) && pred(f))
        out.push(sub ? `${sub}/${f}` : f);
  };
  add('', (f) => f.endsWith('.mjs'));
  add('raid-bench', () => true);
  add('raid-spike', () => true);
  add('bot-raids', () => true);
  add('mapkit', () => true);
  add('uikit', () => true);
  return out;
}

/** The header's first sentence, dates and the user's-call asides taken out. */
export function summary(text) {
  const lines = text.split('\n');
  let i = lines[0]?.startsWith('#!') ? 1 : 0;
  const body = [];
  for (; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l.startsWith('//')) body.push(l.replace(/^\/\/\s?/, ''));
    else if (l.startsWith('/*') || (body.length && l.startsWith('*') && !l.startsWith('*/')))
      body.push(l.replace(/^\/\*+\s?|^\*\s?/, '').replace(/\*\/$/, ''));
    else if (l.startsWith('*/')) break;
    else if (l === '' && !body.length) continue;
    else break;
    // Stop at the first blank comment line or a usage line once there's a sentence.
    const last = body[body.length - 1].trim();
    if (body.length > 1 && (last === '' || /^(node|npx|usage)\b/i.test(last))) {
      body.pop();
      break;
    }
  }
  let s = body.join(' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  s = s
    .replace(/\s*\((?:[^()]*\b(?:20\d\d-\d\d-\d\d|the user's)[^()]*)\)/g, '')
    .replace(/^Usage:.*$/i, '')
    .trim();
  // The first sentence: up to a full stop, colon or semicolon outside brackets.
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (
      depth === 0 &&
      i > 20 &&
      '.:;'.includes(c) &&
      (i + 1 === s.length || s[i + 1] === ' ')
    ) {
      s = s.slice(0, i);
      break;
    }
  }
  if (s.length > 180) s = `${s.slice(0, 177).replace(/\s+\S*$/, '')}…`;
  return s.replace(/\|/g, '\\|');
}

const GUN = /^(gun-|optic-|mags|stocks|barrels-|grip-|weapon-stats|jug-mask)/;
/** [group, test] in order; the first match wins. Per-map generators are added from MAPS. */
const GROUPS = [
  [
    'Map gates and reports',
    (f) =>
      /^(map-(overlaps|fake-cover|floating|voids|facings|report|rooms)|coplanar-faces|prefab-flicker|prefabs|spawn-fairness|poi-review|loot-report|ground-drops|layout-sketch)\.mjs$/.test(
        f,
      ) || f.startsWith('bot-raids/'),
  ],
  [
    'Checks for a session',
    (f) => /^(check|e2e|index|docs-check|american-spelling|ui-check)\.mjs$/.test(f),
  ],
  ...MAPS.map((m) => [
    `Map generators: ${m}`,
    (f) => f.startsWith(`${m}-`) || f === `gen-${m}.mjs`,
  ]),
  ['Guns and gear models', (f) => GUN.test(f)],
  ['Screenshots', (f) => /^(map-shot|gun-shot|item-shot|look|body-sheet|anim-check)\.mjs$/.test(f)],
  ['Characters', (f) => /^(gen-body|build-character)\.mjs$/.test(f)],
  [
    'Raid server and deploy',
    (f) =>
      /^(raid-bench|raid-spike)\//.test(f) ||
      /^(raid-assets|deploy|dev-server|bundle-content)\.mjs$/.test(f),
  ],
  ['Admin', (f) => /^(admin|wipe-accounts|raid-lag)\.mjs$/.test(f)],
  ['Map kit (modules the generators share)', (f) => f.startsWith('mapkit/')],
  ['UI kit', (f) => f.startsWith('uikit/')],
  ['Prefab and building helpers', (f) => /^(guard-booth)\.mjs$/.test(f)],
  ['Other', () => true],
];

export function build() {
  const groups = new Map(GROUPS.map(([g]) => [g, []]));
  const missing = [];
  for (const f of listScripts()) {
    const s = summary(readFileSync(resolve(DIR, f), 'utf8'));
    if (!s) missing.push(f);
    const [g] = GROUPS.find(([, t]) => t(f));
    groups.get(g).push(`- [${f}](${f}): ${s || '**no header comment**'}`);
  }
  let md =
    '# Scripts index\n\n' +
    "Generated by `node scripts/index.mjs` from each script's header comment; don't edit by hand. " +
    'Look a script up here before searching. Run `node scripts/check.mjs` before handing work back.\n';
  for (const [g, rows] of groups) if (rows.length) md += `\n## ${g}\n\n${rows.join('\n')}\n`;
  return { md, missing };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const { md, missing } = build();
  const old = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  for (const f of missing) console.log(`no header comment: scripts/${f}`);
  if (check) {
    if (old !== md) console.log('scripts/INDEX.md is out of date: run node scripts/index.mjs');
    process.exit(old !== md || missing.length ? 1 : 0);
  }
  if (old !== md) writeFileSync(OUT, md);
  console.log(`scripts/INDEX.md: ${old === md ? 'up to date' : 'written'}`);
  process.exit(missing.length ? 1 : 0);
}
