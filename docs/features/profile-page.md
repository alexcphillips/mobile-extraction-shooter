# Profile page

A player's record between raids: how you've done over every raid (raids, extraction share, time in raid, PMC kills, K/D, headshot share, what you found and lost) and each raid in turn, newest first. Your own opens from your level and name on the main menu; anyone's from their row in the rankings. Like the rankings, it's only worth trusting if every number is the server's.

## Rules

### What it counts
- **Only what the server recorded**: the raids table's outcomes, results and values. Nothing the client sends is counted.
- **A raid played** is one that ended extracted, killed or missing in action. A wipe's close of an open raid isn't one, and an open raid isn't listed.
- **PMC kills** are the PMC kills board's: players outside your party plus AI PMCs ([leaderboards](leaderboards.md)). Scavs and bosses aren't PMC kills.
- **K/D** is PMC kills over deaths, a death being a raid that ended killed. Missing in action isn't a death. With no deaths it shows the kills.
- **Extraction share** is extracted over raids played: missing in action is a failure.
- **Headshot share** is over kills that recorded where they hit: AI kills always, player kills only from results that carry `playerHeads`, so older player kills are left out rather than counted as body shots.
- **Found in raid** is what a raid brought out new and found in raid, at what vendors pay (`raids.gained`): found items beyond the found items of each kind that went in. A found item taken back in comes out found again, so the gear's found worth alone (`found_out`) would count it in every raid.
- **Gear lost** is what went in and didn't come out other than as a new find: worth in less (worth out less gained), never below zero. A death's loss, used ammo and meds, and a paid exit's fee all count.
- **Raids from before values were kept** count everywhere but found and lost, and the page says how many there are. A missing value is never shown as zero.
- **Time in raid** is the seconds raids reported; a raid the server closed for you reported none.

### The page
- **Anyone's record opens from the rankings**: a tapped row opens a strip under it with a Profile button (the list row rule), and back from that profile goes to the rankings. Your own row opens your own record in full.
- **Another player's record can't be watched to tell when they play**: raids that ended in the last hour are left out of it, stats included (a raid count that rose would say they just played), and each raid shows its day, not its time. The server sends the day alone (noon UTC, read in UTC), and pages the history by raid id rather than by start time, so no exact time is sent at all.
- **The menu's level and name are one button**, styled as the menu's other buttons, with no chevron: it opens a page, not a menu. On a phone, where the name is hidden, it holds the level alone.
- **Stats on the left, the history on the right**, as two kit panels, like the rankings.
- **A history row** is the results screen's title for how the raid ended (gain for extracted, danger for a death), then where you got out, what killed you or why you went missing (a death no one caused, such as bleeding out, is shown as it is), the map, when it ended, its time and its PMC kills (left out when none); the value is what an extraction found, a dash otherwise.
- **The history comes a page at a time**, with Show more at the end of the list rather than in a foot, so a phone keeps the height for rows.

## Decisions

- **Others see stats and history by day** *(user's call)*, over stats only or everything: a history with times showed when and where someone plays, which helps someone queue into their raids on purpose.
- **One PMC kills stat, AI PMCs counted** *(user's call)*: no separate AI PMC stat, and the rankings count the same way.
- **A raid's value is its new finds, not value out less value in** *(user's call)*: extracting brings out what went in, so out less in only measures loot, and a raid's worth to the player is what it found. It's worked out on the API at the raid's end, by kind against the gear that went in, because by then the raid server has settled the items' marks and nothing says which items are new.
- **Totals are worked out from your raids when asked**, over the index on your raids, not kept in tables like the rankings': the rankings rank everyone, which one player's page doesn't, and a query can't drift from the raids it reads.

## Where it lives

- Code: `packages/shared/src/record.ts` (the contract), `packages/server/src/record.ts` (the routes and their SQL), `packages/server/src/worth.ts` (`gainedWorth`), `packages/server/src/raids.ts` (writes `gained` as a raid ends), `packages/server/migrations/0019_raid_gained.sql`, `packages/shared/src/net/raid-loop.ts` (counts `playerHeads`), `packages/client/src/ui/profile-page.tsx`, `packages/client/src/record.ts`, `packages/client/src/styles/profile.css`; the button in `packages/client/src/ui/main-menu.tsx`.
- Tests: `packages/server/src/record.test.ts` (totals, paging, a raid's value from a real end), `packages/server/src/worth.test.ts` (`gainedWorth`), `packages/server/src/leaderboards.test.ts` (AI PMCs on the board).
- Tools: the page on a made-up record at `/uikit.html?page=profile`.
