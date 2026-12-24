import { defineProject } from 'vitest/config';
import { vitestSlot } from '../../scripts/heavy-slot.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

export default defineProject({
  test: {
    name: 'tasks',
    environment: 'node',
    // Off, as in the other packages' configs: cached modules went stale.
    fsModuleCache: false,
  },
});
