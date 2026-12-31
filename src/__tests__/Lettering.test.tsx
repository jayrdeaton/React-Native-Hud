import { LetteringProvider } from '@rific/dialogs'
import { render } from '@testing-library/react'
import { Text } from 'react-native-paper'

import { AchievementCatalogSection } from '../AchievementCatalogSection'
import { StatSection } from '../StatSection'

const LABEL = { fontFamily: 'AlphaSketch', fontWeight: 'normal' } as const

// Each rendered Text's style, flattened, by its text (the package's Text mock, as StatSection.test.tsx reads it).
const styleOf = (text: string): Record<string, unknown>[] => {
  const call = (Text as jest.Mock).mock.calls.find((c) => c[0].children === text)
  return ([] as unknown[])
    .concat(call?.[0].style as never)
    .flat(Infinity)
    .filter(Boolean) as Record<string, unknown>[]
}

beforeEach(() => (Text as jest.Mock).mockClear())

// A game's own lettering (AlphaTastic's title font, 2026-11-19), laid over the kit's small headings.
describe('LetteringProvider', () => {
  it("letters the stats sections' headings and captions", () => {
    render(
      <LetteringProvider label={LABEL}>
        <StatSection label='PROGRESS' caption='PLAYED'>
          <Text>row</Text>
        </StatSection>
        <AchievementCatalogSection rows={[]} />
      </LetteringProvider>
    )

    expect(styleOf('PROGRESS')).toContainEqual(LABEL)
    expect(styleOf('PLAYED')).toContainEqual(LABEL)
    expect(styleOf('ALL ACHIEVEMENTS')).toContainEqual(LABEL)
    expect(styleOf('row')).not.toContainEqual(LABEL)
  })

  it('changes nothing without it', () => {
    render(
      <StatSection label='PROGRESS'>
        <Text>row</Text>
      </StatSection>
    )

    expect(styleOf('PROGRESS')).not.toContainEqual(LABEL)
  })
})
