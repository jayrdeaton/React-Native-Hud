import { Button, IconButton } from '@rific/feedback-press'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { act, render } from '@testing-library/react'
import { useEffect } from 'react'
import { Platform, useWindowDimensions } from 'react-native'
import { Text } from 'react-native-paper'

import { mockBackHandlerAdd, mockViewRender } from '../__mocks__/react-native'
import { BaseStatsScreen } from '../BaseStatsScreen'
import { PopoverBody } from '../PopoverBody'

const INSETS = { top: 0, left: 0, bottom: 0, right: 0 }
const LETTERING = { fontFamily: 'AlphaSketch' }

// See StatRow.test.tsx's own header comment for why this inspects the Text mock directly rather
// than screen.getByText - this package's own View/Text mocks leave no per-Text DOM boundary once
// more than one Text renders as siblings (title + children content here).
function renderedTexts() {
  return (Text as jest.Mock).mock.calls.map((c) => c[0].children)
}

// Same flatten/viewStyles pattern as PopoverBody.test.tsx's own header comment - every <View>
// rendered anywhere in the tree, as its flattened style-entry list, so a backgroundColor override
// can be asserted without depending on which View call index carries it.
const flatten = (style: unknown): Record<string, unknown>[] =>
  ([] as unknown[])
    .concat(style as never)
    .flat(Infinity)
    .filter(Boolean) as Record<string, unknown>[]
const viewStyles = (): Record<string, unknown>[][] => (mockViewRender as jest.Mock).mock.calls.map((call) => flatten((call[0] as { style?: unknown }).style))

