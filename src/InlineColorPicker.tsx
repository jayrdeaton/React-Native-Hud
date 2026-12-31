import { defaultColors, getContrastColor, SeedColor } from '@rific/auto-paper'
import { clamp } from '@rific/core'
import { TouchableRipple } from '@rific/feedback-press'
import { type ReactNode, type RefObject } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Icon, Text } from 'react-native-paper'

import { MONO_FONT } from './fonts'
import { MenuSurfaceFrame, useMenuLook } from './MenuSurface'
import { PopoverBody } from './PopoverBody'
import { AlignResult, useAutoAlign, type ViewInstance } from './useAutoAlign'
import { PopoverHost } from './usePopoverHost'

// Presence check, not a full-string "is this exactly one emoji" validation - this only decides a
// font-size ratio for the trigger's own `tag`, so it doesn't need that precision, just "does this
// tag contain a pictograph at all."
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u

const DEFAULT_SIZE = 48
const SWATCH_SIZE = 28
// The selected swatch's white ring, drawn inside its SWATCH_SIZE.
const SWATCH_RING_WIDTH = 2
const SWATCHES_PADDING = 8
const SWATCHES_GAP = 6
const SWATCHES_BORDER_WIDTH = 2
// Clamped to exactly 4 or 5, not a wider 3-6 range - `defaultColors` (this component's own default
// `swatches`, and what every consumer actually ends up passing) is exactly 20 colors, so 4 or 5
// columns are the only counts that fill every row completely (4x5 or 5x4) instead of leaving a
// ragged, off-center last row. A caller passing a custom, non-20-length `swatches` list still gets
// a reasonable grid either way - just not guaranteed to be a full rectangle.
const MIN_COLUMNS = 4
const MAX_COLUMNS = 5
// How much screen width the grid leaves alone on either side when computing how many columns fit -
// this trigger can sit anywhere (including flush against a player's own screen edge in split-screen
// mode), so the budget is against the whole window, not this trigger's own local space.
const SCREEN_MARGIN = 40

function widthForColumns(columns: number) {
  return SWATCHES_BORDER_WIDTH * 2 + SWATCHES_PADDING * 2 + SWATCH_SIZE * columns + SWATCHES_GAP * (columns - 1)
}

// Exported so a caller that needs to independently compute this popover's own content size - to
// feed useZoneClampedAlign's contentWidth/contentHeight params with, ahead of producing a
// colorAlignOverride for a picker living inside a @tastic/split-screen zone - can match this
// component's real rendered size exactly, rather than re-deriving or hardcoding its internal
// column/row math. Same job as LabeledDropdown's own getLabeledDropdownContentHeight, but this
// picker's size also depends on window width (via the auto-column clamp below), so windowWidth is
// a required parameter here rather than an ambient useWindowDimensions() read - a caller computing
// this ahead of render (to decide alignment before the picker itself has even mounted) has no
// component instance to read that hook from, so it has to pass the value in instead. The component
// below calls this same function with its own live useWindowDimensions() read, so there is exactly
// one place this formula lives.
export function getInlineColorPickerContentSize(swatchCount: number, windowWidth: number, columns?: number): { width: number; height: number } {
  const autoColumns = clamp(Math.floor((windowWidth - 2 * SCREEN_MARGIN + SWATCHES_GAP) / (SWATCH_SIZE + SWATCHES_GAP)), MIN_COLUMNS, MAX_COLUMNS)
  const resolvedColumns = columns ?? autoColumns
  const width = widthForColumns(resolvedColumns)
  const rows = Math.ceil(swatchCount / resolvedColumns)
  const height = SWATCHES_BORDER_WIDTH * 2 + SWATCHES_PADDING * 2 + SWATCH_SIZE * rows + SWATCHES_GAP * (rows - 1)
  return { width, height }
}

// Where a `renderSwatch` drawing goes: the trigger (the color in effect, with its tag or icon on
// it) or a swatch in the popover's grid.
export type InlineColorPickerSwatchPlace = 'trigger' | 'swatch'

// Draws one color's swatch in place of its flat fill: a circle `size` across. `color` is the drawn
// color (after `previewValue`) and stays the primary one: the tag, icon, check, X or swap icon on
// top takes its contrast from it. Returning null or undefined keeps that swatch's flat fill.
export type InlineColorPickerSwatchRenderer = (color: string, size: number, place: InlineColorPickerSwatchPlace) => ReactNode

