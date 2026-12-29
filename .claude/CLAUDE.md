# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

# @tastic/hud

Visual component kit for local-multiplayer React Native games: inline (non-modal) popovers,
dropdowns, color pickers, gauges, ready buttons, and dialogs - built so a control scoped to one
player's own zone never blocks the rest of the screen, which is what lets two players configure
their own settings on one shared device at the same time.

Part of the `@tastic` package ecosystem - game-specific UI, as opposed to `@rific`'s generic React
Native tooling. Published (public) at https://www.npmjs.com/package/@tastic/hud - `package.json` has
no `"private"` field and `publishConfig.access` is `"public"`; the registry currently has `0.1.0`
through `0.1.5`, matching this repo's current version and `v0.1.5` git tag. Sibling package:
`@tastic/split-screen` (`../React-Native-Split-Screen`), the two-player layout/orientation engine
this kit's components are designed to render correctly inside (in particular, `PopoverBody`'s
positioning survives an ancestor's 180° rotation). Neither package depends on the other - they
compose at the consuming app's own screen.

## Commands

```bash
npm run lint      # ESLint (includes Prettier via eslint-plugin-prettier) check
npm run fix       # Auto-fix lint/format issues
npm run typecheck # TypeScript type check (tsc --noEmit)
npm test          # Run all Jest tests (with coverage)
npm run build     # Compile to dist/ via tsup
npm run verify    # lint && test && typecheck && build - the full gate, also run by CI and by `preversion`
```

Always run `npm run lint` before finishing any task.

## Release

Version bumps, tagging, and pushing are handled by dedicated npm scripts - never run `npm version`
directly:

```bash
npm run release:patch   # npm version patch && npm run release
npm run release:minor   # npm version minor && npm run release
npm run release:major   # npm version major && npm run release
```

`npm run release` itself is just `git push --follow-tags`. `preversion` runs `npm run verify` first,
so a bump can't proceed with a broken lint/test/typecheck/build. The `Publish` GitHub Actions
workflow (`.github/workflows/publish.yml`) fires on `v*` tags and calls the fleet's shared
`infinitetoken/Workflows/.github/workflows/npm-publish.yml@v1`, which runs `npm publish` with
provenance. `.github/workflows/ci.yml` calls the shared `npm-ci.yml@v1` workflow on every PR and push
to `main`.

### Local development (yalc)

For consuming apps that want changes before a real release, linked via yalc rather than the
registry:

```bash
npm run build && yalc publish   # from this package
cd ../your-game && yalc add @tastic/hud && npm install
```

Re-run `npm run build && yalc push` after any change to propagate it to every linked consumer.

The fleet's way now is a packed tarball, never yalc (see `@tastic/shell`'s CLAUDE.md, "Local development"): `npm run build && npm pack`, then `npm install --no-save` it in the app. **Build first:** there's no `prepack`, so `npm pack` alone ships whatever `dist/` was last built beside the current `src/`. An app then looks right (Metro reads `src` through the `react-native` condition) while its Jest and typecheck read the stale `dist` (found 2026-12-05: PuckTastic's tests ran on the old switch rows while its simulator showed the new ones).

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

### One way to load Skia: the host pair and `@tastic/hud/skia` (2026-10-17)

`SkiaGate` was extracted in 2026-09 from hand-copied `SkiaGate.tsx`/`SkiaGate.web.tsx` pairs in seven apps
(ArcheryDuel, Asteroids, RampantRats, Ember-Vein, HexFleet, FreeRide, HowBig), with its own `./skia-gate`
subpath so apps without the barrel's peers could reach it. By 2026-10-17 the fleet still loaded Skia on web
four ways: the host pair below (LightCycles, BoxHockey, Pong, AirHockey), `SkiaGate` (the seven above plus
Minesweeper and OttosOrchard), Shopify's `WithSkiaWeb` in a platform pair (Snake, Mancala), and a private
copy of `loadSkiaWeb` (Swirlio). Jay picked one, the host pair, and **`SkiaGate` and `./skia-gate` were
removed** (breaking).

- **The host pair**, two files per Skia component (code in the README's "Skia on web"): `BoardHost.tsx`
  renders the Skia component directly; `BoardHost.web.tsx` is a module-scope
  `lazy(() => loadSkiaWeb().then(() => import('./Board')))` inside a `Suspense` (since 2026-11-12, one
  `lazySkia(...)` call; see "`lazySkia` in `./skia`" below). Why it won over
  `SkiaGate`: native draws on the first frame (`SkiaGate`'s native side mounted through a dynamic import
  and a state update, so every `SkiaGate` app had a blank first render on native for nothing); the lazy
  component sits at module scope by construction (`SkiaGate` remounted whenever a caller forgot to hoist
  `getComponent`); and every app goes through hud's one loader, so one cached load and one place for the
  base-URL rule. The pair can't move into hud: rendering on the first frame on native needs a static
  import of the app's own component, which only the app can write (the web half's wrapper could, and
  did, as `lazySkia`).
- **`TriggerGaugeHost` stays lazy on native.** It uses the web half on both platforms (`loadSkiaWeb()` is a
  no-op on native). A static import would evaluate Skia whenever an app imports the barrel, and real Skia
  throws at import under Jest ("Native Skia Module failed to correctly install JSI Bindings!"), checked
  2026-10-17 by requiring it inside Snake's jest-expo setup. No app mocks Skia, so every app suite that
  imports `@tastic/hud` would fail. The same applies to an app's own native host: a test that imports it
  imports Skia.
- **`@tastic/hud/skia`** (`src/skia/index.ts`, its own tsup entry) exports `loadSkiaWeb`,
  `locateSkiaWebFile` and (since 2026-11-12) `lazySkia` with none of the barrel's peers: Ember-Vein, FreeRide, HowBig, Mancala, RampantRats
  and Swirlio lack `@tastic/profile` and/or `@tastic/split-screen`, so importing `@tastic/hud` there fails
  to bundle ("Unable to resolve module"). Both are also still in the barrel, but every app's host files
  import from `@tastic/hud/skia`, so the files match across the fleet. `src/__tests__/skiaImports.test.ts`
  walks the entry's imports (both platform files) and fails if it reaches anything but
  `loadSkiaWeb.ts`/`.web.ts`, `locateSkiaWebFile.ts` and `skia/lazySkia.tsx`, or imports any package
  except `react`, and `@shopify/react-native-skia/src/web` from the `.web` file.
- **Exports-map gotcha (from `./skia-gate`):** Metro does not platform-resolve an exports-map target.
  `./skia` points `"react-native"` and `"browser"` at the same `src/skia/index.ts`, which is fine only
  because that file has no `.web` twin: the split happens one relative import down, which Metro does
  resolve per platform (the same way the main barrel reaches `loadSkiaWeb.web.ts`). An extensionless
  target fails to resolve at all, and pointing `"browser"` at a file whose twin holds the web code
  bundles fine and then fails in the browser (`./skia-gate` shipped that briefly: `ReferenceError:
  CanvasKit is not defined` at the first mount). Grepping a bundle for `canvaskit` proves nothing (any
  Skia import mentions it); the only real check is a web export clicked through in a browser.
- **Rollout:** apps on `^0.23.0` don't take the removal until they bump (a 0.x caret stops at the next
  minor). Each app that still uses `SkiaGate` or `WithSkiaWeb` moves to the host pair when it takes this
  release: ArcheryDuel, Asteroids, Ember-Vein, FreeRide, HexFleet, HowBig, Minesweeper, OttosOrchard,
  RampantRats, Snake, Mancala and Swirlio (Swirlio also drops its own `loadSkiaWeb` copy). The four
  host-pair games only switch their import to `@tastic/hud/skia`. Molkky has no web loader at all and is
  out of scope (Jay, 2026-10-17).
- Removed with it: `SkiaGate.tsx`, `SkiaGate.web.tsx`, their two test files, the barrel's `SkiaGate`/
  `SkiaGateProps` exports and the mock `WithSkiaWeb`.

### `lazySkia` in `./skia` (2026-11-12)

PuckTastic and DuelTastic each carried an identical `src/shared/lazySkia.tsx`, the web half of the host
pair as one call; Labyrinth (`../Labyrinth`, plan sections 8 and 17) would have been a third copy, so it
moved here (Jay approved 2026-11-12). Released in 0.30.0.

- **`lazySkia<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P>`**
  (`src/skia/lazySkia.tsx`): the packs' copy unchanged in behavior, a `React.lazy` over
  `loadSkiaWeb().then(load)` inside a `Suspense` with a `null` fallback, with its comment on why (Skia binds
  `global.CanvasKit` at module evaluation, and only a dynamic import defers that). The one change is the
  import, `'../loadSkiaWeb'`, relative so Metro still picks the `.web` loader per platform. A web host is
  `export default lazySkia<BoardProps>(() => import('./Board').then((m) => ({ default: m.Board })))`,
  called at module scope. The native host is unchanged (it imports the component directly, so it draws on
  the first frame).
- **Exported from `@tastic/hud/skia` only, not the main barrel.** The README already sends every app's
  host files to `./skia`; `loadSkiaWeb` and `locateSkiaWebFile` are also in the barrel only because they
  were there before `./skia` existed.
- **`./skia` now imports `react`** (a peer of every entry). `skiaImports.test.ts` allows `react` from any
  file the entry reaches, and expects `skia/lazySkia.tsx` among them; Skia's `/src/web` is still allowed
  only from `loadSkiaWeb.web.ts`.
- **Rollout:** PuckTastic's and DuelTastic's `src/shared/lazySkia.tsx` switch to it (and are deleted) once
  Jay releases this and they bump hud; neither was touched here. Labyrinth uses it from the start.
- Tests: `lazySkia.test.tsx` (with `loadSkiaWeb` mocked and held open: nothing loads when `lazySkia` is
  called; nothing is imported or drawn until `loadSkiaWeb` resolves, then the component draws with its
  props; one load per host across renders, mounts and remounts; each call its own host; the same function
  from `@tastic/hud/skia`).

### Skia's wasm comes from the base URL (2026-10-17)

The web games are moving from `<game>.infinitetoken.com` to `games.infinitetoken.com/<game>/`, built
with Expo's `experiments.baseUrl` (set only for web builds). An export serves the app's
`public/canvaskit.wasm` at `<baseUrl>/canvaskit.wasm`, but hud's web loaders called `LoadSkiaWeb` with
no `locateFile`, so canvaskit-wasm 0.41 looked for the file next to the running script, or next to the
page when none was running: `/canvaskit.wasm` from `/snake` (no trailing slash), and under
`/_expo/static/js/web/` in a static-output app. `LoadSkiaWeb` keeps its first promise, a failed one
included, so a wrong URL broke every Skia view on the page until a reload.

- **`locateSkiaWebFile(file: string): string`** (`src/locateSkiaWebFile.ts`) returns
  `${process.env.EXPO_BASE_URL ?? ''}/${file}`. `loadSkiaWeb.web.ts` passes it
  (`LoadSkiaWeb({ locateFile })`), so `TriggerGaugeHost` and every app host that calls `loadSkiaWeb()`
  gets it with no change. With no base URL it's `/canvaskit.wasm`, the same file the site root fetched
  before.
- **Exported** from the barrel and from `@tastic/hud/skia`, for code that calls Skia's own `LoadSkiaWeb`
  or renders `WithSkiaWeb`: `opts={{ locateFile: locateSkiaWebFile }}`. Such code needs it even when
  hud's loader also runs: `LoadSkiaWeb`'s cached promise is per module instance, and Snake and Mancala
  import `lib/module/web` while hud imports `src/web`, two instances that share only
  `global.CanvasKit`. Jay confirmed the name on 2026-10-17.
- **`process.env.EXPO_BASE_URL` is inlined in node_modules too.** babel-preset-expo 58
  (`build/configs/expo.js`, `getInlinesFromOptions`) adds it to the `define-plugin` inlines, and that
  plugin runs on every file; only `warn-on-deep-rn-imports` is limited to first-party paths
  (`EXCLUDED_FIRST_PARTY_PATHS`). `@expo/metro-config`'s babel-transformer fills the caller's
  `baseUrl` from `customTransformOptions.baseUrl` ('' when absent), and Expo CLI's
  `getBaseUrlFromExpoConfig` strips trailing slashes, so the template never doubles a slash. The
  opt-in `unstable_noxcturnalTransformWorker` path inlines it as well (`noxcturnal/plugins/define.js`).
  Checked by running Snake's own babel-transformer on this template under a
  `node_modules/@tastic/hud/src/` filename: `"/snake"` with `baseUrl: '/snake'`, `""` without. It is
  not inlined when the bundler runs with `NODE_ENV=test`, which is why the function reads it at call
  time and the tests set the env var.
