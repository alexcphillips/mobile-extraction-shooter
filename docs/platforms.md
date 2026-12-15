# Platforms: desktop (Steam) and phone apps

The game runs today as a web page: a home-screen web app on the iPhone, and a browser tab on PC. This plan turns it into installed apps: **an App Store app (iOS), a Google Play app (Android) and a Steam app (Windows, Mac, Linux and Steam Deck)**, all from the same client.

## How to use this file
Like [roadmap.md](roadmap.md): each item is sized for one Claude Code session ("Do platforms session P1 from docs/platforms.md"). Tick it off, add short notes, and record changed rules or decisions in the feature docs. **P0 comes first and is a talk with the user, not code:** its answers decide the order and the scope of every later session, so rewrite them to fit when it's done.

## Where we start
- **The client is already an app in all but packaging.** It's a static Vite bundle (three.js and React), with gamepad, rumble, a virtual cursor and pointer lock already built ([roadmap.md](roadmap.md) → PC controller). A wrapper loads the built bundle; little in the game itself has to change.
- **But it assumes it's served from our own site.** API calls are relative (`fetch('/api…')` in `packages/client/src/account.ts`), the raid sockets are built from `location.host` (`net/raid-link.ts`, `net/raid-queue.ts`), and sign-in is an HttpOnly cookie (`packages/server/src/auth.ts`). Inside an app the page isn't served from our server, so none of these work there. P1 fixes that for every platform at once.
- **The server is already authoritative** ([coop.md](coop.md)), so an installed client changes nothing about what we trust.

## Notes from planning

### Effort
Roughly three to six sessions of code for both kinds of app. P1 is shared; the iOS wrapper is about one session plus Apple's requirements; the Steam wrapper and Steamworks are two to three. The cost that isn't code is in store accounts, review rules, sign-in, and one design problem (next).

### Mouse against touch in competitive PvP (the biggest risk)
Competitive PvP with strangers is the goal (CLAUDE.md). A mouse player beats a touch player almost every time, so a Steam release puts phone players at a disadvantage in every mixed lobby. Phones and PC browsers playing together is a standing requirement ([coop.md](coop.md)), so this needs a decision in P0. The options:
1. **Queues by input** (touch / gamepad / mouse), with opt-in crossplay. The usual fix; it splits a small player base three ways, and a thin queue fills with AI.
2. **Steam as gamepad-first** (Deck-style), with mouse play in its own queue.
3. **Phone first, Steam later**, once there are enough players to fill separate queues. **Claude's recommendation:** a Steam launch with a thin player base means empty mouse queues or unfair mixed ones, and both hurt retention; the game was designed for the phone.

