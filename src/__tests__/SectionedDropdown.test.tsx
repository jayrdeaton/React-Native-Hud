import { getColorRoles } from '@rific/auto-paper'
import { LetteringProvider } from '@rific/dialogs'
import { IconButton, TouchableRipple } from '@rific/feedback-press'
import { act, render } from '@testing-library/react'
import { ReactNode, useEffect } from 'react'
import { ScrollView } from 'react-native'
import { Text } from 'react-native-paper'

import { mockMeasureInWindow, mockViewRender } from '../__mocks__/react-native'
import { DIAL_ICON_SIZE } from '../dialMetrics'
import { MONO_FONT } from '../fonts'
import { PopoverBody } from '../PopoverBody'
import { MenuSection, MultiSelectSection, SectionedDropdown, SingleSelectSection } from '../SectionedDropdown'
import { PopoverHost, usePopoverHost } from '../usePopoverHost'

// The real PopoverBody, its props recorded, so a test can read where the menu was placed and whether
// it's drawn.
jest.mock('../PopoverBody', () => {
  const actual = jest.requireActual('../PopoverBody')
  return { ...actual, PopoverBody: jest.fn(actual.PopoverBody) }
})

// ---- fixtures -------------------------------------------------------------

const DROPDOWN_ID = 'dropdown'
const TRIGGER_LABEL = 'dropdown-trigger'

const baseProps = {
  id: DROPDOWN_ID,
  icon: 'cog',
  accessibilityLabel: TRIGGER_LABEL,
  accentColor: '#3366ff',
  mutedColor: '#888888',
  dark: false
}

function makeSingle(overrides: Partial<SingleSelectSection<string>> = {}): SingleSelectSection<string> {
  return {
    kind: 'single',
    id: 'single-section',
    options: [
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Bravo' },
      { value: 'c', label: 'Charlie' }
    ],
    value: 'a',
    onChange: jest.fn(),
    ...overrides
  }
}

function makeMulti(overrides: Partial<MultiSelectSection<string>> = {}): MultiSelectSection<string> {
  return {
    kind: 'multi',
    id: 'multi-section',
    options: [
      { value: 'x', label: 'Xray' },
      { value: 'y', label: 'Yankee' },
      { value: 'z', label: 'Zulu' }
    ],
    value: [],
    onChange: jest.fn(),
    ...overrides
  }
}

// Mutable box a Harness instance writes the real hook's current host into on every render, so a
// test can inspect host.openId directly without needing DOM-based signals for it.
type HostBox = { current: PopoverHost | null }

function Harness({ hostBoxRef, sections, ...overrides }: { hostBoxRef: HostBox; sections: MenuSection[] } & Partial<Omit<Parameters<typeof SectionedDropdown>[0], 'host' | 'sections'>>) {
  const host = usePopoverHost()
  // Assigned in an effect (after commit), not during render, so tests can read the real hook's
  // current openId/toggle/close without mutating a ref mid-render.
  useEffect(() => {
    hostBoxRef.current = host
  })
  return <SectionedDropdown {...baseProps} {...overrides} host={host} sections={sections} />
}

// TriggerGaugeHost (and its lazy(() => import('./TriggerGauge'))) mounts unconditionally on every
// render of SectionedDropdown, regardless of whether the popover itself is open - so every render,
// not just an `open()`, needs the same settle step below or React warns about a Suspense resource
// resolving outside act().
async function renderDropdown(sections: MenuSection[], overrides: Partial<Parameters<typeof SectionedDropdown>[0]> = {}) {
  const hostBoxRef: HostBox = { current: null }
  render(<Harness hostBoxRef={hostBoxRef} sections={sections} {...overrides} />)
  await settle()
  return hostBoxRef
}

// Flushes the lazySkia chain behind TriggerGaugeHost's lazy
// import - two chained microtask hops, so a bare `await act(async () => {})` (which only drains
// microtasks already queued when it starts) isn't reliably enough; a macrotask flush via setTimeout
// guarantees every microtask queued along the way has drained first.
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

