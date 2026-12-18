import { Button, IconButton } from '@rific/feedback-press'
import { StyleSheet, View } from 'react-native'

import { useOptionsCompact } from './OptionGroup'

export interface OptionActionsProps {
  onRandomize: () => void
  onReset: () => void
  // The icons' and labels' color: the screen's foreground.
  color: string
  // Icons alone (true) or labeled buttons (false); unset, the enclosing OptionGroup's form (dials
  // outside one). A game draws these above its OptionGroup, so it passes the loadout's `compact`.
  compact?: boolean
  // The second button as something other than Reset (unreleased): its label, icon and screen-reader label, for a game
  // whose options have a better place to go back to than their defaults (AtlasTastic's Near Me, the board around you;
  // Jay, 2026-12-18: "The reset button here is kind of unnecessary"). `disabled` dims it where it would change nothing
  // (Near Me on the board around you).
  reset?: { label: string; icon: string; accessibilityLabel: string; disabled?: boolean }
}

// A game's two quick actions on its loadout options, Randomize and Reset. Beside the dials (two or more
// people sharing the screen) they're two small icons, secondary to the dials under them; over the
// one-person list, where there's room, they're labeled (Jay, 2026-12-05: "random and reset should
// probably get labels"). 2 Player's shared band draws its own icons (SharedActionBand).
export function OptionActions({ onRandomize, onReset, color, compact, reset = RESET }: OptionActionsProps) {
  const groupCompact = useOptionsCompact()
  if (compact ?? groupCompact) {
    return (
      <View style={styles.icons}>
        <IconButton icon='dice-multiple' iconColor={color} size={18} onPress={onRandomize} accessibilityLabel='Randomize match settings' />
        <IconButton icon={reset.icon} iconColor={color} size={18} onPress={onReset} disabled={reset.disabled} accessibilityLabel={reset.accessibilityLabel} />
      </View>
    )
  }
  return (
    <View style={styles.labeled}>
      <Button mode='text' compact icon='dice-multiple' textColor={color} onPress={onRandomize} accessibilityLabel='Randomize match settings'>
        Randomize
      </Button>
      <Button mode='text' compact icon={reset.icon} textColor={color} onPress={onReset} disabled={reset.disabled} accessibilityLabel={reset.accessibilityLabel}>
        {reset.label}
      </Button>
    </View>
  )
}

const RESET = { label: 'Reset', icon: 'restore', accessibilityLabel: 'Reset match settings to defaults' }

const styles = StyleSheet.create({
  icons: {
    flexDirection: 'row',
    gap: 12
  },
  labeled: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center'
  }
})
