# Raid spike (docs/coop.md → Durable Object spike)

Throwaway code from the 2026-12-11 spike: a Port raid in a Cloudflare Durable Object. Kept as the
starting point for the raid server and the raid benchmark sessions, not as production code.

- `prep.mjs [map]`: compiles the map (sim-only parts), bakes its nav and writes the validated content to `public/`.
- `bench.mjs [map] [secs]`: the raid in Node, as fast as it goes; tick, step and patch numbers. `SHARED=2` for one shared diff every other tick. Superseded by `scripts/raid-bench/` (C10), the benchmark to use.
- `worker.ts`, `wrangler.jsonc`: the Worker (`mes-do-spike`) and the `RaidRoom` object. `npx wrangler deploy` from this folder.
- `drive.mjs`, `diag.mjs`, `dual.mjs`: scripted players; the freeze diagnosis; the two-socket test.

Run with Node 22 from the repo root's packages (`node scripts/raid-spike/prep.mjs port`).
