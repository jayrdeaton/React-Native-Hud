# Dialogs and their headers, buttons and surfaces

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The dialogs moved to `@rific/dialogs` on 2026-12-30, and `UpdateToast` to `@rific/updater/toast`. This is their history up to then.

### `useQuitConfirmation` (2026-09-18)

New hook, `src/useQuitConfirmation.ts`, capturing the `onBackPress` + `<ConfirmDialog>` "Quit
Match?" pattern every fleet `game.tsx` already hand-wired (Snake, AirHockey, BoxHockey, Pong,
LightCycles): interrupt backing out of a match with a confirmation only when there's progress worth
losing, otherwise back out immediately. Returns `{ confirmVisible, requestBack, cancelBack }` -
wire `confirmVisible`/`cancelBack` straight to `<ConfirmDialog visible={...} onCancel={...}>`,
`requestBack` to the back button's `onPress`. Deliberately does not own or render the
`<ConfirmDialog>` itself - title/message/icon/confirmLabel/cancelLabel/rotation stay authored at
each call site (a score pairing in most apps, a `<RoundHistoryPips>` component in LightCycles),
matching this package's established "hooks return data, JSX stays at the call site" convention
(`usePopoverHost`, `useAutoAlign`, `useZoneClampedAlign` all do the same). Exported, with its
`QuitConfirmation` type, from `src/index.ts`; covered by `src/__tests__/useQuitConfirmation.test.ts`.

**The signature is `hasProgress: () => boolean`, a lazy getter - not the plain `boolean` the
original design called for - and that's a real, load-bearing correction made after initial
implementation, not a stylistic choice.** The version of this hook worked out before implementation
took `hasProgress: boolean`, computed fresh by the caller on every render, exactly like each app's
own pre-extraction `onBackPress` closure already did. That looked safe until it was actually wired
into AirHockey, BoxHockey, and Pong - all three fold this hook's own `confirmVisible` into a
`paused = settingsOpen || confirmVisible` that gates `useGameState(paused)`, and `useGameState`'s
*return value* (scores, lives, bricks) is exactly what each app's `hasProgress` expression needs to
read. A plain-boolean argument forces that read to happen before `useGameState` has run on that
render: `confirmVisible → paused → useGameState(paused) → {scores/lives/bricks} → hasProgress →
confirmVisible` - a genuine circular render dependency, not just an ordering inconvenience. All
three apps hit this independently and worked around it with their own bespoke one-commit-behind
shadow state (reading last render's scores instead of the current one), converging on the same fix
under three different names - which was itself the signal that the hook's *contract* was wrong, not
that three call sites each needed their own patch.

The fix: `hasProgress` became a lazy `() => boolean` getter, and both it and `onConfirmedBack` are
mirrored into refs via this fleet's standard effect-based idiom - `useRef` seeded once, then kept
current by a bare `useEffect(() => { ref.current = value })` with **no dependency array** (runs
after every commit, not just on mount) rather than a render-time assignment, the same convention
`@rific/core`'s `createSettingsContext.tsx` uses for the same reason. `requestBack` reads
`hasProgressRef.current()` at tap time, not at the render that defined it, which defers the read
past the point where `useGameState`'s own output actually exists - exactly mirroring how the
original hand-rolled version in every app read scores/bricks/lives fresh from its own `onBackPress`
closure rather than needing the value threaded in earlier. This also gives `requestBack`/
`cancelBack` a stable identity across every render (empty deps on both `useCallback`s), which the
plain-boolean version couldn't offer - a changing `hasProgress` value would have forced
`requestBack`'s own deps array to include it, producing a new function identity on every render
where progress state changed.

Snake and LightCycles never had this circular dependency (their `hasProgress` expressions don't
route through a `paused`-gated `useGameState`), so for them the lazy-getter signature is a no-op
wrapper around the same expression they'd otherwise have passed directly. The correction exists for
AirHockey/BoxHockey/Pong's shape specifically, but the signature is uniform across all 5 call sites:
there's no partial/conditional API here, and there shouldn't be one: a caller with no circular
dependency today can still acquire one later (a refactor that moves score state behind the same
`paused` gate), and the lazy-getter signature costs nothing for the apps that don't currently need
it.

### Overlay cards follow the theme and the Blur setting (2026-10-15)

`src/OverlaySurface.tsx` is the card every overlay draws: `OverlayBackdrop` (the full-screen dim),
`OverlayCard` (the card) and `useOverlayCardColors()` (`fg`, `fgMuted`, `cardBorder`, `backdrop`).
`ConfirmDialog` and `HowToPlayDialog` use them, and the games' own result cards are meant to.

**Jay's calls (2026-10-15):** tint the cards upstream for everyone instead of per app, make the card
the theme's raised surface (MD3 elevation 3), and "I'd like blur to be a setting available in all modes,
if not blur then surface color, automatically, across the fleet". So:

- Colors are theme roles, never literals: `onSurface`, `onSurfaceVariant`, `outlineVariant`, and the
  theme's `backdrop` (auto-paper's Dialog scrim) instead of the old solid `rgba(0,0,0,0.72)`.
