import { getBlendedColor, getColorRoles, useAutoPaperTheme } from '@rific/auto-paper'
import { SettingIcon, useLettering } from '@rific/dialogs'
import { IconButton, TouchableRipple } from '@rific/feedback-press'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { useState } from 'react'
import { type LayoutChangeEvent, type StyleProp, StyleSheet, TextStyle, View } from 'react-native'
import { Icon, Text } from 'react-native-paper'

import { useDialFace } from './DialFace'
import { DIAL_ICON_SIZE, DIAL_LABEL_GAP, DIAL_SIZE } from './dialMetrics'
import { MONO_FONT } from './fonts'
import type { MenuOption } from './menuOption'
import { type MenuLook as MenuBox, MenuSurfaceFrame, useMenuLook as useMenuBox } from './MenuSurface'
import { useOptionsCompact } from './OptionGroup'
import { PopoverBody } from './PopoverBody'
import TriggerGaugeHost from './TriggerGaugeHost'
import type { AlignResult } from './useAutoAlign'
import { PopoverHost } from './usePopoverHost'
import { useZoneClampedAlign } from './useZoneClampedAlign'

const MENU_BORDER_WIDTH = 1
// Matches triggerBox's own height/width below - passed to PopoverBody so its caret can point at
// this trigger's actual center, not the (usually wider) menu's midpoint. dialMetrics' DIAL_SIZE, exported.
const TRIGGER_SIZE = DIAL_SIZE
// The menu's width, and what useAutoAlign is told it is. One definite width, never a least and a most: with
// those the frame settled at its least (200) while a long description laid its rows out 213.5 wide, so the
// menu scrolled sideways (Jay, 2026-11-30: never), its rows' right ends past the frame's.
const MENU_WIDTH = 200
const MENU_ITEM_ICON_SIZE = 18
// Tuned by eye: wide enough that a short one-word-ish label stays on one line, narrow enough that a
// sentence-length description reliably wraps onto a second line instead.
const MENU_ITEM_LABEL_MAX_WIDTH = 150
// Estimated per-row heights - approximate (item's own padding + a labelLarge line, give or take font
// metrics). The menu is placed by its measured height (see SectionedDropdown); the estimate only
// says when that measurement is stale, since it changes with the rows, titles and footers.
const MENU_ITEM_HEIGHT = 40
const MENU_ITEM_HEIGHT_WITH_DESCRIPTION = 58
const MENU_DIVIDER_HEIGHT = 9
const MENU_VERTICAL_PADDING = 12
// The title's line (labelMedium) and its padding, for the same estimate.
const MENU_TITLE_HEIGHT = 26
const DEFAULT_ALL_CLEAR = { all: 'All', clear: 'Clear' }
// A list row (the form with room: one person's loadout): its chevron's size, its least height (the
// Settings sheet's badge and padding), and the chevron's end the menu hangs from, a trigger's width so
// the caret points at it.
const ROW_CHEVRON_SIZE = 22
const ROW_MIN_HEIGHT = 56
const ROW_ANCHOR_WIDTH = 44

// In a module of its own (menuOption.ts) so `@tastic/hud/lobby` can export the type without
// reaching this file, which imports TriggerGaugeHost and so Skia.
export type { MenuOption } from './menuOption'

// Exactly one of these can be true at a time - radio-style. Tapping a row selects it; whether that
// also closes the popover is controlled by the dropdown's own `autoDismiss` prop.
export interface SingleSelectSection<T extends string | number> {
  kind: 'single'
  id: string
  options: MenuOption<T>[]
  value: T
  onChange: (value: T) => void
  // Another seat's currently-selected value in this section, if any - stays in `options` (so the
  // trigger gauge below keeps indexing into the one list every seat shares, instead of each seat's
  // gauge landing wherever its own filtered-down list happens to put the remaining values) but
  // renders disabled and dimmed, unselectable. Same "shown, not removed" treatment as
  // InlineColorPicker's own takenValue, for the same reason.
  takenValue?: T
  takenValues?: readonly T[]
  // A heading over this section's rows, in the menu title's style, for a section the menu's own title
  // doesn't name (Box Hockey's Match rules: TIP-OFF over its tip-offs, under the divider). Optional.
  // In the list form a titled section after the first is named in its row's caption by it (rowCaption).
  title?: string
}

