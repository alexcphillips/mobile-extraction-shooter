import { moduleLevel, turnInReady, type HangarModuleDef, type ProfileResponse } from '@mes/shared';

/*
 * The Hangar's words (H3), for the menu's Hangar button. Kept apart from the page so tests
 * can load it without the DOM.
 */

/** A line for the menu's Hangar button: what the stash holds to turn in, else how many modules are built. */
export function hangarLine(modules: readonly HangarModuleDef[], me: ProfileResponse): string {
  const ready = turnInReady(me.profile, modules).length;
  if (ready) return ready === 1 ? '1 item to turn in' : `${ready} items to turn in`;
  const built = modules.filter((m) => moduleLevel(me.profile, m.id) > 0).length;
  return `${built} of ${modules.length} modules built`;
}
