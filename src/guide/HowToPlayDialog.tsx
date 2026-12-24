import { useAutoPaperTheme } from '@rific/auto-paper'
import { Button } from '@rific/feedback-press'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { BackHandler, type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Portal, Text } from 'react-native-paper'
import { useReducedMotion } from 'react-native-reanimated'

import { accentHeaderProps, useDialogAccent } from '../DialogAccent'
import { DialogHeader, isCompactDialogHeight } from '../DialogHeader'
import { overlayActionStyles } from '../overlayCard'
import { OverlayBackdrop, OverlayCard, useOverlayCardColors } from '../OverlaySurface'
import { SecondaryButton } from '../SecondaryButton'
import type { GuideStep } from './types'

// The overlay's own breathing room and the card's own inner padding. Together with the card's max
// width these fix the width of one page exactly, which the paging ScrollView below needs up front (it
// snaps to multiples of it) rather than measuring after layout.
const OVERLAY_GUTTER = 24
const CARD_PADDING = 24
const MAX_CARD_WIDTH = 360
const ART_HEIGHT = 132
// On a short screen (isCompactDialogHeight) the illustration box shrinks. Before the dialog header, that
// fit the whole card (padding, art, title, two lines of body, dots, buttons) on a 360pt-wide phone held
// sideways; the header (the compact one, everywhere since 0.44) adds 48pt, so a page
// there now scrolls a little (see the pager below). The art can't shrink further: the apps' own art
// is drawn at fixed sizes (Solitaire's is 72-98pt tall). The page's own gaps tighten instead (pageCompact).
const ART_HEIGHT_COMPACT = 88

// Where the card has to fit: the window, inside the overlay's gutter. Exported for tests.
export function getGuideCardSize(windowWidth: number, windowHeight: number) {
  const availableWidth = windowWidth - OVERLAY_GUTTER * 2
  const availableHeight = windowHeight - OVERLAY_GUTTER * 2
  const width = Math.min(MAX_CARD_WIDTH, availableWidth)
  const compact = isCompactDialogHeight(windowHeight)
  return {
    width,
    pageWidth: width - CARD_PADDING * 2,
    maxHeight: availableHeight,
    artHeight: compact ? ART_HEIGHT_COMPACT : ART_HEIGHT,
    compact
  }
}

export interface HowToPlayDialogProps {
  visible: boolean
  steps: GuideStep[]
  // Last card's primary button.
  onFinish: () => void
  // Skip (first card only - see the action row), and Android's hardware back button - both mean "I don't need this", so a caller persisting
  // "seen" should treat them exactly like onFinish.
  onSkip: () => void
  // The dialog's own header (DialogHeader), above the pages: the guide opens unprompted on a first
  // launch, so it says what it is before the first card's own title (Jay, 2026-10-15).
  title?: string
  icon?: string
}

type CardProps = Omit<HowToPlayDialogProps, 'visible'>

