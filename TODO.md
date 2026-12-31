# TODO

## Move the dialogs and the general Settings page to a new `@rific/dialogs` (Jay, 2026-12-30: "Yes, create it")

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. Jay: Settings started here "because all my games share a settings dialog, but it grew past that scope". How Big?, Shifting Borders, Distant Cousins and Family Globe aren't games and depend on this package for them.

**Wait for:** `@rific/scroll-view/fading`'s releases (this package's 0.56.0 and the shell's 0.50.0), and the touch check's move to `@rific/core` (its TODO.md). Jay publishes the new name first, with `jrd npm init`.

**What moves, from `src/`:**

- **To the root entry:** `ConfirmDialog`, `DialogHeader`, `DialogAccent`, `DialogSurface`, `OverlaySurface`, `overlayCard`, `SecondaryButton`, `Lettering`, `ScreenFrame`, `useCompactDialog`, with their tests.
- **`BaseStatsScreen`, renamed `Page`** (name to confirm with Jay). It's a general page already: Back, title, tabs, an optional reset. Settings is drawn in it, and How Big?'s and HexFleet's History use it. `StatSection`, `StatRow` and the achievement rows stay here.
- **`ScrollHold` goes with it, exported,** since `PopoverBody` here holds the page still while it's open. `SettingIcon` too: `SectionedDropdown` here draws it.
- **To `./settings`: `SettingsPage`** (name to confirm with Jay): Keep Awake, Sound, Music, Haptics, Appearance, About, the update check (`releasedLabel`, `useUpdateConfirmBridge`), `leading` and `children`. An entry of its own, so an app that only wants a dialog doesn't need `@rific/updater`.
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

**Release order:** `@rific/core`, `@rific/updater` and `@rific/skia-web`, then `@rific/dialogs`, then this package, `@tastic/profile`, `@tastic/shell` and `@tastic/wood`, then the starters and apps. `@rific/toaster` and `@tastic/core` drop their old copies last. Jay publishes the two new names first with `jrd npm init`.

## Delete two unused exports (Jay, 2026-12-30: yes)

From the 2026-12-30 audit of the `@rific` and `@tastic` packages. No project uses either.

- **`CornerStatusBadges`**, with its types. Its `OrientationMode` type goes too: `@tastic/core` has the one the games use.
- **`ContentGutter`**, from both entries. CardTastic has its own (`GameContentGutter`), whose comments name this one.
- Their tests and README sections go in the same change.

## React Native 0.88 strict types

Deferred 2026-10-16 so the focus games could ship on Expo SDK 58 the same day; this repo's own errors were fixed on 2026-10-22 (see CLAUDE.md, "Strict ref types, placement bounds and drawn swatches"). `PlayerSetupPanel`'s two, from `@tastic/profile`'s older types, went with profile 0.17.0 (the devDependency since 2026-10-22). Left, checked with `npx tsc --noEmit -p tsconfig.json --customConditions strict-check` (any condition that drops `react-native-legacy-deep-imports`):

1. **`@shopify/react-native-skia`'s own source** (`NodeHandle`, `ViewComponent`, one possibly-undefined) fails under the strict types; it's a dev dependency here, so that's Skia's to fix.
2. When the fleet drops the legacy types (see TSConfig's TODO.md), drop `react-native-legacy-deep-imports` from this repo's `tsconfig.json` too.
