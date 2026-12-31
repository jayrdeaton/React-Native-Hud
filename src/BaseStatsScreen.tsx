import { useAutoPaperTheme } from '@rific/auto-paper'
import { Button, IconButton } from '@rific/feedback-press'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { ReactNode, useState } from 'react'
import { type Insets, Platform, type StyleProp, StyleSheet, type TextStyle, useWindowDimensions, View } from 'react-native'
import { Text } from 'react-native-paper'

import { ConfirmDialog } from './ConfirmDialog'
import { useLettering } from './Lettering'
import { ScrollHoldProvider, useScrollHold } from './ScrollHold'

// react-native-paper's own MD3 Text variant names - mirrored locally rather than importing its
// internal VariantProp/MD3TypescaleKey (not exported from the package's public entry point) just
// to type one optional prop.
type MD3TextVariant = 'displayLarge' | 'displayMedium' | 'displaySmall' | 'headlineLarge' | 'headlineMedium' | 'headlineSmall' | 'titleLarge' | 'titleMedium' | 'titleSmall' | 'labelLarge' | 'labelMedium' | 'labelSmall' | 'bodyLarge' | 'bodyMedium' | 'bodySmall'

// The content's padding from the edges of its column.
const CONTENT_SIDE = 20
// In a landscape window the arrow stands beside the page, so the page keeps clear of it: its 8pt from the edge, its 40pt box in
// Paper's 6pt margins. The same on both sides, so the page is centered.
const BACK_GUTTER = 60
// The landscape page's first line is the arrow's: its box's height, 8pt and that margin down. The page starts under the status
// bar, where there is one (an iPad, Android), so nothing scrolls beneath it.
const FIRST_LINE_TOP = 14
const FIRST_LINE_HEIGHT = 40

interface Props {
  title?: string
  // 'headlineSmall' (this screen's own default, below) - was originally 'displaySmall' (the full
  // display tier's own smallest step), then 'headlineLarge', both still read as oversized for a
  // header that's paired with a small 24px back-button glyph rather than standing alone the way a
  // title screen's own wordmark does; headlineSmall sits close to that icon's own size instead of
  // towering over it. Any react-native-paper MD3 Text variant, not just the headline tier, for a
  // caller that wants something else entirely.
  titleVariant?: MD3TextVariant
  // The title's lettering over its variant (a game's own title font), as DialogHeaderStyleProvider's titleStyle is for dialogs.
  titleStyle?: StyleProp<TextStyle>
  onBack: () => void
  // The header arrow's accessibility label, default 'Back' (same name and default as
  // CornerActionButtons' own backLabel). Without one, VoiceOver and TalkBack announce only "button".
  backLabel?: string
  // Opt-in extra touch area on the header arrow, forwarded as its IconButton's own hitSlop, exactly
  // like CornerActionButtons' hitSlop: the target is the 40pt box, so 4 makes it 48pt, and nothing
  // visible moves. Needs @rific/feedback-press 0.13.0 or later (ignored on older versions, and on
  // web). Omitted means no slop, as before.
  hitSlop?: number | Insets
  insets: { top: number; left: number; bottom: number; right: number }
  // The page's own tabs, first on it. In a landscape window they're the line beside the arrow, and the title, which names the
  // picked one, isn't drawn.
  tabs?: ReactNode
  // Cap on the page's width in a landscape window only, centered (ScreenFrame's, which would move the arrow in from the window's
  // corner with the page). Omit for no cap.
  maxContentWidth?: number
  // Optional, and always passed as a pair - a caller with nothing resettable (or that deliberately
  // doesn't want a reset action on this screen) omits both rather than one alone. Confirmation copy
  // is caller-owned since "erases all stats and achievements" is only accurate for a caller that
  // actually tracks both; a caller with only high scores, say, would want its own wording.
  onReset?: () => void
  resetLabel?: string
  resetConfirmTitle?: string
  resetConfirmBody?: string
  // Independently optional overrides for this screen's own header/background colors - each
  // defaults to the literal-black/white-by-appearance formula described below when omitted, so
  // every existing caller (none of which pass these) renders identically to before. A caller with
  // its own app-wide chrome palette (e.g. a tinted background rather than neutral black/white)
  // passes whichever of the two it needs.
  //
  // There used to be a third override here, cardBg, plus a separate accentColor override for the
  // reset-confirm dialog's own icon/title/card. Both are gone: the reset-confirm step used to be a
  // hand-rolled lookalike of ConfirmDialog with its own copy of the overlay/card/button styling,
  // which is exactly how it drifted from ConfirmDialog's real look in the first place (different
  // button layout, different Cancel styling, and - via cardBg - a different, caller-tintable card
  // background no other ConfirmDialog in the fleet has). It now renders a real ConfirmDialog
  // instance below instead of its own copy, which by construction can never drift from every other
  // confirm prompt in the app again - at the cost of losing that per-caller tinting, which is the
  // right trade: a "you're about to erase everything" prompt should look and read identically
  // everywhere, not take on whichever screen happened to trigger it.
  fg?: string
  bg?: string
  children: ReactNode
}