### Desktop and Steam
- **Electron, not Tauri.** Tauri uses the system's web view, which on Linux (and so the Steam Deck) is WebKitGTK, whose WebGL is slow and buggy. Electron ships its own Chromium, so it renders the same everywhere. Its download size doesn't matter on Steam.
- **Steamworks** through steamworks.js: the overlay, achievements and Steam sign-in (the server checks Steam's auth ticket and links it to a profile). The overlay is known to be fiddly in Electron.
- **What PC players expect** that the game lacks: key rebinding, field of view, resolution, and graphics settings above the phone budget (still within budget on the phone).
- **Cheating:** a desktop build makes reading the client's memory easy (wallhacks). The authoritative server stops most cheats, but not one that reads what the client was sent. The web build with devtools open already allows it, so this isn't new, only more likely. Turn devtools off in the shipped build, and keep sending a client only what its player could see or hear ([coop.md](coop.md)).
- **Not code:** a Steamworks account and the Steam Direct fee per game, a store page and capsule art, a review that takes a few days, and Steam Deck verification (the gamepad support counts for a lot there). A Mac build needs an Apple developer account for signing and notarization, which iOS needs anyway. Windows code signing is optional on Steam.

### Phone apps
- **iOS with Capacitor.** Its WKWebView is Safari's engine, so testing in Safari still holds. It also fixes the problems of a home-screen web app: landscape lock, storage iOS won't clear, the status bar and home indicator, and audio unlock. **The client is bundled into the app, never loaded from our URL.**
- **Apple's rules:** a full game, not a website wrapper (guideline 4.2); no links out to web pages or payments; **account deletion in the app** (5.1.1(v)); a privacy policy and privacy labels (replay recordings included); account recovery (email or Sign in with Apple), since a paid account behind a password with no reset is a support problem. **If the game offers another company's sign-in (Steam, Google), Apple requires Sign in with Apple as well** (guideline 4.8).
- **Android comes almost free** from the same Capacitor project (its web view is Chromium). A new personal Google Play account must run a closed test with a set number of testers for a set number of days before it can publish to everyone; check the current rule in P0.
- **Updates:** a bundled client means every balance or content change waits for a store review, unless content is loaded from the server with versioning. Decide which in P0, not after launch. It ties to [roadmap.md](roadmap.md) → Performance and size (PF-2 splits how content loads).

### Purchases across platforms
What's for sale is [roadmap.md](roadmap.md) → App Store and monetization (MZ-1). Each store wants its own payment: StoreKit on iOS, Google Play Billing on Android, Steam's microtransactions on Steam, and Stripe for the web if it sells at all. A purchase on one platform should count on the others, and a profile should be reachable from every platform it's signed in on.

## Sessions

- [ ] **P0. Settle the open questions with the user (a talk, no code).** Share the notes above, then ask the user to answer every open question below and to give more direction on anything else they want. Write the answers into this file (the decisions as *(user's call)*), rewrite P1 onward to fit (order, scope, dropped or new sessions), and update [coop.md](coop.md) and [roadmap.md](roadmap.md) where an answer touches them. Check the stores' current fees and rules on the web first, so the questions carry current facts. **Open questions:**
  - **Order:** phone apps first, Steam first, or both together? (Claude's recommendation: phone first, Steam later.)
  - **Mouse against touch:** which of the three options above, or another? Does the standing rule "phones and PCs alike in a party" hold for mouse players?
  - **The web version:** does it stay playable once the apps ship (and in which queue), or become the admin and editor tools only?
  - **Android:** at launch with iOS, later, or not at all?
  - **Platforms on Steam:** Windows only, or also Mac, Linux and the Steam Deck? Is Deck verification a goal?
  - **Sign-in:** which methods (email and password, Sign in with Apple, Steam, Google)? Does one profile follow the player across platforms (account linking)?
  - **Content updates:** a store release for every balance change, or content loaded from the server with versioning?
  - **Price on Steam:** free to play with the same purchases as the phone, or a paid game? And does a purchase on one platform count on the others?
  - **Accounts and money:** who holds the Apple, Google and Steam developer accounts (individual or company)? The store shows that name as the seller.
  - **PC settings:** which matter for launch (key rebinding, field of view, graphics quality, resolution, frame cap)?
  - **Steam features:** achievements, the overlay, cloud saves (not needed: profiles are on the server), Steam friends feeding the in-game friends list?
- [ ] **P1. API and sign-in outside our own origin** (every platform needs it; sooner is cheaper). An API base URL in the client in place of relative `/api` paths and `location.host` sockets; a bearer token for the apps beside the web's cookie; CORS for `capacitor://localhost` and the desktop app's origin. *Done when* the built client, opened from a file or another origin, signs in, queues and plays a raid against the dev server. **Read:** `packages/client/src/account.ts`, `net/raid-link.ts`, `net/raid-queue.ts`; `packages/server/src/auth.ts`.
- [ ] **P2. Client versions.** The client sends its version; the server refuses below a minimum, and the app says to update (with a store link per platform). Decide how many versions content and save formats stay compatible for. Profiles already migrate (CLAUDE.md), so a store client that's behind must not break a profile.
- [ ] **P3. Content updates without a store release** (only if P0 chooses it). Content loaded from the server, versioned and cached, with the bundled copy as the fallback; the client refuses content newer than it understands. Pairs with PF-2.
- [ ] **P4. The iOS app.** Capacitor with the built client bundled in; landscape lock, status bar and home indicator hidden, safe areas, audio unlock and gamepad checked in WKWebView; account deletion in the app, account recovery, Sign in with Apple if P0 adds another company's sign-in; privacy policy and labels; the Apple developer account and a TestFlight build.
- [ ] **P5. The Android app** (if P0 keeps it). The same Capacitor project; back button, immersive mode, safe areas and performance on a mid-range phone; the Play Console account and its closed test.
- [ ] **P6. The desktop app.** Electron loading the bundled client: fullscreen and window modes, pointer lock, devtools off in the shipped build, an app icon, and Windows, Mac and Linux builds as P0 picks (Mac signed and notarized). *Done when* each build plays a raid against the dev server.
- [ ] **P7. Steamworks.** steamworks.js: the overlay working in Electron, Steam sign-in checked by the server and linked to a profile, achievements if P0 wants them, and uploading builds to Steam's branches.
- [ ] **P8. PC settings.** Key rebinding, field of view, graphics quality and resolution, frame cap: whatever P0 picks. Phone defaults and budgets unchanged ([roadmap.md](roadmap.md) → Performance and size).
- [ ] **P9. Queues by input** (if P0 chooses them). Matchmaking keeps touch, gamepad and mouse apart per P0's rule, with opt-in crossplay; the raid server records each player's input, and a client can't lie about it to reach an easier queue. Lands with [coop.md](coop.md)'s matchmaking.
- [ ] **P10. Store releases.** App Store review, the Google Play production release, the Steam store page, capsule art and review, and Steam Deck verification, in P0's order. Purchases themselves are MZ-3 and MZ-4 in [roadmap.md](roadmap.md).
