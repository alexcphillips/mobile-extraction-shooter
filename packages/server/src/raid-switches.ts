import type { RaidDef } from '@mes/shared';
import { raidDefs } from './content';
import type { Env } from './env';

/*
 * Maps switched on or off without a deploy, from the admin board (scripts/admin.mjs). The
 * server won't start a closed raid, and tells each menu which are closed in its heartbeat
 * (PartyResponse.closedRaids). Raids already being played go on as they were.
 */

/** What's been switched by hand, by raid id: true is open. */
export async function raidSwitches(db: D1Database): Promise<Map<string, boolean>> {
  try {
    const { results } = await db
      .prepare('SELECT raid, open FROM raid_switches')
      .all<{ raid: string; open: number }>();
    return new Map(results.map((r) => [r.raid, !!r.open]));
  } catch (err) {
    // A database without the migration yet (a dev machine's): nothing has been switched.
    if (String(err).includes('no such table')) return new Map();
    throw err;
  }
}

/**
 * The raids that can't be started now, by id: those switched off, and maps still being
 * built (`dev`) unless switched on. On the dev server those are open anyway.
 */
export async function closedRaids(
  env: Pick<Env, 'DB' | 'ADMIN'>,
  defs: readonly RaidDef[] = raidDefs(),
): Promise<string[]> {
  const switches = await raidSwitches(env.DB);
  return defs
    .filter((r) => !r.offline && !(switches.get(r.id) ?? (!r.dev || env.ADMIN === '1')))
    .map((r) => r.id);
}
