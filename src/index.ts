export { AchievementCatalogSection } from './AchievementCatalogSection'
export { AchievementRow, LOCKED_BADGE_COLOR } from './AchievementRow'
export { ActivityStatSection } from './ActivityStatSection'
export { BaseSettingsDialog, type BaseSettingsDialogProps, type ProfilesRowLook } from './BaseSettingsDialog'
export { ControlSchemePicker, type ControlSchemePickerProps } from './ControlSchemePicker'
export { CornerActionButtons } from './CornerActionButtons'
export { type DialFace, DialFaceLayer, type DialFaceProps, DialFaceProvider, useDialFace } from './DialFace'
export { DIAL_ARC_GAP, DIAL_DASH_GAP, DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_LIT_WIDTH, DIAL_SIZE, DIAL_UNLIT_OPACITY, DIAL_UNLIT_WIDTH } from './dialMetrics'
export { MONO_FONT } from './fonts'
export { getInlineColorPickerContentSize, InlineColorPicker, type InlineColorPickerSwatchPlace, type InlineColorPickerSwatchRenderer } from './InlineColorPicker'
export { getLabeledDropdownContentHeight, LABELED_DROPDOWN_POPOVER_WIDTH, LabeledDropdown, type LabeledDropdownOption } from './LabeledDropdown'
export { type MenuLook, type MenuSurface, type MenuSurfaceColors, MenuSurfaceFrame, type MenuSurfaceProps, MenuSurfaceProvider, useMenuLook } from './MenuSurface'
export { OptionActions, type OptionActionsProps } from './OptionActions'
export { LIST_MAX_WIDTH, OptionGroup, type OptionGroupProps, useOptionsCompact } from './OptionGroup'
export { PopoverBody } from './PopoverBody'
export { PopoverBoundsProvider, usePopoverBounds } from './popoverBounds'
export { PressAwayOverlay } from './PressAwayOverlay'
export { ReadyButton } from './ReadyButton'
export { type MenuOption, type MenuSection, type MultiSelectSection, SectionedDropdown, type SingleSelectSection } from './SectionedDropdown'
export { SharedActionBand } from './SharedActionBand'
export { getStaggeredWordDuration, StaggeredWord, type StaggeredWordProps } from './StaggeredWord'
export { StatRow } from './StatRow'
export { StatSection } from './StatSection'
// TriggerGauge itself (the raw Skia-based component) is deliberately NOT exported here, even
// though a native-only consumer could safely skip TriggerGaugeHost's lazy indirection. A
// value re-export forces the bundler to fold TriggerGauge.tsx's own `Skia` import into a chunk
// that this entry point imports eagerly at the top level - since that chunk is then shared with
// TriggerGaugeHost's own dynamic import too, it defeats TriggerGaugeHost's deferred loading for
// every consumer, on every platform, not just the ones reaching for the raw component.
// TriggerGaugeHost is the only supported way to render this.
export type { TriggerGaugeProps } from './TriggerGauge'
export { default as TriggerGaugeHost } from './TriggerGaugeHost'
export { type AlignResult, type PlacementOptions, type PopoverAlign, type PopoverSide, type PopoverVerticalAlign, useAutoAlign, type ViewInstance } from './useAutoAlign'
export { type PopoverHost, usePopoverHost } from './usePopoverHost'
export { type QuitConfirmation, useQuitConfirmation } from './useQuitConfirmation'
export { useZoneClampedAlign } from './useZoneClampedAlign'
export { useFrostedWells, WellBackground } from './WellBackground'
export { useWellColors, WELL_SHADOW, type WellColors } from './wellSurface'
