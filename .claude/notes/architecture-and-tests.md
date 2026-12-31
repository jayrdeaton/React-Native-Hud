# Architecture, public API, tests and code style

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The file list here is from before 2026-12-30, when much of it moved to other packages: `.claude/CLAUDE.md` says where.

## Architecture

## Architecture

### Source files (`src/`)

| File | Purpose |
|---|---|
| `usePopoverHost.ts` | `{openId, toggle, close}` - tracks which one popover is open within a group. One instance per independent editor (e.g. one per player's panel) so opening a popover in one group never affects another. |
| `PopoverBody.tsx` | Low-level popover shell: position (`align`/`verticalAlign`, or `side`/`sideOffset` beside its trigger since 0.44), the connecting caret triangle, `hidden` for laying a box out unseen, and since 0.45 a box that keeps a press on its own background. Rendered inline as an absolutely-positioned sibling of its trigger - never via Portal - so it inherits any rotation transform the trigger's zone applies. With a side align the caret's base is kept past the box's rounded corner (`cornerRadius`, default 12): @tastic/profile's plain 28px picker trigger put it inside the curve, a jagged notch Jay saw in HexFleet's loadout (2026-11-15). |
| `useAutoAlign.ts` | Measures a trigger's on-screen position via `measureInWindow` (where it's drawn, after every turn above it) and picks where a popover of a given size opens inside the safe area: below if it fits, above if it fits, beside with `beside`, else the bigger of above and below. Also returns `maxHeight`, the room where it opens, for the caller to cap content and scroll. Holds `placePopover` (the decision, pure) and `usePlacement` (the hook useAutoAlign and useZoneClampedAlign share). See "Long menus never enter the safe area" below. |
| `SectionedDropdown.tsx` | Popover holding any mix of single-select ("pick one", radio-style) and multi-select ("pick some", checkbox-style, optional all/clear footer) sections, divided by rules. Covers a plain single-value picker, a multi-select toggle list, or a combined menu (e.g. frequency + which types) - all the same component. Its trigger renders a `TriggerGaugeHost` ring showing every section's current state at a glance, without opening the menu. |
| `ControlSchemePicker.tsx` | A `SectionedDropdown` opinionated for one job: picking which physical input (a keyboard layout - the raw layouts themselves live in `@tastic/input`, this repo has no opinion on which exist - or something else entirely, e.g. "keep using pointer input") drives a local seat in a couch-multiplayer game. Fixes the trigger icon/accessibility label and, the actual reason it's its own component rather than a usage snippet, bakes in the `Platform.OS === 'web' && !useIsTouchPrimaryDevice()` gate every consumer was independently re-deriving - renders `null` outside that (a physical-key scheme has no meaning on native or a touch-primary device), so it's safe to mount unconditionally inside a caller's own per-seat layout. Generic over `T`, same as `SectionedDropdown`'s own `MenuOption<T>` - a caller always supplies its own `options`. |
| `InlineColorPicker.tsx` | Swatch-grid color popover. Auto-computes column count from screen width (4-5 columns - clamped to whichever fills a complete row of `defaultColors`' 20 swatches). Supports a "taken" color shown disabled or swappable. |
| `TriggerGauge.tsx` | Skia-drawn (`Canvas`/`Path`/`Skia`) decorative ring of animated (`react-native-reanimated`) tick marks around a trigger, showing which option(s) are active without opening the popover. Pure presentational, no popover/host coupling. Not exported directly - see `TriggerGaugeHost` and Public API below. |
| `TriggerGaugeHost.tsx` | The only supported way to render a trigger gauge. A module-scope `React.lazy` that awaits `loadSkiaWeb()` (a no-op on native) and then imports `TriggerGauge.tsx`, inside a `Suspense`, so Skia is only evaluated once a gauge mounts: never when an app imports the barrel (real Skia throws at import in every app's Jest run, and no app mocks it) and never before CanvasKit has loaded on web. It's the web half of the fleet's Skia host pair, used on both platforms (see "One way to load Skia" below). Default export, re-exported as a named export from `index.ts`. |
| `loadSkiaWeb.ts` | Native counterpart to `loadSkiaWeb.web.ts` - resolves immediately, since Skia-on-native (JSI, no WASM) needs nothing awaited. Must never import `@shopify/react-native-skia/src/web`, even conditionally - see the file's own comment on why Metro would still pull `canvaskit-wasm`'s `require('fs')` into the native bundle graph. Exported from the barrel and from `@tastic/hud/skia`; every app's `.web.tsx` Skia host awaits it (see "One way to load Skia" below). |
| `loadSkiaWeb.web.ts` | Web counterpart - thin wrapper around `@shopify/react-native-skia`'s own `LoadSkiaWeb` (imported from its `/src/web` subpath), which fetches the CanvasKit WASM build Skia's web target renders through, called with `{ locateFile: locateSkiaWebFile }`. Metro's platform-extension resolution (this file vs. `loadSkiaWeb.ts`) is what keeps this out of the native bundle. |
| `locateSkiaWebFile.ts` | `locateSkiaWebFile(file)`: `${process.env.EXPO_BASE_URL ?? ''}/${file}`, the `locateFile` `loadSkiaWeb.web.ts` hands CanvasKit. No imports, so it's exported from the barrel and from `@tastic/hud/skia`, for code that calls Skia's own `LoadSkiaWeb` or `WithSkiaWeb`. See "Skia's wasm comes from the base URL" below. |
| `skia/index.ts` | The `@tastic/hud/skia` entry: `loadSkiaWeb`, `locateSkiaWebFile` and `lazySkia`, with none of the barrel's peers, so every app's Skia host files can import from it. See "One way to load Skia" below. |
| `skia/lazySkia.tsx` | `lazySkia(load)`: the web half of an app's Skia host pair as one call, a `React.lazy` over `loadSkiaWeb().then(load)` inside a `Suspense` with a `null` fallback. `./skia` only, not the barrel. See "`lazySkia` in `./skia`" below. |
| `ReadyButton.tsx` | Per-player or standalone ready toggle - outlined until ready, then fills solid with the player's own color. With `surfaceColor` (a loadout over a felt) it is a pill on that surface instead; see "Ready on a felt". `label` says something else in place of READY? (see "Ready says what it starts"). |
| `PressAwayOverlay.tsx` | Invisible full-bleed `Pressable` for press-away-to-close. Rendered as an early sibling of real content so paint order keeps every real control directly tappable; only genuinely empty space falls through to it. |
| `fonts.ts` | `MONO_FONT` - the system-monospace default every component's `labelFontFamily` prop falls back to. |
| `menuOption.ts` | The `MenuOption` type alone (a `SectionedDropdown` option, and a CPU's difficulty levels), out of `SectionedDropdown.tsx` so `@tastic/hud/lobby` can export it without reaching Skia. `SectionedDropdown.tsx` re-exports it, so every import of it from there still works. |
| `lobby/index.ts` | The `@tastic/hud/lobby` entry: `PlayerSetupPanel`, `ReadyButton`, `SharedActionBand`, `useZoneClampedAlign`, `OptionGroup`, `OptionActions` and `MenuOption`, with no Skia. See "The lobby subpath" below. |
| `index.ts` | Public export barrel - see Public API below. |

## Public API

The complete `src/index.ts` export barrel, reachable at the package's main `"."` entry point.
`package.json`'s `exports` map also has four subpaths, each a standalone build with less of this
barrel's peer-dependency surface: `"./skia"` (the web Skia loader; see "One way to load Skia" above),
`"./guide"`, `"./chrome"` and `"./lobby"` (see their own sections above). Skia host files import `loadSkiaWeb` from
`@tastic/hud/skia`, not the bare `'@tastic/hud'` barrel below, even in an app that already has every
peer this kit needs, so the host files match across the fleet.

```ts
export { MONO_FONT } from './fonts'
export { ControlSchemePicker, type ControlSchemePickerProps } from './ControlSchemePicker'
export { InlineColorPicker } from './InlineColorPicker'
export { loadSkiaWeb } from './loadSkiaWeb'
export { locateSkiaWebFile } from './locateSkiaWebFile'
export { PopoverBody } from './PopoverBody'
export { PressAwayOverlay } from './PressAwayOverlay'
export { ReadyButton } from './ReadyButton'
export { type MenuOption, type MenuSection, type MultiSelectSection, SectionedDropdown, type SingleSelectSection } from './SectionedDropdown'
export type { TriggerGaugeProps } from './TriggerGauge'
export { default as TriggerGaugeHost } from './TriggerGaugeHost'
export { type PopoverAlign, type PopoverVerticalAlign, useAutoAlign } from './useAutoAlign'
export { type PopoverHost, usePopoverHost } from './usePopoverHost'
```

(This list - and the rest of this doc's Architecture/Testing sections below - was already missing
several real exports, e.g. `AchievementRow`, `BaseSettingsDialog`, `BaseStatsScreen`, `ContentGutter`,
`CornerActionButtons`, `LabeledDropdown`, `SharedActionBand`, `StatRow`, `StatSection`, before this
edit; only `ControlSchemePicker` was added here, so it's still not a complete/accurate barrel - cross-
check `src/index.ts` directly rather than trusting this list exhaustively. Also now missing, as of
the 2026-09-17 `alignOverride`/zone-awareness pass (see README's "Zone-aware popovers" section for
the full story): `AlignResult`, `getColorPopoverId`, `getCpuDifficultyPopoverId`, `PlayerSetupPanel`,
`useZoneClampedAlign`. Also now missing, as of the 2026-09-18 achievements-scaffolding +
`useQuitConfirmation` passes (see Architecture above): `AchievementCatalogSection`,
`ActivityStatSection`, `QuitConfirmation`, `useQuitConfirmation` - this doc's own staleness
compounding is itself evidence for cross-checking `src/index.ts` directly rather than trying to keep
patching this list forward piecemeal.)

`TriggerGauge` itself (the raw Skia component) is deliberately **not** exported - only its type
(`TriggerGaugeProps`) is. A value re-export would force the bundler to fold `TriggerGauge.tsx`'s own
eager `Skia` import into a chunk shared with `TriggerGaugeHost`'s lazy dynamic import, defeating the
lazy-load split for every consumer on every platform. `TriggerGaugeHost` is the only supported way to
render it.

## Testing

- **Framework:** Jest (via `@infinitetoken/jest-config/react-native`, jsdom environment) + `ts-jest`
  (bundled by the shared preset, not a direct dependency of this repo) + `@testing-library/react`
- **Location:** `src/__tests__/*.test.ts`
- **Mocks:** `src/__mocks__/` - `react-native`, `react-native-paper`
- **Current suite** (2026-12-05): 46 test files, 618 tests, all passing. (2026-11-12: 44 test files, 539 tests, all passing (`lazySkia.test.tsx` was the 44th; on 2026-10-29 it was 43 files and 516 tests, the lobby entry's boundary test, 28 cases, being the 43rd)). (As of the `SkiaGate` addition, 2026-09: 24 test files, 160 tests -
  now covers component rendering too, not just hooks (this doc previously said otherwise; that was
  already stale before this edit).)
- **Coverage** (`npm test`, freshly run): ~99.6% statements / ~90% branches / ~99% functions overall,
  comfortably clears the fleet shared preset's own default 70% threshold (genuinely enforced -
  `collectCoverage: true` in the shared config, not just documented), so `jest.config.cjs` carries no
  local `coverageThreshold` override at all. If one gets added back for a genuine gap, don't set it
  below what real coverage already achieves.
- When adding new hook behavior, add a corresponding test case.

## Code Style

Enforced entirely by the shared `@infinitetoken/eslint-config/react-native` preset (`eslint.config.cjs`
is a bare `module.exports = require('@infinitetoken/eslint-config/react-native')` - no local
overrides) and its bundled Prettier config (`package.json`'s `"prettier"` field points at
`@infinitetoken/eslint-config/prettier`). Run `npm run lint` before finishing any task.

**Prettier config:**
- Single quotes, JSX single quotes
- No semicolons
- No trailing commas
- Print width: 1000 (effectively disabled)

**Non-default ESLint rules (traced through to the shared preset's source):**
- `simple-import-sort/imports`, `simple-import-sort/exports` - warn
- `react-native/no-inline-styles`, `react-native/no-unused-styles` - warn (`react-native/no-raw-text` is explicitly off)
- `no-console` - warn
- `react-hooks/rules-of-hooks` - error; `react-hooks/exhaustive-deps`, `react-hooks/refs`,
  `react-hooks/immutability`, `react-hooks/preserve-manual-memoization`, `react-hooks/set-state-in-effect` - warn
- `@typescript-eslint/no-unused-vars` - warn, but a `_`-prefixed name (var/arg/caught-error) is
  exempt fleet-wide (e.g. `const { id: _id, ...rest } = obj`)
- `@typescript-eslint/no-require-imports` - off
- `package-json/order-properties`, `package-json/sort-collections` - warn, on `package.json` itself
- Test/mock files (`__tests__/`, `__mocks__/`) are linted like any other source, except
  `@typescript-eslint/no-explicit-any` is off there
