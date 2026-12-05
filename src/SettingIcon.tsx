import { StyleSheet, View } from 'react-native'
import { Icon } from 'react-native-paper'

export interface SettingIconProps {
  source: string
  color: string
  containerColor: string
}

// Small colored badge per row (icon tinted on its own MD3 container color) - echoes the
// primary/secondary/tertiary triad that's already each consuming app's own identity, so a list of
// settings picks up that same palette instead of introducing new colors of its own. Every on/off row
// (the Settings sheet's Edge Guard, Keep Awake, Sound, Music, Haptics, Blur, and a loadout list's
// toggles) is tertiary while on and the surface's variant while off; secondary is for a row that
// opens something (How to Play, Profile, a loadout list's setting with a menu). One badge for the
// Settings sheet and SectionedDropdown's list rows, so the two read as one kind of list (Jay,
// 2026-12-05: the list's on/off rows "should" look like Settings' Keep Awake, and the other rows with them).
export function SettingIcon({ source, color, containerColor }: SettingIconProps) {
  return (
    <View style={[styles.badge, { backgroundColor: containerColor }]}>
      <Icon source={source} size={18} color={color} />
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36
  }
})
