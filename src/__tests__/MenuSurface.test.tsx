import { TouchableRipple } from '@rific/feedback-press'
import { act, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, type TextStyle, type ViewStyle } from 'react-native'
import { Text } from 'react-native-paper'

import { mockViewRender } from '../__mocks__/react-native'
import { InlineColorPicker } from '../InlineColorPicker'
import { LabeledDropdown } from '../LabeledDropdown'
import { type MenuLook, type MenuSurface, MenuSurfaceFrame, type MenuSurfaceProps, MenuSurfaceProvider, useMenuLook } from '../MenuSurface'
import { PopoverBody } from '../PopoverBody'
import { SectionedDropdown } from '../SectionedDropdown'
import { type PopoverHost, usePopoverHost } from '../usePopoverHost'

// Only what each menu hands its box and caret matters here: PopoverBody.test.tsx covers the rest of it.
jest.mock('../PopoverBody', () => ({ PopoverBody: jest.fn(({ visible, children }: { visible: boolean; children: ReactNode }) => (visible ? children : null)) }))
jest.mock('../TriggerGaugeHost', () => ({ __esModule: true, default: jest.fn(() => null) }))

// TiltTastic's paper in a wooden frame (Jay, 2026-12-23).
const Wood = jest.fn((_props: MenuSurfaceProps) => <>wood </>)
const PAPER: MenuSurface = {
  Surface: Wood,
  edgeWidth: 5,
  fontFamily: 'Paper',
  light: { background: '#F4E8D3', text: '#332214', muted: '#664E38', edge: '#96693F' },
  dark: { background: '#35271D', text: '#F5E8D4', muted: '#CDB899', edge: '#7C5736' }
}

const COLOR = '#ff00ff'
// The mock's own StyleSheet.flatten hands an array straight back.
const flat = <T extends object>(style: unknown): T => Object.assign({}, ...[style].flat(9).filter(Boolean)) as T
// A menu's box is the ScrollView its rows are in.
const boxStyle = () => flat<ViewStyle>((ScrollView as unknown as jest.Mock).mock.lastCall![0].style)
const caret = () => {
  const { caretColor, caretBorderColor, caretBorderWidth } = (PopoverBody as jest.Mock).mock.lastCall![0]
  return { caretColor, caretBorderColor, caretBorderWidth }
}
const textStyle = (label: string) => flat<TextStyle>((Text as unknown as jest.Mock).mock.calls.map(([props]) => props).findLast(({ children }) => children === label)?.style)

beforeEach(() => {
  mockViewRender.mockClear()
  Wood.mockClear()
  ;(PopoverBody as jest.Mock).mockClear()
  ;(Text as unknown as jest.Mock).mockClear()
  ;(TouchableRipple as unknown as jest.Mock).mockClear()
})

describe('useMenuLook', () => {
  const lookOf = (dark: boolean, surface?: MenuSurface) => {
    let look: MenuLook | undefined
    function Probe() {
      look = useMenuLook({ color: COLOR, dark, borderWidth: 2 })
      return null
    }
    render(
      <MenuSurfaceProvider surface={surface}>
        <Probe />
      </MenuSurfaceProvider>
    )
    return look!
  }

  it("is black or white with a border in the menu's color, as every arcade game has it", () => {
    expect(lookOf(false)).toEqual({ background: '#FFFFFF', text: '#000000', edgeWidth: 2, boxStyle: { backgroundColor: '#FFFFFF', borderColor: COLOR }, caret: { caretColor: '#FFFFFF', caretBorderColor: COLOR, caretBorderWidth: 2 } })
    expect(lookOf(true)).toMatchObject({ background: '#000000', text: '#FFFFFF', boxStyle: { backgroundColor: '#000000', borderColor: COLOR } })
  })

  it("is the game's own surface's colors in each theme, the box left clear inside its edge", () => {
    expect(lookOf(false, PAPER)).toMatchObject({ background: '#F4E8D3', text: '#332214', muted: '#664E38', fontFamily: 'Paper', edgeWidth: 5 })
    const dark = lookOf(true, PAPER)
    expect(dark).toMatchObject({ background: '#35271D', text: '#F5E8D4', muted: '#CDB899', caret: { caretColor: '#7C5736', caretBorderColor: '#7C5736' } })
    // No shadow of its own either: the surface draws one, and a clear box's would show its rows'.
    expect(dark.boxStyle).toEqual({ backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 5, elevation: 0, shadowOpacity: 0 })
  })
})

