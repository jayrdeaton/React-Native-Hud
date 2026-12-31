import { render, screen } from '@testing-library/react'

import { mockViewRender } from '../__mocks__/react-native'
import { PopoverBody } from '../PopoverBody'

const flatten = (style: unknown): Record<string, unknown>[] =>
  ([] as unknown[])
    .concat(style as never)
    .flat(Infinity)
    .filter(Boolean) as Record<string, unknown>[]

// Every <View> rendered anywhere in the tree, as its flattened style-entry list - the outer content
// View carries zIndex: 50 (styles.content), while either caret View carries zIndex: 1 (styles.caret),
// so callers can tell them apart without depending on call order.
const viewStyles = (): Record<string, unknown>[][] => (mockViewRender as jest.Mock).mock.calls.map((call) => flatten((call[0] as { style?: unknown }).style))

// The strip the box hangs off (styles.edge) carries zIndex: 50 too; it's the one with a height. 1, never 0: iOS keeps everything inside a
// view with no size from VoiceOver. It lies 1 past the wrapper, so the box is still placed against the wrapper's own edge.
const isEdge = (entries: Record<string, unknown>[]): boolean => entries.some((e) => e.height === 1)

const contentStyle = (): Record<string, unknown>[] | undefined => viewStyles().find((entries) => entries.some((e) => e.zIndex === 50) && !isEdge(entries))

const edgeStyle = (): Record<string, unknown> => Object.assign({}, ...(viewStyles().find(isEdge) ?? []))

const caretStyles = (): Record<string, unknown>[][] => viewStyles().filter((entries) => entries.some((e) => e.zIndex === 1))