- **Not checked live:** no game has been exported or run in a browser with this build (they're on the
  published hud).
- Tests: `locateSkiaWebFile.test.ts` (no base URL, `''`, `/snake`, canvaskit's second `prefix`
  argument ignored, the same function from the barrel and `@tastic/hud/skia`) and
  `fontsAndSkiaLoaders.test.ts` (`LoadSkiaWeb` called with `{ locateFile: locateSkiaWebFile }`).

### `getInlineColorPickerContentSize` (2026-09-18)

(Superseded for `PlayerSetupPanel` on 2026-10-17: its seat button places its own dropdown, `cpuDifficultyAlignOverride` is gone, and `colorAlignOverride`/`colorRotation` only reach the fallback swatch. See "PlayerSetupPanel's seat button" below.)

A fleet-wide drift scan found that `PlayerSetupPanel`'s existing `colorAlignOverride` prop (forwarded straight into `InlineColorPicker`'s own `alignOverride`, exactly the same plumbing `cpuDifficultyAlignOverride` already had for the CPU-difficulty dropdown) was never actually wired up by any of the 5 consuming apps - a real bug, not a documentation gap, since the color picker (unlike the CPU-difficulty picker, a confirmed no-op everywhere) genuinely renders inside a live `@tastic/split-screen` zone in every app's two-human-player mode. The missing piece was a way for a caller to compute the popover's own content size ahead of render, the same job `LabeledDropdown`'s `getLabeledDropdownContentHeight` already does for that picker - `InlineColorPicker` had no equivalent export, just an internal computation.