- The card is auto-paper's `BlurView` with `blur={useBlur()}` (and, until the "One family of dialogs"
  change below, `elevation={3}`). **`BlurView` does not
  read the setting itself**: its `blur` prop defaults to true, and auto-paper's Dialog and Menu each call
  `useBlur()` and pass it in. Without the explicit prop the Settings toggle would never reach the card
  (caught before release; `OverlaySurface.test.tsx` now checks `blur: false` gets through). When blur
  can't happen, `BlurView` paints the raised surface on its own: Android with no `blurTarget`, an app
  that never passed `expoBlur` to auto-paper's Provider, or Blur off. `overflow: 'hidden'` keeps a
  native blur inside the rounded corners.
- `BaseSettingsDialog` has a Blur row in APPEARANCE (under `AutoAppearancePicker`) that flips
  auto-paper's own `blur` theme setting through `useThemeSettings().set`, so it persists wherever the
  app persists auto-paper's settings. It shows only where blur can happen: not on Android, not when
  `useBlurModule()` returns undefined (the app never passed `expoBlur` to auto-paper's Provider; the
  mock uses undefined too, since real auto-paper never returns null), and not with `hideAppearance`.
  No prop turns it off; it's uniform. Every game passes `expoBlur` since 2026-10-15 (Hangman and Snake
  already did; Pong, AirHockey, BoxHockey, LightCycles and Solitaire added `expo-blur`, which needs a
  new native build before it does anything on a device).
- `getOverlayCardColors(dark)` and its `OverlayCardColors` type are deleted (2026-10-15). Solitaire's
  win and loss banners and the five arcade games' own result cards (Pong, AirHockey, BoxHockey,
  LightCycles, Snake) moved onto `OverlayBackdrop`/`OverlayCard`/`useOverlayCardColors` with hud
  ^0.17.0 first, so nothing in the fleet called it any more. An app still on it can't take the next hud.
- The file is `OverlaySurface.tsx`, not `OverlayCard.tsx`. The two files could sit side by side (their
  extensions differ), but the import specifiers `./OverlayCard` and `./overlayCard` differ only in case,
  and on macOS's case-insensitive filesystem a resolver that tries `.ts` before `.tsx` (tsc, Metro,
  chromeImports.test.ts) finds `overlayCard.ts` for both. Linux CI would resolve them correctly, so the
  bug would only show on a Mac.
- `HowToPlayDialog.test.tsx` flattens the card's style before matching: `OverlayCard` nests the caller's
  style array inside its own, and the RN mock's `StyleSheet.flatten` is the identity.

### One family of dialogs (2026-10-15)

Jay: "they should all have the same title and maybe an icon, and the buttons should have the same
treatment... I value consistency above all else". Prompted by Solitaire, where the win/loss/New Game
cards read as a different shade from the Settings sheet. So:

- **The card is the Settings sheet's surface.** `OverlayCard` dropped `elevation={3}` (MD3's 11% wash
  of the primary, which next to auto-paper's untinted `Dialog` read as a different shade; Jay preferred
  the sheet), its border (`overlayStyles.card` has no `borderWidth` any more, so `cardBorder` is unused
  by hud itself) and its 20pt radius: it takes the Dialog's `(isV3 ? 7 : 1) * roundness` (28 at MD3's
  default) from the theme. `overlayStyles.card` padding went 32 -> 24, the sheet's own inset.
