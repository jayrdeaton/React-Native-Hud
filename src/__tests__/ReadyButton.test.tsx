import { getContrastColor, getContrastRatio, useAutoPaperTheme } from '@rific/auto-paper'
import { LetteringProvider } from '@rific/dialogs'
import { TouchableRipple } from '@rific/feedback-press'
import { render, screen } from '@testing-library/react'
import { Text } from 'react-native-paper'

import { MONO_FONT } from '../fonts'
import { ReadyButton } from '../ReadyButton'

const flatten = (style: unknown): Record<string, unknown>[] =>
  ([] as unknown[])
    .concat(style as never)
    .flat(Infinity)
    .filter(Boolean) as Record<string, unknown>[]

describe('ReadyButton', () => {
  it('renders the unready label and omits the ready background color', () => {
    render(<ReadyButton color='#ff0000' ready={false} onToggleReady={jest.fn()} />)

    expect(screen.getByText('READY?')).toBeTruthy()

    const props = (TouchableRipple as jest.Mock).mock.calls[0][0]
    const entries = flatten(props.style)
    expect(entries.some((entry) => entry.backgroundColor === '#ff0000')).toBe(false)
  })

  it('renders the ready check-mark label and includes the ready background color', () => {
    render(<ReadyButton color='#00ff00' ready onToggleReady={jest.fn()} />)

    expect(screen.getByText('READY ✓')).toBeTruthy()

    const props = (TouchableRipple as jest.Mock).mock.calls[0][0]
    const entries = flatten(props.style)
    expect(entries.some((entry) => entry.backgroundColor === '#00ff00')).toBe(true)
  })

  it('writes the ready label in the ink that reads on the color, and the unready one in the color', () => {
    ;(getContrastColor as jest.Mock).mockReturnValueOnce('#ffffff')
    render(<ReadyButton color='#3f51b5' ready onToggleReady={jest.fn()} />)
    render(<ReadyButton color='#3f51b5' ready={false} onToggleReady={jest.fn()} />)

    expect(getContrastColor).toHaveBeenCalledWith('#3f51b5')
    const inks = (Text as unknown as jest.Mock).mock.calls.map(([props]) => flatten(props.style).findLast((entry) => entry.color)?.color)
    expect(inks).toEqual(['#ffffff', '#3f51b5'])
  })

  it('writes the unready label in a shade of the color that reads on the screen, the outline keeping the color', () => {
    ;(useAutoPaperTheme as jest.Mock).mockReturnValueOnce({ dark: true })
    render(<ReadyButton color='#fdd835' ready={false} onToggleReady={jest.fn()} />)
    render(<ReadyButton color='#fdd835' ready={false} onToggleReady={jest.fn()} />)
    render(<ReadyButton color='#fdd835' ready={false} onToggleReady={jest.fn()} dark />)

    const [themeDark, themeLight, saidDark] = (Text as unknown as jest.Mock).mock.calls.map(([props]) => flatten(props.style).findLast((entry) => entry.color)?.color)
    expect(themeDark).toBe('#fdd835')
    expect(getContrastRatio(themeLight as string, '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(saidDark).toBe('#fdd835')
    const outlines = (TouchableRipple as jest.Mock).mock.calls.map(([props]) => flatten(props.style).findLast((entry) => entry.borderColor)?.borderColor)
    expect(outlines).toEqual(['#fdd835', '#fdd835', '#fdd835'])
  })

  it('says its own label in place of READY?, read with its hint, in either look', () => {
    render(<ReadyButton color='#0000ff' ready={false} onToggleReady={jest.fn()} label='CONTINUE' accessibilityHint='Continues your puzzle' />)
    render(<ReadyButton color='#0000ff' ready onToggleReady={jest.fn()} label='NEW' surfaceColor='#ffffff' />)

    expect(screen.getByText('CONTINUE')).toBeTruthy()
    expect(screen.getByText('NEW')).toBeTruthy()
    expect(screen.queryByText('READY?')).toBeNull()
    expect(screen.queryByText('READY ✓')).toBeNull()

    const [outline, pill] = (TouchableRipple as jest.Mock).mock.calls.map(([props]) => props)
    expect(outline).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'CONTINUE', accessibilityHint: 'Continues your puzzle' })
    expect(pill).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'NEW' })
  })

  it('invokes onToggleReady exactly once when the captured onPress fires', () => {
    const onToggleReady = jest.fn()
    render(<ReadyButton color='#0000ff' ready={false} onToggleReady={onToggleReady} />)

    const props = (TouchableRipple as jest.Mock).mock.calls[0][0]
    props.onPress()

    expect(onToggleReady).toHaveBeenCalledTimes(1)
  })

  it('uses an explicit labelFontFamily when provided', () => {
    render(<ReadyButton color='#123456' ready={false} onToggleReady={jest.fn()} labelFontFamily='Courier' />)

    const props = (Text as jest.Mock).mock.calls[0][0]
    const entries = flatten(props.style)
    expect(entries.some((entry) => entry.fontFamily === 'Courier')).toBe(true)
  })

  it('falls back to MONO_FONT when labelFontFamily is omitted', () => {
    render(<ReadyButton color='#123456' ready={false} onToggleReady={jest.fn()} />)

    const props = (Text as jest.Mock).mock.calls[0][0]
    const entries = flatten(props.style)
    expect(entries.some((entry) => entry.fontFamily === MONO_FONT)).toBe(true)
  })

  it('appends the style prop into the TouchableRipple style array', () => {
    const distinctiveStyle = { marginTop: 42 }
    render(<ReadyButton color='#123456' ready={false} onToggleReady={jest.fn()} style={distinctiveStyle} />)

    const props = (TouchableRipple as jest.Mock).mock.calls[0][0]
    const entries = flatten(props.style)
    expect(entries).toContainEqual(distinctiveStyle)
  })

  describe('the pill look (surfaceColor), for a loadout over a backdrop', () => {
    const rippleProps = () => (TouchableRipple as jest.Mock).mock.calls.at(-1)![0]
    const textProps = () => (Text as jest.Mock).mock.calls.at(-1)![0]

    it('is a pill on the surface, the size of a seat button, its label black in light mode', () => {
      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#fffbff' />)

      expect(screen.getByText('READY?')).toBeTruthy()
      const box = Object.assign({}, ...flatten(rippleProps().style))
      expect(box).toMatchObject({ backgroundColor: '#fffbff', borderRadius: 22, height: 44 })
      expect(box.borderWidth).toBeUndefined()
      const label = Object.assign({}, ...flatten(textProps().style))
      expect(label).toMatchObject({ color: '#000000', fontSize: 13, fontWeight: '700', letterSpacing: 1 })
    })

    it("keeps the theme's font rather than the mono one, unless a font is passed", () => {
      const { unmount } = render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#fffbff' />)
      expect(flatten(textProps().style).some((entry) => 'fontFamily' in entry)).toBe(false)
      unmount()

      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#fffbff' labelFontFamily='Serif' />)
      expect(flatten(textProps().style).some((entry) => entry.fontFamily === 'Serif')).toBe(true)
    })

    it('labels white in dark mode', () => {
      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#1d1b1e' dark />)
      expect(Object.assign({}, ...flatten(textProps().style)).color).toBe('#FFFFFF')
    })

    it("fills with the seat's color once ready, its label in that color's ink", () => {
      render(<ReadyButton color='#9d2d53' ready onToggleReady={jest.fn()} surfaceColor='#fffbff' />)

      expect(screen.getByText('READY ✓')).toBeTruthy()
      expect(Object.assign({}, ...flatten(rippleProps().style)).backgroundColor).toBe('#9d2d53')
      expect(Object.assign({}, ...flatten(textProps().style)).color).toBe('#9d2d53/ink')
    })

    it('toggles, and still takes the caller style last', () => {
      const onToggleReady = jest.fn()
      const hidden = { opacity: 0 }
      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={onToggleReady} surfaceColor='#fffbff' style={hidden} />)

      rippleProps().onPress()
      expect(onToggleReady).toHaveBeenCalledTimes(1)
      expect(flatten(rippleProps().style).at(-1)).toEqual(hidden)
    })
  })

  // A game's label lettering (AlphaTastic's labelStyle, 2026-11-25): READY? was the one label beside the seat buttons
  // that never took it.
  describe("a game's label lettering", () => {
    const LABEL = { fontFamily: 'AlphaSketchBold', fontWeight: 'normal', textTransform: 'uppercase', fontSize: 14, lineHeight: 20, letterSpacing: 0, color: '#123456' } as const
    const labelStyle = () => Object.assign({}, ...flatten((Text as jest.Mock).mock.calls.at(-1)![0].style)) as Record<string, unknown>
    const lettered = (button: React.ReactElement) => render(<LetteringProvider label={LABEL}>{button}</LetteringProvider>)

    it('letters the outline look over its monospace bold, in the seat color', () => {
      lettered(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} />)

      expect(labelStyle()).toEqual({ fontFamily: 'AlphaSketchBold', fontWeight: 'normal', textTransform: 'uppercase', fontSize: 14, lineHeight: 20, letterSpacing: 0, color: '#9d2d53' })
    })

    it("letters the pill look over its 13pt bold, in the label's own color", () => {
      lettered(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#fffbff' />)

      expect(labelStyle()).toEqual({ fontFamily: 'AlphaSketchBold', fontWeight: 'normal', textTransform: 'uppercase', fontSize: 14, lineHeight: 20, letterSpacing: 0, color: '#000000' })
    })

    it('still takes an explicit labelFontFamily over the lettering, in both looks', () => {
      lettered(<ReadyButton color='#ff0000' ready={false} onToggleReady={jest.fn()} labelFontFamily='Courier' />)
      expect(labelStyle()).toMatchObject({ fontFamily: 'Courier', textTransform: 'uppercase', fontSize: 14 })

      lettered(<ReadyButton color='#ff0000' ready={false} onToggleReady={jest.fn()} labelFontFamily='Courier' surfaceColor='#fffbff' />)
      expect(labelStyle()).toMatchObject({ fontFamily: 'Courier', textTransform: 'uppercase', fontSize: 14 })
    })

    it('changes nothing without the provider: monospace bold outlined, the theme font on the pill', () => {
      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} />)
      expect(labelStyle()).toEqual({ fontFamily: MONO_FONT, fontWeight: 'bold', color: '#9d2d53' })

      render(<ReadyButton color='#9d2d53' ready={false} onToggleReady={jest.fn()} surfaceColor='#fffbff' />)
      expect(labelStyle()).toEqual({ fontSize: 13, fontWeight: '700', letterSpacing: 1, color: '#000000' })
    })
  })
})
