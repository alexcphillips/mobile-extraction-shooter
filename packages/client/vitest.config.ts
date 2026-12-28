import { defineProject } from 'vitest/config';
import { vitestSlot } from '../../scripts/heavy-slot.mjs';
import { mapIndex } from './map-index.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

export default defineProject({
  // content.ts imports the map index made at build time (virtual:map-index)
  plugins: [mapIndex()],
  test: {
    name: 'client',
    environment: 'node',
    passWithNoTests: true,
    // Off (2026-11-03): cached modules keep import.meta.glob's old file lists, so content
    // added since (a new prefab) looked missing. Each package sets it; the root's doesn't reach them.
    fsModuleCache: false,
  },
});