- **`DialogHeader` (src/DialogHeader.tsx)** is the one header: icon 64 over `headlineLarge` bold, both in
  `color ?? primary`, centered; `compact` puts a 32pt icon beside a `headlineSmall` title. A game can
  make every header quiet with `DialogHeaderStyleProvider` (see Quiet dialog headers, 2026-11-17). The guide
  borrows the file, so it imports only `react-native`, `react-native-paper` and `@rific/auto-paper`
  (asserted in `guideImports.test.ts`). `isCompactDialogHeight`/`COMPACT_DIALOG_HEIGHT` (528 = the
  guide's old "480 usable inside 24pt gutters") is the one compact rule.
- **`useCompactDialog()` (src/useCompactDialog.ts)** lives apart from the header (the guide computes
  compact in `getGuideCardSize` instead). It measures the `OverlayBackdrop` (`onLayout`, new prop),
  which fills whatever the dialog lays out in, and reads its height. Before the first layout it guesses
  the window's height. (It took a `rotation` and read a card turned +/-90 along its width, and before
  that guessed a frame turned by the live rotation through core's `useRotatedWindowDimensions`; both
  went on 2026-11-17, and it no longer imports `@tastic/core` at all.)
- **`ConfirmDialog`** uses the header (its own title styles are gone). **`HowToPlayDialog`** has a header
  above the pages, `title`/`icon` props defaulting to "How to Play"/`help-circle-outline` (the Settings
  row's icon): it opens unprompted on a first launch, so it says what it is first. In compact the page
  gaps go 12 -> 8 (`pageCompact`), which is exactly what the header cost a page on a 402pt-tall window
  (measured on Solitaire's web build: 184 needed, 176 available, 176/176 after). Smaller phones held
  sideways (375, 360) still scroll a page a little; the art can't shrink (apps draw it at fixed sizes).
- **`BaseSettingsDialog`** opens with `DialogHeader` (`cog`, "Settings", compact by the frame's height)
  instead of Paper's `Dialog.Title`, ends with a Done button (`actionButtonSingle`, primary, calls
  `onDismiss`; a tap outside still closes it), drops the scroll area's hairline dividers (no other dialog
  has them), and is exactly as wide as the cards: `min(360, frame width - 2 * max(left inset, right
  inset, 24))`, passed as the Dialog's `width` (auto-paper's own 32pt margin and 400 cap made it 16pt
  narrower than a confirm on a phone; the centered card overhangs that padding).
- **The Settings header scrolls away with the rows** (Jay, same day: so a long sheet gives the rows the
  whole card once scrolled). `DialogHeader` is the ScrollView's first child (`scrollContent`: 24 top,
  16 gap, 16 bottom), `Dialog.ScrollArea` is the Dialog's first child so it runs to the card's top edge,
  and Done stays pinned below it. Compact still applies sideways: it is what shows first. The guide's
  header stays fixed (its pages swipe sideways; a header inside them would slide with every swipe), and
  the cards that never scroll are unchanged.
