# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# `@tastic/hud`

The shared UI of the Tastic games: popovers and option dials that open in place, the ready button, the stats rows, the How to Play guide, and the games' Settings. Two people can use it at once on one device, because nothing one player opens blocks the other's half.

On npm, public. `@tastic/split-screen` lays out the two halves and turns player 2's. `@tastic/shell` builds most games' screens from this kit. `@tastic/profile` draws the seat pickers and imports its popover pieces from here.

**What isn't here any more** (the audit of the `@rific` and `@tastic` packages, 2026-12-30: other kinds of apps were installing this for its dialogs). Nothing is re-exported, so an app imports each from its new home:

| Moved | To |
| --- | --- |
| The dialogs, their looks (header, surface, accent, lettering), `ScreenFrame`, `SettingIcon`, `useHoldScroll`, the general Settings page, and `BaseStatsScreen`, as `Page` | `@rific/dialogs` |
| `loadSkiaWeb`, `lazySkia`, `locateSkiaWebFile` and the `./skia` entry | `@rific/skia` |
| `UpdateToast` | `@rific/updater/toast` |
| `PlayerSetupPanel`, `AchievementUnlockList` | `@tastic/shell` |
| `ContentGutter`, `CornerStatusBadges` | Deleted: nothing used them |

Anything an app that isn't a game would want goes in one of those, not here.

## How these notes work

- **This file is the rules as they stand.** The README documents the components and their props. The reasons, measurements and history are in `.claude/notes/`, one file per topic, and each section below names its own. Read the one you need before you change that part.
- **Keep it short.** When a rule changes, rewrite it here. Put the story (what Jay said, what was measured, what was tried) in the notes file, dated. Don't add a dated section here for each change.
- **When two notes disagree, the later date wins.** Many old entries say "unreleased": everything up to 0.54.0 is out.
- The notes keep the history of what moved out too: its rules are in the new package's own CLAUDE.md now.
- The index at the end lists every section title this file used to have. Code comments and other repos cite those titles.

## Commands

```bash
npm run lint      # ESLint, with Prettier
npm run fix       # fix lint and format
npm run typecheck # tsc --noEmit
npm test          # Jest, with coverage
npm run build     # dist/ through tsup
npm run verify    # lint, test, typecheck and build: what CI and `preversion` run
```

Run `npm run lint` before finishing any task.

## Release

Notes: `notes/package-and-releases.md`.

- Jay releases, with `npm run release:patch`, `release:minor` or `release:major`. Never run `npm version` or edit the version. The `v*` tag starts the shared publish workflow, which publishes to npm.
- **Order:** a package this one needs is released first. Then raise its dev range, and its peer floor if the source uses something new in it, and run `npm install`.
- **Minor or patch:** a new or removed export, prop or option is a minor. A fix every game should pick up with `npm update` is a patch.
- A change to the public API updates `README.md` in the same change.

### Local development

- Try an unreleased change in an app with yalc: `npm run build && yalc publish` here, then `yalc link @tastic/hud` in the one app. **Never `yalc push`:** it rewrites `package.json` in every project registered in yalc's store. Never a packed tarball or `npm link`.
- **Build before every publish.** An app's Metro reads `src/`, so the app can look right while its tests and typecheck read an old `dist/`.

## Architecture

Notes: `notes/architecture-and-tests.md`, `notes/entries.md`.

Each component is one file in `src/`, named after it. Beyond those:

| Path | |
| --- | --- |
| `index.ts` | The main entry. |
| `chrome/`, `guide/`, `lobby/` | The light entries. `guide/` has its own components, and the other two only re-export. |
| `useAutoAlign.ts` | Where every popover opens: `placePopover` decides, `usePlacement` measures. `useZoneClampedAlign.ts` adds the player's half. |
| `BaseSettingsDialog.tsx` | A game's rows, in `@rific/dialogs`' `SettingsPage`. |
| `wellSurface.ts`, `WellBackground.tsx` | The raised cards on a screen. |
| `dialMetrics.ts` | The dials' sizes, exported so a control beside them can match. |
| `menuOption.ts` | The `MenuOption` type alone, so `./lobby` can export it without reaching Skia. |

### Entries

| Entry | For | May import |
| --- | --- | --- |
| `.` | An app with every peer | Anything |
| `./chrome` | Settings, stats and popovers, with no Skia or split-screen | `react`, `react-native`, Paper, Reanimated, safe-area-context, auto-paper, `@rific/core`, `@rific/dialogs` with its `/settings` (which needs updater), feedback-press. Never achievements, not even as a type. |
| `./guide` | How to Play alone | `react`, `react-native`, Paper, Reanimated, auto-paper, `@rific/dialogs`, feedback-press |
| `./lobby` | A loadout with no Skia | `react`, `react-native`, Paper, safe-area-context, auto-paper, `@rific/dialogs`, feedback-press, split-screen |

