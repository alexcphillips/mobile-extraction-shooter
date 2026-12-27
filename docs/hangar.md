# The Hangar

The player's base between raids: modules you upgrade with loot for stash and vault space. **It doesn't craft** (crafting was deleted on 2026-11-17: Removed: crafting, below). Designed with the user on 2026-11-07, after Delta Force's Black Site and Tarkov's Hideout, under our own name and rules. The sessions to build it are in [roadmap.md](roadmap.md) → The Hangar.

## Why it exists
- **Every item has a use.** Without it, players learn to ignore most loot and hunt only cash and high-value gear. The Hangar turns low-tier items (bulbs, wires, tape, scrap, bolts) into upgrade milestones; vendor barters (design/quests-and-vendors.md → Barters) turn loot into gear.
- **Progress through bad runs.** Five deaths in a row still feel like progress if one early extract brought out the bolts the Power grid needed.

## Rules (the user's calls)
- **The Hangar never changes your character, only what you can own** (the planned Training room would be the one exception, if the user confirms it: More modules, below). No stats (stamina, strength and so on), and nothing from outside a raid boosts one. Only items such as future booster injectors change how you play, and those are lost like any other item. Storage and vault size are the only lasting advantages.
- **The Hangar doesn't print money.** There's no passive income module (no "Bitcoin farm").
- **Inputs can be anything, vendor stock included.**
- **Upgrades cost items, and money where a level says so.** The Secure locker's levels each cost money that rises every level, plus a barter-style mix of items (the user's call, 2026-12-11).
- **Placeholder costs:** every other module's upgrades cost one bandage until the user hand-crafts the costs.
- **A page of module cards, not a 3D space**, like the vendors page. A static low-poly diorama you tap into (modular and industrial, in the props style) can come later.
- **Upgrades are instant** (no build timer).
- **Items go in as you find them** *(user's call)*: each item of the next level's cost has a Turn in button that takes as many as the stash has, up to what's still needed. What's turned in stays towards that level, and Upgrade takes the rest from the stash. So big or rare inputs needn't sit in the stash, and every find is progress through bad runs.
- **A badge says the stash holds something to turn in** *(user's call)*: the menu's Hangar entry counts the stash's items that Turn in would take now, each item once, and each module in the Hangar's list counts its own. A level still waiting on the Power grid counts, as its items can go in already; a later level's never do. Stash tiles carry no mark for it.
- **Only the level you're working on** *(user's call)*: its costs are the only ones shown or taken. Later levels list what they unlock, never what they cost, and their items can't be turned in early.
- **Few modules** (the pillar "short and readable"), more only when something needs them. **No limit on levels** *(user's call)*: a module has as many as it needs, the Power grid included. A level needs the grid at its own level unless it says the power it needs (never less than the level before); the Secure locker uses that for a level per vault cell.

## Where required items come from
So a quest or an upgrade never stalls on one unlucky item (the user's ask, 2026-11-16; Claude's rule, the user to confirm when costs are set):
- **Every item a quest or a hangar upgrade needs is in at least 3 loot tables, on at least 2 maps, or is sold somewhere.** Check it when setting costs, and when writing quests (roadmap → Quests). Barters go by how often an item is found instead ([vendors-and-quests.md](features/vendors-and-quests.md) → Barters).
- **Rare items (loot weight about 1 or less) aren't required in quantity.** A table like `electrical` (15 items, 1–3 rolls) gives a weight-1 item in roughly 1 container in 25, so asking for two is a grind however many places hold it. Rare items speed things up or are asked for one at a time.
- **Each kind of loot has places spread by risk** on a map: one rich, contested place and smaller low-risk spots near the spawns.
- `military-circuit-board` and `ev-battery` are in only two tables each.

## The modules
| Module | What it does |
|---|---|
| **Power grid** | The spine: its level caps every other module's level. No fuel to top up. |
| **Stash** (`stash`) | Stash space, a few **rows** a level rather than whole pages (the user's call), so every level is a reachable step. The stash's + next to its page tabs opens the Hangar on this module. **Category pages aren't Stash rewards** (the user's call): they'll be quest rewards. |
| **Secure locker** | The vault, **2 wide × 1 tall at the start, one more cell a level up to 3×3** (the user's call, 2026-12-11). Its upgrades are the most expensive of every module, Hangar's only money cost. |

## Sizes (Claude's placeholders until the user balances them)
All in `PROFILE` (shared `profile.ts`). The starting stash and vault are small on purpose, and the modules grow them.
- **One tall page** *(user's call)*: the stash is a single page, ten columns wide (two 5-wide guns side by side, and it fits beside the gear on a landscape phone), that scrolls. Cases (category pages) are tabs beside it.
- **Rows by level** (`PROFILE.stashRows`, the open rows at each level): **a few rows a level, never one, in fewer than ten levels** *(user's call)*, growing towards the top. The page is as tall as its open rows. The Stash module has a level for each step (a content test checks it).
- **Stash costs** *(user's calls)*: at most four item types a level, and no item in more than one level, so each level is its own short list. Building materials first, industrial pieces at the top. Level 1 needs no power, so a new player's first upgrade can be stash space.
- **The starting stash is small on purpose**, roomy enough for a new player's kit and a few raids without upgrading, so the first cheap levels matter without the start being cramped. Every starting kit must fit it (a content test checks it).
- A profile always has exactly the pages and heights its level gives: the server grows or adds them when it loads or upgrades a profile, and refuses a save that differs.
- **Category pages (cases)** hold only their kinds and no bags, in place of Tarkov-style cases: **one case per kind** *(user's call)*, for weapons, ammo, meds, materials, documents, treasures and the like. The built ones are Guns (guns and attachments), Ammo (rounds and grenades) and Meds (meds and repair kits). Nothing unlocks them until quest rewards do.
- **Auto sort on close:** leaving the stash moves loose items from the plain pages onto their category page where there's room. With the Sort menu's **Auto sort on close** ticked (off by default, saved in the settings), it then sorts every page by type; a page that wouldn't all fit sorted stays as it was.
- **The vault grows a cell a level** (`PROFILE.vaults`). The cells not yet bought show as locked in its grid and take nothing, so the player sees what's next. The order passes through every rectangle on the way, **2×2 at 4 cells** (the user's call: never a row of 3 over 1) and 3×2 at 6, and never closes a cell it opened, so an upgrade moves nothing.

## More modules (planned; sessions in roadmap.md → More Hangar modules)
Vendors are the repeatable economy (loot becomes gear); the Hangar is for permanent unlocks (loot becomes features and space). So each module's upgrade gives something to use, and it's fine for a module to be finished.

### Firing range
Try guns without risk. Most guns are only bartered, so players would otherwise trade for one blind. A small flat map, so it doesn't need a 3D Hangar.
- **Level 1:** guns you own. **Level 2:** any gun a vendor sells. **Level 3:** any attachments on them.
- Nothing comes out, nothing is used up, and it gives no XP or quest progress.

### Scav quarters
Improves scav runs (a raid with a random free kit, on a cooldown), which are part of the game itself and built first (roadmap.md → Scav runs).
- **Upgrades shorten the wait, and possibly give your scav better gear** *(user's call)*. What each level gives is the user's to confirm.
- It mustn't become the safest way to make money.

### Training room (the user to confirm)
Perks: before a raid you pick from a few, **each a gain with a cost**, unlocked by PMC level. Levels add choices, not strength, so a veteran isn't stronger than a newcomer. **Not trainable skills:** they'd need new players weakened to leave room to grow, reward whoever is already ahead, and turn into chores.
- **Level 1:** one perk slot. **Level 2:** more perks to pick from. **Level 3:** a second slot.

### Trophy wall
Show off your best finds: a slot for each legendary or mythic item given up to it, and counters from raid results (PMC kills, boss kills, special doors opened). **Display and cosmetics only, never a perk.** The only open-ended module. No player kills until PvP exists.

## The Operations board (planned; sessions in roadmap.md → The Operations board)
A module where you spend loot on something that happens in your next raid. Barters turn loot into gear; this turns it into raids.

### Rules
- **An operation opens a fight people can choose to join, or puts the risk on whoever paid** *(user's call)*. Everything is judged as if strangers share the raid: nothing one player buys may be forced on the rest of the lobby (no fog, no changed conditions).
- **You pay in loot when you deploy**, win or lose.
- **Events at a place are started in the raid, at a set spot.** Everyone gets the same warning, anyone can take the reward, and the one who paid gets first move. Never near a spawn or an extraction, and with more than one way in, so nobody can camp the spot waiting for someone else to pay.
- **The Power grid's level unlocks operations** (Claude's suggestion; the user keeps the Power grid).

### Manhunt
You pay to have an elite PMC squad hunt you: beat them and their gear is yours.
- **Who they fight** *(user's call)*: your whole party, and nobody else. Scavs, PMCs, bosses and the squad all ignore each other. Another player is left alone unless they shoot the squad; then it fights that player.
- **No markers on screen** *(user's call)*: the game draws no symbols pointing at people. Their arrival is a distant radio call that only the hunted party hears.
- **They come at an edge, well away and out of every player's sight, after a head start** of about 6 minutes, varied so it can't be timed. At least 80 m away.
- **They know roughly where you are, never exactly** *(user's call)*: the building, not the room; outdoors, a rough area. Refreshed now and then, so moving quietly shakes them for a while.
- **Three, each with a role** *(user's call)*: the **pusher** closes in and clears rooms; the **flanker** comes from another side and waits for contact; the **watcher** hangs back with a longer-range gun over your way out. The last one alive turns cautious.
- **Waiting in a one-door room never works** *(user's call)*. They don't file through the door: the watcher and flanker take their places, the pusher grenades the room, then they go in. Grenades again if you stay. Out of grenades, the pusher and flanker enter together.
- **The pusher likes to open with a grenade** in any building or room fight *(user's call)*. It needn't be accurate, only end up in the room, thrown or bounced, and not at your feet every time. He takes cover from it, though AI can't be hurt by their own squad's grenades, or it looks like cheating.
- **When you die or get out, they walk to an edge and leave**, lootable on the way.
- **Expensive to start** *(user's call)*: their gear is rare to epic, mostly epic, so the cost is set against what their kits are worth. Guns have no rarity tiers, so theirs are picked by value. One hunt a raid.

## Removed: crafting (the user's call, 2026-11-17)
The Gun workshop, Armor bench, Trauma bay and Munitions bench are gone, with recipes and crafting (profile format 23 drops `crafts` and their levels). The reason, so it isn't proposed again in another form: **it duplicated the vendors.** Every recipe made something a vendor sold, and turning loot into gear is the job of vendor barters (design/quests-and-vendors.md → Barters). Better repair kits, stimulants and higher-level rounds come from barters or loot.

## Removed: the Intel desk (the user's call, 2026-11-11)
Its contracts, drive decryption and the Flash drive and Hard drive items are gone. The reasons, so it isn't proposed again in another form:
- **Contracts were just quests from a different menu.**
- **Decrypting drives was too shallow:** put an item in, wait, get a key or some rep.
- **Unlocking knowledge or map information goes against an even playing field.**

The Encrypted USB drive is plain loot and stays.

## Deferred
- **Bio lab and hazard zones:** wait for a map that wants them. A named zone gets a hazard (radiation, or gas in a mall); inside it a dose builds that lowers your max HP until anti-rad meds clear it; a respirator or suit (an item, not a stat) slows it; the best loot sits behind it. The bio lab would craft filters and anti-rad meds.
- **Door codes:** need a mechanic (a code learned in the profile opening a coded door) and a map with a coded door.

## Still open
- Material item names and loot tables: the user's.
- Upgrade costs: the user's, checked against "Where required items come from".
