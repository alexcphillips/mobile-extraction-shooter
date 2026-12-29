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
- Wherever one copy is picked, listed, canceled or bought, what's fitted to it is named: two copies of a gun share a name, and a seller must not lose a sight they didn't mean to sell.

### Buy orders
- A buy order asks for a count of one item at a bid each. It's the mirror of a listing: the whole cost leaves the buyer's profile into escrow when the order is placed, with the same fee a listing pays, not refunded. Orders are capped per player and run as long as a listing.
- Any item that can be listed can be ordered, so the two sides of the market cover the same items. An order is a count at a price, so every copy it buys is alike: only a copy as good as new fills one (nothing worn or used up, nothing fitted to it or inside it), and the buyer receives the item as new. An item that doesn't stack is ordered a few at a time, as each takes its own room in the buyer's stash. Quest items and money never.
- A bid is never under what a vendor pays for the item, and never over a set multiple of it (`MARKET.bidCapRate`).
- Orders never match listings by themselves. A bid at or over the cheapest listing by someone else is refused, pointing at the listing: buying it is the better deal.
- A seller fills orders from their stash, never from worn gear, with copies found in raid. An item's orders are one pool: the seller picks a count and it fills the best bid first, then the oldest. Your own orders are left out.
- A seller never gets less than the total they saw: the server fills from the best bids at that moment and refuses, with the new total, if it has gone down.
- A fill writes only the seller's profile (items out, money in at once, no fee) and the orders, never the buyer's. It is one batch across every order it touches, each guarded by its count left; if any changed under it, nothing happens.
- What an order bought waits on its fills until the buyer collects, and is never found in raid. Canceling or expiry closes the order, and the money for what wasn't filled comes back through the same collect, each order only at the count read. Bought items the stash has no room for stay in the market, each fill whole, and the buyer collects them from their orders once there's room; they never go to Mail. Money over the profile's limit waits.
- The Wanted tab shows one tile per item with its best bid and how many are wanted. It opens on what the player's stash can fill; a search over everything also finds items nobody has ordered yet, to place the first.
- Wherever an item is listed (the listing screen), the best bid is offered beside it as a sale at once.
- A wipe deletes the player's orders and what they bought and hadn't collected.

## Decisions
- **Pooled buying** *(user's call)*: listings of one stackable item are one supply, as an exchange's order book is. A partial buy leaves the rest listed, and the fee isn't refunded for what doesn't sell, a mild push to price sensibly.
- **Listing part of a stack** *(user's call)*: so a player needn't split a stack before selling some of it.
- **Tarkov's limits** *(user's call)*: found in raid only, a level gate, a listing fee and a vendor-price floor, so the market supports raiding instead of replacing it.
- **Players only, no NPC sellers** *(user's call)*: NPC listings to keep a small market stocked are a separate decision for later.
- **Sellers collect their money**, as Tarkov's money arrives in messages. Paying the seller at the moment of sale would bump their profile version under a raid or another device. The client collects whenever the market page opens, and the menu badge shows what's waiting.
- **Canceling only closes the listing**; the items come back through the same collect as an expiry does. That's one return path, and it handles a full stash.
- **Partial buys and partial listings** of a stack are allowed.
- **Search runs on the server** over item names from content, so it covers every listing, not just one page. The categories are Tarkov's broad groups, and Loot splits by the loot items' own categories.
- **Buy orders hold the money, and the buyer collects the items** *(user's call)*: the mirror of sellers collecting their money, for the same reason. A fill must not write a buyer's profile that's in a raid or open on another device.
- **Bought items wait in the market, not in Mail** *(user's call)*: the buyer didn't choose when a fill landed, so what doesn't fit stays where the badge points until they make room.
- **No automatic matching** *(user's call)*: an order fills only when a seller chooses to, so no trade happens without one side confirming it, and listing and ordering stay single-table batches.
- **Every listable item, filled by clean copies only** *(user's call)*: ordering only some of what can be listed was confusing, and an order filled by any copy would get the most worn one anyone has.
- **One pool, best bid first** *(user's call)*: a seller can't pick whose order to fill, which keeps the price fair and makes feeding a chosen account harder.
- **A cap on the bid** *(user's call)*: an overpriced order is the most direct way to move money to another account.
- **No barter listings** (asking items instead of money) yet.

## Where it lives
- Code: `packages/shared/src/market.ts` (rules, limits, API types), `packages/server/src/market.ts` (routes and transactions), `packages/client/src/ui/market-page.tsx`, `packages/client/src/ui/listing-form.tsx` (the listing screen)
- Database: `packages/server/migrations/0007_market.sql`, `0022_market_orders.sql` (buy orders and their fills)
- Tests: `packages/server/src/market.test.ts`, including races forced inside the batch

## Open questions
- NPC listings to keep a small market stocked.
- Pruning old closed listings, sales, orders and fills from the database.
- The admin board's market pages show listings and sales only, not buy orders and fills.
- Listing prices have no cap, so an overpriced listing still moves money between accounts (roadmap MO-5).
- Placing a buy order from a quest's or a Hangar upgrade's missing items.
