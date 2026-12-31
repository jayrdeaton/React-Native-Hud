# Loading Skia

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

The loader moved to `@rific/skia` on 2026-12-30. This is its history up to then.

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
