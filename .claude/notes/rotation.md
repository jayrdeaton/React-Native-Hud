# Rotation, and why nothing here turns

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

`ScreenFrame` moved to `@rific/dialogs` on 2026-12-30, and `ContentGutter` was deleted.

## ContentGutter reads the rotated footprint (2026-09-19)

(Superseded 2026-11-17: `ContentGutter` reads plain `useWindowDimensions()`, see the last section.)

`ContentGutter` clamps against `@tastic/core`'s `useRotatedWindowDimensions()`, not raw
`useWindowDimensions()`. Under a fake-landscape ancestor (`FakeLandscapeView`) the raw width never
changes (the OS window is portrait-locked), so the old read capped a rotated play area at the portrait
width (402) while its contents laid out for the landscape width (874), clipping the board. The hook is
an exact identity with `useWindowDimensions()` at no rotation, so unrotated behavior is unchanged.
`@tastic/core` peer range raised `>=0.3.0` -> `>=0.5.0` (first tag exporting the hook).

Audit of the other raw `useWindowDimensions()` / `useSafeAreaInsets()` consumers, deliberately left as-is:
- `useAutoAlign`: window size is used against `measureInWindow` results, which are in raw window
  coordinates, and `rotateRect` pivots about the raw window centre; the overflow tests compare the
  rotated (visual) rect to the physical screen edges. Raw size is the correct value here - swapping it
  would break the pivot.
- `useZoneClampedAlign`: same raw-window reasoning; its insets are physical device edges (see its own comment).
- `InlineColorPicker`: window width only feeds the auto-column clamp. Inside a rotated ancestor raw width
  under-counts columns (conservative, never clips), and the popover's overflow check runs against the
  physical screen, so a wider rotated picker would not be clearly better. Maintainer: pass `columns`
  explicitly if a landscape layout wants more.
- `guide/HowToPlayDialog`: card width from raw window width; correct as long as the dialog mounts at the
  root (outside the rotated view). If it is ever mounted inside a rotated ancestor, switch it to
  `useRotatedWindowDimensions` (would need a core import in that entry point, which it avoids on purpose).

## `rotation` defaults to 0; core's inert helpers gone (2026-11-17)

`@tastic/core` 0.15 handed turning to the OS: its `useRotation()` became always 0 and `useRotatedWindowDimensions()` the plain window size, kept only until this package stopped calling them. Now it has, so core can delete them (and `useRotationAwareStatusBar`, `getViewRotation`, `getFixedZoneRotation`, `OrientationProvider`) in its next minor.

- **Defaults:** `RotatedFrame`, `BaseSettingsDialog`, `BaseStatsScreen`, `SectionedDropdown` and `InlineColorPicker` take `rotation = 0` instead of falling back to `useRotation()` (`ControlSchemePicker` passes its own straight through, so it follows). `ConfirmDialog`, `UpdateDialog` and `useCompactDialog` already defaulted to 0.
- **Window size:** `ContentGutter` reads `useWindowDimensions()`; `useCompactDialog`'s guess before the backdrop's first layout is the window (`measured ?? window`), read along the card's own axis as before.
- **What still turns:** nothing, as of the next section (same release): every `rotation` prop went.
- **Peer:** `@tastic/core` `>=0.15.0`. With the defaults at 0, a hud on core 0.14 (which still draws the turn) would leave its dialogs upright on a turned screen. Apps still on core `^0.14` stay on hud `^0.25` or older and never pick this up.
- **Release order:** this hud first (a minor: 0.34.0), then core's removal. An app that bumps core to the removing minor has to take this hud with it, since hud 0.33 and older import `useRotation`.
- **Tests:** the jest mock (`src/__mocks__/tastic-core.ts`) no longer has `useRotation`/`useRotatedWindowDimensions`. The "live rotation when omitted" cases became "0 when omitted"; ContentGutter's rotated-footprint cases became one landscape-window case.
- **Dev dependencies** brought current in the same pass: `@tastic/core` ^0.17.0, `@rific/auto-paper` ^0.15.1, `@rific/updater` ^0.9.2, `tsup` ^9.0.0 (built as before, no config change), and `npm update` for the patches. ESLint 10 and TypeScript 7 stay out, as fleet-wide.

## Rotation removed; `RotatedFrame` is `ScreenFrame` (2026-11-17)

Same 0.34.0 as the section above. Nothing in hud turns any more: the OS turns the screen, and face to face is `@tastic/split-screen`'s job (`DualZoneLayout` turns player 2's half 180, and the inline popovers drawn in it turn with it).