// Any number of these can be true at once - checkbox-style. Tapping a row toggles just that one and
// never closes the popover on its own (unlike a single-select row, picking one of several things
// isn't "done" the way picking the one value in a single-select is).
export interface MultiSelectSection<T extends string | number> {
  kind: 'multi'
  id: string
  options: MenuOption<T>[]
  value: T[]
  onChange: (value: T[]) => void
  // Renders an alternating All/Clear bulk-toggle button beneath this section's rows - label reflects
  // what tapping it would do next (every option already selected -> "Clear"; anything else -> "All").
  allClear?: boolean
  // A heading over this section's rows, as SingleSelectSection's. Optional.
  title?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MenuSection = SingleSelectSection<any> | MultiSelectSection<any>

interface Props {
  id: string
  host: PopoverHost
  // Static fallback trigger icon - used whenever there isn't a single unambiguous "selected option"
  // to show instead (see the trigger-icon logic below), and always with `staticIcon`.
  icon: string
  // Names the setting. A screen reader hears it with the pick after it ("Board size: Medium"), on the dial and
  // the list row alike.
  accessibilityLabel: string
  // The heading at the top of the open menu, naming what it picks (Jay, 2026-11-25: a row of round
  // triggers says nothing once one is open, least of all two size pickers whose options share the
  // same icons). Small bold capitals in the rows' muted color and font, with the game's label
  // lettering (LetteringProvider's `label`) laid over them, like StatSection's headings. Defaults to
  // `accessibilityLabel`, which every trigger already names its setting with; `null` leaves it off.
  // A section can have a heading of its own too (its `title`), drawn under the divider above it.
  title?: string | null
  // Keeps `icon` on the trigger even where a single single-select section would show its selected
  // option's icon instead. For a setting whose options' icons another trigger in the row also uses
  // (Air Hockey's puck size and paddle size, both small/medium/large circles), so the closed trigger
  // still says which setting it is. The gauge ring keeps showing the value.
  staticIcon?: boolean
  sections: MenuSection[]
  accentColor: string
  mutedColor: string
  // Foreground for a selected row's icon/text, painted on top of accentColor's own fill - accentColor
  // isn't guaranteed to be a fixed brand tone (a consumer may derive it from a user-chosen color), so
  // a hardcoded black or a guessed contrast color both risk landing unreadable against it. Omit to
  // derive one automatically (getColorRoles' onColor) from accentColor against this popover's own
  // background - pass a real design-system "on" color explicitly instead when you have one.
  onAccentColor?: string
  dark: boolean
  // Forces a specific horizontal alignment instead of letting whichever placement result applies
  // (see alignOverride below) decide. Only pass this to force a specific side regardless of where
  // the trigger actually sits.
  align?: 'left' | 'right' | 'center'
  // Substitutes this package's own plain useAutoAlign-based placement wholesale (align,
  // verticalAlign, maxHeight, measured, triggerRef) with a caller-supplied one - e.g.
  // useZoneClampedAlign's result, for a dropdown living inside a @tastic/split-screen zone, where
  // the plain window-relative decision can pick a direction that overflows into the shared row
  // instead of the zone's own boundary. Same shape LabeledDropdown's own alignOverride takes; omit
  // for the ordinary case (a popover with nothing but the screen edge to avoid).
  alignOverride?: AlignResult
  // Whether picking a value in a *single-select* section closes the popover. Defaults to true
  // (the old, pre-press-away default: pick one thing, you're done). Multi-select rows never
  // auto-close regardless of this - see MultiSelectSection's own comment. Worth setting false for a
  // dropdown with multiple sections, where picking one value while another's still being decided
  // shouldn't snap the whole thing shut; press-away (or the trigger itself) closes it instead.
  autoDismiss?: boolean
  // A setting that doesn't apply just now, kept in its place but dimmed and not opening: the rows around it stay where
  // they are as it comes and goes (AtlasTastic's Region row, on a map with no regions; Jay, 2026-12-18: "I don't like
  // ui snapping in and out"). Its row or dial still shows its pick.
  disabled?: boolean
  // Defaults to the system monospace font - pass your own game's registered font to match its UI.
  labelFontFamily?: string
  allClearLabels?: { all: string; clear: string }
  // Its form: a dial (true) or a full-width row (false; see SectionRows). Defaults to the enclosing OptionGroup's, and
  // a dial outside one. `align` and `alignOverride` place only the dial's menu; a row places its own.
  compact?: boolean
}

// Single popover shell that can hold any mix of single-select ("pick one") and multi-select ("pick
// some") sections, divided by rules. A plain single-value picker (grid size, speed, CPU difficulty,
// control scheme, ...) is just this with one 'single' section; a multi-select toggle list (which
// powerups are enabled, say) is just this with one 'multi' section (optionally with allClear); a
// combined menu (e.g. spawn frequency + which types, in one menu) is just two sections in the same
// array.
//
// One description, drawn two ways (Jay, 2026-12-05: with one person a loadout's settings get "more
// screen, titles and captions", and 2 Player face to face keeps the compact dials). As a dial
// (`compact`, the default) it's a round trigger whose menu holds every section. As a list it's a
// full-width row: the dial's face, its name, a caption, the pick and a chevron, opening the dial's own
// menu (see SectionRows); a dial of a single on/off option (a 'multi' section of one, like Air Hockey's
// Rink) is a toggle row instead, with no menu. The
// form comes from the enclosing OptionGroup, or `compact`. So a game writes its settings once and
// can't let the two forms drift apart.
export function SectionedDropdown({ compact, title, accessibilityLabel, ...rest }: Props) {
  const groupCompact = useOptionsCompact()
  const resolvedTitle = title === undefined ? accessibilityLabel : title
  const props = { ...rest, accessibilityLabel, title: resolvedTitle }
  return (compact ?? groupCompact) ? <Dial {...props} /> : <SectionRows {...props} />
}

type ResolvedProps = Omit<Props, 'compact' | 'title'> & { title: string | null }

// The colors and type every menu and row of one dropdown share.
interface MenuLook {
  // The menu's box and caret: the game's own surface, or black or white with a border (MenuSurface).
  box: MenuBox
  dividerColor: string
  // The menu's unpicked rows and its titles: the game's surface's own, or mutedColor.
  menuMuted: string
  // The trigger's icon, and a multi-select one's while anything in it is on.
  fg: string
  iconOnColor: string
  dark: boolean
  accentColor: string
  onAccentColor: string
  mutedColor: string
  labelFontFamily: string
  lettering?: StyleProp<TextStyle>
  allClearLabels: { all: string; clear: string }
}

function useMenuLook({ dark, accentColor, mutedColor, onAccentColor, labelFontFamily, allClearLabels = DEFAULT_ALL_CLEAR }: Pick<Props, 'dark' | 'accentColor' | 'mutedColor' | 'onAccentColor' | 'labelFontFamily' | 'allClearLabels'>): MenuLook {
  // mutedColor is translucent (fine for the icon/text tints below, each a single paint), but the
  // caret is deliberately drawn overlapping the box's own top border (PopoverBody's CARET_DIP,
  // needed to avoid a subpixel seam between the two separately-drawn edges) - with a translucent
  // color that overlap double-blends into a visibly lighter patch, unlike every other (opaque-
  // bordered) popover in the app. Flattened once against this menu's own solid background so the
  // box border and caret ring paint identically instead of compounding.
  const borderColor = getBlendedColor(mutedColor, dark ? '#000000' : '#FFFFFF', 0.5)
  const box = useMenuBox({ color: borderColor, dark, borderWidth: MENU_BORDER_WIDTH })
  const menuMuted = box.muted ?? mutedColor
  const resolvedOnAccentColor = onAccentColor ?? getColorRoles(accentColor, box.background).onColor
  // A bold, always-legible foreground - the trigger icon's job is category identity ("this is grid
  // size"), not state, so it stays as bold as any other icon on screen (a back arrow, a settings
  // gear) instead of dimmed. State lives entirely in TriggerGaugeHost's ring around it. On a game's own
  // dial it's the color that dial gives it.
  const faceColor = useDialFace()?.iconColor
  const fg = faceColor ?? (dark ? '#FFFFFF' : '#000000')
  const { label: lettering } = useLettering()
  return { accentColor, allClearLabels, box, dark, dividerColor: getBlendedColor(menuMuted, box.background, 0.5), fg, iconOnColor: faceColor ?? accentColor, labelFontFamily: labelFontFamily ?? box.fontFamily ?? MONO_FONT, lettering, menuMuted, mutedColor, onAccentColor: resolvedOnAccentColor }
}

// Every row, plus a divider between sections, plus a footer row for whichever multi-select sections
// show one - see MENU_ITEM_HEIGHT's own comment.
function estimateMenuHeight(title: string | null, sections: MenuSection[]): number {
  return (
    MENU_VERTICAL_PADDING +
    (title ? MENU_TITLE_HEIGHT : 0) +
    sections.reduce((sum, section, sectionIndex) => {
      const rows = section.options.reduce((rowSum, option) => rowSum + (option.description ? MENU_ITEM_HEIGHT_WITH_DESCRIPTION : MENU_ITEM_HEIGHT), 0)
      const footer = section.kind === 'multi' && section.allClear ? MENU_ITEM_HEIGHT : 0
      const divider = sectionIndex > 0 ? MENU_DIVIDER_HEIGHT : 0
      const heading = section.title ? MENU_TITLE_HEIGHT : 0
      return sum + heading + rows + footer + divider
    }, 0)
  )
}

// Where one menu opens, and whether it's still being measured. The menu is placed by its real height,
// not the estimate: a description that wraps in a game's font (Disc Hockey's "Take as long as you
// like" in PuckTastic's monospace) makes a row taller than any estimate knows, and where a long menu
// opens (below, above, beside) turns on its height. The first time a menu opens it's laid out unseen
// and unclamped, its box's onLayout gives its height, and only then is it placed and shown (a frame or
// two later); the height is kept for every later open while the estimate stays the same, so those open
// at once. A new estimate (other rows, titles or footers) measures again.
//
// Placed zone-aware (a no-op outside a @tastic/split-screen zone), so a menu in a player's half stays
// in it and one in player 2's turned half opens the right way for them, and allowed beside its
// trigger: a menu too tall to fit above or below opens to the left or right of it instead (Jay,
// 2026-12-05, on Disc Hockey's Match rules: it ran up under the status bar). Inside a
// PopoverBoundsProvider (a scrolling list) it keeps inside that too. Always called, even when
// alignOverride is supplied and this result goes unused - hooks can't be called conditionally. See
// LabeledDropdown's identical comment for the same tradeoff.
function useMenu(open: boolean, title: string | null, sections: MenuSection[], alignOverride?: AlignResult) {
  const estimatedHeight = estimateMenuHeight(title, sections)
  const [natural, setNatural] = useState<{ key: number; height: number } | null>(null)
  const naturalHeight = natural?.key === estimatedHeight ? natural.height : null
  const measuring = open && naturalHeight === null
  const onMeasure = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout
    setNatural({ height, key: estimatedHeight })
  }
  const own = useZoneClampedAlign(open && naturalHeight !== null, MENU_WIDTH, naturalHeight ?? estimatedHeight, { beside: true })
  // The trigger's ref apart from where the menu opens, so the trigger takes the one and the menu the other.
  const { triggerRef, ...placement } = alignOverride ?? own
  return { measuring, onMeasure, placement, triggerRef }
}

