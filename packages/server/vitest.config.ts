import { defineProject } from 'vitest/config';
import { vitestSlot } from '../../scripts/heavy-slot.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

export default defineProject({
  test: {
    name: 'server',
    environment: 'node',
    // Bundles content/ for the server first (src/generated/content.js).
    globalSetup: ['../../scripts/bundle-content.mjs'],
    // Adds the tests' own content (src/test/content.ts) to that bundle.
    setupFiles: ['src/test/setup.ts'],
    // Off, as in the client's config: cached modules went stale.
    fsModuleCache: false,
  },
});
