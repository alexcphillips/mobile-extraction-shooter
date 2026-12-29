import type { EnemyDef } from '../content/enemies';
import type { EndRaidRequest, RaidOutcome, RaidShots } from '../protocol';
import type { Gear } from '../sim/gear';
import { investigatedBy, settleFound } from '../sim/raid';
import type { Character, SimState } from '../sim/state';
import { TICK_RATE } from '../tick';
import { raidXp, type RaidKillXp } from '../xp';

/*
 * A player's raid result, worked out by whoever runs the raid from its own sim (docs/coop.md,
 * C16): the raid server sends it to the API, which keeps what the outcome allows. It is
 * built the way the client builds its own (play/index.ts endRaid), so the results screen and
 * the profile agree.
 */

/** What a player did that the sim's state doesn't keep: counted from its events. */
export interface Tally {
  kills: number;
  killed: RaidKillXp[];
  /** Players killed outside their own party, for XP and the rankings (features/leaderboards.md). */
  players: number;
  /** Of those players, the ones killed with a shot to the head (features/profile-page.md). */
  playerHeads: number;
  /** Containers they searched first. */
  searched: number;
  /** Their shots as judged (the result's shots). */
  shots: RaidShots;
}

export const newTally = (): Tally => ({
  kills: 0,
  killed: [],
  players: 0,
  playerHeads: 0,
  searched: 0,
  shots: { fired: 0, hit: 0, capped: 0, stale: 0, last: [] },
});

/** The result for `c`, as the raid is now. */
export function raidResult(
  state: SimState,
  c: Character,
  how: RaidOutcome,
  detail: string,
  tally: Tally,
  enemies: ReadonlyMap<string, Pick<EnemyDef, 'faction' | 'xp'>>,
  spawn: string,
): EndRaidRequest {
  const seconds = state.tick / TICK_RATE;
  const xp = raidXp(how, seconds, tally.killed, tally.searched, enemies, {
    count: tally.players,
    heads: tally.playerHeads,
  });
  const gear = JSON.parse(JSON.stringify(c.gear)) as Gear;
  settleFound(gear, xp.runThrough, how === 'extracted');
  const record = state.raid?.records?.[c.id];
  return {
    how,
    gear,
    seconds,
    kills: tally.kills,
    killed: tally.killed.slice(),
    players: tally.players,
    playerHeads: tally.playerHeads,
    searched: tally.searched,
    detail: detail.slice(0, 100),
    investigated: investigatedBy(state, c.id),
    ...(record ? { record: JSON.parse(JSON.stringify(record)) as typeof record } : {}),
    spawn,
    at: [c.x, c.y, c.z].map((n) => Math.round(n * 10) / 10) as [number, number, number],
    // Rounded up, so a limb with a sliver left never reads as broken.
    ...(c.health.dead
      ? {}
      : {
          body: {
            hp: c.health.hp.map((n) => Math.ceil(n * 10) / 10),
            bleeding: c.health.bleeding.slice(),
          },
        }),
  };
}
