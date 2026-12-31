import { SettingIcon } from '@rific/dialogs'
import { IconButton, TouchableRipple } from '@rific/feedback-press'
import { act, render, renderHook } from '@testing-library/react'
import { createElement, type ReactNode, useEffect } from 'react'
import { StyleSheet } from 'react-native'
import { Icon, Text } from 'react-native-paper'

import { mockMeasureInWindow, mockViewRender } from '../__mocks__/react-native'
import { DIAL_LABEL_GAP, DIAL_SIZE } from '../dialMetrics'
import { LIST_MAX_WIDTH, OptionGroup } from '../OptionGroup'
import { PopoverBody } from '../PopoverBody'
import { PopoverBoundsProvider } from '../popoverBounds'
import { type MenuSection, SectionedDropdown } from '../SectionedDropdown'
import TriggerGaugeHost from '../TriggerGaugeHost'
import { useAutoAlign, type ViewInstance } from '../useAutoAlign'
import { type PopoverHost, usePopoverHost } from '../usePopoverHost'

// The toggle row's badge, its props recorded.
jest.mock('@rific/dialogs', () => {
  const actual = jest.requireActual('@rific/dialogs')
  return { ...actual, SettingIcon: jest.fn(actual.SettingIcon) }
})
// A row's gauge, its props recorded (the real one loads Skia lazily).
jest.mock('../TriggerGaugeHost', () => ({ __esModule: true, default: jest.fn(() => null) }))
// The real PopoverBody, its props recorded, so a test can read which menu is open and where.
jest.mock('../PopoverBody', () => {
  const actual = jest.requireActual('../PopoverBody')
  return { ...actual, PopoverBody: jest.fn(actual.PopoverBody) }
})

// Jay, 2026-12-05: with one person a loadout's settings get "more screen, titles and captions", and 2
// Player face to face keeps the dials. One SectionedDropdown description, drawn as a dial or as rows by
// the OptionGroup it sits in.

const look = { accentColor: '#3366ff', mutedColor: '#888888', dark: false }

// Box Hockey's Board (a pick plus a Rink toggle riding along, untitled) and Match rules (a pick, then a titled one).
const board = (onVariant = jest.fn(), onRink = jest.fn(), rink = false): MenuSection[] => [
  {
    kind: 'single',
    id: 'boardVariant',
    options: [
      { value: 'classic', label: 'Classic', description: 'A wall through center ice', icon: 'square-outline' },
      { value: 'gauntlet', label: 'Gauntlet', description: 'Blocks to shoot around', icon: 'view-grid' }
    ],
    value: 'classic',
    onChange: onVariant
  },
  { kind: 'multi', id: 'rink', options: [{ value: 'on', label: 'Rink', description: 'Rounded corners + net pocket', icon: 'rounded-corner' }], value: rink ? ['on'] : [], onChange: onRink }
]
// Air Hockey's and Disc Hockey's Board: Rink alone.
const rinkAlone = (onRink = jest.fn(), rink = false): MenuSection[] => [board(jest.fn(), onRink, rink)[1]]
const matchRules = (onScore = jest.fn()): MenuSection[] => [
  { kind: 'single', id: 'scoreToWin', options: [3, 5, 7].map((n) => ({ value: n, label: `First to ${n}` })), value: 5, onChange: onScore },
  { kind: 'single', id: 'tipoff', title: 'Tip-off', options: [{ value: 'faceoff', label: 'Face-Off', description: 'Race the tap on every score', icon: 'hockey-puck' }], value: 'faceoff', onChange: jest.fn() }
]

type HostBox = { current: PopoverHost | null }

function List({ hostBoxRef, compact = false, children }: { hostBoxRef: HostBox; compact?: boolean; children: (host: PopoverHost) => ReactNode }) {
  const host = usePopoverHost()
  useEffect(() => {
    hostBoxRef.current = host
  })
  return <OptionGroup compact={compact}>{children(host)}</OptionGroup>
}

// A row's ripple, found by its accessibility label (`name: value`).
function rowRipple(label: string) {
  const calls = (TouchableRipple as unknown as jest.Mock).mock.calls
  for (let i = calls.length - 1; i >= 0; i--) if (calls[i][0]?.accessibilityLabel === label) return calls[i][0]
  throw new Error(`no row "${label}"`)
}