- **The Blur row says what it does:** "Frost behind dialogs" under the label, the other rows'
  `bodySmall` subtitle (Jay's wording, 2026-10-15). One line even on a 360pt phone (216pt of room;
  measured on Solitaire's web build).
- **Row captions are short commands with no articles, in sentence case** (Jay, 2026-10-15): "Pin current
  layout" (Lock Orientation, removed 2026-11-17), "Require second swipe" (Edge Guard), "Replay quick intro" (How to Play),
  "Frost behind dialogs" (Blur). They used to mix descriptions ("Pins the current layout", "Requires a
  second swipe") with commands. Labels stay Title Case; a caption is a short line under one, so sentence
  case. Swirlio's comments and CLAUDE.md still quote Edge Guard's old caption.
- **Tried and rejected: a frosted Done footer** (Jay asked, 2026-10-15, as a cue that a sheet scrolls).
  The Done row pinned over the bottom of the scroll area as its own auto-paper `BlurView` showed a hard
  seam on both platforms, and the rows under it were never frosted: on web a `backdrop-filter` inside the
  card's own `backdrop-filter` can't see past the card (the card is its backdrop root), so the strip
  showed the page behind unblurred; on iOS (a Release build on the iPhone 18 Pro simulator) the footer's
  blur sampled the game behind the sheet, not the sheet's rows, and read as a lighter separate panel.
- **What shipped instead: `FadingScrollView`, now in `@rific/auto-paper` (>= 0.13.0)** (it lived here as
  src/FadingScrollView.tsx first; Jay moved it upstream the same day so every app can use it, and the
  Settings sheet imports it from there). As first built here: A ScrollView whose content
  fades to transparent over its bottom `SCROLL_FADE_HEIGHT` (24pt) while there is more to scroll, and not
  once at the end. It masks the content instead of painting over it, so the card behind (blurred or
  plain, light or dark) stays one continuous surface: no seam. Sizes are kept in a ref and only "more
  below" is state, so scrolling re-renders nothing until the fade turns on or off. iOS/Android: a
  `MaskedView` whose bottom band is RN's native `experimental_backgroundImage` linear gradient. Web:
  react-native-masked-view's web build renders ONLY the mask element (no masking), so the outer box gets a
  CSS `mask-image` instead (react-native-web passes it through). **`@react-native-masked-view/masked-view`
  is an OPTIONAL peer, `require`d inside try/catch:** BaseSettingsDialog uses this, it is part of the
  chrome entry, and Hangman has no masked-view (the fleet's other apps get it through expo-router). Expo's
  Metro allows optional dependencies (`allowOptionalDependencies: true` in @expo/metro-config, and hud is
  bundled from its own source), so a missing package throws at runtime, is caught, and the content just
  doesn't fade. In auto-paper the masked-view module is handed in through its Provider (`maskedView`)
  instead, auto-paper's pattern for optional peers, so hud no longer requires it and the chrome boundary
  test needed no exception. Used by the Settings sheet and Solitaire's RulesDialog, and since 2026-10-16 by `BaseStatsScreen`'s content too (Jay: every scrolling screen alike; `@tastic/profile`'s `ProfilesManager` and Solitaire's Home took it the same day; `BaseStatsScreen.test.tsx` pins it). That change is unreleased as of this note. Seen on web and on the iOS simulator (the JS bundle exported with `expo
  export:embed` and swapped into the installed Release build). Not seen: Android, a real device, Hangman.
- **Section labels are all `labelMedium`** (letter-spaced, `onSurfaceVariant`): VERSION was `labelSmall`
  while APPEARANCE and every app's own labels were `labelMedium`.
- Not changed: auto-paper itself (its Dialog keeps 32/400 for every non-hud caller), and the fade: the
  Settings sheet still fades in and out (auto-paper's Dialog) while the overlay cards appear at once.

## SecondaryButton (2026-10-20)

`SecondaryButton` (`src/SecondaryButton.tsx`, in the main barrel and `./chrome`) is an overlay card's
secondary action: outlined, labeled in `useOverlayCardColors().fg`, styled `overlayActionStyles.actionButton`,
with every prop overriding those defaults (a `style` is laid over the row's). Paper's outlined label is the
theme's primary by default, which on a 2 Player result card read as the other seat's color; Jay wanted the
secondary neutral everywhere, as a default rather than a `textColor` each card has to remember. `ConfirmDialog`'s
Cancel and the guide's Skip/Back use it (the guide may import it: it only pulls in `@rific/feedback-press`,
`overlayCard` and `OverlaySurface`, pinned by `guideImports.test.ts`). The games' result-card Quit buttons
pass `textColor` by hand until they move to it.

## Dialog icon color (2026-11-15)

From HexFleet: Jay wanted its Forfeit dialog's flag white, a surrender flag, under the red title. `DialogHeader` and `ConfirmDialog` take an `iconColor`, the icon's own color when it shouldn't match the title; without it the icon keeps the accent, so no existing dialog changes. The title and the confirm button stay in the accent. Tested in `DialogHeader.test.tsx` and `ConfirmDialog.test.tsx`. Made from HexFleet's session and left unreleased (Jay was on a hotspot that couldn't take uploads): `npm run release:minor` makes it 0.32.0. HexFleet then bumps to it and passes `iconColor` on the Forfeit dialog. Not seen in an app.

## Quiet dialog headers (2026-11-17)

From HexFleet: Jay found the big icon over a title in the theme color undercut a serious game, and picked a per-game style over a fleet-wide restyle (the big colored icon suits the arcade games) or a settings screen of HexFleet's own (the dialog keeps a battle in view, and BaseSettingsDialog's rows carry fleet logic a copy would drift from).

- **`DialogHeaderStyleProvider`** (`src/DialogHeader.tsx`, exported from the main entry, `./chrome` and `./guide`), with **`useDialogHeaderStyle()`** and the `DialogHeaderStyle`/`DialogHeaderTone` types: a game wraps its app in it once, above auto-paper's Provider so it reaches the dialogs in the portal host. `tone='standard'` (the default, and what every header is without the provider) is unchanged. `tone='quiet'` draws a 22pt icon beside the title, compact or not, the icon still in the accent (a destructive dialog's danger red, a ConfirmDialog's `iconColor`), and the title in `colors.onSurface` at `titleLarge` bold, under the provider's `titleStyle` (a game's own lettering). So color is left only in the small icon and the confirm button.
- **Everything that opens with DialogHeader follows:** BaseSettingsDialog, every ConfirmDialog (so `UpdateDialog`), the How to Play guide. Under Metro every entry resolves to the same `src/DialogHeader.tsx` (the `react-native` export condition), so one context serves them all; a consumer of the built CJS bundles could get a separate copy per entry.
- `DialogHeader.tsx` now imports `react` (for the context), so the guide's import-boundary test allows it.
- **HexFleet** uses `tone='quiet'` with its wordmark's lettering at 18 (heaviest weight, capitals, spaced a sixth of the size), which fits its longest title ("Delete Online Data?") on one line on a 402pt phone; 20 wrapped it. Seen there in a browser: Settings (a small cog in the player's color beside a white SETTINGS) and Forfeit (the white flag beside a white FORFEIT?, red only on the Forfeit button). Tested in `DialogHeader.test.tsx` (quiet with lettering, a destructive accent kept on the icon only, `iconColor` and compact, standard ignoring the lettering).
- **Released in 0.33.0** (a minor, since it's additive). It went out without a README entry, added in 0.33.1.

## The update prompt's release time (2026-11-17)

From HexFleet: Jay found the update prompt's "Released 11/17/2026 at 10:18:53 AM" read like a log line. `UpdateDialog`'s message is now `releasedLabel(date)` (in `src/UpdateDialog.tsx`, not exported from any entry, so no API change): "Released today at 10:18 AM", "Released yesterday at 4:05 PM", "Released Nov 14 at 9:30 AM", and with the year when it isn't this one ("Released Dec 30, 2025 at 9:30 AM"). The time is to the minute in the device's own locale (`toLocaleTimeString` with `hour: 'numeric', minute: '2-digit'`, so a 24-hour clock where that's the custom), the date `month: 'short'`. Days are counted between local midnights and rounded, so a release at 11 pm reads "yesterday" at 1 am and a 23- or 25-hour day at a clock change still counts as one. Every game's update prompt changes. Tested in `UpdateDialog.test.tsx` (today, yesterday across midnight, a short date, the year only when it's another, both 2026 clock changes). Not seen in an app: the prompt only shows for a real over-the-air update.

Settings' own update card (the Restart/Later `ConfirmDialog` `BaseSettingsDialog` opens when Check for Updates finds one) still built the old "Released 11/17/2026 at 10:18:53 AM" string itself; found while removing rotation and fixed the same day (0.34.0): it calls `releasedLabel` too, imported from `./UpdateDialog`. `BaseSettingsDialog.test.tsx`'s manual-check test asserts the wording.

## Every dialog's header is compact (2026-12-05)

Jay, after Settings went compact: yes to "Should Quit Match?, Paused, How to Play and the result cards get the same compact header (icon beside the title) that Settings now has?". So `DialogHeader`'s standard tone has one form, the 32pt icon beside a bold `headlineSmall` title, on every screen; the 64pt icon over a `headlineLarge` title is gone, and so are `DialogHeader`'s `compact` prop and `BaseSettingsDialog`'s `compactHeader` (0.43.0) with it (a breaking change in this minor: How Big? passes `compactHeader`, and CardTastic, AlphaTastic and HexFleet may pass `compact`; each drops it on its next hud bump, a type error says where). `ConfirmDialog` no longer measures its backdrop (`useCompactDialog` was for its header only). `useCompactDialog` and `isCompactDialogHeight` stay, for the guide's smaller art and tighter pages in a short space and any app's own body. The quiet tone is unchanged. Apps' own result cards (PuckTastic's hand-drawn ones) follow by drawing `DialogHeader`. Tests: `DialogHeader.test.tsx` (32 beside, headlineSmall, on every screen; the provider's lettering), the header props in `ConfirmDialog`, `HowToPlayDialog` and `BaseSettingsDialog` tests.

## A game's own dialog surface: `DialogSurfaceProvider` (2026-12-23, released in 0.51.0)

Jay, in TiltTastic: "I wonder if we could change the treatment of the dialogs to suit the wooden and natural esthetic better". `src/DialogSurface.tsx`: a context holding a component, drawn as an absolute, touchless first child of `OverlayCard` and of `BaseSettingsDialog`'s sheet (`DialogSurfaceLayer`), given the card's `radius`. Behind the contents rather than over them, so a scrolling sheet's rows aren't cut by it, and no layout changes: a frame has to fit the 24pt every card keeps clear. A card with one doesn't blur (`useDialogSurface() !== undefined`), since the surface covers it. No provider, no change: only TiltTastic has one, through `@tastic/shell`'s `PackDefinition.DialogSurface`. Exported from the main entry, `./chrome` and `./guide`; `guideImports.test.ts` keeps the file to `react` and `react-native`. Test: `OverlaySurface.test.tsx`. `@tastic/shell` 0.43.0 needs it.

## The dialogs in the color as picked: `DialogAccentProvider` (2026-12-24, released in 0.53.0)

Jay, a yellow player in AtlasTastic in light mode, of the update dialog: "a mustard color instead of my selected yellow". AtlasTastic and How Big? darken the player's color in light mode so it reads as text on white (auto-paper's `paletteTone`), and every shared dialog's button took the darkened one. `src/DialogAccent.tsx`: an app hands over the color as picked, and the main button and the header's icon are filled with it, the icon with a thin line of the theme's shade round it (AtlasTastic's stars and map pieces have the same), the title in the card's text color, since a pale color can't be read on white.

- **Opt-in, not worked out from `paletteTone`:** other tones are how an app wants its fills too (TiltTastic's paint, the chalkboard one).
- **Read at the call site, handed to the header:** what's inside a `Portal` is drawn in auto-paper's host, above a provider mounted under it, so `accentHeaderProps` passes `DialogHeader` its colors. A `DialogHeader` drawn by itself falls back to `useDialogAccent`, which finds nothing in there.
- **The line is the icon drawn 8 more times under itself,** a point out each way: React Native draws no outline round a font's letter (AtlasTastic's wordmark does the same).
- Tests: `DialogAccent.test.tsx`; `guideImports.test.ts` lets the guide import it.

## The update prompt is a toast: `UpdateToast` (2026-12-29, unreleased)

Jay: "HexFleets ota update prompt is much more subtle than the games, which is blocking and annoying if youre in a game... Should they all have the more subtle toast? Should it be opted in?" HexFleet had the same dialog under a quieter header; the toast was Lumber's (`src/context/UpdateContext.tsx`). Jay said yes to one toast for everyone, that waits until a match is over, with no opt-in.

- **`src/UpdateToast.tsx`** replaces `UpdateDialog` (exported from the main entry and `./chrome`, no alias left). The updater runs with `autoPrompt: false`, so an update only downloads. The toast is "Update Ready", "Tap to restart", in the theme's primary, for 15 seconds (Lumber's time; the other toasts have 4 to 7). Its tap runs the updater's `check()`, which takes the update already downloaded and restarts, since `onConfirm` always says yes.
- **`hold`** is the match. An update that lands during one is said when it ends. A toast still up when one starts is taken down and said again afterwards. One that ran out or was swiped away was seen, and isn't.
- **Finding its own toast:** the toaster gives no id back, but keeps `onPress` as it was handed. So `restart` is one function for good, and reads the newest `check` from a ref.
- **No `onError` prop:** with the toaster here, a failed restart goes to its `useUpdateErrorToast`, the closure each app used to write. `autoCheck` and `autoPrompt` went too: nobody passed them.
- **`@rific/toaster` is a new optional peer** (>=0.13.0, the first with a toast's own `duration`). Every app that mounted the dialog already has it, but for Ember-Vein.
- **Settings keeps its dialog** (`useUpdateConfirmBridge`, now only its own), and finds an update that's already downloaded: expo-updates' loader hands back one it has ready. `releasedLabel` moved to `src/releasedLabel.ts`.
- Tests: `UpdateToast.test.tsx`, `releasedLabel.test.ts`.
- `@tastic/shell` holds it while a game's board is mounted; HexFleet by its route.
