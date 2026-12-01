import { useAutoPaperTheme } from '@rific/auto-paper'
import { StyleSheet, View } from 'react-native'
import { Text } from 'react-native-paper'

export interface SeatDiagramProps {
  // Default to the theme's own secondary/primary - in the fleet games those ARE the two players'
  // live seat colors, so the picture always matches whatever colors they've picked.
  topColor?: string
  bottomColor?: string
  topLabel?: string
  bottomLabel?: string
  playerCount?: 2 | 3 | 4
  seatColors?: Partial<Record<1 | 2 | 3 | 4, string>>
  seatLabels?: Partial<Record<1 | 2 | 3 | 4, string>>
  // Three and four seats: whether the far side's labels face their own end (a tablet on a table). False for
  // people side by side at a computer.
  rotateFarPlayers?: boolean
}

const DEVICE_WIDTH = 88
const DEVICE_HEIGHT = 120

// "Two players, one phone": a portrait phone split into a top half and a bottom half, each tinted in
// its own seat color, with the top label upside down the way that player actually reads it. The
// seating card every face-to-face game (LightCycles, Snake, AirHockey, BoxHockey, Pong) needs, drawn
// once. Plain Views, no animation - nothing here needs reduced-motion handling.
export function SeatDiagram({ topColor, bottomColor, topLabel = 'P2', bottomLabel = 'P1', playerCount = 2, seatColors, seatLabels, rotateFarPlayers = true }: SeatDiagramProps) {
  const { colors } = useAutoPaperTheme()
  const top = topColor ?? colors.secondary
  const bottom = bottomColor ?? colors.primary

  if (playerCount > 2) {
    const colorFor = {
      1: seatColors?.[1] ?? bottomColor ?? colors.primary,
      2: seatColors?.[2] ?? topColor ?? colors.secondary,
      3: seatColors?.[3] ?? colors.tertiary,
      4: seatColors?.[4] ?? colors.error
    }
    const labelFor = {
      1: seatLabels?.[1] ?? 'P1',
      2: seatLabels?.[2] ?? 'P2',
      3: seatLabels?.[3] ?? 'P3',
      4: seatLabels?.[4] ?? 'P4'
    }
    const accessibilityLabel = playerCount === 3 ? `${labelFor[2]} far side, ${labelFor[1]} and ${labelFor[3]} near side` : `${labelFor[4]} top left, ${labelFor[2]} top right, ${labelFor[1]} bottom left, ${labelFor[3]} bottom right`

    return (
      <View accessible accessibilityLabel={accessibilityLabel} style={[styles.partyDevice, { borderColor: colors.onSurface }]}>
        <View style={styles.partyRow}>
          {playerCount === 4 && <SeatQuarter color={colorFor[4]} label={labelFor[4]} rotated={rotateFarPlayers} />}
          <SeatQuarter color={colorFor[2]} label={labelFor[2]} rotated={rotateFarPlayers} />
        </View>
        <View style={[styles.sharedBand, { backgroundColor: colors.onSurface }]} />
        <View style={styles.partyRow}>
          <SeatQuarter color={colorFor[1]} label={labelFor[1]} />
          <SeatQuarter color={colorFor[3]} label={labelFor[3]} />
        </View>
      </View>
    )
  }

  return (
    <View accessible accessibilityLabel={`${bottomLabel} plays the bottom half, ${topLabel} plays the top half`} style={[styles.device, { borderColor: colors.onSurface }]}>
      <View style={[styles.half, { borderColor: top }]}>
        <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor: top }]} />
        <Text variant='titleMedium' style={[styles.label, styles.flipped, { color: top }]}>
          {topLabel}
        </Text>
      </View>
      <View style={[styles.half, styles.bottomHalf, { borderColor: bottom }]}>
        <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor: bottom }]} />
        <Text variant='titleMedium' style={[styles.label, { color: bottom }]}>
          {bottomLabel}
        </Text>
      </View>
    </View>
  )
}

function SeatQuarter({ color, label, rotated = false }: { color: string; label: string; rotated?: boolean }) {
  return (
    <View style={[styles.quarter, { borderColor: color }]}>
      <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor: color }]} />
      <Text variant='titleSmall' style={[styles.label, rotated && styles.flipped, { color }]}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  bottomHalf: {
    borderTopWidth: 0
  },
  device: {
    borderRadius: 16,
    borderWidth: 2,
    height: DEVICE_HEIGHT,
    overflow: 'hidden',
    width: DEVICE_WIDTH
  },
  flipped: {
    transform: [{ rotate: '180deg' }]
  },
  half: {
    alignItems: 'center',
    borderWidth: 2,
    flex: 1,
    justifyContent: 'center'
  },
  label: {
    fontWeight: 'bold'
  },
  partyDevice: {
    borderRadius: 16,
    borderWidth: 2,
    height: 120,
    overflow: 'hidden',
    width: 120
  },
  partyRow: {
    flex: 1,
    flexDirection: 'row'
  },
  quarter: {
    alignItems: 'center',
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center'
  },
  sharedBand: {
    height: 2
  },
  // A wash of the seat color behind its own label rather than an rgba() fill - the theme's colors
  // aren't guaranteed to be 6-digit hex, so an opacity layer is the only alpha that always works.
  tint: {
    opacity: 0.2
  }
})