// Every Text drawn in the latest pass, as strings.
const texts = () => (Text as unknown as jest.Mock).mock.calls.map(([props]) => props.children).filter((child) => typeof child === 'string')

// Whether a mocked element tree holds a string child equal to `label` (the menu's option rows are
// TouchableRipples).
function containsLabel(node: unknown, label: string): boolean {
  if (node == null || typeof node === 'boolean') return false
  if (typeof node === 'string' || typeof node === 'number') return String(node) === label
  if (Array.isArray(node)) return node.some((child) => containsLabel(child, label))
  if (typeof node === 'object' && 'props' in (node as object)) return containsLabel((node as { props: { children?: unknown } }).props.children, label)
  return false
}

// The latest menu row drawing `label`.
const menuRow = (label: string) => (TouchableRipple as unknown as jest.Mock).mock.calls.findLast(([props]) => ['radio', 'checkbox'].includes(props.accessibilityRole) && containsLabel(props.children, label))![0]

const openMenus = () => (PopoverBody as unknown as jest.Mock).mock.calls.filter(([props]) => props.visible)

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('SectionedDropdown as a list (OptionGroup, not compact)', () => {
  beforeEach(() => mockMeasureInWindow.mockReset().mockImplementation((cb) => cb(20, 300, 44, 52)))
  afterEach(() => mockMeasureInWindow.mockImplementation((cb) => cb(0, 0, 0, 0)))

  // The Settings sheet's colors for a toggle, from the auto-paper mock's theme: Keep Awake's on and off.
  const ON = { color: '#000008', containerColor: '#000009' }
  const OFF = { color: '#000003', containerColor: '#000007' }
  const badges = () => (SettingIcon as unknown as jest.Mock).mock.calls.map(([props]) => props)
  // Each row's dial face: its gauge, and the icon inside it.
  const gauges = () => (TriggerGaugeHost as unknown as jest.Mock).mock.calls.map(([props]) => ({ segments: props.segments, lit: props.litIndices, accent: props.accentColor, muted: props.mutedColor }))
  const icons = () => (Icon as unknown as jest.Mock).mock.calls.map(([props]) => props.source)
  beforeEach(() => {
    ;(TriggerGaugeHost as unknown as jest.Mock).mockClear()
    ;(Icon as unknown as jest.Mock).mockClear()
    ;(SettingIcon as unknown as jest.Mock).mockClear()
  })

  it("draws a row led by its own dial's gauge, the pick and its description beside it", async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='score' host={host} icon='flag-checkered' accessibilityLabel='Score to win' sections={[matchRules()[0]]} {...look} />}</List>)
    await settle()

    expect(IconButton).not.toHaveBeenCalled()
    // The dropdown's name, the pick, led by its section's gauge (three options, the second lit, in the
    // game's colors) round the setting's icon (the picks have none), as its dial draws it.
    expect(rowRipple('Score to win: First to 5')).toBeDefined()
    expect(texts()).toEqual(expect.arrayContaining(['Score to win', 'First to 5']))
    expect(gauges()).toEqual([{ segments: 3, lit: [1], accent: look.accentColor, muted: look.mutedColor }])
    expect(icons()).toContain('flag-checkered')
    expect(badges()).toEqual([])
  })

  // Jay, 2026-12-18: a setting that doesn't apply just now keeps its row, so nothing under it moves.
  it('keeps a disabled row in place, dimmed and not opening', async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='score' host={host} icon='flag-checkered' accessibilityLabel='Score to win' disabled sections={[matchRules()[0]]} {...look} />}</List>)
    await settle()

    const ripple = rowRipple('Score to win: First to 5')
    expect(ripple.disabled).toBe(true)
    expect(ripple.accessibilityState).toEqual({ disabled: true })
    expect(texts()).toEqual(expect.arrayContaining(['Score to win', 'First to 5']))
  })

  // Jay, 2026-12-12, "the padding here is not the same": the Players button beside these rows reads this gap from hud
  it('sets the dial DIAL_LABEL_GAP from the label, the gap a control beside the rows can read', async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='score' host={host} icon='flag-checkered' accessibilityLabel='Score to win' sections={[matchRules()[0]]} {...look} />}</List>)
    await settle()

    const content = rowRipple('Score to win: First to 5').children as { props: { style: object; children: { props: { style: object } }[] } }
    expect(DIAL_LABEL_GAP).toBe(12)
    expect(StyleSheet.flatten(content.props.style)).toMatchObject({ gap: DIAL_LABEL_GAP })
    // The gap is from the dial's DIAL_SIZE box, the gauge drawn round it
    expect(StyleSheet.flatten(content.props.children[0].props.style)).toMatchObject({ height: DIAL_SIZE, width: DIAL_SIZE })
  })

  it('draws a dial of several sections as one row with its menu: "Classic + Rink"', async () => {
    const onRink = jest.fn()
    const hostBoxRef: HostBox = { current: null }
    const { rerender } = render(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='board' host={host} icon='view-grid-outline' accessibilityLabel='Board' sections={board(jest.fn(), onRink)} {...look} />}</List>)
    await settle()

    // One row, no toggle row: Rink off adds nothing to the pick, the caption is the board's.
    expect(rowRipple('Board: Classic')).toBeDefined()
    expect(() => rowRipple('Rink off')).toThrow()
    expect(badges()).toEqual([])
    expect(texts()).toEqual(expect.arrayContaining(['Board', 'Classic', 'A wall through center ice']))
    // Its gauge is the dial's: both boards then Rink, the board lit, round the setting's icon.
    expect(gauges()).toEqual([{ segments: 3, lit: [0], accent: look.accentColor, muted: look.mutedColor }])
    expect(icons()).toContain('view-grid-outline')

    // Rink on: named in the pick, lit in the gauge.
    ;(TriggerGaugeHost as unknown as jest.Mock).mockClear()
    rerender(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='board' host={host} icon='view-grid-outline' accessibilityLabel='Board' sections={board(jest.fn(), onRink, true)} {...look} />}</List>)
    await settle()
    expect(rowRipple('Board: Classic + Rink')).toBeDefined()
    expect(gauges().at(-1)).toEqual(expect.objectContaining({ segments: 3, lit: [0, 2] }))

    // Its menu is the dial's: under the dial's id, both sections in it; flipping Rink keeps it open.
    expect(rowRipple('Board: Classic + Rink')).toMatchObject({ accessibilityRole: 'button', 'aria-expanded': false })
    act(() => rowRipple('Board: Classic + Rink').onPress())
    await settle()
    expect(rowRipple('Board: Classic + Rink')).toMatchObject({ 'aria-expanded': true })
    expect(hostBoxRef.current!.openId).toBe('board')
    expect(texts()).toEqual(expect.arrayContaining(['Gauntlet', 'Rink']))
    act(() => menuRow('Rink').onPress())
    expect(onRink).toHaveBeenLastCalledWith([])
    expect(hostBoxRef.current!.openId).toBe('board')
  })

  it('names a titled section after the first in the caption, not the pick: Match rules', async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='matchRules' host={host} icon='flag-checkered' accessibilityLabel='Match rules' sections={matchRules()} {...look} />}</List>)
    await settle()
    expect(rowRipple('Match rules: First to 5')).toBeDefined()
    expect(() => rowRipple('Tip-off: Face-Off')).toThrow()
    expect(texts()).toEqual(expect.arrayContaining(['Match rules', 'Tip-off: Face-Off']))
    // The dial's gauge: three scores then one tip-off, both lit.
    expect(gauges()).toEqual([expect.objectContaining({ segments: 4, lit: [1, 3] })])
  })

  it('draws a single on/off option alone as a toggle row, with no dial or menu', async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='board' host={host} icon='view-grid-outline' accessibilityLabel='Board' sections={rinkAlone()} {...look} />}</List>)
    await settle()

    // Rink: a toggle row, off, on the surface's grey, with no menu and no gauge.
    expect(rowRipple('Rink off')).toEqual(expect.objectContaining({ accessibilityRole: 'switch', 'aria-checked': false }))
    expect(texts()).toEqual(expect.arrayContaining(['Rink', 'Rounded corners + net pocket']))
    expect(badges()).toEqual([{ source: 'rounded-corner', ...OFF }])
    expect(gauges()).toEqual([])
    expect(() => rowRipple('Board: None')).toThrow()
  })

  it("flips the toggle's option from anywhere on its row, its badge lit while on", async () => {
    const onRink = jest.fn()
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='board' host={host} icon='view-grid-outline' accessibilityLabel='Board' sections={rinkAlone(onRink, true)} {...look} />}</List>)
    await settle()

    expect(badges()).toEqual(expect.arrayContaining([{ source: 'rounded-corner', ...ON }]))
    expect(rowRipple('Rink on')).toMatchObject({ 'aria-checked': true })
    act(() => rowRipple('Rink on').onPress())
    expect(onRink).toHaveBeenLastCalledWith([])
  })

  it("shows the pick's icon in its gauge where its dial does, or the setting's", async () => {
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='tipoff' host={host} icon='flag-checkered' accessibilityLabel='Tip-off' sections={[matchRules()[1]]} {...look} />}</List>)
    await settle()
    expect(icons()).toContain('hockey-puck')
    ;(Icon as unknown as jest.Mock).mockClear()
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='matchRules' host={host} icon='flag-checkered' accessibilityLabel='Match rules' sections={matchRules()} {...look} />}</List>)
    await settle()
    expect(icons()).toContain('flag-checkered')
    expect(icons()).not.toContain('hockey-puck')
  })

  it("opens its dial's menu under the dial's id, titled by the row with each section's heading, closing on a pick as its dial does", async () => {
    const onScore = jest.fn()
    const hostBoxRef: HostBox = { current: null }
    render(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='matchRules' host={host} icon='flag-checkered' accessibilityLabel='Match rules' autoDismiss={false} sections={matchRules(onScore)} {...look} />}</List>)
    await settle()
    ;(Text as unknown as jest.Mock).mockClear()

    act(() => rowRipple('Match rules: First to 5').onPress())
    await settle()

    expect(hostBoxRef.current!.openId).toBe('matchRules')
    expect(openMenus()).not.toHaveLength(0)
    const headers = (Text as unknown as jest.Mock).mock.calls.filter(([props]) => props.accessibilityRole === 'header').map(([props]) => props.children)
    expect(new Set(headers)).toEqual(new Set(['Match rules', 'Tip-off']))
    expect(texts()).toEqual(expect.arrayContaining(['First to 3', 'First to 7', 'Face-Off']))

    // autoDismiss false keeps it open for the other section, as the dial's.
    act(() => menuRow('First to 7').onPress())
    expect(onScore).toHaveBeenCalledWith(7)
    expect(hostBoxRef.current!.openId).toBe('matchRules')
  })

  it('closes on a single pick by default', async () => {
    const onScore = jest.fn()
    const hostBoxRef: HostBox = { current: null }
    render(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='score' host={host} icon='flag-checkered' accessibilityLabel='Score to win' sections={[matchRules(onScore)[0]]} {...look} />}</List>)
    await settle()
    act(() => rowRipple('Score to win: First to 5').onPress())
    await settle()
    act(() => menuRow('First to 3').onPress())
    expect(onScore).toHaveBeenCalledWith(3)
    expect(hostBoxRef.current!.openId).toBeNull()
  })

  it('hangs the menu from the chevron, a 44pt anchor at the row’s end, and places it by its measured height', async () => {
    const hostBoxRef: HostBox = { current: null }
    render(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='matchRules' host={host} icon='flag-checkered' accessibilityLabel='Match rules' sections={matchRules()} {...look} />}</List>)
    await settle()
    act(() => rowRipple('Match rules: First to 5').onPress())
    await settle()

    // Laid out unseen, then measured and shown.
    expect(openMenus().at(-1)[0]).toEqual(expect.objectContaining({ hidden: true, triggerSize: 44 }))
    const box = (mockViewRender as jest.Mock).mock.calls.findLast(([props]) => typeof props.onLayout === 'function' && JSON.stringify(props.style ?? {}).includes('"width":200'))
    act(() => box![0].onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 120 } } }))
    await settle()
    expect(openMenus().at(-1)[0]).toEqual(expect.objectContaining({ hidden: false, verticalAlign: 'below' }))
  })

  it('sums up a multi-select section of several options, whose menu stays open on a pick', async () => {
    const onChange = jest.fn()
    const hostBoxRef: HostBox = { current: null }
    const powerups: MenuSection[] = [
      {
        kind: 'multi',
        id: 'powerups',
        options: [
          { value: 'boost', label: 'Boost' },
          { value: 'shield', label: 'Shield' },
          { value: 'ghost', label: 'Ghost' }
        ],
        value: ['boost', 'ghost'],
        onChange
      }
    ]
    render(<List hostBoxRef={hostBoxRef}>{(host) => <SectionedDropdown id='powerups' host={host} icon='flash' accessibilityLabel='Powerups' sections={powerups} {...look} />}</List>)
    await settle()

    act(() => rowRipple('Powerups: Boost, Ghost').onPress())
    await settle()
    act(() => menuRow('Shield').onPress())
    expect(onChange).toHaveBeenCalledWith(['boost', 'ghost', 'shield'])
    expect(hostBoxRef.current!.openId).toBe('powerups')
  })

  it("keeps a static icon in its gauge, as its dial does (a mallet, not a size's small dot)", async () => {
    const sections: MenuSection[] = [{ kind: 'single', id: 'paddleSize', options: [{ value: 'm', label: 'Medium', icon: 'circle-medium' }], value: 'm', onChange: jest.fn() }]
    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown id='paddleSize' host={host} icon='circle-double' staticIcon accessibilityLabel='Paddle size' sections={sections} {...look} />}</List>)
    await settle()
    expect(icons()).toContain('circle-double')
    expect(icons()).not.toContain('circle-medium')
  })

  it('stays a dial in a compact group, or where its own compact says so', async () => {
    render(
      <List hostBoxRef={{ current: null }} compact>
        {(host) => <SectionedDropdown id='board' host={host} icon='view-grid-outline' accessibilityLabel='Board' sections={board()} {...look} />}
      </List>
    )
    await settle()
    expect(IconButton).toHaveBeenCalledWith(expect.objectContaining({ accessibilityLabel: 'Board: Classic' }), undefined)
    ;(IconButton as jest.Mock).mockClear()

    render(<List hostBoxRef={{ current: null }}>{(host) => <SectionedDropdown compact id='speed' host={host} icon='speedometer' accessibilityLabel='Speed' sections={matchRules()} {...look} />}</List>)
    await settle()
    expect(IconButton).toHaveBeenCalledWith(expect.objectContaining({ accessibilityLabel: 'Speed: First to 5' }), undefined)
  })
})