interface MenuPopoverProps {
  open: boolean
  menu: Omit<ReturnType<typeof useMenu>, 'triggerRef'>
  align?: 'left' | 'right' | 'center'
  title: string | null
  // What a single-select section with no title of its own is called by a screen reader.
  name: string
  sections: MenuSection[]
  look: MenuLook
  triggerSize: number
  triggerHeight?: number
  // A single-select pick, after the section's own onChange.
  onPicked: () => void
}

// The open menu: its title over its sections' rows, in a scroller capped to the room where it opens.
function MenuPopover({ open, menu, align: forcedAlign, title, name, sections, look, triggerSize, triggerHeight, onPicked }: MenuPopoverProps) {
  const { measuring, onMeasure, placement } = menu
  const { maxHeight, measured, verticalAlign, side, sideOffset } = placement
  const align = forcedAlign ?? placement.align
  // Slid only where the placement chose the alignment it's slid from.
  const shift = forcedAlign ? undefined : placement.shift
  // Unclamped while it's measured, so its onLayout is its whole height.
  const heightStyle = { maxHeight: measuring ? undefined : maxHeight }
  const dividerStyle = { backgroundColor: look.dividerColor }
  return (
    // Hidden until it's measured (its own height, then its placement), not just unmounted until
    // `open` - see useAutoAlign's own comment. Without it, the popover would paint for one frame at
    // whatever placement the *previous* open (or the initial center/below guess) left behind, then
    // visibly jump once this open's own measurement lands - most noticeable near a screen edge, where
    // the guess is furthest from correct.
    <PopoverBody visible={open} hidden={measuring || !measured} align={align} verticalAlign={verticalAlign} side={side} sideOffset={sideOffset} shift={shift} {...look.box.caret} triggerSize={triggerSize} triggerHeight={triggerHeight}>
      {/* maxHeight is the room the placement found where the menu opens, inside the safe area. A
      menu that fits somewhere never reaches it; one taller than any room keeps its title and
      scrolls its rows (a short landscape screen, or a menu taller than the whole safe area). */}
      <MenuSurfaceFrame color={look.accentColor} dark={look.dark}>
        <View style={[styles.menu, look.box.boxStyle, heightStyle]} onLayout={measuring ? onMeasure : undefined}>
          {/* Over the rows, not among them, so a menu that has to scroll keeps saying what it picks. */}
          {title ? (
            <View style={styles.pinnedTitle}>
              <MenuTitle title={title} color={look.menuMuted} fontFamily={look.labelFontFamily} lettering={look.lettering} />
            </View>
          ) : null}
          <FadingScrollView style={styles.menuScroll} contentContainerStyle={[styles.menuContent, title ? styles.menuContentTitled : null]} showsVerticalScrollIndicator={false}>
            {sections.map((section, sectionIndex) => (
              // One set of radios per single-select section, so a menu of two reads as two choices. A multi-select
              // section's rows are checkboxes, which stand alone.
              <View key={section.id} {...(section.kind === 'single' && { accessibilityRole: 'radiogroup', accessibilityLabel: section.title ?? name })}>
                {/* Every section after the first gets a rule above it - the divider belongs to the
                boundary between sections, not to either section itself, so it's keyed off position
                rather than each section carrying its own "divider below me" flag. */}
                {sectionIndex > 0 && <View style={[styles.divider, dividerStyle]} />}
                {section.title ? <MenuTitle title={section.title} color={look.menuMuted} fontFamily={look.labelFontFamily} lettering={look.lettering} /> : null}

                {section.kind === 'single' ? (
                  <SingleSection
                    section={section}
                    accentColor={look.accentColor}
                    onAccentColor={look.onAccentColor}
                    mutedColor={look.menuMuted}
                    labelFontFamily={look.labelFontFamily}
                    onSelect={(value) => {
                      section.onChange(value)
                      onPicked()
                    }}
                  />
                ) : (
                  <MultiSection section={section} accentColor={look.accentColor} onAccentColor={look.onAccentColor} mutedColor={look.menuMuted} labelFontFamily={look.labelFontFamily} allClearLabels={look.allClearLabels} />
                )}
              </View>
            ))}
          </FadingScrollView>
        </View>
      </MenuSurfaceFrame>
    </PopoverBody>
  )
}

