import { type ComponentRef, RefObject, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { usePopoverBounds } from './popoverBounds'

// Breathing room between a popover's outer edge and whatever it may not cross: the safe area's edge
// (the screen's, where there's no inset), a bounds view's or a zone's.
const EDGE_MARGIN = 12
// The space between the trigger and the box: PopoverBody's 8pt margin, where its caret sits.
const TRIGGER_GAP = 8

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

// The edges a popover has room up to.
interface Limits {
  left: number
  top: number
  right: number
  bottom: number
}

export type PopoverAlign = 'left' | 'right' | 'center'
export type PopoverVerticalAlign = 'below' | 'above'
// Which side of its trigger a popover opens on when it opens beside it (see PlacementOptions' beside).
export type PopoverSide = 'left' | 'right'

// Same shape useAutoAlign itself returns - exported so a caller can substitute this package's own
// plain, screen-edge-aware placement wholesale via a component's own `alignOverride` prop (see
// LabeledDropdown's, SectionedDropdown's, and InlineColorPicker's own `alignOverride`), most often
// with useZoneClampedAlign's result for a popover living inside a @tastic/split-screen zone, where
// the plain window-relative decision can pick a direction that overflows into the shared row
// instead of the zone's own boundary. Hand-declared rather than `ReturnType<typeof useAutoAlign>`
// so this stays a stable, self-documented public type regardless of useAutoAlign's own internal
// implementation shape.
export interface AlignResult {
  align: PopoverAlign
  verticalAlign: PopoverVerticalAlign
  maxHeight: number
  measured: boolean
  triggerRef: RefObject<ViewInstance | null>
  // Set only when the popover opens beside its trigger (a caller that asked for `beside`): the side
  // it opens on, and how far below the trigger's top the box's top sits (negative: above it), both
  // in the popover's own frame, ready for PopoverBody's `side` and `sideOffset`. `align` and
  // `verticalAlign` don't apply then; `maxHeight` does.
  side?: PopoverSide
  sideOffset?: number
  // Above or below, how far the box is slid sideways from where `align` puts it, in the popover's own frame
  // (positive: toward its right), to stay inside its room: a zone's, or the screen's (0.45.0+). Absent where it
  // needs none. Ready for PopoverBody's `shift`; a caller forcing its own `align` leaves it out.
  shift?: number
  // The width to draw the box at, where it was narrowed to fit its room (a caller that asked with
  // PlacementOptions' `minWidth`, 0.45.0+). Absent where it keeps the width it was asked for.
  width?: number
}

// What a ref on a View holds. React Native 0.88's strict types make View a function, so a bare
// `RefObject<View>` there names a ref to the function itself, with no measureInWindow; this is the
// instance in both its legacy and strict types.
export type ViewInstance = ComponentRef<typeof View>

export interface PlacementOptions {
  // Lets the popover open beside its trigger, to the left or right, when it fits neither above nor
  // below it. Only for a caller that draws that placement: SectionedDropdown passes `side` and
  // `sideOffset` to PopoverBody. Off by default, so a caller drawing only above and below (and
  // ignoring `side`) is never handed a placement it can't draw.
  beside?: boolean
  // Lets a box wider than its zone (a quarter or a half, or the screen), margins included, be drawn at its
  // room's width, to fit, but never below this (0.45.0+). One that fits its zone runs into the margins as
  // before and keeps its width. The result's `width` is then the width to draw it at; align, shift and
  // the vertical choice are worked out for that width. Off by default: a caller drawing its box at one
  // fixed width is never handed another. (Jay, 2026-12-12: two side by side players' menus in a narrow
  // window, "Yes, narrow them".)
  minWidth?: number
  // The content's height at a narrower width (a menu whose grid drops a column and grows a row), for the
  // vertical choice once it's narrowed. Read when placing, so it needn't be memoized. Without it the height
  // asked for stands.
  heightAt?: (width: number) => number
}

// The part of a @tastic/split-screen zone placement needs. The same shape as that package's
// ZoneBounds, declared here so this file (in `@tastic/hud/chrome`) never imports it:
// useZoneClampedAlign reads the zone and hands it in.
export interface PlacementZone {
  rect?: Limits
  sharedEdgeY: number
  // The shared row's middle, where a zone above or below it reports one (split-screen 0.7.2+): the popover may cover
  // the shared row up to it, never past it, so it never meets a menu from the other side's zones.
  sharedMidY?: number
  zoneSide: 'aboveShared' | 'belowShared'
  rotated: boolean
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

// Where a popover goes, before `measured` and `triggerRef` are added.
export type Placement = Pick<AlignResult, 'align' | 'verticalAlign' | 'maxHeight' | 'side' | 'sideOffset' | 'shift' | 'width'>

// Picks where a popover of `content`'s size opens from its trigger, all in the popover's own frame
// (for a zone turned 180°, the caller mirrors the trigger and limits first):
// 1. Below its trigger if the whole popover fits there, else above it if it fits there.
// 2. With `beside`, to the left or right of the trigger, whichever has more room, if it's wide
//    enough: slid up or down to stay inside the limits, centred on the trigger where it can be, and
//    capped to the limits' height if it's taller than that.
// 3. Otherwise above or below, whichever has more room, capped to that room, for the caller to
//    scroll.
// Horizontally, above or below, it's centred on the trigger unless that runs past only one side. Where
// the box as aligned still runs past the limits, it's slid back inside them (`shift`), or, wider than
// them, centred on them, but never so far its caret leaves the box's straight edge (horizontalShift).
// Exported for the tests; not part of the package's API.
export function placePopover(trigger: Rect, content: { width: number; height: number }, limits: Limits, beside: boolean, outer: Pick<Limits, 'left' | 'right'> = limits): Placement {
  const { x, y, width: triggerWidth, height: triggerHeight } = trigger
  const centerX = x + triggerWidth / 2
  const overflowsRight = centerX + content.width / 2 > limits.right
  const overflowsLeft = centerX - content.width / 2 < limits.left
  // Both directions overflowing means the popover is simply wider than there's room for either
  // way - 'center' is the least-bad choice there (symmetric clipping beats asymmetric).
  const align: PopoverAlign = overflowsRight && !overflowsLeft ? 'right' : overflowsLeft && !overflowsRight ? 'left' : 'center'

  const shift = horizontalShift(trigger, content.width, limits, align, outer)
  const slid = shift !== 0 ? { shift } : {}

  const roomBelow = limits.bottom - (y + triggerHeight) - TRIGGER_GAP
  const roomAbove = y - TRIGGER_GAP - limits.top
  if (content.height <= roomBelow) return { align, maxHeight: roomBelow, verticalAlign: 'below', ...slid }
  if (content.height <= roomAbove) return { align, maxHeight: roomAbove, verticalAlign: 'above', ...slid }

  // Neither fits: above or below, whichever has more room (below on a tie, so a popover close to
  // fitting either way doesn't flip-flop on a pixel).
  const above = roomAbove > roomBelow
  const verticalAlign: PopoverVerticalAlign = above ? 'above' : 'below'
  const roomRight = limits.right - (x + triggerWidth) - TRIGGER_GAP
  const roomLeft = x - TRIGGER_GAP - limits.left
  if (beside && content.width <= Math.max(roomLeft, roomRight)) {
    const height = Math.min(content.height, Math.max(limits.bottom - limits.top, 0))
    const top = Math.max(limits.top, Math.min(y + triggerHeight / 2 - height / 2, limits.bottom - height))
    return { align, maxHeight: Math.max(limits.bottom - top, 0), side: roomRight >= roomLeft ? 'right' : 'left', sideOffset: top - y, verticalAlign }
  }
  return { align, maxHeight: Math.max(above ? roomAbove : roomBelow, 0), verticalAlign, ...slid }
}

// How far a caret's middle keeps from either side of its box: past the box's rounded corner (12) and
// the caret's own half-width with its ring (up to 9), so a slid box's caret still meets a straight edge.
const CARET_CLEARANCE = 24

// How far the box above or below its trigger slides from where `align` puts it (positive: right). A
// 'left' box can still run past the right side, a 'right' one past the left: it slides back by as
// little as gets it inside the limits. A box wider than the limits is centred on them instead, past
// both sides alike, not on its trigger, though never past `outer` (the safe area's own sides, with no
// margin), so a room much narrower than the box (two side by side halves in a narrow window) doesn't
// push it off the screen. A box that slides keeps the trigger's middle, where the caret points,
// CARET_CLEARANCE inside it (or as far in as it was, if less). This is what keeps a menu in its own
// quarter of a party, or its own half of a side by side pair, where the zone gives its limits (Jay,
// 2026-12-12: two players' menus must never meet).
function horizontalShift({ x, width: triggerWidth }: Rect, width: number, limits: Limits, align: PopoverAlign, outer: Pick<Limits, 'left' | 'right'>): number {
  const center = x + triggerWidth / 2
  const aligned = align === 'left' ? x : align === 'right' ? x + triggerWidth - width : center - width / 2
  const centred = (limits.left + limits.right - width) / 2
  const onScreen = width <= outer.right - outer.left ? Math.min(Math.max(centred, outer.left), outer.right - width) : centred
  const inside = width <= limits.right - limits.left ? Math.min(Math.max(aligned, limits.left), limits.right - width) : onScreen
  if (Math.round(inside) === Math.round(aligned)) return 0
  const leastLeft = center + Math.min(CARET_CLEARANCE, aligned + width - center) - width
  const mostLeft = center - Math.min(CARET_CLEARANCE, center - aligned)
  return Math.round(Math.min(Math.max(inside, leastLeft), mostLeft) - aligned)
}

// A 180° turn, about any point, reverses both axes: the same rect and limits read from the far side.
const mirrorRect = ({ x, y, width, height }: Rect, windowWidth: number, windowHeight: number): Rect => ({ height, width, x: windowWidth - x - width, y: windowHeight - y - height })
const mirrorLimits = ({ left, top, right, bottom }: Limits, windowWidth: number, windowHeight: number): Limits => ({ bottom: windowHeight - top, left: windowWidth - right, right: windowWidth - left, top: windowHeight - bottom })

const samePlacement = (a: Placement, b: Placement) => a.align === b.align && a.verticalAlign === b.verticalAlign && a.maxHeight === b.maxHeight && a.side === b.side && a.sideOffset === b.sideOffset && a.shift === b.shift && a.width === b.width

interface PlacementSettings extends PlacementOptions {
  bounds?: RefObject<ViewInstance | null>
  zone?: PlacementZone | null
}

// useAutoAlign and useZoneClampedAlign, which differ only in what they hand in. See useAutoAlign.
export function usePlacement(open: boolean, contentWidth: number, contentHeight: number, { bounds: ownBounds, zone, beside = false, minWidth, heightAt }: PlacementSettings): AlignResult {
  const triggerRef = useRef<ViewInstance>(null)
  // The latest heightAt, read when placing rather than a dependency, so a caller's inline function doesn't
  // re-measure every render.
  const heightAtRef = useRef(heightAt)
  useLayoutEffect(() => {
    heightAtRef.current = heightAt
  })
  // A PopoverBoundsProvider's view (a scrolling list the popover hangs in) where no bounds are given.
  const providedBounds = usePopoverBounds()
  const bounds = ownBounds ?? providedBounds
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  // The context, not useSafeAreaInsets(), which throws without a SafeAreaProvider: a popover drawn
  // outside one keeps clear of the window's edges alone.
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS
  const [placement, setPlacement] = useState<Placement>({ align: 'center', maxHeight: contentHeight, verticalAlign: 'below' })
  // False from the instant `open` goes true until this open's own measurement actually lands -
  // measureInWindow resolves via a native callback, not synchronously, so there's a real gap where
  // the placement still holds whatever a *previous* open last measured (or the plain 'center'/
  // 'below' guess, the very first time). Left ungated, the popover would mount and paint at that
  // stale/guessed position for one frame, then visibly jump the instant the real measurement lands
  // - the caller is expected to hold the popover itself hidden (not just unmeasured content) until
  // this flips true, which is what actually avoids the flash rather than just relocating it.
  const [measured, setMeasured] = useState(false)
  // Detects the false->true edge of `open` *during render* (React's "adjusting state during render"
  // pattern) rather than in the effect below, specifically so `measured` is already false by the
  // time this same render commits - an effect-based reset would still let one frame paint at the
  // stale/guessed placement before the reset (and the eventual re-measurement) caught up.
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) setMeasured(false)
  }

  const { top: insetTop, right: insetRight, bottom: insetBottom, left: insetLeft } = insets
  // The zone as plain values: a layout builds a new bounds object on every render of its own.
  const rectLeft = zone?.rect?.left
  const rectTop = zone?.rect?.top
  const rectRight = zone?.rect?.right
  const rectBottom = zone?.rect?.bottom
  const sharedEdgeY = zone?.sharedEdgeY
  const sharedMidY = zone?.sharedMidY
  const zoneSide = zone?.zoneSide
  const rotated = zone?.rotated ?? false

  // Re-measures whenever `open` flips true, and also if the content size, the window, the insets,
  // the bounds or the zone change while already open - e.g. a live window resize, or the device
  // being physically turned while the popover is showing - so it never goes stale while the popover
  // is actually showing. `measured` only resets on a genuine (re)open, via the render-phase check
  // above - not here on every re-measure, so an already-visible popover never flickers hidden again
  // just because the window resized (or rotated) under it. (The measurement lives in the effect
  // itself, not a useCallback, so the bounds view is read when it runs.)
  useEffect(() => {
    if (!open) return
    const place = (outer: Limits) => (x: number, y: number, width: number, height: number) => {
      // Inside the safe area (and the bounds), then the zone: a whole rectangle (a party quarter),
      // or the shared row's edge on the side it sits (face to face, or side by side). Where the zone
      // reports the shared row's middle (zones above and below it), the band's side runs to that
      // instead: a player's own menu may cover their half of the band, never past its middle, so it
      // never meets a menu opened from the other side (Jay, 2026-12-12, of the shell's setup page, the
      // near row's menus cut short by the Players button: "Yes, whole band", then the middle of it once
      // two opposite players' menus met in the band).
      const edges = { ...outer }
      const bandEdge = sharedMidY ?? (rectLeft !== undefined ? undefined : sharedEdgeY)
      if (rectLeft !== undefined && rectTop !== undefined && rectRight !== undefined && rectBottom !== undefined) {
        edges.left = Math.max(edges.left, rectLeft)
        edges.top = Math.max(edges.top, zoneSide === 'belowShared' && bandEdge !== undefined ? bandEdge : rectTop)
        edges.right = Math.min(edges.right, rectRight)
        edges.bottom = Math.min(edges.bottom, zoneSide === 'aboveShared' && bandEdge !== undefined ? bandEdge : rectBottom)
      } else if (bandEdge !== undefined) {
        if (zoneSide === 'belowShared') edges.top = Math.max(edges.top, bandEdge)
        else edges.bottom = Math.min(edges.bottom, bandEdge)
      }
      let limits: Limits = { bottom: edges.bottom - EDGE_MARGIN, left: edges.left + EDGE_MARGIN, right: edges.right - EDGE_MARGIN, top: edges.top + EDGE_MARGIN }
      let trigger: Rect = { height, width, x, y }
      // measureInWindow reports where the trigger is drawn, after every turn above it (React Native's
      // DOM measureInWindow asks for the transform, `includeTransform: true`, and the web reads the
      // drawn box). A zone turned 180° draws PopoverBody's 'below' above its trigger and its 'right'
      // on its left, so the decision is made from that player's side: the trigger and the limits
      // mirrored, giving the labels PopoverBody needs as they are.
      // The safe area's own sides, which even a box wider than its room stays inside
      let sides = { left: outer.left, right: outer.right }
      if (rotated) {
        trigger = mirrorRect(trigger, windowWidth, windowHeight)
        limits = mirrorLimits(limits, windowWidth, windowHeight)
        sides = { left: windowWidth - outer.right, right: windowWidth - outer.left }
      }
      // Narrowed where the caller allows it (minWidth), as far as its floor, only where the box doesn't fit its
      // zone even with the room's margins: a box a little wider than its room runs into them, centred, as it
      // always has (a party's quarters at 483 wide keep their 220), and one wider than the zone itself (two side
      // by side halves in a narrow window) would meet the next zone's, so it's drawn at the room's width. The
      // widths are the same either way round, so this is before or after the mirroring alike.
      const room = Math.floor(limits.right - limits.left)
      const fitsZone = contentWidth <= edges.right - edges.left
      const boxWidth = minWidth !== undefined && !fitsZone ? Math.max(minWidth, room) : contentWidth
      const narrowed = boxWidth !== contentWidth
      const boxHeight = narrowed && heightAtRef.current ? heightAtRef.current(boxWidth) : contentHeight
      const placed = placePopover(trigger, { height: boxHeight, width: boxWidth }, limits, beside, sides)
      const next = narrowed ? { ...placed, width: boxWidth } : placed
      setPlacement((prev) => (samePlacement(prev, next) ? prev : next))
      setMeasured(true)
    }
    const screen: Limits = { bottom: windowHeight - insetBottom, left: insetLeft, right: windowWidth - insetRight, top: insetTop }
    const boundsView = bounds?.current
    if (!boundsView) {
      triggerRef.current?.measureInWindow(place(screen))
      return
    }
    boundsView.measureInWindow((x, y, width, height) => {
      // Kept inside the safe area: a bounds view running past it doesn't make room past it.
      triggerRef.current?.measureInWindow(place({ bottom: Math.min(y + height, screen.bottom), left: Math.max(x, screen.left), right: Math.min(x + width, screen.right), top: Math.max(y, screen.top) }))
    })
  }, [open, contentWidth, contentHeight, windowWidth, windowHeight, insetTop, insetRight, insetBottom, insetLeft, bounds, rectLeft, rectTop, rectRight, rectBottom, sharedEdgeY, sharedMidY, zoneSide, rotated, beside, minWidth])

  return { ...placement, measured, triggerRef }
}

