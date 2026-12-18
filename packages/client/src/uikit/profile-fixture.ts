import {
  RECORD_PAGE,
  type RecordRaid,
  type RecordRaidsResponse,
  type RecordStats,
} from '@mes/shared';

/*
 * A made-up record for the profile page on the proving page (?page=profile): every way a
 * raid ends, a raid the server closed (no detail or time), raids from before values were
 * kept (no found value), and more than a page, so Show more appears.
 */

export const MOCK_STATS: RecordStats = {
  raids: 47,
  extracted: 29,
  killed: 14,
  mia: 4,
  seconds: 47 * 1_480,
  pmcKills: 38,
  shotKills: 161,
  headshots: 52,
  found: 1_284_300,
  lost: 912_750,
  unvalued: 12,
};

const EXITS = ['Pier Gate', 'Rail Bridge', 'Boatyard Slip'];
const KILLERS = ['raider_jo', 'Scav', 'PMC', 'Bled out or fell'];

const raid = (i: number): RecordRaid => {
  const outcome = i % 7 === 3 ? 'mia' : i % 3 === 1 ? 'killed' : 'extracted';
  const closed = outcome === 'mia' && i % 2 === 1;
  const detail = outcome === 'extracted' ? EXITS[i % 3]! : KILLERS[i % 4]!;
  return {
    id: `mock-${i}`,
    map: i % 4 === 2 ? 'Calder' : 'Port Sterling',
    endedAt: Date.now() - i * 5_400_000 - (i > 30 ? 400 * 86_400_000 : 0),
    outcome,
    ...(outcome === 'mia' ? {} : { detail }),
    ...(closed ? {} : { seconds: 400 + ((i * 397) % 1_400) }),
    pmcKills: (i * 5) % 4,
    ...(i < 35 ? { found: outcome === 'extracted' ? ((i * 48_271) % 160_000) + 2_300 : 0 } : {}),
  };
};

const ALL = Array.from({ length: MOCK_STATS.raids }, (_, i) => raid(i));

export async function mockRecordRaids(before?: number): Promise<RecordRaidsResponse> {
  const from = before ?? 0;
  const page = ALL.slice(from, from + RECORD_PAGE);
  return from + RECORD_PAGE < ALL.length
    ? { raids: page, next: from + RECORD_PAGE }
    : { raids: page };
}

export const mockRecord = async (): Promise<RecordStats> => MOCK_STATS;
