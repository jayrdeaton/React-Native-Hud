import { type ComponentType, createContext, type ReactNode, useContext } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'

// Every fleet menu's corner radius, PopoverBody's own BOX_RADIUS.
const MENU_RADIUS = 12

export interface MenuSurfaceProps {
  // The menu's own corner radius
  radius: number
  // Whose menu it is: the seat's color, or on a dial's menu its accent, which its picked rows are filled with
  color: string
  dark: boolean
}

export interface MenuSurfaceColors {
  // What the surface puts behind the rows, so a picked row's words are chosen to read on it
  background: string
  // The rows' words and icons, and the fainter ones (a dial's rows, its title, the lines between sections)
  text: string
  muted: string
  // The surface's edge, which the caret carries on out to the trigger
  edge: string
}

export interface MenuSurface {
  // Draws the whole menu behind its rows, edge and shadow and all. It isn't clipped, so its corners are its own to round.
  Surface: ComponentType<MenuSurfaceProps>
  // How far in from the menu's edges the rows are kept, in place of its border
  edgeWidth: number
  // The rows' typeface on a dial's menu and every menu's titles, in place of the arcade's monospace (MONO_FONT)
  fontFamily?: string
  light: MenuSurfaceColors
  dark: MenuSurfaceColors
}

// What a game's popover menus are made of, set once at the app's root (TiltTastic's paper in a thin wooden frame, 2026-12-23):
// the settings dials' (SectionedDropdown), LabeledDropdown's, InlineColorPicker's and @tastic/profile's pickers'. @rific/dialogs'
// DialogSurfaceProvider is the same for dialogs. A menu keeps its size, its rows and where it opens. Without the provider nothing changes: black or
// white with a border, which suits the arcade games (Jay, the same day).
const MenuSurfaceContext = createContext<MenuSurface | undefined>(undefined)

export function MenuSurfaceProvider({ surface, children }: { surface?: MenuSurface; children: ReactNode }) {
  return <MenuSurfaceContext.Provider value={surface}>{children}</MenuSurfaceContext.Provider>
}

export interface MenuLook {
  background: string
  text: string
  // Only with a game's own surface: without one a menu's fainter words are its caller's color
  muted?: string
  // Only where the surface names one
  fontFamily?: string
  // What stands between the menu's edges and its rows
  edgeWidth: number
  // Over the menu box's own style, which has the radius, the border's width and the shadow
  boxStyle: ViewStyle
  // PopoverBody's caret, to match
  caret: { caretColor: string; caretBorderColor: string; caretBorderWidth: number }
}

/** How a menu is drawn: on the game's own surface (put the box in a MenuSurfaceFrame), or black or white with a border in `color` */
export function useMenuLook({ color, dark, borderWidth }: { color: string; dark: boolean; borderWidth: number }): MenuLook {
  const surface = useContext(MenuSurfaceContext)
  if (surface) {
    const { background, text, muted, edge } = dark ? surface.dark : surface.light
    return {
      background,
      text,
      muted,
      fontFamily: surface.fontFamily,
      edgeWidth: surface.edgeWidth,
      // Clear, with the border left as the room the surface's edge takes.
      boxStyle: { backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: surface.edgeWidth, elevation: 0, shadowOpacity: 0 },
      caret: { caretColor: edge, caretBorderColor: edge, caretBorderWidth: borderWidth }
    }
  }
  const background = dark ? '#000000' : '#FFFFFF'
  return {
    background,
    text: dark ? '#FFFFFF' : '#000000',
    edgeWidth: borderWidth,
    boxStyle: { backgroundColor: background, borderColor: color },
    caret: { caretColor: background, caretBorderColor: color, caretBorderWidth: borderWidth }
  }
}

// Goes round a menu's box, drawing the game's own surface behind it. Without one it's only its children.
export function MenuSurfaceFrame({ color, dark, children }: { color: string; dark: boolean; children: ReactNode }) {
  const surface = useContext(MenuSurfaceContext)
  if (!surface) return <>{children}</>
  const { Surface } = surface
  return (
    <View>
      <View pointerEvents='none' style={StyleSheet.absoluteFill}>
        <Surface radius={MENU_RADIUS} color={color} dark={dark} />
      </View>
      {children}
    </View>
  )
}
