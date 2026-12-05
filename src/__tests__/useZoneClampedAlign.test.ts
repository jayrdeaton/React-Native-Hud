import { useZoneBounds, type ZoneBounds } from '@tastic/split-screen'
import { act, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'

import { type ViewInstance } from '../useAutoAlign'
import { useZoneClampedAlign } from '../useZoneClampedAlign'

// Same fixed mocked useWindowDimensions (402x874), 12px EDGE_MARGIN and 8px trigger gap this file's
// sibling useAutoAlign.test.ts already documents and works its own geometry out against - every
// number below is worked out against those same constants, with no insets unless a test hands some
// in through SafeAreaInsetsContext.

// Same stand-in useAutoAlign.test.ts uses for the trigger ref a real <View> would attach -
// renderHook never mounts one, so triggerRef.current is otherwise always null. measureInWindow
// fires its callback synchronously here, which is what lets the measurement settle within the
// same act().
const fakeTrigger = (x: number, y: number, width: number, height: number) =>
  ({
    measureInWindow: (cb: (x: number, y: number, width: number, height: number) => void) => cb(x, y, width, height)
  }) as unknown as ViewInstance

function openIn(zone: ZoneBounds | null, trigger: [number, number, number, number], content: [number, number], options: { beside?: boolean; insets?: { top: number; right: number; bottom: number; left: number } } = {}) {
  ;(useZoneBounds as jest.Mock).mockReturnValue(zone)
  const wrapper = options.insets ? ({ children }: { children: ReactNode }) => createElement(SafeAreaInsetsContext.Provider, { value: options.insets! }, children) : undefined
  const { result, rerender } = renderHook(({ open }) => useZoneClampedAlign(open, content[0], content[1], { beside: options.beside }), { initialProps: { open: false }, wrapper })
  result.current.triggerRef.current = fakeTrigger(...trigger)
  act(() => rerender({ open: true }))
  return result.current
}

describe('useZoneClampedAlign', () => {
  afterEach(() => (useZoneBounds as jest.Mock).mockReturnValue(null))

  it("is useAutoAlign's placement when there is no zone (useZoneBounds returns null)", () => {
    // useZoneBounds mocks to null by default (see src/__mocks__/tastic-split-screen.ts). Same trigger
    // and content as useAutoAlign.test.ts's own "stays below" case: roomBelow = 862 - 120 - 8 = 734.
    const placed = openIn(null, [100, 100, 20, 20], [100, 100])

    expect(useZoneBounds).toHaveBeenCalled()
    expect(placed.measured).toBe(true)
    expect(placed.align).toBe('center')
    expect(placed.verticalAlign).toBe('below')
    expect(placed.maxHeight).toBe(734)
  })

  it('stays on the away-from-shared-row side when the content fits there', () => {
    // belowShared: the shared row's edge (90) bounds the room above, the screen the room below.
    // Below: 862 - 120 - 8 = 734, which holds 50.
    const placed = openIn({ sharedEdgeY: 90, zoneSide: 'belowShared', rotated: false }, [100, 100, 20, 20], [100, 50])

    expect(placed.measured).toBe(true)
    expect(placed.verticalAlign).toBe('below')
    expect(placed.maxHeight).toBe(734)
  })

  it("opens toward the shared row when it doesn't fit away from it, stopping short of the row", () => {
    // belowShared, trigger near the bottom of the zone: below has 862 - 820 - 8 = 34, above
    // 800 - 8 - (100 + 12) = 680, short of the window's 780.
    const placed = openIn({ sharedEdgeY: 100, zoneSide: 'belowShared', rotated: false }, [100, 800, 20, 20], [100, 100])

    expect(placed.measured).toBe(true)
    expect(placed.verticalAlign).toBe('above')
    expect(placed.maxHeight).toBe(680)
  })

  // Player 2 face to face: the top half, turned 180° to face them across the table, its shared row
  // below it. PopoverBody's 'below' is drawn toward player 2 (up the screen) and its 'right' to the
  // trigger's left, so the placement is decided from their side.
  describe("player 2's turned half", () => {
    const p2Zone: ZoneBounds = { sharedEdgeY: 400, zoneSide: 'aboveShared', rotated: true }

    it('opens toward player 2 (local below, up the screen) when it fits, kept short of the screen edge', () => {
      // Trigger at y 300..344. Toward player 2 (up): 300 - 8 - 12 = 280; toward the row: 388 - 344 - 8 = 36.
      const placed = openIn(p2Zone, [100, 300, 44, 44], [100, 200])
      expect(placed.verticalAlign).toBe('below')
      expect(placed.maxHeight).toBe(280)
    })

    it("keeps clear of the inset at player 2's end of the table", () => {
      // The status bar's 62 is at the top of the screen, player 2's end: 300 - 8 - 74 = 218, not 280.
      const placed = openIn(p2Zone, [100, 300, 44, 44], [100, 210], { insets: { top: 62, right: 0, bottom: 34, left: 0 } })
      expect(placed.verticalAlign).toBe('below')
      expect(placed.maxHeight).toBe(218)
    })

    it('mirrors align: a trigger at the right end of the screen still grows toward the middle', () => {
      // Drawn at x 346..390, the box can't centre on it. Seen from player 2 that end is their left, so
      // it's 'left' in their frame: flush with the trigger's left edge as they see it (its right edge
      // as drawn), growing to their right, which is drawn toward the middle of the screen.
      const placed = openIn(p2Zone, [346, 300, 44, 44], [200, 100])
      expect(placed.align).toBe('left')
    })

    it('opens beside, inside the half and the safe area, on the side that has room', () => {
      // 250 fits neither up (218) nor down (36). On the screen the trigger at x 100..144 has 100 - 20 = 80
      // to its left and 390 - 152 = 238 to its right; seen from player 2 that right is their left.
      // Laid from their side, the box's bottom (as drawn) stops at the shared row's edge less 12 (388), so
      // its top (as drawn) is 138, inside the status bar's 74. In their frame: its top is 874 - 388 = 486,
      // the trigger's 874 - 344 = 530, so it sits 44 above the trigger's top.
      const placed = openIn(p2Zone, [100, 300, 44, 44], [200, 250], { beside: true, insets: { top: 62, right: 0, bottom: 34, left: 0 } })
      expect(placed.side).toBe('left')
      expect(placed.sideOffset).toBe(-44)
      expect(placed.maxHeight).toBe(800 - 486)
    })
  })

  it('keeps a party popover inside its quarter and mirrors both axes for a turned far-side seat', () => {
    // Quarter 0..400 x 0..400, the trigger in its lower right corner as drawn. Seen from the far seat
    // that's their upper left: aligned to the trigger's left edge as they see it, and opening toward
    // them (local below) as far as the screen's edge, which in their frame is 862 against the
    // trigger's bottom at 874 - 300 = 574: 862 - 574 - 8 = 280.
    const placed = openIn({ rect: { left: 0, top: 0, right: 400, bottom: 400 }, sharedEdgeY: 200, zoneSide: 'aboveShared', rotated: true }, [350, 300, 44, 44], [120, 100])

    expect(placed.align).toBe('left')
    expect(placed.verticalAlign).toBe('below')
    expect(placed.maxHeight).toBe(280)
    expect(placed.measured).toBe(true)
  })

  it('re-places when the zone arrives after the menu opened', () => {
    ;(useZoneBounds as jest.Mock).mockReturnValue(null)
    const { result, rerender } = renderHook(({ open }) => useZoneClampedAlign(open, 100, 100), { initialProps: { open: false } })
    result.current.triggerRef.current = fakeTrigger(100, 800, 20, 20)
    act(() => rerender({ open: true }))
    expect(result.current.maxHeight).toBe(780)

    ;(useZoneBounds as jest.Mock).mockReturnValue({ sharedEdgeY: 100, zoneSide: 'belowShared', rotated: false })
    act(() => rerender({ open: true }))
    expect(result.current.maxHeight).toBe(680)
  })
})
