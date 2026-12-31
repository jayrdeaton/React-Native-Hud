# The stats screen, wells and achievements

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

On 2026-12-30 `BaseStatsScreen` moved to `@rific/dialogs` as `Page`, and `AchievementUnlockList` to `@tastic/shell`.

### `AchievementCatalogSection` + `ActivityStatSection` (2026-09-18)

Two new presentational components landing the achievements-scaffolding extraction, paired with
`@tastic/achievements`'s own new `catalogRows.ts` (`AchievementCatalogRow`,
`getAchievementCatalogRows`, `defaultFormatUnlockedLabel`) added in the same pass. The split mirrors
this package's existing `AchievementRow` (hud, presentational, fully-precomputed props) /
`achievementEngine.ts`-shaped (achievements, pure data) boundary - `@tastic/achievements` is
headless by design (its own CLAUDE.md: "nothing here renders," zero react-native/Paper peer deps),
so the row-computation logic reading `ACHIEVEMENT_CATALOG`/`unlockedAchievements`/stats lives there,
and the two components that actually render the result live here.

- **`AchievementCatalogSection.tsx`** - the "ALL ACHIEVEMENTS" `labelMedium` heading (`letterSpacing: 2`,
  in the theme's font since 2026-11-25, `MONO_FONT` before) plus one `<AchievementRow>` per `AchievementCatalogRow` in `rows`. Extracted
  byte-for-byte from every fleet app's own `achievements.tsx` (Snake, AirHockey, BoxHockey, Pong,
  LightCycles). Returns a `Fragment`, not a `View` - every call site rendered the heading and rows
  as flat siblings inside `BaseStatsScreen`'s own gap-spaced `ScrollView` content, and a wrapping
  container here would double up that spacing. Resolves each row's locked-vs-unlocked `badgeColor`
  here (`row.tierColor` when `row.unlockedAt !== undefined`, else `LOCKED_BADGE_COLOR`) rather than
  upstream, matching `AchievementRow`'s own "badge color is a rendering decision" doc comment -
  `@tastic/achievements`'s `getAchievementCatalogRows` deliberately leaves `tierColor` unresolved
  for the same reason.
- **`ActivityStatSection.tsx`** - the "ACTIVITY" `<StatSection>` (Days Played / Day Streak / Best
  Day Streak), also extracted byte-for-byte from the same 5 apps. Takes a plain structural
  `ActivityStats { distinctDaysPlayed, currentDayStreak, bestDayStreak }` interface, deliberately
  *not* `@tastic/achievements`'s own `DayStreakState` type even though the shapes match - this
  component has zero dependency, not even type-only, on `@tastic/achievements`; any caller's own
  stats object satisfying the structural shape works. This is the asymmetric half of the split:
  unlike `AchievementCatalogSection`, nothing here needed the sibling package at all.

**Verified against current source, not the original design doc: `AchievementCatalogRow` is a real
type-only import today, not a locally-duplicated one.** The design worked out before
`@tastic/achievements` had shipped `catalogRows.ts` anticipated `AchievementCatalogSection` briefly
carrying its own local copy of the `AchievementCatalogRow` interface as a stopgap until the sibling
package caught up. That stopgap is not what's in the repo now - `AchievementCatalogSection.tsx`
line 2 is `import type { AchievementCatalogRow } from '@tastic/achievements'`, and the file's own
comment (lines 10-13) records that the shapes were checked against each other before this real
dependency was wired in: "no longer duplicated locally now that package has actually published the
export (confirmed the two shapes match exactly before wiring this real, type-only peer
dependency)." `@tastic/achievements` is now a declared `peerDependency` here (`>=0.2.0`, the first release exporting `AchievementCatalogRow` - see Peer
Dependencies below), the first (and so far only) dependency this package takes on
`@tastic/achievements`, and it's type-only: no value import, no runtime coupling. It's currently
resolved via yalc (`file:.yalc/@tastic/achievements` in `devDependencies`) rather than a real
npm-published version, matching this repo's own "Local development (yalc)" flow documented above,
ahead of `@tastic/achievements` cutting a real release.

