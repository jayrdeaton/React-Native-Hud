import { IconButton } from '@rific/feedback-press'
import { Canvas } from '@shopify/react-native-skia'
import { act, render } from '@testing-library/react'

import { mockViewRender } from '../__mocks__/react-native'
import { type DialFace, DialFaceLayer, type DialFaceProps, DialFaceProvider } from '../DialFace'
import { SectionedDropdown } from '../SectionedDropdown'
import TriggerGaugeHost from '../TriggerGaugeHost'
import { usePopoverHost } from '../usePopoverHost'

// A game's own settings dial: TiltTastic's turned wooden one (Jay, 2026-12-23).
const Knob = jest.fn((_props: DialFaceProps) => <>knob</>)
const FACE: DialFace = { Face: Knob, iconColor: '#FFF8EC' }

const props: DialFaceProps = { segments: 4, litIndices: [1], size: 40, accentColor: '#ff0000', mutedColor: '#cccccc' }

beforeEach(() => {
  Knob.mockClear()
  mockViewRender.mockClear()
  ;(IconButton as unknown as jest.Mock).mockClear()
  ;(Canvas as unknown as jest.Mock).mockClear()
})

describe('DialFaceLayer', () => {
  it('draws nothing without a face', () => {
    const { container } = render(<DialFaceLayer {...props} />)
    expect(container.textContent).toBe('')
    expect(mockViewRender).not.toHaveBeenCalled()
  })

  it("draws the face in the dial's own box, taking neither room nor taps", () => {
    const { container } = render(
      <DialFaceProvider face={FACE}>
        <DialFaceLayer {...props} />
      </DialFaceProvider>
    )
    expect(container.textContent).toBe('knob')
    expect(Knob.mock.lastCall![0]).toEqual(props)
    const [view] = mockViewRender.mock.lastCall!
    expect(view.pointerEvents).toBe('none')
    expect(Object.assign({}, ...[view.style].flat())).toMatchObject({ position: 'absolute', height: 40, width: 40 })
  })
})

describe('TriggerGaugeHost', () => {
  it('is the face where a game has one, and never loads the gauge for it, whatever the count', async () => {
    for (const segments of [1, 4]) {
      const { container, unmount } = render(
        <DialFaceProvider face={FACE}>
          <TriggerGaugeHost {...props} segments={segments} />
        </DialFaceProvider>
      )
      await act(async () => {})
      expect(container.textContent).toBe('knob')
      unmount()
    }
    expect(Canvas).not.toHaveBeenCalled()
  })
})

describe("a settings dial's icon", () => {
  function Dial() {
    return (
      <SectionedDropdown
        id='mode'
        host={usePopoverHost()}
        icon='flag'
        accessibilityLabel='Mode'
        sections={[
          {
            kind: 'single',
            id: 'mode',
            options: [
              { value: 'a', label: 'A' },
              { value: 'b', label: 'B' }
            ],
            value: 'a',
            onChange: jest.fn()
          }
        ]}
        accentColor='#ff0000'
        mutedColor='#cccccc'
        dark={false}
      />
    )
  }
  const iconColor = () => (IconButton as unknown as jest.Mock).mock.lastCall?.[0].iconColor
  const show = async (face?: DialFace) => {
    render(
      <DialFaceProvider face={face}>
        <Dial />
      </DialFaceProvider>
    )
    await act(async () => {})
  }

  it("is the face's color on it, and the theme's black or white where the face names none", async () => {
    await show(FACE)
    expect(iconColor()).toBe('#FFF8EC')
    await show({ Face: Knob })
    expect(iconColor()).toBe('#000000')
    await show()
    expect(iconColor()).toBe('#000000')
  })
})
