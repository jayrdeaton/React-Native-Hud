// The fleet-chrome entry point (`@tastic/hud/chrome`): the shared dialogs, stats screen pieces, corner
// buttons, popover primitives, color picker and style tokens, reachable without the main barrel, for an
// app that has none of its heavy peers. Hangman is the reason it exists: it has @tastic/core,
// @rific/updater and the Paper stack, but no Skia, no @tastic/profile and no @tastic/split-screen. The
// popover pieces (PopoverBody, PressAwayOverlay, usePopoverHost, useAutoAlign) and InlineColorPicker are
// here for @tastic/profile 0.16+, which imports them from this entry instead of the main barrel so its
// ProfilePicker and ProfilesScreen work in Hangman. Everything reachable from this file must stay free of
// those three, of the main barrel, and of @tastic/achievements, `import type` included: an app type-checks
// this source, so a type import alone makes it install that package, whose native iOS code Expo then links.
// AchievementUnlockList is left out on purpose because it value-imports @tastic/profile's ProfileChip.
// src/__tests__/chromeImports.test.ts walks the real import graph from here and enforces all of it.
export { AchievementCatalogSection } from '../AchievementCatalogSection'
export { AchievementRow, LOCKED_BADGE_COLOR } from '../AchievementRow'
export { ActivityStatSection } from '../ActivityStatSection'
export { BaseSettingsDialog, type BaseSettingsDialogProps, type ProfilesRowLook, type SettingsLinks } from '../BaseSettingsDialog'
export { BaseStatsScreen } from '../BaseStatsScreen'
export { ConfirmDialog, type ConfirmDialogProps } from '../ConfirmDialog'
export { ContentGutter } from '../ContentGutter'
export { CornerActionButtons } from '../CornerActionButtons'
export { type DialFace, DialFaceLayer, type DialFaceProps, DialFaceProvider, useDialFace } from '../DialFace'
export { DIAL_ARC_GAP, DIAL_DASH_GAP, DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_LIT_WIDTH, DIAL_SIZE, DIAL_UNLIT_OPACITY, DIAL_UNLIT_WIDTH } from '../dialMetrics'
export { type DialogAccent, DialogAccentProvider, useDialogAccent } from '../DialogAccent'
export { COMPACT_DIALOG_HEIGHT, DialogHeader, type DialogHeaderProps, type DialogHeaderStyle, DialogHeaderStyleProvider, type DialogHeaderTone, isCompactDialogHeight, useDialogHeaderStyle } from '../DialogHeader'
export { type DialogSurfaceProps, DialogSurfaceProvider, useDialogSurface } from '../DialogSurface'
export { MONO_FONT } from '../fonts'
export { getInlineColorPickerContentSize, InlineColorPicker, type InlineColorPickerSwatchPlace, type InlineColorPickerSwatchRenderer } from '../InlineColorPicker'
export { type Lettering, LetteringProvider, useLettering } from '../Lettering'
export { type MenuLook, type MenuSurface, type MenuSurfaceColors, MenuSurfaceFrame, type MenuSurfaceProps, MenuSurfaceProvider, useMenuLook } from '../MenuSurface'
export { overlayActionStyles, overlayStyles } from '../overlayCard'
export { OverlayBackdrop, type OverlayBackdropProps, OverlayCard, type OverlayCardProps, type OverlayCardThemeColors, useOverlayCardColors } from '../OverlaySurface'
export { PopoverBody } from '../PopoverBody'
export { PopoverBoundsProvider, usePopoverBounds } from '../popoverBounds'
export { PressAwayOverlay } from '../PressAwayOverlay'
export { ScreenFrame, type ScreenFrameProps } from '../ScreenFrame'
export { SecondaryButton, type SecondaryButtonProps } from '../SecondaryButton'
export { getStaggeredWordDuration, StaggeredWord, type StaggeredWordProps } from '../StaggeredWord'
export { StatRow } from '../StatRow'
export { StatSection } from '../StatSection'
export { UpdateToast, type UpdateToastProps } from '../UpdateToast'
export { type AlignResult, type PlacementOptions, type PopoverAlign, type PopoverSide, type PopoverVerticalAlign, useAutoAlign, type ViewInstance } from '../useAutoAlign'
export { useCompactDialog } from '../useCompactDialog'
export { type PopoverHost, usePopoverHost } from '../usePopoverHost'
export { useFrostedWells, WellBackground } from '../WellBackground'
export { useWellColors, WELL_SHADOW, type WellColors } from '../wellSurface'
