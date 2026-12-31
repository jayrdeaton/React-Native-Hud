# @tastic/hud

Visual component kit for local-multiplayer React Native games - inline (non-modal) popovers,
dropdowns, color pickers, gauges, ready buttons, and dialogs. Every interactive piece stays scoped
to one player's own zone on a shared screen, so it never blocks the rest of the screen the way a
full-screen modal would.

Works inside a [`@tastic/split-screen`](https://github.com/jayrdeaton/react-native-split-screen) zone:
that package's two-player layout engine turns player 2's half 180° to face them on a face-to-face
screen, and the popovers here draw in place, so they turn with it. Both sit on
[`@tastic/core`](https://github.com/jayrdeaton/react-native-game-core); split-screen never imports this
kit, and this kit imports split-screen only for `useZoneClampedAlign`, an optional peer. The OS turns
the screen itself (see Rotation below).

## Why not a modal?

A full-screen `Dialog` blocks the whole screen. In a two-player lobby that's a non-starter - player
2 can't touch anything while player 1's color picker is open. Every popover here renders **inline**,
as an absolutely-positioned sibling of its own trigger, so it never blocks anything outside its own
corner of the screen.

## What's in here

- **`usePopoverHost()`**: tracks which *one* popover (by id) is open within a group, so opening one
  closes any sibling already open in the same group.
- **`PopoverBody`**: the low-level popover shell (position, caret, alignment). `SectionedDropdown`
  and `InlineColorPicker` are built on it. Its box keeps a press on its own background, its padding or a
  heading (0.45.0+), so a page that closes its menus on a press nothing else takes doesn't close one from
  inside it; its rows still take their own presses. With the box aligned left or right, the caret keeps its
  base clear of the box's rounded corner (`cornerRadius`, 12 by default, every fleet menu's), so a
  narrow trigger gets a clean outline instead of a jagged notch where the caret crosses the curve.
  `side` (`'left'` or `'right'`, 0.44.0+) opens the box beside its trigger instead of above or below
  it, 8pt clear of it, its top `sideOffset` below the trigger's top (negative: above it), with its
  caret on the near edge pointing sideways at the trigger's middle (`triggerHeight`, which defaults to
  `triggerSize`, says where that is); `useAutoAlign` with `beside` hands back both. `hidden` lays the
  box out but draws none of it and takes no touches, for a caller measuring its content before placing
  it. `shift` (0.45.0+, default 0) slides the box sideways from where `align` puts it, positive to its
  right, with the caret moved back the other way so it still points at the trigger; `useAutoAlign`
  hands it back when the box needs it to stay in its room.
- **`useAutoAlign`**: measures a trigger's actual on-screen position and picks where a popover opens
  from it without crossing the safe area (the device's insets from react-native-safe-area-context's
  provider, plus a 12pt margin; the window's edges outside a provider): below it if the whole popover
  fits there, else above it if it fits there, else whichever has more room, with a `maxHeight` for the
  caller to cap content and scroll. Horizontally (left/right/center) it centres on the trigger unless
  that runs past one side. Where even the side it's aligned to runs past the other side (a narrow room:
  a quarter of a party, half of a side by side pair), it hands back a `shift` (0.45.0+) that slides the
  box back inside, by as little as it takes, or centres it on the room where it's wider than the room
  (though never past the safe area's own sides); a box that slides keeps its caret at least 24pt in from
  its corners. With `{ minWidth, heightAt }` (0.45.0+) a box wider than its zone itself (the window, or
  a quarter or half of one) is drawn narrower, at the room's width but never below `minWidth`: the
  result's `width` says how wide (absent where it keeps the width asked for), and `heightAt(width)`
  gives its height at that width, so above or below is chosen for the box as drawn. One that fits its
  zone by running into the 12pt margins keeps its width. An optional `bounds` View (a scroll view that clips the popover) stands in
  for the window's edges. `useAutoAlign(open, width, height, bounds, { beside: true })` (0.44.0+) also
  lets a popover that fits neither above nor below open to the trigger's left or right, whichever has
  more room, slid up or down to stay in the safe area and capped to its height if it's taller still:
  the result's `side` and `sideOffset` are then set (`PopoverSide`, `PlacementOptions` are exported).
  Only for a caller that draws that, by handing both to `PopoverBody`; without the option `side` is
  never set. Its `triggerRef` holds a `ViewInstance` (a View's instance in React Native's legacy and
  strict types alike).
- **`SectionedDropdown`**: a popover holding any mix of single-select ("pick one", radio-style) and
  multi-select ("pick some", checkbox-style, optional all/clear footer) sections, divided by rules.
  The open menu is headed by its `title` (0.39.0+): small bold capitals in the rows' muted color and
  font, with a game's label lettering (`LetteringProvider`'s `label`) laid over them. It defaults to
  `accessibilityLabel`, the name every trigger already gives its setting, so every menu is titled with
  no change; pass a `title` of its own, or `null` for none. A section can carry a `title` too, a
  heading in the same style under the divider above it, for one the menu's title doesn't name. The trigger shows the selected option's
  icon when the menu is one single-select section; `staticIcon` keeps `icon` there instead, for a
  setting whose options' icons another trigger in the row shares (Air Hockey's puck size and paddle
  size). `ControlSchemePicker` takes `title` too ('Control scheme' unless given). A single-select
  section's `takenValue`, or `takenValues` for several other seats' (0.42.0+), keeps those options in the
  menu, disabled; `ControlSchemePicker` takes both. `disabled` (0.49.0+) keeps a whole row or dial in its place,
  dimmed and not opening, for a setting that doesn't apply just now, so the rows around it don't move. The menu is one width whatever its options say, so it never
  scrolls sideways. A long menu never runs into the safe area (0.44.0+): it opens below or above its
  trigger where the whole of it fits, else beside the trigger (to the left or right, whichever has
  room), else in the most room there is, scrolling its rows under a title that stays put. It's placed
  by its real height: the first time a menu opens it's laid out unseen and measured, a frame or two
  before it shows, and every later open uses that height at once. Inside a `@tastic/split-screen`
  zone it stays in the player's own half and opens the right way for player 2's turned one, with no
  `alignOverride` (it places itself with `useZoneClampedAlign`).
