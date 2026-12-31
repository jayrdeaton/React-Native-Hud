# The Settings sheet and page

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The page and its shared rows moved to `@rific/dialogs` (`SettingsPage`) on 2026-12-30, and the card form went. This package keeps a game's rows.

### Keep Awake row in BaseSettingsDialog (2026-10-15)

(Superseded on 2026-10-17: the row reads `@rific/core`'s setting and the prop pair is gone. See "Keep
Awake reads @rific/core" below. Kept for the history.)

- **`keepAwake`/`onKeepAwakeChange`**, an optional pair like Lock Orientation's: the "Keep Awake" row
  (caption "Stop auto-lock mid-match", icon `eye`/`eye-closed`) sits after Edge Guard. Jay asked for it
  while the five games were adding `expo-keep-awake` to `/game` (audit F086: Pong's tilt steering never
  touches the screen, so a release build could lock mid-rally).
- **The dialog only toggles it.** Each app keeps the screen awake itself (its own `expo-keep-awake` call
  on its match screen, gated on its own persisted `keepAwake`, default on), so hud takes no native
  dependency for this.
- **Shown where Lock Orientation is** (`isTouchPrimary`: native, and touch-first mobile browsers). A
  desktop or laptop browser stays awake while someone plays with its keyboard or mouse, so the row
  would be clutter there; the app's default still applies.
- Tested in `BaseSettingsDialog.test.tsx` (shown and reported, hidden on desktop, omitted without the
  props, tertiary accent while on). Needs a release before the games can use it from npm (a new prop
  pair, so a minor).

### Keep Awake reads @rific/core (2026-10-17)

The 10-15 design (the dialog only toggled a value the app passed in) made every game copy a settings
field, the prop pair, and an identical `expo-keep-awake` effect, and every game still without it would
need all three. Jay: upstream is always preferred, and not worth its own package, so `@rific/core` got
an opt-in Keep Awake (see its README): a persisted setting (`KeepAwakeProvider`, `keepAwakeReducer`),
`useKeepAwake(tag)` for the screen that needs it, and `expo-keep-awake` injected by the app.

- **The row reads core, no props.** `useKeepAwakeSettings()` for the value (`set({ enabled })` on
  press), same as the Sound row reads feedback-press. **`keepAwake`/`onKeepAwakeChange` are removed**
  (breaking): the five games passing them have to drop them when they take this hud.
- **Shown when `isTouchPrimary && useExpoKeepAwake() !== undefined`**, i.e. the app handed
  `expo-keep-awake` to core's `KeepAwakeProvider`. Same opt-in signal as the Blur row's
  `useBlurModule()`. Caption, icon and accent are unchanged.
- **Hidden on a browser that can't keep awake, by core, not here** (2026-10-17). `isTouchPrimary` lets
  the row onto phone browsers (and any web window under 700px, like the desktop app's preview pane,
  where Jay first took it for a desktop leak), and expo-keep-awake works there through the Screen
  Wake Lock API. Where that API is missing, core's `KeepAwakeProvider` withholds the module, so
  `useExpoKeepAwake()` is undefined and the row hides with no change to this gate. Core also asks for
  the lock again when the page is visible again (browsers drop it on every tab or app switch). Both
  are in core 0.4.1 (released 2026-10-17; the devDependency here is `^0.4.1`, the peer floor stays
  `>=0.4.0` since nothing here needs the new behavior to compile or run); see its CLAUDE.md, "Keep
  Awake on web".
- **`@rific/core` is a new, non-optional peer (`>=0.4.0`)**, and allowed in `./chrome`
  (`chromeImports.test.ts`): every app already depends on it (feedback-press peers on it). 0.4.0 is
  the release that added Keep Awake (published 2026-10-17); the devDependency is `^0.4.0`.
- **Tests mock `@rific/core`** (`src/__mocks__/rific-core.ts`, mapped in `jest.config.cjs`): the real
  package resolves to raw `.ts` under node_modules, the same reason `@tastic/core` is mocked. The mock
  returns no module by default, so the row only appears in tests that hand one back.

## BaseSettingsDialog lays out in a turned frame; `RotatedFrame` (2026-10-08)

(Superseded in part 2026-11-17: nothing turns, `RotatedFrame` is `ScreenFrame` without `rotation` or
`rotatedSafeArea` (a plain View, no `FakeLandscapeView`), and Lock Orientation is gone, see the last section. The
outer Portal, the frame's own host and the first-open mounting below still hold.)

Audit F190: turned 90deg, the settings sheet ran off the phone's short edge and its top row (Lock
Orientation, the way back out of landscape) was clipped with no way to scroll to it. It used to rotate
its card in place with `toRotationStyle`, but Paper's Portal mounts outside every turned frame, so the
card's `maxHeight: '90%'` was still resolved against the PORTRAIT window. Now `BaseSettingsDialog`
returns `<Portal><RotatedFrame rotation rotatedSafeArea portalHost passThrough>` around the Dialog and
both ConfirmDialogs (which get `rotation={0}`): the frame is sized to the turned footprint and the
Dialog portals into the frame's own host. At rotation 0 it is an identity frame, so Solitaire (which
passes `rotation={0}` from inside its own in-frame host) and web are unchanged.