// Grabs the trigger's own IconButton call (identified by the setting's name, which its accessibilityLabel
// starts with, since a test may render more than one dropdown/trigger) rather than assuming call order - the mock's call list accumulates
// across every re-render within the test.
function triggerProps(label = TRIGGER_LABEL) {
  const calls = (IconButton as jest.Mock).mock.calls
  for (let i = calls.length - 1; i >= 0; i--) {
    if (calls[i][0]?.accessibilityLabel.split(': ')[0] === label) return calls[i][0]
  }
  throw new Error(`no trigger IconButton call found for accessibilityLabel "${label}"`)
}

async function open(label = TRIGGER_LABEL) {
  act(() => {
    triggerProps(label).onPress()
  })
  await settle()
}

// Recursively searches a React element tree (as captured in a mock's props.children) for a string
// child equal to `label` - this is how we locate a specific row's onPress, since every option row
// renders via the TouchableRipple mock (a stub that only passes children through, so it isn't
// clickable through the DOM) and carries no prop identifying which option it is other than its
// rendered content.
function containsLabel(node: unknown, label: string): boolean {
  if (node == null || typeof node === 'boolean') return false
  if (typeof node === 'string' || typeof node === 'number') return String(node) === label
  if (Array.isArray(node)) return node.some((child) => containsLabel(child, label))
  if (typeof node === 'object' && 'props' in (node as { props?: { children?: ReactNode } })) {
    return containsLabel((node as { props?: { children?: ReactNode } }).props?.children, label)
  }
  return false
}

// Finds the most recent TouchableRipple render whose subtree contains `label` and returns its props
// (onPress, style, ...). Covers both option rows and the allClear footer button, which are all
// TouchableRipple instances distinguished only by their rendered label.
function rowProps(label: string) {
  const calls = (TouchableRipple as jest.Mock).mock.calls
  for (let i = calls.length - 1; i >= 0; i--) {
    if (containsLabel(calls[i][0]?.children, label)) return calls[i][0]
  }
  throw new Error(`no TouchableRipple row found containing label "${label}"`)
}

function pick(label: string) {
  act(() => {
    rowProps(label).onPress()
  })
}

// None of the mocked primitives (View/ScrollView/Pressable/TouchableRipple all just pass their
// `children` straight through, and Text does the same) ever render an actual host DOM element -
// only the plain strings survive, as bare text nodes with no wrapping tag. That means
// getByText/queryByText (which only ever match real elements) can't isolate one label once more
// than one Text sibling is on screen - they'd all collapse into one shared parent's concatenated
// textContent. Asserting directly against the rendered text is the reliable substitute.
function bodyText(): string {
  return document.body.textContent ?? ''
}

// ---- tests ------------------------------------------------------------------

