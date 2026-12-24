import { type ComponentType, createContext, type ReactNode, useContext } from 'react'
import { StyleSheet, View } from 'react-native'

export interface DialFaceProps {
  // One mark per option, evenly round the dial, and which of them are picked
  segments: number
  litIndices: number[]
  // The dial's box. A face may reach as far past it as the gauge ring does: DIAL_ARC_GAP and half of DIAL_LIT_WIDTH.
  size: number
  accentColor: string
  mutedColor: string
}

export interface DialFace {
  // Drawn under the dial's icon, in the middle of its box, however many segments there are (the gauge ring draws nothing for
  // one)
  Face: ComponentType<DialFaceProps>
  // The icon's color on it. Unset, it's what it is without a face.
  iconColor?: string
}

// What a game's settings dials are, set once at the app's root (TiltTastic's turned wooden dial, 2026-12-23), in place of the
// gauge ring round a bare icon: SectionedDropdown's, as a dial and at the front of a list row, and the ring on @tastic/shell's
// Players button. The dial keeps its size and its taps. Without the provider nothing changes, and with it a dial never loads
// Skia (TriggerGaugeHost), so this has none either: `./chrome` exports it.
const DialFaceContext = createContext<DialFace | undefined>(undefined)

export function DialFaceProvider({ face, children }: { face?: DialFace; children: ReactNode }) {
  return <DialFaceContext.Provider value={face}>{children}</DialFaceContext.Provider>
}

/** The game's own dial face, or undefined for the gauge ring */
export function useDialFace(): DialFace | undefined {
  return useContext(DialFaceContext)
}

// The face where the gauge ring goes: a box `size` across, taking no room, in the middle of whatever centers its own children
// (TriggerGauge's container). Nothing at all without one.
export function DialFaceLayer(props: DialFaceProps) {
  const face = useDialFace()
  if (!face) return null
  const { size } = props
  return (
    <View pointerEvents='none' style={[styles.layer, { height: size, width: size }]}>
      <face.Face {...props} />
    </View>
  )
}

const styles = StyleSheet.create({
  layer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute'
  }
})
