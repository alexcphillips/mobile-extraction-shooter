# Market

A player market after Tarkov's flea market: players list items for money and buy each other's, between raids. It should feel like a real exchange, with searching, filtering by kind and comparing offers. It must never become the way to get loot in place of raiding, and a trade must never lose anyone money or items.

## Rules

### Who and what
- The market opens at its level (the user's call): below it, its menu tile and quick link show a lock naming the level and don't open. The server refuses listing and buying below it; browsing isn't a server check, as it gives nothing away.
- Only items found in raid can be listed, empty and unloaded: a whole stack or part of one. Quest items and money never.
- A bought item is never found in raid, so it can't be relisted. An item that comes back to its seller keeps its mark.
- The asking price is never under what a vendor pays for the item. The fee is paid when listing and isn't refunded.
- A player has a capped number of listings up at once, and each runs for a set time.

### Transactions
- Every change is one database batch (a transaction), and each statement in it is guarded, so all of them apply or none do. An item is never both in a stash and in a listing, or in neither. Money never leaves a buyer without the item arriving.
- Listing puts the item in escrow: the listing row goes in, and the item leaves the seller's profile, in the same batch.
- A purchase writes only the buyer's profile and the listing, never the seller's. The seller's money waits on the sale until they collect it. A sale must not touch a profile that's in a raid or open on another device; writing it would make that player's extract or stash save stale.
- Buying is guarded by the buyer's profile version and the listing's count left, both as read. Another buyer getting there first, or the buyer's stash changing, makes the whole batch match nothing.
- Collecting brings sale money and the items of canceled or expired listings into the seller's profile. A final check rolls the batch back unless every row it meant to mark was marked (the `batch_checks` table). Money over the profile's limit waits for a later collect; items with no room go to Mail in one message ([mail.md](mail.md)).
- A buyer never pays more than they saw: a single listing's buy is refused if its price changed, and a pooled buy (below) if its total rose.
- A wipe deletes the player's listings and uncollected sales along with the stash they came from.

### Browsing by item
- The market shows one tile per item, with its cheapest price and how many are listed, never a row per listing. Filters (a gun's rounds, a category, a search) narrow the tiles. The server groups the open listings by item, so a page of tiles is a page of items, however many listings each has. Your own listings are left out of the tiles and the pools: browsing shows what you can buy, and yours are in My listings.
- Opening a tile shows the item's page. For a stackable item, its listings are one pool: the buyer picks a count with a slider, and the total updates as it fills cheapest first, then oldest. Items whose copies differ (wear, fitted parts, contents) list their listings one by one there.
- A buyer never pays more than the total they saw. The server fills from the cheapest listings at that moment and refuses, with the new total, if it has gone up; if it has gone down, the buyer pays the lower one.
- A pooled buy is one batch across every listing it touches, each guarded by its count left. If any changed under it, nothing happens.
- Part of a stack can be listed; the rest stays in the stash, and the fee is on what's listed.
- Every item's market price comes from one server summary, worked out for all items at once and cached for minutes: the rules are in [item-details.md](item-details.md) → Market price.
- One listing screen serves every place that lists (the Sell tab, the item panel's Sell modal): the cheapest few listings by others as a small chart with the seller's price among them, how many, the price against the cheapest and the vendor's, and what the seller gets after the fee next to what a vendor would pay.

## Decisions
- **Pooled buying** *(user's call)*: listings of one stackable item are one supply, as an exchange's order book is. A partial buy leaves the rest listed, and the fee isn't refunded for what doesn't sell, a mild push to price sensibly.
- **Listing part of a stack** *(user's call)*: so a player needn't split a stack before selling some of it.
- **Tarkov's limits** *(user's call)*: found in raid only, a level gate, a listing fee and a vendor-price floor, so the market supports raiding instead of replacing it.
- **Players only, no NPC sellers** *(user's call)*: NPC listings to keep a small market stocked are a separate decision for later.
- **Sellers collect their money**, as Tarkov's money arrives in messages. Paying the seller at the moment of sale would bump their profile version under a raid or another device. The client collects whenever the market page opens, and the menu badge shows what's waiting.
- **Canceling only closes the listing**; the items come back through the same collect as an expiry does. That's one return path, and it handles a full stash.
- **Partial buys and partial listings** of a stack are allowed.
- **Search runs on the server** over item names from content, so it covers every listing, not just one page. The categories are Tarkov's broad groups, and Barter splits by the loot items' own categories.
- **No barter listings** (asking items instead of money) yet.

## Where it lives
- Code: `packages/shared/src/market.ts` (rules, limits, API types), `packages/server/src/market.ts` (routes and transactions), `packages/client/src/ui/market-page.tsx`, `packages/client/src/ui/listing-form.tsx` (the listing screen)
- Database: `packages/server/migrations/0007_market.sql`
- Tests: `packages/server/src/market.test.ts`, including races forced inside the batch

## Open questions
- NPC listings to keep a small market stocked.
- Pruning old closed listings and sales from the database.