- **Dial measurements** (0.45.0+, also in `@tastic/hud/chrome`, with no Skia): `DIAL_SIZE` (44, a dial's
  trigger and its gauge's `size`), `DIAL_ICON_SIZE` (22, its glyph), `DIAL_ARC_GAP` (2, from the trigger's edge
  to the ring's center line, so its radius is `DIAL_SIZE / 2 + DIAL_ARC_GAP`), `DIAL_LIT_WIDTH` (7) and
  `DIAL_UNLIT_WIDTH` (3), a lit and an unlit dash's stroke, `DIAL_UNLIT_OPACITY` (0.35) for the unlit ones,
  `DIAL_DASH_GAP` (9, the space between two dashes along the ring's center line; the dashes have round ends, which
  reach half their stroke into it) and `DIAL_LABEL_GAP` (12, from a list row's dial to its label).
  `SectionedDropdown` and `TriggerGauge` draw from them, so a control set beside the dials can take their size
  (`@tastic/shell`'s Players button).
- **`OptionGroup`** (0.44.0+): a game's settings drawn either way from one description. Put its
  `SectionedDropdown`s inside one and set `compact`: `true` lays them as dials in a wrapping, centered
  row (`gap`, 20 by default); `false` unfolds each dial into a full-width row, the form with room (a
  loadout with one person), so the list shows what 2 Player's dials mean. One row per dial, never split
  by section: it leads with the dial's own face (its gauge, lit at the pick, round the pick's icon, or
  `icon` where the dial shows it), its name (the dropdown's `title` or `accessibilityLabel`) over a
  caption, in the theme's font as the Settings sheet's rows, then the pick and a chevron. Tapping it
  opens the dial's own menu, under the dial's own id, which closes on a pick as the dial's does
  (`autoDismiss`). The pick is the first section's, with what each untitled section after it has
  picked ("Classic + Rink"); the caption names each titled section after the first by its title and
  pick ("Tip-off: Face-Off"), or with none is the pick's description. A dial of one on/off option (a
  `multi` section of one, like a Rink toggle) is a toggle row instead, as the Settings sheet's Keep
  Awake (both on `SettingIcon`): the option's icon (else the dropdown's) on a badge, tertiary while on
  and the surface's variant while off, its label and description, the whole row flipping it, with no
  menu; as a dial it keeps its one-row menu. A multi-select row sums up its picks. The list is full
  width up to `LIST_MAX_WIDTH` (480), centered, so its parent has to let it stretch. A
  `SectionedDropdown`'s own `compact` overrides the group's (`useOptionsCompact` reads it); outside a
  group it's a dial, as ever.

  ```tsx
  <OptionGroup compact={compact} gap={14}>
    <SectionedDropdown id='matchRules' host={host} icon='flag-checkered' accessibilityLabel='Match rules' autoDismiss={false} sections={[
      { kind: 'single', id: 'scoreToWin', options: scores, value: score, onChange: setScore },
      { kind: 'single', id: 'tipoff', title: 'Tip-off', options: tipoffs, value: tipoff, onChange: setTipoff }
    ]} {...look} />
  </OptionGroup>
  ```

- **`OptionActions`** (0.44.0+): a game's Randomize and Reset over its options. Two small icons beside
  the dials (`dice-multiple`, `restore`) and labeled text buttons ("Randomize", "Reset") over the list,
  from `compact` or the enclosing `OptionGroup`. A game draws it above its group, so it passes the
  loadout's `compact`: `<OptionActions compact={compact} onRandomize={onRandomize} onReset={onReset} color={fg} />`.
  `reset` (0.49.0+), `{ label, icon, accessibilityLabel, disabled? }`, draws the second button as something other than
  Reset, for a game with a better place to go back to than its defaults (AtlasTastic's Near Me), dimmed with `disabled`
  where it would change nothing.
  2 Player's `SharedActionBand` keeps its own icons. Also in `./lobby`, with `OptionGroup`.
- **`PopoverBoundsProvider`** (0.44.0+, also in `@tastic/hud/chrome`): hand it a ref to a View (the one
  round a scroll view) and every popover placed inside it with no `bounds` of its own
  (`useAutoAlign`, `useZoneClampedAlign`, so hud's menus and `@tastic/profile`'s pickers) keeps within
  that view, since a scroll view cuts off what hangs past its edges. `usePopoverBounds()` reads it.
- **`InlineColorPicker`**: swatch-grid color popover, columns auto-clamped to 4 or 5 (the default
  `swatches` list is exactly 20 colors, so that's the only range that fills every row completely),
  with an optional `takenValue`, or `takenValues` for several (0.42.0+), taken by other seats (shown disabled, or swappable where
  `allowSwapTaken` is enabled). The trigger itself is a `size`-
  configurable circle showing either an `icon` or a short `tag` (e.g. a saved player identity's own
  initial or emoji) - `tag` renders at a larger ratio automatically when it's an emoji, since an
  emoji glyph reads visually smaller than a bold letter at the same font size. `renderSwatch`
  draws the trigger and each grid swatch in place of the flat fill (told `'trigger'` or
  `'swatch'`; null keeps a swatch flat), and `bounds` keeps the popover inside a scroll view it
  sits in (see `useAutoAlign`).
- **`LabeledDropdown`**: a text-label trigger (an uppercase label and a chevron, in the style of
  `@tastic/profile`'s `ProfilePicker`) opening a list whose selected row fills with the seat's
  `color`, for a choice that reads as "who or what you're playing" rather than a game setting.
  `options` are `{ value, label, icon? }`; `align` forces a horizontal alignment and `alignOverride`
  takes a placement of your own (see Zone-aware popovers). `LABELED_DROPDOWN_POPOVER_WIDTH` (180) and
  `getLabeledDropdownContentHeight(optionCount)` give its popover's size, for computing that placement.
- **`TriggerGaugeHost`**: decorative ring of tick marks around a trigger, showing which option(s) are
  active without opening the popover (`SectionedDropdown`'s trigger draws one). The gauge itself
  (`TriggerGauge`, a Skia component) isn't exported, only its `TriggerGaugeProps` type: the host
  loads it when it mounts, so importing `@tastic/hud` never loads Skia (see Skia on web below).
- **`ReadyButton`**: a per-player or standalone ready toggle: an outline and mono label in the seat's
  color until ready, then filled with it. Over a backdrop (a felt) pass `surfaceColor` (the theme's
  surface) and `dark`: it is then a pill the size of `@tastic/profile`'s chip pill, its label black or
  white in the theme's font, filled with the seat's color (its label in that color's own ink) once ready.
  Under `LetteringProvider` either look's label takes the game's `label` lettering (its font, weight,
  size, case and spacing), like the seat buttons beside it; an explicit `labelFontFamily` still wins
  over the lettering's font, and the label keeps its own color. `label` (0.47.0+) says something else in
  place of READY? and READY ✓ (a button that says what it starts: NEW PUZZLE, CONTINUE), and is what a
  screen reader hears; `accessibilityHint` says what the press does.
- **`PlayerSetupPanel`**: one panel per player slot in a local-multiplayer loadout/lobby screen: one
  seat button, an optional caller-rendered `secondPicker` slot under it, and a `ReadyButton` for human
  seats. A human seat's button is `@tastic/profile`'s `ProfilePicker` and a non-human (CPU) seat's is
  its `OptionPicker` (the difficulty levels), each with the seat's color behind a Color row at the top
  of the same dropdown. A seat with neither picker wired shows a plain label and a separate
  `InlineColorPicker` swatch instead. `colorCaption` adds a short line under the Color row while a
  profile is selected (e.g. `'Snake only'`: the pick is kept in this game, not on the profile), and
  `showColor={false}` leaves the Color row out (e.g. a CPU seat set to "None"). `caption` (0.40.0+,
  with `@tastic/profile` 0.29.0+) is a small line over the seat button's label naming the seat
  ("Player", "Player 2"), handed to whichever picker the seat draws. `takenProfileIds` and
  `takenColors` (0.42.0+, with `@tastic/profile` 0.32.0+) mark several other seats' profiles and colors
  taken, as `takenProfileId` and `takenColor` mark one's. `onRemove` and `removeLabel` (0.45.0+, with
  `@tastic/profile` 0.34.0+) add a Remove row at the end of a human seat's menu, in the theme's danger
  red (brighter on a dark menu, so it reads), named `removeLabel` for a screen reader ("Remove Player 2"): it closes the menu and calls
  `onRemove`, which does the rest (a confirm included). Leave them off where the seat can't leave; a
  CPU seat's menu has none.
  Ported from five apps' own near-identical `PlayerSetupPanel.tsx`/`LobbyPlayerPanel.tsx`
  (AirHockey, BoxHockey, Pong, LightCycles, Snake), which had all independently converged on this
  exact skeleton. See "The secondPicker slot" below before wiring up that one prop.
  Five optional props fit it to a host that draws on a backdrop (a felt) with muted profile colors,
  each changing nothing when left unset: `nullLabel` (the no-profile row's label in the seat button's
  dropdown, e.g. `'Guest'` beside a `'GUEST'` `guestLabel`), `previewValue` (how the seat's color is
  drawn: the button's chip, its Color row and swatches, the fallback swatch, the plain label and the
  Ready button, while `color` and what `onColorChange` receives stay the saved values), `triggerStyle`
  (the seat button's trigger, e.g. a surface behind its pill), `readySurfaceColor` (the Ready button's
  pill look, `ReadyButton`'s `surfaceColor`) and `useSeatPickerAlign` (a placement
  hook of the host's own for the seat button's dropdown, in place of `useZoneClampedAlign`; it was
  added for a screen turned by `@tastic/core`'s old drawn rotation, which nothing does since core 0.15,
  so a host may no longer need one. Leave it unset inside a split-screen zone, and keep the same hook
  for the panel's life. It's called with a fourth argument since 0.45.0, `PlacementOptions` with
  `minWidth` and `heightAt`, which a host's hook passes on: the seat menu narrows to its room down to
  `@tastic/profile`'s `PICKER_MENU_MIN_WIDTH`, 180, where a side by side half or a quarter is narrower
  than its 220).
- **`CornerActionButtons`**: Back (top-left) + Settings (top-right) icon buttons fixed at a
  screen's rotated corners. This isn't just a loadout/lobby-screen convention - it's the right
  default for *any* screen with top-corner icon buttons, home screens included: every app in the
  fleet still hand-rolls its own trophy/cog `IconButton` pair on the home screen specifically
  instead of reusing this component there, a real (if minor) missed-reuse case worth fixing next
  time one of those screens gets touched. Not the right fit for a screen where the top corners fall
  *inside* one player's own rotated zone (two-player face-to-face) - see `SharedActionBand` for
  that case instead. Each button's touch target is its own 40pt box. Pass the optional `hitSlop`
  (a number or `Insets`, forwarded to both buttons) to grow it without changing anything visible:
  `hitSlop={4}` makes a 48pt target, and the glyphs and press ripple stay as they are. It needs
  `@rific/feedback-press` 0.13.0 or later, whose `IconButton` makes `hitSlop` reach past Paper's
  clipped box (older versions silently ignore it). Omit it to keep the 40pt target. Leave room for
  it: the slop reaches past each button's box, and where it overlaps another touch target,
  whichever is drawn on top gets the press.
- **`CornerStatusBadges`** (main entry only): a quiet 30pt round badge per seat (a dark translucent
  fill, a 16pt near-white icon), pinned 12pt in from a screen corner, holding one icon or nothing.
  It has no opinion on what the icon means (a held power-up in LightCycles and Snake, where it came
  from, or any other per-seat status that's one icon or none). Seat 1 always takes a bottom corner and seat 2 a top one: with `orientationMode='faceToFace'`
  seat 1 is bottom-left and seat 2 top-right whatever `p1OnRight` says; with `'sideBySide'` both
  badges take the right-hand corners when `p1OnRight` is true and the left-hand ones when it's false.
  Omit `p1` or `p2` to draw no badge for that seat; pass `{}` (no `icon`) to draw it empty. It takes
  no touches.

  ```tsx
  import { CornerStatusBadges } from '@tastic/hud'

  <CornerStatusBadges orientationMode={orientationMode} p1OnRight={p1OnRight} p1={{ icon: p1Powerup?.icon }} p2={{ icon: p2Powerup?.icon }} />
  ```
- **`StaggeredWord`** / **`getStaggeredWordDuration`** - the letter-by-letter stagger-in animation
  every app's own hero-title screen had hand-rolled independently, identical down to the same 45ms
  stagger, 320ms per-letter duration, and back-ease overshoot. Renders one word/line at a time - a
  caller stacking several words (AirHockey's "AIR"/"HOCKEY", LightCycles' "Light"/"Cycles") renders
  more than one `StaggeredWord` and threads `startIndex` through so the whole wordmark reads as one
  continuous cascade instead of each word restarting its own stagger from zero.
  `getStaggeredWordDuration(letterCount)` is the matching total-duration formula, exported as a
  plain function rather than something read off a ref or hook, so a caller's own follow-on
  animation (a paddle rally, a bouncing puck, a looping trail) can compute once, outside render,
  when the lettering has mostly landed.
- **`PressAwayOverlay`**: an invisible full-bleed tap-catcher for press-away-to-close. This is the
  one piece that needs care in a split-screen layout - see below.
- **`BaseSettingsDialog`** / **`BaseStatsScreen`** / **`ConfirmDialog`** - shared shells for the
  settings sheet (or full page), an achievements/stats screen, and a plain confirm-or-cancel dialog, each factored
  out after being independently copied into several games. `BaseStatsScreen`'s title takes a game's own lettering (`titleStyle`, over `titleVariant`). `BaseStatsScreen`'s header arrow is labeled 'Back' for screen readers (`backLabel` to change
  it) and takes the same opt-in `hitSlop` as `CornerActionButtons`. In a window wider than tall it has no
  header band: the arrow stands in the window's corner, beside a page that runs its whole height, with the
  title as the page's first line, scrolling away with it. `tabs` is the page's own tabs (a Paper
  `SegmentedButtons`), first on it; sideways they take the title's place, since the picked one says the same.
  `maxContentWidth` caps the page's width there, centered; use it rather than a `ScreenFrame`'s, which would
  bring the arrow in from the corner with the page. On Android its page drops the
  children scrolled past its edges (`removeClippedSubviews`), so a long stats page scrolls smoothly on a
  budget phone. They're dropped by their own bounds, so nothing on the page should hang outside its own
  box but a menu (`PopoverBody`, which every picker here and in `@tastic/profile` opens): while one is
  open the page holds still on Android, so its row can't scroll away and take it. On Android, back while a
  `ConfirmDialog` is open calls its `onCancel` and goes no further (with no `onCancel`, it does
  nothing), so it never reaches the screen underneath.
- **`UpdateToast`** (0.55.0+): a drop-in background updater. Mount it once, inside `@rific/toaster`'s
  `ToastProvider` (an app's root layout, beside its `Toaster`). It runs its own `@rific/updater`
  `useUpdater()`: an update downloads quietly, on launch and on coming back to the app, then a toast says
  "Update Ready" for 15 seconds and a tap on it restarts the app into the update. One that isn't tapped
  loads on the next fresh launch by itself, and each update is said once. Its one prop is `hold`: true
  while a match is on, it says nothing, takes down a toast that's already up, and says it once `hold` is
  false again, so a stray tap can't restart the app in the middle of a game. A failed restart is said in
  a toast too (the toaster's `useUpdateErrorToast`). It replaces `UpdateDialog`, a Restart/Later dialog
  that opened over whatever was on the screen.

  ```tsx
  import { UpdateToast } from '@tastic/hud/chrome'

  <ToastProvider paper={RNPaper}>
    <App />
    <Toaster position='top' />
    <UpdateToast hold={inMatch} />
  </ToastProvider>
  ```
- **`OverlayCard`** / **`OverlayBackdrop`** / **`useOverlayCardColors`** - the card and dim behind
  `ConfirmDialog` and the how-to-play guide, in the app's own theme colors and blurred when the
  player's Blur setting allows it. See Overlay cards below.
- **`DialogHeader`** / **`useCompactDialog`** / **`DialogHeaderStyleProvider`** - the one header every
  dialog opens with (an icon beside a bold title in the theme's primary), the rule for a short space,
  and a quiet style a game can set for all of them at once. See Overlay cards below.

## Rotation

Nothing in this package turns. The OS turns the screen (since
[`@tastic/core`](https://github.com/jayrdeaton/react-native-game-core) 0.15), so every component lays
out against the window as it is, and `@tastic/split-screen`'s `DualZoneLayout` turns player 2's half
180 for a face-to-face screen, which the popovers drawn inside it turn with. `ContentGutter` (below)
caps against the window's own width.

Up to 0.33 this package followed `@tastic/core`'s drawn rotation (a portrait-locked app drawing its
landscape layout turned 90 or -90) and could turn its own pieces. 0.34 removes all of it:

- The `rotation` prop is gone from `SectionedDropdown`, `InlineColorPicker`, `ControlSchemePicker`,
  `BaseSettingsDialog`, `BaseStatsScreen`, `ConfirmDialog`, `UpdateDialog` (now `UpdateToast`), `GuideProvider` and
  `HowToPlayDialog`, and `colorRotation` from `PlayerSetupPanel`. Up to 0.33, `SectionedDropdown`,
  `InlineColorPicker`, `BaseSettingsDialog` and `BaseStatsScreen` defaulted to core's `useRotation()`,
  which core 0.15 made always 0 and core 0.18 removes, so this package needs `@tastic/core` 0.15 or
  later.
- `useAutoAlign(open, contentWidth, contentHeight, bounds?)` and `useZoneClampedAlign(open,
  contentWidth, contentHeight)` lost their `rotation` argument, so `useAutoAlign`'s `bounds` is now the
  fourth. `useCompactDialog()` and `getGuideCardSize(windowWidth, windowHeight)` lost theirs too.
- The `PopoverRotation` and `GuideRotation` types are gone.
- `RotatedFrame` is now `ScreenFrame` (below), without `rotation` or `rotatedSafeArea`.
- `BaseSettingsDialog`'s Lock Orientation row and its `lockOrientation`/`onLockOrientationChange`
  props are gone: with the OS turning the screen there's nothing for the app to pin.
- `ContentGutter` and `useCompactDialog` read the window (`useWindowDimensions()`), where they used to
  read core's `useRotatedWindowDimensions()`.

### `BaseSettingsDialog` lays out in its own frame

The settings sheet renders through one Paper `Portal` into a pass-through `ScreenFrame` (below) with
its own `Portal.Host`, and the Dialog and its update and info cards portal into that host, so the
cards opened from the sheet share one host with it. The frame is mounted at the first open and kept,
so the sheet's close fade plays out.

This needs `@rific/auto-paper` 0.12.2 or later: the Dialog's own body now renders at the portal host,
and only 0.12.2+ mounts that host inside auto-paper's own contexts (blur, Reanimated, defaults).

### `ScreenFrame`

A frame that fills its parent, for a screen or overlay that wants its own `Portal.Host`, pass-through
touches or a capped column:

```tsx
import { ScreenFrame } from '@tastic/hud'

<ScreenFrame portalHost maxContentWidth={640}>
  <StatsList />
</ScreenFrame>
```

- `portalHost`: mount a Paper `Portal.Host` inside the frame, so dialogs lay out in it. Must be static
  per call site: flipping it remounts the contents.
- `passThrough`: let touches fall through the frame's own boxes, for a frame laid over other content.
- `maxContentWidth`: cap the centred content column, in a landscape window only.

Up to 0.33 this was `RotatedFrame`, which also took `rotation` and `rotatedSafeArea` (insets remapped
onto a turned frame's edges). Rename the import and drop both props.

## The press-away pattern (read this before wiring it up)

A single full-screen `PressAwayOverlay` works fine for a one-player screen. It does **not** work
for a two-player split screen: if player 1's press-away covers the whole screen, then any tap on
player 2's side - even one that has nothing to do with player 1 - falls through and closes player
1's popover. That defeats the point of letting both players drive their own settings at once.

The fix is two overlays with an asymmetric relationship, not two independent halves:

```tsx
const p1Host = usePopoverHost()
const p2Host = usePopoverHost()

return (
  <View style={styles.container}>
    {/* Player 1's overlay covers the ENTIRE screen. This is correct even though player 1 visually
    only owns "their side" - any shared-settings row that reads as "player 1's" (see your own
    layout) may not stay confined to a literal half of the screen, and this overlay needs to cover
    everywhere player 1 might have something open. */}
    <PressAwayOverlay active={p1Host.openId !== null} onPress={p1Host.close} />

    {/* Player 2's overlay is scoped to just their own zone (half the screen, whichever side
    they're on - see @tastic/split-screen's panelLayout for how to size this) - and, being a later
    sibling, it paints on top of player 1's overlay within that rect, so a tap there is always
    player 2's to own.

    Critically: this has to mount whenever EITHER host is open, not just p2Host. If it only mounted
    for p2Host, then closing player 2's popover would unmount it - exposing player 1's full-screen
    overlay underneath for the rest of that render, and the next tap anywhere on player 2's side
    (even if player 2 has nothing open) would fall through and close player 1's popover instead.
    Mounting it any time p1Host is open too "shields" player 2's zone from player 1's overlay
    unconditionally; its onPress (p2Host.close) is just a harmless no-op when p2Host is already
    closed. */}
    <PressAwayOverlay active={p1Host.openId !== null || p2Host.openId !== null} onPress={p2Host.close} style={styles.p2Zone} />

    {/* Real content goes after both overlays - plain paint order (later siblings on top) is what
    keeps every real trigger/button directly tappable; only genuinely empty space falls through to
    the overlays above. */}
    <Player1Panel host={p1Host} />
    <Player2Panel host={p2Host} style={styles.p2Zone} />
  </View>
)
```

The general rule for N players: the "owner" of the broadest zone (usually whoever's panel absorbs
your shared/global settings) gets the whole-screen overlay; every other player's zone-scoped overlay
must stay mounted (shielding, if not actually closing anything) whenever *any* host with broader
reach is open - not just their own.

## Integrating BaseSettingsDialog

`BaseSettingsDialog` is a shared shell, not a drop-in screen - every one of the five consuming apps
(AirHockey, BoxHockey, Pong, LightCycles, Snake) wraps it in its own local
`src/components/SettingsDialog.tsx` adapter rather than rendering it directly from a route. The
adapter's whole job is to bridge whatever local settings mechanism the app uses onto this package's
fixed prop contract - it should carry no UI of its own beyond that plumbing.

That local mechanism genuinely varies per app: one threads a `settings`/`setSettings` pair in as props
from a caller-owned settings object, another reads the same shape off its own hook, another reads and
writes Redux state directly inside the adapter. `BaseSettingsDialog` doesn't care which of these an app
uses: sound, haptics, appearance, update-checking and Keep Awake are identical across every app and
read their own shared settings, so `deferBottomEdgeGestures`/`onDeferBottomEdgeGestures` is the only
setting an adapter actually needs to source itself, however it does that. The pair is optional: omit it
and the Edge Guard row doesn't show.

The Edge Guard row ("Require second swipe") shows on iOS and Android, never on the web. The setting does
nothing on its own: on iOS the app passes it to `@tastic/edge-guard`'s `useEdgeGestureGuard`, and on
Android it spreads `edgeGuardScreenOptions(setting)` over its play screen's options. An app that wires
only the iOS half shows a row on Android that does nothing. `@tastic/shell` wires both for its packs.

The Keep Awake row reads `@rific/core`'s Keep Awake setting (`useKeepAwakeSettings()`), the same way
the Sound row reads `@rific/feedback-press`. It shows on touch-first devices (`@tastic/core`'s
`useIsTouchPrimaryDevice()`) in any app whose `KeepAwakeProvider` was given `expo-keep-awake` (`useExpoKeepAwake()` returns
it), and is hidden otherwise. The app opts in once at its root and calls `useKeepAwake('game')` on the
screen that should stay awake; see `@rific/core`'s README for the bridge.

Every adapter also passes `version={release.otaVersion}` (so the dialog's own update-check button
knows what it's currently running) and `onUpdateError`, wired to a real `useToast()` call. Wire this
one up - an adapter that leaves `onUpdateError` unset silently swallows a failed update check
instead of surfacing it anywhere, which is a real bug this fleet actually shipped in one app before
being caught and fixed. If your app has no toast system, route it to whatever your own
error-surfacing convention is; just don't leave it as a no-op. When the check finds an update, the
Restart/Later card it opens says when the update was released the way a person would, to the minute in
the device's own locale: "Released today at 10:18 AM", "Released yesterday at 4:05 PM", "Released Nov 14
at 9:30 AM", with the year only when it isn't this one. An update the app has already downloaded
(`UpdateToast`) is found here too, so this is where to restart into one whose toast has gone.

A minimal adapter, following the shape every current one uses:

```tsx
export function SettingsDialog({ visible, onDismiss, settings, setSettings }: SettingsDialogProps) {
  const { error } = useToast()

  return (
    <BaseSettingsDialog
      visible={visible}
      onDismiss={onDismiss}
      version={release.otaVersion}
      deferBottomEdgeGestures={settings.deferBottomEdgeGestures}
      onDeferBottomEdgeGestures={(value) => setSettings({ deferBottomEdgeGestures: value })}
      onUpdateError={(message) => error('Update check failed', message)}
    />
  )
}
```

A game with music passes `showMusic`, which adds a Music toggle beside Sound and Haptics. It flips
`@rific/feedback-press`'s Music setting (`useMusicSettings`, 0.14.0+), which its `useMusic` tracks
follow; it's apart from Sound, so a player can keep the effects and turn the music off. Hidden unless
asked for, since most games have no music.

On iOS a line under the Sound, Music and Haptics row says that silent mode mutes Sound and Music
("Silent mode mutes sound and music", or just the one that shows).
`@rific/feedback-press` plays both in the ambient audio session, the convention for game sounds, so
silent mode mutes them; a player who doesn't know that takes the sound for broken, and iOS gives apps
no reliable way to read the switch, so the rows can't grey themselves out. Always shown on iOS while
either row is, never on Android (its silent mode leaves media playing) or the web.

`presentation='page'` (0.54.0+) fills the window instead of opening a card over the screen, for an app with
more settings than a card should scroll through:

```tsx
<BaseSettingsDialog presentation='page' visible={open} onDismiss={close} version={release.otaVersion} />
```

It has the same rows in the same order, on `BaseStatsScreen`'s layout: a Back arrow beside the title in
place of Done, and in a window wider than tall the arrow in the corner with the rows in a 640pt column.
It still opens and closes with `visible` and `onDismiss`, over whatever screen it's opened from, so it
needs no route and a game in play stays mounted under it. Android's back button closes it. The default is
`'dialog'`. The page runs under the status bar on the theme's `surface`, so an app whose status bar is
styled for something else (light text over a dark table, in light mode) has to restyle it while the page
is up; `@tastic/shell` does that for its packs.

`links` (0.54.0+) adds an ABOUT section under the app's own sections, over the version, with a row for
each page given: More Games, Support and Privacy Policy. A row opens its page in the browser (a new tab
on the web, so a game in play stays where it is) and Settings stays open behind it. If nothing on the
device can open a web page, a card gives the address instead. Leave a page out to hide its row, or
`links` to hide the section. Pass at least `privacy`: the App Store requires a link to the privacy policy
inside the app as well as in its listing (guideline 5.1.1(i)).

```tsx
<BaseSettingsDialog
  // ...
  links={{
    moreGames: 'https://games.example.com',
    support: 'https://games.example.com/support',
    privacy: 'https://games.example.com/privacy'
  }}
/>
```

The type is exported as `SettingsLinks`, from the main entry and `./chrome`.

A game's own settings go in two slots. `children` renders between Appearance and Check for Updates
(board options, CPU difficulty, a stats backup). `leading` (0.29.0+) renders first, above every shared
row, for what someone opening Settings from that game is most likely there for (its rules); when it's
given, the shared rows get a GENERAL label under it (from 0.43.1, only when there's a shared toggle row to head: an app with none, How Big? on the web, gets neither the label nor an empty group's gap). Omit `leading` (or pass `null`) and the sheet is
exactly as before. The shared rows that read their own state take explicit opt-outs instead:
`hideSound`, `hideHaptics`, `hideAppearance` and `hideUpdateCheck` (all default `false`).

Every press in the sheet goes through `@rific/feedback-press`, so it plays the press sound and haptic and
follows the Sound and Vibrate settings: the rows, Done, and (0.46.0+) the Appearance picker's segments,
feedback-press's `SegmentedButtons` handed to `@rific/auto-paper`'s picker (its `segmentedButtons`, which
needs auto-paper 0.16.0 or later).

The header is `DialogHeader`'s, the cog beside the title, on every screen (0.44.0+; it was the cog over a
large title wherever there was room). The `compactHeader` prop (0.43.0) is gone: drop it.

A game whose full rules are a sheet of their own passes `onShowRules` (0.48.0+), which adds a Rules row
("Every rule of the game") under How to Play. Like `onShowHowToPlay`, it's called after Settings closes;
wire it to open the sheet. `@tastic/shell` passes it in a loadout and over a match for a game with a
`Rules` sheet.

A game with player profiles passes `onShowProfiles` (0.36.0+), which adds a Profiles row ("Add or edit
players") under How to Play, so the roster is one tap from every cog instead of only behind a seat
picker's Manage row. Like `onShowHowToPlay`, it's called after Settings closes, and it's wired to the
game's own navigation (`router.push('/profiles')` in the fleet). Leave it off over a match in play, as
with How to Play. `profilesRow` (`ProfilesRowLook`: `label`, `caption`, `icon`, 0.37.0+) changes what
the row says, for a game whose row opens one profile rather than the roster: `@tastic/shell` passes
"Profile" over seat 1's name, opening its Edit Profile screen.

## Overlay cards (`OverlayCard`, `OverlayBackdrop`, `useOverlayCardColors`)

`ConfirmDialog` and `HowToPlayDialog` draw their card and the dim behind it with these, and a game's
own overlay (a result banner, a game-over card) should too, so every card in the fleet looks the same:

```tsx
import { DialogHeader, OverlayBackdrop, OverlayCard, overlayActionStyles, SecondaryButton, useOverlayCardColors } from '@tastic/hud'

function GameOverCard({ onRestart, onQuit }: { onRestart: () => void; onQuit: () => void }) {
  const { fgMuted } = useOverlayCardColors()
  return (
    <OverlayBackdrop>
      <OverlayCard accessibilityViewIsModal>
        <DialogHeader icon='flag-checkered' title='Game Over' />
        <Text style={{ color: fgMuted }}>Score 42</Text>
        <View style={overlayActionStyles.actions}>
          <SecondaryButton onPress={onQuit}>Quit</SecondaryButton>
          <Button mode='contained' onPress={onRestart} style={overlayActionStyles.actionButton}>Play Again</Button>
        </View>
      </OverlayCard>
    </OverlayBackdrop>
  )
}
```

- **Colors come from the app's theme.** Text is `onSurface` (`fg`) and `onSurfaceVariant` (`fgMuted`),
  and the dim is the theme's `backdrop`, the same scrim auto-paper's own `Dialog` uses. The card is the
  Settings sheet's surface: auto-paper's `BlurView` with no elevation (the theme's plain surface, no
  wash of the primary), no border, and the `Dialog`'s corner radius. So every card and the Settings
  sheet look like one family, in each game's palette and light/dark mode.
- **Every dialog opens with `DialogHeader`.** A 32pt icon beside a bold `headlineSmall` title, both in the theme's
  primary (pass `color` for another role, as `ConfirmDialog` does with danger when `destructive`).
  `iconColor` (0.32.0+, on `DialogHeader` and `ConfirmDialog`) colors the icon alone, when it
  shouldn't match the title (a white surrender flag under a red Forfeit title); it defaults to `color`.
  `ConfirmDialog`, the how-to-play guide (titled "How to Play") and `BaseSettingsDialog` all use it;
  an app's own cards should too. It's the same on every screen (0.44.0+; until then a 64pt icon over a
  large title wherever there was room, and the `compact` prop that asked for this form is gone: drop it).
  `useCompactDialog()` still says whether a dialog is in a short space, for a body that tightens there:
  put its `onLayout` on the `OverlayBackdrop`, and it is compact when the space the dialog lays out in is
  under `COMPACT_DIALOG_HEIGHT` (528pt) tall, so a phone held sideways (the guide's smaller art). One-button dialogs end in a single contained
  primary button (`overlayActionStyles.actionButtonSingle`), the Settings sheet's Done included.
- **A game can make every header quiet** with `DialogHeaderStyleProvider`, set once at the app's root
  (above auto-paper's `Provider`, so it reaches the dialogs in its portal host). `tone='quiet'` draws a
  22pt icon beside the title, still in the accent (a destructive dialog's danger, a `ConfirmDialog`'s
  `iconColor`), and the title in the theme's plain text color, in the game's own lettering
  (`titleStyle`, laid over `titleLarge` bold). Color is left only in the small icon and the confirm
  button: for a game where the big colored icon reads as too playful. Settings, every `ConfirmDialog`
  and the how-to-play guide follow it. With `tone='standard'` the header keeps
  its big icon and accent-colored headline, and `titleStyle` only letters the title (a pack's title
  font, AlphaTastic's); the accent always wins over a color in it. Without the provider nothing changes. `useDialogHeaderStyle()` reads it. The provider is exported from
  the main entry, `./chrome` and `./guide` (so an app using only the guide can make its header quiet too);
  `useDialogHeaderStyle` from the main entry and `./chrome`.

  ```tsx
  import { DialogHeaderStyleProvider } from '@tastic/hud'

  const DIALOG_TITLE = { fontSize: 18, fontWeight: '900', letterSpacing: 3, textTransform: 'uppercase' } as const

  <DialogHeaderStyleProvider tone='quiet' titleStyle={DIALOG_TITLE}>
    <ThemeProvider>{/* auto-paper's Provider and the rest of the app */}</ThemeProvider>
  </DialogHeaderStyleProvider>
  ```
- **An app can give the dialogs the player's color as picked** (0.53.0+) with `DialogAccentProvider` (`color`), for a
  theme that darkens it in light mode so it reads as text (auto-paper's `paletteTone`): a yellow player's Restart was
  brown. The main button is filled with it, its label light or dark by auto-paper's `getColorRoles`; the header's icon is
  drawn in it with a thin line of the theme's own shade round it (`iconLine` on `DialogHeader`, which any header can
  take); a how-to-play card's current dot the same; and the title is written in the card's text color. `ConfirmDialog`,
  the how-to-play guide and the Settings sheet follow it; a destructive dialog keeps its danger red. Where the color is the theme's primary already (dark mode, or a color that reads as it is), or without the
  provider, nothing changes. Put it under auto-paper's `Provider`, where the picked color is known: the dialogs read it
  where they're written, not in the portal they're drawn in. A `DialogHeader` on a card of your own is drawn in that
  portal, so hand it colors yourself, from `useDialogAccent()` (`fill`, `onFill`, `text`, `line`). The provider is
  exported from the main entry, `./chrome` and `./guide`; `useDialogAccent` from the first two.

  ```tsx
  import { DialogAccentProvider } from '@tastic/hud'

  <AutoPaperProvider paletteTone={paletteTone}>
    <DialogAccentProvider color={pickedColor}>{/* the rest of the app */}</DialogAccentProvider>
  </AutoPaperProvider>
  ```
- **A game can letter the fleet's titles and labels** with `LetteringProvider` (`title`, `label`), set
  once at the app's root (`@tastic/shell` mounts it from a pack's `titleStyle` and `labelStyle`).
  `title` is laid over `BaseStatsScreen`'s title (a how-to-play card's title keeps Paper's font, to be read
  easily); `label` over the small capital headings
  (`StatSection`'s label and caption, `AchievementCatalogSection`'s, the Settings sheet's sections),
  `ReadyButton`'s READY? and `@tastic/profile`'s picker pills. Without it nothing changes; `useLettering()` reads it. Exported from
  the main entry, `./chrome` and `./guide`. Dialog titles take `DialogHeaderStyleProvider`'s `titleStyle`.
- **A game can make its dialogs of something of its own** (0.51.0+) with `DialogSurfaceProvider` (`surface`, a
  component taking `radius`), set once at the app's root, above its Paper provider (`@tastic/shell` mounts
  it from a pack's `DialogSurface`): a wooden frame round plain paper, say. It's drawn in place of the
  theme's surface on every `OverlayCard` (so `ConfirmDialog`, the how-to-play cards and an app's own cards)
  and the Settings sheet, filling the card behind everything on it and clipped to its corners (`radius`).
  It takes no touches and changes no layout: a frame goes in the 24pt a card keeps clear round its edge. A
  card with one never blurs what's behind it, so paint all of it. Without it nothing changes.
  The provider is exported from the main entry, `./chrome` and `./guide`;
  `useDialogSurface()`, which reads it, from the first two.

  ```tsx
  import { DialogSurfaceProvider, type DialogSurfaceProps } from '@tastic/hud'

  const Framed = ({ radius }: DialogSurfaceProps) => <View style={{ flex: 1, borderWidth: 10, borderColor: '#5B3B22', borderRadius: radius, backgroundColor: '#F4E8D3' }} />

  <DialogSurfaceProvider surface={Framed}>{/* the rest of the app */}</DialogSurfaceProvider>
  ```
- **Its popover menus too** (0.52.0+) with `MenuSurfaceProvider` (`surface`, a `MenuSurface`: a module-level constant), set
  in the same place (`@tastic/shell` mounts it from a pack's `menuSurface`): `SectionedDropdown`'s, `LabeledDropdown`'s,
  `InlineColorPicker`'s and `@tastic/profile` 0.36.0's pickers'. `Surface` (`MenuSurfaceProps`: `radius`, `color`, the
  seat's or the dial's accent, and `dark`) draws the whole box behind the rows, its shadow too, and isn't clipped;
  `edgeWidth` keeps the rows clear of its edge in place of the border (5 at most, or a seat's color page loses a
  column); `fontFamily?` is for a dial menu's rows and every menu's titles, in place of `MONO_FONT`; and `light` and `dark` are
  `{ background, text, muted, edge }`, what's behind the words, the words, the fainter ones, and the caret's color. A
  menu keeps its size, rows and place. Without it nothing changes: black or white with a border. A menu of your
  own reads `useMenuLook({ color, dark, borderWidth })` for its box, words and caret, and goes in a `MenuSurfaceFrame`.
- **And its settings dials** (0.52.0+) with `DialFaceProvider` (`face`, a `DialFace`, a module-level constant; a pack's
  `dialFace` in `@tastic/shell`): `Face` (`DialFaceProps`: `segments`, `litIndices`, `size`, `accentColor`, `mutedColor`) is
  drawn under a dial's icon in place of the gauge ring, on a dial and at the front of a list row, and `iconColor?` is the icon's
  color on it. It may reach `DIAL_ARC_GAP + DIAL_LIT_WIDTH / 2` past the `size` box, as the ring does. With one, a dial
  never loads Skia. `useDialFace()` reads it and `DialFaceLayer` draws it, for a dial of your own.
  Both providers are exported from the main entry and `./chrome`.

  ```tsx
  import { type DialFace, DialFaceProvider, type MenuSurface, MenuSurfaceProvider } from '@tastic/hud'

  const PAPER: MenuSurface = {
    Surface: ({ radius, dark }) => <View style={{ flex: 1, borderWidth: 5, borderColor: '#96693F', borderRadius: radius, backgroundColor: dark ? '#35271D' : '#F4E8D3' }} />,
    edgeWidth: 5,
    light: { background: '#F4E8D3', text: '#332214', muted: '#664E38', edge: '#96693F' },
    dark: { background: '#35271D', text: '#F5E8D4', muted: '#CDB899', edge: '#96693F' }
  }
  const KNOB: DialFace = { Face: ({ size }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#6B4526' }} />, iconColor: '#FFF8EC' }

  <MenuSurfaceProvider surface={PAPER}>
    <DialFaceProvider face={KNOB}>{/* the rest of the app */}</DialFaceProvider>
  </MenuSurfaceProvider>
  ```
- **The secondary action is `SecondaryButton`.** Cancel, Skip, Back, a result card's Quit: outlined,
  labeled in the card's text color (`fg`) instead of Paper's default (the theme's primary), and sized
  as one of the action row's buttons. It takes no theme or seat color, so the contained primary beside
  it is the card's only colored button and a seat's card never shows another seat's color. Every prop
  overrides those defaults; a `style` is laid over the row's button style. `ConfirmDialog` and the
  how-to-play card use it.
- **Blur is automatic.** The card blurs what's behind it when the player's Blur setting is on and the
  app hands `expo-blur` to auto-paper's `Provider` (`expoBlur={ExpoBlur}`). Otherwise it paints that
  raised surface color instead: on Android (`BlurView` needs a blur target there, which a card has
  none of), in an app without `expo-blur`, or with Blur off. Beyond passing `expoBlur`, a game wires
  nothing for this.
- **The Blur setting lives in `BaseSettingsDialog`.** Its APPEARANCE section shows a Blur row under the
  appearance picker that flips auto-paper's own `blur` theme setting, which the settings sheet, Paper
  menus and these cards all follow. The row only shows where blur can actually happen: not on
  Android, not in an app that never passed `expoBlur`, and not with `hideAppearance`.
- **`getOverlayCardColors` is gone.** It returned the old fixed black/white card (`#F2F2F2`/`#111111`),
  which ignored the theme and never blurred. Use `useOverlayCardColors` for a card's text and edges.

## Zone-aware popovers (`useZoneClampedAlign`)

`useAutoAlign` - and everything built on it, including `InlineColorPicker` and `LabeledDropdown` -
only knows about the screen's edges (its safe area). It has no concept of a
`@tastic/split-screen` zone boundary: the shared neutral band between two players' halves, or the
line where one player's zone stops and the other's begins. A popover host that lives entirely
inside one player's zone (rather than centered app-wide, the way `BaseSettingsDialog` is) can end up
choosing an alignment that opens toward the shared band, or overflows past the zone boundary into
the other player's half - not because `useAutoAlign` measured wrong, but because the window edge it
correctly measured against isn't the boundary that actually matters there.

LightCycles hit this for real - its `PlayerSetupPanel`-hosted color/CPU-difficulty pickers live
inside a rotated split-screen zone - and originally built its own local fix for it rather than
waiting for this package to grow zone-awareness. That fix is now `useZoneClampedAlign`, a
first-class export of this package: the same placement as `useAutoAlign`, with the zone's edges
(via `@tastic/split-screen`'s `useZoneBounds()`) standing in for the screen's wherever they're
closer. In a `DualZoneLayout` that's the shared row's edge on the side the zone sits; in a zone with a
whole rectangle of its own (`@tastic/split-screen` 0.7.0's `FourZoneLayout`, a player's quarter) it's
all four edges. Where the zone reports the shared row's middle (`sharedMidY`, split-screen 0.7.2+: face
to face, and a party's quarters), the popover may cover the shared row up to it, never past it, so a menu
opening toward the middle has half the band's room too and never meets a menu from the other side
(0.45.0+); side by side it still stops at the row, and each half's `rect` (split-screen 0.7.2+) keeps its
menus on its own side of the line between the halves. The safe area still bounds the rest. For a zone turned 180° (player 2 face to face)
it decides from that player's side, mirroring the trigger and the limits, since `PopoverBody`'s
'below' is drawn above its trigger there and its 'right' to the trigger's left: so a popover opens
toward player 2 when it can, and its labels are the ones `PopoverBody` needs as they are.
`@tastic/split-screen` is a peer dependency of this package because of this hook specifically - it's
only ever imported if you actually call `useZoneClampedAlign` (or render `SectionedDropdown`, which
places itself with it).

Same signature and return shape as `useAutoAlign`, `bounds` aside (`open`, `contentWidth`,
`contentHeight`, and the same optional `PlacementOptions`, `{ beside, minWidth, heightAt }`, in; `align`, `verticalAlign`, `maxHeight`,
`measured`, `triggerRef`, `shift` where the box slides, `width` where it was narrowed, and `side`/`sideOffset` with `beside`, out - exported as `AlignResult`, see
below) so it's a drop-in replacement anywhere `useAutoAlign` is called directly. Outside a
`@tastic/split-screen` zone (`useZoneBounds()` returns `null`), it's `useAutoAlign`'s own decision -
safe to reach for even in a component that might or might not end up inside one:

```tsx
const auto = useZoneClampedAlign(open, POPOVER_WIDTH, contentHeight)
// For a popover drawn beside its trigger too (PopoverBody's side and sideOffset):
const placed = useZoneClampedAlign(open, POPOVER_WIDTH, contentHeight, { beside: true })
```

`LabeledDropdown`, `SectionedDropdown`, and `InlineColorPicker` all accept the result of the above
via an `alignOverride` prop (typed `AlignResult`, also exported), substituting it wholesale for
their own internal call (`useAutoAlign` in the first and last; `SectionedDropdown` already places
itself with `useZoneClampedAlign` and `beside` since 0.44.0, so it needs one only to place itself
some other way):

```tsx
<SectionedDropdown id='p1-arena' host={host} sections={sections} accentColor={color} mutedColor={muted} dark={dark} alignOverride={useZoneClampedAlign(open, MENU_WIDTH, contentHeight)} />
```

`ControlSchemePicker` forwards `alignOverride` straight through to the
`SectionedDropdown` it renders internally, so the same call works there too. `PlayerSetupPanel`
places its seat button's dropdown (the profile or CPU-difficulty picker) itself, with
`useZoneClampedAlign` (or the host's own `useSeatPickerAlign`, see above), narrowed to its zone where
the zone is narrower than the menu (see `useAutoAlign`'s `minWidth`), so there is nothing to
wire for it. Its fallback color swatch, drawn only on a seat with neither picker, isn't a `ReactNode`
slot your own code renders (see "The secondPicker slot" below), so the panel takes
`colorAlignOverride` for it, forwarded straight to that `InlineColorPicker`'s `alignOverride`.
Computing `open` for it needs the swatch's popover id, which
`PlayerSetupPanel` derives from `idPrefix`: call `getColorPopoverId(idPrefix)` (exported, beside
`getProfilePopoverId` and `getCpuDifficultyPopoverId` for the seat button's dropdown) rather than
guessing or hardcoding the naming convention yourself:

```tsx
const { width: windowWidth } = useWindowDimensions()
const colorOpen = host.openId === getColorPopoverId('p2')
const colorSize = getInlineColorPickerContentSize(swatches.length, windowWidth)
const colorAlign = useZoneClampedAlign(colorOpen, colorSize.width, colorSize.height)

<PlayerSetupPanel idPrefix='p2' host={host} color={color} onColorChange={setColor} swatches={swatches} colorAlignOverride={colorAlign} /* ...the rest of your usual props */ />
```

(`cpuDifficultyAlignOverride` was removed in 0.21.0, when the seat button started placing its own
dropdown.)

For any other popover-hosting component that might sit inside a split-screen zone, call
`useZoneClampedAlign` directly in place of `useAutoAlign`.

## The secondPicker slot (read this before wiring one up)

`PlayerSetupPanel`'s `secondPicker` is a caller-rendered `ReactNode` slot next to the built-in color
picker, not a fixed prop shape - the five apps this component was extracted from each wanted a
genuinely different second control there (a `ControlSchemePicker`, a raw `SectionedDropdown`, or
nothing at all), so rather than this package baking in one shape most consumers don't need, the
panel just renders whatever `secondPicker` is given, wherever it's given.

If whatever you slot in opens its own popover, pass its popover id as `secondPickerId` too:

```tsx
<PlayerSetupPanel
  idPrefix='p1'
  host={sharedHost}
  color={color}
  onColorChange={setColor}
  swatches={swatches}
  isHuman
  secondPicker={<ControlSchemePicker id='p1-scheme' host={sharedHost} value={scheme} onChange={setScheme} />}
  secondPickerId='p1-scheme'
  dark={dark}
/>
```

Skipping `secondPickerId` when your slotted picker does open a popover is easy to get wrong, and it
fails silently rather than throwing: `PlayerSetupPanel` uses it to decide whether its own
`pickerRow` needs the elevated z-index that lets a popover escape the row's bounds and paint above a
later sibling (the `ReadyButton` beneath it, or another panel next to it - see `pickerRowOpen` in
the component's own source). Without `secondPickerId`, the panel has no way to know your picker's
popover is open, so that elevation never kicks in, and your popover can silently render underneath
sibling content instead of on top of it. If your `secondPicker` never opens a popover of its own (a
plain toggle, static content, or nothing at all), omit `secondPickerId` - there's nothing for it to
track. And if that slotted picker's own popover lives inside a split-screen zone, see "Zone-aware
popovers" above for how to wire `alignOverride` into whatever you construct there.

## Quit confirmation (`useQuitConfirmation`)

Captures the `onBackPress` + `<ConfirmDialog>` "Quit Match?" pattern every fleet `game.tsx` used to
hand-wire on its own (Snake, AirHockey, BoxHockey, Pong, LightCycles): interrupt backing out of a
match with a confirmation only when there's progress worth losing, otherwise back out immediately.

```ts
function useQuitConfirmation(hasProgress: () => boolean, onConfirmedBack: () => void): QuitConfirmation

interface QuitConfirmation {
  confirmVisible: boolean
  requestBack: () => void
  cancelBack: () => void
}
```

Wire `confirmVisible`/`cancelBack` straight to `<ConfirmDialog visible={...} onCancel={...}>`, and
`requestBack` to the back button's `onPress`. The hook deliberately doesn't own or render the
`<ConfirmDialog>` itself - title/message/icon/labels stay authored at each call site (a
score pairing in most apps, a round-history pip row in LightCycles), matching this package's
established "hooks return data, JSX stays at the call site" convention (`usePopoverHost`,
`useAutoAlign`, `useZoneClampedAlign` all do the same).

**`hasProgress` is a lazy `() => boolean` getter, not a plain `boolean` - this is a load-bearing
correction, not a style choice.** A plain-boolean argument forces the caller to compute it every
render from state that, in several apps, doesn't exist yet at that point in the render.
AirHockey/BoxHockey/Pong all fold this hook's own `confirmVisible` into a
`paused = settingsOpen || confirmVisible` that gates `useGameState(paused)` - and
`useGameState`'s *return value* (scores, lives, bricks) is exactly what `hasProgress` needs to
read. A plain boolean here would create a real circular render dependency:
`confirmVisible → paused → useGameState(paused) → {scores/lives/bricks} → hasProgress →
confirmVisible`. The lazy getter breaks the cycle: `hasProgress` is only invoked inside
`requestBack`, at tap time, well after `useGameState` has already produced that render's state -
the getter's closure just reads whatever `scores` is bound to *by then*, the same way a hand-rolled
`onBackPress` closure always did before this hook existed:

```tsx
// AirHockey's game.tsx - hasProgress reads `scores`, a value useGameState (below) hasn't produced
// yet at the point useQuitConfirmation is called. That's fine: the getter is only ever called from
// inside requestBack, well after this render has finished and `scores` is a real value.
const [settingsOpen, setSettingsOpen] = useState(false)
const { confirmVisible, requestBack, cancelBack } = useQuitConfirmation(() => scores[0] > 0 || scores[1] > 0, safeBack)
const paused = settingsOpen || confirmVisible

const { state } = useGameState(board, scoreToWin, friction, paused)
const { scores } = state

// ...

<IconButton icon='arrow-left' onPress={requestBack} />

<ConfirmDialog
  visible={confirmVisible}
  title='Quit Match?'
  message={`${scores[0]} - ${scores[1]}`}
  confirmLabel='Quit'
  cancelLabel='Cancel'
  onConfirm={safeBack}
  onCancel={cancelBack}
/>
```

A game with no such circular dependency (Snake reads `humanScore`/`opponentScore`, LightCycles
reads `roundHistory.length`) still passes a getter - `() => humanScore > 0 || (opponentScore ?? 0) > 0`;
it's just a plain wrapper around an expression that could have been a bare boolean there; the
signature stays uniform across every call site rather than special-casing the apps that don't
currently need the deferred read.

## Achievements catalog (`AchievementCatalogSection`, `ActivityStatSection`)

Two presentational components for an achievements/stats screen, designed to pair with
[`@tastic/achievements`](https://github.com/jayrdeaton/react-native-game-achievements)'s own
`getAchievementCatalogRows` - the row-computation logic (reading `ACHIEVEMENT_CATALOG`,
`unlockedAchievements`, and stats) lives in that headless package (no react-native/Paper deps of
its own); the two components that actually render the result live here. Mirrors this package's
existing `AchievementRow` (hud, presentational, fully-precomputed props) / achievement-engine-shaped
(pure data) boundary.

**`AchievementCatalogSection`** - an "ALL ACHIEVEMENTS" heading plus one `<AchievementRow>` per
row. The heading is in the theme's font, then the game's label lettering, like `StatSection`'s (0.37.0
and earlier drew it in monospace). Returns a `Fragment`, not a `View`: every call site renders the heading and rows as flat
siblings inside `BaseStatsScreen`'s own gap-spaced `ScrollView` content, and a wrapping container
here would double up that spacing. Resolves each row's locked-vs-unlocked `badgeColor` itself
(`row.tierColor` once `row.unlockedAt` is set, else the locked color) rather than upstream, since
`getAchievementCatalogRows` deliberately leaves that choice to whatever renders the rows. In light
mode the check mark and progress bar are the tier color mixed half with black, since raw gold and
silver barely show on a white screen; the badge keeps the true tier color.

```ts
interface AchievementCatalogSectionProps {
  rows: {
    id: string
    icon: string
    title: string
    description: string
    tierColor: string
    unlockedAt?: number // undefined while locked, as is unlockedLabel
    unlockedLabel?: string
    progress?: number // 0..1, only while locked
    deviceMarker: boolean // a device-wide achievement seen from one profile's tab
  }[] // @tastic/achievements' getAchievementCatalogRows returns these
  label?: string // default 'ALL ACHIEVEMENTS'
  fg?: string
  fgMuted?: string
  sectionBg?: string // passed to every row
}
```

**`ActivityStatSection`** - the "ACTIVITY" `<StatSection>` (Days Played / Day Streak / Best Day
Streak). Takes a plain structural `ActivityStats` shape rather than importing
`@tastic/achievements`' own `DayStreakState` type, even though the fields match exactly - this
component has zero dependency, not even type-only, on `@tastic/achievements`; any caller's own
stats object with these three fields satisfies it:

```ts
interface ActivityStatSectionProps {
  stats: { distinctDaysPlayed: number; currentDayStreak: number; bestDayStreak: number }
  fg?: string
  fgMuted?: string
  sectionBg?: string
}
```

**Wells.** Every `StatSection` and `AchievementRow` is a well: the theme's `surface` (the same surface as the dialogs)
on MD3's level-1 shadow, with `onSurface`/`onSurfaceVariant` text. `useWellColors()` returns those colors and
`WELL_SHADOW` the shadow, for an app's own cards (a menu tile) to match. Each component's `fg`/`fgMuted`/`sectionBg`
props still override them.

**Frosted wells (0.32.0+).** While the player's Blur setting is on, `StatSection` and `AchievementRow` are frosted glass
over whatever is behind the screen, so a stats screen over a game's backdrop follows Blur the way the dialogs do. The rule
is `useFrostedWells()`: true while Blur is on, in an app that handed `expo-blur` to auto-paper's `Provider`, and not on
Android (the same rule as `BaseSettingsDialog`'s Blur row). Otherwise a well is the theme's surface, as before. A
`sectionBg` is always solid. `WellBackground` is that layer, for an app's own wells (a game's battle cards): render it
first inside a well that has no `backgroundColor` of its own, and the well keeps its own padding, shadow and layout. It
fills the well, takes no touches, and is clipped to `radius` (default 12, the radius `StatSection` and `AchievementRow`
use); a `color` paints that solid color instead and never frosts. Both are exported from the main entry and `./chrome`.

```tsx
import { WELL_SHADOW, WellBackground } from '@tastic/hud/chrome'

<View style={{ borderRadius: 16, boxShadow: WELL_SHADOW, padding: 12 }}>
  <WellBackground radius={16} />
  <BattleCardContent />
</View>
```

**Captions.** `StatSection` takes an optional `caption`, a short key at the right end of its heading line over the rows'
values, in the well's muted text: `<StatSection label='BY MODE' caption='W-L-D'>` over rows reading "3-2-0".

Composing both with `@tastic/achievements`' own row computation:

```tsx
import { getAchievementCatalogRows } from '@tastic/achievements'
import { AchievementCatalogSection, ActivityStatSection, BaseStatsScreen } from '@tastic/hud'

const rows = getAchievementCatalogRows(ACHIEVEMENT_CATALOG, deviceStats, statsView, unlockedAchievements, profileId)

return (
  <BaseStatsScreen /* ...your usual props */>
    <ActivityStatSection stats={statsView} />
    <AchievementCatalogSection rows={rows} />
  </BaseStatsScreen>
)
```

Neither component imports `@tastic/achievements`, not even a type, so an app can use them (or anything
else in `./chrome`) without installing it. `AchievementUnlockList` (below) is the only place in this
package that does, for one type (`AchievementTier`). See Peer Dependencies below.

## Achievement unlocks on a result card (`AchievementUnlockList`)

The achievements a match just unlocked, for a game-over or round-over card: one row per
achievement, each with its owner's avatar (the seat's `ProfileChip`, or a plain avatar in the seat's
color for a guest), a tier-colored icon badge, and the title. Rows are listed seat by seat. Renders
nothing when no seat unlocked anything, so it can sit in the card unconditionally.

```tsx
import { ACHIEVEMENT_TIER_COLORS } from '@tastic/achievements'
import { AchievementUnlockList } from '@tastic/hud'

<AchievementUnlockList
  unlocks={seatUnlocks} // Partial<Record<Seat, { id, icon, title, tier }[]>>
  seats={[1, 2]}
  owners={{ 1: { profile: p1Profile, color: p1Color }, 2: { profile: null, color: p2Color } }}
  tierColors={ACHIEVEMENT_TIER_COLORS} // a prop, so @tastic/achievements stays type-only here
/>
```

Optional `fg` (title color, defaults from the theme) and `style` (the list container).

For muted profile colors, mount `@tastic/profile`'s `ProfileColorProvider`: the `ProfileChip`s here
pick it up. A guest seat's avatar draws the `color` you pass as-is, so pass it already muted.

## How-to-play guide (`@tastic/hud/guide`)

A short, skippable, paged "how to play" card that shows once on a fresh install and can be replayed on
demand from Settings. Import it from the **`@tastic/hud/guide` subpath**, not the main barrel: it's a
standalone build that pulls in only `react`, `react-native`, `react-native-paper`,
`react-native-reanimated`, `@rific/auto-paper` and `@rific/feedback-press` - none of Skia,
`@tastic/core`, `@tastic/profile`, `@tastic/split-screen`, `@tastic/achievements` or `@rific/updater`
(all marked optional in `peerDependenciesMeta`), so an app that has none of them can use it. A test
(`src/__tests__/guideImports.test.ts`) fails if any file under `src/guide/` ever imports one.

```tsx
import { createGuideSlice, GuideProvider, SeatDiagram, SwipeHint, useAutoShowGuide, useGuide } from '@tastic/hud/guide'

// 1. A persisted "seen" version - its own slice, mounted under `guide` in your root reducer.
const guide = createGuideSlice({ currentVersion: 1 }) // { actions.markSeen, reducer, selectVersionSeen }

// 2. Once, near the root, wrapping your screens (inside PersistGate + your theme/Paper providers).
<GuideProvider
  steps={[{ title: 'Steer Your Cycle', body: 'Swipe up, down, left or right.', art: <SwipeHint direction='up' /> }]}
  currentVersion={1}
  seenVersion={useSelector(guide.selectVersionSeen)}
  onSeen={(v) => dispatch(guide.actions.markSeen(v))}
>
  <Screens />
</GuideProvider>

// 3. On the Home screen, and nowhere else: opens it once per session for a player who hasn't seen it.
useAutoShowGuide()

// 4. Replay from Settings - BaseSettingsDialog renders a "How to Play" row when this is passed.
const { open } = useGuide()
<BaseSettingsDialog {...props} onShowHowToPlay={open} />
```

- **Existing players are grandfathered.** On a fresh install redux-persist's `REHYDRATE` has no payload;
  an existing player has a payload that simply predates the `guide` key. `createGuideSlice` stamps the
  second with `currentVersion` instead of `0`, so an OTA update never greets them with a tutorial (they
  can still replay it). Only finishing or skipping writes; a replay never does. Bump `currentVersion`
  only for a real controls/rules change - everyone sees it again.
- **If your last shipped build predates your redux-persist store, you also need the migrate.** Those
  players have no root store yet, which looks exactly like a fresh install. Pass the AsyncStorage keys the
  shipped build wrote (read them from the last shipped commit, not today's source):

  ```ts
  const persistConfig = {
    key: 'root',
    storage: AsyncStorage,
    migrate: createReturningPlayerMigrate(AsyncStorage, ['pong.settings', 'pong.stats', 'pong.achievements'])
  }
  ```

  No root store but any of those keys present means "played an earlier build": that launch rehydrates
  with an empty payload, which the slice grandfathers. An existing root store passes through untouched.
- **Home only.** Call `useAutoShowGuide()` from the Home screen - that placement is what keeps it from
  firing over a live match or a two-seat loadout, where a single centered card can't be read right-way-up
  by both players. Pass `false` to hold it back (e.g. while a deep link is being handled).
- **Leave the row off during a live match.** Omit `onShowHowToPlay` on any screen where Settings pauses or
  overlays a running game.
- **Content is the app's.** A `GuideStep` is `{ title, body, art? }`; only the app knows its own controls
  and win condition. Shared illustrations for the arcade games: `SwipeHint` (animated finger sweeping
  toward an arrowhead; `pointer='mouse'` for a desktop seat that plays by dragging), `DirectionKeysHint`
  (an inverted-T of key caps, its keyboard counterpart; pass the seat's real keys as `labels`, arrow
  icons when omitted, `axis='vertical'` for up/down-only games), `SeatDiagram` (two halves by
  default, or three/four fixed party seats with `playerCount`, `seatColors` and `seatLabels`,
  `rotateFarPlayers={false}` at a computer) and
  `SeatDevicesHint` (its desktop counterpart: a keyboard and/or mouse, each in the color of the seat
  using it). All take their colors from the theme by default. Give every
  card an illustration: the pager sizes all pages to the tallest, so a card without one leaves a gap.
- **The cards are in Paper's font.** The dialog's own title takes the game's title font
  (`DialogHeaderStyleProvider`'s `titleStyle`); each card's title and body don't, whatever a
  `LetteringProvider` sets, since they're there to be read.
- **Card titles are smaller on a short screen.** When `compact`, each card's title is 20pt on a 26pt line
  (24 on 32 otherwise, the compact header's own size), lettered or not, so a long one stays on one line
  where a second line would scroll the body out of view.
- **Fleet copy conventions.** Title Case titles ("Last One Riding Wins"), one-word buttons. The action
  row is ConfirmDialog's (`overlayActionStyles`): outlined Skip (first card only) or Back on the left,
  contained Next on the right, `Ready` on the last card. None of that is configurable: every game gets the identical
  dialog and supplies only its cards (Jay, 2026-09-24: "only their content should be different"). Short bodies,
  and only say what's true in every mode ("your half" is only true in two-player).
- **Not `onboarding`.** LightCycles and Snake already use that word for their 3-2-1-GO countdown.
- **The card itself is `HowToPlayDialog`**, which `GuideProvider` renders for you. Render it yourself only
  to show cards outside the provider: `visible`, `steps`, `onFinish` (the last card's button), `onSkip`
  (Skip and Android's back button; a caller persisting "seen" treats it like `onFinish`), and the
  header's `title` and `icon` (default `'How to Play'` and `'help-circle-outline'`).
  `getGuideCardSize(windowWidth, windowHeight)` is the sizing it uses, exported for tests: it returns
  `{ width, pageWidth, maxHeight, artHeight, compact }`. The card is up to 360pt wide inside a 24pt
  gutter, with 132pt of art (88pt and a 20pt card title when `compact`).

## Fleet chrome without the heavy peers (`@tastic/hud/chrome`)

The shared dialogs, stats screen pieces, corner buttons, popover primitives, color picker and style tokens,
from a standalone entry that never touches the main barrel. It's for an app that has `@tastic/core`,
`@rific/toaster` and `@rific/updater` but none of Skia, `@tastic/profile` or `@tastic/split-screen` (Hangman). It exports, with
their props types:

- Dialogs: `BaseSettingsDialog`, `ConfirmDialog`, `ScreenFrame`
- Updates: `UpdateToast`
- Stats: `BaseStatsScreen`, `StatSection`, `StatRow`, `AchievementRow`, `LOCKED_BADGE_COLOR`,
  `AchievementCatalogSection`, `ActivityStatSection`, `useWellColors`, `WELL_SHADOW`, `WellBackground`,
  `useFrostedWells` (0.32.0+)
- Chrome: `CornerActionButtons`, `ContentGutter`, `StaggeredWord`, `getStaggeredWordDuration`
- Overlay cards: `OverlayCard`, `OverlayBackdrop`, `useOverlayCardColors`, `SecondaryButton`, `DialogHeader`, `DialogHeaderStyleProvider`, `useDialogHeaderStyle`, `DialogSurfaceProvider`, `useDialogSurface`, `useCompactDialog`, `isCompactDialogHeight`, `COMPACT_DIALOG_HEIGHT`
- Popovers (0.23.0+): `PopoverBody`, `PressAwayOverlay`, `usePopoverHost` (and its `PopoverHost` type),
  `useAutoAlign` (and its `AlignResult`, `PopoverAlign` and `PopoverVerticalAlign` types; `PopoverSide` and `PlacementOptions` 0.44.0+), `InlineColorPicker`, `getInlineColorPickerContentSize`
- A game's own menus and dials (0.52.0+): `MenuSurfaceProvider`, `MenuSurfaceFrame`, `useMenuLook`, `DialFaceProvider`, `DialFaceLayer`, `useDialFace`
- Style tokens: `overlayStyles`, `overlayActionStyles`, `MONO_FONT`

The popovers are here for `@tastic/profile`: from 0.16 its `ProfilePicker`, `ProfilesScreen` and the rest
import them (and `ConfirmDialog`) from this entry instead of the main barrel, so a Skia-free app can use
them. That's why `@tastic/profile` 0.16 needs hud 0.23.0 or later. `useZoneClampedAlign` (it needs `@tastic/split-screen`) and
`PlayerSetupPanel` (it renders `@tastic/profile`'s pickers) are in `@tastic/hud/lobby` (below), and
`SectionedDropdown` (its trigger gauge loads Skia) stays main-entry only.

Each is the same component the main entry exports and is documented above. Only the import path changes:

```tsx
import { BaseSettingsDialog, ConfirmDialog, CornerActionButtons } from '@tastic/hud/chrome'
```

It pulls in only `react`, `react-native`, `react-native-paper`, `react-native-reanimated`,
`react-native-safe-area-context`, `@rific/auto-paper`, `@rific/core`, `@rific/feedback-press`,
`@rific/scroll-view/fading`, `@rific/toaster`, `@rific/updater` and `@tastic/core`, for types as well as at runtime: an app whose TypeScript resolves the
`react-native` export condition (the fleet's tsconfig does) type-checks hud's source, so even a type-only
import would have to be installed. An app without achievements doesn't need `@tastic/achievements`
(0.55.0 and earlier did, to type-check). `AchievementUnlockList` isn't here because it renders
`@tastic/profile`'s `ProfileChip`. A test (`src/__tests__/chromeImports.test.ts`) walks the import graph from
`src/chrome/index.ts` and fails if anything it reaches imports another package (`import type` included),
reaches the main barrel, or has a `.web` twin.

Metro resolves both entries to the same source files, so an app that imports some components from here and
others from `@tastic/hud` still bundles each module once.

## A loadout without Skia (`@tastic/hud/lobby`)

The pieces a two-seat loadout or lobby screen is built from, from a standalone entry that never touches the
main barrel (whose `TriggerGaugeHost` and `loadSkiaWeb` reach Skia). It's for an app that has `@tastic/profile`
and `@tastic/split-screen` but no Skia: `@tastic/shell` loads its loadout through here, so a pack with no Skia
(CardTastic) can install the shell. It exports, with their props types:

- `PlayerSetupPanel` (and `getColorPopoverId`, `getProfilePopoverId`, `getCpuDifficultyPopoverId`)
- `ReadyButton`, `SharedActionBand`, `useZoneClampedAlign`
- `OptionGroup`, `useOptionsCompact`, `OptionActions`
- the `MenuOption` type (the shape a CPU's difficulty menu is built from)

```tsx
import { PlayerSetupPanel, ReadyButton, SharedActionBand } from '@tastic/hud/lobby'
import { PressAwayOverlay, usePopoverHost } from '@tastic/hud/chrome'
```

It pulls in `react`, `react-native`, `react-native-paper`, `react-native-reanimated`,
`react-native-safe-area-context`, `@rific/auto-paper`, `@rific/feedback-press`, `@tastic/core`,
`@tastic/profile` and `@tastic/split-screen`, none of which loads Skia.
`SectionedDropdown` and `ControlSchemePicker` stay main-entry only: their trigger gauge loads Skia. A test
(`src/__tests__/lobbyImports.test.ts`) walks the import graph from `src/lobby/index.ts` and fails if anything
it reaches imports another package, reaches the main barrel or a Skia module, or has a `.web` twin, and if the
installed `@tastic/profile` or `@tastic/split-screen` imports Skia or the bare `@tastic/hud`. Each piece is
the same one the main entry exports, so Metro bundles it once whichever entry an app imports it from.

## Skia on web (`@tastic/hud/skia`)

On web, Skia draws through CanvasKit, a WASM file fetched at runtime. `@shopify/react-native-skia` builds
its `Skia` object from CanvasKit when the module is first evaluated, so a component that imports Skia can't
even be imported until CanvasKit has loaded. On native there is nothing to wait for.

Every app in the fleet loads Skia the same way, with a host pair: two small files per Skia component, side
by side, that Metro picks between by platform.

```tsx
// BoardHost.tsx: native renders the board directly, on the first frame
import { Board, type BoardProps } from './Board'

export default function BoardHost(props: BoardProps) {
  return <Board {...props} />
}
```

```tsx
// BoardHost.web.tsx: web imports the board only once CanvasKit has loaded
import { lazySkia } from '@tastic/hud/skia'

import type { BoardProps } from './Board'

export default lazySkia<BoardProps>(() => import('./Board').then((m) => ({ default: m.Board })))
```

`lazySkia<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P>` returns a
component that renders a `React.lazy` over `loadSkiaWeb().then(load)` inside a `Suspense` with a `null`
fallback: nothing is drawn, and the board's module isn't even imported, until CanvasKit has loaded. Its
props pass straight through to the board. Written out by hand, it is:

```tsx
const LazyBoard = lazy(() => loadSkiaWeb().then(() => import('./Board').then((m) => ({ default: m.Board }))))

export default function BoardHost(props: BoardProps) {
  return (
    <Suspense fallback={null}>
      <LazyBoard {...props} />
    </Suspense>
  )
}
```

- Import the host, never `Board` itself, everywhere else in the app.
- Call `lazySkia` at module scope, as above, so the component is created once. Called during a render, it
  would be a new component every time, remounting the board.
- Import from `@tastic/hud/skia`. It carries none of the main entry's heavier peers (only `react`), so it
  works in every app. `loadSkiaWeb` and `locateSkiaWebFile` are also exported from `@tastic/hud`;
  `lazySkia` is only on `@tastic/hud/skia`.
- PuckTastic and DuelTastic each had an identical copy of `lazySkia` (`src/shared/lazySkia.tsx`); they
  switch to this one when they take the release that has it.
- A test that imports a native host imports Skia, which throws under Jest (no native bindings). Mock the
  host, or don't import the screen that uses it.

`loadSkiaWeb()` fetches the app's `public/canvaskit.wasm` from `<baseUrl>/canvaskit.wasm`: under the Expo base
URL (`experiments.baseUrl`, e.g. `/snake/canvaskit.wasm`) when the app has one, and `/canvaskit.wasm` when it
doesn't. There's nothing to wire up: babel-preset-expo inlines `process.env.EXPO_BASE_URL` into hud's source
when Metro bundles it, the same as in the app's own code. It's idempotent, so every host can call it.

That rule is `locateSkiaWebFile(file: string): string`, also exported from `@tastic/hud/skia`, for code that
calls Skia's own `LoadSkiaWeb` or `WithSkiaWeb` (`opts={{ locateFile: locateSkiaWebFile }}`). Without it,
canvaskit looks for the file next to the running script or the page, which under a base URL is the wrong
place: from `/snake` (no trailing slash) it asks for `/canvaskit.wasm`, and a static-output app can end up
asking under `/_expo/static/js/web/`. `LoadSkiaWeb` also keeps its first call's result, a failed load
included, for the rest of the page's life.

`TriggerGaugeHost` uses the web half on both platforms: the main entry can't import Skia up front, since every
app that imports `@tastic/hud` would then load Skia, including in its tests.

## Install

Published to the public npm registry as `@tastic/hud`.

```bash
npm install @tastic/hud
```

## ContentGutter

Caps a play area at `maxContentWidth` and splits the leftover width into two equal gutters
(`leftGutter`/`rightGutter` decorations). The width it clamps against is the window's own
(`useWindowDimensions()`): the OS turns the screen, so a landscape window already reports its landscape
width. The clamp is `@tastic/core`'s `computeContentBounds`.

## Peer dependencies

None of these are bundled, so use whatever versions your app already has. Seven are marked `optional` in
`peerDependenciesMeta` so a light app can install hud without the ones it doesn't use: `./guide` needs
none of the seven, `./chrome` needs only `@tastic/core`, `@rific/toaster` and `@rific/updater`, and `./lobby` needs `@tastic/core`, `@tastic/profile` and
`@tastic/split-screen` but never Skia. **npm does not install optional peers for you**, so an app that imports the
main `@tastic/hud` entry must list every peer that entry loads in its own `dependencies`, including
the five optional ones marked "main entry" below. Without them, Metro fails to bundle with "Unable to
resolve module".

| Peer | Floor | Needed by |
| --- | --- | --- |
| `react`, `react-native` | >=19.0.0, >=0.76.0 | every entry |
| `react-native-paper` | >=5.0.0 | main entry, `./guide`, `./chrome`, `./lobby` |
| `react-native-reanimated` | >=3.0.0 | main entry (`StaggeredWord`), `./guide`, `./chrome` (`StaggeredWord`) |
| `@rific/auto-paper` | >=0.13.0 | main entry (it needs the nested `Portal.Host` first shipped in 0.12.2; `OverlayCard` uses `BlurView` and `useBlur`, and `BaseSettingsDialog`'s Blur row uses `useBlurModule` and `useThemeSettings`, all in 0.12.2), `./guide`, `./chrome`, `./lobby` |
| `@rific/scroll-view` | >=1.3.0 | main entry and `./chrome`: `BaseSettingsDialog`'s rows scroll in its `FadingScrollView`, as `BaseStatsScreen` and the dropdowns do, from `@rific/scroll-view/fading`. That entry point needs no `react-native-keyboard-controller`. On iOS the fade needs `maskedView` handed to its `FadingScrollConfigProvider` |
| `@rific/feedback-press` | >=0.14.0 | main entry (`BaseSettingsDialog`'s Music row uses `useMusicSettings`, first shipped in 0.14.0), `./guide`, `./chrome`, `./lobby` |
| `@rific/core` | >=0.4.0 | main entry and `./chrome`: `BaseSettingsDialog`'s Keep Awake row (`useKeepAwakeSettings`, `useExpoKeepAwake`, first shipped in 0.4.0) |
| `react-native-safe-area-context` | >=5.0.0 | main entry and `./lobby` (`useZoneClampedAlign`), `./chrome` (`BaseSettingsDialog`) |
| `@tastic/core` | >=0.15.0, optional | main entry: `BaseSettingsDialog` and `ControlSchemePicker` (`useIsTouchPrimaryDevice`), `InlineColorPicker` and `TriggerGauge` (`clamp`), `ContentGutter` (`computeContentBounds`); `./chrome` (`BaseSettingsDialog`, `InlineColorPicker`, `ContentGutter`); `./lobby` (`PlayerSetupPanel`'s color picker). 0.15 is where the OS turns the screen and core stops drawing a turn: this package follows no turn of its own, so on core 0.14 its dialogs and popovers would stay upright on a turned screen |
| `@rific/toaster` | >=0.13.0, optional | main entry and `./chrome`: `UpdateToast` (a toast with a `duration` of its own, first shipped in 0.13.0) |
| `@rific/updater` | >=0.4.0, optional | main entry and `./chrome`: `BaseSettingsDialog`, `UpdateToast` |
| `@tastic/profile` | >=0.34.0, optional | main entry: `PlayerSetupPanel` (its seat button is `ProfilePicker` or `OptionPicker`; `takenColors` is its color page's `takenValues`, first shipped in 0.32.0; a seat menu narrowed to its room, `PICKER_MENU_MIN_WIDTH` and the sizes' `width`, and its Remove row, in 0.34.0), `AchievementUnlockList` (`ProfileChip`); `./lobby` (`PlayerSetupPanel`) |
| `@tastic/split-screen` | >=0.7.2, optional | main entry and `./lobby`: `useZoneClampedAlign` (a zone's whole `rect`, first shipped in 0.7.0, and the band's middle, `sharedMidY`, with side by side halves' `rect`, in 0.7.2) |
| `@shopify/react-native-skia` | >=2.6.0, optional | `TriggerGaugeHost`'s gauge (loaded when one mounts) and `./skia` |
| `@tastic/achievements` | >=0.2.0, optional | main entry, only to type-check: `AchievementUnlockList` (`AchievementTier`). `./chrome`, `./guide` and `./lobby` don't need it |

---

Made by [Infinite Token](https://www.infinitetoken.com), the team behind [Lumber](https://lumber.infinitetoken.com): end-to-end encrypted logging.