interface Props {
  id: string
  host: PopoverHost
  value: string
  onChange: (hex: string) => void
  // Transforms only what's *rendered* - trigger fill, swatch fill, and the contrast/caret/border
  // colors derived from them - leaving `value`/`swatch.value` themselves untouched for `selected`/
  // `taken` matching and for what onChange actually commits. For a host whose own theme mutes or
  // tints a raw seed color before it's actually used elsewhere (e.g. blending it toward a base
  // palette for a card-back tint), so the picker can preview that real result per-swatch instead of
  // the too-vibrant seed hue, without changing what gets stored.
  previewValue?: (hex: string) => string
  swatches?: SeedColor[]
  // The other player's current color, if any - stays visible in the grid (so the full palette
  // reads consistently for both players) but renders disabled with an X, rather than being
  // silently removed from the list. Unless allowSwapTaken is set - see that prop.
  takenValue?: string
  takenValues?: readonly string[]
  // Lets a tap on the taken swatch swap the two colors (this picker takes it, the other slot takes
  // this picker's old color) instead of being disabled - useful when the "other" slot is CPU-
  // controlled, not a second real person's choice to step on. Leave unset when the other slot is a
  // human player: swapping their color out from under them without their input isn't the same
  // tradeoff.
  allowSwapTaken?: boolean
  dark: boolean
  // Forces a specific horizontal alignment instead of letting whichever placement result applies
  // (see alignOverride below) decide.
  align?: 'left' | 'right' | 'center'
  // Substitutes this package's own plain useAutoAlign-based placement wholesale (align,
  // verticalAlign, maxHeight, measured, triggerRef) with a caller-supplied one - e.g.
  // useZoneClampedAlign's result, for a picker living inside a @tastic/split-screen zone, where the
  // plain window-relative decision can pick a direction that overflows into the shared row instead
  // of the zone's own boundary. Same shape LabeledDropdown's/SectionedDropdown's own alignOverride
  // takes; omit for the ordinary case (a popover with nothing but the screen edge to avoid).
  alignOverride?: AlignResult
  // What a screen reader calls the trigger, before the name of the color in effect ("Color: Red", or "Color"
  // alone for a color that isn't one of `swatches`), and the open grid. Defaults to 'Color': say whose it is
  // where there's more than one ('Player 1 color'). Each swatch is read by its own label.
  accessibilityLabel?: string
  // Trigger glyph - defaults to a plain palette. Pass a distinct icon per slot (e.g. a face for a
  // human, a robot for CPU) to convey identity through the icon itself. Overridden by `tag` below
  // when present.
  icon?: string
  // A short identity mark (an initial, an emoji, a couple of characters) shown as text on the
  // trigger instead of `icon` - e.g. a saved player profile's own tag. Falls back to `icon` when
  // empty/omitted, same as a seat with no such identity selected.
  tag?: string
  // Same convention as SectionedDropdown/ReadyButton's identical prop - defaults to this package's
  // own MONO_FONT rather than inheriting whatever font the host app's theme happens to be using,
  // so this trigger's tag reads consistently with the rest of this package's own chrome text.
  labelFontFamily?: string
  // Whether picking a swatch closes the popover. Defaults to true - a color pick is a single,
  // complete choice the same way a single-select dropdown row is (see SectionedDropdown's identical
  // prop), so press-away isn't the only way out, but doesn't have to be either.
  autoDismiss?: boolean
  // Overrides the auto-computed column count (see MIN_COLUMNS/MAX_COLUMNS/SCREEN_MARGIN above).
  columns?: number
  // Trigger circle's diameter - defaults to DEFAULT_SIZE. Overridable so a caller sharing a row
  // with other fixed-size elements can line this trigger up with them instead of standing out at a
  // mismatched size.
  size?: number
  // Draws the trigger and each grid swatch in place of the flat fill (a host's three-color pie, say),
  // behind its tag, icon or mark and clipped to the circle; the selected swatch's drawing sits
  // inside its ring. Omit for flat swatches, as before.
  renderSwatch?: InlineColorPickerSwatchRenderer
  // A View the popover can't leave (see useAutoAlign's `bounds`): the scroll view this picker sits
  // in, which clips the popover at its edges. Ignored when `alignOverride` places the popover.
  bounds?: RefObject<ViewInstance | null>
}

// A renderSwatch drawing: at the swatch's top left (inside any border), behind the mark drawn after
// it, and clipped to the circle so a square drawing still reads round.
function SwatchDrawing({ size, children }: { size: number; children: ReactNode }) {
  return <View style={[styles.drawing, { borderRadius: size / 2, height: size, width: size }]}>{children}</View>
}