function HowToPlayCard({ steps, onFinish, onSkip, title = 'How to Play', icon = 'help-circle-outline' }: CardProps) {
  const { dark } = useAutoPaperTheme()
  const accent = useDialogAccent()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const reducedMotion = useReducedMotion()
  const [index, setIndex] = useState(0)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)

  // Android's hardware back would otherwise fall through to the router underneath and pop a screen
  // (or exit the app) with the guide still up. Treated as Skip, the same as the on-screen button.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onSkip()
      return true
    })
    return () => subscription.remove()
  }, [onSkip])

  const { fg, fgMuted } = useOverlayCardColors()
  const { width: cardWidth, pageWidth, maxHeight, artHeight, compact } = getGuideCardSize(windowWidth, windowHeight)
  const isFirst = index === 0
  const isLast = index === steps.length - 1
  const isOnly = steps.length === 1
  const artBackground = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'

  // The page a Next/Back tap is animating to, while it's on its way. An animated scrollTo emits every
  // offset in between through onScroll, and without this the dots and buttons would flip back to the
  // page being left for the first half of the animation.
  const targetRef = useRef<number | null>(null)

  function goTo(next: number) {
    targetRef.current = next
    setIndex(next)
    scrollRef.current?.scrollTo({ x: next * pageWidth, animated: !reducedMotion })
  }

  // Keeps the dots and buttons in step with a swipe (or a trackpad scroll on web). onScroll, not only
  // onMomentumScrollEnd: react-native-web never fires the momentum events, so on web a swipe moved the
  // cards while the dots and buttons stayed on the old page (Jay spotted it in Solitaire). The index
  // follows whichever page is more than half in view, the same moment a native pager's dots change.
  function syncToOffset(offsetX: number) {
    const page = Math.round(offsetX / pageWidth)
    if (page < 0 || page >= steps.length) return
    if (targetRef.current !== null) {
      if (page === targetRef.current) targetRef.current = null
      return
    }
    setIndex(page)
  }

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    syncToOffset(e.nativeEvent.contentOffset.x)
  }

  // Native's settle event: also clears a pending target, in case the animation was interrupted by a
  // drag before it reached its page.
  function handleMomentumEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    targetRef.current = null
    syncToOffset(e.nativeEvent.contentOffset.x)
  }

  return (
    <Portal>
      <OverlayBackdrop style={styles.overlay}>
        <OverlayCard accessibilityViewIsModal style={[styles.card, { width: cardWidth, maxHeight }]}>
          <DialogHeader icon={icon} title={title} {...accentHeaderProps(accent)} />
          {/* The pager shrinks (flexShrink) when the card hits maxHeight, and each page is its own
            vertical ScrollView, so a page that still doesn't fit (a long translation, large text)
            scrolls instead of being clipped. In the normal case nothing scrolls. */}
          <ScrollView ref={scrollRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={handleScroll} scrollEventThrottle={16} onMomentumScrollEnd={handleMomentumEnd} style={[styles.pager, { width: pageWidth }]}>
            {steps.map((step, i) => (
              <ScrollView key={i} nestedScrollEnabled showsVerticalScrollIndicator={false} style={{ width: pageWidth }} contentContainerStyle={[styles.page, compact && styles.pageCompact]}>
                {step.art !== undefined && <View style={[styles.art, { height: artHeight, backgroundColor: artBackground }]}>{step.art}</View>}
                {/* In Paper's own font whatever the game's title lettering: only the dialog's title takes that (DialogHeader), and
                what a card says is there to be read (Jay, 2026-12-21, on AtlasTastic's cards: "the custom fonts would be the
                titles, like How to Play... Whereas the actual text meant to be easy to read would stay the default"). Smaller on
                a short screen (titleCompact). */}
                <Text variant='headlineSmall' style={[styles.title, compact && styles.titleCompact, { color: fg }]}>
                  {step.title}
                </Text>
                <Text variant='bodyMedium' style={[styles.body, { color: fg }]}>
                  {step.body}
                </Text>
              </ScrollView>
            ))}
          </ScrollView>

          {steps.length > 1 && (
            <View accessible accessibilityLabel={`Step ${index + 1} of ${steps.length}`} style={styles.dots}>
              {/* fgMuted is the full-strength onSurfaceVariant, so the inactive dots are dimmed to half or
                they'd stand out more than the active primary one. */}
              {steps.map((_, i) => (
                <View key={i} style={i === index ? [styles.dot, { backgroundColor: accent.fill }, accent.line !== undefined && { borderColor: accent.line, borderWidth: 1 }] : [styles.dot, styles.dotInactive, { backgroundColor: fgMuted }]} />
              ))}
            </View>
          )}

          {/* ConfirmDialog's exact row (see overlayActionStyles): outlined secondary on the left,
            contained primary on the right. Skip and Back share the one secondary slot - three
            full-size buttons don't fit side by side at the row's 128 minimum - so Skip is only
            offered on the first card; after that the way out is Next to the end (a short flow) or
            Android's hardware back, which skips from anywhere. */}
          <View style={overlayActionStyles.actions}>
            {!isOnly && <SecondaryButton onPress={isFirst ? onSkip : () => goTo(index - 1)}>{isFirst ? 'Skip' : 'Back'}</SecondaryButton>}
            <Button mode='contained' onPress={isLast ? onFinish : () => goTo(index + 1)} style={isOnly ? overlayActionStyles.actionButtonSingle : overlayActionStyles.actionButton} buttonColor={accent.fill} textColor={accent.onFill}>
              {isLast ? 'Ready' : 'Next'}
            </Button>
          </View>
        </OverlayCard>
      </OverlayBackdrop>
    </Portal>
  )
}

// A short, skippable, paged "how to play" card - the one shared shape every fleet game's intro takes,
// built on the same overlay card as ConfirmDialog (see OverlaySurface.tsx) so it reads as
// part of the same family. Controlled and presentational: whether it's visible, and what happens on
// finish/skip (persisting "seen", mostly), is the caller's - see GuideProvider for the wiring nearly
// every app wants. Buttons are the primary way through; the paging ScrollView underneath is what
// makes a swipe work too, with no gesture-handler dependency.
//
// Split into an outer visibility gate and an inner card so the card's own page index is created
// fresh every time it opens - a replay from Settings always starts on the first card, with no
// effect needed to reset it.
export function HowToPlayDialog({ visible, steps, ...rest }: HowToPlayDialogProps) {
  if (!visible || steps.length === 0) return null
  return <HowToPlayCard steps={steps} {...rest} />
}

const styles = StyleSheet.create({
  art: {
    alignItems: 'center',
    borderRadius: 12,
    justifyContent: 'center',
    overflow: 'hidden',
    width: '100%'
  },
  body: {
    textAlign: 'center'
  },
  // overlayCard's shared `card` padding, restated: the page width above is computed from it.
  card: {
    padding: CARD_PADDING
  },
  dot: {
    borderRadius: 4,
    height: 8,
    width: 8
  },
  dotInactive: {
    opacity: 0.5
  },
  dots: {
    flexDirection: 'row',
    gap: 8
  },
  overlay: {
    paddingHorizontal: OVERLAY_GUTTER
  },
  page: {
    alignItems: 'center',
    gap: 12
  },
  // The 8pt this saves is what the compact dialog header cost a page on a 402pt-tall window (a
  // Pro-size iPhone held sideways, measured on web): without it the body's second line scrolled.
  pageCompact: {
    gap: 8
  },
  pager: {
    flexShrink: 1
  },
  title: {
    fontWeight: 'bold',
    textAlign: 'center'
  },
  // On a short screen the title steps down from headlineSmall's 24 (the compact header's own size) to 20, so a long
  // one stays on one line: a page there fits exactly with a one-line title, and a second line scrolled the body below
  // the fold. At 20 every PuckTastic and DuelTastic title fits a 312pt page in its pack's title font, "Two Players, One
  // Computer" included (measured 2026-11-25; at 22 four still wrapped). The line is 26, which also gives the page 6pt.
  titleCompact: {
    fontSize: 20,
    lineHeight: 26
  }
})
