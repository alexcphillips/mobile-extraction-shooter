#!/usr/bin/env node
// Write prefab JSON into content/prefabs, refusing an id that exists and isn't the
// generator's own (mapkit/prefab-writer.mjs). Scratchpad generators print their prefabs and
// pipe them here instead of writing the files themselves.
//
//   python3 gen.py | node scripts/write-prefab.mjs --by gen.py [--replace] [--dry]
//   node scripts/write-prefab.mjs <file.json> --by <generator> [--replace] [--dry]
//
// The input is one prefab or an array of them. --by names the generator (its path): a
// re-run by the same generator rewrites its own prefabs. --replace writes over an existing
// id on purpose (an edit to someone else's prefab). --dry checks without writing.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const args = process.argv.slice(2);
const byAt = args.indexOf('--by');
const by = byAt >= 0 ? args[byAt + 1] : null;
const file = args.find((a, i) => !a.startsWith('--') && i !== byAt + 1);
if (!by) {
  console.log(
    'usage: node scripts/write-prefab.mjs [<file.json>] --by <generator> [--replace] [--dry]',
  );
  process.exit(1);
}
const text = readFileSync(file ?? 0, 'utf8');
try {
  const written = await writePrefabs(JSON.parse(text), {
    by,
    replace: args.includes('--replace'),
    dryRun: args.includes('--dry'),
  });
  for (const f of written)
    console.log(
      `${args.includes('--dry') ? 'would write' : 'wrote'} ${relative(process.cwd(), f)}`,
    );
} catch (e) {
  console.log(String(e.message ?? e));
  process.exit(1);
}
