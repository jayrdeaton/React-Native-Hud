import { getContrastColor, getContrastRatio } from '@rific/auto-paper'

import { readableOn } from '../readableOn'

const SEATS = ['#fdd835', '#2196f3', '#f44336', '#4caf50', '#3f51b5', '#673ab7', '#d500f9', '#607d8b', '#ffffff', '#000000']

describe('readableOn', () => {
  it('leaves a color that already reads as it is', () => {
    expect(readableOn('#fdd835', '#000000')).toBe('#fdd835')
    expect(readableOn('#3f51b5', '#FFFFFF')).toBe('#3f51b5')
  })

  it('finds a shade of every seat color that reads, on white and on black', () => {
    for (const background of ['#FFFFFF', '#000000']) {
      ;(getContrastColor as jest.Mock).mockReturnValue(background === '#000000' ? '#ffffff' : '#000000')
      for (const color of SEATS) expect(getContrastRatio(readableOn(color, background), background)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('moves no further than it has to', () => {
    ;(getContrastColor as jest.Mock).mockReturnValue('#000000')
    expect(getContrastRatio(readableOn('#fdd835', '#FFFFFF'), '#FFFFFF')).toBeLessThan(5)
  })

  it('hands back what it cannot read', () => {
    expect(readableOn('rebeccapurple-ish', '#FFFFFF')).toBe('rebeccapurple-ish')
  })
})
