import { useAutoPaperTheme } from '@rific/auto-paper'
import { Button } from '@rific/feedback-press'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Icon, Text } from 'react-native-paper'

import { mockViewRender } from '../__mocks__/react-native'
import { BaseSettingsDialog } from '../BaseSettingsDialog'
import { ConfirmDialog } from '../ConfirmDialog'
import { DialogAccentProvider } from '../DialogAccent'
import { DialogHeader } from '../DialogHeader'
import { HowToPlayDialog } from '../guide/HowToPlayDialog'

// Jay, 2026-12-24, a yellow player in light mode, on the update dialog: "a mustard color instead of my selected yellow".
const PICKED = '#ffeb3b'
const PRIMARY = '#000004' // The mock theme's own shade
const ON_PRIMARY = '#000001'
const ON_SURFACE = '#000002'

const button = (label: string) => (Button as jest.Mock).mock.calls.map(([props]) => props).find((props) => props.children === label)
const title = (words: string) => (Text as unknown as jest.Mock).mock.calls.map(([props]) => props).find((props) => props.children === words && props.accessibilityRole === 'header')
const titleColor = (words: string) => [title(words).style].flat(Infinity).findLast((style: { color?: string } | undefined) => style?.color)?.color
const icons = (source: string) => (Icon as jest.Mock).mock.calls.map(([props]) => props).filter((props) => props.source === source)
const inPicked = (dialog: ReactElement, color = PICKED) => render(<DialogAccentProvider color={color}>{dialog}</DialogAccentProvider>)

const update = <ConfirmDialog visible title='Update Available' message='' confirmLabel='Restart' cancelLabel='Later' icon='update' onConfirm={jest.fn()} onCancel={jest.fn()} />
const guide = (
  <HowToPlayDialog
    visible
    steps={[
      { title: 'One', body: '' },
      { title: 'Two', body: '' }
    ]}
    onFinish={jest.fn()}
    onSkip={jest.fn()}
  />
)
const settings = <BaseSettingsDialog visible onDismiss={jest.fn()} version={1} />

describe("a dialog in the player's own color", () => {
  beforeEach(() => jest.clearAllMocks())

  it.each([
    ['ConfirmDialog', update, 'Update Available', 'Restart', 'update'],
    ['HowToPlayDialog', guide, 'How to Play', 'Next', 'help-circle-outline'],
    ['Settings', settings, 'Settings', 'Done', 'cog']
  ])("%s fills its button and its icon with it, the icon in a line of the theme's shade, and writes its title as text", (_name, dialog, words, label, icon) => {
    const { unmount } = inPicked(dialog)
    expect(button(label)).toMatchObject({ mode: 'contained', buttonColor: PICKED, textColor: '#ffffff' })
    expect(titleColor(words)).toBe(ON_SURFACE)
    const drawn = icons(icon).map((props) => props.color)
    // The line first, all round, then the icon over it.
    expect(drawn).toEqual([...Array(8).fill(PRIMARY), PICKED])
    unmount()
  })

  it.each([
    ['no color given', undefined],
    ["the theme's own", PRIMARY]
  ])('is as it always was with %s', (_name, color) => {
    const { unmount } = render(<DialogAccentProvider color={color}>{update}</DialogAccentProvider>)
    expect(button('Restart')).toMatchObject({ buttonColor: PRIMARY, textColor: ON_PRIMARY })
    expect(titleColor('Update Available')).toBe(PRIMARY)
    expect(icons('update').map((props) => props.color)).toEqual([PRIMARY])
    unmount()
  })

  it('leaves a destructive one in the danger red', () => {
    const { danger, onDanger } = (useAutoPaperTheme as jest.Mock)().colors
    const { unmount } = inPicked(<ConfirmDialog visible destructive title='Delete?' message='' confirmLabel='Delete' icon='trash-can-outline' onConfirm={jest.fn()} />)
    expect(button('Delete')).toMatchObject({ buttonColor: danger, textColor: onDanger })
    expect(titleColor('Delete?')).toBe(danger)
    expect(icons('trash-can-outline').map((props) => props.color)).toEqual([danger])
    unmount()
  })

  it("leaves a header alone that's given colors of its own", () => {
    const { unmount } = inPicked(<DialogHeader icon='account-arrow-right' title='Pass to Sam' color='#111111' iconColor='#f44336' />)
    expect(titleColor('Pass to Sam')).toBe('#111111')
    expect(icons('account-arrow-right').map((props) => props.color)).toEqual(['#f44336'])
    unmount()
  })

  it("marks the How to Play page you're on in it, with the line round it", () => {
    const { unmount } = inPicked(guide)
    type Dot = { backgroundColor?: string; borderColor?: string }
    const dots = mockViewRender.mock.calls.map(([props]) => ([props.style].flat(Infinity) as (Dot | false | undefined)[]).filter((style): style is Dot => !!style))
    const lit = dots.filter((dot) => dot.some((style) => style.backgroundColor === PICKED))
    expect(lit).toHaveLength(1)
    expect(lit[0].some((style) => style.borderColor === PRIMARY)).toBe(true)
    unmount()
  })
})