// The compact form: a round trigger with a gauge ring, its menu holding every section.
function Dial({ id, host, icon, accessibilityLabel, title, staticIcon = false, sections, align, alignOverride, autoDismiss = true, disabled = false, ...lookProps }: ResolvedProps) {
  const look = useMenuLook(lookProps)
  const open = host.openId === id
  const { triggerRef, ...menu } = useMenu(open, title, sections, alignOverride)
  const trigger = triggerFace(sections, icon, staticIcon, look)

  return (
    <View style={[styles.anchor, open && styles.anchorOpen, disabled && styles.disabled]}>
      <View ref={triggerRef} collapsable={false} style={styles.triggerBox}>
        <TriggerGaugeHost segments={trigger.segments} litIndices={trigger.lit} size={TRIGGER_SIZE} accentColor={look.accentColor} mutedColor={look.mutedColor} />
        <IconButton icon={trigger.icon} iconColor={trigger.iconColor} size={trigger.iconSize} accessibilityLabel={triggerLabel(accessibilityLabel, sections, look.allClearLabels)} aria-expanded={open} disabled={disabled} onPress={() => host.toggle(id)} />
      </View>
      <MenuPopover open={open} menu={menu} align={align} title={title} name={accessibilityLabel} sections={sections} look={look} triggerSize={TRIGGER_SIZE} onPicked={() => autoDismiss && host.close()} />
    </View>
  )
}