Added `getInlineColorPickerContentSize(swatchCount, windowWidth, columns?): { width, height }`, exported alongside `InlineColorPicker`. Unlike `getLabeledDropdownContentHeight` (which only depends on a static option count), this one also takes `windowWidth` explicitly - the picker's own auto-column clamp depends on window width, and a caller computing this ahead of the picker's own mount has no component instance to read `useWindowDimensions()` from. `InlineColorPicker`'s own internal computation now calls this same function (removed the duplicated inline formula), so there's exactly one place this math lives. Now `0.9.1` (patch, no breaking change - this is a new export only; no app was wired to use it as part of this fix, see each app's own CLAUDE.md for that follow-up).

### `useZoneClampedAlign` rotation threading (2026-09-18)

(Superseded 2026-11-17: the `rotation` parameter and `colorRotation` are gone, see the last section. Kept for the history; the measureInWindow gap below still stands for p2's turned zone.)

`useZoneClampedAlign` gained a `rotation: PopoverRotation = 0` fourth parameter, threaded straight into its internal `useAutoAlign` call - low-risk, since it only ever reaches `useAutoAlign`'s own already-rotation-aware horizontal-align decision (verbatim, via the `if (!zone) return auto` fallback whenever the hook is used outside a zone). `PlayerSetupPanel` gained a matching `colorRotation?: PopoverRotation` prop, forwarded to its internal `InlineColorPicker`'s own `rotation` prop.

While threading it, the hook's own doc comment was found to be actively wrong - it claimed `measureInWindow` "resolves post-transform," the same false claim `useAutoAlign.ts` itself already documents as having shipped one real, unnoticed bug (measureInWindow reports the PRE-transform frame). The comment was rewritten to correct that and to honestly document a real, currently-unfixed gap this hook still has: it never applies `useAutoAlign`'s own `rotateRect(...)` correction to its raw `measureInWindow` read, so `awayRoom`/`towardRoom` are computed from the uncorrected frame. A full fix would also need `@tastic/split-screen`'s `DualZoneLayout.measureShared` corrected in tandem (`sharedEdgeY` has the identical gap) - `zone.rotated` alone isn't sufficient to fix just this hook's half, since it captures a trigger's own net rotation, not the outer ambient rotation `sharedEdgeY`'s own correction would need, and the two don't compose simply. Deliberately left unfixed rather than guessing at unverified trigonometry across a third package: confirmed every real `cpuDifficultyAlignOverride` call site across the fleet is a no-op today (never actually rendering inside a live `DualZoneLayout` zone), so nothing currently miscalculates in practice - but this needs real rotated-zone test coverage before either hook's math under live rotation is trustworthy.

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

### The press-away pattern for split-screen (no component for this - it's a wiring pattern)

A single full-screen `PressAwayOverlay` works for one player. For two players sharing a screen, the
"broadest zone" owner's overlay covers the whole screen, and every other player's zone-scoped
overlay must stay mounted (shielding, even if not actually closing anything) whenever *any*
host with broader reach is open - not just their own - or a tap on their own side can fall through
and close the other player's popover. See the package README for the full code example; this isn't
enforced by any component here, since the zone rectangles are always specific to the consuming
app's own layout.

### The guide subpath - `@tastic/hud/guide` (2026-09-19)

A paged, skippable "how to play" flow (`src/guide/`): `HowToPlayDialog` (controlled card), `GuideProvider` +
`useGuide()` + `useAutoShowGuide()` (context, once-per-session auto-show), `createGuideSlice` (the persisted
"seen version" flag), `createReturningPlayerMigrate` (see below), and the shared illustrations `SwipeHint` (finger or
`pointer='mouse'`), `DirectionKeysHint` (inverted T, or `axis='vertical'`), `SeatDiagram` and `SeatDevicesHint`. Built exactly like `./skia`
and for the same reason - a standalone tsup entry (`src/guide/index.ts` → `dist/guide/index.*`; esbuild keeps
an entry's path relative to the common `src/` root) reachable without touching the barrel, so it carries none
of the barrel's peer-dependency surface. `BaseSettingsDialog` also gained an optional `onShowHowToPlay` (a
"How to Play" row in the toggle group, hidden when omitted; press calls `onDismiss()` first, then the
callback, so the two overlays never stack).

**Jay's calls on the look (2026-09-24), don't drift from them:** Title Case titles and labels (the fleet
convention: "Quit Match?", "Lock Orientation"; the row is "How to Play"), one-word buttons, and the exact
ConfirmDialog action row. That row now lives in `overlayCard.ts` as `overlayActionStyles` (moved out of
ConfirmDialog, which uses it too) so the two can't diverge: outlined secondary left, contained primary
right, 128 minimum each. Skip and Back share the secondary slot (three full-size buttons don't fit), so
Skip shows on the first card only; Android back skips from anywhere. The last card's button is `Ready`.
The guide's first version used text-mode Skip/Back, the only text buttons in the fleet.

**Uniform by construction (Jay, 2026-09-24: "I want all of them to be uniform. Only their content should be
different. The uniform component should be upstream.").** A game supplies its `steps` (title, body, art) and
the environment (seen version, rotation) and nothing else: there is deliberately no prop for button labels,
the Settings row label, layout, or colors beyond the app's own theme. `finishLabel` (GuideProvider /
HowToPlayDialog) and `howToPlayLabel` (BaseSettingsDialog) existed briefly and were removed for exactly this
reason. Don't add per-app knobs back; a change to the look is a change here, for every game at once.

**The pager syncs from `onScroll`, not just `onMomentumScrollEnd` (2026-09-24).** react-native-web never fires
the momentum events (its ScrollViewBase only emits onScroll), so on web a swipe or trackpad scroll moved the
cards while the dots and Skip/Back/Next/Ready stayed on the old page (Jay spotted it in Solitaire). The index
now follows whichever page is more than half in view. A Next/Back tap records its target page in a ref and
ignores intermediate offsets until the animation arrives (otherwise the dots flicker back to the page being
left); native's momentum-end event clears a target an interrupted animation never reached.

**Why it's here and not in `@tastic/core` or a new package:** `@tastic/core` is the base layer the headless
packages (`input`, `physics`) peer on and has no UI peers today; dialogs need paper, reanimated, auto-paper and
feedback-press. This package is already the shared-dialog home and 6 of the 7 games depend on it. The one app
without it, Hangman (no Skia, no `@tastic/profile`, no `@tastic/split-screen`; it has had `@tastic/core` for
its Expo config plugin since 2026-10-08), is exactly why hud's light subpaths must stay light.

**The import boundary is load-bearing.** Nothing under `src/guide/` may import `@tastic/core`,
`@tastic/profile`, `@tastic/split-screen`, `@tastic/achievements`, `@rific/updater`, Skia, or the main barrel.
Those six are `optional` in `peerDependenciesMeta` (that's what lets a light app install hud without them), and
`src/__tests__/guideImports.test.ts` asserts the source-level boundary - the unit tests above it mock every
peer and would never catch a regression here; it would surface as a broken Hangman bundle. The one borrowed
module, `src/overlayCard.ts`, imports only `react-native` (also asserted). The guide also borrows
`src/OverlaySurface.tsx` (2026-10-15), which may import only `react`, `react-native`, `@rific/auto-paper`
and `./overlayCard` (asserted the same way), and `src/Lettering.tsx` (2026-11-25), which may import only
`react` and `react-native`. Because it can't import
`@tastic/core`, its rotation was `GuideRotation` (a structural copy of core's `ViewRotation`) with the card
building its own `rotate` transform; both went on 2026-11-17, and the card no longer turns.

**Size the card against the SWAPPED window when it's quarter-turned (2026-09-24).** (Superseded 2026-11-17: the
OS turns the window now, so `getGuideCardSize(windowWidth, windowHeight)` sizes against it as is, up to 360
wide, and the 520 turned width is gone. Kept for the history.) The first version took a
pre-rotated `style` from the caller and sized the card from the raw window width. But the fleet's rotation is
fake (the OS window stays portrait), so a sideways card's on-screen width is its layout HEIGHT, which has to
fit the window's short edge. The Solitaire review measured about 378pt of card against a 360pt Android phone.
`getGuideCardSize(windowWidth, windowHeight, rotation)` now swaps the axes for +/-90, lets a turned card go
up to 520 wide (shorter lines, fewer of them), caps its height, and shrinks the art box to 88 under 480pt of
usable height. Each page is also its own vertical ScrollView inside a shrinkable pager, so anything that
still doesn't fit scrolls instead of clipping. Not yet checked on a real device held sideways.

Gotchas worth knowing:
- **`GuideAction` must be a `type` alias, not an `interface`.** redux's `UnknownAction` has a string index
  signature and only an object-literal type alias is implicitly assignable to one; as an interface,
  `configureStore` rejects the reducer at the *consuming app's* typecheck (found in LightCycles, invisible in
  this repo). Pinned by a compile-time assertion in `guideSlice.test.ts`.
- **`createGuideSlice` alone does NOT grandfather players whose last shipped build had no root store.**
  Found 2026-09-24: LightCycles, AirHockey, BoxHockey and Pong all got their redux-persist root store
  after their last shipped update, so their current players rehydrate with no payload, exactly like a fresh
  install. `createReturningPlayerMigrate(AsyncStorage, legacyKeys)` goes in the persistConfig's `migrate`:
  no root store + any key the shipped build wrote = rehydrate with an empty payload, which the slice
  grandfathers. Race-free because redux-persist runs `migrate` before REHYDRATE and before PersistGate
  renders anything. Pong's rollout agent found the mechanism; it was promoted here so every app shares it.
  Take `legacyKeys` from the last shipped commit's source (`git log -G otaVersion -- src/constants/release.ts`),
  not today's: Pong's shipped build really did write `airhockey.*` keys (a copy-paste leftover in its
  `Feedback.tsx`/`Theme.tsx` constants). Verify every key against actual writes, not comments:
  AirHockey's `useGameStats.tsx` carried a comment claiming it wrote `boxhockey.achievements`, but
  `@tastic/achievements` builds the key from the namespace, so it wrote `airhockey.achievements`.
- **`createGuideSlice` tells a fresh install from an existing player.** Fresh install: `REHYDRATE` payload is
  `undefined` (redux-persist's `getStoredState` finds nothing). Existing player: a payload object with no
  `[mountKey]` entry, stamped with `currentVersion` so an OTA update never shows them the guide. A REHYDRATE
  for a *different* persist key (`action.key !== persistKey`) is ignored, or a nested persisted reducer's
  substate would look like "an existing player". Verified against real redux-persist in LightCycles.
- **The pager syncs its index from `onScroll` with a target-page guard** (see "The pager syncs from `onScroll`"
  above): `onMomentumScrollEnd` alone never fires on web. Page width is
  computed up front from `useWindowDimensions()` (card `maxWidth` 360, minus gutters/padding) because the
  ScrollView snaps to multiples of it. `raw window width` is right only while the dialog mounts at the app
  root, outside any rotated view.
- **`GuideProvider`'s default context is a no-op, not a throw**, so an app's own tests rendering Settings or
  Home without a provider don't break - at the cost that a missing provider fails silently (a dead row).
- **Jest mocks:** the `react-native` mock's `ScrollView` is still a plain `jest.fn` (InlineColorPicker's test
  reads `ScrollView.mock.calls`) but now attaches a `scrollTo` imperative handle via the React 19 `ref`-as-prop;
  it also gained `BackHandler`. The reanimated mock gained `useReducedMotion`, `withRepeat`, `withSequence`.
  Import the `mock*` helpers from `../__mocks__/react-native`, not `'react-native'`, so TypeScript sees them.
- **Never `yalc push` from this repo.** It publishes and then updates *every* project registered in yalc's
  store for this package (`~/.yalc/installations.json`), rewriting their `package.json` to `file:.yalc/...`.
  Use `yalc publish` here and `yalc link @tastic/hud` (no `package.json` change) in the one app you're testing.

### The chrome subpath - `@tastic/hud/chrome` (2026-10-14)

`src/chrome/index.ts` re-exports the fleet's shared chrome from the existing files in `src/`:
`BaseSettingsDialog`, `ConfirmDialog`, `UpdateDialog`, `ScreenFrame` (`RotatedFrame` until 0.34), `BaseStatsScreen`, `StatSection`,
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

**`@tastic/achievements` is type-only, but a consumer still needs it installed.** Nothing loads it at runtime.
But `@infinitetoken/tsconfig`'s `/react-native` and `/expo` presets set `customConditions: ["react-native"]`,
so a fleet app's tsc resolves `@tastic/hud/chrome` to this package's raw source and type-checks
`AchievementCatalogSection`'s type import too.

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

## Peer Dependencies

Real `peerDependencies` from `package.json`, with their actual version floors:

**External:**
- `react` - `>=19.0.0`
- `react-native` - `>=0.76.0`
- `react-native-paper` - `>=5.0.0` (`Icon`, `Text`)
- `react-native-reanimated` - `>=3.0.0` (`Easing`, `useDerivedValue`, `useSharedValue`, `withTiming` - `TriggerGauge.tsx` only)
- `@shopify/react-native-skia` - `>=2.6.0` (`Canvas`, `Path`, `Skia` in `TriggerGauge.tsx`, which builds its arcs with `Skia.PathBuilder` - added in 2.6.0, and the only way to build a path since 2.14 made `SkPath` immutable; `LoadSkiaWeb` via its own `/src/web` subpath in `loadSkiaWeb.web.ts`)

**Internal fleet:**
- `@rific/auto-paper` - `>=0.13.0`, the first release with `FadingScrollView` (the Settings sheet's rows), and after 0.12.2, whose Provider mounts a nested `Portal.Host` inside its own contexts, which `BaseSettingsDialog`'s outer Portal relies on (see "BaseSettingsDialog lays out in a turned frame" above). Uses `AutoAppearancePicker`, `BlurView`, `useBlur`, `useBlurModule`, `useThemeSettings` (all in 0.12.2, for `OverlayCard` and the Blur row), `defaultColors`, `getContrastColor`, `getBlendedColor`, `getColorRoles`, `SeedColor`
- `@rific/feedback-press` - `>=0.10.2`, the first release with `useSoundSettings` (`IconButton`, `TouchableRipple`, `useSoundSettings`)
- `@rific/core` - `>=0.4.0`, the first release with Keep Awake (`useKeepAwakeSettings`, `useExpoKeepAwake` in `BaseSettingsDialog`). See "Keep Awake reads @rific/core" above.
- `@tastic/achievements` - `>=0.2.0` (`AchievementCatalogRow` type, in `AchievementCatalogSection.tsx`
  only - type-only, no value/runtime import; see "AchievementCatalogSection + ActivityStatSection"
  above). The newest peer here (added in the same 2026-09-18 pass as that component) and currently
  resolved via yalc (`file:.yalc/@tastic/achievements` in `devDependencies`) rather than a real
  npm-published version.
- `@tastic/core` - `>=0.15.0`, where the OS turns the screen and core stops drawing a turn: this package follows no turn of its own, so on core 0.14 its dialogs and popovers would stay upright on a turned screen (raised from `>=0.12.0` on 2026-11-17, see the last two sections). Used: `clamp`, `computeContentBounds`, `useIsTouchPrimaryDevice`

None of these are bundled - consumers use whatever versions their app already has. This repo also
declares each of the nine peers above as a `devDependency` (own dev/test/build, at or above the
floor) so lint/typecheck/test/build have something real to run against.

Unrelated to the peer deps above - the fleet's own shared tooling, pulled in as plain
`devDependencies`: `@infinitetoken/eslint-config@^0.1.8`, `@infinitetoken/jest-config@^0.2.0`,
`@infinitetoken/tsconfig@^0.3.0`.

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

## PlayerSetupPanel's seat button (2026-10-17)

Solitaire's player button made the fleet's seat control (Jay, 2026-10-16). Each seat is now ONE button opening ONE dropdown, with the seat's color behind a Color row at its top: a human seat with `profiles`/`onProfileSelect` draws `@tastic/profile`'s `ProfilePicker` with a `colorSection`, and a CPU seat with `cpuDifficulty`/`cpuDifficultyOptions`/`onCpuDifficultyChange` draws its new `OptionPicker` (the difficulty levels, `cpuIcon` on the chip) with the same section. The separate color swatch is gone from both; it is only drawn, with the plain `label`, on a seat that has neither picker (unchanged there, `colorAlignOverride`/`colorRotation` included). Released in 0.21.0, a minor; its `@tastic/profile` peer is now `>=0.15.0` (`OptionPicker`, `colorSection.takenValue`).

- **The Color row** is the seat's `color`, `swatches`, the other seat's `takenColor` (faded with an X, or a swap icon with `allowSwapTaken`) and `onColorChange`. New `colorCaption?` (e.g. 'Snake only') shows under it only while a profile is selected on a human seat, never for a guest or the CPU. New `showColor?` (default true) leaves the row out, for a CPU seat set to "no opponent".
- **Placement is the panel's own:** `useZoneClampedAlign(open, size)` sized with `getProfilePickerContentSize(profiles.length, !!onManageProfiles, colorSection)` or `getOptionPickerContentSize(options.length, colorSection)`, handed to the picker as `alignOverride`, so the dropdown stays in that player's half inside a `@tastic/split-screen` zone and is plain `useAutoAlign` outside one. Rotation 0, as the profile, color and difficulty dropdowns it replaced were placed. **`cpuDifficultyAlignOverride` was removed** (breaking); every consumer passed `useZoneClampedAlign` there anyway.
- **Layout:** the button is the header; `pickerRow` (`secondPicker`, plus the fallback swatch) only renders when it has something in it. `getProfilePopoverId(idPrefix)` is new (`${idPrefix}-profile`, the human seat's dropdown); the CPU seat's stays `getCpuDifficultyPopoverId`. Elevation is unchanged: the button's dropdown elevates the panel, `pickerRow` only for its own popovers.
- Tests: `PlayerSetupPanel.test.tsx` rewritten around the button (which picker, its props and Color row, the caption only with a profile, `showColor`, no separate swatch, the empty row dropped, elevation, the placement sized from the same section), against `src/__mocks__/tastic-profile.ts` (now also `OptionPicker` and fixed-size stand-ins for the two size functions). Checked live in Snake's web loadout, 1 Player and 2 Player face to face (see Snake's CLAUDE.md, "The seat button").

## PlayerSetupPanel for a one-seat pack on a felt (2026-11-04)

`@tastic/shell`'s loadout (its `LoadoutScreen`) draws seat 1 with this panel, and Solitaire (a one-seat pack on a felt, adding RatSlap) needs it to match the shell's Home: a guest row named 'Guest', profile colors drawn muted, the button on a surface pill and its menu placed in the turned frame. Four optional props, none of which changes anything when unset (a minor release):

- **`nullLabel?`** goes to `ProfilePicker`'s `nullLabel`: the no-profile row in the seat button's dropdown. `guestLabel` is still the button's own text until a profile is picked (Solitaire: 'GUEST' on the button, 'Guest' in the menu).
- **`previewValue?: (hex) => string`**: how the seat's color is drawn. The chip (`ProfilePicker`'s or `OptionPicker`'s `color`), the color section's `previewValue` (the Color row and every swatch), the fallback `InlineColorPicker`'s `previewValue`, the plain label and the `ReadyButton` show `previewValue(color)`; `color`, `takenColor` and what `onColorChange` receives stay the saved values, so the selected swatch still matches. The same contract as `InlineColorPicker`'s `previewValue`.
- **`triggerStyle?`** goes to either seat button's `triggerStyle` (a surface behind the pill, so it reads on a busy backdrop).
- **`useSeatPickerAlign?: (open, contentWidth, contentHeight) => AlignResult`**: a hook called in place of `useZoneClampedAlign` for the seat button's dropdown (same arguments, sized from the same section, its result handed over as `alignOverride`). For a screen turned by a fake landscape, whose button `useAutoAlign` measures against the upright window (nothing turns that way since core 0.15, and no pack sets the shell's `usePickerAlign` as of 2026-11-17, so it's a candidate for removal with the shell's). It replaces the zone clamp, so a caller inside a split-screen zone leaves it unset. A hook picked by `??`, like the shell's `usePickerAlign`, so it must stay the same for the panel's life: a caller that swaps it remounts the panel (the shell keys seat 1's panel by layout).
- Tests: `PlayerSetupPanel.test.tsx`'s "the guest row's label", "a host's own look" and "a host's own placement" describes (8 tests: the label passed and left default, the drawn chip with the saved value on both seat buttons, the Ready button and label, no preview without one, `triggerStyle` on both, the hook sized and told when it opens with `useAutoAlign` never called, the CPU seat placed by it). Not seen on a device or the web here; the shell's loadout was checked through its own tests.

## A menu's box keeps its own presses (2026-12-12, next 0.45.0)

`PopoverBody`'s box (both forms, above or below and beside) claims a press on its own background (`onStartShouldSetResponder` returning true): its padding, a heading, a hint between rows. Before, such a press went on up to the box's ancestors, which did nothing on most pages but closed the menu under the finger on a page that closes its menus on a press nothing else takes. The shell's two loadouts now do that from their frame (Jay, 2026-12-12: the Players menu stayed open after a tap in another player's half), so the menus had to keep their own; the Stats screen's filters row and the table's seat slot had guarded theirs by hand. The rows are deeper and still take their own presses; the strip the box hangs off takes nothing. Pinned in `PopoverBody.test.tsx`.

## A seat's Remove row (2026-12-12, next 0.45.0)

Jay, "Yes, move it": the shell's setup pages took the x off every seat and put Remove in each seat's own menu, since the Players button now sets the count and an x on every seat was mostly clutter, but the x was the one way to remove a seat in the middle and the one a screen reader could use. `onRemove?` and `removeLabel?` go straight to `ProfilePicker`'s (@tastic/profile 0.34.0+), which draws the row last, under Manage, in auto-paper's `danger` (a brighter shade on the dark menu's black, where `#B00020` read at 2.9:1), and calls `host.close()` before `onRemove`. The seat button's placement counts it (`getProfilePickerContentSize`'s fourth and fifth arguments, the heading and the Remove row). Only a human seat's menu: the CPU seat's `OptionPicker` has none. Tests: "hands the seat's Remove row to the profile picker, and sizes the menu for it", and the placement test's size call now names all five arguments. Raise the `@tastic/profile` range to 0.34 at release (dev `^0.34.0`, peer `>=0.34.0`); until then `node_modules` holds a hand-copied 0.34 build for `tsc` (the released one is backed up in the session scratchpad).

## Dependencies brought up to date for the 0.21.0 release (2026-10-17)

Dev dependencies moved to Expo SDK 58, as toaster and auto-paper did on 2026-10-16: `react-native` ^0.88.0, `@shopify/react-native-skia` ^2.14.0, `react-native-reanimated` ^4.7.1, `react-native-safe-area-context` ^5.10.1, `@infinitetoken/tsconfig` ^0.6.0, `@infinitetoken/jest-config` ^0.5.2, and the fleet's own `@rific/auto-paper` ^0.13.3 and `@tastic/profile` ^0.15.0. TypeScript, ESLint and tsup stay on 6, 9 and 8, like the rest of the fleet.

- **`tsconfig.json`'s `customConditions`** (set here to keep tsc off sibling packages' raw source) now lists `react-native-legacy-deep-imports`, the preset's temporary condition for React Native 0.88's pre-strict types; with `[]` it dropped it and type-checked against the strict types (see TODO.md).
- **`jest.config.cjs` compiles tests to plain CommonJS** (`module: 'CommonJS'`, `moduleResolution: 'node10'`, `ignoreDeprecations: '6.0'`). jest-config 0.5's ts-jest uses Node16 modules, which keep `TriggerGaugeHost`'s lazy `import('./TriggerGauge')` as a real dynamic import, and Jest can't run one without `--experimental-vm-modules`: 29 tests in three files (TriggerGaugeHost, SectionedDropdown, ControlSchemePicker) failed with "A dynamic import callback was invoked". Only the test transform changes; the package's own build and `tsc` don't.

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

## Strict ref types, placement bounds and drawn swatches (2026-10-22)

For `@tastic/profile`'s TODOs (Jay wanted them all done before its next release), whose fixes needed these first. A minor release: new props and exports, nothing removed.

- **React Native 0.88's strict types:** a bare `RefObject<View>` there is a ref to the View function, with no `measureInWindow`. `useAutoAlign.ts` exports `ViewInstance = ComponentRef<typeof View>` (a View's instance under the legacy types and the strict ones alike) and types `AlignResult.triggerRef` and its own ref with it; `HowToPlayDialog`'s page scroller is `ComponentRef<typeof ScrollView>`. That cleared every error in `src` (the TODO's nine, in `InlineColorPicker`, `LabeledDropdown`, `SectionedDropdown`, `HowToPlayDialog`, `useAutoAlign` and `useZoneClampedAlign`) and the tests' (their fake triggers are `as unknown as ViewInstance`, their ScrollView mocks `as unknown as jest.Mock`). Under the legacy types `ViewInstance` is exactly the old `View`, so no consumer's types change. Checked with `npx tsc --noEmit -p tsconfig.json --customConditions <anything>` (a condition that drops `react-native-legacy-deep-imports`). Two kinds of error are left under that check, neither this repo's own: `PlayerSetupPanel` hands hud's `AlignResult` to `@tastic/profile`'s pickers, whose published types (0.16.2) still say `RefObject<View>` (it cleared with profile 0.17.0, the devDependency since the same day), and `@shopify/react-native-skia`'s own `src` (`NodeHandle`, `ViewComponent`).
- **`useAutoAlign`'s `bounds`** (a fifth, optional parameter, `RefObject<ViewInstance | null>`): a View the popover can't leave. A popover in a scroll view is clipped at its edges, so a picker in a roster capped to a column in a wide window could open centred against the window and be cut off (Solitaire's Profiles screen on desktop web). With it, the bounds view is measured and rotated like the trigger, kept inside the window, and its edges stand in for the window's on every side, for the horizontal choice and the room above and below. Unmounted (`current` null) or omitted, it's the window, as before. The measurement moved from a `useCallback` into the effect itself (the React Compiler lint can't keep a memoized callback that reads `bounds.current`); it re-measures on the same changes as before, plus a new `bounds`.
- **`InlineColorPicker`'s `bounds`** passes straight to its `useAutoAlign` (an `alignOverride` still replaces that placement whole), and **`renderSwatch?: (color, size, place) => ReactNode`** (`InlineColorPickerSwatchRenderer`, `place` an `InlineColorPickerSwatchPlace`, `'trigger' | 'swatch'`) draws the trigger and each grid swatch in place of its flat fill: `color` is the drawn color (after `previewValue`) and stays the one marks take their contrast from; the drawing (`SwatchDrawing`, absolute at the swatch's top left, clipped round, no pointer events) sits behind the trigger's tag or icon and each swatch's check, X or swap icon; the selected swatch's drawing is 24pt, inside its 2pt white ring (`SWATCH_RING_WIDTH`); a TouchableRipple takes one child, so a drawn swatch's child is a face View holding the drawing and the mark. Null or undefined keeps that swatch flat. The same shape as `@tastic/profile`'s `renderSwatch`, which `ProfilesManager` now hands here.
- Exports (main and `./chrome`): `ViewInstance`, `InlineColorPickerSwatchPlace`, `InlineColorPickerSwatchRenderer`.
- **`useAutoAlign` is annotated `: AlignResult` (0.25.1).** 0.25.0 left its return type inferred, and the declaration build printed the inferred ref as `RefObject<View | null>` (the legacy types' name for `ViewInstance`), so a package reading hud's `dist` types (`@tastic/profile`) still saw the old ref under the strict types. Check `dist/**/*.d.ts` for `RefObject<View` after a change like this: the source type-checking clean doesn't show it.
- Tests: `useAutoAlign.test.ts`'s bounds describe (4: sides, top and bottom, bounds past the window, unmounted bounds) and `InlineColorPicker.test.tsx`'s renderSwatch describe (3) and bounds case. Five fail on the old files. Not seen on a device or the web.

## SecondaryButton (2026-10-20)

`SecondaryButton` (`src/SecondaryButton.tsx`, in the main barrel and `./chrome`) is an overlay card's
secondary action: outlined, labeled in `useOverlayCardColors().fg`, styled `overlayActionStyles.actionButton`,
with every prop overriding those defaults (a `style` is laid over the row's). Paper's outlined label is the
theme's primary by default, which on a 2 Player result card read as the other seat's color; Jay wanted the
secondary neutral everywhere, as a default rather than a `textColor` each card has to remember. `ConfirmDialog`'s
Cancel and the guide's Skip/Back use it (the guide may import it: it only pulls in `@rific/feedback-press`,
`overlayCard` and `OverlaySurface`, pinned by `guideImports.test.ts`). The games' result-card Quit buttons
pass `textColor` by hand until they move to it.


## Popovers in a wrapping row (2026-11-07)

Found in DuelTastic on an iPhone: a loadout's options row wraps onto a second line on a narrow phone, and a menu in the first line (Speed) opened below the second line, a whole row under its trigger. `PopoverBody` sat at `top:'100%'` (or `bottom:'100%'`) of the trigger's wrapper, and React Native's default Yoga errata (`YGErrataAll`, its "compatibility" layout conformance, `YogaLayoutableShadowNode::resolveErrata`) include `AbsolutePercentAgainstInnerSize`: an absolute child's percentage insets resolve against the space its containing view was offered (`layoutAbsoluteDescendants`), which for an item in a multi-line wrapping row is the whole row, not the item's own size. Plain insets use the measured size. Now the box hangs off a zero-height strip (`styles.edge`: absolute, `left: 0`, `right: 0`, `height: 0`) pinned to the wrapper's bottom edge (`bottom: 0`, opening down) or top edge (`top: 0`, opening up), and sits at the strip's `top: 0` or `bottom: 0` with the same 8pt margin; horizontal alignment is unchanged (the strip spans the wrapper). No percentage inset is left in `PopoverBody`. Every hud dropdown (`SectionedDropdown`, `LabeledDropdown`, `InlineColorPicker`) and `@tastic/profile`'s `PickerMenu` go through it. The web never had the errata and places the box where it did. Tests: `PopoverBody.test.tsx` (each direction's strip and box, no `%` value anywhere). Checked in the iOS Simulator (a Debug build of DuelTastic on a 360-wide iPhone 13 mini, iOS 27, with this package packed and installed): with 0.27.1 Turf's Speed menu opened under the second line, as on Jay's phone; with the fix Speed opens right under its trigger, Powerups (alone on the second line) under its own, and the seat button's menu (`@tastic/profile`'s `PickerMenu`) under it. Released in 0.28.0, with "Ready on a felt" (a minor).

## Ready on a felt (2026-11-07)

Jay: the Ready buttons "don't work very well on the felt" in Solitaire (CardTastic). The outline and mono label are drawn in the seat's color, which reads on DuelTastic's and PuckTastic's black, but Solitaire draws profile colors muted (`previewValue`), and a muted Rose outline with a monospace label all but vanished on the green felt, beside seat and option buttons that are pills on the theme's surface in the app's own font. Two optional props, nothing changes when unset (a minor release):

- **`ReadyButton`'s `surfaceColor?` and `dark?`:** with `surfaceColor` (the theme's surface) Ready is a pill the size of `@tastic/profile`'s chip pill (44pt tall, fully round, 120pt wide at least), its label 13pt bold spaced 1pt like the pills' labels, black or white (`dark`) like theirs, in the theme's own font unless `labelFontFamily` is passed (the outline keeps `MONO_FONT` as its default). Ready fills it with `color` and turns its label to that color's own ink (auto-paper's `getTintTextColor(color, color, 1)`, as Solitaire's toast badges), where the outline's black was picked for bright seat colors. The caller's `style` still goes last (the shell fades player 1's Ready while a menu is open). The pill sets `accessibilityRole`/`accessibilityLabel`.
- **`PlayerSetupPanel`'s `readySurfaceColor?`** goes to its own Ready button's `surfaceColor`, with the panel's `dark`, as `triggerStyle` puts a surface behind its seat button.
- The shell turns both on over a pack's `Backdrop`, the same rule as `triggerStyle`. Tests: `ReadyButton.test.tsx`'s pill describe (the surface, size and label in light and dark, the theme's font unless one is passed, filled with its ink once ready, the toggle and the caller style) and `PlayerSetupPanel.test.tsx`'s pill case; the auto-paper mock gained `getTintTextColor`. Seen on Solitaire's web build (RatSlap's setup screen, 1 Player and 2 Player face to face, light and dark, with this package's two files copied into its `node_modules`); not on a device. Released in 0.28.0.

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

## Caret clear of the corner, StatSection caption (2026-11-15)

From HexFleet's stats screen. Released in 0.31.0.

- **`PopoverBody`'s caret** keeps its base past the box's rounded corner when the box is aligned left or right (`cornerRadius`, default 12, every fleet menu's): the caret's center is at least `cornerRadius` plus the caret ring's half-width from that edge. @tastic/profile's plain picker trigger is 28px, so its caret sat 14px in, its base reaching into the corner's curve, and the two outlines crossed in a jagged notch (Jay, in HexFleet's loadout). A centered box is wider than its trigger, so it's left alone. Tests in `PopoverBody.test.tsx`.
- **`StatSection` takes a `caption`**: a short key at the right end of the heading line, over the rows' values, in the well's muted text (`fgMuted`) with the label's letter spacing and no bold. Without one the heading is the label alone, as before. HexFleet puts "W-L-D" over its records ("3-2-0"). Tests in `StatSection.test.tsx`.
- Both were seen on the iOS 27 simulator in HexFleet, bundled with these two files copied into its `node_modules` (Metro reads hud's `src`), then put back.

## Silent-mode note in BaseSettingsDialog (2026-11-15)

On HexFleet, Jay took the sound for broken with his iPhone on silent: `@rific/feedback-press` plays sounds and music in iOS's ambient audio session (`playsInSilentMode: false`), the convention for game sounds, so silent mode mutes them. He asked whether the Sound and Music rows could grey out while it's on, but iOS gives apps no reliable way to read the switch. His pick: keep respecting it and say so. On iOS, `BaseSettingsDialog` shows a line under the Sound, Music and Haptics row, lined up with the toggles' labels (`silentNote`): "Silent mode mutes sound and music", or "sound" or "music" alone when only one row shows, and nothing when neither does. Never on Android (its silent mode leaves media playing) or the web. No prop: every game gets it. A first wording ("Sound and music are muted while silent mode is on") wrapped to two lines on a 402pt iPhone. Seen on HexFleet's iOS 27 simulator with this file copied into its installed hud. Tested in `BaseSettingsDialog.test.tsx`. Released in 0.31.1.


## Dialog icon color (2026-11-15)

From HexFleet: Jay wanted its Forfeit dialog's flag white, a surrender flag, under the red title. `DialogHeader` and `ConfirmDialog` take an `iconColor`, the icon's own color when it shouldn't match the title; without it the icon keeps the accent, so no existing dialog changes. The title and the confirm button stay in the accent. Tested in `DialogHeader.test.tsx` and `ConfirmDialog.test.tsx`. Made from HexFleet's session and left unreleased (Jay was on a hotspot that couldn't take uploads): `npm run release:minor` makes it 0.32.0. HexFleet then bumps to it and passes `iconColor` on the Forfeit dialog. Not seen in an app.

## Frosted wells (2026-11-16)

From HexFleet: Jay found its stats screen's wells ignored the Blur setting while its own panels frosted over the nebula behind every screen. Wells now frost where the dialogs do. `src/WellBackground.tsx`:

- **`WellBackground`** is a well's background as a layer behind its content (render it first inside a well with no `backgroundColor` of its own): auto-paper's `BlurView`, clipped to the well's `radius`, while **`useFrostedWells()`** says so, and otherwise the theme's surface (`useWellColors().bg`), so a well looks exactly as it did whenever it can't frost. A `color` (a caller's `sectionBg`) is always painted solid. It takes no touches.
- **`useFrostedWells()`** is BaseSettingsDialog's Blur-row rule: the player's Blur setting on (`useBlur()`), an app that handed expo-blur to auto-paper's Provider (`useBlurModule()`), and not Android, where `BlurView` needs a blur target these wells don't have.
- `StatSection` and `AchievementRow` draw their wells on it (so `AchievementCatalogSection` and `ActivityStatSection` follow); both are exported for an app's own wells (HexFleet's battle cards). The shadow stays on the well itself and is drawn outside it, so a frosted well isn't darkened by it.
- **Every game's stats screen changes on iOS** wherever the app hands auto-paper expo-blur and Blur is on (its default): over BaseStatsScreen's plain black or white the frost reads as a slightly different shade of the surface, and over a backdrop (HexFleet's nebula) as glass. Tested in `WellBackground.test.tsx` (frosted, Blur off, no expo-blur, Android, a caller's color) and the updated StatSection and AchievementRow tests. Unreleased with the dialog icon color above (`npm run release:minor` makes both 0.32.0).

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

## Profiles row in Settings (2026-11-20, released in 0.36.0)

Jay's call while designing online profiles (HexFleet's `ONLINE.md` section 9): the Profiles screen should be one tap from every cog in every game, not only behind a seat picker's Manage row. `BaseSettingsDialog` takes `onShowProfiles`, which adds a "Profiles" row ("Add or edit players", `account-multiple-outline`) right under How to Play, hidden when omitted. Like How to Play, the press calls `onDismiss()` first and then the callback, and a game leaves it off over a match in play. hud can't know a game's routes, so the game wires it (`router.push('/profiles')`).

**`profilesRow`** (2026-11-20, released in 0.37.0; Jay: Settings should go "straight to editing your selected profile"): a `ProfilesRowLook` (`label`, `caption`, `icon`) in place of the row's fixed Profiles / Add or edit players / `account-multiple-outline`, so `@tastic/shell` can say "Profile" over seat 1's name and open its Edit Profile screen (the roster when seat 1 is Guest). Its accessibility label is the label and caption together. Test: `BaseSettingsDialog.test.tsx`' "says whose profile the row opens".

- **Tested** in `BaseSettingsDialog.test.tsx` (hidden when omitted, its place after How to Play and before Appearance, dismiss then open). README documents it as 0.36.0+.
- **Seen** in HexFleet's web build at phone size, with this file copied over HexFleet's installed hud and HexFleet's Settings passing the prop for the check (both put back after): the row under How to Play, and a tap closing Settings and opening Profiles.
- **Downstream once it's released:** `@tastic/shell`'s `SettingsDialog` passes it from Home and the loadout (CardTastic, DragonHoard, DuelTastic, Hangman, HellFleet, Labyrinth and PuckTastic get it through the shell), and the games with profiles that render their own Settings pass it themselves: ArcheryDuel, HexFleet, Minesweeper and OttosOrchard. Asteroids and RampantRats have profiles but no hud Settings dialog yet, so they get the row when they get one.

## How to Play card titles in the title lettering (2026-11-25)

**Undone 2026-12-21, in 0.50.0** (Jay, on AtlasTastic's cards in Fraunces: "I thought we decided that the custom fonts would be the titles, like How to Play... Whereas the actual text meant to be easy to read would stay the default?"): `HowToPlayDialog` no longer reads the lettering, so a card's title and body are in Paper's font and only the dialog's title takes the game's. The smaller title on a short screen stays. It undoes his ask for PuckTastic below ("every title"). **Decided for every pack** (Jay, the same day: "Yes, every pack"): PuckTastic's, DuelTastic's and AlphaTastic's cards (AlphaTastic shows hud's cards over its boards now, `src/components/HowToPlay.tsx`) go back to Paper's font once they take 0.50.0, as AtlasTastic's do. Each pack's CLAUDE.md says so. AtlasTastic is the first on it. `./guide` still exports `LetteringProvider`, which nothing in the guide reads now. Tested in `HowToPlayDialog.test.tsx` ("keeps the cards in Paper's font under a game's title lettering"). What follows is how it was.

From PuckTastic: Jay asked for the pack's title font (its wordmark's monospace) on every title. Through `@tastic/shell`'s `titleStyle` the dialog's own "How to Play" header was already in it (`DialogHeaderStyleProvider`), but each card's title ("Shoot the Puck") stayed in Paper's font, since `HowToPlayDialog` drew it without the lettering.

- **`HowToPlayDialog`** reads `useLettering().title` and lays it over the step title's own type: `[styles.title, lettering, { color: fg }]`. The lettering's font, weight, case and spacing win over `headlineSmall` bold (PuckTastic's monospace keeps the bold, DuelTastic's Orbitron and AlphaTastic's sketch set `fontWeight: 'normal'`). The card's text color is laid last, so a color in a lettering never reaches the card, as the standard header's accent wins over one in its `titleStyle` (`BaseStatsScreen` lays its lettering after its color, over a screen, not a card). The body stays in Paper's font. Without the provider nothing changes.
- **`./guide` exports `LetteringProvider`, `useLettering` and the `Lettering` type**, beside `DialogHeaderStyleProvider`, so an app using only the guide can letter its card titles too. Under Metro every entry resolves to the same `src/Lettering.tsx`, so the shell's provider (from `./chrome`) reaches the guide's cards; a consumer of the built CJS bundles could get a separate copy per entry, as with the header's context.
- **The import boundary:** `../Lettering` joins the guide's allowed relatives, and `guideImports.test.ts` asserts `Lettering.tsx` imports only `react` and `react-native`.
- **Who changes:** every app whose `LetteringProvider` has a `title` and that shows hud's cards. PuckTastic and DuelTastic (both through the shell's `titleStyle`). AlphaTastic sets one too but its games are all `GuidelessGameDefinition` with no pack guide, so it shows no cards today. HexFleet (a quiet header's `titleStyle`, no `LetteringProvider`), CardTastic and DragonHoard (no `titleStyle`) are unchanged.
- **Fit, measured** (headless Chrome with each pack's own font files, 24pt, at page widths 264, 279, 306 and 312, the pages of a 360, 375, 402 and 440pt phone): wider faces wrap more titles to two lines. In Paper's font (SF Pro bold) a few of the fleet's longest wrapped on the narrowest phones; in PuckTastic's Menlo bold, about 21 characters fit a 402pt phone's page, so "Flip for the First Shot", "Tap Together, Then Swipe", "First to 5 Points Wins" (22) and longer, and "Two Players, One Phone" wrap on every phone; DuelTastic's Orbitron is about as wide; AlphaTastic's capitals spaced 1 are the widest (on the narrowest page even "Move Your Paddle" wraps). On a phone held upright the card just grows 32pt (the pager takes its tallest page). At the compact height (a 402pt-tall window) a page already fit exactly with a one-line title, so a page whose title wraps scrolled 32pt with its body below the fold, until the compact title below. Native phones in PuckTastic and DuelTastic are portrait-locked, so that's a phone's browser held sideways or a short desktop window.
- **Seen** in PuckTastic's web build with this package packed and installed there with `npm install --no-save` (put back to the published 0.37.0 after): Box Hockey's and Breaker's cards in the monospace, bold, the body still Roboto; at 402x874 "First to 5 Points Wins" and "Two Players, One Phone" on two lines with the card 32pt taller; at 874x402 those two pages scrolling 32pt (the body's first line cut at the fold). No console errors. Not on a device.
- **Smaller on a short screen** (Jay, the same day, after seeing it scroll): when `compact`, the card title is 20pt on a 26pt line (`styles.titleCompact`, laid before the lettering, as the header lays its compact size before its `titleStyle`), down from headlineSmall's 24 on 32, which is also the compact header's own size. Measured at a 312pt page (a compact window's, 360 wide): at 20 every PuckTastic and DuelTastic title fits on one line in its pack's font, "Two Players, One Computer" and "Tap Together, Then Swipe" included; at 22 (titleLarge) four of them still wrapped. AlphaTastic's spaced capitals need 18 for most of those and 16 for "Two Players, One Computer"; it shows no cards today. A one-line page is now 170pt of the 176 a 402pt-tall window gives it. Upright and on an iPad (not compact) the title is 24 as before. Seen in PuckTastic's web build at 874x402 (the tarball again, put back after): all four of Breaker's titles on one line at 20pt, no page scrolling; at 402x874 still 24pt. No console errors.
- **Tests:** `HowToPlayDialog.test.tsx` ("each card's title in the game's title lettering": every card's title lettered with AlphaTastic's capitals and spacing, the card's color kept over the lettering's, the body untouched; unchanged without the provider; and "draws the card titles smaller on a phone held sideways": 20 on 26 at 874x402 under a lettering, no size of its own upright). Each fails without its change. Unreleased.

## Label lettering on READY? and the catalog heading (2026-11-25)

Two more lettering fixes from the same PuckTastic pass, in the same unreleased change as the card titles above (Jay approved both).

- **`AchievementCatalogSection`'s heading follows the theme's font**, then `useLettering().label`, as `StatSection`'s headings do: it hardcoded `fontFamily: MONO_FONT` under the lettering, so a pack with no `labelStyle` and a theme font that isn't monospace drew ALL ACHIEVEMENTS in monospace while the Stats tab's OVERALL and GOALS were in the theme's font (PuckTastic: Paper's). `MONO_FONT` is no longer imported there. Only the font changed: the heading keeps its own weight and spacing (not bold, `letterSpacing: 2`, `marginTop: 8`; StatSection's heading is bold on a well).
  - **Who changes:** every app drawing it with no label lettering and a theme font that isn't monospace: PuckTastic (Box Hockey's, Air Hockey's and the paddle games' stats), ArcheryDuel, DragonHoard, HellFleet, HexFleet, Labyrinth and Minesweeper. Unchanged: DuelTastic (its theme font is `MONO_FONT`, the pack's `fontFamily`), AlphaTastic (its `labelStyle` already set the font) and CardTastic (draws its own catalog).
- **`ReadyButton` takes the label lettering** in both looks: the outline's `[{ fontFamily: MONO_FONT, fontWeight: 'bold' }, lettering, fontOverride, color]` and the pill's `[styles.pillLabel, lettering, fontOverride, color]`, where `fontOverride` is `{ fontFamily: labelFontFamily }` when that prop is passed. So `MONO_FONT` (outline) and the theme's font at 13pt bold spaced 1 (pill) stay the defaults with no lettering, an explicit `labelFontFamily` still wins over the lettering's font (the rest of the lettering, case and size, still applies), and the label's color (the seat's, or the fill's own ink) wins over any color in it. AlphaTastic's `labelType` (its bold sketch at 14, capitals, no spacing) now letters READY?; it has no check mark glyph, so READY ✓'s check falls back to another font. Nothing in the fleet passes `labelFontFamily` to it today. `Lettering.tsx` imports only `react` and `react-native`, inside the lobby's allowed set.
  - **Who changes:** AlphaTastic, the one pack with a `labelStyle`, wherever it shows hud's READY? (the shell's loadout or `PlayerSetupPanel`). PuckTastic and DuelTastic set none, so theirs look the same.
- **Tests:** `AchievementCatalogSection.test.tsx` ("the heading's font, as StatSection's headings": no font of its own without a lettering, the lettering's under one) and `ReadyButton.test.tsx` ("a game's label lettering": the outline and the pill lettered in their own colors, `labelFontFamily` over the lettering in both, unchanged without the provider). Four of them fail on the old components.
- **Seen in PuckTastic** with the whole change packed and installed there (`npm install --no-save`), where its `npm run verify` passed (61 suites, 797 tests): on its web build at 402x874 the Achievements tab's ALL ACHIEVEMENTS is in Roboto (Paper's web font) like the Stats tab's OVERALL and GOALS (the heading stays weight 500, OVERALL is bold), and Air Hockey's card titles are monospace. No console errors. Put back after with `npm install`. AlphaTastic's lettered READY? was not seen.
- **Release:** a minor (0.38.0) for all three 2026-11-25 sections together, since `./guide` gains exports (`LetteringProvider`, `useLettering`, `Lettering`).

## Option menus name themselves, and staticIcon (2026-11-25, released in 0.39.0)

Jay, in PuckTastic's Air Hockey loadout: an open option menu said nothing about what it picks, least of all the puck size and paddle size menus, whose triggers and rows show the same small/medium/large circles.

- **`SectionedDropdown`'s `title`:** a heading at the top of the open menu (`labelMedium`, bold, uppercase by `textTransform` so a screen reader reads it as written, 1pt letter spacing, the rows' muted color and `labelFontFamily`, then `useLettering().label`, as `StatSection` letters its headings), in line with the rows' icons. It defaults to `accessibilityLabel`, so every menu in the fleet is titled with no app change (PuckTastic's, DuelTastic's Arena/Board/Grid size/Round length/Rules/Speed/Trail speed, Labyrinth's Mode; checked 2026-11-25 that each reads as a title); `null` leaves it off. One title per menu: every two-section menu in the fleet is a pick-one plus a toggle or two under one name (Board, Arena, Rules), so sections have no titles of their own. The height estimate counts it (`MENU_TITLE_HEIGHT`, 26). `ControlSchemePicker` passes a `title` through.
- **Section titles:** a section's own `title` is the same heading, drawn under the divider above it (Jay, on Box Hockey's Match rules menu: "a title here after the divider", TIP-OFF over its tip-offs), counted in the height estimate. A section without one draws none, so every menu without them is unchanged.
- **Rows fit the menu:** the menu settles at its 200 minimum width, narrower than a row's icon, gap and full 150 of text, so a long description (Face-Off's "Race the tap on every score") ran through the row's right padding to the border. The label column shrinks now (`flexShrink: 1`), wrapping a little sooner.
- **`staticIcon`:** keeps `icon` on the trigger (at 22) where one single-select section would show its selected option's icon, for a setting whose options' icons another trigger in the row also uses. The gauge ring still shows the value.
- Tests: `SectionedDropdown.test.tsx`' "the title" (the label by default and only while open, its style, its own title, `null`, the label lettering over it) and the trigger icon's `staticIcon` case.

## A seat button's caption (2026-11-25, released in 0.40.0)

Jay, on PuckTastic's loadout: the seat buttons should say what they are, like the stats screen's PLAYER and GAME pills.

`PlayerSetupPanel`'s `caption` (0.40.0) is the seat's name over its button (the shell's PLAYER, PLAYER 1, PLAYER 2), handed to `ProfilePicker` (its `caption`, `@tastic/profile` 0.29.0) or the CPU's `OptionPicker`. Needs profile 0.29.0 to type-check, so the dev dependency and the peer floor move to it. Test: `PlayerSetupPanel.test.tsx`' "hands its caption to whichever picker the seat draws".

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

## Parties: several seats taken at once (2026-11-30, released in 0.42.0)

For three and four people in one loadout (`@tastic/shell`'s party loadout, DuelTastic's FOUR_PLAYER.md). All additive: two-seat callers pass what they did.

- `PlayerSetupPanel`'s `takenColors` and `takenProfileIds`, `InlineColorPicker`'s and `SectionedDropdown`'s (and `ControlSchemePicker`'s) `takenValues`: every other seat's, beside the single ones.
- `useZoneClampedAlign` keeps a menu inside its zone's whole `rect` where the layout gives one (`@tastic/split-screen`'s `FourZoneLayout`), swapping the side it opens on for a turned zone; a `DualZoneLayout` zone has no `rect` and is placed as before.
- The guide's `SeatDiagram` draws three and four seats (`playerCount`, `seatColors`, `seatLabels`).
- Needs `@tastic/profile` 0.32.0 (`takenValues`, `takenIds`) and `@tastic/split-screen` 0.7.0 (`rect`), the peer floors.

## Dial menus never scroll sideways (2026-11-30, released in 0.42.0)

Jay: "Sometimes those dropdowns scroll around sideways, which I don't ever want them to." `SectionedDropdown`'s menu had a `minWidth` of 200 and a `maxWidth` of 220: on iOS the frame settled at 200 while its content was laid out as wide as its longest row wanted, 213.5 in Trap's Arena menu (a 150pt description), so it slid by the difference and the rows' right ends were past the frame. Read out of the running app (lldb, `recursiveDescription`'s `contentSize`): 213.5 in 200 before, 199 in 200 after. One definite width now, `MENU_WIDTH` (200, what it had settled at), which is also what `useAutoAlign` is told. The other menus already had one (`LabeledDropdown`, `InlineColorPicker`, profile's `PickerMenu`, 216 in 216). **A vertical scroller in a popover needs a definite width, never a least and a most.** Pinned by `SectionedDropdown.test.tsx` ("the menu").

## Long menus never enter the safe area, and open beside their trigger (2026-12-05)

Jay, on an iPhone, in PuckTastic's Disc Hockey loadout: the Match rules dial's menu (four "First to N" rows, then a SHOT CLOCK section of four described rows) opened up from the dial row into the room up to the window's top, its MATCH RULES title unreadable under the clock and its last row (5 Seconds) out of sight below. "It'd be nice if it could be off to the side, instead of exclusively above or below, if the content is long." Placement knew nothing of the safe area (only the window's edges, plus 12), and above was picked whenever it had more room, fitting or not.

- **One placement for both hooks** (`useAutoAlign.ts`): `placePopover(trigger, content, limits, beside)` decides, `usePlacement(open, w, h, { bounds, zone, beside })` measures and keeps the result; `useAutoAlign` and `useZoneClampedAlign` only hand in what they know. The limits are the safe area (react-native-safe-area-context's `SafeAreaInsetsContext`, read with `useContext`, since `useSafeAreaInsets` throws without a provider: outside one it's the window), then the bounds view, then the zone, each edge less the 12pt margin. Rooms above and below now count the 8pt between the trigger and the box (PopoverBody's margin), which they never did: every `maxHeight` is 8 less than before.
- **The order:** below if the whole popover fits; above if it fits; with `beside`, to the left or right (the side with more room) if it's wide enough, centred on the trigger and slid to stay inside the limits, capped to their height if taller; else the bigger of above and below (below on a tie), capped, to scroll. It used to pick above whenever the content didn't fit below and above had more room, even when it didn't fit there either.
- **`beside` is opt-in** (`PlacementOptions`, `useAutoAlign`'s fifth argument, `useZoneClampedAlign`'s fourth), because only a caller that draws it may be handed it: `@tastic/profile`'s `PickerMenu` passes `verticalAlign` and `maxHeight` to `PopoverBody` and would draw a beside placement above or below with the wrong height. With it the result carries `side` and `sideOffset` (the box's top less the trigger's, in the popover's frame). Only `SectionedDropdown` (and so `ControlSchemePicker`) asks for it. LabeledDropdown, InlineColorPicker and profile's pickers get the safe area and the gap, not beside.
- **`PopoverBody`'s `side` and `sideOffset`**: the box hangs off a zero-size point at the wrapper's top on that side (`sideEdge`), 8pt clear, at `top: sideOffset`, no percentage inset (the Yoga errata, 2026-11-07); the caret is the same two triangles turned a quarter (`caretSideways`), on the near edge, centred on the trigger's middle (`triggerHeight`, default `triggerSize`) but kept past the box's top corner. **`hidden`** lays the box out with opacity 0 and no touches.
- **Turned zones are mirrored, not flipped.** React Native's DOM `measureInWindow` asks for the transform (`dom::measureInWindow`, `includeTransform: true`, checked in RN 0.88's `ReactCommon/react/renderer/dom/DOM.cpp`), so it reports where a trigger in player 2's 180° half is drawn, and the web's is the drawn box too. The old comments here and in `useZoneClampedAlign.ts` said the pre-transform frame; they're gone. For `zone.rotated` the trigger and limits are mirrored (both axes) and the decision made in that player's frame, which gives PopoverBody's labels as they are (`align`, `verticalAlign`, `side`, `sideOffset`), where the old hook flipped a real-world above/below and align. In a DualZoneLayout zone the shared row's edge bounds the side it sits on and the safe area the rest (the old code skipped the insets for a party quarter's `rect`).
- **`SectionedDropdown`**: places itself with `useZoneClampedAlign(..., { beside: true })` (it was zone-blind `useAutoAlign`, so player 2's Shot style menu in Box Hockey opened the wrong way for them, and player 1's could open up across the shared row); measures its real height (the box's `onLayout`, laid out `hidden` and unclamped on a menu's first open, kept under the estimate as a key, measured again when the estimate changes), since a description that wraps in a game's font is taller than any estimate and where a long menu opens turns on its height; and pins its title over the rows in a `FadingScrollView` (auto-paper's), so a menu that has to scroll still names itself. Its box is a View now (border, radius, shadow, `maxHeight`, the 200 width) round the title and the scroller; the rows' padding and gaps are as before.
- **Tests:** `useAutoAlign.test.ts` (the safe area on every side and outside a provider; beside: the side with room, slid under the top inset and over the bottom one, capped to the safe area, not when it fits above or below, not mid-row, not without the option; `placePopover`'s order), `useZoneClampedAlign.test.ts` (rewritten: player 2's turned half opening toward them, kept off their end's inset, align mirrored, beside inside the half; a party quarter; the zone arriving while open), `PopoverBody.test.tsx` (beside on each side, the sideways caret, its corner clamp, `hidden`), `SectionedDropdown.test.tsx` (unseen and unclamped on the first open, then placed beside by the measured height; at once the next time; measured again for new rows; below when it fits; the title outside the scroller), and `PlayerSetupPanel.test.tsx` now spies on `usePlacement`.
- **Seen** in PuckTastic's iOS Simulator (an iPhone 18 Pro, 402 x 874, iOS 27, a Release build with this package packed and installed `--no-save`, updates off, sound seeded off; put back after): Disc Hockey's Match rules opening to the left of its dial with all eight rows and its title, clear of the status bar, the sideways caret clean; Puck size still opening below; Box Hockey's Match rules (TIP-OFF) beside its dial one and two people; in 2 Player player 2's Shot style opening toward them, turned, stopped under the status bar, scrolling under its pinned title with the fade, and player 1's opening down in their half, over the home indicator. **Not seen:** Android, the web, an iPad or a landscape window, a menu beside its trigger inside a player's half (no dial sits at a row's end there in PuckTastic), DuelTastic's and the other packs' menus.
- **Release:** a minor (0.44.0): new options, props and types, nothing removed; every `maxHeight` is 8 smaller and above/below can pick differently when nothing fits.

## Settings as a list with one person, dials when people share the screen (2026-12-05)

Jay, on PuckTastic: "maybe in single player, the settings should get a different look. They could take up more screen, have titles and captions. Then when you switch to two player face to face it compacts like this current view to allow both users to have space" ("That would really help with discoverability"); he approved it the same day, upstream in hud and the shell so every pack gets it. A single on/off option was first a switch in the list ("Switch in the list"); seeing it, he didn't like the switches ("it just does not match the vibe") and asked for the Settings sheet's treatment (its Keep Awake row), and for the other rows to match it. Seeing every row on a Settings badge, he took it back for the rows that pick from a list: "I don't think these need to be exactly like the settings, with the colored 'on' treatment cause they aren't bools. In fact I think making them speedometers would be good, cause then it would ease people in to the speedometer only view". So a row leads with its own dial face (gauge and icon), a toggle row keeps the Settings badge, and every row sets its text as the sheet does. Then rows split by section (Box Hockey's Board with its Rink, its Match rules) went back to one row per dial: "The whole point is to make the next screen more intuitive. Breaking them up confuses that issue" (Jay, the same day). Unreleased, in the same minor as the long-menus section above.

- **One description, two forms.** `SectionedDropdown` is unchanged for a game; it's drawn as a `Dial` (the old trigger with its gauge, its menu holding every section) or as `SectionRows` (the same dial unfolded into one full-width row), picked by `compact` or the enclosing `OptionGroup` (`useOptionsCompact`, a context defaulting to dials). Both build their menus from the same `useMenu` (measure, place: the long-menus section's logic, moved out of the component) and `MenuPopover` (PopoverBody, the box, the pinned title, the scroller, the sections). `useMenu` returns the trigger's ref apart from the placement (`triggerRef`, `placement`), since React's compiler lint flags a ref passed inside an object to a child.
- **A row leads with its dial's face.** `triggerFace(sections, icon, staticIcon, look)` is what a dial's trigger shows (moved out of `Dial`): the icon (the pick's when there's one single-select section, else `icon`; `icon` with `staticIcon`), its size and color, and the gauge (`segments`, `lit`). The dial and its row both call it with all the dial's sections; a row draws `TriggerGaugeHost` and a paper `Icon` in a 44pt `triggerBox`, not pressable apart from the row. So the gauge in the list is the one 2 Player's dial shows.
- **Text and toggles as the Settings sheet's.** `RowText`: `bodyLarge` in `onSurface` (1 line) over `bodySmall` in `onSurfaceVariant` (2 lines), in the theme's font. The sheet's badge is `SettingIcon` (`src/SettingIcon.tsx`, moved out of `BaseSettingsDialog`, not exported): 36pt, radius 10, an 18pt icon; a toggle row's is tertiary on `tertiaryContainer` while on and `onSurfaceVariant` on `surfaceVariant` while off (Edge Guard, Keep Awake), centered in a 44pt box so its text lines up with the gauge rows'.
- **A row** (`SectionRow`): a TouchableRipple with the dial face, the name (the dropdown's title or label) over a caption, the pick and a `chevron-down`; its menu is the dial's own (`MenuPopover` with every section and their headings, under the dial's own id) and closes on a pick as the dial's does (`autoDismiss`). The pick (`rowValue`) is the first section's, with the picks of each untitled section after it joined by "+" ("Classic + Rink"; one with nothing picked adds nothing). The caption (`rowCaption`) names each titled section after the first by its title and pick ("Tip-off: Face-Off", Disc Hockey's "Shot clock: Off"), or with none is the first pick's description. The pick's text wraps to two lines at its 140 width. The menu's anchor is a 44pt View over the chevron's end (`rowAnchor`, `pointerEvents='box-none'`), so the caret points at the chevron; the row's height (onLayout) is the caret's `triggerHeight` beside it. Rows raise themselves while their menu is open (`rowOpen`). It was a row per section with menus under `optionMenuId(id, sectionId)` and an `isOptionMenuOpen` check covering them, both gone with the split.
- **A toggle row** (`ToggleRow`): a dial of one `multi` section of exactly one option, the Settings sheet's Keep Awake row: the option's icon (else the dropdown's) on the on/off badge, its label and description, the whole row a TouchableRipple (feedback-press's, the sheet's press feedback) that flips it, `accessibilityRole='switch'` with `checked`, no menu. As a dial it keeps its one-row menu, so its name still shows in 2 Player. (It was a `SwitchRow` with feedback-press's `Switch` until Jay saw it.)
- **`OptionActions`** (`src/OptionActions.tsx`, in the main barrel and `./lobby`): Randomize and Reset, two 18pt `IconButton`s 12 apart in dial form (the games' old `actionsRow`), labeled `Button mode='text' compact` ("Randomize", "Reset", 16 apart) in list form (Jay: "random and reset should probably get labels"). `compact` or the group's context; games draw it above their `OptionGroup` and pass `compact`. `SharedActionBand` (2 Player's band) keeps its own icons.
- **`./lobby` also exports `OptionGroup`, `useOptionsCompact` and `LIST_MAX_WIDTH`** (Skia-free), for the shell's one-person list, which wraps player 1's controls in a list-form group.
- **A multi-select row** of several options sums up its picks (`None`, the all/clear `all` label, or the labels joined).
- **`OptionGroup`** lays dials in a wrapping centered row (`gap`, 20) or the rows in a column `width: '100%'`, `maxWidth: LIST_MAX_WIDTH` (480), `alignSelf: 'center'`, so a parent centering its children has to let it stretch.
- **`PopoverBoundsProvider`** (`src/popoverBounds.ts`, also in `./chrome`): `usePlacement` uses its view as `bounds` when given none, so every popover inside a scroll view (the shell's one-person list: hud's rows, `@tastic/profile`'s seat pickers through hud's placement) keeps inside it, which clips them otherwise. Explicit `bounds` win.
- **Tests:** `SectionedDropdownList.test.tsx` (a row led by its dial's gauge round the pick's icon, in the game's colors; Board with its Rink as one row, "Classic + Rink" with Rink lit in the gauge, its menu the dial's under the dial's id, Rink flipped there; Match rules' caption naming its tip-off; a lone toggle row on the sheet's on/off badge, no dial, flipped from anywhere on it; the pick's icon or the setting's as the dial shows; `TriggerGaugeHost` mocked to record its props; the dial's menu with its headings staying open with `autoDismiss` false, and closing on a pick by default; the 44pt anchor, laid out unseen then shown; a multi-select row's summary and its menu staying open; staticIcon; the dial in a compact group or with `compact`), `OptionGroup`'s two layouts, and `PopoverBoundsProvider` (its view bounds a placement with none of its own; explicit bounds win), and `OptionActions.test.tsx` (icons beside the dials, labels over the list, the group's form by default). 647 tests.
- **Seen** in PuckTastic's iOS Simulator (iPhone 18 Pro, a Release build with this package and the shell packed in, sound seeded off): every game's list with one person (both Match rules split into Score to win and Tip-off or Shot clock), a row's menu below and above its row with the caret on the chevron, a pick applying and closing, and 2 Player face to face back on the dials; then, on the Settings rows, Box Hockey's list (Rink's toggle row off, then on in tertiary, the Board row's menu) beside the Settings sheet, unchanged by the badge's move. **Not seen:** a 375 x 667 phone (the SE simulator's access request went unanswered), Android, the web, an iPad, dark mode, a multi-select row of several options in a game.


## Settings' header is compact on every screen (2026-12-05)

Jay, on PuckTastic's Settings (the cog at 64 over SETTINGS): "I think I much prefer the compact settings header and want it to be the default". `BaseSettingsDialog`'s header is the compact one (the cog at 32 beside a `headlineSmall` title, `DialogHeader`'s `compact`) on every screen, where until now it was compact only in a short space (`isCompactDialogHeight`). `compactHeader` (0.43.0, How Big?'s, which passed `true`) now defaults to `true`; `false` gives back the old rule, the full header wherever there's room. How Big?'s `compactHeader` is now redundant (harmless; drop it on its next hud bump). Only Settings changed: `ConfirmDialog` (Quit Match?, Paused, the update prompt), the How to Play guide and the apps' result cards keep the height rule. Tests: `BaseSettingsDialog.test.tsx` (compact upright and sideways by default; `false` full upright, compact sideways).

## Every dialog's header is compact (2026-12-05)

Jay, after Settings went compact: yes to "Should Quit Match?, Paused, How to Play and the result cards get the same compact header (icon beside the title) that Settings now has?". So `DialogHeader`'s standard tone has one form, the 32pt icon beside a bold `headlineSmall` title, on every screen; the 64pt icon over a `headlineLarge` title is gone, and so are `DialogHeader`'s `compact` prop and `BaseSettingsDialog`'s `compactHeader` (0.43.0) with it (a breaking change in this minor: How Big? passes `compactHeader`, and CardTastic, AlphaTastic and HexFleet may pass `compact`; each drops it on its next hud bump, a type error says where). `ConfirmDialog` no longer measures its backdrop (`useCompactDialog` was for its header only). `useCompactDialog` and `isCompactDialogHeight` stay, for the guide's smaller art and tighter pages in a short space and any app's own body. The quiet tone is unchanged. Apps' own result cards (PuckTastic's hand-drawn ones) follow by drawing `DialogHeader`. Tests: `DialogHeader.test.tsx` (32 beside, headlineSmall, on every screen; the provider's lettering), the header props in `ConfirmDialog`, `HowToPlayDialog` and `BaseSettingsDialog` tests.

## Dial measurements, exported (2026-12-12, unreleased: 0.45.0)

Jay, of @tastic/shell's Players button under a game's dials: "Yes, match them", its chip, glyph and ring at the dials' size, with the brief to read that size from hud rather than hard-code 55 and 22. They lived as private constants in `SectionedDropdown.tsx` (`TRIGGER_SIZE` 44, the glyph's 22) and `TriggerGauge.tsx` (`ARC_GAP` 2, `LIT_THICKNESS` 7, `UNLIT_THICKNESS` 3, the unlit opacity 0.35). Now `dialMetrics.ts` holds them (`DIAL_SIZE`, `DIAL_ICON_SIZE`, `DIAL_ARC_GAP`, `DIAL_LIT_WIDTH`, `DIAL_UNLIT_WIDTH`, `DIAL_UNLIT_OPACITY`), both files draw from it, and the main entry and `./chrome` export it. Then, from Jay's "the padding here is not the same" and "The segments arent rounded either" (the shell's ring beside the dials had square ends, other spacing and was 56 across, and PLAYERS sat 2pt from it where a row's label sits 6.5 from its dial), two more: `DIAL_DASH_GAP` (9, `TriggerGauge`'s `DASH_GAP_PX`) and `DIAL_LABEL_GAP` (12, `SectionedDropdown`'s list row `rowContent.gap`, the Settings sheet's toggle rows too). Jay wanted it kept small, so the gauge's other geometry (its start angle, `MIN_DASH_ANGLE_DEG`) stays private and the shell draws its own ring from these. The file imports nothing, so `./chrome` stays Skia-free (`chromeImports.test.ts`); the shell reads them from `./chrome`, since it can't import the main entry. A ring 24 in radius with a 7pt lit stroke is 55pt across, the size the shell's chip now draws at. Tests: `SectionedDropdown.test.tsx`' "draws its glyph at the exported dial size", `SectionedDropdownList.test.tsx`' "sets the dial DIAL_LABEL_GAP from the label", and `TriggerGauge.test.tsx` reads the exported ones in place of its own copies. No values changed.

## A zone's popover may cover its half of the band (2026-12-12, unreleased: 0.45.0, needs @tastic/split-screen 0.7.2)

Jay, of @tastic/shell's setup page, four people in a 483x806 browser window, the near side's menus opening up toward the band with only 121pt and player 1's scrolling: "See the bottom ones still get less room. Maybe they should be able to cover at least the players settings, if not all of them", then "Yes, whole band". With the whole band, player 2's menu opening down and player 3's opening up in the same column drew one over the other: "These are colliding in a way you explicitly planned on them not". So a menu gets the band up to its middle.

- **`PlacementZone.sharedMidY`** (optional, split-screen 0.7.2's `ZoneBounds` field of the same name): the shared row's middle. In `usePlacement` a zone's band side runs to it in place of `sharedEdgeY` (a `DualZoneLayout` zone face to face) or the quarter's own top or bottom (a `FourZoneLayout` quarter, whose left, right and outer edges still bound it). So a player's menu may cover their half of the band (the corner buttons, the game's options, the Players button) and never meets a menu from the other side. Without the field (side by side, or split-screen 0.7.1) it stops at the row as before. The turned zone's mirroring is unchanged: the middle is mirrored with the other limits.
- **`AlignResult.shift` and `PopoverBody`'s `shift`:** `placePopover` used to pick left, center or right and never slide, so a 'left' box in a quarter or a side by side half could still run past the room's right side (two side by side menus at 483 overlapped by 5pt; a quarter's menu ran 10pt into the next quarter). `horizontalShift` now slides the box back inside by as little as it takes, or centres it on the room where it's wider than the room, though never past the safe area's own sides (`placePopover`'s `outer`, which `usePlacement` passes, mirrored for a turned zone): centred on a side by side half in a 422 window it started 4pt off the screen. It hands that back as `shift` (left out at 0). A box that slides keeps the trigger's middle at least `CARET_CLEARANCE` (24: the corner's 12 plus the caret's ring) inside it, or as far in as it was if less, so the caret meets a straight edge. `PopoverBody` moves its anchored edge by `shift` and its caret back the other way. `SectionedDropdown`, `InlineColorPicker` and `LabeledDropdown` pass it through, except where a caller forces its own `align`. @tastic/profile 0.34.0's `PickerMenu` passes it too.
- **Drawing over the band** is split-screen's (`ZoneElevation`: the zone opened last on top), handed in by the shell; nothing here.
- **Tests:** `useZoneClampedAlign.test.ts`' "a zone that may cover its half of the band": face to face toward the middle (380), a near quarter (280, still scrolled where even half the band isn't enough), a turned far quarter (320), and two opposite quarters' open menus in one column, which never meet (the far one ends at 388, the near one starts at 412). `useAutoAlign.test.ts`: a box slid back inside a half, one wider than its room centred on it, and the caret's clearance; `PopoverBody.test.tsx`: the box and caret moved by `shift` for each alignment.
- **Release:** split-screen 0.7.2 first, then `"@tastic/split-screen": "^0.7.2"` (dev) and `>=0.7.2` (peer) here; the README's peer table already says 0.7.2.
- **Checked** through the shell in DuelTastic on the web (sound off, 8 profiles on the roster, the browser made to report a mouse): Trap, four people at 483x806, all four seat menus open at once: top 68 to 391, bottom 415 to 684 (the middle at 403), left 19 to 239, right 244 to 464, none overlapping, each scrolling to Remove with Remove on top. Two face to face at 483x806 (touch): 122 to 391 and 415 to 684. Two side by side at 483 and 464 wide, apart at the line between the halves; 1180x820 unchanged. The Players and option dials' menus unchanged. Not on a device.
- **Where it couldn't hold** (until later that day, see "A seat menu narrowed to its room"): a seat menu was always 220 wide, so two side by side halves narrower than that (a window under about 450 wide at a computer) overlapped, kept on the screen: 18pt at 422 wide, 120 at 320.

## A seat menu narrowed to its room (2026-12-12, unreleased: 0.45.0, needs @tastic/profile 0.34.0)

Jay, of two side by side seat menus overlapping in a window under about 450 wide: "Yes, narrow them", a seat menu narrowing to fit its own half or quarter, down to about 180, so two players' menus never overlap, its color page's swatches keeping their size and dropping a column.

- **`PlacementOptions.minWidth` and `heightAt`, `AlignResult.width`:** `usePlacement` draws a box narrower where it's wider than its zone itself (a side by side half, a quarter, or the window, before the 12pt margins): at its room's width (the zone less the margins, floored), never below `minWidth`. The result's `width` says so, absent where the box keeps the width it was asked for. `heightAt(width)` gives the box's height at that width, so the vertical choice and `maxHeight` are for the box as drawn; it's read through a ref updated in a layout effect, so a caller needn't memoize it. The full width is always what's passed in, so there's no loop: the width depends only on the room. A box that fits its zone only by running into the margins keeps its width and is centred as before, so a party's quarters at 483 wide (241.5) keep their 220-wide menus. Without `minWidth` nothing changes: only the seat menus narrow, not hud's own pickers, the option dials' menus or the shell's Players menu.
- **`PlayerSetupPanel`** places the seat button's menu with `{ minWidth: PICKER_MENU_MIN_WIDTH, heightAt }` (@tastic/profile 0.34.0's 180, and its `getProfilePickerContentSize` or `getOptionPickerContentSize` at the width given), through `useZoneClampedAlign` or the host's `useSeatPickerAlign`, whose type now takes `PlacementOptions` as a fourth argument. @tastic/profile draws the menu at the result's `width`, its color page in fewer columns and its Color row's caption on two lines (see its note).
- **Below the floor:** two 180pt menus and their margins need a 408pt window. Narrower, each is drawn at 180, centred on its room and kept inside the safe area's sides: at 375 they're 4 to 184 and 191 to 371, at 360 they meet, and below 360 they overlap, 20pt at 340 and 40 at 320, the one opened last on top (at 320 player 2's covers player 1's Color chevron). Jay's call (2026-12-12): leave it. The matches split side by side there too (DuelTastic's `useSeatSplit`), so stacking only the setup page would move the players between setup and the game; the overlap below 360 is accepted. Don't reopen it.
- **Tests:** `useZoneClampedAlign.test.ts`' "a box narrowed to its room": narrowed to 187 in a 211 half, the 180 floor in a 190 one, no width without a floor or with room, a 220 box in a 225 zone keeping its width (centred, `shift` -13), and the narrower box's height choosing above. `PlayerSetupPanel.test.tsx`: the seat menu asks for 180, and `heightAt(180)` sizes it at 180.
- **Checked** in DuelTastic on the web (sound off, the browser made to report a mouse), Trap with two side by side and both seat menus open: 1180x820 264 to 484 and 640 to 860, unchanged; 464 wide 6 to 226 and 239 to 459 (220, each in its half); 422, 12 to 199 and 223 to 410 (187); 375, 4 to 184 and 191 to 371 (180); 320, 0 to 180 and 140 to 320. Each color page with all 20 swatches inside its menu and nothing scrolling: 5 columns at 220, 4 at 187 and 180. Four people at 483x806 unchanged: 19 to 239 and 244 to 464, 68 to 391 and 415 to 684, each scrolling to Remove. Not on a device.

## Appearance's segments through feedback-press (2026-12-16, released in 0.46.0, needs @rific/auto-paper 0.16.0)

Jay, from AtlasTastic: every pressable should be feedback-press's "so that they follow the sound and haptic settings". Settings' Appearance picker was auto-paper's, drawn with Paper's `SegmentedButtons`, so a tap there never clicked or ticked. `BaseSettingsDialog` now hands `AutoAppearancePicker` feedback-press's `SegmentedButtons` (`segmentedButtons`, new in auto-paper; pinned in `BaseSettingsDialog.test.tsx`, and the feedback-press mock has a `SegmentedButtons`). auto-paper 0.16.0 went out first and is the devDependency and the peer floor (>=0.16.0, from >=0.13.0), so 0.46.0 is a minor. The README's settings section says every press in the sheet goes through feedback-press. `PressAwayOverlay` stays a plain `Pressable` on purpose: a tap away closes a menu, it isn't a button press.

## Ready says what it starts (2026-12-16, released in 0.47.0)

Jay, of AlphaTastic's setup page (READY? over a red New Puzzle text link): "they should be in line, and it should be continue or new or something like that", then "When nothings started I think it should just be NEW PUZZLE, on it's own, not READY?". `ReadyButton` takes `label`, in place of READY? and READY ✓ (also what a screen reader hears), and `accessibilityHint`; both looks are a `button` to a screen reader now (the outline look had no role or label). @tastic/shell 0.33.0's table passes them (`GameLoadout.readyLabel`, `readyHint`) and draws a second `ReadyButton` beside Ready for a game's second way to start (`secondAction`: AlphaTastic's CONTINUE and NEW). Pinned by `ReadyButton.test.tsx`' "says its own label in place of READY?".


## A Rules row in Settings (2026-12-17, unreleased: 0.48.0)

Jay, in AtlasTastic, of Home's info button on each game: "I'm starting to think that info button doesn't need to be on the main menu anymore... the how to play is reachable in settings in game and in loadout", then "I want to turn it off by default actually. I think I made that decision BEFORE making it reachable in settings", and yes to a Rules row in Settings with it, since AlphaTastic's rules sheets and CardTastic's two-player games' rules opened only from that button. `BaseSettingsDialog` takes `onShowRules`: a Rules row ("Every rule of the game", the `information-outline` icon the Home button had) under How to Play and above Profiles, a navigation row like them, closing Settings before it calls the opener. `@tastic/shell` 0.35.0 passes it for a game with a `Rules` sheet, in its loadout and over a match. Pinned by `BaseSettingsDialog.test.tsx`' two Rules cases (left out without it; after How to Play, dismiss then open).

## A game's own dialog surface: `DialogSurfaceProvider` (2026-12-23, released in 0.51.0)

Jay, in TiltTastic: "I wonder if we could change the treatment of the dialogs to suit the wooden and natural esthetic better". `src/DialogSurface.tsx`: a context holding a component, drawn as an absolute, touchless first child of `OverlayCard` and of `BaseSettingsDialog`'s sheet (`DialogSurfaceLayer`), given the card's `radius`. Behind the contents rather than over them, so a scrolling sheet's rows aren't cut by it, and no layout changes: a frame has to fit the 24pt every card keeps clear. A card with one doesn't blur (`useDialogSurface() !== undefined`), since the surface covers it. No provider, no change: only TiltTastic has one, through `@tastic/shell`'s `PackDefinition.DialogSurface`. Exported from the main entry, `./chrome` and `./guide`; `guideImports.test.ts` keeps the file to `react` and `react-native`. Test: `OverlaySurface.test.tsx`. `@tastic/shell` 0.43.0 needs it.

## A game's own menus and dials: `MenuSurfaceProvider` and `DialFaceProvider` (2026-12-23, released in 0.52.0)

Jay, in TiltTastic: "I think that the popover from hud also needs an update, and the dials for settings, to allow a custom version, would make it look a lot more unified... The current treatment is good for like, my arcade games". So the arcade look is what every app without a provider keeps, exactly: the suite as it stood passed unchanged with the new code in.

- **`src/MenuSurface.tsx`**: a context holding a `MenuSurface`. `useMenuLook` is the one place a menu's box, words and caret are worked out (`LabeledDropdown`, `InlineColorPicker`, `SectionedDropdown`, and @tastic/profile's `PickerMenu`): black or white with a border in the caller's color, or the surface's. With one, the box keeps its layout but goes clear, its border left as the room the surface's edge takes, with no shadow of its own, and `MenuSurfaceFrame` draws the surface behind it, outside the box's `overflow: hidden`. The caret takes the edge's color, fill and border both.
- **`src/DialFace.tsx`**: a context holding a `DialFace`. `TriggerGaugeHost` draws `DialFaceLayer` in place of the lazy gauge, so Skia never loads for it, and draws it for a setting with one option too, where the ring draws nothing: the face is the dial, not only its marks.
- In `SectionedDropdown` a face's `iconColor` is the dial's icon whether or not anything's picked (it's the accent on the ring while a multi-select has something on), and a surface's `muted` takes over from the caller's `mutedColor` in the menu only: the ring keeps the caller's.
- Neither file has Skia, so both are in `./chrome` (`chromeImports.test.ts`), which is where the shell and @tastic/profile read them.
- Tests: `MenuSurface.test.tsx`, `DialFace.test.tsx`. @tastic/profile 0.36.0 and @tastic/shell 0.44.0 need it. Seen in TiltTastic on web and in the iOS Simulator, light and dark.

