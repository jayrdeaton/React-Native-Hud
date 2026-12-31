import { getBlendedColor, useAutoPaperTheme } from '@rific/auto-paper'
import { Fragment } from 'react'
import { StyleSheet } from 'react-native'
import { Text } from 'react-native-paper'

import { AchievementRow, LOCKED_BADGE_COLOR } from './AchievementRow'
import { useLettering } from './Lettering'

// The shape of a row from @tastic/achievements' getAchievementCatalogRows, written out here rather than
// imported, as ActivityStatSection's ActivityStats is. This file is in @tastic/hud/chrome, and an app
// type-checks that entry's source, so even an `import type` made every app on it install
// @tastic/achievements, games or not. That package has native iOS code (Game Center), which Expo links
// from devDependencies too. This component's test builds its rows as that package's own type, so
// typecheck fails here if the two ever stop fitting.
interface CatalogRow {
  id: string
  icon: string
  title: string
  description: string
  // The tier's color, whether or not the row is unlocked. The badge's color is decided below.
  tierColor: string
  // undefined = locked, as is unlockedLabel.
  unlockedAt?: number
  unlockedLabel?: string
  // 0..1, only while locked.
  progress?: number
  // A device-wide achievement seen from one profile's own tab.
  deviceMarker: boolean
}

interface Props {
  rows: CatalogRow[]
  label?: string
  // Independently optional overrides for the heading's and rows' colors. fg and sectionBg go to each
  // <AchievementRow> (whose own defaults are the well's, see wellSurface.ts). fgMuted goes to the heading and
  // the rows; omitted, the heading (drawn on the screen, not on a well) keeps its own screen-derived default
  // and the rows theirs.
  fg?: string
  fgMuted?: string
  sectionBg?: string
}

// The "ALL ACHIEVEMENTS" heading + one <AchievementRow> per row - extracted verbatim from every
// fleet app's own achievements.tsx (Snake, AirHockey, BoxHockey, Pong, LightCycles), where this
// exact heading/list pair backed the bottom of the stats screen. Returns a Fragment, not a View:
// every existing call site rendered the heading and each row as flat siblings inside
// BaseStatsScreen's own gap-spaced ScrollView content, and wrapping them in a container here would
// change that spacing (BaseStatsScreen's own `content` style already supplies the gap between
// every child, this component included).
//
// Resolves each row's own locked-vs-unlocked badgeColor (tierColor when unlocked,
// LOCKED_BADGE_COLOR when not) here rather than upstream in row computation, matching
// AchievementRow's own "badge color is a rendering decision" doc comment - @tastic/achievements'
// getAchievementCatalogRows deliberately leaves tierColor unresolved-to-badgeColor for
// the same reason.
//
// The check mark and progress bar (AchievementRow's checkColor) are the tier color in dark mode, and
// the tier color mixed half with black in light mode. Raw gold (#FFD54F) and silver (#C0C0C8) are
// about 1.4:1 and 1.8:1 against the light screen's white, so a bar or check in either barely shows;
// mixed, they're about 5:1 and 6:1 (bronze goes from about 3:1 to 9:1). The badge keeps the true tier
// color: its glyph is black, which reads on all three.
export function AchievementCatalogSection({ rows, label = 'ALL ACHIEVEMENTS', fg, fgMuted: fgMutedOverride, sectionBg }: Props) {
  const { dark } = useAutoPaperTheme()
  const fgMuted = fgMutedOverride ?? (dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)')
  const { label: lettering } = useLettering()
  const tierAccent = (tierColor: string) => (dark ? tierColor : getBlendedColor('#000000', tierColor, 0.5))

  return (
    <Fragment>
      {/* The theme's font, then the game's label lettering, as StatSection's headings: it was MONO_FONT until 2026-11-25,
      so a pack with no labelStyle drew ALL ACHIEVEMENTS in monospace beside OVERALL in the theme's font. */}
      <Text variant='labelMedium' style={[styles.label, { color: fgMuted }, lettering]}>
        {label}
      </Text>
      {rows.map((row) => (
        <AchievementRow key={row.id} icon={row.icon} title={row.title} description={row.description} badgeColor={row.unlockedAt !== undefined ? row.tierColor : LOCKED_BADGE_COLOR} checkColor={tierAccent(row.tierColor)} unlockedLabel={row.unlockedLabel} progress={row.progress} deviceMarker={row.deviceMarker} fg={fg} fgMuted={fgMutedOverride} sectionBg={sectionBg} />
      ))}
    </Fragment>
  )
}

const styles = StyleSheet.create({
  label: {
    letterSpacing: 2,
    marginTop: 8
  }
})
