# @tastic/hud

The on-screen kit for React Native games: popovers, dropdowns, option dials, seats and ready buttons, stats rows, a
How to Play guide and the games' Settings. Each piece stays on one player's side of a shared screen, so nothing one
player opens blocks the other.

Works inside a [`@tastic/split-screen`](https://github.com/jayrdeaton/react-native-split-screen) zone: that package's
layouts turn player 2's half 180° to face them, and the popovers here draw in place, so they turn with it. This kit
imports split-screen only for `useZoneClampedAlign`, and it's an optional peer.

The dialogs, the full page (`Page`) and the general Settings page are
[`@rific/dialogs`](https://github.com/jayrdeaton/React-Native-Dialogs)', for any app. What's here is built on them. The
player setup panel is in [`@tastic/shell`](https://github.com/jayrdeaton/react-native-game-shell).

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
  `alignOverride` (it places itself with `useZoneClampedAlign`). A screen reader hears the setting with its pick
  ("Board size: Medium") on a dial as on a list row, and whether its menu is open; a single-select section's rows
  are radios, with their descriptions and "taken" on another seat's pick, and a multi-select one's are checkboxes
  (0.58.0+).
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
  sits in (see `useAutoAlign`). `accessibilityLabel` (0.58.0+, default `'Color'`) is what a screen reader calls the
  trigger, with the name of the color in effect after it ("Color: Red"; the label alone for a color that isn't one
  of `swatches`): give each its own where there's more than one ("Player 1 color"). The swatches are radios read by
  their `label`s, "taken" or "swap" after another seat's.
- **`LabeledDropdown`**: a text-label trigger (an uppercase label and a chevron, in the style of
  `@tastic/profile`'s `ProfilePicker`) opening a list whose selected row fills with the seat's
  `color`, for a choice that reads as "who or what you're playing" rather than a game setting.
  `options` are `{ value, label, icon? }`; `align` forces a horizontal alignment and `alignOverride`
  takes a placement of your own (see Zone-aware popovers). `accessibilityLabel` (0.58.0+) says what it picks to a
  screen reader, before the pick ("CPU level: Hard"); without it the trigger is read as the pick alone. The rows
  are radios. `LABELED_DROPDOWN_POPOVER_WIDTH` (180) and
  `getLabeledDropdownContentHeight(optionCount)` give its popover's size, for computing that placement.
- **`TriggerGaugeHost`**: decorative ring of tick marks around a trigger, showing which option(s) are
  active without opening the popover (`SectionedDropdown`'s trigger draws one). The gauge itself
  (`TriggerGauge`, a Skia component) isn't exported, only its `TriggerGaugeProps` type: the host
  loads it when it mounts, through [`@rific/skia`](https://github.com/jayrdeaton/React-Native-Skia), so importing
  `@tastic/hud` never loads Skia.
- **`ReadyButton`**: a per-player or standalone ready toggle: an outline and mono label in the seat's
  color until ready, then filled with it, its label black or white, whichever reads on that color. Until ready the
  label is a shade of the color that reads on the screen: darker on a light one, lighter on a dark one, and the color
  itself where that already reads. `dark` says which the screen is (default: the theme's). Over a backdrop (a felt) pass `surfaceColor` (the theme's
  surface) and `dark`: it is then a pill the size of `@tastic/profile`'s chip pill, its label black or
  white in the theme's font, filled with the seat's color (its label in that color's own ink) once ready.
  Under `@rific/dialogs`' `LetteringProvider` either look's label takes the game's `label` lettering (its font, weight,
  size, case and spacing), like the seat buttons beside it; an explicit `labelFontFamily` still wins
  over the lettering's font, and the label keeps its own color. `label` (0.47.0+) says something else in
  place of READY? and READY ✓ (a button that says what it starts: NEW PUZZLE, CONTINUE), and is what a
  screen reader hears; `accessibilityHint` says what the press does.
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
- **`BaseSettingsDialog`**: every game's Settings, `@rific/dialogs`' `SettingsPage` with the rows only a game has. See
  Settings below.
- **`StatSection`**, **`StatRow`**, **`AchievementRow`**, **`AchievementCatalogSection`** and **`ActivityStatSection`**:
  what a stats screen is made of. Put them in `@rific/dialogs`' `Page`. See Stats and achievements below.

## Rotation

Nothing in this package turns. The OS turns the screen, so every component lays out against the window as it is, and
`@tastic/split-screen`'s `DualZoneLayout` turns player 2's half 180 for a face-to-face screen, which the popovers drawn
inside it turn with.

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

## Settings

`BaseSettingsDialog` is `@rific/dialogs`' `SettingsPage` with a game's rows in it. It takes everything that page does
(`visible`, `onDismiss`, `version`, `onUpdateError`, `showMusic`, `links`, `leading`, `children` and the rest: its README,
"SettingsPage"), and fills in `keepAwakeCaption`, `rowsBefore` and `rowsAfter` itself.

```tsx
import { BaseSettingsDialog } from '@tastic/hud/chrome'

export function Settings({ visible, onDismiss, settings, setSettings }: SettingsProps) {
  const { error } = useToast()
  const { open } = useGuide()

  return (
    <BaseSettingsDialog
      visible={visible}
      onDismiss={onDismiss}
      version={release.otaVersion}
      onUpdateError={(message) => error('Update check failed', message)}
      links={{ moreGames: 'https://games.example.com', privacy: 'https://games.example.com/privacy' }}
      deferBottomEdgeGestures={settings.deferBottomEdgeGestures}
      onDeferBottomEdgeGestures={(deferBottomEdgeGestures) => setSettings({ deferBottomEdgeGestures })}
      onShowHowToPlay={open}
      onShowProfiles={() => router.push('/profiles')}
    />
  )
}
```

It fills the window over whatever screen opened it, so it needs no route and a game in play stays mounted under it.

| Prop | |
| --- | --- |
| `deferBottomEdgeGestures`, `onDeferBottomEdgeGestures` | The Edge Guard row ("Require second swipe"), over Keep Awake. Give both or neither. Never on the web, which has no system edge gestures. |
| `onShowHowToPlay` | A How to Play row: `useGuide().open`. |
| `onShowRules` | A Rules row, for a game whose full rules are a sheet of their own. |
| `onShowProfiles` | A Profiles row, wired to the game's own navigation. |
| `profilesRow` | What the Profiles row says (`ProfilesRowLook`: `label`, `caption`, `icon?`), for a game whose row opens one profile rather than the roster. |

- **Edge Guard does nothing by itself.** On iOS the app passes the setting to `@tastic/edge-guard`'s
  `useEdgeGestureGuard`, and on Android it spreads `edgeGuardScreenOptions(setting)` over its play screen's options. An
  app that wires only the iOS half shows a row on Android that does nothing. `@tastic/shell` wires both.
- **How to Play, Rules and Profiles open after Settings closes,** so two of them never stack. Leave them off over a match
  in play.
- **A game's own settings** go in `children`, or in `leading` for what someone opening Settings there most likely wants.

## A game's own menus and dials

The dialogs' look (their header, surface, accent and lettering) is set with `@rific/dialogs`' providers (its README, "An
app's own look"). Its `LetteringProvider` letters the small headings here too: `label` is laid over `StatSection`'s label
and caption, `AchievementCatalogSection`'s heading, the dial menus' titles and `ReadyButton`'s label. Two more are for what
only this kit draws:

- **Its popover menus,** with `MenuSurfaceProvider` (`surface`, a `MenuSurface`: a module-level constant), set once at
  the app's root, above its Paper provider (`@tastic/shell` mounts it from a pack's `menuSurface`): `SectionedDropdown`'s, `LabeledDropdown`'s,
  `InlineColorPicker`'s and `@tastic/profile` 0.36.0's pickers'. `Surface` (`MenuSurfaceProps`: `radius`, `color`, the
  seat's or the dial's accent, and `dark`) draws the whole box behind the rows, its shadow too, and isn't clipped;
  `edgeWidth` keeps the rows clear of its edge in place of the border (5 at most, or a seat's color page loses a
  column); `fontFamily?` is for a dial menu's rows and every menu's titles, in place of `MONO_FONT`; and `light` and `dark` are
  `{ background, text, muted, edge }`, what's behind the words, the words, the fainter ones, and the caret's color. A
  menu keeps its size, rows and place. Without it nothing changes: black or white with a border. A menu of your
  own reads `useMenuLook({ color, dark, borderWidth })` for its box, words and caret, and goes in a `MenuSurfaceFrame`.
- **Its settings dials,** with `DialFaceProvider` (`face`, a `DialFace`, a module-level constant; a pack's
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

## Zone-aware popovers (`useZoneClampedAlign`)

`useAutoAlign` - and everything built on it, including `InlineColorPicker` and `LabeledDropdown` -
only knows about the screen's edges (its safe area). It has no concept of a
`@tastic/split-screen` zone boundary: the shared neutral band between two players' halves, or the
line where one player's zone stops and the other's begins. A popover host that lives entirely
inside one player's zone can end up
choosing an alignment that opens toward the shared band, or overflows past the zone boundary into
the other player's half - not because `useAutoAlign` measured wrong, but because the window edge it
correctly measured against isn't the boundary that actually matters there.

`useZoneClampedAlign` is the same placement as `useAutoAlign`, with the zone's edges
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

`ControlSchemePicker` forwards `alignOverride` straight through to the `SectionedDropdown` it renders, so the same call
works there too.

For any other popover-hosting component that might sit inside a split-screen zone, call
`useZoneClampedAlign` directly in place of `useAutoAlign`.

## Quit confirmation (`useQuitConfirmation`)

Captures the "Quit Match?" pattern, a back press and `@rific/dialogs`' `ConfirmDialog`: interrupt backing out of a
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

## Stats and achievements (`AchievementCatalogSection`, `ActivityStatSection`)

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
siblings inside a `Page`'s own gap-spaced content, and a wrapping container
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
Android (the same rule as the Blur row in Settings). Otherwise a well is the theme's surface, as before. A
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
import { Page } from '@rific/dialogs'
import { AchievementCatalogSection, ActivityStatSection } from '@tastic/hud'

const rows = getAchievementCatalogRows(ACHIEVEMENT_CATALOG, deviceStats, statsView, unlockedAchievements, profileId)

return (
  <Page title='Stats' onBack={router.back} insets={useSafeAreaInsets()}>
    <ActivityStatSection stats={statsView} />
    <AchievementCatalogSection rows={rows} />
  </Page>
)
```

Neither component imports `@tastic/achievements`, not even a type, so an app can use them without installing it.

## How-to-play guide (`@tastic/hud/guide`)

A short, skippable, paged "how to play" card that shows once on a fresh install and can be replayed on
demand from Settings. Import it from the **`@tastic/hud/guide` subpath**, not the main barrel: it's a
standalone build that pulls in only `react`, `react-native`, `react-native-paper`,
`react-native-reanimated`, `@rific/auto-paper`, `@rific/dialogs` and `@rific/feedback-press` - none of Skia,
`@tastic/split-screen` or `@rific/updater` (all marked optional in `peerDependenciesMeta`), so an app that has
none of them can use it. A test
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
  (`@rific/dialogs`' `DialogHeaderStyleProvider`, its `titleStyle`); each card's title and body don't, whatever a
  `LetteringProvider` sets, since they're there to be read.
- **Card titles are smaller on a short screen.** When `compact`, each card's title is 20pt on a 26pt line
  (24 on 32 otherwise, the compact header's own size), lettered or not, so a long one stays on one line
  where a second line would scroll the body out of view.
- **Fleet copy conventions.** Title Case titles ("Last One Riding Wins"), one-word buttons. The action
  row is `ConfirmDialog`'s (`overlayActionStyles`): outlined Skip (first card only) or Back on the left,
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

## Without the heavy peers (`@tastic/hud/chrome`)

Settings, the stats rows, the corner buttons, the popover pieces, the color picker and the style tokens, from an entry of
its own that never touches the main one. It's for an app with neither Skia nor `@tastic/split-screen`. It exports, with
their props types:

- Settings: `BaseSettingsDialog`
- Stats: `StatSection`, `StatRow`, `AchievementRow`, `LOCKED_BADGE_COLOR`, `AchievementCatalogSection`,
  `ActivityStatSection`, `useWellColors`, `WELL_SHADOW`, `WellBackground`, `useFrostedWells`
- Chrome: `CornerActionButtons`, `StaggeredWord`, `getStaggeredWordDuration`
- Popovers: `PopoverBody`, `PressAwayOverlay`, `usePopoverHost`, `useAutoAlign`, `PopoverBoundsProvider`, `usePopoverBounds`,
  `InlineColorPicker`, `getInlineColorPickerContentSize`. `@tastic/profile`'s pickers are built on these.
- A game's own menus and dials: `MenuSurfaceProvider`, `MenuSurfaceFrame`, `useMenuLook`, `DialFaceProvider`,
  `DialFaceLayer`, `useDialFace`
- Style tokens: `MONO_FONT`, and the dial measurements

Each is the same component the main entry exports, so Metro bundles it once whichever entry an app imports it from.
`useZoneClampedAlign` needs `@tastic/split-screen`, so it's in `@tastic/hud/lobby` (below). `SectionedDropdown` stays in
the main entry, since its trigger's gauge loads Skia.

It needs `@rific/updater`, for Settings, beside the peers every entry needs (Peer dependencies, below). An app whose TypeScript resolves the
`react-native` export condition type-checks this package's source, so even a type-only import would have to be installed.
A test (`src/__tests__/chromeImports.test.ts`) walks the import graph from `src/chrome/index.ts` and fails if anything it
reaches imports another package (`import type` included), reaches the main entry, or has a `.web` twin.

## A loadout without Skia (`@tastic/hud/lobby`)

What a two-seat loadout or lobby screen is built from, from an entry of its own that never touches the main one, whose
gauge reaches Skia. It's for an app that has `@tastic/split-screen` but no Skia: `@tastic/shell` loads its loadout through
here, so a game with no Skia can install the shell. It exports, with their props types:

- `ReadyButton`, `SharedActionBand`, `useZoneClampedAlign`
- `OptionGroup`, `useOptionsCompact`, `LIST_MAX_WIDTH`, `OptionActions`
- the types `MenuOption` (one option of a dial's menu) and `LabeledDropdownOption`

```tsx
import { PressAwayOverlay, usePopoverHost } from '@tastic/hud/chrome'
import { ReadyButton, SharedActionBand } from '@tastic/hud/lobby'
```

`SectionedDropdown` and `ControlSchemePicker` stay in the main entry: their trigger's gauge loads Skia. A test
(`src/__tests__/lobbyImports.test.ts`) walks the import graph from `src/lobby/index.ts` and fails if anything it reaches
imports another package, reaches the main entry or a Skia module, or has a `.web` twin.

## Install

Published to the public npm registry as `@tastic/hud`.

```bash
npm install @tastic/hud
```

## Peer dependencies

None of these are bundled, so use whatever versions your app already has. The last four are marked `optional` in
`peerDependenciesMeta`, so a light app can install hud without the ones it doesn't use. **npm does not install optional
peers for you:** an app that imports an entry must list every peer that entry needs in its own `dependencies`, or Metro
fails to bundle with "Unable to resolve module".

| Peer | Floor | Needed by |
| --- | --- | --- |
| `react`, `react-native` | >=19.0.0, >=0.76.0 | every entry |
| `react-native-paper` | >=5.0.0 | every entry |
| `react-native-reanimated` | >=3.0.0 | the main entry, `./guide` and `./chrome` |
| `react-native-safe-area-context` | >=5.0.0 | every entry |
| `@rific/auto-paper` | >=0.16.0 | every entry |
| `@rific/core` | >=0.6.0 | every entry: `useIsTouchPrimaryDevice` and `clamp`, first shipped in 0.6.0 |
| `@rific/dialogs` | >=0.1.0 | every entry |
| `@rific/feedback-press` | >=0.16.0 | every entry |
| `@rific/scroll-view` | >=1.3.0 | every entry. Only `@rific/scroll-view/fading` is used, which needs no `react-native-keyboard-controller`. On iOS the fade needs `maskedView` handed to its `FadingScrollConfigProvider` |
| `@rific/updater` | >=0.4.0, optional | the main entry and `./chrome`: `BaseSettingsDialog`'s Check for Updates |
| `@tastic/split-screen` | >=0.7.2, optional | the main entry and `./lobby`: `useZoneClampedAlign` (the band's middle, `sharedMidY`, and side by side halves' `rect`, first shipped in 0.7.2) |
| `@rific/skia` | >=0.1.0, optional | the main entry: `TriggerGaugeHost` |
| `@shopify/react-native-skia` | >=2.6.0, optional | the main entry: the gauge `TriggerGaugeHost` loads |

---

Made by [Infinite Token](https://www.infinitetoken.com), the team behind [Lumber](https://lumber.infinitetoken.com): end-to-end encrypted logging.
