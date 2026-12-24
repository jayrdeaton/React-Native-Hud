// The how-to-play entry point (`@tastic/hud/guide`) - a standalone build reachable without ever
// touching the main barrel, the same reason `@tastic/hud/skia` is. This file and everything it
// imports must stay free of @tastic/core, @tastic/profile, @tastic/split-screen, @tastic/achievements,
// @rific/updater and Skia: those are optional peers of this package (see package.json's
// peerDependenciesMeta) precisely so an app with none of them can install @tastic/hud and use only
// this. src/__tests__/guideImports.test.ts enforces it. (src/chrome/index.ts is the other light entry,
// for an app that has @tastic/core and @rific/updater but not the rest; Hangman is that app.)
export { type DirectionKeyLabels, type DirectionKeysAxis, DirectionKeysHint, type DirectionKeysHintProps } from './DirectionKeysHint'
export { GuideProvider, type GuideProviderProps, useAutoShowGuide, useGuide } from './GuideProvider'
export { createGuideSlice, createReturningPlayerMigrate, type GuideAction, type GuidePersistedState, type GuideSlice, type GuideSliceOptions, type GuideState, type GuideStorageReader } from './guideSlice'
// The player's own color on the cards, so an app using only the guide can set it too
export { DialogAccentProvider } from '../DialogAccent'
// The header's tone, so an app using only the guide can make its header quiet too
export { type DialogHeaderStyle, DialogHeaderStyleProvider, type DialogHeaderTone } from '../DialogHeader'
// What a game's cards are made of, so an app using only the guide can set it too
export { type DialogSurfaceProps, DialogSurfaceProvider } from '../DialogSurface'
// A game's title lettering, so an app using only the guide can letter each card's title too
export { type Lettering, LetteringProvider, useLettering } from '../Lettering'
export { getGuideCardSize, HowToPlayDialog, type HowToPlayDialogProps } from './HowToPlayDialog'
export { type SeatDevice, SeatDevicesHint, type SeatDevicesHintProps } from './SeatDevicesHint'
export { SeatDiagram, type SeatDiagramProps } from './SeatDiagram'
export { type SwipeDirection, SwipeHint, type SwipeHintProps, type SwipePointer } from './SwipeHint'
export type { GuideStep } from './types'
