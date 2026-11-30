import { createContext, type ReactNode, useCallback, useContext, useLayoutEffect, useState } from 'react'

type Hold = () => () => void

const HoldContext = createContext<Hold | null>(null)

// A scrolling page's own half: whether a popover on it is holding it still, and the hold to hand its
// children (ScrollHoldProvider). Where the page doesn't need holding there is none to take, so a popover
// opening there doesn't render the page again.
export function useScrollHold(needed: boolean) {
  const [holds, setHolds] = useState(0)
  const hold = useCallback<Hold>(() => {
    setHolds((n) => n + 1)
    return () => setHolds((n) => n - 1)
  }, [])
  return { held: holds > 0, hold: needed ? hold : null }
}

export function ScrollHoldProvider({ hold, children }: { hold: Hold | null; children: ReactNode }) {
  return <HoldContext.Provider value={hold}>{children}</HoldContext.Provider>
}

// The popover's half: holds the page round it still while `active`. A layout effect, so it's held by the
// time the popover is drawn. Nothing anywhere else.
export function useHoldScroll(active: boolean) {
  const hold = useContext(HoldContext)
  useLayoutEffect(() => (active && hold ? hold() : undefined), [active, hold])
}