**2026-12-30: written out here again, on purpose this time.** That import made every app on `./chrome` install
`@tastic/achievements` to type-check, games or not, just as it was getting native iOS code (`entries.md`, the
chrome subpath). `AchievementUnlockList`, main entry only, keeps its `AchievementTier` import.

Both components are exported from `src/index.ts`'s barrel and covered by their own test files
(`src/__tests__/AchievementCatalogSection.test.tsx`, `src/__tests__/ActivityStatSection.test.tsx`).

### `AchievementUnlockList` (2026-09-25)

The newly-unlocked rows on a game-over / round-over card, extracted from 5 per-app copies (Snake's
`GameOverDialog`, LightCycles' `MatchOverDialog`, Pong's/AirHockey's/BoxHockey's `game.tsx`). The
copies agreed on the badge (tier color, 18px circle, black icon) and title, but had drifted to three
owner markers: `ProfileChip`-or-color-avatar (Pong, AirHockey), a color circle with the profile tag
(LightCycles), a trailing YOU/OPPONENT label (Snake), and none at all (BoxHockey). Jay chose to
converge on the first. `tierColors` is a required prop rather than a default read from
`ACHIEVEMENT_TIER_COLORS`, so `@tastic/achievements` stays type-only here (see below). The guest
avatar's icon uses `getContrastColor(color)`, where Pong/AirHockey used the theme's on-color; same
result for their theme primary/secondary colors in practice. Snake's 2 Player game-over card was
checked in a browser (guest seats, bronze unlocks, no console errors); the other four were not.

### `CornerActionButtons` takes an opt-in `hitSlop` (2026-10-15)

Each corner's touch target is its 40pt box (size 24 plus Paper's 8pt padding; Paper's 6pt margin
and the 8pt corner offset sit outside it). The optional `hitSlop` prop (`number | Insets`) goes to
both buttons' own `hitSlop` unchanged; the `style` (corner offset) is the same with or without it,
which the test checks. Hangman passes 4 for 48pt targets, matching the 4pt slop its drawer headers'
IconButtons use.

**It only works with `@rific/feedback-press` 0.13.0 or later.** Paper's IconButton clips its touchable
to the 40pt box (a Surface with `overflow: 'hidden'`), and RN's native hit testing never reaches past a
clipping parent, so a `hitSlop` handed to Paper was always a no-op on device (Paper's own default slop
too). feedback-press 0.13.0's IconButton wraps the Paper button in an invisible Pressable that owns the
slop, with nothing drawn and no layout change; see feedback-press's CLAUDE.md for the mechanism and why it
isn't a style override. The peer floor here stays at `>=0.10.2`: on an older feedback-press the prop is
silently ignored rather than breaking anything. react-native-web ignores `hitSlop` entirely, so on web the
target stays 40pt.

**Jay chose opt-in (2026-10-15): one optional prop covering both corners, not a built-in slop on every
game.** That cuts against the guide's "uniform by construction" rule (below), so don't turn it into a
default without asking him. Omitting it keeps the 40pt target the other games have. Whoever passes it
owns the clearance: in Hangman the Difficulty and Hint pills sit 8pt from the button boxes, so a 4pt
slop leaves a 4pt gap, though the Hint pill's own `hitSlop={8}` already reaches into it. Where the two
slops overlap (4pt, only when the pill row fills the width), the corner button wins because Main.tsx draws the corners
above the game.

### Stats screen gaps found in Hangman's review (2026-10-16)

Hangman's Stats & Achievements screen (BaseStatsScreen and friends through `./chrome`) turned up three
gaps, each fixed here for every game at once:

