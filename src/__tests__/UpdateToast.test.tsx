import { useToast, useUpdateErrorToast } from '@rific/toaster'
import { useUpdater } from '@rific/updater'
import { act, render } from '@testing-library/react'
import { useMemo, useState } from 'react'

import { UpdateToast } from '../UpdateToast'

type Overrides = { color?: string; duration?: number; icon?: string; onPress?: () => void }
type Up = { id: string; title: string; caption?: string; onPress: (() => void) | null; overrides?: Overrides }

// The toaster as UpdateToast sees it: a list that re-renders the component as toasts come and go
let shown: Up[] = []
let setShown: (update: (toasts: Up[]) => Up[]) => void
const said = jest.fn()
let nextId = 0

function useStandInToast() {
  const [toasts, setToasts] = useState<Up[]>([])
  shown = toasts
  setShown = setToasts
  const stable = useMemo(
    () => ({
      dismiss: (id: string) => setToasts((all) => all.filter((toast) => toast.id !== id)),
      info: (title: string, caption?: string, _image?: string, overrides?: Overrides) => {
        said(title)
        setToasts((all) => [...all, { id: String(++nextId), title, caption, onPress: overrides?.onPress ?? null, overrides }])
      }
    }),
    []
  )
  return { ...stable, toasts }
}

// What the updater reports, and the check a tap runs
let updateReady = false
let check = jest.fn()
const options = () => jest.mocked(useUpdater).mock.lastCall![0]!

beforeEach(() => {
  updateReady = false
  check = jest.fn()
  jest.mocked(useToast).mockImplementation(useStandInToast as never)
  // A new check every render, as the real one is
  jest.mocked(useUpdater).mockImplementation(() => ({ check: async () => void check(), checking: false, updateReady }))
})

const mount = (hold?: boolean) => {
  const view = render(<UpdateToast hold={hold} />)
  return {
    ...view,
    update: (next: { hold?: boolean; ready?: boolean }) => {
      if (next.ready !== undefined) updateReady = next.ready
      view.rerender(<UpdateToast hold={next.hold} />)
    }
  }
}
// Swiped away, or its time ran out
const goes = () => act(() => setShown(() => []))

describe('UpdateToast', () => {
  it('says nothing until an update is ready, and draws nothing itself', () => {
    const { container, update } = mount()
    expect(said).not.toHaveBeenCalled()
    update({ ready: true })
    expect(container.textContent).toBe('')
    expect(shown).toEqual([expect.objectContaining({ title: 'Update Ready', caption: 'Tap to restart', overrides: expect.objectContaining({ duration: 15_000, icon: 'update' }) })])
  })

  it('never asks in a dialog: the update only downloads', () => {
    mount()
    expect(options().autoPrompt).toBe(false)
    expect(options().autoCheck).not.toBe(false)
  })

  it('restarts on a tap, which is the confirmation', async () => {
    const { update } = mount()
    update({ ready: true })
    expect(check).not.toHaveBeenCalled()
    act(() => shown[0].onPress!())
    expect(check).toHaveBeenCalledTimes(1)
    await expect(options().onConfirm!({} as never)).resolves.toBe(true)
  })

  it('says a failed update in a toast', () => {
    const onError = jest.fn()
    jest.mocked(useUpdateErrorToast).mockReturnValueOnce(onError)
    mount()
    expect(options().onError).toBe(onError)
  })

  it('says each update once, however often the app renders', () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({})
    update({})
    expect(said).toHaveBeenCalledTimes(1)
  })

  it('says the next one too', () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({ ready: false })
    update({ ready: true })
    expect(said).toHaveBeenCalledTimes(2)
  })

  it('waits for a match to be over', () => {
    const { update } = mount(true)
    update({ hold: true, ready: true })
    expect(said).not.toHaveBeenCalled()
    update({ hold: false })
    expect(shown).toHaveLength(1)
  })

  it('comes down when a match starts, and is said again afterwards', () => {
    const { update } = mount()
    update({ ready: true })
    expect(shown).toHaveLength(1)
    update({ hold: true })
    expect(shown).toHaveLength(0)
    update({ hold: false })
    expect(shown).toHaveLength(1)
    expect(said).toHaveBeenCalledTimes(2)
  })

  it("isn't said again after a match when it was already seen", () => {
    const { update } = mount()
    update({ ready: true })
    goes()
    update({ hold: true })
    update({ hold: false })
    expect(said).toHaveBeenCalledTimes(1)
  })

  it('leaves every other toast alone when a match starts', () => {
    const { update } = mount()
    update({ ready: true })
    act(() => setShown((all) => [...all, { id: 'unlock', title: 'First Win', onPress: null }]))
    update({ hold: true })
    expect(shown.map(({ id }) => id)).toEqual(['unlock'])
  })
})
