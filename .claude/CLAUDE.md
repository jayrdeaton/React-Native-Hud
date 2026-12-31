# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# `@tastic/hud`

The shared UI of the Tastic games: popovers and option dials that open in place, seat panels, dialogs, the Settings sheet and page, the stats screen's pieces, the How to Play guide, and the web loader for Skia. Two people can use it at once on one device, because nothing one player opens blocks the other's half.

On npm, public. `@tastic/split-screen` lays out the two halves and turns player 2's. `@tastic/shell` builds most games' screens from this kit. `@tastic/profile` draws the seat pickers and imports its popover pieces from here.

## How these notes work

- **This file is the rules as they stand.** The README documents the components and their props. The reasons, measurements and history are in `.claude/notes/`, one file per topic, and each section below names its own. Read the one you need before you change that part.
- **Keep it short.** When a rule changes, rewrite it here. Put the story (what Jay said, what was measured, what was tried) in the notes file, dated. Don't add a dated section here for each change.
- **When two notes disagree, the later date wins.** Many old entries say "unreleased": everything up to 0.54.0 is out.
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
| `chrome/`, `guide/`, `lobby/`, `skia/` | The light entries. `guide/` has its own components, `skia/` has `lazySkia`, and the other two only re-export. |
| `useAutoAlign.ts` | Where every popover opens: `placePopover` decides, `usePlacement` measures. `useZoneClampedAlign.ts` adds the player's half. |
| `overlayCard.ts`, `OverlaySurface.tsx` | The dialogs' shared card, backdrop and button row. |
| `wellSurface.ts`, `WellBackground.tsx` | The raised cards on a screen. |
| `dialMetrics.ts` | The dials' sizes, exported so a control beside them can match. |
| `menuOption.ts` | The `MenuOption` type alone, so `./lobby` can export it without reaching Skia. |
| `loadSkiaWeb.ts`, `loadSkiaWeb.web.ts`, `locateSkiaWebFile.ts` | The web loader for Skia, and the no-op native gets. |

### Entries

| Entry | For | May import |
| --- | --- | --- |
| `.` | An app with every peer | Anything |
| `./chrome` | Dialogs, Settings, stats and popovers, with no Skia, profile or split-screen | `react`, `react-native`, Paper, Reanimated, safe-area-context, auto-paper, `@rific/core`, feedback-press, scroll-view's `/fading`, toaster, updater, `@tastic/core`. Never achievements, not even as a type. |
| `./guide` | How to Play alone | `react`, `react-native`, Paper, Reanimated, auto-paper, feedback-press |
| `./lobby` | A loadout with no Skia | What `./chrome` may, less `@rific/core`, scroll-view, toaster and updater, plus profile and split-screen |
| `./skia` | An app's Skia host files | `react` only. Skia's `/src/web` only from the `.web` file. |

- **The boundaries are tested.** `chromeImports`, `guideImports`, `lobbyImports` and `skiaImports` walk each entry's real imports. The unit tests mock every peer, so without these a slip would only show as an app that won't bundle. CardTastic and AlphaTastic have no Skia.
- `./lobby` leaves out `SectionedDropdown`, which reaches Skia through its gauge.
- **An entry file can't have a `.web` twin.** Metro doesn't pick a platform file for a path in `exports`, only for the relative imports under it.
- Each entry needs a line in `tsup.config.cjs` and one in `package.json`'s `exports`. Never write two imports of one file that differ only by case.

### Public API and peers

- `src/index.ts` and the four entries' own `index.ts` are the list. A new component for a game without Skia goes in `./chrome` or `./lobby` too.
- `TriggerGauge` is never exported, only its props type. Exporting it would load Skia for everyone who imports the main entry. `TriggerGaugeHost` is the one way to draw it.
- Nothing is bundled. Core, profile, split-screen, achievements, toaster, updater and Skia are optional peers, so a light app can leave them out. The rest are required.
- A floor goes up only for something the source uses, and the README's table goes up with it. `.npmrc` sets `legacy-peer-deps`, so npm installs no peers by itself.

## Skia

Notes: `notes/skia.md`.

