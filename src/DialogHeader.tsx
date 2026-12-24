import { useAutoPaperTheme } from '@rific/auto-paper'
import { createContext, type ReactNode, useContext, useMemo } from 'react'
import { type StyleProp, StyleSheet, type TextStyle, View, type ViewStyle } from 'react-native'
import { Icon, Text } from 'react-native-paper'

import { useDialogAccent } from './DialogAccent'

// Below this much height a dialog is in a short space: the guide draws its smaller art and tighter pages
// (every dialog's header is the compact one everywhere since 0.44). It is the height of the space the
// dialog lays out in (see useCompactDialog.ts). The how-to-play guide
// borrows this file, so it imports nothing heavier than paper and auto-paper (see
// guideImports.test.ts). 528 is the guide's old rule (480 of usable height inside its
// 24pt gutters): a phone held sideways (320-430) is compact, a small phone upright (568+) and an iPad
// either way are not.
export const COMPACT_DIALOG_HEIGHT = 528

export function isCompactDialogHeight(height: number): boolean {
  return height < COMPACT_DIALOG_HEIGHT
}

// How a game's dialog headers look, set once for the whole app (DialogHeaderStyleProvider). 'standard' is the fleet's: the icon at
// 64 over a large bold title, both in the accent. 'quiet' (HexFleet, 2026-11-17: Jay found the big icon and colored title undercut a
// serious game): a small icon beside the title, still in the accent (a destructive dialog's red, a ConfirmDialog's `iconColor`), and
// the title in the theme's plain text color in the game's own lettering (`titleStyle`), so color is left only in the small icon and
// the confirm button. Every dialog that opens with DialogHeader follows it: Settings, every ConfirmDialog (the update prompt is one),
// the How to Play guide
export type DialogHeaderTone = 'standard' | 'quiet'

export interface DialogHeaderStyle {
  tone: DialogHeaderTone
  // The title's lettering, a game's own title type (font, weight, size, letter spacing, case): in the quiet tone over its default
  // (`titleLarge`, bold), and in the standard tone over its headline, which keeps its accent color (a pack's title font, AlphaTastic's)
  titleStyle?: StyleProp<TextStyle>
}

const DialogHeaderStyleContext = createContext<DialogHeaderStyle>({ tone: 'standard' })

// Wrap the app in it once, above anything that renders a dialog (and above auto-paper's Provider, whose portal host the dialogs render
// into). Without it every header is the standard one
export function DialogHeaderStyleProvider({ tone, titleStyle, children }: DialogHeaderStyle & { children: ReactNode }) {
  const value = useMemo(() => ({ tone, titleStyle }), [tone, titleStyle])
  return <DialogHeaderStyleContext.Provider value={value}>{children}</DialogHeaderStyleContext.Provider>
}

export function useDialogHeaderStyle(): DialogHeaderStyle {
  return useContext(DialogHeaderStyleContext)
}

export interface DialogHeaderProps {
  // Any react-native-paper Icon `source` name.
  icon: string
  title: string
  // The icon and title color. Defaults to the dialog's accent (useDialogAccent: the theme's primary, or the
  // player's own color with a line round the icon); ConfirmDialog passes its danger role when destructive.
  color?: string
  // The icon's own color, when it shouldn't match the title: HexFleet's Forfeit dialog draws its flag
  // white (a surrender) under a red title (Jay, 2026-11-15). Defaults to `color`.
  iconColor?: string
  // A thin line round the icon, for a color too pale to stand out on the card by itself. None by default,
  // but for the accent's own.
  iconLine?: string
  style?: StyleProp<ViewStyle>
}

// One point out from the icon, all the way round.
const DIAGONAL = Math.SQRT1_2
const LINE_OFFSETS = [
  [1, 0],
  [DIAGONAL, DIAGONAL],
  [0, 1],
  [-DIAGONAL, DIAGONAL],
  [-1, 0],
  [-DIAGONAL, -DIAGONAL],
  [0, -1],
  [DIAGONAL, -DIAGONAL]
] as const

// An icon is a letter of a font, and React Native draws no line round one: so with a line, it's drawn that many more times
// under itself in the line's color, each moved a different way.
function HeaderIcon({ source, size, color, line }: { source: string; size: number; color: string; line?: string }) {
  const icon = <Icon source={source} size={size} color={color} />
  if (!line) return icon
  return (
    <View>
      {LINE_OFFSETS.map(([x, y]) => (
        <View key={`${x},${y}`} style={[styles.line, { transform: [{ translateX: x }, { translateY: y }] }]}>
          <Icon source={source} size={size} color={line} />
        </View>
      ))}
      {icon}
    </View>
  )
}

// The one header every dialog in the fleet opens with (Jay, 2026-10-15: "they should all have the same
// title and maybe an icon"): a 32pt icon beside a bold title, both in the accent color (the icon in
// `iconColor` when given), centered. It was a 64pt icon over a large title wherever there was room, compact
// only in a short space, until Jay preferred the compact one on Settings and then on every dialog
// (2026-12-05: "I much prefer the compact settings header and want it to be the default").
// ConfirmDialog, the How to Play guide, BaseSettingsDialog and every app's own result cards use it,
// so a dialog never hand-rolls its own title again.
// In the quiet tone (DialogHeaderStyleProvider) it's a small icon beside a plain title instead, compact or not. Either tone's title
// takes the provider's lettering (`titleStyle`).
export function DialogHeader({ icon, title, color, iconColor, iconLine, style }: DialogHeaderProps) {
  const { colors } = useAutoPaperTheme()
  const { tone, titleStyle } = useDialogHeaderStyle()
  const accent = useDialogAccent()
  const titleColor = color ?? accent.text
  const iconFill = iconColor ?? color ?? accent.fill
  const line = iconLine ?? (iconColor || color ? undefined : accent.line)
  if (tone === 'quiet')
    return (
      <View style={[styles.quiet, style]}>
        <HeaderIcon source={icon} size={QUIET_ICON_SIZE} color={iconFill} line={line} />
        <Text accessibilityRole='header' variant='titleLarge' style={[styles.title, styles.titleCompact, { color: colors.onSurface }, titleStyle]}>
          {title}
        </Text>
      </View>
    )
  return (
    <View style={[styles.standard, style]}>
      <HeaderIcon source={icon} size={ICON_SIZE} color={iconFill} line={line} />
      <Text accessibilityRole='header' variant='headlineSmall' style={[styles.title, styles.titleCompact, titleStyle, { color: titleColor }]}>
        {title}
      </Text>
    </View>
  )
}

const ICON_SIZE = 32
const QUIET_ICON_SIZE = 22

const styles = StyleSheet.create({
  line: {
    left: 0,
    position: 'absolute',
    top: 0
  },
  quiet: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center'
  },
  standard: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center'
  },
  // textAlign matters once a title wraps: the card centers the Text's block, but each wrapped line
  // still defaults to left-aligned without it.
  title: {
    fontWeight: 'bold',
    textAlign: 'center'
  },
  titleCompact: {
    flexShrink: 1
  }
})
