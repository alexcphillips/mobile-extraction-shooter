# Injuries between raids, and the Recovery station (planned)

You leave a raid in the state you were in, and pay to be fit for the next one. The Recovery station is the Hangar module that makes getting better quicker and cheaper. The sessions are in [roadmap.md](roadmap.md) → Injuries between raids. Bullets marked *(user's call)* are settled; the rest are Claude's proposals until the user confirms them.

## Why it exists
- **"Leave now or push on hurt?" should have a price.** Today any extraction is a full heal, so how badly you were hurt stops mattering once you're out.
- **Meds get a steady use** outside the raid, so finding or bringing them out is worth more.
- **It mustn't become a tax.** If every raid ends in the same small bill, it's a button to press and no decision. A clean raid costs next to nothing; a badly hurt extraction cuts into the profit without wiping it out.

## What carries over
- **The whole body** *(user's call)*: HP in every zone, bleeding, broken limbs and a blacked stomach. Armor wear already carries over.
- **Only what the sim's `Health` holds** (`packages/shared/src/sim/health.ts`). Stamina, pain and timed effects reset. A new kind of injury must say whether it carries over when it's added.

| How the raid ended | Your body afterwards |
|---|---|
| Extracted | As you left |
| Died | Fully healed *(user's call)*: the gear was the price, and a bill on top hits a losing streak hardest |
| Missing in action | Fully healed *(user's call)*, as for a death: the gear is lost the same way |
| Ended as our fault | As it went in, like the gear |
| Tutorial, firing range, scav run | Unchanged: these use a healthy body of their own |

**Known and accepted:** dying on purpose resets injuries. It costs a raid and whatever you wore, and waiting is free, so it's never the better deal.

## Getting better
All three ways work from the start, with no module built, so a newcomer is never locked out of healing.

### Quick heal: meds from the stash *(user's call)*
- **One tap treats all it can**, in the raid's order: bleeding, then surgery, then HP (`EFFECT_PRIORITY` in `packages/shared/src/sim/meds.ts`). It's instant.
- **It shows what it will use before you confirm**: each med, how much of it, and what stays untreated.
- **Meds do exactly what they do in a raid**: the same uses, HP pools and bleed costs. No second set of rules.
- **It wastes the least value**: opened meds before full ones, and never a dear med where a cheap one does the job. Between equals, meds not found in raid go first, since only found ones can be listed on the market.
- **Stash only.** Worn gear and the vault are never touched, so it can't empty the kit you packed.

### Doc: cash *(user's call)*
- **One tap, fully healed**, by the `medic` vendor. The price is shown on the button.
- **The price is the meds you'd need, times a markup** *(user's call)*. It adds up:
  - **HP:** each point missing, at what a point costs from a medkit;
  - **each bleeding zone:** one use of a bandage;
  - **each broken limb or blacked stomach:** one use of a surgery kit, plus the HP to fill it afterwards.
- **Each is priced from the cheapest med for it that `medic` sells at vendor level 1**, by the share used (one use of a two-use bandage is half its price). It follows med prices when they change, with no price list of its own.
- **Expensive** *(user's call)*: the markup keeps Doc clearly dearer than the meds used, or nobody would use meds: more than twice their cost, so he never undercuts buying a whole new med for a small wound. A test checks it.
- **The panel lists what makes up the price** (HP, bleeding, breaks), so the player sees why it costs that and what a quick heal would save.
- **It charges for what's wrong now**, so quick heal first and Doc for the rest is a sensible way to pay less.
- It earns no standing with `medic`, or being shot would level up a vendor.

### Rest: free, over time
- **You recover by yourself in real time**, app closed or not. Bleeding stops first, then broken zones mend, then HP fills.
- It's there so a player with no money and no meds is never stuck. Rest is quick enough that light damage heals during a short break *(user's call)*; worse states take longer in proportion.
- **It stops when you deploy.** You go in as you are at that moment.

## Going in hurt
- **Always allowed.** Never a lockout: going in hurt is a choice.
- **Bleeding doesn't drain HP in the menu.** It waits, and starts again when the raid does.
- **The Deploy button warns you** when you're bleeding, have a broken or blacked zone, or are badly hurt (`badlyHurt`), with both heal buttons in the warning. Light damage gets no warning, or people learn to tap through it.
- **In a party**, the others see that you're hurt before they ready up, but not the details.

## Where it shows
- **On the results screen after an extraction**: your body, both buttons and what each costs. This is where most healing should happen, in one tap, without a trip to the Hangar.
- **In the lobby by the Deploy button**, only while you're hurt: a small body status that opens the same panel.
- **On the module's page in the Hangar.**
- One shared component for all three, using the raid's body picture and colors.

## The Recovery station module
- **Three levels** *(user's call)*, each needing the Power grid at its own level. A level does one thing: rest gets faster.
- **The last level is near instant, for any injury** *(user's call)*. That's the payoff for finishing the module. **Known and accepted:** a player with it hardly needs meds or Doc between raids, so injuries, and the demand for meds, matter most on the way there.
- **No Doc discount**: beside fast rest it would add little, and without it Doc keeps one markup.
- **It only ever returns you to normal**: never extra HP, slower bleeding or a head start in a raid. That keeps the Hangar's rule that it never changes your character.
- **The cost:** a veteran saves time and money, a third lasting advantage beside storage and the vault. That's acceptable because it's worth nothing inside a raid.
- Its costs follow [hangar.md](hangar.md) → Where required items come from.

## How it's built
- **The body is saved on the profile**: HP and bleeding for every zone, stored even when healthy, plus when it was saved. The profile format goes up, and the migration gives everyone a healthy body.
- **Only the server changes it**, as for quests and the Hangar. A stash save that alters it is refused. Quick heal and Doc are server requests that check the meds or money and write the body in one go.
- **Rest is worked out from the time passed**, on the server's clock, whenever the body is read. Nothing runs in the background. A station upgrade first settles the rest so far at the old speed.
- **The raid server is given the body at deployment and sends it back in its result.** It's never taken from the phone.
- **A stored HP above a zone's max is brought down to it on load**, so tuning max HP needs no migration.
- **The healing rules live in `packages/shared`**, built on `meds.ts`, so the preview on the phone and the server's answer can't differ.
- Shared code changes, so both Workers deploy together. Raids running at that moment have no body in their result: treat it as healthy.

## Risks
1. **It turns into a tax.** Measure how hurt players are when they extract before setting any price (RS-1). If nearly everyone comes out lightly hurt, make light damage cheaper to treat first, then faster to rest off.
2. **It punishes a narrow escape**, the best moment in the game. The worst state Doc can be asked to heal must cost well under what a decent raid brings out; the markup is what's tuned, not a cap, which could make Doc cheaper than the meds.
3. **Safer, slower play.** Being hurt costs more, so people may avoid fights. Watch PvP fights per raid before and after.
4. **Med prices rise**, which hits new players first. The cheapest meds stay sold at vendor level 1.

## To confirm
- **Rest times.** Claude's starting numbers:

  | Station | Light damage | Worst state |
  |---|---|---|
  | Not built | 30 min | 3 hours |
  | Level 1 | 15 min | 1 h 30 min |
  | Level 2 | 5 min | 30 min |
  | Level 3 | 10 s | 1 min |

- **Doc's markup**, after RS-1's figures. Claude's suggestion: 3 times the meds.
- **What each level costs** (the user's). Level 3 is worth a high price: it all but ends healing costs.