The frame is mounted from the FIRST OPEN on and then kept (0.14.1; `opened` state set during render).
Kept, so the Dialog's close fade still plays after `visible` turns false. Not before: 0.14.0 mounted
the Portal on every render, which threw in any consumer test rendering a screen without a Paper
Provider (Snake's Home test) and put a pass-through layer on every screen that never opens Settings.
Mounting at open time is also when the Dialog's own Portal always mounted, so the z-order against
other portals is what it was.

`RotatedFrame` (`src/RotatedFrame.tsx`) is Solitaire's `components/RotatedScreen.tsx` frame, lifted and
given a `rotation` override: `FakeLandscapeView(rotation, passThrough) > SafeAreaInsetsContext.Provider
> [Portal.Host] > column`. It needs `@tastic/core` 0.12.0's `FakeLandscapeView` `rotation` and
`passThrough` props, so the core peer floor is `>=0.12.0`. Below that, the always-mounted frame's inner
view would NOT be box-none and would swallow every touch beneath it, not just look wrong.

**The outer Portal moves the Dialog's own BODY to the portal host, not just its output.** Paper's
Portal re-provides only Paper's theme and settings, so anything the auto-paper Dialog reads from
auto-paper's context (expo-blur, Reanimated, `defaults`) has to exist at the host. auto-paper 0.12.2+
mounts a nested `Portal.Host` inside those contexts (its ThemeProvider), which is the nearest host for
every flagship (their `FeedbackPressProvider` host sits ABOVE auto-paper). So the auto-paper peer floor
is `>=0.12.2`; on an older auto-paper the sheet would silently lose its blur and its pop-in. Other
contexts are lost at the host too (orientation, profiles, navigation), which is fine: the app's
`children` sections were already rendered at that host by the Dialog's own Portal, and the
frame's `FakeLandscapeView` gets an explicit `rotation` (core's orientation context has a default).

Not verified on a device yet: the sheet at +/-90 (both end rows reachable, scrolling, safe-area edges),
the close fade, How to Play opening from Settings, and above all that board touches and gestures are
unaffected while Settings is CLOSED (the pass-through frame stays mounted with the dialog).

## Leading sections in BaseSettingsDialog (2026-11-10)

Jay, in Solitaire (CardTastic): a game's rules sat in `children`, below Keep Awake, Sound, How to Play and Appearance, where they went unfound. `BaseSettingsDialog` gained an optional `leading?: ReactNode`, drawn FIRST in the sheet's content, under the header and above every shared row. With something leading (anything but `undefined`, `null` or `false`), the shared toggle group gets a GENERAL label (`labelMedium`, letter-spaced 2, like APPEARANCE and VERSION; 8pt under it plus the group's 4pt gap makes a section's 12), so a label still follows every 24pt gap. Without it the sheet is exactly as before, unlabeled rows first, so nothing changes for an app that doesn't pass it (a minor release). `children` stays where it was, between Appearance and Check for Updates. The shell passes `leading` from `PackDefinition.useSettingsRules`. Tests: `BaseSettingsDialog.test.tsx`'s two leading cases (first, above GENERAL and every shared row, `children` still after Appearance; no GENERAL with nothing or `null` leading). Seen on Solitaire's web build (Gin Rummy's setup screen and Klondike's game: the rules, then GENERAL; Home: unchanged), with this package's build copied into its `node_modules`. Not on a device. Released in 0.29.0 (a minor), with the dev dependencies brought current (`@infinitetoken/tsconfig` 0.7, `@rific/auto-paper` 0.14, `@rific/updater` 0.8, `@tastic/core` 0.16, `@tastic/profile` 0.18; nothing in the source changed for them) and the `@rific/auto-paper` peer widened from `^0.13.0` to `>=0.13.0`, which shut out the apps already on 0.14.