- **`BaseStatsScreen` labels its header arrow.** `backLabel` (default 'Back', CornerActionButtons'
  name and default) goes to the IconButton's `accessibilityLabel`; before, screen readers said only
  "button". `hitSlop` is opt-in and forwarded unchanged, the same as CornerActionButtons' (needs
  feedback-press 0.13.0+ to reach past Paper's clipped box; ignored on web). Not a default, for the
  same reason as the corner buttons' (Jay's opt-in call, 2026-10-15).
- **`AchievementCatalogSection` darkens the check mark and progress bar in light mode.** `checkColor`
  (which AchievementRow also uses for the progress bar) is `getBlendedColor('#000000', tierColor, 0.5)`
  when `!dark`, the raw tier color in dark mode. Raw gold and silver are about 1.4:1 and 1.8:1 on white;
  mixed, about 5:1 and 6:1. The badge keeps the true tier color (its glyph is black). This is
  Hangman's own `tierAccent`, promoted. No prop to turn it off: the five arcade games all render it on
  the default white screen, and Solitaire (white chrome on felt) renders AchievementRow itself.
  AchievementRow's own props stay literal, so a caller rendering rows itself picks its own colors.
- **`ConfirmDialog` handles Android back.** It's a Portal over a View, not a Modal, so back used to fall
  through to whatever was underneath (in Hangman, the stats screen's own listener closed the screen
  with the confirm still up). While visible it now adds a `hardwareBackPress` listener that calls
  `onCancel` and returns true; RN calls the newest listener first, so it wins over a screen's or
  Paper Modal's listener added before it opened. It always consumes the press, even with no
  `onCancel` (a confirm-only card, like Hangman's PnpHandoffDialog, has to be answered). A caller that
  wants back to dismiss a one-button card passes `onCancel` without `cancelLabel` (no button appears):
  BaseSettingsDialog's OK message does. `onCancel` is read through a ref so the listener is added once per opening: the
  callers pass inline arrows, and re-adding on every render would move it ahead of anything opened
  above it since. In the games' Paused card, Cancel is Quit, so back still leaves the match, as it did
  before through the router.

### Wells are the dialog surface on a shadow (2026-10-17)

Prompted by Solitaire, whose Achievements wells (a translucent tint) read as a different thing from its Home tiles
(an opaque card). Jay: every raised card should be the surface the dialogs use, fleet-wide; MD3's tonal elevation
was offered and turned down (it washes the surface with the primary, like the dialogs no longer are), so a well is
the plain surface plus MD3's level-1 SHADOW. `src/wellSurface.ts`:

- **`WELL_SHADOW`** is MD3's level-1 elevation shadow as a `boxShadow` (its web spec's two layers). `StatSection`'s
  section and every `AchievementRow` carry it. An app's own wells (Solitaire's Home tiles) use the same constant.
- **`useWellColors()`** gives `{ bg: surface, fg: onSurface, fgMuted: onSurfaceVariant }`, the dialogs' roles
  (`useOverlayCardColors`). It is the default for `StatSection`, `StatRow` (which sits in one) and `AchievementRow`.
  Every override prop still works.
- **Why the shadow, not just the surface:** react-native-paper's MD3 themes (which auto-paper keeps) give
  `background` and `surface` the same tone (#FFFBFE light, #1C1B1F dark), and BaseStatsScreen's light-mode #FFFFFF is
  the same to the eye, so a plain surface well vanishes on a light screen. In dark mode the surface is already lighter
  than BaseStatsScreen's black and the shadow barely shows. Before this, the defaults were a 6% white / 4% black tint.
- **`AchievementCatalogSection` and `ActivityStatSection` take `sectionBg`** (and ActivityStatSection `fg`/`fgMuted`),
  passed to their rows: an app with its own palette couldn't reach those two before. The catalog's heading is drawn on
  the screen, not a well, so its default is still the screen-derived muted color.
- **Not changed:** `BaseStatsScreen`'s own background (#000/#FFF by default), the badge colors, `LOCKED_BADGE_COLOR`.
- **Per app, when it takes this version:** Hangman passes `bg={theme.colors.surface}` to BaseStatsScreen, so its wells
  are surface on surface (the shadow alone shows them in light mode; in dark mode, little at all), and should drop that
  `bg`. LightCycles' own ColorStatRow/ProfileRankingRow repeat the old `#FFF`/`#000` text formula and should read
  `useWellColors()`.
- Seen on Solitaire's web build only (yalc-linked; light and dark on its felt, plus light with the felt covered white
  to stand in for a plain screen). Not on a device, not in another game.

