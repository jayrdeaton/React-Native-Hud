import { createContext, type RefObject, useContext } from 'react'

import type { ViewInstance } from './useAutoAlign'

// A View every popover drawn inside it must stay within, handed down instead of passed to each
// popover's placement: a scroll view clips what hangs past its edges, so a menu opened from a row in
// a scrolling list (a loadout's settings list, with one person) would be cut off where it left the
// scroller. useAutoAlign and useZoneClampedAlign read it when they're given no `bounds` of their own,
// so every popover inside (hud's menus, @tastic/profile's pickers through hud's placement) keeps
// within it with no change of its own. Outside a provider it's undefined: the window, as before.
const PopoverBoundsContext = createContext<RefObject<ViewInstance | null> | undefined>(undefined)

export const PopoverBoundsProvider = PopoverBoundsContext.Provider

export function usePopoverBounds(): RefObject<ViewInstance | null> | undefined {
  return useContext(PopoverBoundsContext)
}