describe('SectionedDropdown', () => {
  it('shows no section content while closed', async () => {
    await renderDropdown([makeSingle(), makeMulti()])

    expect(bodyText()).not.toContain('Alpha')
    expect(bodyText()).not.toContain('Bravo')
    expect(bodyText()).not.toContain('Xray')
  })

  it('opens via the trigger and shows a single section option labels', async () => {
    const hostBoxRef = await renderDropdown([makeSingle()])

    await open()

    const text = bodyText()
    expect(text).toContain('Alpha')
    expect(text).toContain('Bravo')
    expect(text).toContain('Charlie')
    expect(hostBoxRef.current?.openId).toBe(DROPDOWN_ID)
  })

  it('single-select pick calls onChange and closes by default (autoDismiss defaults true)', async () => {
    const section = makeSingle()
    const hostBoxRef = await renderDropdown([section])

    await open()
    pick('Bravo')

    expect(section.onChange).toHaveBeenCalledTimes(1)
    expect(section.onChange).toHaveBeenCalledWith('b')
    expect(hostBoxRef.current?.openId).toBeNull()
    expect(bodyText()).not.toContain('Bravo')
  })

  it('single-select pick does not close when autoDismiss is false', async () => {
    const section = makeSingle()
    const hostBoxRef = await renderDropdown([section], { autoDismiss: false })

    await open()
    pick('Bravo')

    expect(section.onChange).toHaveBeenCalledWith('b')
    expect(hostBoxRef.current?.openId).toBe(DROPDOWN_ID)
    expect(bodyText()).toContain('Bravo')
  })

  it('multi-select toggling an unselected option appends it, and never closes the popover', async () => {
    const section = makeMulti({ value: ['x'] })
    const hostBoxRef = await renderDropdown([section])

    await open()
    pick('Yankee')

    expect(section.onChange).toHaveBeenCalledTimes(1)
    expect(section.onChange).toHaveBeenCalledWith(['x', 'y'])
    expect(hostBoxRef.current?.openId).toBe(DROPDOWN_ID)
  })

  it('multi-select toggling an already-selected option removes it, and never closes even with autoDismiss true', async () => {
    const section = makeMulti({ value: ['x', 'y'] })
    const hostBoxRef = await renderDropdown([section], { autoDismiss: true })

    await open()
    pick('Xray')

    expect(section.onChange).toHaveBeenCalledTimes(1)
    expect(section.onChange).toHaveBeenCalledWith(['y'])
    expect(hostBoxRef.current?.openId).toBe(DROPDOWN_ID)
  })

  describe('takenValue', () => {
    it('keeps a taken option visible but disabled', async () => {
      const section = makeSingle({ takenValue: 'b' })
      await renderDropdown([section])

      await open()

      expect(bodyText()).toContain('Bravo')
      expect(rowProps('Bravo').disabled).toBe(true)
    })

    it('leaves every other option enabled and selectable', async () => {
      const section = makeSingle({ takenValue: 'b' })
      await renderDropdown([section])

      await open()
      pick('Charlie')

      expect(rowProps('Alpha').disabled).toBeFalsy()
      expect(section.onChange).toHaveBeenCalledWith('c')
    })

    it("keeps several other seats' schemes visible but disabled", async () => {
      const section = makeSingle({ takenValues: ['b', 'c'] })
      await renderDropdown([section])

      await open()

      expect(rowProps('Bravo').disabled).toBe(true)
      expect(rowProps('Charlie').disabled).toBe(true)
      expect(rowProps('Alpha').disabled).toBeFalsy()
    })
  })

  describe('allClear', () => {
    it('shows the "all" label when not everything is selected, and selecting all calls onChange with every value', async () => {
      const section = makeMulti({ value: ['x'], allClear: true })
      await renderDropdown([section])

      await open()

      expect(bodyText()).toContain('All')
      pick('All')

      expect(section.onChange).toHaveBeenCalledWith(['x', 'y', 'z'])
    })

    it('shows the "clear" label when everything is selected, and clearing calls onChange with []', async () => {
      const section = makeMulti({ value: ['x', 'y', 'z'], allClear: true })
      await renderDropdown([section])

      await open()

      expect(bodyText()).toContain('Clear')
      pick('Clear')

      expect(section.onChange).toHaveBeenCalledWith([])
    })

    it('respects custom allClearLabels', async () => {
      const section = makeMulti({ value: [], allClear: true })
      await renderDropdown([section], { allClearLabels: { all: 'Everything', clear: 'Nothing' } })

      await open()

      expect(bodyText()).toContain('Everything')
      expect(bodyText()).not.toContain('All')
    })
  })

  it('renders both a single and a multi section together, simultaneously', async () => {
    await renderDropdown([makeSingle(), makeMulti()])

    await open()

    const text = bodyText()
    expect(text).toContain('Alpha')
    expect(text).toContain('Charlie')
    expect(text).toContain('Xray')
    expect(text).toContain('Zulu')
  })

  describe('trigger icon fallback', () => {
    it('shows the selected option icon when there is exactly one single-select section', async () => {
      const section = makeSingle({
        options: [
          { value: 'a', label: 'Alpha', icon: 'star' },
          { value: 'b', label: 'Bravo', icon: 'heart' }
        ],
        value: 'b'
      })
      await renderDropdown([section])

      expect(triggerProps().icon).toBe('heart')
    })

    it('falls back to the static icon when there is more than one section', async () => {
      const single = makeSingle({
        options: [{ value: 'a', label: 'Alpha', icon: 'star' }],
        value: 'a'
      })
      await renderDropdown([single, makeMulti()], { icon: 'cog' })

      expect(triggerProps().icon).toBe('cog')
    })

    it('falls back to the static icon when a multi-select section is present alone', async () => {
      const multi = makeMulti({
        options: [{ value: 'x', label: 'Xray', icon: 'star' }],
        value: ['x']
      })
      await renderDropdown([multi], { icon: 'cog' })

      expect(triggerProps().icon).toBe('cog')
    })

    it('keeps the static icon on the trigger with staticIcon, though one single section has a selected icon', async () => {
      const section = makeSingle({
        options: [
          { value: 'a', label: 'Alpha', icon: 'star', iconSize: 30 },
          { value: 'b', label: 'Bravo', icon: 'heart' }
        ],
        value: 'a'
      })
      await renderDropdown([section], { icon: 'cog', staticIcon: true })

      expect(triggerProps()).toEqual(expect.objectContaining({ icon: 'cog', size: 22 }))
    })

    // Jay, 2026-12-12, "Yes, match them": @tastic/shell's Players button takes the dials' size from these exports
    it('draws its glyph at the exported dial size, the one the dials beside it can read', async () => {
      await renderDropdown([makeSingle()])
      expect(DIAL_ICON_SIZE).toBe(22)
      expect(triggerProps().size).toBe(DIAL_ICON_SIZE)
    })
  })

  // Jay, 2026-11-25: an open menu named nothing, least of all Air Hockey's two size pickers, whose options share their icons
  describe('the title', () => {
    // The paper Text mock's calls, for the header row (accessibilityRole 'header') rendered most recently
    function titleProps() {
      const calls = (Text as unknown as jest.Mock).mock.calls
      for (let i = calls.length - 1; i >= 0; i--) {
        if (calls[i][0]?.accessibilityRole === 'header') return calls[i][0]
      }
      return null
    }

    beforeEach(() => (Text as unknown as jest.Mock).mockClear())

    it('names the menu with its accessibilityLabel by default, only while open', async () => {
      await renderDropdown([makeSingle()], { accessibilityLabel: 'Puck size' })
      expect(titleProps()).toBeNull()

      await open('Puck size')

      expect(titleProps()).toEqual(expect.objectContaining({ children: 'Puck size', variant: 'labelMedium' }))
      // Capitals by style, so a screen reader reads it as written, in the rows' muted color and font
      expect(StyleSheetFlatten(titleProps()!.style)).toEqual(expect.objectContaining({ textTransform: 'uppercase', fontWeight: 'bold', color: '#888888', fontFamily: MONO_FONT }))
    })

    it('takes its own title, or none', async () => {
      await renderDropdown([makeSingle()], { title: 'Paddle size' })
      await open()
      expect(titleProps()?.children).toBe('Paddle size')
    })

    it('leaves the title off with null', async () => {
      await renderDropdown([makeSingle()], { title: null })
      await open()
      expect(titleProps()).toBeNull()
      expect(bodyText()).not.toContain(TRIGGER_LABEL)
    })

    it('heads a section with a title of its own, and no other', async () => {
      await renderDropdown([makeSingle(), makeMulti({ title: 'Toggles' })])
      await open()

      const headers = (Text as unknown as jest.Mock).mock.calls.filter(([props]) => props?.accessibilityRole === 'header').map(([props]) => props.children)
      expect(new Set(headers)).toEqual(new Set([TRIGGER_LABEL, 'Toggles']))
    })

    it("lays the game's label lettering over it", async () => {
      const hostBoxRef: HostBox = { current: null }
      const lettering = { fontFamily: 'AlphaSketchBold', fontSize: 14 }
      render(
        <LetteringProvider label={lettering}>
          <Harness hostBoxRef={hostBoxRef} sections={[makeSingle()]} />
        </LetteringProvider>
      )
      await settle()
      await open()

      expect(StyleSheetFlatten(titleProps()!.style)).toEqual(expect.objectContaining({ fontFamily: 'AlphaSketchBold', fontSize: 14, textTransform: 'uppercase' }))
    })
  })

  it('derives onAccentColor via getColorRoles(accentColor, menuBg) when not supplied', async () => {
    await renderDropdown([makeSingle()], { accentColor: '#3366ff', dark: false })

    expect(getColorRoles).toHaveBeenCalledWith('#3366ff', '#FFFFFF')
  })

  it('does not call getColorRoles-derived color when onAccentColor is supplied explicitly, but still renders', async () => {
    await renderDropdown([makeSingle()], { onAccentColor: '#123456' })

    await open()

    expect(bodyText()).toContain('Alpha')
  })

  it('renders successfully with an explicit align override, regardless of the measured trigger rect', async () => {
    mockMeasureInWindow.mockImplementationOnce((cb) => cb(390, 850, 44, 44))
    await renderDropdown([makeSingle()], { align: 'left' })

    await open()
    await layOut(140)

    expect(bodyText()).toContain('Alpha')
    expect(popoverProps()).toEqual(expect.objectContaining({ align: 'left', hidden: false }))
  })

  it('renders successfully with a full alignOverride, ignoring its own useAutoAlign result entirely', async () => {
    // A deliberately "wrong" measured rect (would naturally overflow every edge) - if alignOverride
    // weren't actually substituted wholesale, this would still be exercised and could throw/mis-render.
    mockMeasureInWindow.mockImplementationOnce((cb) => cb(-500, -500, 44, 44))
    await renderDropdown([makeSingle()], { alignOverride: { align: 'right', verticalAlign: 'above', maxHeight: 123, measured: true, triggerRef: { current: null } } })

    await open()
    await layOut(140)

    expect(bodyText()).toContain('Alpha')
    expect(popoverProps()).toEqual(expect.objectContaining({ align: 'right', verticalAlign: 'above', hidden: false }))
    expect(StyleSheetFlatten(menuBox().style).maxHeight).toBe(123)
  })

  it('the align prop forces horizontal alignment even when alignOverride supplies its own - same precedence as LabeledDropdown', async () => {
    await renderDropdown([makeSingle()], { align: 'left', alignOverride: { align: 'right', verticalAlign: 'above', maxHeight: 123, measured: true, triggerRef: { current: null } } })

    await open()

    expect(bodyText()).toContain('Alpha')
  })
})