// What a dial's trigger shows for its sections: its icon, and the gauge ring around it. A list row shows
// the same for its one section, so a row reads as that setting's dial.
function triggerFace(sections: MenuSection[], icon: string, staticIcon: boolean, look: MenuLook) {
  // Trigger reflects the selected option's own icon only when there's exactly one section and it's
  // single-select - any other shape (multi-select present, or more than one section) has no single
  // unambiguous "the" value to show, so it falls back to the static icon instead.
  const onlySection = sections.length === 1 ? sections[0] : null
  const selectedOption = onlySection?.kind === 'single' ? onlySection.options.find((o) => o.value === onlySection.value) : undefined
  const hasMultiSection = sections.some((s) => s.kind === 'multi')
  const anyMultiSelected = sections.some((s) => s.kind === 'multi' && s.value.length > 0)

  // Unlike the trigger-icon override above (which only makes sense for a single unambiguous "the"
  // value), the gauge ring has no such restriction - it just needs a position per option and which
  // ones are lit, so it flattens every section's options into one combined ring instead of only
  // rendering when there's exactly one section. A two-section dropdown (say, board variant + a
  // rink toggle riding along as its own single-item multi-select) reads as one ring where the first
  // N dashes are the single-select's tiers and the last dash is the toggle, each section's own
  // selection state lighting independently within its own slice.
  const segments = sections.reduce((sum, section) => sum + section.options.length, 0)
  const lit: number[] = []
  let offset = 0
  for (const section of sections) {
    if (section.kind === 'single') {
      const index = section.options.findIndex((o) => o.value === section.value)
      if (index >= 0) lit.push(offset + index)
    } else {
      section.options.forEach((o, i) => {
        if (section.value.includes(o.value)) lit.push(offset + i)
      })
    }
    offset += section.options.length
  }

  return {
    icon: staticIcon ? icon : (selectedOption?.icon ?? icon),
    iconSize: staticIcon ? DIAL_ICON_SIZE : (selectedOption?.iconSize ?? DIAL_ICON_SIZE),
    // A single-select trigger always has exactly one active value, so there's no "off" state for its
    // icon to distinguish - plain fg, unconditionally. A multi-select one (powerups, say) genuinely
    // can be fully off (nothing enabled), which is different information than *which* ones are on
    // (the gauge ring's job) - worth a real on/off read on the icon itself, especially once a section
    // like this gains a combined off/few/many dimension alongside its checkboxes.
    iconColor: hasMultiSection ? (anyMultiSelected ? look.iconOnColor : look.fg) : look.fg,
    segments,
    lit
  }
}

// One on/off option: a section the list form draws as a toggle row.
const isToggle = (section: MenuSection): section is MultiSelectSection<string | number> => section.kind === 'multi' && section.options.length === 1

// The list form: the dial unfolded into a full-width row, under the enclosing OptionGroup's list, its
// name over its caption in the theme's font as the Settings sheet sets its rows, the whole row the
// control. It leads with the dial's own face (its gauge, the pick's icon) and opens the dial's own menu,
// so the one-person list teaches the dials 2 Player compacts to (Jay, 2026-12-05: "making them
// speedometers would be good, cause then it would ease people in to the speedometer only view"). One
// row per dial, never split by section: "The whole point is to make the next screen more intuitive.
// Breaking them up confuses that issue" (Jay, the same day, of Box Hockey's Board with its Rink and its
// Match rules). A dial of a single on/off option is the Settings sheet's toggle row (Keep Awake's).
function SectionRows({ id, host, icon, accessibilityLabel, title, staticIcon = false, sections, autoDismiss = true, disabled = false, ...lookProps }: ResolvedProps) {
  const look = useMenuLook(lookProps)
  const [first] = sections
  if (sections.length === 1 && isToggle(first)) return <ToggleRow section={first} icon={icon} />
  return <SectionRow id={id} host={host} name={title ?? accessibilityLabel} icon={icon} staticIcon={staticIcon} sections={sections} autoDismiss={autoDismiss} disabled={disabled} look={look} />
}

