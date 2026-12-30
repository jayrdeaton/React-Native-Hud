# How to Play: the guide entry

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

### The guide subpath - `@tastic/hud/guide` (2026-09-19)

A paged, skippable "how to play" flow (`src/guide/`): `HowToPlayDialog` (controlled card), `GuideProvider` +
`useGuide()` + `useAutoShowGuide()` (context, once-per-session auto-show), `createGuideSlice` (the persisted
"seen version" flag), `createReturningPlayerMigrate` (see below), and the shared illustrations `SwipeHint` (finger or
`pointer='mouse'`), `DirectionKeysHint` (inverted T, or `axis='vertical'`), `SeatDiagram` and `SeatDevicesHint`. Built exactly like `./skia`
and for the same reason - a standalone tsup entry (`src/guide/index.ts` → `dist/guide/index.*`; esbuild keeps
an entry's path relative to the common `src/` root) reachable without touching the barrel, so it carries none
of the barrel's peer-dependency surface. `BaseSettingsDialog` also gained an optional `onShowHowToPlay` (a
"How to Play" row in the toggle group, hidden when omitted; press calls `onDismiss()` first, then the
callback, so the two overlays never stack).

**Jay's calls on the look (2026-09-24), don't drift from them:** Title Case titles and labels (the fleet
convention: "Quit Match?", "Lock Orientation"; the row is "How to Play"), one-word buttons, and the exact
ConfirmDialog action row. That row now lives in `overlayCard.ts` as `overlayActionStyles` (moved out of
ConfirmDialog, which uses it too) so the two can't diverge: outlined secondary left, contained primary
right, 128 minimum each. Skip and Back share the secondary slot (three full-size buttons don't fit), so
Skip shows on the first card only; Android back skips from anywhere. The last card's button is `Ready`.
The guide's first version used text-mode Skip/Back, the only text buttons in the fleet.

**Uniform by construction (Jay, 2026-09-24: "I want all of them to be uniform. Only their content should be
different. The uniform component should be upstream.").** A game supplies its `steps` (title, body, art) and
the environment (seen version, rotation) and nothing else: there is deliberately no prop for button labels,
the Settings row label, layout, or colors beyond the app's own theme. `finishLabel` (GuideProvider /
HowToPlayDialog) and `howToPlayLabel` (BaseSettingsDialog) existed briefly and were removed for exactly this
reason. Don't add per-app knobs back; a change to the look is a change here, for every game at once.

**The pager syncs from `onScroll`, not just `onMomentumScrollEnd` (2026-09-24).** react-native-web never fires
the momentum events (its ScrollViewBase only emits onScroll), so on web a swipe or trackpad scroll moved the
cards while the dots and Skip/Back/Next/Ready stayed on the old page (Jay spotted it in Solitaire). The index
now follows whichever page is more than half in view. A Next/Back tap records its target page in a ref and
ignores intermediate offsets until the animation arrives (otherwise the dots flicker back to the page being
left); native's momentum-end event clears a target an interrupted animation never reached.

**Why it's here and not in `@tastic/core` or a new package:** `@tastic/core` is the base layer the headless
packages (`input`, `physics`) peer on and has no UI peers today; dialogs need paper, reanimated, auto-paper and
feedback-press. This package is already the shared-dialog home and 6 of the 7 games depend on it. The one app
without it, Hangman (no Skia, no `@tastic/profile`, no `@tastic/split-screen`; it has had `@tastic/core` for
its Expo config plugin since 2026-10-08), is exactly why hud's light subpaths must stay light.

**The import boundary is load-bearing.** Nothing under `src/guide/` may import `@tastic/core`,
`@tastic/profile`, `@tastic/split-screen`, `@tastic/achievements`, `@rific/updater`, Skia, or the main barrel.
Those six are `optional` in `peerDependenciesMeta` (that's what lets a light app install hud without them), and
`src/__tests__/guideImports.test.ts` asserts the source-level boundary - the unit tests above it mock every
peer and would never catch a regression here; it would surface as a broken Hangman bundle. The one borrowed
module, `src/overlayCard.ts`, imports only `react-native` (also asserted). The guide also borrows
`src/OverlaySurface.tsx` (2026-10-15), which may import only `react`, `react-native`, `@rific/auto-paper`
and `./overlayCard` (asserted the same way), and `src/Lettering.tsx` (2026-11-25), which may import only
`react` and `react-native`. Because it can't import
`@tastic/core`, its rotation was `GuideRotation` (a structural copy of core's `ViewRotation`) with the card
building its own `rotate` transform; both went on 2026-11-17, and the card no longer turns.

**Size the card against the SWAPPED window when it's quarter-turned (2026-09-24).** (Superseded 2026-11-17: the
OS turns the window now, so `getGuideCardSize(windowWidth, windowHeight)` sizes against it as is, up to 360
wide, and the 520 turned width is gone. Kept for the history.) The first version took a
pre-rotated `style` from the caller and sized the card from the raw window width. But the fleet's rotation is
fake (the OS window stays portrait), so a sideways card's on-screen width is its layout HEIGHT, which has to
fit the window's short edge. The Solitaire review measured about 378pt of card against a 360pt Android phone.
`getGuideCardSize(windowWidth, windowHeight, rotation)` now swaps the axes for +/-90, lets a turned card go
up to 520 wide (shorter lines, fewer of them), caps its height, and shrinks the art box to 88 under 480pt of
usable height. Each page is also its own vertical ScrollView inside a shrinkable pager, so anything that
still doesn't fit scrolls instead of clipping. Not yet checked on a real device held sideways.

Gotchas worth knowing:
- **`GuideAction` must be a `type` alias, not an `interface`.** redux's `UnknownAction` has a string index
  signature and only an object-literal type alias is implicitly assignable to one; as an interface,
  `configureStore` rejects the reducer at the *consuming app's* typecheck (found in LightCycles, invisible in
  this repo). Pinned by a compile-time assertion in `guideSlice.test.ts`.
- **`createGuideSlice` alone does NOT grandfather players whose last shipped build had no root store.**
  Found 2026-09-24: LightCycles, AirHockey, BoxHockey and Pong all got their redux-persist root store
  after their last shipped update, so their current players rehydrate with no payload, exactly like a fresh
  install. `createReturningPlayerMigrate(AsyncStorage, legacyKeys)` goes in the persistConfig's `migrate`:
  no root store + any key the shipped build wrote = rehydrate with an empty payload, which the slice
  grandfathers. Race-free because redux-persist runs `migrate` before REHYDRATE and before PersistGate
  renders anything. Pong's rollout agent found the mechanism; it was promoted here so every app shares it.
  Take `legacyKeys` from the last shipped commit's source (`git log -G otaVersion -- src/constants/release.ts`),
  not today's: Pong's shipped build really did write `airhockey.*` keys (a copy-paste leftover in its
  `Feedback.tsx`/`Theme.tsx` constants). Verify every key against actual writes, not comments:
  AirHockey's `useGameStats.tsx` carried a comment claiming it wrote `boxhockey.achievements`, but
  `@tastic/achievements` builds the key from the namespace, so it wrote `airhockey.achievements`.
- **`createGuideSlice` tells a fresh install from an existing player.** Fresh install: `REHYDRATE` payload is
  `undefined` (redux-persist's `getStoredState` finds nothing). Existing player: a payload object with no
  `[mountKey]` entry, stamped with `currentVersion` so an OTA update never shows them the guide. A REHYDRATE
  for a *different* persist key (`action.key !== persistKey`) is ignored, or a nested persisted reducer's
  substate would look like "an existing player". Verified against real redux-persist in LightCycles.
- **The pager syncs its index from `onScroll` with a target-page guard** (see "The pager syncs from `onScroll`"
  above): `onMomentumScrollEnd` alone never fires on web. Page width is
  computed up front from `useWindowDimensions()` (card `maxWidth` 360, minus gutters/padding) because the
  ScrollView snaps to multiples of it. `raw window width` is right only while the dialog mounts at the app
  root, outside any rotated view.
- **`GuideProvider`'s default context is a no-op, not a throw**, so an app's own tests rendering Settings or
  Home without a provider don't break - at the cost that a missing provider fails silently (a dead row).
- **Jest mocks:** the `react-native` mock's `ScrollView` is still a plain `jest.fn` (InlineColorPicker's test
  reads `ScrollView.mock.calls`) but now attaches a `scrollTo` imperative handle via the React 19 `ref`-as-prop;
  it also gained `BackHandler`. The reanimated mock gained `useReducedMotion`, `withRepeat`, `withSequence`.
  Import the `mock*` helpers from `../__mocks__/react-native`, not `'react-native'`, so TypeScript sees them.
- **Never `yalc push` from this repo.** It publishes and then updates *every* project registered in yalc's
  store for this package (`~/.yalc/installations.json`), rewriting their `package.json` to `file:.yalc/...`.
  Use `yalc publish` here and `yalc link @tastic/hud` (no `package.json` change) in the one app you're testing.

## How to Play card titles in the title lettering (2026-11-25)

**Undone 2026-12-21, in 0.50.0** (Jay, on AtlasTastic's cards in Fraunces: "I thought we decided that the custom fonts would be the titles, like How to Play... Whereas the actual text meant to be easy to read would stay the default?"): `HowToPlayDialog` no longer reads the lettering, so a card's title and body are in Paper's font and only the dialog's title takes the game's. The smaller title on a short screen stays. It undoes his ask for PuckTastic below ("every title"). **Decided for every pack** (Jay, the same day: "Yes, every pack"): PuckTastic's, DuelTastic's and AlphaTastic's cards (AlphaTastic shows hud's cards over its boards now, `src/components/HowToPlay.tsx`) go back to Paper's font once they take 0.50.0, as AtlasTastic's do. Each pack's CLAUDE.md says so. AtlasTastic is the first on it. `./guide` still exports `LetteringProvider`, which nothing in the guide reads now. Tested in `HowToPlayDialog.test.tsx` ("keeps the cards in Paper's font under a game's title lettering"). What follows is how it was.

From PuckTastic: Jay asked for the pack's title font (its wordmark's monospace) on every title. Through `@tastic/shell`'s `titleStyle` the dialog's own "How to Play" header was already in it (`DialogHeaderStyleProvider`), but each card's title ("Shoot the Puck") stayed in Paper's font, since `HowToPlayDialog` drew it without the lettering.

- **`HowToPlayDialog`** reads `useLettering().title` and lays it over the step title's own type: `[styles.title, lettering, { color: fg }]`. The lettering's font, weight, case and spacing win over `headlineSmall` bold (PuckTastic's monospace keeps the bold, DuelTastic's Orbitron and AlphaTastic's sketch set `fontWeight: 'normal'`). The card's text color is laid last, so a color in a lettering never reaches the card, as the standard header's accent wins over one in its `titleStyle` (`BaseStatsScreen` lays its lettering after its color, over a screen, not a card). The body stays in Paper's font. Without the provider nothing changes.
- **`./guide` exports `LetteringProvider`, `useLettering` and the `Lettering` type**, beside `DialogHeaderStyleProvider`, so an app using only the guide can letter its card titles too. Under Metro every entry resolves to the same `src/Lettering.tsx`, so the shell's provider (from `./chrome`) reaches the guide's cards; a consumer of the built CJS bundles could get a separate copy per entry, as with the header's context.
- **The import boundary:** `../Lettering` joins the guide's allowed relatives, and `guideImports.test.ts` asserts `Lettering.tsx` imports only `react` and `react-native`.
- **Who changes:** every app whose `LetteringProvider` has a `title` and that shows hud's cards. PuckTastic and DuelTastic (both through the shell's `titleStyle`). AlphaTastic sets one too but its games are all `GuidelessGameDefinition` with no pack guide, so it shows no cards today. HexFleet (a quiet header's `titleStyle`, no `LetteringProvider`), CardTastic and DragonHoard (no `titleStyle`) are unchanged.
- **Fit, measured** (headless Chrome with each pack's own font files, 24pt, at page widths 264, 279, 306 and 312, the pages of a 360, 375, 402 and 440pt phone): wider faces wrap more titles to two lines. In Paper's font (SF Pro bold) a few of the fleet's longest wrapped on the narrowest phones; in PuckTastic's Menlo bold, about 21 characters fit a 402pt phone's page, so "Flip for the First Shot", "Tap Together, Then Swipe", "First to 5 Points Wins" (22) and longer, and "Two Players, One Phone" wrap on every phone; DuelTastic's Orbitron is about as wide; AlphaTastic's capitals spaced 1 are the widest (on the narrowest page even "Move Your Paddle" wraps). On a phone held upright the card just grows 32pt (the pager takes its tallest page). At the compact height (a 402pt-tall window) a page already fit exactly with a one-line title, so a page whose title wraps scrolled 32pt with its body below the fold, until the compact title below. Native phones in PuckTastic and DuelTastic are portrait-locked, so that's a phone's browser held sideways or a short desktop window.
- **Seen** in PuckTastic's web build with this package packed and installed there with `npm install --no-save` (put back to the published 0.37.0 after): Box Hockey's and Breaker's cards in the monospace, bold, the body still Roboto; at 402x874 "First to 5 Points Wins" and "Two Players, One Phone" on two lines with the card 32pt taller; at 874x402 those two pages scrolling 32pt (the body's first line cut at the fold). No console errors. Not on a device.
- **Smaller on a short screen** (Jay, the same day, after seeing it scroll): when `compact`, the card title is 20pt on a 26pt line (`styles.titleCompact`, laid before the lettering, as the header lays its compact size before its `titleStyle`), down from headlineSmall's 24 on 32, which is also the compact header's own size. Measured at a 312pt page (a compact window's, 360 wide): at 20 every PuckTastic and DuelTastic title fits on one line in its pack's font, "Two Players, One Computer" and "Tap Together, Then Swipe" included; at 22 (titleLarge) four of them still wrapped. AlphaTastic's spaced capitals need 18 for most of those and 16 for "Two Players, One Computer"; it shows no cards today. A one-line page is now 170pt of the 176 a 402pt-tall window gives it. Upright and on an iPad (not compact) the title is 24 as before. Seen in PuckTastic's web build at 874x402 (the tarball again, put back after): all four of Breaker's titles on one line at 20pt, no page scrolling; at 402x874 still 24pt. No console errors.
- **Tests:** `HowToPlayDialog.test.tsx` ("each card's title in the game's title lettering": every card's title lettered with AlphaTastic's capitals and spacing, the card's color kept over the lettering's, the body untouched; unchanged without the provider; and "draws the card titles smaller on a phone held sideways": 20 on 26 at 874x402 under a lettering, no size of its own upright). Each fails without its change. Unreleased.