describe('MenuSurfaceFrame', () => {
  it('is only its children without a surface', () => {
    const { container } = render(
      <MenuSurfaceFrame color={COLOR} dark>
        <>rows</>
      </MenuSurfaceFrame>
    )
    expect(container.textContent).toBe('rows')
    expect(mockViewRender).not.toHaveBeenCalled()
  })

  it('draws the surface behind them, out of the way of taps, at the menu corner radius', () => {
    const { container } = render(
      <MenuSurfaceProvider surface={PAPER}>
        <MenuSurfaceFrame color={COLOR} dark>
          <>rows</>
        </MenuSurfaceFrame>
      </MenuSurfaceProvider>
    )
    expect(container.textContent).toBe('wood rows')
    expect(Wood.mock.lastCall![0]).toEqual({ radius: 12, color: COLOR, dark: true })
    expect(mockViewRender.mock.calls.some(([props]) => props.pointerEvents === 'none' && props.style === StyleSheet.absoluteFill)).toBe(true)
  })
})

describe('the menus on it', () => {
  type Draw = (host: PopoverHost) => ReactNode
  function Open({ draw }: { draw: Draw }) {
    return draw(usePopoverHost())
  }
  // Open from its trigger, whose press is the first ripple drawn.
  const show = async (draw: Draw, surface?: MenuSurface) => {
    render(
      <MenuSurfaceProvider surface={surface}>
        <Open draw={draw} />
      </MenuSurfaceProvider>
    )
    await act(async () => (TouchableRipple as unknown as jest.Mock).mock.calls[0]?.[0].onPress())
  }

  const labeled: Draw = (host) => (
    <LabeledDropdown
      id='level'
      host={host}
      options={[
        { value: 'easy', label: 'Easy' },
        { value: 'hard', label: 'Hard' }
      ]}
      value='easy'
      onChange={jest.fn()}
      color={COLOR}
      dark={false}
    />
  )
  const colors: Draw = (host) => <InlineColorPicker id='color' host={host} value='#ff0000' onChange={jest.fn()} dark={false} />

  it.each([
    ['LabeledDropdown', labeled],
    ['InlineColorPicker', colors]
  ])('%s leaves its box clear in the surface, and the caret carries the edge on', async (_name, draw) => {
    await show(draw, PAPER)
    expect(Wood).toHaveBeenCalled()
    expect(boxStyle()).toMatchObject({ backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 5 })
    expect(caret()).toMatchObject({ caretColor: '#96693F', caretBorderColor: '#96693F' })
  })

  it("LabeledDropdown writes its rows in the surface's own ink", async () => {
    await show(labeled, PAPER)
    expect(textStyle('Hard')).toMatchObject({ color: '#332214' })
  })

  function Dial({ onHost }: { onHost: (host: PopoverHost) => void }) {
    const host = usePopoverHost()
    onHost(host)
    return (
      <SectionedDropdown
        id='mode'
        host={host}
        icon='flag'
        accessibilityLabel='Mode'
        sections={[
          {
            kind: 'single',
            id: 'mode',
            title: 'Mode',
            options: [
              { value: 'play', label: 'Play' },
              { value: 'daily', label: 'Daily' }
            ],
            value: 'play',
            onChange: jest.fn()
          }
        ]}
        accentColor={COLOR}
        mutedColor='#888888'
        dark={false}
      />
    )
  }

  it("a settings dial's menu is on it too, in its ink and type, told the accent its picked rows are filled with", async () => {
    let host: PopoverHost | undefined
    render(
      <MenuSurfaceProvider surface={PAPER}>
        <Dial onHost={(next) => (host = next)} />
      </MenuSurfaceProvider>
    )
    await act(async () => host!.toggle('mode'))
    expect(Wood.mock.lastCall![0]).toEqual({ radius: 12, color: COLOR, dark: false })
    expect(textStyle('Daily')).toMatchObject({ color: '#664E38', fontFamily: 'Paper' })
  })
})
