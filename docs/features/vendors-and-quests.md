# Vendors and quests

Between raids, vendors are where loot turns into gear: you sell what you brought out, buy or barter for what you'll take in, and take quests that send you back into raids with a purpose. Progress with a vendor (its level) is the main thing that opens better gear, so a player's kit grows with how much they've done for each vendor, not just how much money they have. It follows Tarkov's traders.

## Rules

**Money and selling**
- Every item has a value, in its item file. Buying costs the value (times a vendor's markup); selling pays a fixed share of it, scaled down by condition (armor durability, med uses, kit points, key uses). Armor worn to nothing still sells, for a token price (`VENDOR.wornOutPrice`), so it never sits in the stash for good. A gun sells with its attachments and loaded rounds.
- **Nothing can be bought and sold back at a profit.** A bought gun, or one given as a reward, comes empty: its own magazine, no rounds, no attachments. Selling always pays less than buying.
- Selling is done from the stash, at one price whichever vendor buys. A rig or backpack with anything in it that isn't being sold too can't be sold.
- Cash from a raid goes straight into the balance at full value.

**Income** *(user's call)*
- **Income is measured, not guessed.** `scripts/economy-report.mjs` sets what a tier 1 kit costs against what the live maps and the AI pay, and checks its targets. Run it after changing item values, loot tables or AI loadouts; `--overlay` measures a change before it's written.
- **Common loot pays its way:** a full bag of common loot (the tier 1 kit's pockets, rig and pack) sells for 30–40% of that kit, so ordinary searching goes a real way to the next kit and income doesn't come only from kills and rare finds.
- **A scav is worth 8–10 average containers.** It can't be less while any gun sells for several containers on its own.
- **Scavs carry level I guns.** Level II guns, barter-only at vendors, are rare on scavs, so killing scavs isn't the way round the barter gate.
- **A PMC is worth about two tier 1 kits, on average over its styles** (AI → PMC kits). The cheap styles pay less and the geared ones far more, as players' kits do. Value is trimmed only where the fight doesn't change (bags, headsets, spare rounds, optics): guns, armor, suppressors, grenades and meds are what make a PMC dangerous, and the AI isn't softened to cut its loot.

**Stock and levels**
- Stock is unlimited: money (or barter items) is the only limit. `fence` is the exception (below).
- Each vendor has levels I to IV per account, everyone starting at I. Each level needs both **reputation** with that vendor (from its quests) and **money spent** with it, plus the levels before. A barter counts toward spending as if bought at its price.
- Each offer unlocks at a level. Offers above yours show locked, with the level, so you can see what's coming.
- **An item's rarity sets the level it unlocks at:** common at I, uncommon at II, rare at III, epic at IV. Legendary gear is never on a vendor's list: it turns up only in `fence`'s draw. Mythic gear is loot-only. A few exceptions are set by hand in the vendor files.
- **`fence` sells from a pool, not a list.** Its pool is every item with a value except money, quest items, keys and mythic gear. Each player is shown a few of them, a draw of their own that changes on a fixed schedule, at marked-up prices.
  - **Each item of a draw sells once**, so a lucky draw can't be bought in bulk and resold on the market.
  - **Each slot draws a rarity by weight, then an item of that rarity.** A higher level with `fence` draws more slots and weights the rarer ones more; no rarity is shut out at any level.
  - **Guns and attachments count by their value, not their rarity**: they are all common by rule, and would otherwise fill every draw.
  - The server draws from the account's own number and the schedule, and sends the page that number, so both draw the same. A buy names an offer; the server refuses one that isn't in the player's draw or was already bought.

**Barters**
- An offer can cost items from the stash instead of money.
- Level I is always cash, so a broke player can always kit out. Better gear is bartered, and also sold for cash at the same level at full value; the barter stays the cheaper way. **Guns are the exception** *(user's call)*: only level I guns (the basic and scav guns) are sold for cash; every gun from level II up is barter-only.
- **A barter only asks for items a player can really find** *(user's call)*: each input turns up often enough a raid for the vendor level that asks for it, more often at the lower levels; at the top level it only has to turn up. It's counted on the live map that holds most of it, by searching alone (not bodies). An input sold for cash is exempt. The number of loot tables an item is in says little about this: a part can sit in many tables and still hardly ever be found. `scripts/loot-check.mjs` enforces it (`BARTER_FOUND`). Money, quest items and the item itself can't be inputs.
- **What a barter asks for** *(user's call)*: prefer multiples of one item over a mix (two RAM sticks rather than a RAM stick and a telescope). Prefer two kinds of item; three or four is fine; never more than four. **No filler:** every input should matter to the trade. Don't top up a valuable barter with a few cheap bits (duct tape, gear sets, screws) to get near the value; use more of a real input instead. Rare inputs can be asked for more than once. A barter's items are worth a bit less than the item, up to about its price; when loot is repriced, barters are re-fitted to match. The content test enforces the kind limit, the filler rule and the value range (`FILLER` and `BARTER_VALUE` in `packages/client/src/content.test.ts`).

**Quests**
- Each quest is given by a vendor. **The Quests page has every vendor's quests in one place** *(user's call)*, so what's under way is seen without opening each vendor; a vendor's own Quests tab shows only theirs. Both are the same cards and do the same things (accept, hand over, hand in).
- **Open quests are in the order to look at them**: ready to hand in, then under way by where the next step is (between raids, each map, any map), then new. Each card says that place and shows what's left without a tap; finished quests are folded at the end.
- **In a raid, the Quests tab leads with what can be done on this map** *(user's call)*, its own quests before those for any map; the rest follow dimmed, so nothing is missing but they don't compete.
- A quest opens once the quests it requires are done, which makes a chain per vendor, tied together across vendors early on (A vendor's quests, below). A quest can need a PMC level. Until both the level and the required quests are met, it isn't shown.
- What a quest asks is its objectives: see **Objectives** below.
- Rewards (money, items, reputation, XP) are claimed into the stash all at once, or not at all if there's no room. A reward can also take reputation from other vendors. A key can be given with fewer uses than a new one, so it isn't a way in for good. **Only `dead-drop` gives a key** *(user's call)*, the hotel command room's, for `room-service`: a key is never the pay for just going to a place. Other quests stay out of locked rooms, or make the player find the key.
- The server does all buying, selling, standing and quest progress; the client only shows it. A stash edit that changes standing is refused.

**A vendor's quests** *(planned with the user)*
- **Two strands a vendor.** The story strand goes to places and tells what the vendor is after; the trade strand can mostly be done on any map. A hard quest stops only its own chain.
- **One to four quests are open at any time, over all vendors** *(user's call)*: the vendors' strands are woven into four chains, so a quest often waits on another vendor's. The set is drawn out over more raids rather than cut. `scripts/quest-climb.mjs` fails a set where more could be open in any order of play. A new player starts with two. Two quests that ask for nearly the same thing don't sit side by side.
- **Reputation is set for four maps** *(user's call)*: Calder and Blackwater are to take a vendor to level III, the Serova lab most of the way to IV, and a fourth map to IV with quests left over. Until a map and its quests are in, the levels past them can't be reached. Each quest gives the same reputation, and every vendor asks for the same.
- **Quests to spare at each vendor level** *(user's call)*: one at level II and more at each level after, so a disliked or stuck quest doesn't block a vendor.
- **Blackwater's quests begin once a player is past the level the vendors' third story quests ask for** *(the user's call, over the plan's later band)*: each vendor's first Blackwater quest follows its third story quest, so Blackwater is where a player goes after Calder's places, not a late reward. Their spots are `scripts/blackwater-quests.mjs`'s, each on open floor: none sits behind a key.
- **Each vendor has its own theme**, so they don't all read as fetch quests: `guns-ammo-vendor` kills with conditions, `attachments-vendor` gun builds and tech, `armorer` getting out alive and scouting, `medic` the evacuation, `fence` contraband and the locked rooms.
- **How long a quest takes is worked out, not guessed**, in raids for its PMC levels, from the maps' loot and what real raids get done. `scripts/quest-climb.mjs` holds the quests to it and to the shape above, with the ones kept long on purpose. Waiting on a PMC level with nothing else open is allowed *(user's call)*.
- **A build never asks for a part its vendor level can't sell yet**, or the quest that would raise the level waits on itself.
- **A locked room's quest spot is out of reach from outside:** spots are used by distance alone, so one near the door could be done through it without the key.
- **No quest takes reputation from another vendor** for now. If losses come, add a quest to win it back.
- **Map quests need only the quests before them**, not a vendor level: spending, not quests, paces levels III and IV.

**Locked vendors** *(user's call)*
- A vendor can need quests done before it's known (`requires` in its file; `attachments-vendor` needs `guns-ammo-vendor`'s first two, both on Calder). Until then it shows as an unknown "?" vendor that says which quests it waits on; it can't be opened, and the server refuses buying from it. Selling isn't affected: it's one price from the stash.
- **Its quests stay shut by content, not code**: the content check makes every quest of a locked vendor require its locks, so quest status needs no vendor.
- So a new player's first spare magazines and sights wait on those two quests. That's accepted: the lock is short.

**PMC level**
- One XP total per account. Quests give the most XP; raids give some for kills (a real player outside your party as an AI PMC) and first searches, more for getting out, much less for a run-through.
- The PMC level gates quests, the player market and maps (raids.md), never vendors. Vendor levels go by reputation and spending alone.

## Objectives

### How a quest is judged
- **The sim records facts, shared `quests.ts` judges them.** Each player's raid keeps a quest record in the raid state: kills with their details, zones entered, quest spots used, and the exit. The server, the results screen and the raid's Quests tab all use the same judge (`raidProgress`), and a co-op guest gets its record through the state sync. Kill credit goes to the killer only, as XP does *(user's call)*.
- **A real player counts as a PMC, for quests and XP** *(user's call)*: in a PvP game the best fight in the raid has to be worth something. One in the killer's own party counts for neither.
- The raid server sends the record with the player's result, from its own sim, so the API checks only its shape and size. A phone never sends one (raids.md).
- **Steps:** objectives carry a step (1 if left out). A step opens once every objective in the steps before it is done. Steps open **between raids only**: what a raid sets up is fixed when it starts.

### Kinds
- **Raid kinds**, counted from a raid's result:
  - **Eliminate** a count of targets: enemy types or factions (any of them), or anyone.
  - **Discover** a map zone, optionally between a floor and a ceiling height, so "the mill" and "the tunnels under the mill" are the same zone at different heights *(user's call)*. Zones aren't shown on the map tab, so a quest zone is hidden by default.
  - **Investigate** a quest marker (a tap).
  - **Use** a quest marker: place, mark, interact or stash. The use button is held for the objective's time, from further off than an investigate spot (it's a place, not one thing), optionally within a time from the raid's start; an item it names is used up from the quest pouch first (a quest item), then from what the player carries (a regular item, for stashing). The overlay is the hold bar and a prompt per kind, not a minigame *(user's call)*. A marker in reach takes the use button from a container, body or switch aimed at, unless it can't be used yet (its item missing, or too late): then what's aimed at wins *(user's call)*.
  - **Extract** with a quest item: it spawns only while the quest is active, only for its holder, at one of its spots, picked each raid, and not while one is already banked. It counts only when they get out with it. The optional "find" step isn't saved.
  - **Survive**: get out of a map, optionally by given exits, optionally bringing out a found-in-raid value.
- **Between raids**, from the Quests page or the vendor's Quests tab:
  - **Hand over** items from the stash, optionally found-in-raid only.
  - **Pay** money from the balance.
  - **Gun build:** a turn-in. A gun in the stash with every named part fitted and its shown stat points within bounds is taken whole, parts and all *(user's call)*. The points are the same 0–100 the details panel shows.
  - **Vendor level:** reach a level with a vendor. It reads the level reached, so it can be done before the quest is taken.

### Conditions and modifiers
- **Conditions** narrow what counts, all of them at once (AND only). A kill can be narrowed by map, the zone the killer stood in, the weapon, parts fitted to the gun, a scope's zoom, range, the killing hit's zone, what the killer wore, body armor level, and the killer's own state. The other raid kinds can use only what was worn, armor level and the player's state, at the moment it counted.
- **"A scope" and "heavy armor" are levels read from the items, not lists** *(user's call)*: a zoom of at least so much from any fitted optic, and a body armor level of at least so much from the armor or an armored rig (helmets don't count). New scopes and armor count without editing quests. The editor offers only what a kind can use, and the content check refuses the rest.
- **"Broken limb" and "bleeding" are the player's own state**, as in Tarkov's "while suffering from" conditions *(user's call)*.
- **Modifiers** on raid objectives: *get out alive* (the raid counts only if they extract), *all in one raid* (eliminate: a raid short of the count counts nothing), and *spoiled by killing* targets (a kill of those spoils that raid's count).
- **Nothing fails for good** *(user's call)*: a spoiled or short raid only resets that raid's try. Permanent fails cause burnout.
- Without the *get out alive* modifier, a raid's progress counts even if the player dies.

### Reputation and levels
- A quest reward can take reputation from other vendors. Reputation can fall, to no lower than none, but **a level once reached stays**: the loss slows the next level *(user's call)*. Raising what levels need is the exception: a profile migration works everyone's level out again and says so in Mail *(user's call)*. The level reached is stored in the profile's standing and noted whenever standing changes.

### Quest items
- **Quest items live in the quest pouch**, apart from every grid: picked up, they go straight in, and they can't be moved out, dropped, sold or vaulted. It shows under the vault in the inventory (raid and stash), and on the raid's Quests tab with the quest each is for. A grid never holds one; the server refuses gear that has one in a grid.
- **Banked once extracted** *(user's call)*: getting out with a quest item a later objective still needs banks it, and it stays through any number of deaths until it's used. Before that it's lost on death. One nothing needs any more goes to the vendor as the raid ends.
- **Vendor-given items** *(user's call)*: a quest can hand over quest items when it's accepted, banked from the start. An objective must use each.
- **No refetching across maps** *(user's rule)*: in a chain across maps, getting the item out of the first map banks it, so dying on the second never sends you back.
- The pouch changes only through raids and the quest routes. A raid's result can't bring out more of a kind than went in, plus, if they got out, what the raid put out for them.

## Decisions

- **Unlimited stock** *(user's call)*, for simplicity and stability.
- **`fence` is a draw per player from every item, with no list of its own** *(user's call)*: a reason to look in between raids, and the only shop where top gear turns up. Keys stay out so a locked room is still a reason to raid, and mythic gear stays loot-only. Its levels widen the draw and better its odds rather than unlocking offers. One of each per draw *(user's call)*, since unlimited stock of a rare draw would pay for shop luck over raids.
  - Known cost: the page can work out a player's later draws from their number. Hiding that would mean the server keeping a secret and sending each draw.
- **One sell price for every vendor, selling from the stash** *(user's call)*, so there's no learning which vendor buys what: time between raids stays short and simple. The vendor sell price is also the lowest asking price on the player market (features/market.md).
- **Vendor levels need reputation and spending, not a player level** *(user's call)*. The PMC level came later, for gating quests only.
- **One vendor per kind of gear**, so each vendor's id says what it sells *(user's call)*: `guns-ammo-vendor` (every gun, rounds, grenades), `attachments-vendor` (attachments, stocks, extended magazines), `armorer` (armor, helmets, headsets, night vision, rigs, backpacks), `medic` (meds), `fence` is the exception: a few of anything.
- **Guns are expensive** *(user's call)*: a gun's value scales with how good it is and how rare it is in loot, so the rarer and better a gun, the steeper its price rises. The commonest guns start around 10,000. `mcx-spear` is the most expensive gun, bartered for two gold watches, military binoculars and a waterjet head.
- **Barters replace crafting** *(user's call)*. They take any mix of items, not only loot for loot, and inputs needn't match what the barter gives. The sets are themed by hand anyway: armor takes framing and fiber, electronics go to optics and headsets, guns mostly take two of one valuable item.
- **`attachments-vendor` sells only the basics at level 1** *(user's call)*: for any gun, one plain part a slot and two sights. Everything else waits for a level by its price, so a better part is something to work toward or find in a raid.
- **Barter inputs can be any category, for any vendor** *(user's call)*. **A barter is a trade, not a recipe:** you're paying the vendor in goods, not building the item at the counter. So inputs don't have to match what's being sold: a gun can take craftwork or electronics rather than gun parts, and `medic` takes electronics on purpose because they're high value.
- **Hand-overs come from the stash**, not from extracting with the item *(user's call)*, so loot you already own counts.
- **Quests to come are hidden** *(user's call)*: listing them buried the ones under way. With nothing open, the page names only the PMC level that opens the next quest, when a level is all it waits on, so a player isn't left at a dead end.
- **Vendor cards lead with the next level** *(user's call)*: each card on the hub shows what the vendor's next level still needs, rep and spending as bars with their numbers (the same bars its level opens in the shop), so progress reads without opening the vendor. Offers above the vendor's level are folded under the shop, a line a level; unfolded, each shows locked and still opens, to show what it needs. The shop's layout is in [ui.md](../ui.md) (Vendor shop).
- **Run-throughs are punished** as in Tarkov: getting out very early with little done halves XP and nothing comes out found-in-raid.
- **A lost raid brings nothing new out found-in-raid** *(user's call)*: dying or going missing strips it from everything the raid gained, the vault included, so the vault can't launder loot for found-in-raid hand-overs. An item that went in already found-in-raid keeps it. The phone settles it, and the server enforces it: after a lost raid, no more found items of a kind come out than went in.
- **A gun remembers which of its parts were found** *(user's call)*: a part off a gun looted in the raid is found, and one found, fitted and taken off again still is. A bought part never becomes found by going on a gun. Rounds out of a gun never are.

## Where it lives

- Code: `packages/shared/src/vendors.ts` (prices, levels, stock, barters, selling), `packages/shared/src/quests.ts` (quest status, steps, hand-overs, rewards, the raid judge), `packages/shared/src/sim/quest-record.ts` (the sim's quest record and hold-to-use spots), `packages/shared/src/sim/quest-pouch.ts` (the quest pouch), `packages/shared/src/xp.ts` (PMC level), `packages/shared/src/content/vendors.ts` and `packages/shared/src/content/quests.ts` (formats and content checks), `packages/server/src/vendors.ts`, `packages/server/src/quests.ts`.
- UI: `packages/client/src/ui/vendors-page.tsx`, `packages/client/src/ui/shop-shelves.ts` (offers as goods, on shelves by kind), `packages/client/src/ui/quests-page.tsx` (the page and the vendor's tab), `packages/client/src/ui/quest-groups.ts` (their order and places), `packages/client/src/ui/raid-quests.tsx`.
- Content: `content/vendors/`, `content/quests/`. Item values and rarities are in `content/items/`; the scav's kit is `content/loadouts/scav-kit.json`.
- Tools: `scripts/economy-report.mjs` (income against kit cost, bodies, barters).
- Tests: `packages/shared/src/vendors.test.ts`, `packages/shared/src/quests.test.ts`, `packages/shared/src/quest-objectives.test.ts`, `packages/client/src/content.test.ts` (barter inputs, kinds, filler and value, level I is cash).
- Tools: the quest editor (`packages/client/src/quest-editor/`; each objective's form is `objective-card.tsx`).
