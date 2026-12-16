import { defineConfig } from 'vitest/config';
import { vitestSlot } from './scripts/heavy-slot.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

// Two workers per run: several sessions often test at once on an 8 GB Mac, and the default
// (cores - 1 per run) filled memory and swapped. Projects don't inherit the root's maxWorkers,
// but every project reads VITEST_MAX_WORKERS, so it's set here. An explicit
// VITEST_MAX_WORKERS or --maxWorkers still wins.
if (!process.argv.some((a) => a.startsWith('--maxWorkers'))) {
  process.env.VITEST_MAX_WORKERS ??= '2';
}

export default defineConfig({
  test: {
    projects: ['packages/*', 'scripts/mapkit', 'scripts/uikit'],
    maxWorkers: 2,
  },
});
