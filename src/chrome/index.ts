// The entry point for an app without this package's heavy peers (`@tastic/hud/chrome`): the games' Settings, the stats rows, the corner
// buttons, the popover pieces, the color picker and the style tokens, reachable without the main barrel, whose TriggerGaugeHost needs Skia
// and whose useZoneClampedAlign needs @tastic/split-screen. The popover pieces (PopoverBody, PressAwayOverlay, usePopoverHost,
// useAutoAlign) and InlineColorPicker are here for @tastic/profile, which imports them from this entry for the same reason.
// Everything reachable from this file must stay free of those two, of the main barrel, and of @tastic/achievements, `import type`
// included: an app type-checks this source, so a type import alone makes it install that package, whose native iOS code Expo then links.
// src/__tests__/chromeImports.test.ts walks the real import graph from here and enforces all of it.
export { AchievementCatalogSection } from '../AchievementCatalogSection'
export { AchievementRow, LOCKED_BADGE_COLOR } from '../AchievementRow'
export { ActivityStatSection } from '../ActivityStatSection'
export { BaseSettingsDialog, type BaseSettingsDialogProps, type ProfilesRowLook } from '../BaseSettingsDialog'
export { CornerActionButtons } from '../CornerActionButtons'
export { type DialFace, DialFaceLayer, type DialFaceProps, DialFaceProvider, useDialFace } from '../DialFace'
export { DIAL_ARC_GAP, DIAL_DASH_GAP, DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_LIT_WIDTH, DIAL_SIZE, DIAL_UNLIT_OPACITY, DIAL_UNLIT_WIDTH } from '../dialMetrics'
export { MONO_FONT } from '../fonts'
export { getInlineColorPickerContentSize, InlineColorPicker, type InlineColorPickerSwatchPlace, type InlineColorPickerSwatchRenderer } from '../InlineColorPicker'
export { type MenuLook, type MenuSurface, type MenuSurfaceColors, MenuSurfaceFrame, type MenuSurfaceProps, MenuSurfaceProvider, useMenuLook } from '../MenuSurface'
export { PopoverBody } from '../PopoverBody'
export { PopoverBoundsProvider, usePopoverBounds } from '../popoverBounds'
export { PressAwayOverlay } from '../PressAwayOverlay'
export { getStaggeredWordDuration, StaggeredWord, type StaggeredWordProps } from '../StaggeredWord'
export { StatRow } from '../StatRow'
export { StatSection } from '../StatSection'
export { type AlignResult, type PlacementOptions, type PopoverAlign, type PopoverSide, type PopoverVerticalAlign, useAutoAlign, type ViewInstance } from '../useAutoAlign'
export { type PopoverHost, usePopoverHost } from '../usePopoverHost'
export { useFrostedWells, WellBackground } from '../WellBackground'
export { useWellColors, WELL_SHADOW, type WellColors } from '../wellSurface'
