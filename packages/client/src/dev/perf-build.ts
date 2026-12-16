/**
 * A perf build (vite build --mode perf, scripts/perf-report.mjs --build): a production build
 * that keeps the play-test page and the report's hooks, measured as a player's build runs
 * (PF-3). Never deployed; a normal build leaves everything behind this out.
 */
export const PERF_BUILD = import.meta.env.MODE === 'perf';

/** Dev tools a perf build keeps too: the play-test page, the report's hooks. */
export const DEV_OR_PERF = import.meta.env.DEV || PERF_BUILD;