// A dial's row: tapping it opens the dial's menu, under the dial's own id. It leads with the dial's face
// (triggerFace), not pressable apart from the row, and closes on a pick as the dial does (autoDismiss).
// The pick sits beside the chevron (rowValue), what else the dial holds under the name (rowCaption),
// and the menu hangs from the chevron's end of the row, so its caret points there.
function SectionRow({ id, host, name, icon, staticIcon, sections, autoDismiss, disabled, look }: { id: string; host: PopoverHost; name: string; icon: string; staticIcon: boolean; sections: MenuSection[]; autoDismiss: boolean; disabled: boolean; look: MenuLook }) {
  const { colors } = useAutoPaperTheme()
  const face = triggerFace(sections, icon, staticIcon, look)
  const open = host.openId === id
  const { triggerRef, ...menu } = useMenu(open, name, sections)
  // The row's height, for the caret of a menu opening beside it.
  const [rowHeight, setRowHeight] = useState(ROW_MIN_HEIGHT)
  const value = rowValue(sections, look.allClearLabels)
  return (
    <View style={[styles.row, open && styles.rowOpen, disabled && styles.disabled]} onLayout={(event) => setRowHeight(event.nativeEvent.layout.height)}>
      <TouchableRipple disabled={disabled} onPress={() => host.toggle(id)} style={styles.rowPress} accessibilityRole='button' accessibilityState={{ disabled }} accessibilityLabel={triggerLabel(name, sections, look.allClearLabels)} aria-expanded={open}>
        <View style={styles.rowContent}>
          <View style={styles.triggerBox}>
            <TriggerGaugeHost segments={face.segments} litIndices={face.lit} size={TRIGGER_SIZE} accentColor={look.accentColor} mutedColor={look.mutedColor} />
            <Icon source={face.icon} size={face.iconSize} color={face.iconColor} />
          </View>
          <RowText title={name} caption={rowCaption(sections)} />
          <Text variant='bodyMedium' numberOfLines={2} style={[styles.rowValue, { color: colors.onSurfaceVariant }]}>
            {value}
          </Text>
          <View style={styles.rowChevron}>
            <Icon source='chevron-down' size={ROW_CHEVRON_SIZE} color={colors.onSurfaceVariant} />
          </View>
        </View>
      </TouchableRipple>
      {/* The menu's anchor: over the chevron, letting touches through to the row under it. */}
      <View ref={triggerRef} collapsable={false} pointerEvents='box-none' style={styles.rowAnchor}>
        <MenuPopover open={open} menu={menu} title={name} name={name} sections={sections} look={look} triggerSize={ROW_ANCHOR_WIDTH} triggerHeight={rowHeight} onPicked={() => autoDismiss && host.close()} />
      </View>
    </View>
  )
}

// A row's value: its first section's pick (or picks), then the picks of each untitled section riding
// along with it, joined by "+" (Box Hockey's Board with its Rink on: "Classic + Rink"); one with nothing
// picked adds nothing. A titled section is a setting of its own, named in the caption instead.
function rowValue(sections: MenuSection[], allClearLabels: { all: string; clear: string }): string {
  const [first, ...rest] = sections
  const parts = [sectionValue(first, allClearLabels)]
  for (const section of rest) {
    if (section.title) continue
    if (section.kind === 'single' || section.value.length > 0) parts.push(sectionValue(section, allClearLabels))
  }
  return parts.join(' + ')
}

// What a screen reader calls a dial or its row: the setting's name, then its value.
function triggerLabel(name: string, sections: MenuSection[], allClearLabels: { all: string; clear: string }): string {
  const value = rowValue(sections, allClearLabels)
  return value ? `${name}: ${value}` : name
}

// A row's caption: each titled section after the first by its title and pick (Match rules: "Tip-off:
// Face-Off", or Disc Hockey's "Shot clock: Off"), so the row says everything its dial holds; with none,
// the first pick's description, as a one-setting row's.
function rowCaption(sections: MenuSection[]): string | undefined {
  const [first, ...rest] = sections
  const titled = rest.filter((section) => section.title)
  if (titled.length > 0) return titled.map((section) => `${section.title}: ${sectionValue(section, DEFAULT_ALL_CLEAR)}`).join(', ')
  return first.kind === 'single' ? first.options.find((o) => o.value === first.value)?.description : undefined
}

function sectionValue(section: MenuSection, allClearLabels: { all: string; clear: string }): string {
  return section.kind === 'single' ? (section.options.find((o) => o.value === section.value)?.label ?? '') : multiSummary(section, allClearLabels)
}

// A single on/off option as the Settings sheet's toggle row (Keep Awake's): the whole row flips it, its
// badge tertiary on its container while on and the surface's variant while off, its option's label as
// the name and its description as the caption. No menu (Jay, 2026-12-05). The badge sits in a dial's
// width, so its text lines up with the rows' beside their gauges.
function ToggleRow({ section, icon }: { section: MultiSelectSection<string | number>; icon: string }) {
  const { colors } = useAutoPaperTheme()
  const option = section.options[0]
  const on = section.value.includes(option.value)
  const toggle = () => section.onChange(on ? section.value.filter((v) => v !== option.value) : [...section.value, option.value])
  return (
    <View style={styles.row}>
      <TouchableRipple onPress={toggle} style={styles.rowPress} accessibilityRole='switch' aria-checked={on} accessibilityLabel={`${option.label} ${on ? 'on' : 'off'}`}>
        <View style={styles.rowContent}>
          <View style={styles.triggerBox}>
            <SettingIcon source={option.icon ?? icon} color={on ? colors.tertiary : colors.onSurfaceVariant} containerColor={on ? colors.tertiaryContainer : colors.surfaceVariant} />
          </View>
          <RowText title={option.label} caption={option.description} />
        </View>
      </TouchableRipple>
    </View>
  )
}

