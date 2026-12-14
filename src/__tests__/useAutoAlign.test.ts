import { act, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { placePopover, useAutoAlign, type ViewInstance } from '../useAutoAlign'

// The mocked useWindowDimensions is fixed at width 402 / height 874 (see
// src/__mocks__/react-native.ts), useAutoAlign keeps a 12px EDGE_MARGIN inside the safe area (no
// insets unless a test provides some through SafeAreaInsetsContext), and a popover sits 8px off its
// trigger (PopoverBody's margin). All the geometry chosen below is worked out against those numbers.

// Manually stands in for the trigger ref a real <View> would attach - renderHook never mounts one,
// so triggerRef.current is otherwise always null and measure() would no-op. measureInWindow fires
// its callback synchronously here (unlike the real native bridge), which is what lets `measured`
// settle to true within the same act() as the render that triggers it.
const fakeTrigger = (x: number, y: number, width: number, height: number) =>
  ({
    measureInWindow: (cb: (x: number, y: number, width: number, height: number) => void) => cb(x, y, width, height)
  }) as unknown as ViewInstance

// An iPhone's insets (the Dynamic Island's status bar on top, the home indicator below), handed in
// the way a SafeAreaProvider does.
const PHONE_INSETS = { top: 62, right: 0, bottom: 34, left: 0 }
const withInsets =
  (insets: typeof PHONE_INSETS) =>
  ({ children }: { children: ReactNode }) =>
    createElement(SafeAreaInsetsContext.Provider, { value: insets }, children)

// Opens a fresh hook on a trigger at the given rect and returns its settled result.
function openOn(trigger: [number, number, number, number], content: [number, number], options: { insets?: typeof PHONE_INSETS; beside?: boolean } = {}) {
  const wrapper = options.insets ? withInsets(options.insets) : undefined
  const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, content[0], content[1], undefined, { beside: options.beside }), { initialProps: { open: false }, wrapper })
  result.current.triggerRef.current = fakeTrigger(...trigger)
  act(() => rerender({ open: true }))
  return result.current
}

