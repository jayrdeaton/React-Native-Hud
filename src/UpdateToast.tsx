import { useAutoPaperTheme } from '@rific/auto-paper'
import { useToast, useUpdateErrorToast } from '@rific/toaster'
import { useUpdater } from '@rific/updater'
import { useCallback, useEffect, useRef } from 'react'

export interface UpdateToastProps {
  // A match is on: nothing is said until it's over, so a stray tap can't restart the app in the middle of it
  hold?: boolean
}

// Long enough to finish what you're looking at and tap it (Lumber's notice too)
const DURATION_MS = 15_000

// The toast's tap is the confirmation, and nothing else here checks by hand
const confirmed = async () => true

// The app's background updater: mount it once, inside the ToastProvider. An update downloads quietly, on launch and on coming back to the
// app, then a toast says it's ready and a tap restarts into it. Not taken, it loads on the next fresh launch by itself. It was a
// Restart/Later dialog, which opened the moment an update arrived, over a match too (Jay, 2026-12-29: "blocking and annoying if youre in a
// game"). Said once for each update. Settings' own Check for Updates keeps its dialog, since there you asked.
export function UpdateToast({ hold = false }: UpdateToastProps) {
  const { dismiss, info, toasts } = useToast()
  const onError = useUpdateErrorToast()
  const { colors } = useAutoPaperTheme()
  const { check, updateReady } = useUpdater({ autoPrompt: false, onConfirm: confirmed, onError })

  // The same function for good, though `check` is a new one every render: it's how the toast is found again below
  const checkRef = useRef(check)
  useEffect(() => {
    checkRef.current = check
  })
  const restart = useCallback(() => void checkRef.current(), [])

  const announced = useRef(false)
  useEffect(() => {
    if (!updateReady) {
      announced.current = false
      return
    }
    if (hold) {
      // A match started with the toast still up: taken down, and said again afterwards. One that ran out or was swiped away was seen
      const up = toasts.find(({ onPress }) => onPress === restart)
      if (!up) return
      dismiss(up.id)
      announced.current = false
      return
    }
    if (announced.current) return
    announced.current = true
    info('Update Ready', 'Tap to restart', undefined, { color: colors.primary, duration: DURATION_MS, icon: 'update', onPress: restart })
  }, [colors.primary, dismiss, hold, info, restart, toasts, updateReady])

  return null
}