// The stats/achievements screen shell every @tastic game shares - back button + title header,
// scrollable content area, and an optional reset-everything action with its own confirm-before-
// destroying dialog - extracted after the same header/scroll/reset-confirm shape was independently
// built into LightCycles' own achievements.tsx. Colors default to the same literal-black/white-by-
// appearance formula BaseSettingsDialog hardcodes internally (same as this package's own
// BaseSettingsDialog) - zero-config for every existing caller - but fg/bg are each independently
// overridable for a caller whose own app-wide chrome palette isn't that literal black/white
// convention. `children` is the seam for whatever isn't shared: this component has no opinion on
// what a "stat" is or how achievements are catalogued - see StatRow/StatSection/AchievementRow for
// the smaller presentational pieces built to go inside it.
//
// In a landscape window there is no header band: on a phone held sideways it kept a sixth of the height whatever was scrolled to
// (Jay, 2026-11-30). The arrow stays in the window's corner, where every screen's own is, and the page beside it runs the window's
// whole height, the title its first line, scrolling away with the rest. One element tree either way, so turning the phone
// remounts nothing on the page.
export function BaseStatsScreen({ title = 'Achievements', titleVariant = 'headlineSmall', titleStyle, onBack, backLabel = 'Back', hitSlop, insets, tabs, maxContentWidth, onReset, resetLabel = 'Reset All Stats', resetConfirmTitle = 'Reset Everything?', resetConfirmBody = 'This permanently erases all stats and achievements. This cannot be undone.', fg: fgOverride, bg: bgOverride, children }: Props) {
  const { dark, colors } = useAutoPaperTheme()
  const { title: lettering } = useLettering()
  const [confirmResetVisible, setConfirmResetVisible] = useState(false)
  const showReset = !!onReset
  // Android walks every view on the page each frame it scrolls, on screen or not, so there the page drops
  // the children past its edges until they come back, as a FlatList does (CardTastic's Stats on an LG
  // Stylo 6: 45 fps to 60). They're dropped by their own bounds, and an open menu hangs outside its row's, so
  // a row scrolled off would take its menu with it: while one is open the page holds still. Turning the
  // clipping off for it instead puts every view back at once, half a second on the same phone.
  const clips = Platform.OS === 'android'
  const { held, hold } = useScrollHold(clips)

  // High-contrast retro look by default: literal black/white by appearance, matching every other
  // screen in this ecosystem (title/loadout/settings all use this identical formula) rather than
  // auto-paper's own (slightly tinted) background role. Overridable per-instance via the props
  // above for a caller whose own chrome isn't that literal black/white convention.
  const fg = fgOverride ?? (dark ? '#FFFFFF' : '#000000')
  const bg = bgOverride ?? (dark ? '#000000' : '#FFFFFF')

  const { width, height } = useWindowDimensions()
  const landscape = width > height
  const side = landscape ? Math.max(BACK_GUTTER + Math.max(insets.left, insets.right), maxContentWidth === undefined ? 0 : (width - maxContentWidth) / 2 + CONTENT_SIDE) : CONTENT_SIDE
  const titleText = (
    <Text variant={titleVariant} style={[styles.title, { color: fg }, lettering, titleStyle]}>
      {title}
    </Text>
  )

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <View style={[styles.header, landscape && styles.corner, { paddingTop: 8 + insets.top, paddingLeft: 8 + insets.left }]} pointerEvents={landscape ? 'box-none' : undefined}>
        <IconButton icon='arrow-left' iconColor={fg} size={24} hitSlop={hitSlop} onPress={onBack} accessibilityLabel={backLabel} />
        {!landscape && titleText}
      </View>

      {/* Fades out at an edge while there is more past it, the same cue as the Settings sheet's rows and the
      Profiles screen's (Jay, 2026-10-16: every scrolling screen alike). */}
      <FadingScrollView style={[styles.scrollView, landscape && { marginTop: insets.top }]} contentContainerStyle={[styles.content, landscape && styles.contentTop, { paddingBottom: 32 + insets.bottom, paddingHorizontal: side }]} showsVerticalScrollIndicator={false} removeClippedSubviews={clips} scrollEnabled={!held}>
        {landscape && !tabs && <View style={styles.firstLine}>{titleText}</View>}
        <ScrollHoldProvider hold={hold}>
          {tabs}
          {children}
        </ScrollHoldProvider>

        {showReset && (
          <Button mode='contained' onPress={() => setConfirmResetVisible(true)} buttonColor={colors.danger} textColor={colors.onDanger} style={styles.resetButton}>
            {resetLabel}
          </Button>
        )}
      </FadingScrollView>

      <ConfirmDialog
        visible={confirmResetVisible}
        title={resetConfirmTitle}
        message={resetConfirmBody}
        confirmLabel='Reset'
        cancelLabel='Cancel'
        icon='alert-outline'
        destructive
        onCancel={() => setConfirmResetVisible(false)}
        onConfirm={() => {
          onReset?.()
          setConfirmResetVisible(false)
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    gap: 12
  },
  contentTop: {
    paddingTop: FIRST_LINE_TOP
  },
  // Over the page beside it: the header's place in the tree is before the page's.
  corner: {
    left: 0,
    position: 'absolute',
    top: 0,
    zIndex: 1
  },
  firstLine: {
    justifyContent: 'center',
    minHeight: FIRST_LINE_HEIGHT
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    paddingBottom: 8
  },
  resetButton: {
    marginTop: 16
  },
  // Bounds the scroller (FadingScrollView puts it on its outer box) to the space `container`'s flex:1 actually gives it - without this, a
  // ScrollView with only a contentContainerStyle isn't reliably height-constrained on native (it
  // can render at its full unclipped content height instead of the screen's), which leaves the
  // header's back button touch target unreliable underneath it.
  scrollView: {
    flex: 1
  },
  title: {
    flexShrink: 1,
    fontWeight: 'bold'
  }
})
