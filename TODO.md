# TODO

## The round of package changes before the apps (Jay, 2026-12-30: "Yes, all three")

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Everything from it fits in one pass, so each app is only gone through once. No re-exports are left anywhere: `.claude/CLAUDE.md`, "What isn't here any more", says where each piece went.

**Where it stands (2026-12-30):** every package is on npm and both starters are on them, so the apps can start.

1. **Released:** `@rific/core` 0.6.0, `@rific/updater` 0.10.0, `@rific/skia` 0.1.0, `@rific/scanner` 0.8.0, `@rific/feedback-press` 0.16.1, `@tastic/edge-guard` 0.2.2 and `@tastic/cards` 0.6.2.
2. **Released:** `@rific/gestures` 0.2.0, `@rific/dialogs` 0.1.0 and `@tastic/input` 0.7.0.
3. **Released:** this package 0.57.0, `@tastic/wood` 0.4.0, `@tastic/profile` 0.38.0, `@tastic/achievements` 0.7.0 and `@tastic/shell` 0.50.0 (these two with Game Center, which stays off).
4. **Released:** `@tastic/sprites` 0.6.0, `@tastic/physics` 0.4.0, `@rific/toaster` 0.15.0, `@tastic/core` 0.20.0 and `@tastic/split-screen` 0.7.4.
5. **Done:** Tastic-Starter and Rific-Starter are on all of these, checked on the web only. Neither has been released (a release deploys its site), nor run on a phone with them.
6. The apps, one at a time (below).

**Move an app to all of these at once.** The packages before them import what these dropped, so half the set breaks. `Tastic-Starter/package.json` has the whole list of versions for a game, `Rific-Starter/package.json` for any other app.

**Still to do for the two new packages:** their places on Jay's sites and GitHub profile (the `site-alignment` skill), and their repos' topics. Their READMEs, and `@rific/map`'s, link to their pages in Rific-Starter, which are live once it's released; npm shows the links from each one's next release.

## Then the apps, one at a time, production first (Jay, 2026-12-30)

Jay: "one at a time, starting with production apps need to be updated, visually checked, and committed, then I'll go back through them and release them all. That's been my goal this whole time." Stages 1 to 5 are done, so it can start.

**For each app:** move it to every latest package (`npx expo install --fix`, then the rest), change the imports, do what its own TODO.md has from this audit, run its checks, look at it, and commit. Jay asked for these commits. Don't push, bump a version or run a build: he releases them all afterwards. Finish one before starting the next, and leave alone any app another session has uncommitted work in until that lands.

**What changes in the apps' imports:** 135 files across 25 projects (counted 2026-12-30), not counting Minesweeper and OttosOrchard, which stay on the versions they have until Jay picks them up.

| From `@tastic/hud` (any entry) | To |
| --- | --- |
| `ConfirmDialog`, `DialogHeader`, `DialogHeaderStyleProvider`, `DialogAccentProvider`, `DialogSurfaceProvider`, `LetteringProvider`, `OverlayCard`, `OverlayBackdrop`, `overlayStyles`, `overlayActionStyles`, `SecondaryButton`, `ScreenFrame` and their hooks and types | `@rific/dialogs`, the same names |
| `BaseStatsScreen` | `Page`, from `@rific/dialogs`. `title` is required, and the reset question's words are its own props |
| `BaseSettingsDialog` | Stays, without `presentation`. An app that isn't a game takes `SettingsPage` from `@rific/dialogs/settings` instead |
| The `SettingsLinks` type | `@rific/dialogs/settings` |
| `lazySkia`, `loadSkiaWeb`, `locateSkiaWebFile` | `@rific/skia`: ArcheryDuel, Asteroids, DragonHoard, DuelTastic, Ember-Vein, FreeRide, HexFleet, PuckTastic, SolSeed, TableTastic, TiltTastic. Swirlio (`src/hooks/loadSkiaWeb.web.ts`) and Distant Cousins (`src/components/tree/TreeHost.web.tsx`) drop their own copies |
| `UpdateToast` | `@rific/updater/toast`: Ember-Vein, FreeRide, HexFleet, HowBig, ShiftingBorders |
| `AchievementUnlockList` | `@tastic/shell`: TiltTastic |

