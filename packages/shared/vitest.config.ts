import { defineProject } from 'vitest/config';
import { vitestSlot } from '../../scripts/heavy-slot.mjs';

// A one-off run waits for one of the Mac's shared heavy-work slots (scripts/heavy-slot.mjs).
await vitestSlot();

export default defineProject({
  // fsModuleCache off, as in the client's config: cached modules went stale.
  test: { name: 'shared', environment: 'node', fsModuleCache: false },
});
