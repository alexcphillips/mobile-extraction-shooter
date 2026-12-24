// Saves a raid checkpoint of the current format version as a test fixture (docs/coop.md
// C29): packages/shared/src/net/checkpoint-fixtures.ts, which checkpoint.test.ts resumes.
// Run it after raising CHECKPOINT_VERSION (raid-loop.ts). The older versions' fixtures are
// kept as they were saved: they prove a checkpoint from before the change still resumes.
// It refuses to write over a version's fixture; --replace does it on purpose (only right
// while that version has never been deployed).
// Usage: node scripts/checkpoint-fixture.mjs [--replace]
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const FILE = 'packages/shared/src/net/checkpoint-fixtures.ts';
const { CHECKPOINT_VERSION, CHECKPOINT_FIXTURES, scenarioCheckpoint } = await importTs([
  'packages/shared/src/net/raid-loop.ts',
  FILE,
  'packages/shared/src/net/checkpoint-scenario.ts',
]);

if (CHECKPOINT_FIXTURES[CHECKPOINT_VERSION] && !process.argv.includes('--replace')) {
  console.error(
    `version ${CHECKPOINT_VERSION} has its fixture already; raise CHECKPOINT_VERSION for a new shape, or pass --replace`,
  );
  process.exit(1);
}
const all = { ...CHECKPOINT_FIXTURES, [CHECKPOINT_VERSION]: scenarioCheckpoint() };
const entries = Object.keys(all)
  .map(Number)
  .sort((a, b) => a - b)
  .map((v) => `  ${v}: ${JSON.stringify(all[v])},`);
writeFileSync(
  resolve(ROOT, FILE),
  `/*
 * A raid checkpoint of each format version, as JSON (C29): written by
 * scripts/checkpoint-fixture.mjs, resumed by checkpoint.test.ts. An older version's stays
 * as it was saved: it is the proof that a checkpoint from before a change still resumes.
 */
// prettier-ignore
export const CHECKPOINT_FIXTURES: Record<number, string> = {
${entries.join('\n')}
};
`,
);
console.log(
  `wrote the version ${CHECKPOINT_VERSION} fixture (${all[CHECKPOINT_VERSION].length} bytes)`,
);