// Renders inline rather than as a full-screen modal, scoped to its own panel - a modal color
// picker would block the whole screen for one player while another can't touch their own panel at
// the same time, which defeats the point of a split-screen lobby.
export function InlineColorPicker({ id, host, value, onChange, previewValue, swatches = defaultColors, takenValue, takenValues, allowSwapTaken, dark, align: forcedAlign, alignOverride, accessibilityLabel = 'Color', icon = 'palette', tag, labelFontFamily = MONO_FONT, autoDismiss = true, columns, size = DEFAULT_SIZE, renderSwatch, bounds }: Props) {
  const { width: windowWidth } = useWindowDimensions()
  const { width: gridWidth, height: gridHeight } = getInlineColorPickerContentSize(swatches.length, windowWidth, columns)
  const displayFor = previewValue ?? ((hex: string) => hex)
  const displayValue = displayFor(value)
  const { boxStyle, caret, edgeWidth } = useMenuLook({ color: displayValue, dark, borderWidth: SWATCHES_BORDER_WIDTH })
  // The grid fits its box to the point, so a game's own surface with a wider edge than the border makes the box bigger.
  const edgeRoom = 2 * (edgeWidth - SWATCHES_BORDER_WIDTH)
  const swatchesWidth = gridWidth + edgeRoom

  const open = host.openId === id
  // Always called, even when alignOverride is supplied and this result goes unused - hooks can't be
  // called conditionally. See LabeledDropdown's identical comment for the same tradeoff.
  const auto = useAutoAlign(open, swatchesWidth, gridHeight + edgeRoom, bounds)
  const placement = alignOverride ?? auto
  const { maxHeight, measured, triggerRef, verticalAlign } = placement
  const align = forcedAlign ?? placement.align
  // Slid only where the placement chose the alignment it's slid from.
  const shift = forcedAlign ? undefined : placement.shift
  const contrastColor = getContrastColor(displayValue)
  // An emoji glyph reads visually smaller than a bold letter at the same fontSize (the system emoji
  // font leaves more of its own em-box empty), so a plain-text ratio that looks right for an initial
  // still looks small for an emoji tag at the identical size - this bumps emoji up to the icon's own
  // ratio instead, since a single emoji is closer in visual weight to an icon glyph than to text.
  const tagFontSize = size * (tag && EMOJI_PATTERN.test(tag) ? 0.6 : 0.4)
  const triggerDrawing = renderSwatch?.(displayValue, size, 'trigger') ?? null
  const colorName = swatches.find((swatch) => swatch.value.toLowerCase() === value.toLowerCase())?.label

  return (
    <View style={[styles.anchor, open && styles.anchorOpen]}>
      <TouchableRipple onPress={() => host.toggle(id)} borderless style={[styles.trigger, triggerDrawing === null && { backgroundColor: displayValue }, { borderRadius: size / 2, height: size, width: size }]} accessibilityRole='button' accessibilityLabel={colorName ? `${accessibilityLabel}: ${colorName}` : accessibilityLabel} aria-expanded={open}>
        <View ref={triggerRef} collapsable={false} style={styles.triggerMeasure}>
          {triggerDrawing !== null && <SwatchDrawing size={size}>{triggerDrawing}</SwatchDrawing>}
          {/* Sized as a fraction of the trigger's own diameter rather than a fixed pixel size, so
          the glyph still reads as a deliberate part of the circle instead of shrinking toward its
          center on a larger trigger. */}
          {tag ? (
            <Text style={[styles.tagLabel, { color: contrastColor, fontFamily: labelFontFamily, fontSize: tagFontSize }]} numberOfLines={1} adjustsFontSizeToFit>
              {tag}
            </Text>
          ) : (
            <Icon source={icon} size={size * 0.6} color={contrastColor} />
          )}
        </View>
      </TouchableRipple>

      {/* Gated on `measured`, not just `open` - see useAutoAlign's own comment and
      SectionedDropdown's identical fix: without it, the popover mounts for one frame at a stale or
      guessed alignment and visibly jumps once this open's own measurement lands. */}
      <PopoverBody visible={open && measured} align={align} verticalAlign={verticalAlign} shift={shift} {...caret} triggerSize={size}>
        {/* Border matches this trigger's own current color (not a neutral gray) - two triggers can
        sit close together, so the popover needs a clear visual tie back to which one opened it,
        not just its screen position. maxHeight (see useAutoAlign) only actually clamps on a screen
        short enough that the full grid can't fit above or below the trigger either way - a short
        landscape screen with the trigger row near the top, same case SectionedDropdown's own
        ScrollView exists for. */}
        <MenuSurfaceFrame color={displayValue} dark={dark}>
          <ScrollView style={[styles.swatches, boxStyle, { width: swatchesWidth, maxHeight }]} contentContainerStyle={styles.swatchesContent} showsVerticalScrollIndicator={false} accessibilityRole='radiogroup' accessibilityLabel={accessibilityLabel}>
            {swatches.map((swatch) => {
              const selected = swatch.value.toLowerCase() === value.toLowerCase()
              const swatchColor = swatch.value.toLowerCase()
              const taken = !selected && (takenValue?.toLowerCase() === swatchColor || takenValues?.some((color) => color.toLowerCase() === swatchColor))
              const swappable = taken && allowSwapTaken
              const swatchDisplay = displayFor(swatch.value)
              const contrast = getContrastColor(swatchDisplay)
              const drawnSize = selected ? SWATCH_SIZE - 2 * SWATCH_RING_WIDTH : SWATCH_SIZE
              const drawing = renderSwatch?.(swatchDisplay, drawnSize, 'swatch') ?? null
              const mark = selected ? <Icon source='check' size={16} color={contrast} /> : swappable ? <Icon source='swap-horizontal' size={16} color={contrast} /> : taken ? <Icon source='close' size={16} color={contrast} /> : <View />
              return (
                <TouchableRipple
                  key={swatch.value}
                  disabled={taken && !swappable}
                  onPress={() => {
                    onChange(swatch.value)
                    if (autoDismiss) host.close()
                  }}
                  borderless
                  style={[styles.swatch, drawing === null && { backgroundColor: swatchDisplay }, selected && styles.swatchSelected, taken && !swappable && styles.swatchTaken]}
                  accessibilityRole='radio'
                  accessibilityLabel={swappable ? `${swatch.label}, swap` : taken ? `${swatch.label}, taken` : swatch.label}
                  aria-checked={selected}
                >
                  {/* TouchableRipple takes one child, so a drawing and its mark share a face that fills
                  the circle inside the ring. */}
                  {drawing !== null ? (
                    <View style={styles.swatchFace}>
                      <SwatchDrawing size={drawnSize}>{drawing}</SwatchDrawing>
                      {mark}
                    </View>
                  ) : (
                    mark
                  )}
                </TouchableRipple>
              )
            })}
          </ScrollView>
        </MenuSurfaceFrame>
      </PopoverBody>
    </View>
  )
}

