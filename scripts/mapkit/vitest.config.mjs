import { defineProject } from 'vitest/config';
import { vitestSlot } from '../heavy-slot.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

export default defineProject({
  // fsModuleCache off, as in the packages' configs: cached modules went stale.
  test: { name: 'mapkit', environment: 'node', fsModuleCache: false },
});
