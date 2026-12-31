import { useHoldScroll } from '@rific/dialogs'
import { ReactNode } from 'react'
import { StyleSheet, View, ViewStyle } from 'react-native'

const CARET_SIZE = 7
// How far the fill triangle's base sits past the border triangle's own base, producing the ring of
// caretBorderColor around it - kept fixed regardless of caretBorderWidth; tuned by eye.
const CARET_RING_OFFSET = 2
// How far both triangles dip past the box's own edge (top edge when below the trigger, bottom edge
// when above it - see verticalAlign). The caret renders after (on top of) the box, so this overlap
// lets it paint over the box's own border there instead of butting up against it - a seam shows if
// the two edges only touch, since neither is guaranteed to land on the exact same subpixel.
const CARET_DIP = 1
// The popover box's corner radius, every fleet menu's (12). A caret whose base reaches into the
// rounded corner meets the box's curved border at an angle and leaves a jagged notch where they
// cross, so a box aligned to one side keeps its caret's base on the straight part of the edge.
const BOX_RADIUS = 12
// The strip or point the box hangs off is this thick, never 0: iOS leaves everything inside a view with no
// size out of its accessibility tree, so VoiceOver couldn't reach an open menu at all. It lies outside the
// trigger's wrapper by its own thickness, so the edge the box is placed against is still the wrapper's.
const ANCHOR_SIZE = 1

interface Props {
  visible: boolean
  children: ReactNode
  // Which edge of the trigger the popover aligns to - 'center' (default) centers the popover
  // under/over its trigger regardless of either one's width; 'left'/'right' instead align that
  // edge flush with the trigger's matching edge, growing away from it. A trigger sitting right at
  // the screen's edge (e.g. the rightmost of a row of icons, or a right-side player's panel) needs
  // an explicit 'left' or 'right' - centering alone can still overflow there - to guarantee which
  // direction it grows.
  align?: 'left' | 'right' | 'center'
  // Whether the popover opens below the trigger (default - the usual case) or above it. Flips both
  // the content's own position and the caret's direction, so it still reads as pointing back at the
  // trigger either way. Meant for a trigger that doesn't have enough room below it to fit - a short
  // landscape screen with the trigger row near the top is the case this actually shows up in.
  verticalAlign?: 'below' | 'above'
  // Small triangle pointing back at the trigger, reinforcing the visual link beyond just position
  // (two triggers can sit close together). Omit both to skip it. caretBorderColor defaults to
  // caretColor (a solid, borderless caret) when only caretColor is given.
  caretColor?: string
  caretBorderColor?: string
  // Must match the popover box's own borderWidth - a fixed ring thickness would only happen to
  // match whichever box first used it, and look like a mismatched outline on any other consumer.
  caretBorderWidth?: number
  // The trigger's own width, in px - required whenever a caret is shown, so the caret can be pinned
  // to the trigger's actual center via a fixed offset rather than the (usually much wider) content
  // box's own midpoint, which only coincides with the trigger's center by coincidence, if at all.
  triggerSize?: number
  // The box's own corner radius (default BOX_RADIUS). With the box aligned 'left' or 'right', the
  // caret's base stays clear of that corner: a trigger narrower than the corner needs (a short text
  // trigger flush with the box's edge, like @tastic/profile's plain picker) gets its caret pointing a
  // few px in from its center rather than a notch where the caret's outline crosses the curve.
  cornerRadius?: number
  // Opens the box beside its trigger instead of above or below it: on its right ('right') or left
  // ('left'), 8pt clear of it, its top `sideOffset` below the trigger's top (negative: above it), and
  // its caret on the near edge pointing sideways at the trigger's middle. `align` and `verticalAlign`
  // are ignored then. useAutoAlign/useZoneClampedAlign with `beside` decide both (AlignResult's
  // `side` and `sideOffset`); with `side` unset (the default) it opens above or below as ever.
  side?: 'left' | 'right'
  sideOffset?: number
  // Above or below, slides the box this far sideways from where `align` puts it (positive: right), the
  // caret staying on the trigger's middle (0.45.0+). AlignResult's `shift`, which keeps the box inside
  // its room; leave it out with an `align` of your own.
  shift?: number
  // The trigger's own height, in px, for the caret beside it. Defaults to triggerSize (a square
  // trigger, like SectionedDropdown's).
  triggerHeight?: number
  // Lays the box out where it is but draws none of it and takes no touches: for a caller measuring
  // its content (its onLayout) before placing it. SectionedDropdown does, on a menu's first open.
  hidden?: boolean
}

// The box keeps a press on its own background (its padding, a heading, a hint between its rows), 2026-12-12.
// Without it the press went on up to the box's ancestors, so a page that closes its menus on a press nothing
// else takes had to guard each group holding a menu itself (the Stats screen's pickers, a table seat with its
// menu open), or the menu closed under the finger. Its rows are deeper and still take their own presses first.
const claimTouch = () => true

