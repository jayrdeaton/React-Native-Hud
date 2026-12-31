import { useLettering } from '@rific/dialogs'
import { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Text } from 'react-native-paper'

import { WellBackground } from './WellBackground'
import { useWellColors, WELL_SHADOW } from './wellSurface'

interface Props {
  label: string
  // A short key at the right end of the heading line, over the rows' values (a record's "W-L-D"), in the
  // well's muted text. Omit it and the heading is the label alone, as it always was.
  caption?: string
  // Independently optional overrides for this section's own label color/background - default to the well's
  // (wellSurface.ts: the theme's surface and its onSurface text).
  fg?: string
  sectionBg?: string
  children: ReactNode
}

// A labeled grouping box, a well (wellSurface.ts: the theme's surface on MD3's level-1 shadow) - the
// "OVERALL"/"VS CPU"/"ACTIVITY"-style section shape from LightCycles' own achievements.tsx, generalized to any
// content (typically a stack of StatRow). fg/sectionBg default to the well's colors, each independently
// overridable via the matching prop for a caller with its own chrome palette. It was a faint tint until
// 2026-10-17 (6% white in dark mode, 4% black in light). The label itself carries the section's own meaning
// (what it's a section OF), so this component has no opinion on that beyond rendering the string it's given.
// Frosted glass while the player's Blur setting is on, where the dialogs frost (WellBackground); a sectionBg is always solid.
export function StatSection({ label, caption, fg: fgOverride, sectionBg: sectionBgOverride, children }: Props) {
  const well = useWellColors()
  const fg = fgOverride ?? well.fg
  const { label: lettering } = useLettering()
  const heading = (
    <Text variant='labelMedium' style={[styles.label, { color: fg }, lettering]}>
      {label}
    </Text>
  )

  return (
    <View style={styles.section}>
      <WellBackground radius={12} color={sectionBgOverride} />
      {caption ? (
        <View style={styles.heading}>
          {heading}
          <Text variant='labelMedium' style={[styles.caption, { color: well.fgMuted }, lettering]}>
            {caption}
          </Text>
        </View>
      ) : (
        heading
      )}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  // The label's spacing, without its weight: a key to the values, not a second heading
  caption: {
    letterSpacing: 2
  },
  heading: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between'
  },
  // Bold and full-contrast (fg), not the original fontless/fgMuted treatment - that read at the
  // same visual weight as StatRow's own row labels below it (both used the identical muted color;
  // letterSpacing/variant alone didn't separate them enough to read as "this is the group header"
  // at a glance). Matches AchievementRow's own title styling (bold + fg) below it in the same list.
  label: {
    fontWeight: 'bold',
    letterSpacing: 2
  },
  section: {
    borderRadius: 12,
    boxShadow: WELL_SHADOW,
    gap: 8,
    padding: 16
  }
})