// The menu's box: the View with the menu's width (200) and corner radius, as most recently rendered.
function menuBox(): { style?: unknown; onLayout?: (event: unknown) => void } {
  const calls = (mockViewRender as jest.Mock).mock.calls
  for (let i = calls.length - 1; i >= 0; i--) {
    const style = StyleSheetFlatten(calls[i][0]?.style)
    if (style.width === 200 && style.borderRadius === 12) return calls[i][0]
  }
  throw new Error('no menu box rendered')
}

// The box's onLayout, as the first open's unseen layout reports its whole height.
async function layOut(height: number) {
  const { onLayout } = menuBox()
  act(() => onLayout!({ nativeEvent: { layout: { x: 0, y: 0, width: 200, height } } }))
  await settle()
}

const popoverProps = () => (PopoverBody as unknown as jest.Mock).mock.calls.at(-1)[0]

// On iOS a scroller with only a least and a most width settles at its least, and lays its rows out at whatever
// the longest wants: the menu then scrolls sideways by the difference.
describe('the menu', () => {
  it('has one definite width, whatever its rows say', async () => {
    await renderDropdown([makeSingle({ options: [{ value: 'a', label: 'Alpha', description: 'A long enough line to be wider than the menu it is in' }] })])
    await open()
    const style = StyleSheetFlatten(menuBox().style)
    expect(style).toMatchObject({ width: 200 })
    expect(style).not.toHaveProperty('minWidth')
    expect(style).not.toHaveProperty('maxWidth')
  })
})

