# Mail

Messages from the game to the player, some carrying items or money: what a change to the game did to their profile, and what it gave back. Nothing a player owned is ever lost to a change; it either converts to something they can see, or waits in Mail until they take it.

## Rules

### Messages
- A message has a title, text and, optionally, attached items and money. A message that converts something says what it converted and into what, with the counts and amounts, so the player can check it.
- Mail is take-only: nothing can be put into it. Its parcels never expire.
- The Mail page lists messages newest first. Each message with attachments has Take, per item, and Take all. Take all takes what fits in the stash and leaves the rest in the message; taking never fails as a whole for lack of room.
- An attached item may be more than a stack (a migration's rounds): taking it puts it in a stack at a time, and what has no room stays in the message.
- Money is taken in full, up to the profile's money limit; the rest waits, as the market's does.
- A message with nothing left to take reads as done, and can be deleted. One with attachments left can't be.

### Where it lives and who holds it
- Mail is held in the profile, so a profile migration, a pure function over the saved profile, can write to it.
- Taking from Mail is a server-checked write naming the profile version it read, like claiming a quest reward, so a retry can't take twice. Refused while the gear is in a raid.

### What sends mail
- **Profile migrations** that take something away (a plain rename sends nothing): each writes one message with what it changed and what it gave back. A migration never tries to fit returned items into the stash itself: they go to Mail. That covers an item a change leaves with no valid place (grown past its spot, or its slot gone): it moves to Mail rather than failing the profile's checks.
- **Settling a loaded profile or raid result** to today's content: an item that grew past its spot, or lost its slot, goes to the stash, and when the stash has no room, to one Mail message.
- **The market's collect**: items from canceled or expired listings with no room in the stash go to Mail rather than waiting on the listing.

- **Mail built on a read is dated by the profile's last save**, a migration's included: a profile is migrated and settled on every read until the next write, and PUT compares Mail exactly, so every read must build the same messages.

### Showing it
- The top bar's Mail icon, and the main menu's Mail entry, carry a count badge in the new color for unread messages or attachments left to take (ui.md → Badge).
- The Mail page lists messages newest first; opening one reads it. Each attached item is a tile, tapped to take that one; Take all brings the items and the money. A message is deleted only once it's empty.
- Money comes only with Take all, so taking a single item never pushes the money past its limit by surprise.
- PUT /api/profile refuses any change to Mail: the client never writes it.

## Decisions
- **One place for whatever comes back** *(user's call)*: migrations would otherwise each need their own overflow rule (a bag left unrolled until emptied, rounds dropped when the stash is full).
- **Stored bags empty into Mail, not the stash** *(user's call)*: simpler than fitting their contents in, and it never leaves a bag in a half-state.
- **Held in the profile**: migrations only see the profile. The market's waiting sales stay in their own table, as a purchase must never write the seller's profile; only what its collect can't place comes to Mail.
- **Take-only, never expiring**: Mail can't become free stash room, and nothing in it is ever lost.

## Where it lives
- Rules: `packages/shared/src/mail.ts` (sendMail is what a migration calls); the `mail` field in `packages/shared/src/profile.ts`, optional, so adding it needed no migration
- Server: `packages/server/src/mail.ts` (take, read, delete); the market's collect in `packages/server/src/market.ts`
- Client: `packages/client/src/ui/mail-page.tsx`; the badge on the top bar's quick links (`ui/kit/top-bar.tsx`)

## Open questions
- Whether quest rewards, purchase restores and admin gifts go through Mail too.
