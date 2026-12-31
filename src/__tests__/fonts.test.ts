import { MONO_FONT } from '../fonts'

describe('MONO_FONT', () => {
  it('resolves to Menlo under the mocked ios Platform.select', () => {
    expect(MONO_FONT).toBe('Menlo')
  })
})
