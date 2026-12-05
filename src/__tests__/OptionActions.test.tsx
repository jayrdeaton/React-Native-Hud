import { Button, IconButton } from '@rific/feedback-press'
import { render } from '@testing-library/react'

import { OptionActions } from '../OptionActions'
import { OptionGroup } from '../OptionGroup'

const iconButton = IconButton as unknown as jest.Mock
const button = Button as unknown as jest.Mock

function props(mock: jest.Mock) {
  return mock.mock.calls.map(([p]) => p)
}

describe('OptionActions', () => {
  beforeEach(() => {
    iconButton.mockClear()
    button.mockClear()
  })

  it('draws two icons beside the dials, dice then reset, in the given color', () => {
    const onRandomize = jest.fn()
    const onReset = jest.fn()
    render(<OptionActions compact onRandomize={onRandomize} onReset={onReset} color='#123456' />)
    const icons = props(iconButton)
    expect(icons.map((p) => [p.icon, p.iconColor, p.accessibilityLabel])).toEqual([
      ['dice-multiple', '#123456', 'Randomize match settings'],
      ['restore', '#123456', 'Reset match settings to defaults']
    ])
    expect(button).not.toHaveBeenCalled()
    icons[0].onPress()
    icons[1].onPress()
    expect(onRandomize).toHaveBeenCalledTimes(1)
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('labels them over the list', () => {
    const onRandomize = jest.fn()
    const onReset = jest.fn()
    render(<OptionActions compact={false} onRandomize={onRandomize} onReset={onReset} color='#123456' />)
    const buttons = props(button)
    expect(buttons.map((p) => [p.icon, p.children, p.textColor, p.mode])).toEqual([
      ['dice-multiple', 'Randomize', '#123456', 'text'],
      ['restore', 'Reset', '#123456', 'text']
    ])
    expect(iconButton).not.toHaveBeenCalled()
    buttons[0].onPress()
    buttons[1].onPress()
    expect(onRandomize).toHaveBeenCalledTimes(1)
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it("takes the enclosing group's form when given none, and dials outside one", () => {
    render(
      <OptionGroup compact={false}>
        <OptionActions onRandomize={jest.fn()} onReset={jest.fn()} color='#000' />
      </OptionGroup>
    )
    expect(props(button).map((p) => p.children)).toEqual(['Randomize', 'Reset'])
    button.mockClear()
    render(<OptionActions onRandomize={jest.fn()} onReset={jest.fn()} color='#000' />)
    expect(button).not.toHaveBeenCalled()
    expect(iconButton).toHaveBeenCalledTimes(2)
  })
})