**How it was decided.** The brief was to drop only the +/-90 paths and keep 180 for face to face. Asked whether to narrow `rotation` to `0 | 180`, Jay asked whether anything still used rotation at all; nothing on core 0.15+ passes an angle to hud. Jay asked next whether face-to-face split screen was a rotation feature, since split-screen was meant to handle it. It is split-screen's: hud's `rotation` was only an opt-in for pieces that can't pick up the zone's turn (dialogs, which portal to the app root, and popover placement math), and nothing used it. Jay then said to remove it all, and picked the rename to `ScreenFrame`.

**The fleet check.** A grep of every repo in `~/Developer` on core 0.15+ (CardTastic, DragonHoard, DuelTastic, HexFleet, Labyrinth, PuckTastic, Swirlio, `@tastic/shell`, `@tastic/profile`, `@tastic/split-screen`): no non-zero `rotation` or `colorRotation` reaches any hud component or hook, and no `lockOrientation`/`onLockOrientationChange` (CardTastic and PuckTastic only strip the old persisted fields in migrations). Their only 180s are DuelTastic's and PuckTastic's own seat toasters (their own `SeatFrame`), and PuckTastic's -90 court is its own transform with core's `rotateInsets`. Apps on core `^0.14` stay on hud `^0.25` or older.

- **Gone:** the `rotation` prop on `SectionedDropdown`, `InlineColorPicker`, `ControlSchemePicker`, `BaseSettingsDialog`, `BaseStatsScreen`, `ConfirmDialog`, `UpdateDialog`, `GuideProvider` and `HowToPlayDialog`; `PlayerSetupPanel`'s `colorRotation`; the `rotation` argument of `useAutoAlign` (so `bounds` is its 4th argument now), `useZoneClampedAlign`, `useCompactDialog` and `getGuideCardSize`; `rotateRect`; the `PopoverRotation` and `GuideRotation` types; the guide's 520pt quarter-turned card width.
- **`ScreenFrame` (src/ScreenFrame.tsx)** replaces `RotatedFrame`: `View > [Portal.Host] > column`, with `portalHost`, `passThrough` and `maxContentWidth` as before. No `FakeLandscapeView`, no `rotatedSafeArea` (it only re-provided the same insets at 0). `passThrough` makes the root and the column box-none, the same touch behavior `FakeLandscapeView`'s outer box-none plus inner box-none gave. No alias for the old name (Jay's no-backward-compatibility rule).
- **`BaseSettingsDialog`** keeps `<Portal><ScreenFrame portalHost passThrough>` around the Dialog and its two ConfirmDialogs, so the sheet and the cards opened from it share one host mounted at first open. The frame existed for the turn and could probably go, but the sheet's portals weren't reworked without a device to check them on. Lock Orientation (row and props) is gone; `isTouchPrimary` gates only Keep Awake; the sheet's width uses the plain safe-area insets.
- **`useZoneClampedAlign`** still flips above/below for `zone.rotated`: that's split-screen's turned zone, not a hud rotation. Its doc's measureInWindow gap note stays.
- **hud's `@tastic/core` imports** are now only `clamp`, `computeContentBounds` and `useIsTouchPrimaryDevice`; the jest mock lost `toRotationStyle`, `rotateInsets`, `rotateDimensions` and `FakeLandscapeView`.
- **Kept:** `PlayerSetupPanel`'s `useSeatPickerAlign`. It only existed for a screen turned by the drawn rotation, and no pack sets `@tastic/shell`'s `usePickerAlign` today, but removing it changes the shell's `PackDefinition` too, so that's the shell's call.
- **Tests:** every rotation case went (Lock Orientation, `rotateRect`, the turned guide card, the pass-through `rotation` cases, `colorRotation`); `RotatedFrame.test.tsx` became `ScreenFrame.test.tsx`; `BaseSettingsDialog`'s frame tests read a wrapped `ScreenFrame` mock instead of `FakeLandscapeView`; assertions on `useAutoAlign`'s arguments lost the trailing 0. 533 tests.
- **Core after this (not changed here, grep of the 0.15+ repos):** no hud or app imports `FakeLandscapeView`, `rotateDimensions` or `toRotationStyle` any more, and nothing outside core names `ViewRotation`. `rotateInsets` (with `ViewRotation` as its parameter type, quarter turns included) is still used by PuckTastic's courts and core's own `computeContentBounds`.
- **Downstream when they move to hud 0.34:** `@tastic/shell` renames `RotatedFrame` to `ScreenFrame` at its 4 call sites (`RootLayout` twice, `ProfilesRoute`, `StatsScreen`) and drops `rotatedSafeArea` from them, and drops `rotation={0}` from its `BaseStatsScreen`. `@tastic/profile` drops its pickers' `rotation` prop (`ProfilePicker`, `OptionPicker`, `PickerMenu`, typed with hud's `PopoverRotation`), passes nothing as `useAutoAlign`'s 4th argument, and drops its tests that pass 90/-90.