- **The boundaries are tested.** `chromeImports`, `guideImports` and `lobbyImports` walk each entry's real imports. The unit tests mock every peer, so without these a slip would only show as an app that won't bundle. CardTastic and AlphaTastic have no Skia.
- `./lobby` leaves out `SectionedDropdown`, which reaches Skia through its gauge.
- **An entry file can't have a `.web` twin.** Metro doesn't pick a platform file for a path in `exports`, only for the relative imports under it.
- Each entry needs a line in `tsup.config.cjs` and one in `package.json`'s `exports`. Never write two imports of one file that differ only by case.

### Public API and peers

- `src/index.ts` and the three entries' own `index.ts` are the list. A new component for a game without Skia goes in `./chrome` or `./lobby` too.
- `TriggerGauge` is never exported, only its props type. Exporting it would load Skia for everyone who imports the main entry. `TriggerGaugeHost` is the one way to draw it.
- Nothing is bundled. Split-screen, updater, Skia and `@rific/skia` are optional peers, so a light app can leave them out. The rest are required. `@tastic/achievements` is a dev dependency only, for the one test that checks its rows still fit `AchievementCatalogSection`.
- A floor goes up only for something the source uses, and the README's table goes up with it. `.npmrc` sets `legacy-peer-deps`, so npm installs no peers by itself.

## Skia

- **Only the dials' gauge draws with it** (`TriggerGauge`). `TriggerGaugeHost` loads that through `@rific/skia`'s `lazySkia`, on native too, because the main entry reaches it and every app's tests would otherwise load Skia. How an app loads a Skia component of its own is in that package's README. The history is in `notes/skia.md`.

## Popovers

Notes: `notes/popovers.md`.

- **Popovers are drawn in place, never in a Portal,** so they turn with player 2's half.
- **One `usePopoverHost` for each person setting things up.** Menus on one host close each other. Two people's hosts leave each other alone.
- **Where a menu opens is decided in one place** (`placePopover`): below if all of it fits, then above, then beside its trigger, then whichever of above and below has more room, scrolling. Don't add a second rule in a component.
  - It stays 12pt inside the safe area, then inside a `PopoverBoundsProvider`'s view, then inside the player's half. Wrap a scroll view that holds popovers in that provider, or it cuts them off.
  - `beside` is opt-in, for a caller that draws `side` and `sideOffset`. Only `SectionedDropdown` asks.
  - `measureInWindow` gives where a trigger is drawn, turns included. For a turned half the trigger and limits are mirrored, not the answer.
  - A menu may cover the shared band up to its middle (`sharedMidY`), so it never meets one from the other side.
  - Only the seat menus narrow (`minWidth`, `heightAt`). Two side by side still overlap in a window under 360 wide. Jay accepted that: don't reopen it.
- **`PopoverBody`:**
  - No percentage insets. In a wrapping row React Native measures them against the whole row.
  - What it hangs off is 1pt thick, never 0. iOS keeps everything inside a view with no size from VoiceOver.
  - A scroller inside needs one definite width, never a least and a most, or the menu slides sideways (Jay: never).
  - The caret stays past the box's rounded corner.
  - The box keeps presses on its own background.
  - Keep it hidden until `measured`, or it jumps.
- **A press away closes a menu** through `PressAwayOverlay`, an early sibling behind the real controls. With two people, every zone's overlay stays mounted while any wider host is open. The README has the wiring.
- An open menu's row, and the panel round it, need a raised `zIndex` to paint over what comes after them.
- **Every control in a menu has a role, a name and a state.** A trigger is a button named with its pick, with `aria-expanded`. A row that's one of a set is a radio in a `radiogroup`, a multi-select one a checkbox, both with `aria-checked`. Use the `aria-*` props, not `accessibilityState`: react-native-web drops that, and React Native reads both. `@tastic/profile`'s pickers do the same.
- **Types:** use `ViewInstance` for a ref to a View, and keep the written return type on `useAutoAlign`. After a change there, look in `dist/` for a bare `RefObject<View`.

## A game's options

Notes: `notes/option-dials.md`.