- **An app loads a Skia component one way, through a pair of host files.** `BoardHost.tsx` imports the component directly, so native draws on the first frame. `BoardHost.web.tsx` is `export default lazySkia(() => import('./Board'))` from `@tastic/hud/skia`, called once at module scope. `lazy` over `loadSkiaWeb()` by hand is the same thing.
- **Why:** on the web Skia binds to CanvasKit as its module loads, so the module can't load before CanvasKit does. In Jest, real Skia throws as it's imported.
- `TriggerGaugeHost` stays lazy on native too, because the main entry reaches it and every app's tests would otherwise load Skia.
- `loadSkiaWeb.ts` must never import Skia's `/src/web`, not even behind a condition: Metro would still pull it into the native bundle.
- **The wasm comes from the app's base URL** (`locateSkiaWebFile`, from `EXPO_BASE_URL`). Skia keeps the first load for the life of the page, a failed one too, so everything that loads it has to pass that rule.
- Only a web export, opened and clicked through, proves Skia loads.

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
  - A scroller inside needs one definite width, never a least and a most, or the menu slides sideways (Jay: never).
  - The caret stays past the box's rounded corner.
  - The box keeps presses on its own background.
  - Keep it hidden until `measured`, or it jumps.
- **A press away closes a menu** through `PressAwayOverlay`, an early sibling behind the real controls. With two people, every zone's overlay stays mounted while any wider host is open. The README has the wiring.
- An open menu's row, and the panel round it, need a raised `zIndex` to paint over what comes after them.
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

Notes: `notes/dialogs.md`.

- **Every dialog is one family** (Jay: "I value consistency above all else"). Build one from `OverlayBackdrop`, `OverlayCard`, `DialogHeader` and `overlayActionStyles`, or use `ConfirmDialog`. Never draw a card, a title or a button row by hand.
- **The card** is the theme's plain surface: no elevation tint, no border, the theme's corner radius, 24pt padding, 360 wide at most.
- **`DialogHeader` has one form:** a 32pt icon beside a bold title, everywhere. A game can make every header quiet with `DialogHeaderStyleProvider`. `useCompactDialog` is for a body that has to tighten in a short space.
- **Buttons:** one contained primary on the right, and `SecondaryButton` on the left, outlined in the card's text color and never a theme or seat color. Each is at least 128 wide by `minWidth`: a `flexBasis` lands on the wrong axis in Paper's iOS button.
- **Words** (Jay): labels in Title Case, buttons one word, captions short commands in sentence case.
- **Android back** is Cancel, and `ConfirmDialog` always takes the press. For a card with one button, pass `onCancel` without `cancelLabel`.
- **Blur** follows the player's setting. `BlurView` doesn't read it by itself, so pass `blur={useBlur()}`.
- **`DialogSurfaceProvider`** puts a game's own surface behind every card, with no blur under it.
- **`DialogAccentProvider`** gives the player's color as they picked it. A Portal is drawn outside the provider, so a dialog reads the accent itself and hands it to its header with `accentHeaderProps`.
- **`useQuitConfirmation(hasProgress, onConfirmedBack)`:** `hasProgress` stays a function, read when back is pressed. A plain value makes a loop with the game's own pause. The hook draws no dialog.
- **An update that arrives by itself is a toast, never a dialog** (Jay: a dialog is "blocking and annoying if youre in a game"). `UpdateToast` is the one every app mounts, and its `hold` keeps it quiet during a match. No opt-in, and no way back to a dialog.
- Settings' Check for Updates still asks in a `ConfirmDialog`, since there the player asked. It says when the update came out through `releasedLabel`.
- **Tried and dropped:** a frosted footer behind Done. A scrolling dialog uses `FadingScrollView` from `@rific/scroll-view/fading`.

## Settings

Notes: `notes/settings.md`.

- **`BaseSettingsDialog` is the same in every game.** A game adds its own sections as `children`, or first as `leading`, which then heads the shared rows GENERAL. Don't add a prop that restyles or renames a shared row.
- **`presentation='page'`** is for any app whose settings would scroll in the card (Jay: "the bar should be low"). The shell always uses it. Dialog and page draw the same `rows`.
- **A row shows only where it does something:**
  - Keep Awake reads `@rific/core`'s setting by itself, on a touch device whose app handed that provider `expo-keep-awake`.
  - Edge Guard is on iOS and Android, when the app passes both its props. On Android the app also spreads `edgeGuardScreenOptions` from `@tastic/edge-guard` over its play screen.
  - Blur needs `expo-blur`, and never shows on Android.
  - Music is opt-in (`showMusic`). Haptics and Check for Updates are native only.
