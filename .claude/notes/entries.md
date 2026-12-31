# The light entries: chrome and lobby

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

On 2026-12-30 the dialogs, the Skia loader (with the `./skia` entry), the update toast and the player setup panel left this package: `.claude/CLAUDE.md` says where each went and what each entry holds now.

### The chrome subpath - `@tastic/hud/chrome` (2026-10-14)

`src/chrome/index.ts` re-exports the fleet's shared chrome from the existing files in `src/`:
`BaseSettingsDialog`, `ConfirmDialog`, `UpdateDialog` (`UpdateToast` since 2026-12-29), `ScreenFrame` (`RotatedFrame` until 0.34), `BaseStatsScreen`, `StatSection`,
`StatRow`, `AchievementRow`, `LOCKED_BADGE_COLOR`, `AchievementCatalogSection`, `ActivityStatSection`,
`CornerActionButtons`, `ContentGutter`, `StaggeredWord`, `getStaggeredWordDuration`, `OverlayCard`,
`OverlayBackdrop`, `useOverlayCardColors`, `SecondaryButton`, `DialogHeader`, `useCompactDialog`, `isCompactDialogHeight`, `COMPACT_DIALOG_HEIGHT`, `overlayStyles`,
`overlayActionStyles`, `MONO_FONT`, `useWellColors` and `WELL_SHADOW`, plus (since 0.23.0) the popover
pieces `PopoverBody`, `PressAwayOverlay`, `usePopoverHost` (with its `PopoverHost` type) and `useAutoAlign`
(with `AlignResult`, `PopoverAlign` and `PopoverVerticalAlign`; `PopoverRotation` too until 0.34), and `InlineColorPicker`
with `getInlineColorPickerContentSize`, all with their props types. Built like `./guide`: its own
tsup entry (`dist/chrome/index.*`), and `react-native` and `browser` both point at the source entry.

