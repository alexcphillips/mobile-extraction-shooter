# UI: the house style

The conventions every screen follows; the raid HUD has its own rule on top (Raid HUD below). The style is the main menu's (*user's call*): dark panels with hairline borders, one amber accent, uppercase tracked labels, flat fills. This guide is the legend; read it before building or changing a screen, and check the result with the `look` skill on phone (`--phone`) and PC.

The game's stylesheets are in [styles/](../packages/client/src/styles/): [tokens.css](../packages/client/src/styles/tokens.css) holds the values, then one file per screen, then `kit.css` for the shared pieces, all imported in cascade order by `index.css`. A new screen gets its own file and a line in `index.css`. This guide names the tokens and says what each is for. `node scripts/ui-check.mjs` lists any raw color, font size or unnamed media query outside the token block; a real exception goes in `scripts/uikit/ui-check-keep.json` with its reason.

## Rules

### Color roles
Each color has one meaning. Never use a role's color for anything else, and never mark a meaning without its color.

| Role | Token | Means | Never |
|---|---|---|---|
| accent | `--accent`, `--accent-deep`; `--accent-ink` on it | selected, or the screen's main action | money, levels, decoration |
| money | `--money` (the text color), the `$` in muted | an amount of money | amber, red |
| danger | `--danger` | loss, damage, errors, destructive confirms | prices you can't afford, "new" |
| gain | `--gain` | something gained, kept, met or ready (results, extracted, a quest to hand in) | decoration |
| new | `--new` | unseen: new offers, quests, unlocks | warnings |
| favorite | `--favorite` | an item the player starred | anything else |
| barter | `--barter` | items a barter takes in place of money | money prices |
| rarity | `RARITY_COLORS` in [levels.ts](../packages/client/src/ui/levels.ts) | an item's rarity | text, buttons, borders of non-item things |
| level | the rarity palette, by level | an armor or penetration level's number and its shields (the item panel's help tips) | anything but a level |
| vendor hue | per vendor, set as `--vendor` | that vendor's identity (a Hangar module's hue the same) | anywhere but that vendor's card and panel tint |