const styles = StyleSheet.create({
  anchor: {
    position: 'relative'
  },
  // See SectionedDropdown's identical comment - React Native Web gives every position:'relative' view
  // its own stacking context, so the elevation has to live on the anchor itself, not just the
  // popover content nested inside it, to correctly paint above this anchor's own later siblings.
  anchorOpen: {
    zIndex: 100
  },
  // A renderSwatch drawing (see SwatchDrawing).
  drawing: {
    left: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    top: 0
  },
  swatch: {
    alignItems: 'center',
    borderRadius: SWATCH_SIZE / 2,
    height: SWATCH_SIZE,
    justifyContent: 'center',
    width: SWATCH_SIZE
  },
  // A drawn swatch (see SwatchDrawing) and its mark: the whole circle inside the selected one's ring.
  swatchFace: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0
  },
  swatchSelected: {
    borderColor: '#ffffff',
    borderWidth: SWATCH_RING_WIDTH
  },
  swatchTaken: {
    opacity: 0.35
  },
  swatches: {
    borderRadius: 12,
    borderWidth: SWATCHES_BORDER_WIDTH,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8
    // width is set inline above - border-box sizing means it has to include the border too
    // (2*SWATCHES_BORDER_WIDTH), not just padding+content, or exactly enough room goes missing that
    // the last column silently wraps to a new row. Anything wider than the exact sum just shows as
    // dead space on the right edge of each row instead.
  },
  // Separate from `swatches` itself - see SectionedDropdown's identical menu/menuContent split.
  // The scroll frame's own bounds (including maxHeight) live on the ScrollView; the actual grid
  // wrapping belongs to its contentContainerStyle, which sizes to the unclamped content instead.
  swatchesContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SWATCHES_GAP,
    padding: SWATCHES_PADDING
  },
  tagLabel: {
    fontWeight: '700',
    letterSpacing: 0.5
  },
  // borderRadius/height/width come from the `size` prop instead (see render-site override) - no
  // fixed default here, since this style object is shared by every caller regardless of size.
  trigger: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center'
  },
  // Wraps just the icon/tag, inside the TouchableRipple, purely so useAutoAlign has a plain View
  // to attach its measurement ref to - TouchableRipple itself doesn't forward a ref to a
  // measurable native node. Padded horizontally so a multi-character tag doesn't butt right up
  // against the trigger's own circular edge (an icon alone doesn't need it, but this style is
  // shared by both).
  triggerMeasure: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 4,
    width: '100%'
  }
})
