import { SettingsPage, SettingsRow } from '@rific/dialogs/settings'
import { SettingsToggle } from '@rific/feedback-press'
import { render } from '@testing-library/react'
import { Platform } from 'react-native'

import { BaseSettingsDialog, type BaseSettingsDialogProps } from '../BaseSettingsDialog'

type Props = Record<string, any>
const page = (): Props => (SettingsPage as unknown as jest.Mock).mock.lastCall![0]
const rows = (): Props[] => (SettingsRow as unknown as jest.Mock).mock.calls.map(([props]) => props)
const guard = (): Props | undefined => (SettingsToggle as unknown as jest.Mock).mock.lastCall?.[0]
const text = () => document.body.textContent

const settings = (props: Partial<BaseSettingsDialogProps> = {}) => <BaseSettingsDialog visible onDismiss={jest.fn()} version='1.2.3' {...props} />

const os = Platform.OS
afterEach(() => {
  Platform.OS = os
})

describe('BaseSettingsDialog', () => {
  it("is @rific/dialogs' Settings page, handed whatever it was given", () => {
    const given = { onDismiss: jest.fn(), onUpdateError: jest.fn(), links: { privacy: 'https://games.example.com/privacy' }, showMusic: true, hideSound: true, leading: 'Rules of the game', children: 'Board' }
    render(settings(given))

    expect(page()).toMatchObject({ ...given, visible: true, version: '1.2.3', keepAwakeCaption: 'Stop auto-lock mid-match' })
  })

  // SettingsPage draws its toggles group, and the label over it, only with something to put in it.
  it('hands over no rows when a game gives none', () => {
    render(settings())

    expect(page().rowsBefore).toBe(false)
    expect(page().rowsAfter).toBe(false)
  })

  describe('Edge Guard', () => {
    it.each([
      [true, 'shield-check-outline'],
      [false, 'shield-off-outline']
    ])('goes over Keep Awake, and reports a flip (from %p)', (value, icon) => {
      const onDeferBottomEdgeGestures = jest.fn()
      render(settings({ deferBottomEdgeGestures: value, onDeferBottomEdgeGestures }))

      expect(text()).toBe('Edge GuardRequire second swipeKeep Awake')
      expect(guard()).toMatchObject({ icon, value })
      guard()!.onValueChange(!value)
      expect(onDeferBottomEdgeGestures).toHaveBeenCalledWith(!value)
    })

    it.each(['ios', 'android', 'web'] as const)('on %s', (platform) => {
      Platform.OS = platform
      render(settings({ deferBottomEdgeGestures: true, onDeferBottomEdgeGestures: jest.fn() }))
      expect(Boolean(page().rowsBefore)).toBe(platform !== 'web')
    })

    it('needs both its props', () => {
      const { rerender } = render(settings({ deferBottomEdgeGestures: true }))
      expect(page().rowsBefore).toBe(false)

      rerender(settings({ onDeferBottomEdgeGestures: jest.fn() }))
      expect(page().rowsBefore).toBe(false)
    })
  })

  describe('How to Play, Rules and Profiles', () => {
    it('go under the shared toggles, in that order', () => {
      render(settings({ onShowProfiles: jest.fn(), onShowRules: jest.fn(), onShowHowToPlay: jest.fn() }))
      expect(text()).toBe('Keep AwakeHow to PlayReplay quick introRulesEvery rule of the gameProfilesAdd or edit players')
    })

    it.each(['onShowHowToPlay', 'onShowRules', 'onShowProfiles'] as const)('%s alone draws its row, and Settings closes before it opens', (prop) => {
      const calls: string[] = []
      render(settings({ onDismiss: () => calls.push('dismiss'), [prop]: () => calls.push('open') }))

      expect(rows()).toHaveLength(1)
      rows()[0].onPress()
      expect(calls).toEqual(['dismiss', 'open'])
    })

    it('says whose profile the row opens', () => {
      const { rerender } = render(settings({ onShowProfiles: jest.fn(), profilesRow: { label: 'Profile', caption: 'Jay', icon: 'account' } }))
      expect(rows().at(-1)).toMatchObject({ label: 'Profile', caption: 'Jay', icon: 'account' })

      rerender(settings({ onShowProfiles: jest.fn(), profilesRow: { label: 'Profile', caption: 'Jay' } }))
      expect(rows().at(-1)!.icon).toBe('account-multiple-outline')
    })
  })
})