**The popover pieces are there for `@tastic/profile` (2026-10-17).** Its `ProfilePicker`, `OptionPicker`,
`PickerMenu` and `ProfilesManager` import `PopoverBody`, `PopoverHost`, `PopoverRotation` (gone in 0.34), `useAutoAlign`,
`usePopoverHost`, `InlineColorPicker`, `getInlineColorPickerContentSize` and `ConfirmDialog` from hud. From
the main entry that pulled Skia and `@tastic/split-screen` into any app using `ProfilePicker` or
`ProfilesScreen`, so Hangman couldn't. `@tastic/profile` 0.16 imports them from `./chrome` instead and needs
hud 0.23.0 or later for these. `PressAwayOverlay` (which profile doesn't import) came along as the press-away half of the same pattern.
`useZoneClampedAlign`
(split-screen), `SectionedDropdown` (`TriggerGaugeHost`, so Skia) and `PlayerSetupPanel` (`@tastic/profile`)
stay main-entry only.

**Why it exists:** Hangman is moving onto the fleet's settings dialog, confirm and update dialogs, stats
screen and corner buttons, but importing anything from the main barrel would make it install
`@tastic/profile`, `@tastic/split-screen` and Skia (the barrel also re-exports `PlayerSetupPanel`,
`AchievementUnlockList`, `useZoneClampedAlign` and `TriggerGaugeHost`/`loadSkiaWeb`). Hangman already has
`@tastic/core` and `@rific/updater`, so unlike `./guide` this entry may use those two.

**The import boundary is load-bearing, and it's a graph, not a folder.** These modules sit in `src/` beside
barrel-only ones, so `src/__tests__/chromeImports.test.ts` walks the relative-import graph from
`src/chrome/index.ts` (static imports and re-exports, bare imports, dynamic `import()`, `require()`). Every
package it reaches must be `react`, `react-native`, `react-native-paper`, `react-native-reanimated`,
`react-native-safe-area-context`, `@rific/auto-paper`, `@rific/core` (since 2026-10-17, for the Keep
Awake row), `@rific/feedback-press`, `@rific/updater` or `@tastic/core`, plus `@tastic/achievements` as `import type` only. It also fails if the walk reaches
`src/index.ts` or `AchievementUnlockList.tsx` (it renders `@tastic/profile`'s `ProfileChip`), or a module
with a `.web` twin (one source target serves both platforms; the retired `./skia-gate` needed a second
`browser` target because its entry file itself had a `.web` twin. Metro does resolve a twin further down,
as `./skia` and the main barrel's `loadSkiaWeb` show, but chrome has none). Checked 2026-10-14 by planting `import '@tastic/profile'` in
`StatRow.tsx`, a value import of `@tastic/achievements`, and a dynamic Skia import: each one failed it. So
before adding an import to any shared file this entry reaches, check it against that list.

**`@tastic/achievements` is type-only, but a consumer still needs it installed** (until 2026-12-30, see the
next paragraph). Nothing loads it at runtime.
But `@infinitetoken/tsconfig`'s `/react-native` and `/expo` presets set `customConditions: ["react-native"]`,
so a fleet app's tsc resolves `@tastic/hud/chrome` to this package's raw source and type-checks
`AchievementCatalogSection`'s type import too.

**Not even a type import of `@tastic/achievements` since 2026-12-30.** Jay noticed that HowBig, which isn't a
game, had it in devDependencies. Taking it out of a copy gave exactly one type error, on that import, and
ShiftingBorders, DistantCousins and ChatterBox (which gets here through `@tastic/profile`) had it for the same
reason. It mattered then because the package was about to ship native iOS code (Game Center), and Expo links
native code from devDependencies too, so those apps' next builds would have had GameKit. So
`AchievementCatalogSection` writes its row type out for itself, as `ActivityStatSection` always did, and
`chromeImports.test.ts` holds a type import to the same list as any other. `AchievementCatalogSection.test.tsx`
types its rows as the package's own `AchievementCatalogRow`, so `npm run typecheck` fails if the two shapes
stop fitting.

### The lobby subpath - `@tastic/hud/lobby` (2026-10-29)

`src/lobby/index.ts` re-exports a two-seat loadout's pieces from the existing files in `src/`:
`PlayerSetupPanel` (with `PlayerSetupPanelProps` and its three popover-id helpers), `ReadyButton`,
`SharedActionBand`, `useZoneClampedAlign` and the `MenuOption` type. Built like `./chrome`: its own tsup
entry (`dist/lobby/index.*`), and `react-native` and `browser` both point at the source entry.

**Why it exists:** `@tastic/shell` is one barrel, and every pack on it loads the shell's loadout
(`LoadoutScreen`, `SeatTwoPanel`), which imported these five names from the main entry. The main entry
reaches Skia (`TriggerGaugeHost`, `loadSkiaWeb`), and Solitaire dropped Skia on 2026-10-18: putting it back
is a native module (a new build) and a CanvasKit `.wasm` on the web. So the shell imports them from here
(step 2 of Solitaire's move onto the shell, its `TODO.md`), and a pack with no Skia (CardTastic) can install
it. No pack's own imports change.

**`MenuOption` moved to `menuOption.ts`.** It was declared in `SectionedDropdown.tsx`, which imports
`TriggerGaugeHost`. A type-only re-export is usually erased, but the boundary test follows type-only
relative edges too (a bundler that kept one would load the file), so the type has a module of its own and
`SectionedDropdown.tsx` re-exports it. `SectionedDropdown` and `ControlSchemePicker` stay main-entry only.

**The boundary is a graph, like chrome's.** `src/__tests__/lobbyImports.test.ts` walks the relative-import
graph from `src/lobby/index.ts` (the chrome test's walk). Every package it reaches must be `react`,
`react-native`, `react-native-paper`, `react-native-reanimated`, `react-native-safe-area-context`,
`@rific/auto-paper`, `@rific/feedback-press`, `@tastic/core`, `@tastic/profile` or `@tastic/split-screen`;
it fails if the walk reaches `index.ts`, `SectionedDropdown.tsx`, either `TriggerGauge` file or a Skia
loader, or a module with a `.web` twin. It also reads the installed `@tastic/profile` and
`@tastic/split-screen` sources (the devDependencies, what an app's Metro and tsc read) and fails if either
imports Skia or the bare `@tastic/hud`, since a release of either that did would undo the entry. Checked
2026-10-29 by planting `import '../SectionedDropdown'` in the entry: four cases failed.