## The dialogs in the color as picked: `DialogAccentProvider` (2026-12-24, released in 0.53.0)

Jay, a yellow player in AtlasTastic in light mode, of the update dialog: "a mustard color instead of my selected yellow". AtlasTastic and How Big? darken the player's color in light mode so it reads as text on white (auto-paper's `paletteTone`), and every shared dialog's button took the darkened one. `src/DialogAccent.tsx`: an app hands over the color as picked, and the main button and the header's icon are filled with it, the icon with a thin line of the theme's shade round it (AtlasTastic's stars and map pieces have the same), the title in the card's text color, since a pale color can't be read on white.

- **Opt-in, not worked out from `paletteTone`:** other tones are how an app wants its fills too (TiltTastic's paint, the chalkboard one).
- **Read at the call site, handed to the header:** what's inside a `Portal` is drawn in auto-paper's host, above a provider mounted under it, so `accentHeaderProps` passes `DialogHeader` its colors. A `DialogHeader` drawn by itself falls back to `useDialogAccent`, which finds nothing in there.
- **The line is the icon drawn 8 more times under itself,** a point out each way: React Native draws no outline round a font's letter (AtlasTastic's wordmark does the same).
- Tests: `DialogAccent.test.tsx`; `guideImports.test.ts` lets the guide import it.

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