describe('OptionGroup', () => {
  const groupStyle = () => Object.assign({}, ...[(mockViewRender as jest.Mock).mock.calls.at(-1)[0].style].flat(Infinity).filter(Boolean))

  it('lays dials in a wrapping, centered row with its gap', () => {
    render(
      <OptionGroup compact gap={14}>
        {null}
      </OptionGroup>
    )
    expect(groupStyle()).toEqual(expect.objectContaining({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 }))
  })

  it('runs a list full width, up to its cap, centered', () => {
    render(<OptionGroup compact={false}>{null}</OptionGroup>)
    expect(groupStyle()).toEqual(expect.objectContaining({ width: '100%', maxWidth: LIST_MAX_WIDTH, alignSelf: 'center' }))
    expect(groupStyle()).not.toHaveProperty('flexDirection')
  })
})

// A menu hanging from a row in a scrolling list is cut off where it leaves the scroller, so every
// placement inside a PopoverBoundsProvider keeps within its view.
describe('PopoverBoundsProvider', () => {
  const fake = (x: number, y: number, width: number, height: number) => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(x, y, width, height) }) as unknown as ViewInstance

  it("bounds a placement given none of its own by the provider's view", () => {
    const scroller = { current: fake(0, 100, 402, 500) }
    const wrapper = ({ children }: { children: ReactNode }) => createElement(PopoverBoundsProvider, { value: scroller }, children)
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 200, 100), { initialProps: { open: false }, wrapper })
    result.current.triggerRef.current = fake(100, 300, 44, 44)
    act(() => rerender({ open: true }))
    // Below: 600 - 12 - 344 - 8 = 236, not the window's 862 - 352 = 510.
    expect(result.current.maxHeight).toBe(236)
  })

  it('lets bounds of its own win', () => {
    const scroller = { current: fake(0, 100, 402, 500) }
    const own = { current: fake(0, 0, 402, 874) }
    const wrapper = ({ children }: { children: ReactNode }) => createElement(PopoverBoundsProvider, { value: scroller }, children)
    const { result, rerender } = renderHook(({ open }) => useAutoAlign(open, 200, 100, own), { initialProps: { open: false }, wrapper })
    result.current.triggerRef.current = fake(100, 300, 44, 44)
    act(() => rerender({ open: true }))
    expect(result.current.maxHeight).toBe(862 - 344 - 8)
  })
})
