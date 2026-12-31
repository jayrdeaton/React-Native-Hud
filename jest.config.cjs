module.exports = require('@infinitetoken/jest-config/react-native')({
  // @infinitetoken/jest-config 0.5's ts-jest emits Node16 modules, which keeps a dynamic import()
  // as a real one in CommonJS output, and Jest can't run that without --experimental-vm-modules
  // (TriggerGaugeHost's lazy Skia load, and every suite that mounts it). Plain CommonJS turns it
  // into a require. node10 is deprecated in TypeScript 6, hence ignoreDeprecations; ts-jest only
  // transpiles here, the real type-check is `tsc` in verify.
  tsconfig: { module: 'CommonJS', moduleResolution: 'node10', ignoreDeprecations: '6.0' },
  moduleNameMapper: {
    '^react-native$': '<rootDir>/src/__mocks__/react-native.ts',
    '^react-native-paper$': '<rootDir>/src/__mocks__/react-native-paper.ts',
    // Real @rific/feedback-press requires expo-haptics/expo-audio at module scope (neither is a
    // dependency of this package) and reads __DEV__, which nothing in this jsdom config defines -
    // mocked wholesale, same as react-native/react-native-paper above, rather than pulling in a
    // native-only peer just to satisfy an import this package never actually exercises.
    '^@rific/feedback-press$': '<rootDir>/src/__mocks__/rific-feedback-press.ts',
    // Real @rific/auto-paper's barrel file also pulls in Dialog/ThemeProvider/react-native-safe-
    // area-context at module scope for components this package never imports - mocked to just the
    // color utilities actually used (getContrastColor, getBlendedColor, getColorRoles, defaultColors).
    '^@rific/auto-paper$': '<rootDir>/src/__mocks__/rific-auto-paper.ts',
    // The real dialogs, as built: the guide's cards and the lettering are drawn with them, over the same mocks as
    // everything else here. Settings is a stand-in, so a test reads what BaseSettingsDialog hands it.
    '^@rific/dialogs$': '<rootDir>/node_modules/@rific/dialogs/dist/index.js',
    '^@rific/dialogs/settings$': '<rootDir>/src/__mocks__/rific-dialogs-settings.ts',
    // The real loader's native half, which resolves at once.
    '^@rific/skia$': '<rootDir>/node_modules/@rific/skia/dist/index.js',
    // Real @rific/scroll-view/fading resolves to @rific/core's raw .ts source (see the next one) - mocked
    // to the one component this package draws.
    '^@rific/scroll-view/fading$': '<rootDir>/src/__mocks__/rific-scroll-view-fading.ts',
    // Real @rific/core resolves to raw .ts source under node_modules (its "browser" export condition, which
    // jsdom matches), which ts-jest refuses to transform - mocked to the clamp and touch check used here.
    '^@rific/core$': '<rootDir>/src/__mocks__/rific-core.ts',
    // Real reanimated's shared-value/worklet machinery has no jsdom equivalent (it's designed to
    // run off the JS thread) and its official mock is ESM, which this ts-jest-only config (no
    // babel-jest) can't transform - mocked with a synchronous stand-in instead (see that file).
    '^react-native-reanimated$': '<rootDir>/src/__mocks__/react-native-reanimated.ts',
    // Real Skia renders through native JSI (or WASM on web) - neither exists under jsdom, so
    // Canvas/Path/Skia are mocked to plain no-ops that still let TriggerGauge's own arc-math run
    // (see that mock for why this is enough to exercise the logic without an actual renderer).
    '^@shopify/react-native-skia$': '<rootDir>/src/__mocks__/rn-skia.ts',
    // Real react-native-safe-area-context's useSafeAreaInsets does live native measurement, with no
    // jsdom equivalent - mocked to a deterministic zero-insets stand-in, same treatment as every
    // other native-backed peer above.
    '^react-native-safe-area-context$': '<rootDir>/src/__mocks__/react-native-safe-area-context.ts',
    // Real @tastic/split-screen resolves to raw .ts source under node_modules via the same
    // export-condition mismatch as @rific/core above - see that mock's own comment.
    '^@tastic/split-screen$': '<rootDir>/src/__mocks__/tastic-split-screen.ts'
  },
  overrides: {
    // Every mock above is a `jest.fn(...)` - cleared (not restored/reset, since none use
    // mockImplementationOnce or need their base implementation replaced) before each test so one
    // test's calls/instances never leak into the next.
    clearMocks: true
  }
})
