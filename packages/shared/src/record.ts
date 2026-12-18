/**
 * The profile page (features/profile-page.md): the contract between the server's record of
 * your raids (server/src/record.ts) and the page. Everything here is worked out on the server
 * from the raids it recorded, never from what the client sent.
 */

/** How a raid in the history ended: the results screen's three outcomes. */
export type RecordOutcome = 'extracted' | 'killed' | 'mia';

/** Your totals over every raid you've played. */
export interface RecordStats {
  /** Raids played: extracted, killed or missing in action. A wipe's close isn't played. */
  raids: number;
  extracted: number;
  killed: number;
  mia: number;
  /** Seconds spent in raids, as the raids reported them; a raid closed for you has none. */
  seconds: number;
  /** PMCs killed: players outside your party and AI PMCs, as the PMC kills board counts them. */
  pmcKills: number;
  /** Kills that recorded where they hit (AI, and players since the count began), and of them to the head. */
  shotKills: number;
  headshots: number;
  /** What raids brought out new and found in raid, at what vendors pay. */
  found: number;
  /** What went in and didn't come out (lost on a death, used up, a paid exit), at what vendors pay. */
  lost: number;
  /** Raids from before values were recorded, left out of found and lost. */
  unvalued: number;
}

/** One raid in the history, newest first. */
export interface RecordRaid {
  id: string;
  /** The raid's name, or its id if the raid is gone from content. */
  map: string;
  /** When it ended (ms since 1970). */
  endedAt: number;
  outcome: RecordOutcome;
  /** Where you extracted, or what killed you. Missing for a raid the server closed. */
  detail?: string;
  seconds?: number;
  pmcKills: number;
  /** New found-in-raid value brought out; missing for raids from before it was recorded. */
  found?: number;
}

export interface RecordRaidsResponse {
  raids: RecordRaid[];
  /** Pass as `before` for the next page; missing when there are no more. */
  next?: number;
}

/** How many raids one history page sends. */
export const RECORD_PAGE = 30;
