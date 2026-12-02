# Archive: on hold

Maps the user has put on hold (Northpoint, d2, District), with their raids, layout, build scripts and roadmap section. **Not loaded by the game, not checked by the tools, and not to be read or used as a reference** unless the user brings one back.

To bring one back: move its files to the same paths under `content/` and `scripts/` (the scripts import `./mapkit/…` and expect to sit in `scripts/`), move its roadmap section back from `archive/docs/roadmap-on-hold.md` into `docs/roadmap.md`, then run its generator and `node scripts/map-overlaps.mjs <map>`. The overlap check now counts walls, so expect findings to fix.

Code comments that mention these maps (why an AI rule or a schema field exists) are history, not references to follow.