## Frosted wells (2026-11-16)

From HexFleet: Jay found its stats screen's wells ignored the Blur setting while its own panels frosted over the nebula behind every screen. Wells now frost where the dialogs do. `src/WellBackground.tsx`:

- **`WellBackground`** is a well's background as a layer behind its content (render it first inside a well with no `backgroundColor` of its own): auto-paper's `BlurView`, clipped to the well's `radius`, while **`useFrostedWells()`** says so, and otherwise the theme's surface (`useWellColors().bg`), so a well looks exactly as it did whenever it can't frost. A `color` (a caller's `sectionBg`) is always painted solid. It takes no touches.
- **`useFrostedWells()`** is BaseSettingsDialog's Blur-row rule: the player's Blur setting on (`useBlur()`), an app that handed expo-blur to auto-paper's Provider (`useBlurModule()`), and not Android, where `BlurView` needs a blur target these wells don't have.
- `StatSection` and `AchievementRow` draw their wells on it (so `AchievementCatalogSection` and `ActivityStatSection` follow); both are exported for an app's own wells (HexFleet's battle cards). The shadow stays on the well itself and is drawn outside it, so a frosted well isn't darkened by it.
- **Every game's stats screen changes on iOS** wherever the app hands auto-paper expo-blur and Blur is on (its default): over BaseStatsScreen's plain black or white the frost reads as a slightly different shade of the surface, and over a backdrop (HexFleet's nebula) as glass. Tested in `WellBackground.test.tsx` (frosted, Blur off, no expo-blur, Android, a caller's color) and the updated StatSection and AchievementRow tests. Unreleased with the dialog icon color above (`npm run release:minor` makes both 0.32.0).

## Label lettering on READY? and the catalog heading (2026-11-25)

Two more lettering fixes from the same PuckTastic pass, in the same unreleased change as the card titles above (Jay approved both).

- **`AchievementCatalogSection`'s heading follows the theme's font**, then `useLettering().label`, as `StatSection`'s headings do: it hardcoded `fontFamily: MONO_FONT` under the lettering, so a pack with no `labelStyle` and a theme font that isn't monospace drew ALL ACHIEVEMENTS in monospace while the Stats tab's OVERALL and GOALS were in the theme's font (PuckTastic: Paper's). `MONO_FONT` is no longer imported there. Only the font changed: the heading keeps its own weight and spacing (not bold, `letterSpacing: 2`, `marginTop: 8`; StatSection's heading is bold on a well).
  - **Who changes:** every app drawing it with no label lettering and a theme font that isn't monospace: PuckTastic (Box Hockey's, Air Hockey's and the paddle games' stats), ArcheryDuel, DragonHoard, HellFleet, HexFleet, Labyrinth and Minesweeper. Unchanged: DuelTastic (its theme font is `MONO_FONT`, the pack's `fontFamily`), AlphaTastic (its `labelStyle` already set the font) and CardTastic (draws its own catalog).
- **`ReadyButton` takes the label lettering** in both looks: the outline's `[{ fontFamily: MONO_FONT, fontWeight: 'bold' }, lettering, fontOverride, color]` and the pill's `[styles.pillLabel, lettering, fontOverride, color]`, where `fontOverride` is `{ fontFamily: labelFontFamily }` when that prop is passed. So `MONO_FONT` (outline) and the theme's font at 13pt bold spaced 1 (pill) stay the defaults with no lettering, an explicit `labelFontFamily` still wins over the lettering's font (the rest of the lettering, case and size, still applies), and the label's color (the seat's, or the fill's own ink) wins over any color in it. AlphaTastic's `labelType` (its bold sketch at 14, capitals, no spacing) now letters READY?; it has no check mark glyph, so READY ✓'s check falls back to another font. Nothing in the fleet passes `labelFontFamily` to it today. `Lettering.tsx` imports only `react` and `react-native`, inside the lobby's allowed set.
  - **Who changes:** AlphaTastic, the one pack with a `labelStyle`, wherever it shows hud's READY? (the shell's loadout or `PlayerSetupPanel`). PuckTastic and DuelTastic set none, so theirs look the same.