// Jay, 2026-12-05, on an iPhone: Disc Hockey's Match rules menu (four scores, then a Shot clock
// section of four described rows) opened up from the dial row into the status bar, its title
// unreadable under the clock and its last row out of sight.
describe('where a long menu opens', () => {
  // The Match rules dial at the right end of the row, as on the iPhone (402 x 874 here).
  const AT_ROW_END = (cb: (x: number, y: number, width: number, height: number) => void) => cb(346, 418, 44, 44)
  const matchRules = (): MenuSection[] => [makeSingle({ id: 'score', options: ['3', '5', '7', '10'].map((n) => ({ value: n, label: `First to ${n}` })), value: '5' }), makeSingle({ id: 'clock', title: 'Shot clock', options: ['Off', '20 Seconds', '10 Seconds', '5 Seconds'].map((label) => ({ value: label, label, description: 'Take as long as you like' })), value: 'Off' })]

  // mockReset, not just mockImplementation: an earlier test's unconsumed mockImplementationOnce would
  // otherwise measure this one's trigger.
  beforeEach(() => mockMeasureInWindow.mockReset().mockImplementation(AT_ROW_END))
  afterEach(() => mockMeasureInWindow.mockImplementation((cb) => cb(0, 0, 0, 0)))

  it('is laid out unseen and unclamped on its first open, then placed by the height it measured', async () => {
    await renderDropdown(matchRules(), { accessibilityLabel: 'Match rules' })
    await open('Match rules')

    expect(popoverProps()).toEqual(expect.objectContaining({ visible: true, hidden: true }))
    expect(StyleSheetFlatten(menuBox().style).maxHeight).toBeUndefined()

    // 560 fits neither below (862 - 462 - 8 = 392) nor above (418 - 8 - 12 = 398): it opens on the
    // left, the side with room, centred on the dial (440 - 280 = 160).
    await layOut(560)

    expect(popoverProps()).toEqual(expect.objectContaining({ visible: true, hidden: false, side: 'left', sideOffset: 160 - 418 }))
    expect(StyleSheetFlatten(menuBox().style).maxHeight).toBe(862 - 160)
    expect(menuBox().onLayout).toBeUndefined()
  })

  it('opens at once the next time, with the height it kept', async () => {
    const hostBoxRef = await renderDropdown(matchRules(), { accessibilityLabel: 'Match rules' })
    await open('Match rules')
    await layOut(560)
    act(() => hostBoxRef.current!.close())
    await settle()

    await open('Match rules')

    expect(popoverProps()).toEqual(expect.objectContaining({ hidden: false, side: 'left' }))
    expect(menuBox().onLayout).toBeUndefined()
  })

  it('measures again when its rows change', async () => {
    const hostBoxRef: HostBox = { current: null }
    const view = render(<Harness hostBoxRef={hostBoxRef} sections={matchRules()} accessibilityLabel='Match rules' />)
    await settle()
    await open('Match rules')
    await layOut(560)
    act(() => hostBoxRef.current!.close())

    view.rerender(<Harness hostBoxRef={hostBoxRef} sections={[...matchRules(), makeMulti()]} accessibilityLabel='Match rules' />)
    await settle()
    await open('Match rules')

    expect(popoverProps().hidden).toBe(true)
    expect(menuBox().onLayout).toBeDefined()
  })

  it('opens below as ever when the whole menu fits there', async () => {
    mockMeasureInWindow.mockImplementation((cb) => cb(100, 100, 44, 44))
    await renderDropdown([makeSingle()])
    await open()
    await layOut(140)

    expect(popoverProps()).toEqual(expect.objectContaining({ hidden: false, verticalAlign: 'below', side: undefined }))
    expect(StyleSheetFlatten(menuBox().style).maxHeight).toBe(862 - 144 - 8)
  })

  it('keeps its title over the rows, outside the scroller, so a menu that scrolls still says what it picks', async () => {
    await renderDropdown(matchRules(), { accessibilityLabel: 'Match rules' })
    await open('Match rules')
    await layOut(560)

    // The titles are MenuTitle elements, told their text by a `title` prop.
    const titlesIn = (node: unknown): string[] => {
      if (Array.isArray(node)) return node.flatMap(titlesIn)
      if (!node || typeof node !== 'object' || !('props' in node)) return []
      const props = (node as { props: { title?: unknown; children?: unknown } }).props
      return [...(typeof props.title === 'string' ? [props.title] : []), ...titlesIn(props.children)]
    }
    const scroller = (ScrollView as unknown as jest.Mock).mock.calls.at(-1)[0]
    expect(titlesIn(scroller.children)).toEqual(['Shot clock'])
    expect(titlesIn((menuBox() as { children?: unknown }).children)).toEqual(['Match rules', 'Shot clock'])
  })
})

