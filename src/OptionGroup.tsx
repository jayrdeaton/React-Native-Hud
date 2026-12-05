import { createContext, type ReactNode, useContext } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

// The form every SectionedDropdown inside an OptionGroup takes: dials (true, also outside a group) or
// list rows (false).
const OptionsCompactContext = createContext(true)

export function useOptionsCompact(): boolean {
  return useContext(OptionsCompactContext)
}

export interface OptionGroupProps {
  // Dials in a wrapping, centered row (true), or a full-width list of rows (false). A loadout passes
  // its own `compact` (@tastic/shell's LoadoutOptionsProps): a list with one person, dials when two or
  // more share the screen.
  compact: boolean
  // The space between dials in the row. The list's rows sit flush, each with its own padding.
  gap?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

// A game's settings, drawn either way from one description: the SectionedDropdowns inside take the
// group's form (each can still say its own with `compact`). In list form the group is as wide as its
// parent lets it be, up to LIST_MAX_WIDTH, centered, so a parent that centers its children has to
// let this one stretch (alignSelf or alignItems 'stretch') for the rows to run full width.
export function OptionGroup({ compact, gap = 20, style, children }: OptionGroupProps) {
  return (
    <OptionsCompactContext.Provider value={compact}>
      <View style={[compact ? styles.dials : styles.list, compact && { gap }, style]}>{children}</View>
    </OptionsCompactContext.Provider>
  )
}

// A list wider than this reads as a table, not a column of settings (a tablet, a computer's window).
export const LIST_MAX_WIDTH = 480

const styles = StyleSheet.create({
  // A row of fixed-size triggers wraps to a second centered line on a narrow phone rather than running
  // off the screen edge, taking the last trigger or two with it.
  dials: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center'
  },
  list: {
    alignSelf: 'center',
    maxWidth: LIST_MAX_WIDTH,
    width: '100%'
  }
})