- **One `SectionedDropdown` is drawn two ways,** by `compact` or the `OptionGroup` round it: a full-width list for one person, round dials when people share the screen (Jay). A game describes its settings once.
- **One row for each dial, never split by section** (Jay). A row leads with its dial's own face, so the list teaches the dials.
- An option that is only on or off is a toggle row, as on the Settings sheet. No switches (Jay).
- An open menu is headed by its `title`, which defaults to `accessibilityLabel`. `null` hides it. Use `staticIcon` when another dial in the row has the same option icons.
- A setting that doesn't apply just now is `disabled` in its place, not taken away.
- `OptionActions` is Randomize and Reset. `SharedActionBand` has its own for the band between two players.
- `ControlSchemePicker` draws nothing on a touch screen (`useIsTouchPrimaryDevice`): a phone or tablet, natively or in its browser. It does draw in the iOS app on a Mac.
- **A game's own look:** `MenuSurfaceProvider` for every menu, `DialFaceProvider` for the dials. Without them the arcade look stays exactly as it is: black or white with a border (Jay). `useMenuLook` is the one place a menu's look is worked out, profile's pickers included.

## Dialogs

Their rules are in `@rific/dialogs`' `.claude/CLAUDE.md`, and their history in `notes/dialogs.md`. What's left here:

- **`useQuitConfirmation(hasProgress, onConfirmedBack)`:** `hasProgress` stays a function, read when back is pressed. A plain value makes a loop with the game's own pause. The hook draws no dialog.
- The How to Play card is made of that package's pieces. A Portal is drawn outside the accent's provider, so the card reads the accent itself and hands it to its header with `accentHeaderProps`.

## Settings

Notes: `notes/settings.md`. The shared rows and how the page is mounted are `@rific/dialogs`' (its CLAUDE.md, "Settings").

- **`BaseSettingsDialog` is that page with a game's rows,** the same in every game. It's a page only: the card form went with the move. A game adds its own sections as `children`, or first as `leading`. Don't add a prop that restyles or renames a shared row.
- **Edge Guard** goes over Keep Awake, on iOS and Android, when the app passes both its props. On Android the app also spreads `edgeGuardScreenOptions` from `@tastic/edge-guard` over its play screen.
- **The rows that lead elsewhere** (How to Play, Rules, Profiles) call `onDismiss()` first, so two overlays never stack.
- **`rowsBefore` and `rowsAfter` are false with nothing to show,** never an empty fragment: the page draws the group, and the GENERAL label over it, for anything it's handed.

## How to Play

Notes: `notes/guide.md`.

- **Uniform by construction** (Jay: "Only their content should be different"). A game gives its `steps` and nothing else. No props for button labels, layout or colors.
- Skip shows on the first card only, then Back. The last button is Ready. Android back skips.
- A game's title lettering goes on the dialog's own title only. The cards stay in Paper's font, to be easy to read, in every pack (Jay).
- The pager follows `onScroll`, because the web sends no momentum events. A tapped page is held as a target until the scroll gets there.
- `useAutoShowGuide` belongs on Home and nowhere else.
- **`GuideAction` stays a `type`.** As an interface, an app's store won't type-check, and nothing here would show it.
- An app whose last shipped build had no saved Redux store needs `createReturningPlayerMigrate`, or its players are taken for new ones. Take the keys from that shipped commit, checked against what it really wrote.
- With no `GuideProvider` above, `useGuide` does nothing rather than throw. A missing provider is a dead row.

## Stats, achievements and wells

Notes: `notes/stats-and-achievements.md`.

- **A well** (a stats section, an achievement, a Home tile) is the dialogs' surface with `WELL_SHADOW`, and no tint (Jay). Use `useWellColors` and `WellBackground`, which frosts where the dialogs do.
- **On Android `Page` drops children scrolled off it.** So nothing here may draw outside its own box, and an open `PopoverBody` holds the page still (`useHoldScroll`, from `@rific/dialogs`).
- **Nothing `./chrome` reaches may import `@tastic/achievements`, not even a type:** apps type-check its source, so a type import alone puts that package, and its Game Center code, in apps that aren't games. `AchievementCatalogSection` writes its row type out itself.
- In light mode the check marks and progress bars are the tier color darkened by half, since gold and silver don't show on white. The badge keeps its color.
- Section headings are in the theme's font, with a game's `LetteringProvider` label over it.
- **`hitSlop` on the corner buttons stays opt-in** (Jay). Whoever passes it checks what's next to the button.

## Seats

Notes: `notes/seats.md`.

- `PlayerSetupPanel` is `@tastic/shell`'s, with its rules. `notes/seats.md` has its history up to then.
- **`ReadyButton`** is an outline on a plain screen, and a pill over a picture or a felt (`surfaceColor`, `dark`). `label` replaces READY? where the press starts something.
- `CornerActionButtons` puts back and settings in the screen's corners. When two people face each other those corners are player 2's, so use `SharedActionBand` in the band between them.

## Rotation

Notes: `notes/rotation.md`.

- **Nothing here turns.** The OS turns the screen, and split-screen turns player 2's half. No component takes a `rotation` prop: don't bring one back. Read the window with `useWindowDimensions()`.