// A style array flattened by hand, last wins (the react-native mock's StyleSheet has no flatten)
function StyleSheetFlatten(style: unknown): Record<string, unknown> {
  if (!style) return {}
  if (Array.isArray(style)) return Object.assign({}, ...style.map(StyleSheetFlatten))
  return style as Record<string, unknown>
}

// What a screen reader is told: a role, a name and a state for the trigger and for every row, the states as aria-*
// props, since react-native-web drops accessibilityState (React Native reads both).
describe('for a screen reader', () => {
  // The latest press target or group with this label.
  const pressable = (label: string) => (TouchableRipple as unknown as jest.Mock).mock.calls.map(([props]) => props).findLast((props) => props.accessibilityLabel === label)
  const groups = () => [...new Set(mockViewRender.mock.calls.filter(([props]) => props.accessibilityRole === 'radiogroup').map(([props]) => props.accessibilityLabel))]

  it('names the trigger with its pick and says whether its menu is open', async () => {
    await renderDropdown([makeSingle({ value: 'b' })], { accessibilityLabel: 'Board size' })
    expect(triggerProps('Board size')).toMatchObject({ accessibilityLabel: 'Board size: Bravo', 'aria-expanded': false })

    await open('Board size')
    expect(triggerProps('Board size')).toMatchObject({ 'aria-expanded': true })
  })

  it('leaves the pick off a trigger whose value is none of its options', async () => {
    await renderDropdown([makeSingle({ value: 'gone' })], { accessibilityLabel: 'Board size' })
    expect(triggerProps('Board size').accessibilityLabel).toBe('Board size')
  })

  it("reads a single-select section's rows as one set of radios, with their descriptions and what's taken", async () => {
    const options = [
      { value: 'a', label: 'Alpha', description: 'The first one' },
      { value: 'b', label: 'Bravo' },
      { value: 'c', label: 'Charlie' }
    ]
    await renderDropdown([makeSingle({ options, takenValue: 'c' })], { accessibilityLabel: 'Letter' })
    await open('Letter')

    expect(pressable('Alpha, The first one')).toMatchObject({ accessibilityRole: 'radio', 'aria-checked': true })
    expect(pressable('Bravo')).toMatchObject({ accessibilityRole: 'radio', 'aria-checked': false })
    expect(pressable('Charlie, taken')).toMatchObject({ accessibilityRole: 'radio', 'aria-checked': false, disabled: true })
    expect(groups()).toEqual(['Letter'])
  })

  it('names each set by its own title, or the setting where it has none', async () => {
    await renderDropdown([makeSingle(), makeSingle({ id: 'second', title: 'Tip-off' }), makeMulti()], { accessibilityLabel: 'Match rules', title: null })
    await open('Match rules')
    expect(groups()).toEqual(['Match rules', 'Tip-off'])
  })

  it("reads a multi-select section's rows as checkboxes, and All as a button", async () => {
    await renderDropdown([makeMulti({ value: ['y'], allClear: true })])
    await open()

    expect(pressable('Xray')).toMatchObject({ accessibilityRole: 'checkbox', 'aria-checked': false })
    expect(pressable('Yankee')).toMatchObject({ accessibilityRole: 'checkbox', 'aria-checked': true })
    expect(pressable('All')).toMatchObject({ accessibilityRole: 'button' })
  })
})