// A row's name over its caption, as the Settings sheet sets them: the theme's font, bodyLarge on the
// surface's color over bodySmall in its variant.
function RowText({ title, caption }: { title: string; caption?: string }) {
  const { colors } = useAutoPaperTheme()
  return (
    <View style={styles.rowText}>
      <Text variant='bodyLarge' numberOfLines={1} style={{ color: colors.onSurface }}>
        {title}
      </Text>
      {caption ? (
        <Text variant='bodySmall' numberOfLines={2} style={{ color: colors.onSurfaceVariant }}>
          {caption}
        </Text>
      ) : null}
    </View>
  )
}

// A multi-select row's value: none, all (the section's all/clear wording), or the picks by name.
function multiSummary(section: MultiSelectSection<string | number>, allClearLabels: { all: string; clear: string }): string {
  if (section.value.length === 0) return 'None'
  if (section.value.length === section.options.length && section.options.length > 1) return allClearLabels.all
  return section.options
    .filter((o) => section.value.includes(o.value))
    .map((o) => o.label)
    .join(', ')
}

// The menu's title, and a section's: small bold capitals in the rows' muted color and font, the game's label lettering over them.
function MenuTitle({ title, color, fontFamily, lettering }: { title: string; color: string; fontFamily: string; lettering?: StyleProp<TextStyle> }) {
  return (
    <Text variant='labelMedium' accessibilityRole='header' style={[styles.title, { color, fontFamily }, lettering]}>
      {title}
    </Text>
  )
}

function SingleSection({
  section,
  accentColor,
  onAccentColor,
  mutedColor,
  labelFontFamily,
  onSelect
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  section: SingleSelectSection<any>
  accentColor: string
  onAccentColor: string
  mutedColor: string
  labelFontFamily: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSelect: (value: any) => void
}) {
  return (
    <>
      {section.options.map((option) => {
        const selected = option.value === section.value
        const taken = !selected && (option.value === section.takenValue || section.takenValues?.includes(option.value))
        const rowColor = selected ? onAccentColor : mutedColor
        const itemStyle = [styles.item, selected && { backgroundColor: accentColor }, taken && styles.itemTaken]
        const labelStyle: TextStyle = { fontFamily: labelFontFamily, color: rowColor, fontWeight: selected ? 'bold' : 'normal' }
        const descriptionStyle: TextStyle = { fontFamily: labelFontFamily, color: rowColor }
        return (
          <TouchableRipple key={option.value} disabled={taken} onPress={() => onSelect(option.value)} style={itemStyle} accessibilityRole='radio' accessibilityLabel={[option.label, option.description, taken && 'taken'].filter(Boolean).join(', ')} aria-checked={selected}>
            <View style={styles.itemRow}>
              {option.icon && <Icon source={option.icon} size={MENU_ITEM_ICON_SIZE} color={rowColor} />}
              <View style={styles.itemLabelColumn}>
                <Text variant='labelLarge' style={labelStyle}>
                  {option.label}
                </Text>
                {option.description && (
                  <Text variant='labelSmall' style={descriptionStyle}>
                    {option.description}
                  </Text>
                )}
              </View>
            </View>
          </TouchableRipple>
        )
      })}
    </>
  )
}

