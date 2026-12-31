# TODO

## The round of package changes before the apps (Jay, 2026-12-30: "Yes, all three")

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Everything from it fits in one pass, so each app is only gone through once. No re-exports are left anywhere: `.claude/CLAUDE.md`, "What isn't here any more", says where each piece went.

**Where it stands (2026-12-30):**

1. **Released:** `@rific/core` 0.6.0, `@rific/updater` 0.10.0, `@rific/skia` 0.1.0, `@rific/scanner` 0.8.0, `@rific/feedback-press` 0.16.1, `@tastic/edge-guard` 0.2.2 and `@tastic/cards` 0.6.2.
2. **Released:** `@rific/gestures` 0.2.0 and `@rific/dialogs` 0.1.0. **Not started:** `@tastic/input`, which waits for the Mac keyboard work that's uncommitted there and in `@tastic/core`.
3. **Released:** this package 0.57.0 and `@tastic/wood` 0.4.0. **Not started:** `@tastic/achievements`, `@tastic/profile` and `@tastic/shell`, which have other sessions' uncommitted work (Game Center, the profile owner, and the shell's own).
4. The packages that only drop something, before the apps, or every app would need a second pass. **Released:** `@tastic/sprites` 0.6.0 and `@tastic/physics` 0.4.0. **Changed and checked, not committed or released:** `@rific/toaster`, which waits for the shell to take `useUpdateErrorToast` from `@rific/updater/toast`. **Not started:** `@tastic/core`, and `@tastic/split-screen`, whose README names what core drops.
5. Tastic-Starter and Rific-Starter (each one's TODO.md).
6. The apps, one at a time (below).

**No app takes the new version of this package before the new `@tastic/profile` and `@tastic/shell` are out:** the ones on npm import what it dropped. An app stays on what it has until its turn, so nothing breaks in the meantime.

**READMEs, each in the same release as its change** (Jay, 2026-12-30: "all of the affected readmes are going to need updates"). The packages in the list above have it in their own TODO.md. These only mention something that moves, so they're easy to miss (line numbers from 2026-12-30):

- `@tastic/profile`: the dialogs (from line 184) and `PlayerSetupPanel` (333).
- `@tastic/shell`: the dialogs (from 221), the touch check (551), and the update toast and player setup (852).
- `@tastic/achievements`: `BaseStatsScreen` (9).
- `@tastic/input`: the touch check (109).
- `@tastic/split-screen`: `FakeLandscapeView` and `toRotationStyle` (38, 42, 177, 193).
- Each package's `.claude/CLAUDE.md` where it names a moved piece.
- The new packages' places on Jay's sites and GitHub profile (the `site-alignment` skill), and their repos' topics.

## Then the apps, one at a time, production first (Jay, 2026-12-30)

Jay: "one at a time, starting with production apps need to be updated, visually checked, and committed, then I'll go back through them and release them all. That's been my goal this whole time." It starts once stages 1 to 4 are on npm and the starters are done.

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
6. [ ] CardTastic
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
