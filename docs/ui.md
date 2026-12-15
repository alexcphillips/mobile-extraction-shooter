# UI: the house style

The conventions every screen outside the raid follows. The style is the main menu's (*user's call*): dark panels with hairline borders, one amber accent, uppercase tracked labels, flat fills. This guide is the legend; read it before building or changing a screen, and check the result with the `look` skill on phone (`--phone`) and PC.

Until the tokens exist (roadmap UI-2), the values below are the spec. After that the token block in [style.css](../packages/client/src/style.css) is the source and this guide only names the tokens.

## Rules

### Color roles
Each color has one meaning. Never use a role's color for anything else, and never mark a meaning without its color.

| Role | Value | Means | Never |
|---|---|---|---|
| accent | `#e3a33a`, ink `#1d1404` | selected, or the screen's main action | money, levels, decoration |
| money | text color, the `$` in muted | an amount of money | amber, red |
| danger | `#e5533f` | loss, damage, errors, destructive confirms | prices you can't afford, "new" |
| gain | `#6fbf5a` | something gained or kept (results, extracted) | decoration |
| new | `#4fb8d6` | unseen: new offers, quests, unlocks | warnings |
| rarity | `RARITY_COLORS` in [levels.ts](../packages/client/src/ui/levels.ts) | an item's rarity | text, buttons, borders of non-item things |
| vendor hue | per vendor | that vendor's identity | anywhere but that vendor's card and panel tint |

Neutrals: background `#0f1417`, panel `rgb(14 18 21 / 0.86)`, line `#2b353d`, strong line `#3a4650`, text `#e8edf1`, muted `#8d99a3`, dim `#5d6872`, grid cell `#10151a`.

Rarity only ever fills item tiles and item pictures, so its gold and red sitting near accent and danger never collide.

### Surfaces
Flat fills and hairline borders. No hatching, no watermark letters, no glows; at most one soft tint per screen (a vendor's hue behind its panel). The angled corner (the Deploy shape) marks the one main action on a screen and appears at most once.

### Type scale
System font. Sizes in CSS pixels; the same on phone and PC unless a piece says otherwise.

| Size | Weight | Use |
|---|---|---|
| 10 | 700 | tile labels, tags |
| 11 | 800 | section heads, tab labels (uppercase) |
| 12 | 600 | chips, meta text, secondary buttons (uppercase) |
| 13 | 700–800 | item names in cards and rows, prices |
| 16 | 800 | page title (uppercase), money in the top bar, vendor name |
| 20 | 800 | a screen's one hero number (results total) |

The main menu keeps its own display sizes (nav, Deploy, the mark); no other screen uses them. Every number that updates or lines up in a column uses tabular figures.

### When to use uppercase
Uppercase, bold and tracked (0.12–0.18em) for short interface labels of one or two words: page titles and their overline, section heads, tabs, buttons, tags. Never for item names, prices, counts, body text, chips, quest or vendor text, or anything a player reads as content.

### Spacing
Steps of 2, 4, 6, 8, 12, 16. Grid gaps 1–2; page padding and the gap between panels are 8 and 6 on phone, 16 and 10 on PC.

### Breakpoints
Named by what they decide, not by width:
- **touch**: `not ((hover: hover) and (pointer: fine))`, the phone layout and tap sizes.
- **short**: `(max-height: 500px)`, a phone held sideways; trims heads and padding.
- **roomy**: `(min-width: 1280px) and (min-height: 720px)`, more columns on PC.

Upright phones only get the turn-your-phone screen. No other width breakpoints.

### Tap targets
At least 40px tall on touch for every button, tab, chip row and icon button, including the top bar. A smaller icon pads its hit area to 40. Grid tiles are exempt: their size is the inventory's.

### Money
`$` plus grouped digits: `$12,500`. Full precision wherever a player decides on a price (shops, market, barters, item details). Compact (`$168.1K`, `$1.2M`, one decimal) only in summaries too narrow for the full number. One formatter in the client makes both. A price you can't afford is dimmed with a "short" note, never danger red.

## Page anatomy

### Top bar
Every page except the main menu and the raid: back icon button on the left; the title (uppercase, with an optional small overline such as VENDOR); then on the right the money, the player's level badge (neutral, not accent), and the quick links (Stash, Vendors, Market) as icon buttons, the current page's in accent. A hairline under it. One bar per page: nothing below it repeats the title.

### Body
Panels side by side on PC; on touch the same panels, narrower, with heads no taller than 30px so the content gets the height.

## Shared pieces

### Panel
Panel fill, hairline border. A head (section label left, meta right in muted with values in text), a body that scrolls, an optional foot holding its actions, the main one on the right.

### Tab bar
Uppercase labels; the active tab in text color with an accent underline, the rest muted. A count of new things rides on a tab as a new badge.

### Chip row
Filters in sentence case. Active chip: accent border and text on a faint accent fill. A row that overflows scrolls sideways and shows a fade at the edge it scrolls toward.

### List row
For market, quest and result lists: name left, meta in muted under or beside it, the value right-aligned in tabular figures. The whole row is the tap target.

### Item tile
The inventory tile: rarity fill and edge; the name top-left and the count bottom-right in fixed corners that never overlap; one-cell-wide tiles show the item's short name. A favorite gets an accent strip on its left edge.

### Item card
An offer or listing: the picture on its rarity, a rarity edge under it, the name (amounts such as ×30 in muted) and the price below.

### Button
Secondary: strong line border, uppercase 12px tracked. Main action: accent fill with the angled corner, one per screen. States: pressed darkens; disabled at 40% opacity and ignores taps; busy swaps the label for a spinner and keeps the button's size.

### Badge
Two kinds. Count: a small pill in the new color. Tag: a small rectangle, uppercase 9–10px: NEW in the new color, a lock tag (LV II) in muted on a dark fill.

### Modal
A panel centered over a dark scrim: title as a section head, the body, actions in the foot with the main one on the right. Tapping the scrim cancels unless the modal confirms something destructive.

### Empty and locked states
Empty: one muted line in the panel body saying what will fill it. Locked: the thing shown dimmed and grayscale with a lock tag naming the requirement ("Opens at level 3"), never hidden.
