# TODO

## Move the dialogs and the general Settings page to a new `@rific/dialogs` (Jay, 2026-12-30: "Yes, create it")

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Jay: Settings started here "because all my games share a settings dialog, but it grew past that scope". How Big?, Shifting Borders, Distant Cousins and Family Globe aren't games and depend on this package for them.

**Wait for:** `@rific/scroll-view/fading`'s releases (this package's 0.56.0 and the shell's 0.50.0), and the touch check's move to `@rific/core` (its TODO.md). Jay publishes the new name first, with `jrd npm init`.

**What moves, from `src/`:**

- **To the root entry:** `ConfirmDialog`, `DialogHeader`, `DialogAccent`, `DialogSurface`, `OverlaySurface`, `overlayCard`, `SecondaryButton`, `Lettering`, `ScreenFrame`, `useCompactDialog`, with their tests.
- **`BaseStatsScreen`, renamed `Page`** (Jay confirmed the name, 2026-12-30). It's a general page already: Back, title, tabs, an optional reset. Settings is drawn in it, and How Big?'s and HexFleet's History use it. `StatSection`, `StatRow` and the achievement rows stay here.
- **`ScrollHold` goes with it, exported,** since `PopoverBody` here holds the page still while it's open. `SettingIcon` too: `SectionedDropdown` here draws it.
- **To `./settings`: `SettingsPage`** (Jay confirmed the name, 2026-12-30): Keep Awake, Sound, Music, Haptics, Appearance, About, the update check (`releasedLabel`, `useUpdateConfirmBridge`), `leading` and `children`. An entry of its own, so an app that only wants a dialog doesn't need `@rific/updater`.
- **Only ever a page.** The dialog form (`presentation`) isn't moved. Minesweeper and OttosOrchard still use it, and stay on the version of this package they have until Jay picks them up (their TODO.md files).
- `SettingsToggle` and `SettingsSection` stay in `@rific/feedback-press`, as Jay decided. Draw the page's on/off rows with them if they look the same, so there's one copy.

**What stays here:** the games' Settings, `BaseSettingsDialog`, built on `SettingsPage`, adding Edge Guard, How to Play, Rules and Profiles. To keep today's order the page needs two places for an app's own rows: above Keep Awake (Edge Guard) and under the toggles (the other three).

**Its peers:** `@rific/auto-paper`, `@rific/core`, `@rific/feedback-press` and `@rific/scroll-view`, with `@rific/updater` optional. Never a `@tastic` package.

**What changes in the apps:** import lines, in 96 files across 23 projects (counted 2026-12-30): AlphaTastic 10, ArcheryDuel 2, AtlasTastic 3, CardTastic 12, DistantCousins 2, DragonHoard 4, DuelTastic 5, Family-Globe 7, FreeRide 2, HexFleet 9, HowBig 3, MathTastic 2, PuckTastic 4, RampantRats 1, ShiftingBorders 1, SolSeed 1, SpellTastic 2, TableTastic 4, TiltTastic 3, Tastic-Starter 5, profile 6, shell 7, wood 1. No re-exports are left here. The new package goes in Rific-Starter's list of packages.

## The rest of the same round (Jay, 2026-12-30: "Yes, all three")

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Three more things leave this package with the dialogs (above), so each app changes its hud imports once: 135 files across 25 projects in all, not counting Minesweeper and OttosOrchard, which wait until Jay picks them up.

