import { getColorRoles, useAutoPaperTheme } from '@rific/auto-paper'
import { createContext, type ReactNode, useContext } from 'react'

// The player's color as they picked it, for an app whose theme darkens it in light mode so it reads as text on white (auto-paper's
// `paletteTone`: AtlasTastic, How Big?). A dialog's main button has its own text on it and has no need of that: the darkened one
// turned a yellow player's Restart brown (Jay, 2026-12-24: "a mustard color instead of my selected yellow").
const DialogAccentContext = createContext<string | undefined>(undefined)

// Wrap the app in it once. The dialogs read it where they're written, not in the portal they're drawn in, so it can sit under
// auto-paper's Provider, where the picked color is known. Without it every dialog is in the theme's primary
export function DialogAccentProvider({ color, children }: { color?: string; children: ReactNode }) {
  return <DialogAccentContext.Provider value={color}>{children}</DialogAccentContext.Provider>
}

export interface DialogAccent {
  // The main button, and the icon beside the title
  fill: string
  // What's written on the button
  onFill: string
  // The title: the theme's primary where that is the picked color, else the card's own text color
  text: string
  // A line round what's filled, where the fill alone may be too pale to stand out on the card: the theme's own shade of it
  line?: string
}

/** A dialog's colors: the theme's primary, or the player's color as picked where an app gives one and its theme draws it otherwise */
export function useDialogAccent(): DialogAccent {
  const picked = useContext(DialogAccentContext)
  const { colors } = useAutoPaperTheme()
  if (!picked || picked.toLowerCase() === colors.primary.toLowerCase()) return { fill: colors.primary, onFill: colors.onPrimary, text: colors.primary }
  return { fill: picked, onFill: getColorRoles(picked, colors.surface).onColor, text: colors.onSurface, line: colors.primary }
}

// What a dialog hands its DialogHeader. The header is drawn in the portal, above the provider, so it can't read the picked color
// for itself; with none there's nothing to hand it.
export function accentHeaderProps({ fill, text, line }: DialogAccent): { color?: string; iconColor?: string; iconLine?: string } {
  return line === undefined ? {} : { color: text, iconColor: fill, iconLine: line }
}
