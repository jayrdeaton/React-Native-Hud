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

function openIn(zone: ZoneBounds | null, trigger: [number, number, number, number], content: [number, number], options: { beside?: boolean; minWidth?: number; heightAt?: (width: number) => number; insets?: { top: number; right: number; bottom: number; left: number } } = {}) {
  ;(useZoneBounds as jest.Mock).mockReturnValue(zone)
  const wrapper = options.insets ? ({ children }: { children: ReactNode }) => createElement(SafeAreaInsetsContext.Provider, { value: options.insets! }, children) : undefined
  const { result, rerender } = renderHook(({ open }) => useZoneClampedAlign(open, content[0], content[1], { beside: options.beside, heightAt: options.heightAt, minWidth: options.minWidth }), { initialProps: { open: false }, wrapper })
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

  // Jay, 2026-12-12, of the shell's setup page, the near row's menus cut short by the Players button: "Yes, whole band".
  // A zone above or below the shared row reports its far edge, and a menu may cover the band up to it, never past it.
  describe('a zone that may cover its half of the band', () => {
    it('opens toward the middle over the band, stopping at its middle', () => {
      // Player 1 face to face, the band 300..500 (its middle 400), the trigger low: below 862 - 820 - 8 = 34; above
      // 800 - 8 - (400 + 12) = 380, where the band's near edge alone left 800 - 8 - (500 + 12) = 280
      const placed = openIn({ sharedEdgeY: 500, sharedMidY: 400, zoneSide: 'belowShared', rotated: false }, [100, 800, 20, 20], [100, 400])

      expect(placed.verticalAlign).toBe('above')
      expect(placed.maxHeight).toBe(380)
    })

    it("keeps a near quarter's menu to its own side's width, over its half of the band but not past the middle", () => {
      // Near-left quarter 0..200 x 500..874, the band 300..500, the trigger 700..744: above 700 - 8 - 412 = 280,
      // enough for 250; the band's near edge alone left 700 - 8 - 512 = 180, and it would have scrolled
      const zone: ZoneBounds = { rect: { left: 0, top: 500, right: 200, bottom: 874 }, sharedEdgeY: 500, sharedMidY: 400, zoneSide: 'belowShared', rotated: false }
      const placed = openIn(zone, [50, 700, 44, 44], [120, 250])

      expect(placed.verticalAlign).toBe('above')
      expect(placed.maxHeight).toBe(280)
      // Scrolled where even its half of the band isn't room enough
      expect(openIn(zone, [50, 700, 44, 44], [120, 500]).maxHeight).toBe(280)
    })

    it("lets a turned far quarter's menu open toward the middle over its half of the band", () => {
      // Far-left quarter 0..200 x 0..300 turned, the band 300..500, the trigger at the top edge (16..60). Mirrored to
      // the far seat's side: the trigger at 814..858 and the room toward the middle down to 874 - (400 - 12) = 486,
      // so 814 - 8 - 486 = 320, where the band's near edge alone left 814 - 8 - (874 - 288) = 220
      const placed = openIn({ rect: { left: 0, top: 0, right: 200, bottom: 300 }, sharedEdgeY: 300, sharedMidY: 400, zoneSide: 'aboveShared', rotated: true }, [100, 16, 44, 44], [120, 400])

      expect(placed.verticalAlign).toBe('above')
      expect(placed.maxHeight).toBe(320)
    })

    it("never lets two opposite players' open menus meet in the band", () => {
      // Where a menu reaches on the screen: its trigger, the 8pt gap and its room. A turned zone draws 'above' below
      // its trigger.
      const span = (trigger: [number, number, number, number], placed: { verticalAlign: string; maxHeight: number }, rotated: boolean) => {
        const [, y, , height] = trigger
        const towardTop = (placed.verticalAlign === 'above') !== rotated
        return towardTop ? { top: y - 8 - placed.maxHeight, bottom: y } : { top: y + height, bottom: y + height + 8 + placed.maxHeight }
      }
      // The right-hand quarters, the band 300..500, a long menu (eight profiles) in each, both seats at their own edge
      const near = (rect: ZoneBounds['rect']): ZoneBounds => ({ rect, sharedEdgeY: 500, sharedMidY: 400, zoneSide: 'belowShared', rotated: false })
      const nearTrigger: [number, number, number, number] = [250, 800, 140, 44]
      const nearSpan = span(nearTrigger, openIn(near({ left: 201, top: 500, right: 402, bottom: 874 }), nearTrigger, [218, 700]), false)
      const farTrigger: [number, number, number, number] = [250, 16, 140, 44]
      for (const rotated of [false, true]) {
        const far: ZoneBounds = { rect: { left: 201, top: 0, right: 402, bottom: 300 }, sharedEdgeY: 300, sharedMidY: 400, zoneSide: 'aboveShared', rotated }
        const farSpan = span(farTrigger, openIn(far, farTrigger, [218, 700]), rotated)

        // The far menu stops short of the band's middle and the near one starts past it: 388 and 412
        expect(farSpan.bottom).toBe(388)
        expect(nearSpan.top).toBe(412)
        expect(farSpan.bottom).toBeLessThan(nearSpan.top)
      }
    })
  })

  // Two side by side halves in a narrow window, each a `rect` split at the line between them: a 220 menu is wider
  // than a half's room, so with a floor it's drawn narrower to fit (Jay, 2026-12-12: "Yes, narrow them").
  describe('a box narrowed to its room', () => {
    const half = (right: number): ZoneBounds => ({ rect: { left: 0, top: 100, right, bottom: 874 }, sharedEdgeY: 100, zoneSide: 'belowShared', rotated: false })
    const trigger: [number, number, number, number] = [16, 120, 140, 44]

    it('narrows to the room, then slides inside it', () => {
      // The room 12..199 is 187: drawn 187 wide, its 'left' edge slid from the trigger's 16 back to 12
      const placed = openIn(half(211), trigger, [220, 200], { minWidth: 180 })
      expect(placed).toMatchObject({ align: 'left', shift: -4, width: 187 })
    })

    it('stops at its floor where the room is narrower still', () => {
      // The room 12..178 is 166, under the floor: drawn 180, centred on the room as a box wider than it is
      const placed = openIn(half(190), trigger, [220, 200], { minWidth: 180 })
      expect(placed.width).toBe(180)
    })

    it('keeps its width without a floor, or with room for it', () => {
      expect(openIn(half(211), trigger, [220, 200]).width).toBeUndefined()
      expect(openIn(half(402), trigger, [220, 200], { minWidth: 180 }).width).toBeUndefined()
    })

    it('keeps its width where it fits its zone by running into the margins, as a quarter at 483 wide does', () => {
      // The zone 0..225: its room 12..213 is 201, narrower than 220, but the box fits the zone, centred from 2.5 to 222.5
      // (from the trigger's 16, -13.5, rounded)
      const placed = openIn(half(225), trigger, [220, 200], { minWidth: 180 })
      expect(placed.width).toBeUndefined()
      expect(placed.shift).toBe(-13)
    })

    it('chooses above or below for its height at the narrower width', () => {
      // Below the trigger at 600 is 862 - 644 - 8 = 210: the full 200 fits there, the 236 a narrower grid grows to doesn't
      const low: [number, number, number, number] = [16, 600, 140, 44]
      const heightAt = jest.fn((width: number) => (width < 208 ? 236 : 200))
      expect(openIn(half(211), low, [220, 200], { heightAt, minWidth: 180 })).toMatchObject({ verticalAlign: 'above', width: 187 })
      expect(heightAt).toHaveBeenCalledWith(187)
      expect(openIn(half(211), low, [220, 200]).verticalAlign).toBe('below')
    })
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