## Testing

Notes: `notes/architecture-and-tests.md`.

- Jest through `@infinitetoken/jest-config/react-native`, in jsdom with React Testing Library. Tests are in `src/__tests__/`. The coverage floor is the shared 70%: don't set a lower one here.
- `src/__mocks__/` stands in for React Native, Paper and most other peers, wired in `jest.config.cjs`. `@rific/dialogs` and `@rific/skia` are the real ones, as built, over the same stand-ins; `SettingsPage` isn't, so a test reads what it was handed. Import a `mock*` helper from `../__mocks__/react-native`, not from `react-native`, or TypeScript won't see it.
- `jest.config.cjs` compiles to CommonJS, because Jest can't run a real dynamic `import()`, which `TriggerGaugeHost`'s import is.
- New behavior gets a test, and a fix's test should fail with the fix taken out.
- jsdom lays nothing out. Check a layout change in a game, on the web first: upright, sideways, a narrow window, and two people face to face.
- `tsconfig.json` keeps only the `react-native-legacy-deep-imports` condition, for React Native 0.88's older types. `TODO.md` says when it can go.

## Code Style

The shared `@infinitetoken/eslint-config/react-native` preset and its Prettier config: single quotes, no semicolons, no trailing commas, print width 1000. Comments say why. No em dashes or en dashes anywhere (Jay).

## Index of the notes

Every section title this file had before 2026-12-29, by the file in `.claude/notes/` that has it now.

- **`architecture-and-tests.md`:** Architecture; Source files (`src/`); Public API; Testing; Code Style
- **`dialogs.md`:** `useQuitConfirmation`; Overlay cards follow the theme and the Blur setting; One family of dialogs; SecondaryButton; Dialog icon color; Quiet dialog headers; The update prompt's release time; Every dialog's header is compact; A game's own dialog surface: `DialogSurfaceProvider`; The dialogs in the color as picked: `DialogAccentProvider`; The update prompt is a toast: `UpdateToast`
- **`entries.md`:** The chrome subpath - `@tastic/hud/chrome`; The lobby subpath - `@tastic/hud/lobby`
- **`guide.md`:** The guide subpath - `@tastic/hud/guide`; How to Play card titles in the title lettering
- **`option-dials.md`:** Option menus name themselves, and staticIcon; Settings as a list with one person, dials when people share the screen; Dial measurements, exported; A game's own menus and dials: `MenuSurfaceProvider` and `DialFaceProvider`
- **`package-and-releases.md`:** Overview as it stood; Commands; Release; Local development (yalc); Peer Dependencies; Dependencies brought up to date for the 0.21.0 release
- **`popovers.md`:** `getInlineColorPickerContentSize`; `useZoneClampedAlign` rotation threading; The press-away pattern for split-screen (no component for this - it's a wiring pattern); A menu's box keeps its own presses; Strict ref types, placement bounds and drawn swatches; Popovers in a wrapping row; Caret clear of the corner, StatSection caption; Dial menus never scroll sideways; Long menus never enter the safe area, and open beside their trigger; A zone's popover may cover its half of the band; A seat menu narrowed to its room
- **`rotation.md`:** ContentGutter reads the rotated footprint; `rotation` defaults to 0; core's inert helpers gone; Rotation removed; `RotatedFrame` is `ScreenFrame`
- **`seats.md`:** PlayerSetupPanel's seat button; PlayerSetupPanel for a one-seat pack on a felt; A seat's Remove row; Ready on a felt; A seat button's caption; Parties: several seats taken at once; Ready says what it starts
- **`settings.md`:** Keep Awake row in BaseSettingsDialog; Keep Awake reads `@rific/core`; BaseSettingsDialog lays out in a turned frame; `RotatedFrame`; Leading sections in BaseSettingsDialog; Music toggle in BaseSettingsDialog; Edge Guard on Android; Silent-mode note in BaseSettingsDialog; Profiles row in Settings; Settings' header is compact on every screen; Appearance's segments through feedback-press; A Rules row in Settings; An About section in Settings: `links`; Settings as a full page: `presentation='page'`
- **`skia.md`:** One way to load Skia: the host pair and `@tastic/hud/skia`; `lazySkia` in `./skia`; Skia's wasm comes from the base URL
- **`stats-and-achievements.md`:** `AchievementCatalogSection` + `ActivityStatSection`; `AchievementUnlockList`; `CornerActionButtons` takes an opt-in `hitSlop`; Stats screen gaps found in Hangman's review; Wells are the dialog surface on a shadow; Frosted wells; Label lettering on READY? and the catalog heading; BaseStatsScreen drops its off-screen children on Android; BaseStatsScreen has no header band in a landscape window
