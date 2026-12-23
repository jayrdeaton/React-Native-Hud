import { type ComponentType, createContext, type ReactNode, useContext } from 'react'
import { StyleSheet, View } from 'react-native'

export interface DialogSurfaceProps {
  // The card's own corner radius, which what's drawn is clipped to
  radius: number
}

// What a game's dialogs are made of, set once at the app's root (TiltTastic's wooden frame round plain paper, 2026-12-23):
// drawn in place of the theme's plain surface on every card in the fleet's one dialog family, OverlayCard (ConfirmDialog, How to
// Play, an app's result cards) and the Settings sheet. It fills the card behind everything on it and takes no touches, so it
// changes no layout: a frame goes in the 24pt every card keeps clear round its edge. It covers whatever is behind the card, so
// there's no blur under it. Without the provider nothing changes.
const DialogSurfaceContext = createContext<ComponentType<DialogSurfaceProps> | undefined>(undefined)

export function DialogSurfaceProvider({ surface, children }: { surface?: ComponentType<DialogSurfaceProps>; children: ReactNode }) {
  return <DialogSurfaceContext.Provider value={surface}>{children}</DialogSurfaceContext.Provider>
}

/** The game's own dialog surface, or undefined for the theme's (a card with one doesn't blur what's behind it) */
export function useDialogSurface(): ComponentType<DialogSurfaceProps> | undefined {
  return useContext(DialogSurfaceContext)
}

// The surface as a layer, first inside a card. Nothing at all without one.
export function DialogSurfaceLayer({ radius }: DialogSurfaceProps) {
  const Surface = useDialogSurface()
  if (!Surface) return null
  return (
    <View pointerEvents='none' style={StyleSheet.absoluteFill}>
      <Surface radius={radius} />
    </View>
  )
}