- **Tests:** `AchievementCatalogSection.test.tsx` ("the heading's font, as StatSection's headings": no font of its own without a lettering, the lettering's under one) and `ReadyButton.test.tsx` ("a game's label lettering": the outline and the pill lettered in their own colors, `labelFontFamily` over the lettering in both, unchanged without the provider). Four of them fail on the old components.
- **Seen in PuckTastic** with the whole change packed and installed there (`npm install --no-save`), where its `npm run verify` passed (61 suites, 797 tests): on its web build at 402x874 the Achievements tab's ALL ACHIEVEMENTS is in Roboto (Paper's web font) like the Stats tab's OVERALL and GOALS (the heading stays weight 500, OVERALL is bold), and Air Hockey's card titles are monospace. No console errors. Put back after with `npm install`. AlphaTastic's lettered READY? was not seen.
- **Release:** a minor (0.38.0) for all three 2026-11-25 sections together, since `./guide` gains exports (`LetteringProvider`, `useLettering`, `Lettering`).

## BaseStatsScreen drops its off-screen children on Android (2026-11-30, 0.41.0)

From CardTastic's Stats on Jay's LG Stylo 6 (its CLAUDE.md, "The Stats screen on the LG Stylo 6"): every frame while scrolling, Android walks every view on the page, off screen or not. React Native's views don't clip their children, so nothing is skipped.

- **The prop:** `BaseStatsScreen`'s `FadingScrollView` has `removeClippedSubviews` on Android only, as React Native's own FlatList does. Only the scroller's direct native children are dropped, but Fabric flattens a well's contents into the page (a well is a background with its rows beside it, not round them), so that's 638 children on CardTastic's page and about 45 to 59 of them attached at once.
- **Measured** on the Stylo (CardTastic Perf, the screenshot seed, three swipes twice, the same tree and base APK with two bundles): 45 and 45 fps without, 58 and 60 with; main thread median 16 to 5 ms, RenderThread 21 to 11. Opening the game menu got quicker too (worst main-thread frame 0.72 to 0.83 s without, 0.59 to 0.66 with).
- **The prop alone broke open menus:** a child is dropped by its own bounds, and a menu hangs outside its row's (`PopoverBody`). With the Solitaire menu open, scrolling the row past the top made the whole menu vanish, its press-away overlay still up, until the row came back. Seen on the Stylo.
- **So the page holds still while a menu on it is open** (`ScrollHold.tsx`, Android only): `PopoverBody` takes a hold from the page round it (a context, in a layout effect, counted so two menus can overlap) and `BaseStatsScreen` passes `scrollEnabled={false}` while any is held. A drag off the menu then closes it, through the press-away overlay. Every picker here and in `@tastic/profile` opens through `PopoverBody`, so `@tastic/shell`'s stats screen, HexFleet's Battle History and Achievements, ArcheryDuel's and Minesweeper's get it with no change. iOS and the web scroll under an open menu as before, and take no holds.
- **Tried and dropped: turning the prop off while a menu is open.** The menus held up, but React Native's setter (0.88) clears each view's clipping tag as it puts it back and then reads it, logging a soft exception with a stack trace per view (`View missing clipping tag`, about 1 ms each on the Stylo): opening a menu took 1.1 to 1.3 s against 0.7 to 0.8. A child with no size would also stay detached after it, since it never meets the screen, and later child indexes would be off. Don't toggle the prop on a mounted page.
- **Keep in mind for a page's content:** anything drawn outside its own layout box (a shadow, a tooltip, an absolute child of a flattened view) goes when its box leaves the screen.
- **Checked on the Stylo** in CardTastic: the pickers' menus at the top of the page and with their row cut by the top edge (a pick, a drag inside the menu, a drag off it, a press away on a well and on the header, the player menu); fast flings to the bottom and back, stopping partway, mid-fling, and started while the wells were still coming in (43 hierarchy dumps against the whole page's children: none missing, none extra); Records and Achievements scrolled to the bottom; Reset's confirm and Android back out of it; nothing from React Native in the log. **Not checked:** a menu taller than the room under it (held sideways), TalkBack, the other packs, an iPhone or the web (unchanged there but for the `scrollEnabled={true}` that was already the default).
- **Tests:** `BaseStatsScreen.test.tsx`' "its off-screen children" (dropped on Android and held still from the first menu opening to the last closing, a menu unmounted while open, iOS and the web left alone and not rendered again). JavaScript only.