// Rendered inline as an absolutely-positioned sibling of its own trigger (never via Portal), so it
// inherits any rotation transform the trigger's zone applies - a Portal-based popover renders at
// the app root, outside that transform, and would end up upside-down relative to its own trigger
// once a face-to-face zone gets flipped 180°. Placed against the trigger's own wrapper rather than a
// measured pixel rect, so no onLayout/measurement plumbing is needed here and it resolves correctly
// regardless of how deep the trigger sits in the tree - the caller (useAutoAlign) is the one that
// actually measures, to decide which side to grow toward in the first place.
//
// No percentage insets (2026-11-07): it used to sit at `top:'100%'`/`bottom:'100%'` of the wrapper,
// and React Native's default Yoga errata (YGErrataAll, its "compatibility" layout conformance)
// includes AbsolutePercentAgainstInnerSize, which resolves an absolute child's percentage insets
// against the space its containing view was offered rather than its real size. In a wrapping row
// (a loadout's options on a narrow phone) that space is the whole multi-line row, so a menu in the
// first line opened a full row below its trigger. Plain insets use the view's measured size, so the
// box now hangs off a thin strip just past the wrapper's bottom edge or top edge (ANCHOR_SIZE), spanning
// its width, and sits at the strip's `top: 0` or `bottom: 0`, which is that edge. The web never had
// the errata and lands exactly where it did.
export function PopoverBody({ visible, children, align = 'center', verticalAlign = 'below', caretColor, caretBorderColor, caretBorderWidth = 1, triggerSize = 0, cornerRadius = BOX_RADIUS, side, sideOffset = 0, triggerHeight = triggerSize, hidden = false, shift = 0 }: Props) {
  // The box hangs outside its row, and a page that drops its off-screen children would take it with one
  // scrolled away.
  useHoldScroll(visible)
  if (!visible) return null

  const ringSize = CARET_SIZE + caretBorderWidth
  const hiddenStyle = hidden && styles.hidden
  const pointerEvents = hidden ? 'none' : undefined

  // Beside the trigger: the box hangs off a tiny point just past the wrapper's right edge (opening
  // right) or left edge (opening left), its top `sideOffset` below the wrapper's top. No percentage
  // inset, for the same reason as above and below (see the comment over PopoverBody). The caret sits
  // on the box's near edge, pointing sideways, centred on the trigger's middle but kept past the
  // box's rounded top corner (the box is slid to stay on screen, so the middle can be near its top).
  if (side) {
    const right = side === 'right'
    const caretCenter = Math.max(triggerHeight / 2 - sideOffset, cornerRadius + ringSize)
    const caretFill = right ? 'borderRightColor' : 'borderLeftColor'
    const caretWidthProp = right ? 'borderRightWidth' : 'borderLeftWidth'
    // How far the triangle reaches past the box's near edge, and where its middle sits along it.
    const caretPlace = (size: number, halfFootprint: number): ViewStyle => ({ [right ? 'left' : 'right']: -size + CARET_DIP, top: caretCenter - halfFootprint })
    return (
      <View style={[styles.sideEdge, right ? styles.sideEdgeRight : styles.sideEdgeLeft, hiddenStyle]} pointerEvents={pointerEvents}>
        <View onStartShouldSetResponder={claimTouch} style={[styles.content, right ? styles.contentBesideRight : styles.contentBesideLeft, { top: sideOffset }]}>
          {children}
          {caretColor && (
            <>
              <View style={[styles.caretSideways, caretPlace(ringSize, ringSize), { [caretFill]: caretBorderColor ?? caretColor, [caretWidthProp]: ringSize, borderBottomWidth: ringSize, borderTopWidth: ringSize }]} />
              <View style={[styles.caretSideways, caretPlace(CARET_SIZE - CARET_RING_OFFSET, CARET_SIZE), { [caretFill]: caretColor, [caretWidthProp]: CARET_SIZE, borderBottomWidth: CARET_SIZE, borderTopWidth: CARET_SIZE }]} />
            </>
          )}
        </View>
      </View>
    )
  }

  const above = verticalAlign === 'above'
  const alignStyle = align === 'left' ? styles.contentLeft : align === 'right' ? styles.contentRight : styles.contentCenter
  const verticalStyle = above ? styles.contentAbove : styles.contentBelow

  // The caret is a width:0 box whose rendered footprint is purely its (symmetric) borders, so
  // pinning its *center* at some offset means placing its own `left`/`right` half a footprint short
  // of that offset. Every align pins one edge of `content` flush with the matching edge of the
  // trigger-sized anchor (contentCenter stretches left:0/right:0 to do this too, rather than
  // centering via a percentage `transform` - those need the child's own auto-resolved width fed
  // back into the transform, which native has been unreliable about; plain flexbox centering
  // doesn't), so triggerSize/2 from that shared edge always lands on the trigger's true center,
  // however much wider the actual popover box grows.
  // A centered box is wider than its trigger, so its caret is never near a corner; a box aligned to
  // a side keeps the caret's whole base (the ring's, the wider of the two) past its rounded corner.
  // A slid box (`shift`) moves its caret back the other way, so it still points at the trigger's middle.
  const caretCenter = align === 'center' ? triggerSize / 2 - shift : Math.max(triggerSize / 2 + (align === 'right' ? shift : -shift), cornerRadius + ringSize)
  const caretOffset = (halfFootprint: number): ViewStyle => (align === 'right' ? { right: caretCenter - halfFootprint } : { left: caretCenter - halfFootprint })
  // The box's edges moved together by `shift`: the anchored edge, and the far one too where it's centred.
  const shiftStyle: ViewStyle | null = shift === 0 ? null : align === 'left' ? { left: shift } : align === 'right' ? { right: -shift } : { left: shift, right: -shift }
  // Below the trigger: caret sits at content's top edge, apex pointing up (a filled border-bottom
  // makes an apex-up triangle), dipping upward past that edge. Above the trigger: mirrored - caret
  // sits at content's bottom edge, apex pointing down (filled border-top), dipping downward past it.
  const caretFill = above ? 'borderTopColor' : 'borderBottomColor'
  const caretWidthProp = above ? 'borderTopWidth' : 'borderBottomWidth'
  const caretEdge = (size: number): ViewStyle => (above ? { bottom: -size + CARET_DIP } : { top: -size + CARET_DIP })

  return (
    <View style={[styles.edge, above ? styles.edgeTop : styles.edgeBottom, hiddenStyle]} pointerEvents={pointerEvents}>
      <View onStartShouldSetResponder={claimTouch} style={[styles.content, alignStyle, shiftStyle, verticalStyle]}>
        {children}
        {/* Painted after (on top of) the box above, dipping into its edge - see CARET_DIP - so it
      reads as one continuous outline flowing from the trigger into the box, not a separate chip
      butted up against it. */}
        {caretColor && (
          <>
            <View style={[styles.caret, caretOffset(ringSize), caretEdge(ringSize), { [caretFill]: caretBorderColor ?? caretColor, [caretWidthProp]: ringSize, borderLeftWidth: ringSize, borderRightWidth: ringSize }]} />
            <View style={[styles.caret, caretOffset(CARET_SIZE), caretEdge(CARET_SIZE - CARET_RING_OFFSET), { [caretFill]: caretColor, [caretWidthProp]: CARET_SIZE, borderLeftWidth: CARET_SIZE, borderRightWidth: CARET_SIZE }]} />
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  caret: {
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    height: 0,
    position: 'absolute',
    width: 0,
    // Explicit, not left to DOM order - the box it dips into is itself a position:'relative' view,
    // which React Native Web always gives an implicit zIndex:0 (see PopoverBody's stacking-context
    // notes elsewhere in this codebase), so painting on top needs a real zIndex to beat that
    // reliably rather than relying on being the later sibling.
    zIndex: 1
  },
  // The caret beside the trigger: the same triangle turned a quarter, its fill on the side facing the
  // trigger and transparent above and below.
  caretSideways: {
    borderBottomColor: 'transparent',
    borderTopColor: 'transparent',
    height: 0,
    position: 'absolute',
    width: 0,
    zIndex: 1
  },
  content: {
    position: 'absolute',
    zIndex: 50
  },
  // The strip's bottom edge, which is the trigger's top: the box grows up from it.
  contentAbove: {
    bottom: 0,
    marginBottom: 8
  },
  // The strip's top edge, which is the trigger's bottom: the box grows down from it.
  contentBelow: {
    marginTop: 8,
    top: 0
  },
  // Beside the trigger: the box grows left from the point on the wrapper's left edge.
  contentBesideLeft: {
    marginRight: 8,
    right: 0
  },
  // Or right from the point on its right edge.
  contentBesideRight: {
    left: 0,
    marginLeft: 8
  },
  // Stretched to the anchor's own (trigger) width, with alignItems centering the actual (usually
  // much wider) popover box inside via plain flexbox - not `left:'50%'` plus a percentage
  // `transform`, which depends on native resolving the box's own auto width before applying the
  // transform and has proven unreliable there, visibly shifting the box off-center.
  contentCenter: {
    alignItems: 'center',
    left: 0,
    right: 0
  },
  contentLeft: {
    left: 0
  },
  contentRight: {
    right: 0
  },
  // The strip the box hangs off, spanning the trigger's wrapper (see ANCHOR_SIZE, and PopoverBody's
  // comment for why it isn't a percentage inset). Its zIndex matches the box's, so on the web, where
  // every positioned view is its own stacking context, the box still paints over later siblings.
  edge: {
    height: ANCHOR_SIZE,
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 50
  },
  edgeBottom: {
    bottom: -ANCHOR_SIZE
  },
  edgeTop: {
    top: -ANCHOR_SIZE
  },
  hidden: {
    opacity: 0
  },
  // The point a box beside its trigger hangs off, at the wrapper's top on one side. Its
  // zIndex matches the box's, as the strip's above.
  sideEdge: {
    height: ANCHOR_SIZE,
    position: 'absolute',
    top: 0,
    width: ANCHOR_SIZE,
    zIndex: 50
  },
  sideEdgeLeft: {
    left: -ANCHOR_SIZE
  },
  sideEdgeRight: {
    right: -ANCHOR_SIZE
  }
})
