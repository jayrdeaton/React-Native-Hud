# The package: overview, commands, releases and dependencies

Detail and history behind `.claude/CLAUDE.md`, moved here word for word on 2026-12-29. When two entries disagree, the later date wins.

## Overview as it stood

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
  npm-published version. (Since 2026-12-30 only `AchievementUnlockList.tsx` imports it, for `AchievementTier`.)
- `@tastic/core` - `>=0.15.0`, where the OS turns the screen and core stops drawing a turn: this package follows no turn of its own, so on core 0.14 its dialogs and popovers would stay upright on a turned screen (raised from `>=0.12.0` on 2026-11-17, see the last two sections). Used: `clamp`, `computeContentBounds`, `useIsTouchPrimaryDevice`

None of these are bundled - consumers use whatever versions their app already has. This repo also
declares each of the nine peers above as a `devDependency` (own dev/test/build, at or above the
floor) so lint/typecheck/test/build have something real to run against.

Unrelated to the peer deps above - the fleet's own shared tooling, pulled in as plain
`devDependencies`: `@infinitetoken/eslint-config@^0.1.8`, `@infinitetoken/jest-config@^0.2.0`,
`@infinitetoken/tsconfig@^0.3.0`.

## Dependencies brought up to date for the 0.21.0 release (2026-10-17)

Dev dependencies moved to Expo SDK 58, as toaster and auto-paper did on 2026-10-16: `react-native` ^0.88.0, `@shopify/react-native-skia` ^2.14.0, `react-native-reanimated` ^4.7.1, `react-native-safe-area-context` ^5.10.1, `@infinitetoken/tsconfig` ^0.6.0, `@infinitetoken/jest-config` ^0.5.2, and the fleet's own `@rific/auto-paper` ^0.13.3 and `@tastic/profile` ^0.15.0. TypeScript, ESLint and tsup stay on 6, 9 and 8, like the rest of the fleet.

- **`tsconfig.json`'s `customConditions`** (set here to keep tsc off sibling packages' raw source) now lists `react-native-legacy-deep-imports`, the preset's temporary condition for React Native 0.88's pre-strict types; with `[]` it dropped it and type-checked against the strict types (see TODO.md).
- **`jest.config.cjs` compiles tests to plain CommonJS** (`module: 'CommonJS'`, `moduleResolution: 'node10'`, `ignoreDeprecations: '6.0'`). jest-config 0.5's ts-jest uses Node16 modules, which keep `TriggerGaugeHost`'s lazy `import('./TriggerGauge')` as a real dynamic import, and Jest can't run one without `--experimental-vm-modules`: 29 tests in three files (TriggerGaugeHost, SectionedDropdown, ControlSchemePicker) failed with "A dynamic import callback was invoked". Only the test transform changes; the package's own build and `tsc` don't.