Neutrals, darkest first: `--well` (sunk below the page: bar tracks, the lobby floor), `--bg` (the page), `--cell-bg` and `--cell-line` (grid cells), `--panel` (a panel on a page), `--panel-glass` (a panel over the 3D scene, the main menu's), `--raised` and `--raised-hi` (buttons, chips, cards on a panel), `--line`, `--line-strong`, then text: `--dim`, `--muted`, `--text-soft` (secondary content), `--text`.

Rarity only ever fills item tiles and item pictures, so its gold and red sitting near accent and danger never collide.

### Surfaces
Flat fills and hairline borders. No hatching, no watermark letters, no glows; at most one soft tint per screen (a vendor's hue behind its panel). The angled corner (the Deploy shape) marks the one main action on a screen and appears at most once.

### Type scale
System font. Sizes in CSS pixels; the same on phone and PC unless a piece says otherwise.

| Token | Weight | Use |
|---|---|---|
| `--fs-tag` | 700 | tile labels, tags |
| `--fs-tag-tight` | 700 | a one-cell-wide inventory tile's labels on a phone's small cells |
| `--fs-label` | 800 | section heads, tab labels (uppercase) |
| `--fs-meta` | 600 | chips, meta text, secondary buttons (uppercase) |
| `--fs-body` | 700–800 | item names in cards and rows, prices; body text at normal weight |
| `--fs-title` | 800 | page title (uppercase), money in the top bar, vendor name |
| `--fs-hero` | 800 | a screen's hero numbers (the results' kills and XP, a vendor's level) |
| `--fs-display` | 800 | the results' total, the one display size outside the main menu |
| `--fs-input` | any | text fields: iOS zooms in on focus below this size |

The main menu keeps its own display sizes (nav, Deploy, the mark); no other screen uses them, and they sit on the check's keep list. Every number that updates or lines up in a column uses tabular figures.

### When to use uppercase
Uppercase, bold and tracked (0.12–0.18em) for short interface labels of one or two words: page titles and their overline, section heads, tabs, buttons, tags. Never for item names, prices, counts, body text, chips, quest or vendor text, or anything a player reads as content.

### Spacing
Steps of 2, 4, 6, 8, 12, 16. Grid gaps 1–2; page padding and the gap between panels are 8 and 6 on phone, 16 and 10 on PC.

### Breakpoints
Named by what they decide, not by width. A media query can't read a custom property, so the queries are written out where they're used, and the comment in tokens.css lists them; ui-check allows no others.
- **touch**: the phone layout and tap sizes (and its opposite, the PC side).
- **short**: a phone held sideways; trims heads and padding.
- **roomy**: more columns on PC.
- **upright**: a phone held upright, which only gets the turn-your-phone screen.

Hover-only styles and reduced motion are capability queries, not breakpoints, and are allowed anywhere. No other width breakpoints.

### Tap targets
At least 40px tall on touch for every button, tab, chip row and icon button, including the top bar. A smaller icon pads its hit area to 40. Grid tiles are exempt: their size is the inventory's.

### Money
`$` plus grouped digits: `$12,500`. Full precision wherever a player decides on a price (shops, market, barters, item details). Compact (`$168.1K`, `$1.2M`, one decimal) only in summaries too narrow for the full number. One formatter makes both: `formatMoney` in [money.ts](../packages/client/src/ui/money.ts); never write money with `toLocaleString` or a hand-made `$`. A price you can't afford is dimmed with a "short" note, never danger red.

### What's still needed
A screen that asks the player for things (a Hangar level's costs, a quest's objectives) leads with what's missing, not with help text.
- **One row per need, the missing first**, each with how many you have of how many it takes (`have / need`, tabular), then a muted "N short" or a tick in gain. Never danger red: being short isn't a loss.
- **An item needed shows its picture, and a tap opens its details** *(user's call)*, so the player can see what it is and where to find it.
- **Say what the stash holds** where it can be given now ("2 in stash", "None in stash") as text; a button appears only when there's something to give, never as a disabled label.
- **One plain line by the main action** says whether it can go ahead ("1 of 4 still missing"), and the action is disabled until it can.
- **Rules the player needs** (where items are taken from) go in one short muted line under the list, not a paragraph above it.
- **Quests:** one under way leads with its objectives and puts its pitch after them; a new one leads with the pitch. Ready to hand in is gain text, new is the NEW tag, locked is a lock tag naming the level and the quests before it.

## Page anatomy

### Top bar
Every page except the main menu and the raid: back icon button on the left; the title (uppercase, with an optional small overline such as VENDOR); then on the right the money, the player's level badge (neutral, not accent), and the quick links (Stash, Vendors, Quests, Market, Mail) as icon buttons, the current page's in accent. A hairline under it. One bar per page: nothing below it repeats the title, and a page's own tabs go in a tab bar under it, never in it.
- **One shell.** A page is a `Page`: it owns the root, the top bar, the page's notice under the bar, and Escape, which does what back does. A page never writes its own root or its own Escape handler. Escape is left alone while the player types in a field or anything is open over the page, which closes first.
- **Built once.** `TopBar` takes the page's title, overline, back and current link; the menu hands every page the rest (money, level, where the links go) as one `PageBar`, so no page wires its own.
- **Leaving by a quick link is leaving the page.** It does whatever back does on the way out (the stash sorts and saves first).
- **Quick links are tabs** *(the user's call)*: switching by one takes the current screen's place instead of adding a step, so back leaves the tabs for wherever you were before them, however many you switched through. Switching to the screen back would reach is back.
- **Inside a page, back goes up a level** (a shop goes back to the vendors, with VENDOR as its overline); from a page's top level it goes to the screen you came from, as you left it *(the user's call)*: from the market opened by a gun's Ammo button, back is the stash on the same page with that gun's panel open. Every other way between pages (the menu, an item's links) remembers where it left; going to the main menu starts afresh.
- **The stash takes the standard bar** (*user's call*), its line included: the same bar everywhere is worth the few pixels of grid it costs on a phone.
- **Settings is a modal, not a page** (*user's call*): it also opens over a raid, where there's no money or stash to link to, so it keeps the Modal anatomy. A tab per topic under its title (*user's call*), so a phone held sideways scrolls little: controls, then key bindings on a PC or the touch button layouts on a phone, the controller (shown with a pad, or on a PC to look into one that isn't seen), display and sound, account. Done (Resume over a raid) is the main action in the foot; giving up or skipping the tutorial sits apart on its left, and giving up asks first. Its choices are chips.

### Body
Panels side by side on PC; on touch the same panels, narrower, with heads no taller than 30px so the content gets the height.

### Vendor shop
What you can buy now comes first; everything else is one tap away. The page is a narrow rail of vendors and one panel, so the goods get the width.
- **The rail switches vendors** and does nothing else: marks with names on a PC, marks alone on a phone, a dot for quests ready or new.
- **One line over the panel**: the Shop and Quests tabs, then the vendor's level and what the next one still needs. Tapping the level opens who the vendor is and the progress bars; the shop itself carries neither.
- **One card per item, not per offer.** An item sold for cash and by barter is one card, its price with the barter mark beside it; the details ask which way to pay. A card's barter stays on one line, and the details list what it takes in full.
- **Goods sit on shelves by kind**, the same kinds as the chips; small shelves share a row. Sorting by price or name drops the shelves for one list.
- **Later levels are folded**, a line a level saying how many items it opens. Unfolded, they show as locked cards that still open; a search unfolds what it finds.

### Raid results
The one screen with no top bar: a bar with how the raid ended (in gain or danger), the map, where or why, and how long. Under it, the totals on the left and the items panel on the right, Continue under them; it fits a phone held sideways without the page scrolling.
- **One big number**, the found-in-raid value you came out with, at `--fs-display`; kills and XP beside each other at `--fs-hero`. Each opens its list in a Modal; a list with nothing in it has its button disabled.
- **What you brought out and what you lost are on the screen**, not behind a button: tabs in the items panel, the last fight first after a death. Lost tiles are grayed and their value is in danger.
- **No 3D character** (*user's call*): it showed nothing the player needs and costs a second scene right after a raid.

### Item details
An item's card: a modal over a scrim on the vendor pages, a column of an item's market page, or in the inventory a narrow window with no scrim, moved by its title row as a bag's window is, so the grids stay in view and usable *(the user's call)*. It opens across the middle of the screen at the inventory's top *(the user's call)*, as near center as leaves room on its right for what opens beside it, and stays where it was last put; past the screen's middle, what it opens beside it goes on its left. Prices are `Money`; gun score bars are neutral, green or red only for a part's change. On a phone held sideways the picture band is shorter so the buttons start on the first screen. Its layout and pieces are in [features/item-details.md](features/item-details.md).

### Raid HUD
The rule *(user's call)*: Tarkov's harshness, no arcade-shooter UI. The player reads a fight from the world and learns what happened afterwards (the death log, the results).
- **Never** hit markers, damage numbers, kill confirmations, player or enemy pings, or 3D overlays and markers on people, places or loot in the world. Extracts aren't drawn in the world either: the map tab and the place itself show them. Debug and admin-cheat overlays (dev stats, enemy health bars) and the tutorial's marker are outside the rule.
- **Never a round count.** The ammo readout names the round loaded for a moment when a gun comes to hand or finishes a reload, and shows the reload's progress; how full the magazine is comes only from a magazine check (features/magazine-check.md), which takes the readout's place while it shows.
- **Your body in colors, not numbers.** The HUD's body colors each zone by HP left (`--zone-*`) and shows chips in words (Bleeding, Leg broken, Stomach) and an icon per armor worn, never its condition. It fades back while you're unhurt, so a hurt body stands out. Exact HP is in the raid screen and the heal picker, where you decide what to treat.
- **What you'd know in the world stays:** where a hit came from (the red arc), the hurt flash and pain edge, stamina and breath while they matter, the raid timer, the extract countdown while you stand in one, and the prompt under the sights (what the use button would take, or a short warning).
- **Built for the frame:** HUD code writes the DOM straight (never React), only when what it shows changes, with no per-frame allocation; touch controls stay where the player's layout puts them (`layout-settings.tsx`).
- **On the tokens** like every screen, in the system font with tabular figures. Screen effects that stand in for the world (hurt and pain edges, smoke, gas mask, faceshield, night vision), controller glyph colors and the heal button's red cross are on the check's keep list. `ui-check` covers `hud/` code as well as `ui/`.

## Shared pieces
Each piece is a component in [ui/kit/](../packages/client/src/ui/kit/) with its CSS in `styles/kit.css`; build a screen from them rather than restyling its own copies. `kit.css` loads last and each of its selectors is at least as specific as the screens' blanket rules (`.raid button`, `.menu button`), so a piece looks the same on any page; keep it that way when adding one. The proving page shows every piece on real items: `npm run look -- --path /uikit.html` (add `--phone`), dev only and not in the game's build.

### Panel
Panel fill, hairline border. A head (section label left, meta right in muted with values in text), a body that scrolls, an optional foot holding its actions, the main one on the right. A tab bar (`bar`) may take the head's place.

### Tab bar
Uppercase labels; the active tab in text color with an accent underline, the rest muted. A count of new things rides on a tab as a new badge; a page with more to say there (quests ready to hand in) gives the tab its own.

### Chip row
Filters in sentence case. Active chip: accent border and text on a faint accent fill. A row that overflows scrolls sideways and shows a fade at the edge it scrolls toward.
- **On touch the chips get the toolbar's row.** A search beside them folds into an icon button that opens the field across the row (a close button puts the chips back), sort is an icon button, and toggles such as Show locked go in the sort menu. A PC keeps the field and buttons in the row.
- **One toolbar.** `Tools` is that row (search, chips, sort, one toggle), sticky over the list; a list with a search or sort uses it rather than building its own.

### Menu
A button that opens a short list over the page, such as a sort: the list on a dark cell fill with a hairline border, items as plain lines, the one picked in accent, an on/off setting ticked and set apart by a line above it. Game screens use `Menu` and `MenuItem`, never a native `<select>` (a pad's cursor can't open one; the dev editors keep theirs).
- **It closes the way a native menu does**: picking an item, a press anywhere outside it (touch, mouse or the pad cursor) or Escape. The press outside still does what it would have; Escape closes only the menu, not the page under it.
- It opens below its button, or above from a bar along a panel's bottom (`up`).

### List row
For market, quest and result lists: an optional picture first, the name, meta in muted under or beside it, the value right-aligned in tabular figures. The whole row is the tap target: no buttons inside a row, but for the one below.
- **The picture is `RowArt`**: the item on its rarity's color with its count. A row among them that isn't an item (money, a module) gets a sign on a plain cell, so the names line up.
- **One quick action** (`action`, a Hangar need's Turn in) may sit before the value when the row's tap is only for looking, such as opening an item's details. It takes its own taps; the rest of the row stays the row's.
- **A tapped row opens under it** what can be done with it (buy, list, cancel, invite), one row at a time, marked open with an accent edge; that's where its main action goes. `RowOpen` is that strip: actions on the right, a note or a lesser action on the left.
- **A closed or unusable row is dimmed**, not hidden.

### Item tile
The inventory tile (`InventoryTile`, every grid, slot and the ground use it): rarity fill and edge; the name top-left and the count bottom-right in fixed corners that never overlap; one-cell-wide tiles show the item's short name. A favorite gets a strip in the favorite color down its left edge; found in raid, a white check on a dark square in the bottom-right corner, the count moving left of it.
- **Found in raid is a check, in no color** (*user's call*): a colored corner notch was lost on rarity fills of the same hue and didn't say what it meant. The check reads on every rarity and doesn't borrow `--gain`. A stack only partly found has the check too; its item page says how many.
- **Corners never collide.** `tileText` in [kit/parts.ts](../packages/client/src/ui/kit/parts.ts) gives each tile as many whole lines of name as fit above its count and found check, and when not even one fits, stops the name short beside them; its test runs every tile size at every cell size. CSS and that function share the sizes, so change them together.
- **Names wrap, then end in …** Between words where possible; a word too long for a wide tile hyphenates or breaks.
- **One-wide tiles on a phone** (*user's call*): most short names are wider than a phone's one-cell tile, so there the labels drop to `--fs-tag-tight` and the name breaks anywhere across its two lines before the …, rather than renaming content to fit; the full name is a tap away. On a PC the tile is wide enough for the tag size.
- **Counts** are the tag size, tabular; a gun's rounds go up to `--fs-meta` only on a tile two cells each way. A gun's caliber shows under its name only where there's a second line.

### Item card
An offer or listing (`ItemCard`): the picture on its rarity in a 2:1 frame, a rarity edge under it, the name on up to two lines (amounts such as ×30 in muted) and the price at the foot, so prices line up along a row. A locked card is dimmed and gray with a lock tag, but still opens, so the player can see what it needs.

### Button
Secondary: strong line border, uppercase 12px tracked. Main action: accent fill with the angled corner, one per screen. States: pressed darkens; disabled at 40% opacity and ignores taps; busy swaps the label for a spinner and keeps the button's size.

### Confirm button
An action that spends, sells or hands something over asks first on the button itself (`ConfirmButton`): the first tap swaps the label for the question in the gain color, the second does it, and the button is busy until it lands. The question goes away by itself after a few seconds, when the button loses focus, or when what it asks changes (a new count or price), so nobody answers a stale question. Every tap-again confirm uses it; a screen never keeps its own "confirming" state. Something destructive (giving up a raid, removing a friend) asks with Cancel beside it or in a modal instead.

### Progress bar
How far along something is (`ProgressBar`): a sunk track filled from the left, square-ended. The fill says what it measures: accent for XP, the vendor's color for standing and quest progress, gain once it's met, soft for a plain amount (durability, a loot share). A share lost for good is hatched at the right end (a repaired armor's max). The screen gives the bar its width; the track, fill and colors are the kit's. A bar chart with text on its bars (a listing's price ladder) is not one.

### Notice and toast
One line from the page to the player (`Notice`): `info` in accent for what just happened or why something didn't, under the top bar; `hint` muted and small for a rule or a tip under the thing it's about; `warn` in danger for what stops the action beside it. A message that needs no answer and shouldn't move the page is a `Toast`: bottom center over the page, gone on a tap or when the page takes it down. A screen never styles its own notice paragraph.

### Quantity slider
How many of something: a range slider in the accent color with minus and plus buttons at its ends (`QuantitySlider`). Every count a player picks (split, sell, list, buy) uses it, so they all work the same.

### Number field
A typed whole number, a price or how many (`NumberField`). Every one uses it, never a bare `type="number"` input, which on a phone left a 0 in front of what was typed after emptying it. **It holds what's typed while it has focus**, empty included, and only takes the page's minimum once left; tapping in selects it, so typing replaces it. The number keypad comes up on a phone.

### Pager
A list too long for one screen that is turned a page at a time (`Pager`): Previous, the page it's on in muted, Next, kept together at the right end of the panel's foot, with any Back on the left. Every paged list uses it, never its own buttons, and it shows nothing while there's one page. A list that grows in place keeps its "Show more" button instead.

### Show more
A list that grows in place gets one button at its end (`ShowMore`): "Show 12 more items" where the list knows how many are left, "Show more" where it doesn't, busy while the rows come. It shows nothing once the list is whole.

### Segmented picker
One of a few views, picked on joined buttons (`Segmented`): a map's floors (stacked, top floor first), region or layout. The one showing is in accent. Filters that narrow a list are a chip row; a picker with pictures on it (the vendor rail) is the screen's own.

### Text field
A typed line of text, a username, a password or a code (`TextField`): the same border, fill and focus edge as a number field, in the input size so iOS doesn't zoom, taller on touch. It never capitalizes, corrects or spell-checks. A code to copy is monospace and selects itself on a tap. The screen gives it a width; every text input uses it, never a bare `<input>`.

### Badge
Two kinds. Count: a small pill in the new color with dark text (`--well`), no glow; a count of things ready to claim (quests to hand in, items the Hangar would take) is the same pill in `--gain`, and sits before the new count where both show. Tag: a small rectangle, uppercase 9–10px: NEW in the new color, a lock tag (LV II) in muted on a dark fill.

### Modal
A panel centered over a dark scrim: title as a section head, the body, actions in the foot with the main one on the right. Tapping the scrim or Escape cancels unless the modal confirms something destructive. A modal with topics takes a tab bar under its title (outside the scrolling body) and a fixed height, so changing tab doesn't make it jump.
- **One way to be over the page.** `Overlay` is the scrim, the dialog and how it closes, under every modal, overlay and drawer: a tap on the scrim closes it, and Escape closes only the topmost one, before the page under it hears the key. Nothing builds its own scrim or Escape handler.
- **A modal that only shows something** (an item's Details) has no foot and a close button in its head.
- **A drawer** (the lobby's modes and party) is an overlay against one edge, full height, under a lighter scrim.
- **A box with its own layout** (the Sell modal's picture beside its choices) keeps it, on `Overlay` directly.

### Empty and locked states
Empty: one muted line in the panel body saying what will fill it. Locked: the thing shown dimmed and grayscale with a lock tag naming the requirement ("Opens at level 3"), never hidden; quests are the exception (*user's call*), left out until they open. A locked list or panel puts its lock tag in the panel head and dims the list, so the tag never covers a row; a locked card carries its own.