| From `@tastic/core` | To |
| --- | --- |
| `useIsTouchPrimaryDevice` | `@rific/core`: DuelTastic, FreeRide, HexFleet, KeyTastic, Swirlio, TiltTastic. An iOS app on a Mac reads as a computer once `@tastic/input/keys` has loaded, so in a pack with keys (DuelTastic) check that it loads at launch and not with the first match |
| `useSettledLayout`, `useSettledWindowDimensions` | `@rific/core`: Asteroids, DuelTastic, Ember-Vein, HexFleet, PuckTastic |
| `@tastic/core/interface-orientation` (`edgeDip`, `tiltToScreenAxes`, `trackInterfaceOrientation`) | `@tastic/input/interface-orientation`: PuckTastic, Swirlio, TiltTastic |

**Swap each app's own copies of the five helpers for `@rific/core`'s** (its README has them; Jay confirmed them 2026-12-30). Only some of the apps' TODO.md files say so:

- `useBackButton`: AlphaTastic (7 files), AtlasTastic, CardTastic (3), Crumby (2), HexFleet.
- `clamp`: Swirlio (`src/constants/clamp.ts`), the same function. Crumby's (`Popover.tsx`) has `min` win over `max`, so look before swapping it. AlphaTastic's, AtlasTastic's, DuelTastic's and HowBig's are something narrower under the same name.
- `commaString`: AlphaTastic, CardTastic, HexFleet.
- `errorMiddleware`: Crumby, HowBig, Lumber, SlingScan.
- `isRecord`: AlphaTastic (10 files), CardTastic, DuelTastic, PuckTastic (3).

**Look at,** on the web first and then once on the shared simulator: Settings as a full page (light and dark), a confirm dialog, Stats and History, the loadout with its player pickers, a board drawn with Skia, tilt where a game has it, and the update toast where it can be shown.

**Production apps first.** The order is a suggestion: How Big? first since it's small and uses both new pieces, then the rest by what they share.

1. [ ] HowBig
2. [ ] AtlasTastic (passed review in both stores, Jay, 2026-12-30)
3. [ ] PuckTastic (with the hockey code coming home)
4. [ ] DuelTastic
5. [ ] HexFleet
6. [ ] CardTastic. Leave Game Center off: Jay put it on hold (2026-12-30, its TODO.md, "Game Center"). Its uncommitted Game Center files (`store/game-center.json`, `src/__tests__/gameCenter.test.ts` and small edits) are finished, not another session mid-change; ask Jay before committing them.
7. [ ] Swirlio (Skia loader, touch check, tilt)
8. [ ] SlingScan (`@rific/timer`)
9. [ ] Crumby (package updates only)
10. [ ] Lumber (package updates only)

**Then these two,** which aren't in production yet (Jay, 2026-12-30, though the 2026-12-24 review calls AlphaTastic released):

11. [ ] ShiftingBorders
12. [ ] AlphaTastic

**Then the rest that aren't out yet:** ArcheryDuel, Asteroids, DistantCousins, DragonHoard, Ember-Vein, Family-Globe, FreeRide, HellFleet, KeyTastic, MathTastic, PickTastic, RampantRats, Sol13, SolSeed, SpellTastic, TableTastic, TiltTastic, TurtleMaze and Utility. Not Minesweeper or OttosOrchard.

## React Native 0.88 strict types

Deferred 2026-10-16 so the focus games could ship on Expo SDK 58 the same day; this repo's own errors were fixed on 2026-10-22 (see CLAUDE.md, "Strict ref types, placement bounds and drawn swatches"). `PlayerSetupPanel`'s two, from `@tastic/profile`'s older types, went with profile 0.17.0 (the devDependency since 2026-10-22). Left, checked with `npx tsc --noEmit -p tsconfig.json --customConditions strict-check` (any condition that drops `react-native-legacy-deep-imports`):

1. **`@shopify/react-native-skia`'s own source** (`NodeHandle`, `ViewComponent`, one possibly-undefined) fails under the strict types; it's a dev dependency here, so that's Skia's to fix.
2. When the fleet drops the legacy types (see TSConfig's TODO.md), drop `react-native-legacy-deep-imports` from this repo's `tsconfig.json` too.