## Music toggle in BaseSettingsDialog (2026-11-14)

HexFleet got menu and battle music, and Jay wanted Music as its own setting, apart from Sound, in the shared dialog so every game gets it. `@rific/feedback-press` 0.14.0 adds the setting (`useMusicSettings`, `musicReducer`, the provider's `musicInitialValue`/`onMusicChange`) and `useMusic`, a looping track that plays only while it's on. `BaseSettingsDialog` gained `showMusic?: boolean`: a Music toggle (`music`/`music-off`, tertiary while on like every on/off row) in the toggle row between Sound and Haptics. Opt in, unlike `hideSound`/`hideHaptics`, since most games have no music; nothing changes for an app that doesn't pass it. No sound of its own when switched on (Sound's row clicks; here the music fading in is the confirmation). The `@rific/feedback-press` peer is `>=0.14.0` now (the dialog calls `useMusicSettings` whether or not the row shows), so this is a minor release that needs feedback-press 0.14.0 published first. Tests: `BaseSettingsDialog.test.tsx`, hidden by default and toggling its own setting when shown; the feedback-press mock gained `useMusicSettings`. Released in 0.30.0 (a minor) with `lazySkia` in `./skia` (2026-11-12), and the `@rific/feedback-press` dev dependency on 0.14.0. **Two to a row (0.30.1):** on HexFleet's iOS simulator (iPhone 18 Pro, 402pt) Sound, Music and Haptics in one row cut Haptics off past the dialog's edge, so `toggleRow` wraps and each toggle is `flexBasis: '45%'` with `flexGrow: 1`: two share a row as before, and a third wraps onto its own row and fills it, like the full-width rows above. Tested (each toggle's basis and grow).

## Edge Guard on Android (2026-11-14)

The Edge Guard row showed on iOS only, since `@tastic/edge-guard` only had iOS's half (a swizzle of
`preferredScreenEdgesDeferringSystemGestures`). Edge-guard now has an Android half, `edgeGuardScreenOptions`:
screen options that hide the system bars on a play screen in sticky immersive mode (react-native-screens'
`navigationBarHidden`, which sets `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`), so a swipe from any edge only brings
the bars back for a moment and a second one goes home, back or into the shade. Same caption, "Require second swipe".

- **`showEdgeGuard` is `Platform.OS !== 'web'`** (was `=== 'ios'`), still only with both props passed.
- **An app has to wire the Android half itself**, or the row does nothing there: spread
  `edgeGuardScreenOptions(setting)` after its play screen's own options. The shell does this for its packs.