1. **The Skia web loader, to a new `@rific/skia-web`:** `loadSkiaWeb` (both files), `locateSkiaWebFile` and `lazySkia`, with their tests and the README's "Skia on web". The `./skia` entry goes. `TriggerGaugeHost` here imports the new package. 34 files in 12 projects change: ArcheryDuel, Asteroids, DragonHoard, DuelTastic, Ember-Vein, FreeRide, HexFleet, PuckTastic, SolSeed, TableTastic, TiltTastic and Tastic-Starter. Swirlio (`src/hooks/loadSkiaWeb.web.ts`) and Distant Cousins (`src/components/tree/TreeHost.web.tsx`) drop their own copies.
2. **`UpdateToast`, to `@rific/updater/toast`** (that package's TODO.md has the plan). It's used by Ember-Vein, FreeRide, HexFleet, HowBig, ShiftingBorders and the shell. This package then has no `@rific/toaster` peer, unless something else here needs it by then.
3. **`PlayerSetupPanel` and `AchievementUnlockList`, to `@tastic/shell`** (its TODO.md has its half). They're the only two files here that import `@tastic/profile`, whose pickers import this package's popovers, so the two packages stop needing each other's releases. Drop the `@tastic/profile` peer and dev dependency. `PlayerSetupPanel` takes `LabeledDropdownOption`, which only the main entry exports: export the type from `./lobby` too, since the shell can't load the main entry (it reaches Skia).

**Release order.** Everything from the audit fits in one pass, so each app is only gone through once. Jay publishes the two new names first with `jrd npm init`.

Stage 1 is built and checked (2026-12-30), and waits for Jay to release it. `@rific/skia-web` is in `~/Developer/React-Native-Skia-Web`.

1. `@rific/core`, `@rific/updater`, `@rific/skia-web`, `@rific/scanner`, `@rific/feedback-press`, `@tastic/edge-guard` and `@tastic/cards`.
2. `@rific/gestures` (needs core), `@tastic/input` (needs core) and `@rific/dialogs`.
3. This package, then `@tastic/achievements`, `@tastic/profile`, `@tastic/shell` and `@tastic/wood`.
4. The packages that only drop something: `@rific/toaster`, `@tastic/core`, `@tastic/split-screen` (its README names what core drops), `@tastic/sprites` and `@tastic/physics`. Before the apps, or every app would need a second pass. Nothing breaks: an app stays on the versions it has until its turn.
5. Tastic-Starter and Rific-Starter (each one's TODO.md).
6. The apps, one at a time (below).

**READMEs, each in the same release as its change** (Jay, 2026-12-30: "all of the affected readmes are going to need updates"). The packages in the list above have it in their own TODO.md. These only mention something that moves, so they're easy to miss (line numbers from 2026-12-30):

- `@tastic/profile`: the dialogs (from line 184) and `PlayerSetupPanel` (333).
- `@tastic/shell`: the dialogs (from 221), the touch check (551), and the update toast and player setup (852).
- `@tastic/achievements`: `BaseStatsScreen` (9).
- `@tastic/input`: the touch check (109).
- `@tastic/split-screen`: `FakeLandscapeView` and `toRotationStyle` (38, 42, 177, 193).
- Each package's `.claude/CLAUDE.md` where it names a moved piece.
- The new packages' READMEs, and their places on Jay's sites and GitHub profile (the `site-alignment` skill).

## Then the apps, one at a time, production first (Jay, 2026-12-30)

Jay: "one at a time, starting with production apps need to be updated, visually checked, and committed, then I'll go back through them and release them all. That's been my goal this whole time." It starts once stages 1 to 4 are on npm and the starters are done.

**For each app:** move it to every latest package (`npx expo install --fix`, then the rest), change the imports, do what its own TODO.md has from this audit, run its checks, look at it, and commit. Jay asked for these commits. Don't push, bump a version or run a build: he releases them all afterwards. Finish one before starting the next, and leave alone any app another session has uncommitted work in until that lands.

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

## Say what this package is, in the README and on npm (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Both describe popovers for two players on one screen, and leave out the stats, the guide and Settings. Do it with the round above, once what's left is settled. Suggested description: "The on-screen kit for React Native games: popovers, dropdowns, option dials, seats and ready buttons, stats rows, a How to Play guide and the games' Settings, each kept to one player's side of a shared screen".

## Delete two unused exports (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. No project uses either.

- **`CornerStatusBadges`**, with its types. Its `OrientationMode` type goes too: `@tastic/core` has the one the games use.
- **`ContentGutter`**, from both entries. CardTastic has its own (`GameContentGutter`), whose comments name this one.
- Their tests and README sections go in the same change.

## React Native 0.88 strict types

Deferred 2026-10-16 so the focus games could ship on Expo SDK 58 the same day; this repo's own errors were fixed on 2026-10-22 (see CLAUDE.md, "Strict ref types, placement bounds and drawn swatches"). `PlayerSetupPanel`'s two, from `@tastic/profile`'s older types, went with profile 0.17.0 (the devDependency since 2026-10-22). Left, checked with `npx tsc --noEmit -p tsconfig.json --customConditions strict-check` (any condition that drops `react-native-legacy-deep-imports`):

1. **`@shopify/react-native-skia`'s own source** (`NodeHandle`, `ViewComponent`, one possibly-undefined) fails under the strict types; it's a dev dependency here, so that's Skia's to fix.
2. When the fleet drops the legacy types (see TSConfig's TODO.md), drop `react-native-legacy-deep-imports` from this repo's `tsconfig.json` too.