function MultiSection({
  section,
  accentColor,
  onAccentColor,
  mutedColor,
  labelFontFamily,
  allClearLabels
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  section: MultiSelectSection<any>
  accentColor: string
  onAccentColor: string
  mutedColor: string
  labelFontFamily: string
  allClearLabels: { all: string; clear: string }
}) {
  const allSelected = section.value.length === section.options.length

  return (
    <>
      {section.options.map((option, i) => {
        const selected = section.value.includes(option.value)
        const rowColor = selected ? onAccentColor : mutedColor
        // Adjacent rows sit flush against each other (no gap - see styles.item's own lack of
        // margin), so two selected neighbors otherwise each carve a small rounded notch out of what
        // should read as one continuous block. Squaring off just the touching edge is what makes a
        // run of several selected options look like one seamless shape instead of a stack of
        // separately-rounded pills.
        const prevSelected = selected && i > 0 && section.value.includes(section.options[i - 1].value)
        const nextSelected = selected && i < section.options.length - 1 && section.value.includes(section.options[i + 1].value)
        const itemStyle = [styles.item, selected && { backgroundColor: accentColor }, prevSelected && { borderTopLeftRadius: 0, borderTopRightRadius: 0 }, nextSelected && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]
        const labelStyle: TextStyle = { fontFamily: labelFontFamily, color: rowColor, fontWeight: selected ? 'bold' : 'normal' }
        return (
          <TouchableRipple key={option.value} onPress={() => section.onChange(selected ? section.value.filter((v: unknown) => v !== option.value) : [...section.value, option.value])} style={itemStyle} accessibilityRole='checkbox' accessibilityLabel={option.label} aria-checked={selected}>
            <View style={styles.itemRow}>
              {option.icon && <Icon source={option.icon} size={MENU_ITEM_ICON_SIZE} color={rowColor} />}
              <Text variant='labelLarge' style={[styles.itemLabelFlex, labelStyle]}>
                {option.label}
              </Text>
            </View>
          </TouchableRipple>
        )
      })}

      {section.allClear && (
        <TouchableRipple onPress={() => section.onChange(allSelected ? [] : section.options.map((o) => o.value))} style={styles.item} accessibilityRole='button' accessibilityLabel={allSelected ? allClearLabels.clear : allClearLabels.all}>
          <Text variant='labelLarge' style={[styles.allClearLabel, { fontFamily: labelFontFamily, color: accentColor }]}>
            {allSelected ? allClearLabels.clear : allClearLabels.all}
          </Text>
        </TouchableRipple>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  allClearLabel: {
    fontWeight: 'bold',
    textAlign: 'center'
  },
  anchor: {
    position: 'relative'
  },
  // React Native Web gives every position:'relative' view an explicit zIndex (0, not 'auto'),
  // which makes each one its own stacking context - so a zIndex set only on the popover content
  // below only wins comparisons within this anchor's own box, not against this anchor's own later
  // siblings (e.g. a Ready button), which are otherwise painted on top by DOM-order tiebreak.
  // Elevating the anchor itself, only while its popover is open, fixes that at the right level.
  anchorOpen: {
    zIndex: 100
  },
  // Paper's disabled strength.
  disabled: {
    opacity: 0.38
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4
  },
  item: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  // Shrinks to the menu it's in, 200 wide, narrower than an icon, the gap and
  // a full 150 of text, so a long description ran through the row's right padding to the border (seen
  // 2026-11-25 in PuckTastic: Face-Off's "Race the tap on every score").
  itemLabelColumn: {
    flexShrink: 1,
    maxWidth: MENU_ITEM_LABEL_MAX_WIDTH
  },
  itemLabelFlex: {
    flex: 1
  },
  itemRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8
  },
  // Same opacity as ProfilePicker's rowDisabled / InlineColorPicker's swatchTaken - the fleet's
  // established "shown, not removed" treatment for another seat's own current pick.
  itemTaken: {
    opacity: 0.35
  },
  // The box: its title, then its rows' scroller. Its maxHeight (the room where it opens) caps the
  // scroller, which shrinks to fit under the title.
  menu: {
    borderRadius: 12,
    borderWidth: MENU_BORDER_WIDTH,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    width: MENU_WIDTH
  },
  // The rows' padding and the gap between sections belong to the scroller's contentContainerStyle,
  // which sizes to the *unclamped* rows instead of the frame.
  menuContent: {
    gap: 4,
    padding: 6
  },
  // Under a title, the rows start the sections' gap below it, as they did when the title was one of them.
  menuContentTitled: {
    paddingTop: 4
  },
  // Shrinks under the box's maxHeight; grows no further than its rows.
  menuScroll: {
    flexGrow: 0,
    flexShrink: 1
  },
  // The menu's title, in from the box's edges as far as the rows are.
  pinnedTitle: {
    paddingHorizontal: 6,
    paddingTop: 6
  },
  // A list row: full width, its menu's anchor over the chevron's end. Raised while its menu is open,
  // so the menu paints over the rows after it.
  row: {
    minHeight: ROW_MIN_HEIGHT,
    position: 'relative'
  },
  rowAnchor: {
    bottom: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    width: ROW_ANCHOR_WIDTH
  },
  rowChevron: {
    alignItems: 'center',
    width: ROW_ANCHOR_WIDTH
  },
  // The Settings sheet's toggle row: 12pt in from the row's rounded edge, 10pt above and below, the dial (or icon)
  // DIAL_LABEL_GAP from the label.
  rowContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: DIAL_LABEL_GAP,
    minHeight: ROW_MIN_HEIGHT,
    paddingLeft: 12,
    paddingVertical: 10
  },
  rowOpen: {
    zIndex: 100
  },
  rowPress: {
    borderRadius: 12
  },
  rowText: {
    flex: 1
  },
  // The pick, beside the chevron: kept to its own width, the name and caption taking the rest.
  rowValue: {
    flexShrink: 0,
    maxWidth: 140,
    textAlign: 'right'
  },
  // In line with the rows' icons (the rows' own 12pt of padding), uppercased by style so a screen
  // reader still reads the title as written.
  title: {
    fontWeight: 'bold',
    letterSpacing: 1,
    paddingBottom: 2,
    paddingHorizontal: 12,
    paddingTop: 6,
    textTransform: 'uppercase'
  },
  // Fixed hit-area regardless of the current option's iconSize, so a small-vs-large trigger icon
  // doesn't shift this picker's position within its row.
  triggerBox: {
    alignItems: 'center',
    height: TRIGGER_SIZE,
    justifyContent: 'center',
    width: TRIGGER_SIZE
  }
})
