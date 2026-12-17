# Market

A player market after Tarkov's flea market: players list items for money and buy each other's, between raids. It should feel like a real exchange, with searching, filtering by kind and comparing offers. It must never become the way to get loot in place of raiding, and a trade must never lose anyone money or items.

## Rules

### Who and what
- The market opens at its level (the user's call): below it, its menu tile and quick link show a lock naming the level and don't open. The server refuses listing and buying below it; browsing isn't a server check, as it gives nothing away.
- Only items found in raid can be listed, whole stacks, empty and unloaded. Quest items and money never.
- A bought item is never found in raid, so it can't be relisted. An item that comes back to its seller keeps its mark.
- The asking price is never under what a vendor pays for the item. The fee is paid when listing and isn't refunded.
- A player has a capped number of listings up at once, and each runs for a set time.

### Transactions
- Every change is one database batch (a transaction), and each statement in it is guarded, so all of them apply or none do. An item is never both in a stash and in a listing, or in neither. Money never leaves a buyer without the item arriving.
- Listing puts the item in escrow: the listing row goes in, and the item leaves the seller's profile, in the same batch.
- A purchase writes only the buyer's profile and the listing, never the seller's. The seller's money waits on the sale until they collect it. A sale must not touch a profile that's in a raid or open on another device; writing it would make that player's extract or stash save stale.
- Buying is guarded by the buyer's profile version and the listing's count left, both as read. Another buyer getting there first, or the buyer's stash changing, makes the whole batch match nothing.
- Collecting brings sale money and the items of canceled or expired listings into the seller's profile. A final check rolls the batch back unless every row it meant to mark was marked (the `batch_checks` table). Money over the profile's limit, and items with no room, wait for a later collect.
- A buyer pays the price they saw. The server refuses a buy whose price doesn't match the listing's.
- A wipe deletes the player's listings and uncollected sales along with the stash they came from.

## Decisions
- **Tarkov's limits** *(user's call)*: found in raid only, a level gate, a listing fee and a vendor-price floor, so the market supports raiding instead of replacing it.
- **Players only, no NPC sellers** *(user's call)*: NPC listings to keep a small market stocked are a separate decision for later.
- **Sellers collect their money**, as Tarkov's money arrives in messages. Paying the seller at the moment of sale would bump their profile version under a raid or another device. The client collects whenever the market page opens, and the menu badge shows what's waiting.
- **Canceling only closes the listing**; the items come back through the same collect as an expiry does. That's one return path, and it handles a full stash.
- **Partial buys** of a stack are allowed. Listing is whole stacks only.
- **Search runs on the server** over item names from content, so it covers every listing, not just one page. The categories are Tarkov's broad groups, and Barter splits by the loot items' own categories.
- **No barter listings** (asking items instead of money) yet.

## Where it lives
- Code: `packages/shared/src/market.ts` (rules, limits, API types), `packages/server/src/market.ts` (routes and transactions), `packages/client/src/ui/market-page.tsx`
- Database: `packages/server/migrations/0007_market.sql`
- Tests: `packages/server/src/market.test.ts`, including races forced inside the batch

## Open questions
- NPC listings to keep a small market stocked.
- Pruning old closed listings and sales from the database.