- Sound, Music and Haptics wrap two to a row. Sound and Haptics give their own feedback, and only when switched on. On iOS a line under them always says that silent mode mutes sound and music.
- **The rows that lead elsewhere** (How to Play, Rules, Profiles) call `onDismiss()` first, so two overlays never stack.
- **`links` is the ABOUT section:** More Games, Support and Privacy Policy, opened with `Linking.openURL`. It links to a page that lists the games, never to a list of them (Jay). The addresses are the app's: none of ours goes in this package.
- Every press goes through feedback-press, the Appearance picker's segments too.
- **How it's mounted:** one Portal holding a `ScreenFrame` with a portal host of its own, from the first open on and then kept, so the closing fade plays and its confirms open above it. The page's width is the window's in points, not a percentage.
- Its `useUpdater` has `autoCheck: false`, since the app's `UpdateToast` already checks.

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
- **`BaseStatsScreen`:**
  - In a window wider than tall there's no header band: the arrow stands in the corner and the page runs the full height. `maxContentWidth` is side padding there, not a wrapper.
  - On Android it drops children scrolled off the page. So nothing may draw outside its own box, and an open popover holds the page still (`ScrollHold.tsx`). Never switch the dropping off on a mounted page: that takes half a second on a slow phone.
- `@tastic/achievements` is only ever a type import, so tier colors come in as a prop. Only `AchievementUnlockList` has one. **Nothing `./chrome` reaches may:** apps type-check its source, so a type import alone puts that package, and its Game Center code, in apps that aren't games. `AchievementCatalogSection` writes its row type out itself.
- In light mode the check marks and progress bars are the tier color darkened by half, since gold and silver don't show on white. The badge keeps its color.
- Section headings are in the theme's font, with a game's `LetteringProvider` label over it.
- **`hitSlop` on the corner buttons and the stats arrow stays opt-in** (Jay). Whoever passes it checks what's next to the button.

## Seats

Notes: `notes/seats.md`.

- **`PlayerSetupPanel` is one button and one menu for each seat,** with the color on a Color row inside the menu. The menus are profile's `ProfilePicker` for a person and `OptionPicker` for a CPU.
- The other seats' picks (`takenColors`, `takenProfileIds`) are shown and can't be picked, not hidden.
- `previewValue` changes how a color is drawn. What's saved and handed back is always the real one.
- `onRemove` adds the red Remove row at the end of the menu.
- **`ReadyButton`** is an outline on a plain screen, and a pill over a picture or a felt (`surfaceColor`, `dark`). `label` replaces READY? where the press starts something.
- `CornerActionButtons` puts back and settings in the screen's corners. When two people face each other those corners are player 2's, so use `SharedActionBand` in the band between them.

## Rotation

Notes: `notes/rotation.md`.

- **Nothing here turns.** The OS turns the screen, and split-screen turns player 2's half. No component takes a `rotation` prop: don't bring one back. Read the window with `useWindowDimensions()`.
- `ScreenFrame` is a full-size frame with an optional portal host and a width cap. `portalHost` must not change while it's mounted.

## Testing

Notes: `notes/architecture-and-tests.md`.

- Jest through `@infinitetoken/jest-config/react-native`, in jsdom with React Testing Library. Tests are in `src/__tests__/`. The coverage floor is the shared 70%: don't set a lower one here.
- `src/__mocks__/` stands in for React Native, Paper and every other peer, wired in `jest.config.cjs`. Import a `mock*` helper from `../__mocks__/react-native`, not from `react-native`, or TypeScript won't see it.
- `jest.config.cjs` compiles to CommonJS, because Jest can't run a real dynamic `import()`, which the lazy Skia load is.
- New behavior gets a test, and a fix's test should fail with the fix taken out.
- jsdom lays nothing out. Check a layout change in a game, on the web first: upright, sideways, a narrow window, and two people face to face.
- `tsconfig.json` keeps only the `react-native-legacy-deep-imports` condition, for React Native 0.88's older types. `TODO.md` says when it can go.

## Code Style

The shared `@infinitetoken/eslint-config/react-native` preset and its Prettier config: single quotes, no semicolons, no trailing commas, print width 1000. Comments say why. No em dashes or en dashes anywhere (Jay).

## Open

- **`useSeatPickerAlign`** (on `PlayerSetupPanel`) has no user left: the shell dropped its own `usePickerAlign`, and its tests check that this one stays unset. Removing it is a minor (`seats.md`).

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