## BaseStatsScreen has no header band in a landscape window (2026-11-30, 0.41.0)

Jay, on CardTastic's Stats sideways: "The header reserves a bunch of the vertical space unnecessarily". The band (8pt, the arrow's 52pt, 8pt) kept 68 of a 402pt-tall phone whatever was scrolled to, and the title under it repeated the picked tab. CardTastic is the only game that turns on a phone, but any that does, and every one on the web or a tablet held sideways, has it (Jay: upstream).

- **In a window wider than tall** (`ScreenFrame`'s own test for its cap) the header is the arrow alone, absolute in the window's corner (where Home, the setup screens and the games have theirs), and the page runs the window's whole height below the status bar's inset (a `marginTop` on the scroller, so nothing scrolls under an iPad's status bar; a phone sideways has no top inset). Its first line is on the arrow's: 14pt down, 40pt tall.
- **`tabs`** are the page's own, first on it in both. Sideways they're that first line and the title isn't drawn; without tabs the title is, and scrolls away, as the Settings and Rules sheets' headers do.
- **`maxContentWidth`** caps the page in a landscape window. The cap moved here from `ScreenFrame` because the arrow has to stay in the window's corner while the page is centered; it's the content's side padding, not a wrapper, since Android drops the scroller's direct children (above) and a wrapper would be the only one. The padding is never under 60pt plus the bigger side inset, both sides, so the page clears the arrow: 600pt of content on an 874pt phone (as before, from 137 in), 547 on a 667pt one. The scroller is the window's full width, so the margins scroll it.
- **One tree both ways:** turning the phone remounts nothing on the page (an open menu, wells already drawn).
- **Downstream:** `@tastic/shell`'s stats screen passes both; CardTastic's Daily board passes `maxContentWidth` (its `ScreenFrame` had the cap). HexFleet's Continue, Battle History, Stats and Achievements, ArcheryDuel, Minesweeper and Otto's Orchard get the band's removal with no change, in a landscape window only (HexFleet's own ScrollScreen draws the old header by hand, and would differ from them there). **Not done:** `@tastic/profile`'s Profiles and Edit Profile screens draw the same band themselves.
- **Seen** on CardTastic's web build through a Metro overlay (dark): 874x402 and 667x375 (the whole calendar on screen at the top, both), 1180x820, 402x874 (unchanged), the game menu open and closed by a press on the margin, Back with it open, a scroll started on the margin, the Daily board with its title scrolled away. **Not seen:** a device, an iPhone's side insets, Android, light mode.
- **Tests:** `BaseStatsScreen.test.tsx`' "in a landscape window".