// Measures a trigger's on-screen position (via measureInWindow) and picks where a popover of
// `contentWidth`×`contentHeight` opens from it without crossing the safe area (the device's insets,
// read from react-native-safe-area-context's provider, plus a 12pt margin): below it if the whole
// popover fits there, else above it if it fits there, else (with `options.beside`) to its left or
// right, else whichever of above and below has more room. Horizontally, above or below, it prefers
// centred and flips to 'left'/'right' when that runs past one side. See placePopover above.
//
// Also returns `maxHeight`: the room the popover actually has where it opens. When nothing has room
// for the whole of it, that's less than `contentHeight`, and the caller is expected to cap its
// content to this and let it scroll instead of running into the safe area - this hook only decides
// where the popover opens, not how its content copes with running out of room, since that's
// presentation-specific (a menu scrolls its rows; other content might reasonably do something else).
//
// Re-measures on every open (not continuously) - the trigger's screen position can't change while
// its own popover is showing anyway, so there's nothing to gain from tracking it beyond that.
//
// `bounds` is a View the popover can't leave, when that's narrower or shorter than the window: a
// scroll view the trigger sits in clips its popover at the scroll view's edges, so a popover
// centred against the window can be cut off by a column narrower than it (a roster capped to a
// column in a wide window). With it the room on every side is measured to the bounds' edges
// instead of the window's (measured the same way as the trigger). Omitted, it's a
// PopoverBoundsProvider's view where there is one (popoverBounds.ts), else the window.
// Annotated as AlignResult rather than inferred: the declaration build prints an inferred ref type
// with the legacy types' name for it (`RefObject<View>`), which the strict types read as a ref to
// the View function.
export function useAutoAlign(open: boolean, contentWidth: number, contentHeight: number, bounds?: RefObject<ViewInstance | null>, options?: PlacementOptions): AlignResult {
  return usePlacement(open, contentWidth, contentHeight, { ...options, bounds })
}
