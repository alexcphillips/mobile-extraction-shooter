# Customization: choosing how your character looks

Players pick their character's face, hair, skin tone and outfit colors, so their character is their own in the lobby, in a party and in a raid. It's cosmetic only: nothing chosen here changes how a body is hit, heard or seen in a fight.

## How to use this file
Like [roadmap.md](roadmap.md): each item is sized for one Claude Code session ("Do customization session LK-1 from docs/customization.md"). Tick it off, keep only what it did and decided under it, and record changed rules in [features/character-body.md](features/character-body.md). **LK-0 comes first and is pictures for the user, not code:** its picks decide what the later sessions build.

## Rules that hold already
- **Fair first** (CLAUDE.md: competitive PvP with strangers). A look never changes the skull, the joints, the layer rooms or the hit zones, so every choice is hit the same. Outfit colors are the biggest risk: a palette that matches a map's ground or walls is camouflage you chose in the menu. Every outfit must still read top apart from bottom at 15 m ([props.md](props.md) → The body), and none may be darker or closer to the maps' ground than the darkest default.
- **The server decides what's allowed.** A look is a few ids from content (a looks folder LK-1 makes); the server checks them on save, and the raid sends them to other players, never free colors from the client.
- **It's the body's budget.** A face or haircut is a variant of the body's head parts, inside the body's 2,200 triangles and the skeleton's head volume.
- **Saved profiles migrate** (CLAUDE.md): adding a look to the profile ships with its migration and a test; an old profile gets the default look.

## Sessions

- [ ] **LK-0. Examples to pick from.** Render real options on our body with the body sheet (`node scripts/body-sheet.mjs --scale 3`, one kit per row), not drawn mockups: three to five heads (face shape, brow, nose, jaw), four or five haircuts and facial hair, five skin tones, and six to eight outfit colorways, each at close range and at 15 m. Put them on one artifact page for the user to mark keep or drop. Make the variants in a scratch copy of `scripts/gen-body.mjs`, not the live body. The user's picks and any rules they set go in this file.
- [ ] **LK-1. Looks as content and in the profile.** A looks schema and folder in `content/` (heads, hair, skin tones, outfits; each with its parts or colors), the profile's `look` field with its migration and test, the server's check on save, and `net/view.ts` sending it so others see it. The default look for old profiles and new accounts.
- [ ] **LK-2. The body draws a look.** `gen-body.mjs` writes each head and haircut LK-0 kept as its own part group; `bodyGeometry` takes the look (outfit tint, head and hair parts), keyed like the gear so looks share geometry. Fit check and body sheet with every head under every helmet and visor.
- [ ] **LK-3. The character screen.** Pick a look from the lobby: the figure on its plinth turns to face you, options in rows beside it (ui.md, page anatomy), save and cancel. Phone and PC layouts (`look` skill).
- [ ] **LK-4. Party and raid.** Party members and raid players drawn in their own looks; AI keep their own outfits. Bot raids unchanged (`--compare HEAD`), since looks mustn't move anything the AI or the sim reads.

## Open questions for the user
- **Free or earned?** Everything free from the start, unlocked by level or quests, or some sold as cosmetics (roadmap.md's store notes suggest cosmetics as what can be sold). This decides whether LK-1 needs an owned-looks list.
- **Outfit freedom:** fixed colorways (safer for fairness, Claude's recommendation) or top and bottom picked separately from vetted palettes.
- **Do AI fill players (PMC bots) get random looks** so a human isn't told apart by a unique face?