describe('useAutoAlign', () => {
  // A popover inside a scroll view is clipped at its edges, so with `bounds` the room on every side
  // is measured to the bounds' edges instead of the window's (a roster in a column capped in a wide
  // window). The column here runs x 100-300, y 300-600, inside the 402 x 874 window.
  describe('bounds', () => {
    const column = () => ({ current: fakeTrigger(100, 300, 200, 300) })

    it("aligns against the bounds' sides, not the window's", () => {
      // centerX 120: the window has room for a 100-wide popover either side (70 > 12), the column
      // doesn't on the left (70 < 100 + 12), so it opens to the right of the trigger's left edge.
      const bounds = column()
      const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100, bounds), { initialProps: { open: false } })
      result.current.triggerRef.current = fakeTrigger(110, 400, 20, 20)
      act(() => rerender({ open: true }))
      expect(result.current.align).toBe('left')

      const right = column()
      const second = renderHook(({ open }) => useAutoAlign(open, 100, 100, right), { initialProps: { open: false } })
      second.result.current.triggerRef.current = fakeTrigger(270, 400, 20, 20)
      act(() => second.rerender({ open: true }))
      expect(second.result.current.align).toBe('right')
    })

    it("measures the room above and below to the bounds' top and bottom", () => {
      // Below the trigger: 600 - 12 - 540 - 8 = 40 (the window would give 314); above: 520 - 8 - 300 - 12 = 200.
      const bounds = column()
      const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100, bounds), { initialProps: { open: false } })
      result.current.triggerRef.current = fakeTrigger(190, 520, 20, 20)
      act(() => rerender({ open: true }))
      expect(result.current.verticalAlign).toBe('above')
      expect(result.current.maxHeight).toBe(200)
    })

    it('keeps bounds that run past the window to the window', () => {
      const bounds = { current: fakeTrigger(-50, -100, 600, 2000) }
      const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100, bounds), { initialProps: { open: false } })
      result.current.triggerRef.current = fakeTrigger(350, 100, 20, 20)
      act(() => rerender({ open: true }))
      // The same as with no bounds: 410 > 390 on the right, and 874 - 12 - 120 - 8 below.
      expect(result.current.align).toBe('right')
      expect(result.current.maxHeight).toBe(734)
    })

    it('uses the window while the bounds view is not mounted', () => {
      const bounds = { current: null }
      const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100, bounds), { initialProps: { open: false } })
      result.current.triggerRef.current = fakeTrigger(110, 400, 20, 20)
      act(() => rerender({ open: true }))
      expect(result.current.measured).toBe(true)
      expect(result.current.align).toBe('center')
    })
  })

  it('starts with the unmeasured defaults before ever opening', () => {
    const { result } = renderHook(() => useAutoAlign(false, 100, 100))

    expect(result.current.measured).toBe(false)
    expect(result.current.align).toBe('center')
    expect(result.current.verticalAlign).toBe('below')
  })

  it('flips align to right when the measured rect overflows the right edge only', () => {
    // centerX = 350 + 10 = 360. overflowsRight: 360 + 50 = 410 > 402 - 12 (390) -> true.
    // overflowsLeft: 360 - 50 = 310, not < 12 -> false.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(350, 100, 20, 20)
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.align).toBe('right')
  })

  it('flips align to left when the measured rect overflows the left edge only', () => {
    // centerX = 10 + 10 = 20. overflowsLeft: 20 - 50 = -30 < 12 -> true.
    // overflowsRight: 20 + 50 = 70, not > 390 -> false.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(10, 100, 20, 20)
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.align).toBe('left')
  })

  it('falls back to center when the content is wide enough to overflow both edges at once', () => {
    // A trigger dead-center on screen with content wider than the whole window overflows both
    // sides simultaneously -> the documented least-bad fallback is 'center'.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 600, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(191, 100, 20, 20) // centerX = 201, screen center
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.align).toBe('center')
  })

  it('flips verticalAlign to above when the content does not fit below and fits above', () => {
    // Trigger near the bottom of the 874-tall screen: y=800, height=20 -> bottom edge 820.
    // roomBelow = 874 - 12 - 820 - 8 = 34. roomAbove = 800 - 8 - 12 = 780.
    // contentHeight(100) doesn't fit in 34 and does in 780 -> 'above'.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(100, 800, 20, 20)
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.verticalAlign).toBe('above')
    expect(result.current.maxHeight).toBe(780)
  })

  it('stays below in the common case where there is enough room below, with maxHeight reflecting that room', () => {
    // y=100, height=20 -> bottom edge 120. roomBelow = 874 - 12 - 120 - 8 = 734.
    // contentHeight(100) fits in it, so it stays 'below' regardless of roomAbove.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(100, 100, 20, 20)
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.verticalAlign).toBe('below')
    expect(result.current.maxHeight).toBe(734)
  })

  it('clamps maxHeight to zero rather than a negative number when the picked side has no room at all', () => {
    // Trigger spans almost the entire screen height (y=0, height=900, past the 874 window height),
    // leaving negative room on both sides: roomBelow = 862 - 900 - 8 = -46, roomAbove = 0 - 8 - 12 = -20.
    // contentHeight(5) fits neither, and roomAbove(-20) > roomBelow(-46)
    // -> picks 'above', and Math.max(roomAbove, 0) clamps the negative room to 0.
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 5), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(100, 0, 20, 900)
    act(() => rerender({ open: true }))

    expect(result.current.measured).toBe(true)
    expect(result.current.verticalAlign).toBe('above')
    expect(result.current.maxHeight).toBe(0)
  })

  it('resets measured to false on the render where open flips back to true after closing, then re-measures synchronously', () => {
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 100, 100), {
      initialProps: { open: false }
    })

    result.current.triggerRef.current = fakeTrigger(100, 100, 20, 20)
    act(() => rerender({ open: true }))
    expect(result.current.measured).toBe(true)

    // Closing doesn't reset `measured` on its own (the reset only fires on the false->true edge,
    // per the render-phase check in the source) - it simply stays at whatever the last open
    // measured, since nothing re-renders its consumer once closed anyway.
    act(() => rerender({ open: false }))
    expect(result.current.measured).toBe(true)

    // Reopening is the edge that resets it - false on this render, then true again once the
    // (synchronous, in this mocked setup) measureInWindow callback fires inside the same act().
    result.current.triggerRef.current = fakeTrigger(10, 10, 20, 20)
    act(() => rerender({ open: true }))
    expect(result.current.measured).toBe(true)
  })

  it('re-measures when contentWidth/contentHeight change while still open, updating align, verticalAlign and maxHeight', () => {
    const { result, rerender } = renderHook(({ open, contentWidth, contentHeight }: { open: boolean; contentWidth: number; contentHeight: number }) => useAutoAlign(open, contentWidth, contentHeight), {
      initialProps: { open: false, contentWidth: 100, contentHeight: 100 }
    })

    // Initial open: trigger near the top-left-ish center, narrow/short content -> fits, so
    // align stays 'center' and verticalAlign stays 'below'.
    // centerX = 300 + 10 = 310. overflowsRight: 310 + 50 = 360 > 390? no. overflowsLeft: 310 - 50 = 260 < 12? no.
    // bottom edge = 120, roomBelow = 862 - 120 - 8 = 734. contentHeight(100) fits -> below.
    result.current.triggerRef.current = fakeTrigger(300, 100, 20, 20)
    act(() => rerender({ open: true, contentWidth: 100, contentHeight: 100 }))

    expect(result.current.align).toBe('center')
    expect(result.current.verticalAlign).toBe('below')
    expect(result.current.maxHeight).toBe(734)

    // Still open: widen and heighten the content, and reconfigure the fake measurement to a
    // trigger near the bottom of the screen. The memoized `measure` callback's identity changes
    // because contentWidth/contentHeight changed, so the effect re-runs and re-measures even
    // though `open` itself didn't change.
    // centerX = 310 (same). overflowsRight: 310 + 100 = 410 > 390 -> true. overflowsLeft: 310 - 100 = 210 < 12? no -> 'right'.
    // bottom edge = 820, roomBelow = 862 - 820 - 8 = 34, roomAbove = 800 - 8 - 12 = 780.
    // contentHeight(100) doesn't fit in 34 and does in 780 -> 'above', maxHeight = 780.
    result.current.triggerRef.current = fakeTrigger(300, 800, 20, 20)
    act(() => rerender({ open: true, contentWidth: 200, contentHeight: 100 }))

    expect(result.current.align).toBe('right')
    expect(result.current.verticalAlign).toBe('above')
    expect(result.current.maxHeight).toBe(780)
  })

  // Jay, 2026-12-05, on an iPhone: Disc Hockey's Match rules menu (about 560 tall) opened up from the
  // dial row (trigger at y 418) into the room up to the window's top, its title under the clock.
  describe('the safe area', () => {
    it('keeps the room above to under the top inset', () => {
      // Above: 700 - 8 - (62 + 12) = 618, not the window's 680; below: 874 - 34 - 12 - 720 - 8 = 100.
      // 650 fits neither, so it opens above, capped under the status bar.
      const placed = openOn([100, 700, 20, 20], [100, 650], { insets: PHONE_INSETS })
      expect(placed.verticalAlign).toBe('above')
      expect(placed.maxHeight).toBe(618)
    })

    it('keeps the room below to over the bottom inset', () => {
      // Below: 828 - 120 - 8 = 700 (the window's 734); 720 doesn't fit, above has 100 - 8 - 74 = 18.
      const placed = openOn([100, 100, 20, 20], [100, 720], { insets: PHONE_INSETS })
      expect(placed.verticalAlign).toBe('below')
      expect(placed.maxHeight).toBe(700)
    })

    it("opens the Match rules menu below, not into the status bar, when it can't open beside", () => {
      // Below: 828 - 462 - 8 = 358; above: 418 - 8 - 74 = 336. Neither holds 560: the bigger, capped.
      const placed = openOn([346, 418, 44, 44], [200, 560], { insets: PHONE_INSETS })
      expect(placed.verticalAlign).toBe('below')
      expect(placed.maxHeight).toBe(358)
      expect(placed.side).toBeUndefined()
    })

    it('keeps clear of a side inset', () => {
      // A phone sideways with its notch on the left: centerX 80 - 50 = 30 runs past 59 + 12 = 71.
      const placed = openOn([70, 100, 20, 20], [100, 100], { insets: { top: 0, right: 59, bottom: 21, left: 59 } })
      expect(placed.align).toBe('left')
    })

    it("keeps the window's edges outside a SafeAreaProvider", () => {
      const placed = openOn([100, 700, 20, 20], [100, 650])
      expect(placed.verticalAlign).toBe('above')
      expect(placed.maxHeight).toBe(680)
    })
  })

  describe('beside the trigger', () => {
    it('opens a menu too tall for above or below on the side with room, centred on the trigger', () => {
      // The Match rules dial at the row's right end: 346 - 8 - 12 = 326 on its left, none on its right.
      // Centred on the trigger's middle (440) its top is 160, inside 74..(828 - 560).
      const placed = openOn([346, 418, 44, 44], [200, 560], { insets: PHONE_INSETS, beside: true })
      expect(placed.side).toBe('left')
      expect(placed.sideOffset).toBe(160 - 418)
      expect(placed.maxHeight).toBe(828 - 160)
    })

    it('opens on the right of a trigger at the left end', () => {
      const placed = openOn([12, 418, 44, 44], [200, 560], { insets: PHONE_INSETS, beside: true })
      expect(placed.side).toBe('right')
    })

    it('slides down to stay under the top inset', () => {
      // Centred on 122 its top would be -228; it stops at 74, 26 above the trigger's top.
      const placed = openOn([20, 100, 44, 44], [200, 700], { insets: PHONE_INSETS, beside: true })
      expect(placed.side).toBe('right')
      expect(placed.sideOffset).toBe(-26)
      expect(placed.maxHeight).toBe(828 - 74)
    })

    it('slides up to stay over the bottom inset', () => {
      // Centred on 772 its bottom would be 1122; it stops at 828, so its top is 828 - 700 = 128.
      const placed = openOn([20, 750, 44, 44], [200, 700], { insets: PHONE_INSETS, beside: true })
      expect(placed.sideOffset).toBe(128 - 750)
      expect(placed.maxHeight).toBe(700)
    })

    it('caps a menu taller than the whole safe area to it, to scroll', () => {
      const placed = openOn([20, 400, 44, 44], [200, 900], { insets: PHONE_INSETS, beside: true })
      expect(placed.side).toBe('right')
      expect(placed.sideOffset).toBe(74 - 400)
      expect(placed.maxHeight).toBe(828 - 74)
    })

    it('still opens below or above when the whole menu fits there', () => {
      const below = openOn([346, 100, 44, 44], [200, 560], { insets: PHONE_INSETS, beside: true })
      expect([below.verticalAlign, below.side]).toEqual(['below', undefined])
      const above = openOn([346, 750, 44, 44], [200, 560], { insets: PHONE_INSETS, beside: true })
      expect([above.verticalAlign, above.side]).toEqual(['above', undefined])
    })

    it('falls back to the bigger of above and below where neither side is wide enough (a dial mid-row)', () => {
      // 179 - 8 - 12 = 159 either side, for a 200-wide menu.
      const placed = openOn([179, 418, 44, 44], [200, 560], { insets: PHONE_INSETS, beside: true })
      expect(placed.side).toBeUndefined()
      expect(placed.verticalAlign).toBe('below')
      expect(placed.maxHeight).toBe(358)
    })

    it('stays above and below without the option', () => {
      expect(openOn([346, 418, 44, 44], [200, 560], { insets: PHONE_INSETS }).side).toBeUndefined()
    })
  })

  describe('placePopover', () => {
    const limits = { left: 12, top: 74, right: 390, bottom: 828 }

    it('prefers below, then above, then beside, then the bigger room', () => {
      expect(placePopover({ x: 100, y: 100, width: 44, height: 44 }, { width: 200, height: 100 }, limits, true).verticalAlign).toBe('below')
      expect(placePopover({ x: 100, y: 700, width: 44, height: 44 }, { width: 200, height: 100 }, limits, true).verticalAlign).toBe('above')
      expect(placePopover({ x: 346, y: 418, width: 44, height: 44 }, { width: 200, height: 560 }, limits, true).side).toBe('left')
      expect(placePopover({ x: 346, y: 418, width: 44, height: 44 }, { width: 200, height: 560 }, limits, false)).toEqual({ align: 'right', maxHeight: 358, verticalAlign: 'below' })
    })

    // Kept inside its room sideways, where a zone gives one: a menu in its own quarter or half (Jay, 2026-12-12: two players' menus
    // must never meet).
    it('slides a box that runs past one side back inside, by as little as it takes', () => {
      // A half 12..220, the trigger 30..170: centered runs past the left, so 'left', 30..230, 10 past the right
      const half = { left: 12, top: 74, right: 220, bottom: 828 }
      expect(placePopover({ x: 30, y: 100, width: 140, height: 44 }, { width: 200, height: 100 }, half, false)).toEqual({ align: 'left', maxHeight: 676, shift: -10, verticalAlign: 'below' })
      // One that fits as aligned stays put
      expect(placePopover({ x: 30, y: 100, width: 140, height: 44 }, { width: 180, height: 100 }, half, false).shift).toBeUndefined()
    })

    it('centres a box wider than its room on the room, not on its trigger', () => {
      // A quarter's room 12..229.5, the trigger 31..171, a 220 menu: (12 + 229.5 - 220) / 2 = 10.75, from 31: -20
      const quarter = { left: 12, top: 74, right: 229.5, bottom: 828 }
      expect(placePopover({ x: 31, y: 100, width: 140, height: 44 }, { width: 220, height: 100 }, quarter, false).shift).toBe(-20)
    })

    it("keeps a box much wider than its room inside the screen's own sides", () => {
      // Two side by side halves in a 422 window, the line at 211: the left half's room 12..199 is 187 for a 220 menu.
      // Centred on the room it would start at -4.5, past the screen; it stops at the screen's side, 0, instead.
      const leftRoom = { left: 12, top: 74, right: 199, bottom: 828 }
      expect(placePopover({ x: 16, y: 100, width: 140, height: 44 }, { width: 220, height: 100 }, leftRoom, false, { left: 0, right: 422 }).shift).toBe(-16)
      // Without the screen's sides (a caller giving none) the room's own are used, and it's centred: -4.5 from 16, rounded
      expect(placePopover({ x: 16, y: 100, width: 140, height: 44 }, { width: 220, height: 100 }, leftRoom, false).shift).toBe(-20)
    })

    it('never slides a box so far its caret leaves the straight edge', () => {
      // The trigger 180..220 (its middle 200) at a room's right edge, 200: 'right', 120..220, would slide to 100..200, its
      // caret on the corner. It goes no further than keeps the caret as far in as it was, 20, so it stays put.
      const room = { left: 12, top: 74, right: 200, bottom: 828 }
      expect(placePopover({ x: 180, y: 100, width: 40, height: 44 }, { width: 100, height: 100 }, room, false).shift).toBeUndefined()
      // The trigger 150..200 (its middle 175) and a room to 190: 'right', 100..200, slides only to 99..199, its caret 24 in,
      // not the 10 that would have fit it
      const shorter = { ...room, right: 190 }
      expect(placePopover({ x: 150, y: 100, width: 50, height: 44 }, { width: 100, height: 100 }, shorter, false)).toMatchObject({ align: 'right', shift: -1 })
    })

    it('picks the side with more room when both are wide enough', () => {
      const wide = { left: 12, top: 74, right: 1012, bottom: 828 }
      expect(placePopover({ x: 300, y: 418, width: 44, height: 44 }, { width: 200, height: 760 }, wide, true).side).toBe('right')
      expect(placePopover({ x: 700, y: 418, width: 44, height: 44 }, { width: 200, height: 760 }, wide, true).side).toBe('left')
    })
  })
})
