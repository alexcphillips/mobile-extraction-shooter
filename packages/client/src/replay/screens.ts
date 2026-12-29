import { NO_UI, ownerOfKey, recordingFrom, type RaidUi, type Recording } from '@mes/shared';

/*
 * The screens each player had open through a recorded raid (docs/features/replays.md), so
 * the viewer opens them as the live watch screen does. Read off the recording itself, not
 * the replay, so any build's recording gives them and a jump needs nothing run.
 */

/** From this tick, these screens. */
interface Change {
  tick: number;
  ui: RaidUi;
}

/** Each seat's changes in order, by seat number. */
export type Screens = Change[][];

/**
 * A recording that says players' screens gives them whole. An older one holds only what was
 * open to search, which is an input: that shows, and the rest of their menus don't.
 */
export function screensOf(rec: Recording): Screens {
  const said = rec.ops.some((op) => op !== 0 && op[0] === 'u');
  const seats: Screens = [];
  // What comes before a tick shows from that tick.
  let tick = recordingFrom(rec) + 1;
  const add = (seat: number, ui: RaidUi): void => void (seats[seat] ??= []).push({ tick, ui });
  for (const op of rec.ops) {
    if (op === 0) tick++;
    else if (op[0] === 'u') add(op[1], op[2]);
    else if (op[0] === 'i' && !said) {
      const { looting, _: gone } = op[2];
      if (looting === undefined && !gone?.includes('looting')) continue;
      const target = looting ? ownerOfKey(looting) : null;
      add(op[1], target ? { screen: { tab: 'inventory', target }, picker: null } : NO_UI);
    }
  }
  return seats;
}

/** What a seat has open at a tick. */
export function screenAt(screens: Screens, seat: number, tick: number): RaidUi {
  const changes = screens[seat] ?? [];
  let i = changes.length;
  while (i > 0 && changes[i - 1]!.tick > tick) i--;
  return changes[i - 1]?.ui ?? NO_UI;
}