describe('BaseStatsScreen', () => {
  it('renders the back button and title, and its children', () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS}>
        <Text>section content</Text>
      </BaseStatsScreen>
    )

    expect(renderedTexts()).toContain('Achievements')
    expect(renderedTexts()).toContain('section content')
    expect((IconButton as jest.Mock).mock.calls[0][0].icon).toBe('arrow-left')
  })

  // The Settings sheet's and the Profiles screen's edge fade, so every scrolling screen in the fleet reads the same.
  it('scrolls its content (children and the reset button) in a FadingScrollView', () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS} onReset={jest.fn()}>
        <Text>section content</Text>
      </BaseStatsScreen>
    )

    const scrollCalls = (FadingScrollView as unknown as jest.Mock).mock.calls
    expect(scrollCalls.length).toBeGreaterThan(0)
    expect(scrollCalls[scrollCalls.length - 1][0].showsVerticalScrollIndicator).toBe(false)
    expect(renderedTexts()).toContain('section content')
    const buttonCalls = (Button as jest.Mock).mock.calls
    expect(buttonCalls[buttonCalls.length - 1][0].children).toBe('Reset All Stats')
  })

  // Android walks every view on the page each frame it scrolls, on screen or not: 45 fps on an LG Stylo 6
  // in CardTastic's Stats, 60 with the children past the edges dropped. They're dropped by their own
  // bounds, and an open menu hangs outside its row's, so a row scrolled off took its menu with it.
  describe('its off-screen children', () => {
    const originalOS = Platform.OS
    const scrollProps = () => (FadingScrollView as unknown as jest.Mock).mock.calls.at(-1)![0]
    const page = (...open: boolean[]) => (
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS}>
        {open.map((visible, i) => (
          <PopoverBody key={i} visible={visible}>
            <Text>menu</Text>
          </PopoverBody>
        ))}
      </BaseStatsScreen>
    )

    afterEach(() => {
      Platform.OS = originalOS
    })

    it('are dropped on Android, the page holding still from a menu on it opening until the last one closes', () => {
      Platform.OS = 'android'
      const { rerender } = render(page(false, false))
      expect(scrollProps()).toMatchObject({ removeClippedSubviews: true, scrollEnabled: true })

      for (const open of [
        [true, false],
        [true, true],
        [false, true]
      ]) {
        rerender(page(...open))
        expect(scrollProps()).toMatchObject({ removeClippedSubviews: true, scrollEnabled: false })
      }

      rerender(page(false, false))
      expect(scrollProps()).toMatchObject({ removeClippedSubviews: true, scrollEnabled: true })
    })

    it('let the page scroll again once an open menu is unmounted', () => {
      Platform.OS = 'android'
      const { rerender } = render(page(true))
      expect(scrollProps().scrollEnabled).toBe(false)

      rerender(page())

      expect(scrollProps().scrollEnabled).toBe(true)
    })

    it.each(['ios', 'web'] as const)('stay on %s, where the page scrolls under an open menu', (os) => {
      Platform.OS = os
      const { rerender } = render(page(false))
      ;(FadingScrollView as unknown as jest.Mock).mockClear()

      rerender(page(true))

      expect(scrollProps()).toMatchObject({ removeClippedSubviews: false, scrollEnabled: true })
      // The rerender's own, and none from the menu.
      expect((FadingScrollView as unknown as jest.Mock).mock.calls).toHaveLength(1)
    })
  })

  // Jay, 2026-11-30: on a phone held sideways the header band kept a sixth of the height, whatever was scrolled to.
  describe('in a landscape window', () => {
    const setWindow = (width: number, height: number) => (useWindowDimensions as jest.Mock).mockReturnValue({ width, height, scale: 3, fontScale: 1 })
    const scrollProps = () => (FadingScrollView as unknown as jest.Mock).mock.calls.at(-1)![0]
    const contentStyle = () => Object.assign({}, ...flatten(scrollProps().contentContainerStyle))
    const scrollStyle = () => Object.assign({}, ...flatten(scrollProps().style))
    // The header's View is the one that pads itself to the corner; the window's height is kept by whatever isn't absolute.
    const header = () => Object.assign({}, ...viewStyles().find((styles) => styles.some((style) => 'paddingLeft' in style))!)
    const page = (props: Partial<Parameters<typeof BaseStatsScreen>[0]> = {}) => (
      <BaseStatsScreen title='Stats' onBack={jest.fn()} insets={INSETS} {...props}>
        <Text>section content</Text>
      </BaseStatsScreen>
    )

    beforeEach(() => setWindow(874, 402))
    afterEach(() => setWindow(402, 874))

    it('the arrow stands in the corner over the page, and the title is the first line of what scrolls', () => {
      render(page({ insets: { ...INSETS, left: 62 } }))

      expect(header()).toMatchObject({ position: 'absolute', top: 0, left: 0, zIndex: 1, paddingTop: 8, paddingLeft: 70 })
      expect(renderedTexts()).toEqual(['Stats', 'section content'])
      expect(contentStyle()).toMatchObject({ paddingTop: 14 })
    })

    it('upright, the header keeps its place above the page', () => {
      setWindow(402, 874)
      render(page({ maxContentWidth: 640 }))

      expect(header().position).toBeUndefined()
      expect(contentStyle().paddingTop).toBeUndefined()
      expect(contentStyle().paddingHorizontal).toBe(20)
    })

    it('keeps the page clear of the arrow, the same on both sides, and starts it under the status bar', () => {
      render(page({ insets: { top: 24, left: 62, right: 34, bottom: 0 } }))

      expect(contentStyle().paddingHorizontal).toBe(122)
      expect(scrollStyle().marginTop).toBe(24)
    })

    it('caps the page where there is room for the cap beside the arrow', () => {
      const { unmount } = render(page({ maxContentWidth: 640, insets: { ...INSETS, left: 62 } }))
      expect(contentStyle().paddingHorizontal).toBe(137)
      unmount()

      setWindow(667, 375)
      render(page({ maxContentWidth: 640 }))
      expect(contentStyle().paddingHorizontal).toBe(60)
    })

    it("draws the page's own tabs first, in the title's place", () => {
      const { unmount } = render(page({ tabs: <Text>tabs</Text> }))
      expect(renderedTexts()).toEqual(['tabs', 'section content'])
      unmount()

      ;(Text as jest.Mock).mockClear()
      setWindow(402, 874)
      render(page({ tabs: <Text>tabs</Text> }))
      expect(renderedTexts()).toEqual(['Stats', 'tabs', 'section content'])
    })

    it('turning the window remounts nothing on the page', () => {
      const unmounted = jest.fn()
      const Section = () => {
        useEffect(() => unmounted, [])
        return <Text>section</Text>
      }
      const turned = () => (
        <BaseStatsScreen onBack={jest.fn()} insets={INSETS} tabs={<Section />}>
          <Section />
        </BaseStatsScreen>
      )
      const { rerender } = render(turned())

      setWindow(402, 874)
      rerender(turned())
      setWindow(874, 402)
      rerender(turned())

      expect(unmounted).not.toHaveBeenCalled()
    })
  })

  it('accepts a custom title', () => {
    render(
      <BaseStatsScreen title='Stats' onBack={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    expect(renderedTexts()).toContain('Stats')
    expect(renderedTexts()).not.toContain('Achievements')
  })

  it("letters its title in a game's own title style", () => {
    render(
      <BaseStatsScreen title='Stats' titleStyle={LETTERING} onBack={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    const title = (Text as jest.Mock).mock.calls.map((c) => c[0]).find((props) => props.children === 'Stats')
    expect(flatten(title.style)).toContainEqual({ fontFamily: 'AlphaSketch' })
  })

  it('invokes onBack exactly once when the back button fires', () => {
    const onBack = jest.fn()
    render(
      <BaseStatsScreen onBack={onBack} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    ;(IconButton as jest.Mock).mock.calls[0][0].onPress()
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it("labels the back button 'Back' for screen readers by default, and accepts a backLabel", () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS} backLabel='Menu'>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    expect((IconButton as jest.Mock).mock.calls.map((c) => c[0].accessibilityLabel)).toEqual(['Back', 'Menu'])
  })

  it('passes no hitSlop to the back button by default, and forwards an opted-in one, number or Insets', () => {
    const insetsSlop = { top: 4, bottom: 4, left: 4, right: 4 }
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS} hitSlop={4}>
        <Text>content</Text>
      </BaseStatsScreen>
    )
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS} hitSlop={insetsSlop}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    expect((IconButton as jest.Mock).mock.calls.map((c) => c[0].hitSlop)).toEqual([undefined, 4, insetsSlop])
  })

  it('omits the reset button entirely when onReset is not provided', () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    expect((Button as jest.Mock).mock.calls).toHaveLength(0)
  })

  it('opening the reset button shows the confirm dialog, and Reset invokes onReset then closes it', () => {
    const onReset = jest.fn()
    render(
      <BaseStatsScreen onBack={jest.fn()} onReset={onReset} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    const resetTrigger = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset All Stats')![0]
    act(() => resetTrigger.onPress())

    expect(renderedTexts()).toContain('Reset Everything?')

    // Cleared right before the closing action so the check below reflects only THIS render pass
    // - mock.calls accumulates across the whole test otherwise, and the dialog's now-stale
    // "Reset Everything?" call from the open state would still show up in the history.
    ;(Text as jest.Mock).mockClear()
    const confirmButton = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset')![0]
    act(() => confirmButton.onPress())

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(renderedTexts()).not.toContain('Reset Everything?')
  })

  it('Cancel dismisses the confirm dialog without invoking onReset', () => {
    const onReset = jest.fn()
    render(
      <BaseStatsScreen onBack={jest.fn()} onReset={onReset} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    const resetTrigger = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset All Stats')![0]
    act(() => resetTrigger.onPress())

    // See the identical mockClear() comment in the Reset-confirms test above.
    ;(Text as jest.Mock).mockClear()
    const cancelButton = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Cancel')![0]
    act(() => cancelButton.onPress())

    expect(onReset).not.toHaveBeenCalled()
    expect(renderedTexts()).not.toContain('Reset Everything?')
  })

  // The confirm is a Portal over a View, not a Modal, so before ConfirmDialog listened for back itself
  // the press went to whatever was underneath - in Hangman, the screen's own back listener, which
  // closed the whole screen with the confirm still up.
  it('Android back cancels the reset confirm without resetting or leaving the screen', () => {
    const onBack = jest.fn()
    const onReset = jest.fn()
    render(
      <BaseStatsScreen onBack={onBack} onReset={onReset} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    const resetTrigger = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset All Stats')![0]
    act(() => resetTrigger.onPress())
    expect(renderedTexts()).toContain('Reset Everything?')

    ;(Text as jest.Mock).mockClear()
    const handler = mockBackHandlerAdd.mock.calls.find(([event]) => event === 'hardwareBackPress')![1]
    let consumed = false
    act(() => {
      consumed = handler()
    })

    expect(consumed).toBe(true)
    expect(onReset).not.toHaveBeenCalled()
    expect(onBack).not.toHaveBeenCalled()
    expect(renderedTexts()).not.toContain('Reset Everything?')
  })

  it('accepts custom reset copy', () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} onReset={jest.fn()} resetLabel='Reset High Scores' resetConfirmTitle='Clear scores?' resetConfirmBody='Cannot be undone.' insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    // The reset button's own label is a Button child (Button's mock renders its bare string
    // children directly, never through the Text mock), so this is asserted via Button's own mock
    // calls, not renderedTexts() - see that helper's own header comment.
    const resetTrigger = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset High Scores')![0]
    act(() => resetTrigger.onPress())
    expect(renderedTexts()).toContain('Clear scores?')
    expect(renderedTexts()).toContain('Cannot be undone.')
  })

  it('accepts fg/bg overrides in place of the dark-mode-derived defaults', () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} onReset={jest.fn()} insets={INSETS} fg='#123456' bg='#ABCDEF'>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    expect((IconButton as jest.Mock).mock.calls[0][0].iconColor).toBe('#123456')
    const titleProps = (Text as jest.Mock).mock.calls.find((c) => c[0].children === 'Achievements')![0]
    expect([titleProps.style].flat().some((s: Record<string, unknown>) => s?.color === '#123456')).toBe(true)
    expect(viewStyles().some((entries) => entries.some((e) => e.backgroundColor === '#ABCDEF'))).toBe(true)
  })

  // No more accentColor/cardBg override tests: the reset-confirm step used to be a hand-rolled
  // lookalike of ConfirmDialog with its own copy of the overlay/card/button styling (independently
  // tintable via these two props) - which is exactly how it drifted from ConfirmDialog's real look
  // in the first place. It now renders a real ConfirmDialog instance (see the render() call below),
  // so its icon/title/card/button styling is entirely ConfirmDialog's own concern and already
  // covered by ConfirmDialog.test.tsx - re-asserting it here would just be a second, redundant copy
  // of those same tests.
  it("renders the reset trigger and the confirm dialog's Reset button with matching colors.danger/onDanger fills", () => {
    render(
      <BaseStatsScreen onBack={jest.fn()} onReset={jest.fn()} insets={INSETS}>
        <Text>content</Text>
      </BaseStatsScreen>
    )

    const resetTrigger = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset All Stats')![0]
    act(() => resetTrigger.onPress())

    const confirmButton = (Button as jest.Mock).mock.calls.find((c) => c[0].children === 'Reset')![0]
    expect(resetTrigger.buttonColor).toBe(confirmButton.buttonColor)
    expect(resetTrigger.textColor).toBe(confirmButton.textColor)
  })
})