- Why the whole play screen and not only a live round (Jay, 2026-11-14): hiding a bar changes the safe area, so
  flipping it every time a round starts or pauses would resize anything laid out from the insets (PuckTastic's rink).
- Tests: `BaseSettingsDialog.test.tsx` shows the row on iOS and Android and hides it on the web.

## Silent-mode note in BaseSettingsDialog (2026-11-15)

On HexFleet, Jay took the sound for broken with his iPhone on silent: `@rific/feedback-press` plays sounds and music in iOS's ambient audio session (`playsInSilentMode: false`), the convention for game sounds, so silent mode mutes them. He asked whether the Sound and Music rows could grey out while it's on, but iOS gives apps no reliable way to read the switch. His pick: keep respecting it and say so. On iOS, `BaseSettingsDialog` shows a line under the Sound, Music and Haptics row, lined up with the toggles' labels (`silentNote`): "Silent mode mutes sound and music", or "sound" or "music" alone when only one row shows, and nothing when neither does. Never on Android (its silent mode leaves media playing) or the web. No prop: every game gets it. A first wording ("Sound and music are muted while silent mode is on") wrapped to two lines on a 402pt iPhone. Seen on HexFleet's iOS 27 simulator with this file copied into its installed hud. Tested in `BaseSettingsDialog.test.tsx`. Released in 0.31.1.

## Profiles row in Settings (2026-11-20, released in 0.36.0)

Jay's call while designing online profiles (HexFleet's `ONLINE.md` section 9): the Profiles screen should be one tap from every cog in every game, not only behind a seat picker's Manage row. `BaseSettingsDialog` takes `onShowProfiles`, which adds a "Profiles" row ("Add or edit players", `account-multiple-outline`) right under How to Play, hidden when omitted. Like How to Play, the press calls `onDismiss()` first and then the callback, and a game leaves it off over a match in play. hud can't know a game's routes, so the game wires it (`router.push('/profiles')`).

**`profilesRow`** (2026-11-20, released in 0.37.0; Jay: Settings should go "straight to editing your selected profile"): a `ProfilesRowLook` (`label`, `caption`, `icon`) in place of the row's fixed Profiles / Add or edit players / `account-multiple-outline`, so `@tastic/shell` can say "Profile" over seat 1's name and open its Edit Profile screen (the roster when seat 1 is Guest). Its accessibility label is the label and caption together. Test: `BaseSettingsDialog.test.tsx`' "says whose profile the row opens".

- **Tested** in `BaseSettingsDialog.test.tsx` (hidden when omitted, its place after How to Play and before Appearance, dismiss then open). README documents it as 0.36.0+.
- **Seen** in HexFleet's web build at phone size, with this file copied over HexFleet's installed hud and HexFleet's Settings passing the prop for the check (both put back after): the row under How to Play, and a tap closing Settings and opening Profiles.
- **Downstream once it's released:** `@tastic/shell`'s `SettingsDialog` passes it from Home and the loadout (CardTastic, DragonHoard, DuelTastic, Hangman, HellFleet, Labyrinth and PuckTastic get it through the shell), and the games with profiles that render their own Settings pass it themselves: ArcheryDuel, HexFleet, Minesweeper and OttosOrchard. Asteroids and RampantRats have profiles but no hud Settings dialog yet, so they get the row when they get one.

## Settings' header is compact on every screen (2026-12-05)

Jay, on PuckTastic's Settings (the cog at 64 over SETTINGS): "I think I much prefer the compact settings header and want it to be the default". `BaseSettingsDialog`'s header is the compact one (the cog at 32 beside a `headlineSmall` title, `DialogHeader`'s `compact`) on every screen, where until now it was compact only in a short space (`isCompactDialogHeight`). `compactHeader` (0.43.0, How Big?'s, which passed `true`) now defaults to `true`; `false` gives back the old rule, the full header wherever there's room. How Big?'s `compactHeader` is now redundant (harmless; drop it on its next hud bump). Only Settings changed: `ConfirmDialog` (Quit Match?, Paused, the update prompt), the How to Play guide and the apps' result cards keep the height rule. Tests: `BaseSettingsDialog.test.tsx` (compact upright and sideways by default; `false` full upright, compact sideways).

## Appearance's segments through feedback-press (2026-12-16, released in 0.46.0, needs @rific/auto-paper 0.16.0)

Jay, from AtlasTastic: every pressable should be feedback-press's "so that they follow the sound and haptic settings". Settings' Appearance picker was auto-paper's, drawn with Paper's `SegmentedButtons`, so a tap there never clicked or ticked. `BaseSettingsDialog` now hands `AutoAppearancePicker` feedback-press's `SegmentedButtons` (`segmentedButtons`, new in auto-paper; pinned in `BaseSettingsDialog.test.tsx`, and the feedback-press mock has a `SegmentedButtons`). auto-paper 0.16.0 went out first and is the devDependency and the peer floor (>=0.16.0, from >=0.13.0), so 0.46.0 is a minor. The README's settings section says every press in the sheet goes through feedback-press. `PressAwayOverlay` stays a plain `Pressable` on purpose: a tap away closes a menu, it isn't a button press.