describe('PopoverBody', () => {
  it('renders nothing, and never mounts a View, when visible is false', () => {
    const { container } = render(
      <PopoverBody visible={false} align='center' verticalAlign='below'>
        PANEL_CONTENT
      </PopoverBody>
    )

    expect(container.firstChild).toBeNull()
    expect(screen.queryByText('PANEL_CONTENT')).toBeNull()
    expect(mockViewRender).not.toHaveBeenCalled()
  })

  it('renders children and no caret styling when visible with no caretColor', () => {
    render(
      <PopoverBody visible align='center' verticalAlign='below'>
        PANEL_CONTENT
      </PopoverBody>
    )

    expect(screen.getByText('PANEL_CONTENT')).toBeTruthy()
    expect(caretStyles()).toHaveLength(0)
    expect(contentStyle()).toBeDefined()
  })

  it('adds two caret Views and falls back the border-ring color to caretColor when caretBorderColor is omitted', () => {
    render(
      <PopoverBody visible caretColor='#abcdef' triggerSize={40}>
        PANEL_CONTENT
      </PopoverBody>
    )

    const carets = caretStyles()
    expect(carets).toHaveLength(2)
    expect(carets.some((entries) => entries.some((e) => e.borderBottomColor === '#abcdef'))).toBe(true)
  })

  it('uses caretBorderColor for the outer ring while the inner fill keeps caretColor, when both are given', () => {
    render(
      <PopoverBody visible caretColor='#111111' caretBorderColor='#222222' triggerSize={40}>
        PANEL_CONTENT
      </PopoverBody>
    )

    const carets = caretStyles()
    expect(carets.some((entries) => entries.some((e) => e.borderBottomColor === '#222222'))).toBe(true)
    expect(carets.some((entries) => entries.some((e) => e.borderBottomColor === '#111111'))).toBe(true)
  })

  it("points the caret's fill at borderBottomColor for the default verticalAlign ('below')", () => {
    render(
      <PopoverBody visible caretColor='#abcdef' triggerSize={40}>
        PANEL_CONTENT
      </PopoverBody>
    )

    const carets = caretStyles()
    expect(carets.some((entries) => entries.some((e) => 'borderBottomColor' in e))).toBe(true)
    expect(carets.some((entries) => entries.some((e) => 'borderTopColor' in e))).toBe(false)
  })

  it("points the caret's fill at borderTopColor when verticalAlign is 'above'", () => {
    render(
      <PopoverBody visible verticalAlign='above' caretColor='#abcdef' triggerSize={40}>
        PANEL_CONTENT
      </PopoverBody>
    )

    const carets = caretStyles()
    expect(carets.some((entries) => entries.some((e) => 'borderTopColor' in e))).toBe(true)
    expect(carets.some((entries) => entries.some((e) => 'borderBottomColor' in e))).toBe(false)
  })

  it("aligns the content box flush left ({left: 0}, no right/center) for align 'left'", () => {
    render(
      <PopoverBody visible align='left'>
        PANEL_CONTENT
      </PopoverBody>
    )

    const entries = contentStyle()
    expect(entries).toBeDefined()
    expect(entries?.some((e) => e.left === 0)).toBe(true)
    expect(entries?.some((e) => e.right === 0)).toBe(false)
    expect(entries?.some((e) => e.alignItems === 'center')).toBe(false)
  })

  it("aligns the content box flush right ({right: 0}, no left/center) for align 'right'", () => {
    render(
      <PopoverBody visible align='right'>
        PANEL_CONTENT
      </PopoverBody>
    )

    const entries = contentStyle()
    expect(entries).toBeDefined()
    expect(entries?.some((e) => e.right === 0)).toBe(true)
    expect(entries?.some((e) => e.left === 0)).toBe(false)
    expect(entries?.some((e) => e.alignItems === 'center')).toBe(false)
  })

  it("stretches and centers the content box ({left: 0, right: 0, alignItems: 'center'}) for the default align ('center')", () => {
    render(<PopoverBody visible>PANEL_CONTENT</PopoverBody>)

    const entries = contentStyle()
    expect(entries).toBeDefined()
    expect(entries?.some((e) => e.left === 0)).toBe(true)
    expect(entries?.some((e) => e.right === 0)).toBe(true)
    expect(entries?.some((e) => e.alignItems === 'center')).toBe(true)
  })

  it('offsets the caret horizontally by triggerSize/2 - halfFootprint on the left edge for a non-right align', () => {
    // ringSize = CARET_SIZE (7) + caretBorderWidth (default 1) = 8; triggerSize/2 - ringSize = 20 - 8 = 12
    render(
      <PopoverBody visible align='center' caretColor='#abcdef' triggerSize={40}>
        PANEL_CONTENT
      </PopoverBody>
    )

    const carets = caretStyles()
    expect(carets.some((entries) => entries.some((e) => e.left === 12))).toBe(true)
    // No caret entry should carry a `right` offset when align isn't 'right'.
    expect(carets.some((entries) => entries.some((e) => e.right !== undefined))).toBe(false)
  })

  // A box aligned to one side has its caret near the box's rounded corner: a caret base reaching into the curve leaves a jagged notch
  // where the two outlines cross (the profile picker's plain 28px text trigger, seen in HexFleet's loadout, 2026-11-15)
  it("keeps the caret's base past the box's rounded corner for a narrow trigger aligned to a side", () => {
    // ringSize = 7 + 2 = 9; centered at max(28/2, 12 + 9) = 21: the ring starts 21 - 9 = 12 in, where the corner ends
    render(
      <PopoverBody visible align='left' caretColor='#abcdef' caretBorderWidth={2} triggerSize={28}>
        PANEL_CONTENT
      </PopoverBody>
    )
    const carets = caretStyles()
    expect(carets.some((entries) => entries.some((e) => e.left === 12))).toBe(true)
    // The fill triangle (half footprint 7) on the same center
    expect(carets.some((entries) => entries.some((e) => e.left === 14))).toBe(true)
  })

  it('mirrors the corner clearance for align right, and follows cornerRadius', () => {
    render(
      <PopoverBody visible align='right' caretColor='#abcdef' caretBorderWidth={2} triggerSize={28} cornerRadius={16}>
        PANEL_CONTENT
      </PopoverBody>
    )
    // Centered at 16 + 9 = 25: the ring's right is 25 - 9 = 16
    expect(caretStyles().some((entries) => entries.some((e) => e.right === 16))).toBe(true)
  })

  it('leaves a trigger wide enough for the corner, and a centered box, pointing at the trigger', () => {
    render(
      <PopoverBody visible align='left' caretColor='#abcdef' triggerSize={44}>
        PANEL_CONTENT
      </PopoverBody>
    )
    // 44/2 - 8 = 14
    expect(caretStyles().some((entries) => entries.some((e) => e.left === 14))).toBe(true)
    ;(mockViewRender as jest.Mock).mockClear()
    render(
      <PopoverBody visible align='center' caretColor='#abcdef' triggerSize={20}>
        PANEL_CONTENT
      </PopoverBody>
    )
    // 20/2 - 8 = 2, unclamped
    expect(caretStyles().some((entries) => entries.some((e) => e.left === 2))).toBe(true)
  })

  // A box slid back inside its room (AlignResult's shift: a menu kept in its own quarter or half, 2026-12-12) moves its
  // anchored edge, and its caret the other way, so the caret still points at the trigger.
  it('slides the box by shift, keeping the caret on the trigger', () => {
    render(
      <PopoverBody visible align='left' shift={-20} caretColor='#abcdef' triggerSize={140}>
        PANEL_CONTENT
      </PopoverBody>
    )
    expect(contentStyle()?.some((e) => e.left === -20)).toBe(true)
    // ringSize = 7 + 1 = 8; centered at 140/2 + 20 = 90: the ring at 90 - 8 = 82
    expect(caretStyles().some((entries) => entries.some((e) => e.left === 82))).toBe(true)
    ;(mockViewRender as jest.Mock).mockClear()

    render(
      <PopoverBody visible align='right' shift={-10} caretColor='#abcdef' triggerSize={140}>
        PANEL_CONTENT
      </PopoverBody>
    )
    expect(contentStyle()?.some((e) => e.right === 10)).toBe(true)
    // From the right: 140/2 - 10 = 60, the ring at 52
    expect(caretStyles().some((entries) => entries.some((e) => e.right === 52))).toBe(true)
    ;(mockViewRender as jest.Mock).mockClear()

    render(
      <PopoverBody visible align='center' shift={15} caretColor='#abcdef' triggerSize={140}>
        PANEL_CONTENT
      </PopoverBody>
    )
    expect(contentStyle()?.some((e) => e.left === 15 && e.right === -15)).toBe(true)
    // 140/2 - 15 = 55, the ring at 47
    expect(caretStyles().some((entries) => entries.some((e) => e.left === 47))).toBe(true)
  })

  // React Native's Yoga errata resolve an absolute child's percentage insets against the space its parent was offered, a whole multi-line
  // row in a wrapping one, so a menu in the first line opened a row too low on native: the box hangs off a thin strip pinned with
  // plain insets instead.
  it('hangs the box below the trigger off a strip pinned to its bottom edge, with no percentage inset', () => {
    render(
      <PopoverBody visible caretColor='#abcdef' triggerSize={40} verticalAlign='below'>
        PANEL_CONTENT
      </PopoverBody>
    )

    expect(edgeStyle()).toMatchObject({ position: 'absolute', height: 1, left: 0, right: 0, bottom: -1 })
    expect(edgeStyle().top).toBeUndefined()
    expect(Object.assign({}, ...contentStyle()!)).toMatchObject({ position: 'absolute', top: 0, marginTop: 8 })
    const values = viewStyles().flatMap((entries) => entries.flatMap((e) => Object.values(e)))
    expect(values.filter((v) => typeof v === 'string' && v.endsWith('%'))).toEqual([])
  })

  it('hangs the box above the trigger off a strip pinned to its top edge', () => {
    render(
      <PopoverBody visible caretColor='#abcdef' triggerSize={40} verticalAlign='above'>
        PANEL_CONTENT
      </PopoverBody>
    )

    expect(edgeStyle()).toMatchObject({ position: 'absolute', height: 1, left: 0, right: 0, top: -1 })
    expect(edgeStyle().bottom).toBeUndefined()
    expect(Object.assign({}, ...contentStyle()!)).toMatchObject({ position: 'absolute', bottom: 0, marginBottom: 8 })
  })

  // Jay, 2026-12-05: a menu too tall for above or below opens to the side of its trigger instead.
  // A page that closes its menus on a press nothing else takes would otherwise close one from a press on its
  // own padding or heading: the box takes those, and only the box (the strip it hangs off takes nothing).
  it('keeps a press on its own background, above, below or beside its trigger', () => {
    const propsOf = (entries: Record<string, unknown>[] | undefined) => (mockViewRender as jest.Mock).mock.calls.map((call) => call[0] as { style?: unknown; onStartShouldSetResponder?: () => boolean }).find((props) => entries && JSON.stringify(flatten(props.style)) === JSON.stringify(entries))
    for (const placement of [{ verticalAlign: 'below' as const }, { verticalAlign: 'above' as const }, { side: 'right' as const }]) {
      ;(mockViewRender as jest.Mock).mockClear()
      const { unmount } = render(
        <PopoverBody visible {...placement} triggerSize={44}>
          PANEL_CONTENT
        </PopoverBody>
      )
      expect(propsOf(contentStyle())?.onStartShouldSetResponder?.()).toBe(true)
      expect(propsOf(viewStyles().find(isEdge))?.onStartShouldSetResponder).toBeUndefined()
      unmount()
    }
  })

  describe('beside the trigger', () => {
    const merged = (entries: Record<string, unknown>[] | undefined) => Object.assign({}, ...(entries ?? []))

    it("hangs the box right of the trigger off a point on the wrapper's right edge, its top sideOffset below the trigger's", () => {
      render(
        <PopoverBody visible side='right' sideOffset={-120} caretColor='#abcdef' triggerSize={44}>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(edgeStyle()).toMatchObject({ position: 'absolute', height: 1, width: 1, top: 0, right: -1 })
      expect(edgeStyle().left).toBeUndefined()
      expect(merged(contentStyle())).toMatchObject({ position: 'absolute', left: 0, marginLeft: 8, top: -120 })
      const values = viewStyles().flatMap((entries) => entries.flatMap((e) => Object.values(e)))
      expect(values.filter((v) => typeof v === 'string' && v.endsWith('%'))).toEqual([])
    })

    it('mirrors it for the left', () => {
      render(
        <PopoverBody visible side='left' sideOffset={10} triggerSize={44}>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(edgeStyle()).toMatchObject({ height: 1, width: 1, top: 0, left: -1 })
      expect(merged(contentStyle())).toMatchObject({ right: 0, marginRight: 8, top: 10 })
    })

    it("points the caret sideways at the trigger's middle, on the box's near edge", () => {
      // The trigger's middle is 22 + 120 = 142 below the box's top: the ring (half footprint 8) at
      // 134, 7 past the box's left edge; the fill (7) at 135, 4 past it.
      render(
        <PopoverBody visible side='right' sideOffset={-120} caretColor='#111111' caretBorderColor='#222222' triggerSize={44}>
          PANEL_CONTENT
        </PopoverBody>
      )

      const carets = caretStyles().map(merged)
      expect(carets).toEqual(expect.arrayContaining([expect.objectContaining({ borderRightColor: '#222222', borderRightWidth: 8, borderTopWidth: 8, borderBottomWidth: 8, borderTopColor: 'transparent', top: 134, left: -7 }), expect.objectContaining({ borderRightColor: '#111111', borderRightWidth: 7, top: 135, left: -4 })]))
      expect(carets.some((c) => 'borderBottomColor' in c && c.borderBottomColor !== 'transparent')).toBe(false)
    })

    it('fills the caret on its right edge when the box is on the left, and follows triggerHeight', () => {
      // A 60-tall trigger level with the box: its middle 30 down.
      render(
        <PopoverBody visible side='left' sideOffset={0} caretColor='#abcdef' triggerSize={44} triggerHeight={60}>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(caretStyles().map(merged)).toEqual(expect.arrayContaining([expect.objectContaining({ borderLeftColor: '#abcdef', borderLeftWidth: 8, top: 22, right: -7 })]))
    })

    it("keeps the caret past the box's rounded top corner", () => {
      // The middle is 22 down, but the ring's base has to clear 12 + 8: centred at 20 at the least.
      render(
        <PopoverBody visible side='right' sideOffset={10} caretColor='#abcdef' triggerSize={44}>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(caretStyles().map(merged)).toEqual(expect.arrayContaining([expect.objectContaining({ borderRightWidth: 8, top: 12 })]))
    })
  })

  // SectionedDropdown lays a menu out unseen on its first open, to measure it before placing it.
  describe('hidden', () => {
    it('lays the box and its children out but draws none of it and takes no touches', () => {
      render(
        <PopoverBody visible hidden caretColor='#abcdef' triggerSize={40}>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(screen.getByText('PANEL_CONTENT')).toBeTruthy()
      const edge = (mockViewRender as jest.Mock).mock.calls.find((call) => flatten((call[0] as { style?: unknown }).style).some((e) => e.height === 1))![0]
      expect(Object.assign({}, ...flatten(edge.style))).toMatchObject({ opacity: 0 })
      expect(edge.pointerEvents).toBe('none')
    })

    it('hides a box beside its trigger the same way', () => {
      render(
        <PopoverBody visible hidden side='left'>
          PANEL_CONTENT
        </PopoverBody>
      )

      expect(edgeStyle()).toMatchObject({ opacity: 0 })
    })

    it('draws as ever when not hidden', () => {
      render(<PopoverBody visible>PANEL_CONTENT</PopoverBody>)
      expect(edgeStyle().opacity).toBeUndefined()
    })
  })
})