## A Rules row in Settings (2026-12-17, unreleased: 0.48.0)

Jay, in AtlasTastic, of Home's info button on each game: "I'm starting to think that info button doesn't need to be on the main menu anymore... the how to play is reachable in settings in game and in loadout", then "I want to turn it off by default actually. I think I made that decision BEFORE making it reachable in settings", and yes to a Rules row in Settings with it, since AlphaTastic's rules sheets and CardTastic's two-player games' rules opened only from that button. `BaseSettingsDialog` takes `onShowRules`: a Rules row ("Every rule of the game", the `information-outline` icon the Home button had) under How to Play and above Profiles, a navigation row like them, closing Settings before it calls the opener. `@tastic/shell` 0.35.0 passes it for a game with a `Rules` sheet, in its loadout and over a match. Pinned by `BaseSettingsDialog.test.tsx`' two Rules cases (left out without it; after How to Play, dismiss then open).

## An About section in Settings: `links` (2026-12-29, unreleased: 0.54.0)

Jay: "I'm wondering if my apps should link to each other, or to the website", then "Yes, build it" to one link from every app to the website, and none from app to app. Until then no game opened any page of ours, the privacy policy included, which guideline 5.1.1(i) requires inside the app as well as in the listing. `BaseSettingsDialog` takes `links` (`SettingsLinks`: `moreGames`, `support`, `privacy`, each optional) and draws ABOUT under `children` and over VERSION.

- **One More Games link, never a list of the games here:** a list would need a release of every app whenever a game is added, and App Review declined three of the games under guideline 4.3 as too similar to Jay's other apps, so they aren't put side by side in one.
- **No address of ours is in this package:** `@tastic/shell` fills in the hub's for its packs, HexFleet and How Big? pass their own.
- **`Linking.openURL`, not an in-app browser:** no new dependency or native module, and on the web it opens a tab, so a match in play isn't left. A rejected open shows the address in the info card.
- The trailing `open-in-new` icon marks a row that leaves the app; How to Play, Rules and Profiles have none.
- Tests: `BaseSettingsDialog.test.tsx`, "the About section". README: Integrating BaseSettingsDialog.

## Settings as a full page: `presentation='page'` (2026-12-29, unreleased: 0.54.0)

Jay: "Settings needs to have a full screen option. Some of my apps / games have a lot of settings and should just have a full page instead of scrolling in a little dialog". He had first asked on 2026-11-30, and it was lost. `BaseSettingsDialog` takes `presentation`, `'dialog'` by default. Decided: any app whose settings have to scroll in the dialog takes the page (Jay, the same day: "the bar should be low"), so `@tastic/shell` always does, and the dialog is for the few whose rows fit (Minesweeper, Otto's Orchard).

- **Over the screen, not a route:** it keeps `visible`/`onDismiss`, so no app changes how it opens Settings, and a game in play stays mounted under it with whatever hold it already has for the dialog. The cost: iOS has no swipe back on it, and the browser's Back leaves the screen under it, as with the dialog.
- **How it's drawn:** auto-paper's `Dialog` with its card stretched over the window (absolute, `alignSelf: 'stretch'`, past the wrapper's insets by negative `top`/`bottom`, square, never blurred; without `stretch` the web sized it to its content and nothing scrolled). Its width is the window's in points, never `100%`: React Native's default layout mode takes a percentage on an absolute box from inside its parent's padding, 64 points short here, which keeps the fade, the portal and Android's back; inside it `BaseStatsScreen`, so Settings, Stats and Profiles are one kind of page, landscape layout included.
- **On the theme's `surface`, not `BaseStatsScreen`'s black or white:** the dialog's card is that surface, and every app's own rows were drawn to read on it. A game's `DialogSurface` isn't drawn on the page.
- **`rows` is one element for both,** so a row added to one can't be missing from the other.
- **Status bar:** nothing here can set it (each screen's options own it), so the app does; @tastic/shell does for a pack with a `Backdrop`.
- Tests: `BaseSettingsDialog.test.tsx`, "as a page (presentation)".
