import { AutoAppearancePicker, Dialog, useBlurModule, useThemeSettings } from '@rific/auto-paper'
import { useExpoKeepAwake, useKeepAwakeSettings } from '@rific/core'
import { Button, SegmentedButtons, SoundContext, TouchableRipple, useHapticSettings, useMusicSettings, useSoundSettings } from '@rific/feedback-press'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { useUpdater } from '@rific/updater'
import { useIsTouchPrimaryDevice } from '@tastic/core'
import { act, render } from '@testing-library/react'
import { Children, type ReactElement } from 'react'
import { Linking, Platform, ScrollView, useWindowDimensions } from 'react-native'
import { Icon, Text } from 'react-native-paper'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { mockBackHandlerAdd } from '../__mocks__/react-native'
import { BaseSettingsDialog } from '../BaseSettingsDialog'
import { BaseStatsScreen } from '../BaseStatsScreen'
import { DialogHeader } from '../DialogHeader'
import { overlayActionStyles } from '../overlayCard'
import { releasedLabel } from '../releasedLabel'
import { ScreenFrame } from '../ScreenFrame'

// The real frame, wrapped so a test can read the props it was rendered with.
jest.mock('../ScreenFrame', () => {
  const actual = jest.requireActual('../ScreenFrame')
  return { ...actual, ScreenFrame: jest.fn(actual.ScreenFrame) }
})

jest.mock('../BaseStatsScreen', () => {
  const actual = jest.requireActual('../BaseStatsScreen')
  return { ...actual, BaseStatsScreen: jest.fn(actual.BaseStatsScreen) }
})

jest.mock('../DialogHeader', () => {
  const actual = jest.requireActual('../DialogHeader')
  return { ...actual, DialogHeader: jest.fn(actual.DialogHeader) }
})

const baseProps = {
  visible: true,
  onDismiss: jest.fn(),
  version: '1.2.3'
}

// TouchableRipple is a bare stub (see rific-feedback-press mock) - it never touches
// accessibilityLabel/onPress itself, so the only way to find "the row this test cares about" among
// however many TouchableRipples rendered is to inspect the mock's own captured calls, same pattern
// ReadyButton.test.tsx already uses.
function findRippleByLabel(label: string) {
  const call = (TouchableRipple as jest.Mock).mock.calls.find(([props]) => props.accessibilityLabel === label)
  if (!call) throw new Error(`No TouchableRipple rendered with accessibilityLabel "${label}"`)
  return call[0]
}

// Same technique, for the ConfirmDialog-rendered Button rows (update-confirm's Restart/Later, and
// the info-overlay's OK) - see ConfirmDialog.test.tsx's own findButtonByLabel for the original.
function findButtonByLabel(label: string) {
  const call = (Button as jest.Mock).mock.calls.find(([props]) => props.children === label)
  if (!call) throw new Error(`No Button rendered with label "${label}"`)
  return call[0]
}

// The react-native mock's StyleSheet.flatten is the identity, so a style array is merged here.
function flatStyle(style: unknown): Record<string, unknown> {
  return Object.assign({}, ...[style].flat(Infinity))
}

// The mocked window, upright, and the same phone held sideways (the OS turns the screen).
const PORTRAIT = { width: 402, height: 874, scale: 3, fontScale: 1 }
const LANDSCAPE = { width: 874, height: 402, scale: 3, fontScale: 1 }

// What an app that opted into @rific/core's Keep Awake hands its KeepAwakeProvider.
const mockExpoKeepAwake = { activateKeepAwakeAsync: jest.fn(() => Promise.resolve()), deactivateKeepAwake: jest.fn(() => Promise.resolve()) }

describe('BaseSettingsDialog', () => {
  const originalOS = Platform.OS

  afterEach(() => {
    Platform.OS = originalOS
    ;(useWindowDimensions as jest.Mock).mockReturnValue(PORTRAIT)
    ;(useIsTouchPrimaryDevice as jest.Mock).mockReturnValue(true)
    ;(useBlurModule as jest.Mock).mockReturnValue(undefined)
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(undefined)
    ;(useKeepAwakeSettings as jest.Mock).mockReturnValue({ settings: { enabled: true }, set: jest.fn() })
  })

  it('renders nothing while not visible', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} visible={false} />)
    expect(container.textContent).toBe('')
    unmount()
  })

  it('omits Edge Guard when the defer props are not passed at all', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect(container.textContent).not.toContain('Edge Guard')
    unmount()
  })

  it.each(['ios', 'android'] as const)('shows Edge Guard on %s when the defer props are passed, and reports the toggle', (os) => {
    Platform.OS = os
    const onDeferBottomEdgeGestures = jest.fn()
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} deferBottomEdgeGestures={false} onDeferBottomEdgeGestures={onDeferBottomEdgeGestures} />)

    expect(container.textContent).toContain('Edge Guard')
    findRippleByLabel('Edge guard off').onPress()

    expect(onDeferBottomEdgeGestures).toHaveBeenCalledWith(true)
    unmount()
  })

  it('hides Edge Guard on the web even when the defer props are passed', () => {
    Platform.OS = 'web'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} deferBottomEdgeGestures={false} onDeferBottomEdgeGestures={jest.fn()} />)
    expect(container.textContent).not.toContain('Edge Guard')
    unmount()
  })

  it("shows Keep Awake when the app injected expo-keep-awake, and flips @rific/core's setting", () => {
    const set = jest.fn()
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(mockExpoKeepAwake)
    ;(useKeepAwakeSettings as jest.Mock).mockReturnValue({ settings: { enabled: true }, set })
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect(container.textContent).toContain('Keep Awake')
    expect(container.textContent).toContain('Stop auto-lock mid-match')
    findRippleByLabel('Keep awake on').onPress()

    expect(set).toHaveBeenCalledWith({ enabled: false })
    unmount()
  })

  it('turns Keep Awake back on from off', () => {
    const set = jest.fn()
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(mockExpoKeepAwake)
    ;(useKeepAwakeSettings as jest.Mock).mockReturnValue({ settings: { enabled: false }, set })
    ;(Icon as jest.Mock).mockClear()
    const { unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect((Icon as jest.Mock).mock.calls.some(([props]) => props.source === 'eye-closed')).toBe(true)
    findRippleByLabel('Keep awake off').onPress()

    expect(set).toHaveBeenCalledWith({ enabled: true })
    unmount()
  })

  it('hides Keep Awake on a desktop browser and in an app that never injected expo-keep-awake', () => {
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(mockExpoKeepAwake)
    ;(useIsTouchPrimaryDevice as jest.Mock).mockReturnValue(false)
    const desktopRender = render(<BaseSettingsDialog {...baseProps} />)
    expect(desktopRender.container.textContent).not.toContain('Keep Awake')
    desktopRender.unmount()

    ;(useIsTouchPrimaryDevice as jest.Mock).mockReturnValue(true)
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(undefined)
    const omittedRender = render(<BaseSettingsDialog {...baseProps} />)
    expect(omittedRender.container.textContent).not.toContain('Keep Awake')
    omittedRender.unmount()
  })

  it('shows the version string and Check for Updates on native, hides both on web', () => {
    Platform.OS = 'ios'
    const nativeRender = render(<BaseSettingsDialog {...baseProps} />)
    expect(nativeRender.container.textContent).toContain('VERSION 1.2.3')
    expect(nativeRender.container.textContent).toContain('Check for Updates')
    nativeRender.unmount()

    Platform.OS = 'web'
    const webRender = render(<BaseSettingsDialog {...baseProps} />)
    expect(webRender.container.textContent).not.toContain('VERSION')
    expect(webRender.container.textContent).not.toContain('Check for Updates')
    webRender.unmount()
  })

  // Jay, 2026-12-16: every pressable through feedback-press, so it follows the Sound and Vibrate settings.
  it("draws Appearance's segments with feedback-press's SegmentedButtons", () => {
    const { unmount } = render(<BaseSettingsDialog {...baseProps} />)
    expect((AutoAppearancePicker as jest.Mock).mock.lastCall?.[0]).toEqual(expect.objectContaining({ segmentedButtons: SegmentedButtons }))
    unmount()
  })

  it('renders app-specific children between Appearance and Check for Updates', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(
      <BaseSettingsDialog {...baseProps}>
        <>Board settings go here</>
      </BaseSettingsDialog>
    )

    const text = container.textContent ?? ''
    expect(text).toContain('Board settings go here')
    // Position, not just presence - this is the one contract that actually matters for `children`:
    // it has to land between Appearance and Check for Updates, not just anywhere in the tree.
    expect(text.indexOf('APPEARANCE')).toBeLessThan(text.indexOf('Board settings go here'))
    expect(text.indexOf('Board settings go here')).toBeLessThan(text.indexOf('Check for Updates'))
    unmount()
  })

  // Jay, 2026-11-10 (Solitaire): a game's rules below Sound, How to Play and Appearance went unfound.
  it('renders leading sections first, above every shared row, and labels the shared rows under them', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(
      <BaseSettingsDialog {...baseProps} onShowHowToPlay={jest.fn()} leading={<>KLONDIKE rules go here</>}>
        <>Board settings go here</>
      </BaseSettingsDialog>
    )

    const text = container.textContent ?? ''
    const at = (needle: string) => text.indexOf(needle)
    expect(at('Settings')).toBeLessThan(at('KLONDIKE rules go here'))
    expect(at('KLONDIKE rules go here')).toBeLessThan(at('GENERAL'))
    expect(at('GENERAL')).toBeLessThan(at('Sound'))
    expect(at('Sound')).toBeLessThan(at('How to Play'))
    expect(at('How to Play')).toBeLessThan(at('APPEARANCE'))
    expect(at('APPEARANCE')).toBeLessThan(at('Board settings go here'))
    unmount()
  })

  it('leaves the shared rows unlabeled when nothing leads (none passed, or null)', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)
    expect(container.textContent).not.toContain('GENERAL')
    unmount()

    const { container: withNull, unmount: unmountNull } = render(<BaseSettingsDialog {...baseProps} leading={null} />)
    expect(withNull.textContent).not.toContain('GENERAL')
    unmountNull()
  })

  // Jay, 2026-10-15: every dialog opens with the same header and closes with the same single button.
  // Jay, 2026-12-05: "I much prefer the compact settings header and want it to be the default".
  it("opens with the fleet's dialog header (compact everywhere: DialogHeader.test.tsx)", () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect(container.textContent).toContain('Settings')
    expect((DialogHeader as unknown as jest.Mock).mock.lastCall![0]).toEqual({ icon: 'cog', title: 'Settings' })
    unmount()
  })

  // auto-paper's Dialog alone sits 32pt in from the edges and caps at 400; every overlay card sits 24pt
  // in and caps at 360, so on a phone the sheet was 16pt narrower than the confirm that followed it.
  it("is exactly as wide as the overlay cards: 24pt from the frame's edges, capped at 360", () => {
    const { unmount } = render(<BaseSettingsDialog {...baseProps} />)
    // The mocked 402pt-wide window.
    expect(flatStyle((Dialog as unknown as jest.Mock).mock.lastCall![0].style).width).toBe(354)
    unmount()

    ;(useWindowDimensions as jest.Mock).mockReturnValue(LANDSCAPE)
    const { unmount: unmountSideways } = render(<BaseSettingsDialog {...baseProps} />)
    // Sideways: the window is 874pt wide, so the cap applies.
    expect(flatStyle((Dialog as unknown as jest.Mock).mock.lastCall![0].style).width).toBe(360)
    unmountSideways()
  })

  // Jay, 2026-10-15: the header scrolls away with the rows so a long sheet gets the whole card; Done
  // stays pinned below the scroll area.
  it('scrolls the header away with the rows, and keeps Done outside the scroll area', () => {
    const { unmount } = render(<BaseSettingsDialog {...baseProps} />)

    const scrollChildren = Children.toArray((ScrollView as unknown as jest.Mock).mock.lastCall![0].children) as ReactElement[]
    expect(scrollChildren[0].type).toBe(DialogHeader)
    unmount()

    // Rendering only what the scroll area holds draws no Done button.
    ;(Button as jest.Mock).mockClear()
    const { unmount: unmountScrolled } = render(<>{scrollChildren}</>)
    expect((Button as jest.Mock).mock.calls.some(([props]) => props.children === 'Done')).toBe(false)
    unmountScrolled()
  })

  it('closes with a Done button styled like every other single-button dialog', () => {
    const onDismiss = jest.fn()
    const { unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} />)

    const done = findButtonByLabel('Done')
    expect(done).toMatchObject({ mode: 'contained', buttonColor: '#000004', textColor: '#000001', style: overlayActionStyles.actionButtonSingle })
    done.onPress()
    expect(onDismiss).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('omits the How to Play row when onShowHowToPlay is not passed', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect(container.textContent).not.toContain('How to Play')
    unmount()
  })

  it('shows a How to Play row that dismisses Settings first and then calls onShowHowToPlay', () => {
    const calls: string[] = []
    const onDismiss = jest.fn(() => calls.push('dismiss'))
    const onShowHowToPlay = jest.fn(() => calls.push('show'))
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} onShowHowToPlay={onShowHowToPlay} />)

    expect(container.textContent).toContain('How to Play')
    findRippleByLabel('How to Play').onPress()

    // Order matters, not just that both fired: the guide's own overlay must never open on top of a
    // still-visible Settings card.
    expect(calls).toEqual(['dismiss', 'show'])
    unmount()
  })

  it('omits the Rules row when onShowRules is not passed', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onShowHowToPlay={jest.fn()} />)

    expect(container.textContent).not.toContain('Rules')
    unmount()
  })

  it('shows a Rules row after How to Play that dismisses Settings first and then calls onShowRules', () => {
    const calls: string[] = []
    const onDismiss = jest.fn(() => calls.push('dismiss'))
    const onShowRules = jest.fn(() => calls.push('rules'))
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} onShowHowToPlay={jest.fn()} onShowRules={onShowRules} onShowProfiles={jest.fn()} />)

    const text = container.textContent ?? ''
    expect(text.indexOf('How to Play')).toBeLessThan(text.indexOf('Rules'))
    expect(text.indexOf('Rules')).toBeLessThan(text.indexOf('Profiles'))
    findRippleByLabel('Rules').onPress()

    // The sheet opens once Settings is gone, as How to Play's cards do
    expect(calls).toEqual(['dismiss', 'rules'])
    unmount()
  })

  it('omits the Profiles row when onShowProfiles is not passed', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    expect(container.textContent).not.toContain('Profiles')
    unmount()
  })

  it('shows a Profiles row after How to Play that dismisses Settings first and then calls onShowProfiles', () => {
    const calls: string[] = []
    const onDismiss = jest.fn(() => calls.push('dismiss'))
    const onShowProfiles = jest.fn(() => calls.push('profiles'))
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} onShowHowToPlay={jest.fn()} onShowProfiles={onShowProfiles} />)

    const text = container.textContent ?? ''
    expect(text.indexOf('How to Play')).toBeLessThan(text.indexOf('Profiles'))
    expect(text.indexOf('Profiles')).toBeLessThan(text.indexOf('APPEARANCE'))
    findRippleByLabel('Profiles, Add or edit players').onPress()

    // The screen opens once Settings is gone, as How to Play's guide does
    expect(calls).toEqual(['dismiss', 'profiles'])
    unmount()
  })

  it('says whose profile the row opens when a game hands it a look of its own', () => {
    const onShowProfiles = jest.fn()
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onShowProfiles={onShowProfiles} profilesRow={{ label: 'Profile', caption: 'Jay', icon: 'account-outline' }} />)

    expect(container.textContent).toContain('ProfileJay')
    expect(container.textContent).not.toContain('Add or edit players')
    findRippleByLabel('Profile, Jay').onPress()
    expect(onShowProfiles).toHaveBeenCalled()
    unmount()
  })

  it('toggles Sound and fires the selection sound only when turning it on', () => {
    const set = jest.fn()
    ;(useSoundSettings as jest.Mock).mockReturnValue({ settings: { enabled: false }, set })
    const selection = jest.fn()
    const { unmount } = render(
      <SoundContext.Provider value={{ selection }}>
        <BaseSettingsDialog {...baseProps} />
      </SoundContext.Provider>
    )

    findRippleByLabel('Sound off').onPress()

    expect(set).toHaveBeenCalledWith({ enabled: true })
    expect(selection).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('toggles Haptics on native, and omits the row entirely on web', () => {
    Platform.OS = 'ios'
    const set = jest.fn()
    ;(useHapticSettings as jest.Mock).mockReturnValue({ settings: { vibrate: false }, set })
    const nativeRender = render(<BaseSettingsDialog {...baseProps} />)

    findRippleByLabel('Haptics off').onPress()
    expect(set).toHaveBeenCalledWith({ vibrate: true })
    nativeRender.unmount()

    Platform.OS = 'web'
    const webRender = render(<BaseSettingsDialog {...baseProps} />)
    expect(webRender.container.textContent).not.toContain('Haptics')
    webRender.unmount()
  })

  // Edge Guard used to light up in secondary while Sound/Haptics (and every toggle the apps add) used
  // tertiary, so one row read as a different accent from the rest.
  it('gives every on/off row the same tertiary accent while on', () => {
    Platform.OS = 'ios'
    ;(useSoundSettings as jest.Mock).mockReturnValue({ settings: { enabled: true }, set: jest.fn() })
    ;(useHapticSettings as jest.Mock).mockReturnValue({ settings: { vibrate: true }, set: jest.fn() })
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(mockExpoKeepAwake)
    ;(Icon as jest.Mock).mockClear()
    const { unmount } = render(<BaseSettingsDialog {...baseProps} deferBottomEdgeGestures onDeferBottomEdgeGestures={jest.fn()} />)

    // '#000008' is the rific-auto-paper mock's tertiary (its secondary is '#000005').
    const iconColor = (source: string) => (Icon as jest.Mock).mock.calls.find(([props]) => props.source === source)?.[0].color
    expect(['shield-check-outline', 'eye', 'volume-high', 'vibrate'].map(iconColor)).toEqual(Array(4).fill('#000008'))
    unmount()
  })

  it('surfaces a failed update check via onUpdateError, and a successful info result via the OK overlay', () => {
    Platform.OS = 'ios'
    const onUpdateError = jest.fn()
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onUpdateError={onUpdateError} />)

    // useUpdater is a jest.fn() - the options object BaseSettingsDialog constructed is right there
    // in its last call, including the onError/onInfo/onConfirm callbacks it wired up internally.
    const calls = (useUpdater as jest.Mock).mock.calls
    const updaterOptions = calls[calls.length - 1][0]
    expect(updaterOptions.onError).toBe(onUpdateError)
    expect(typeof updaterOptions.onConfirm).toBe('function')

    expect(container.textContent).not.toContain('No update available')
    act(() => updaterOptions.onInfo('No update', 'No update available yet.'))
    expect(container.textContent).toContain('No update')
    expect(container.textContent).toContain('No update available yet.')

    act(() => {
      findButtonByLabel('OK').onPress()
    })
    expect(container.textContent).not.toContain('No update')

    unmount()
  })

  it("dismisses the OK overlay on Android's back, like OK, without adding a Cancel button", () => {
    Platform.OS = 'android'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)
    const calls = (useUpdater as jest.Mock).mock.calls
    act(() => calls[calls.length - 1][0].onInfo('No update', 'No update available yet.'))
    expect(container.textContent).toContain('No update available yet.')
    expect((Button as jest.Mock).mock.calls.some(([props]) => props.children === 'Cancel')).toBe(false)

    // The newest listener is the open info card's (RN calls the newest first).
    const backCalls = mockBackHandlerAdd.mock.calls.filter(([event]) => event === 'hardwareBackPress')
    let consumed = false
    act(() => {
      consumed = backCalls[backCalls.length - 1][1]()
    })
    expect(consumed).toBe(true)
    expect(container.textContent).not.toContain('No update available yet.')

    unmount()
  })

  it('renders the Restart/Later ConfirmDialog when the manual-check onConfirm resolves with a manifest, instead of the native Alert fallback', async () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    // Same lookup as the test above - the onConfirm callback passed through to useUpdater() is
    // what a real (unmocked) useUpdater would call instead of falling back to its own Alert-based
    // getUpdateConfirmation default, since onConfirm is no longer left undefined here.
    const calls = (useUpdater as jest.Mock).mock.calls
    const updaterOptions = calls[calls.length - 1][0]

    expect(container.textContent).not.toContain('Update Available')
    let pending!: Promise<boolean>
    act(() => {
      pending = updaterOptions.onConfirm({ createdAt: '2026-01-01T12:00:00.000Z' })
    })

    expect(container.textContent).toContain('Update Available')
    // As a person would say it ("Released Jan 1 at 12:00 PM"), not a log line.
    expect(container.textContent).toContain(releasedLabel(new Date('2026-01-01T12:00:00.000Z')))
    expect(container.textContent).toContain('Restart')
    expect(container.textContent).toContain('Later')

    act(() => {
      findButtonByLabel('Later').onPress()
    })
    expect(container.textContent).not.toContain('Update Available')
    await expect(pending).resolves.toBe(false)

    unmount()
  })

  it("resolves the manual-check onConfirm true when the update dialog's Restart is pressed", async () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

    const calls = (useUpdater as jest.Mock).mock.calls
    const updaterOptions = calls[calls.length - 1][0]

    let pending!: Promise<boolean>
    act(() => {
      pending = updaterOptions.onConfirm({ createdAt: '2026-01-01T12:00:00.000Z' })
    })

    act(() => {
      findButtonByLabel('Restart').onPress()
    })
    expect(container.textContent).not.toContain('Update Available')
    await expect(pending).resolves.toBe(true)

    unmount()
  })

  it('hides Music unless the app opts in, then toggles its own setting beside Sound', () => {
    const set = jest.fn()
    ;(useMusicSettings as jest.Mock).mockReturnValue({ settings: { enabled: false }, set })
    const hidden = render(<BaseSettingsDialog {...baseProps} />)
    expect(hidden.container.textContent).not.toContain('Music')
    hidden.unmount()

    const shown = render(<BaseSettingsDialog {...baseProps} showMusic />)
    expect(shown.container.textContent).toContain('Sound')
    findRippleByLabel('Music off').onPress()
    expect(set).toHaveBeenCalledWith({ enabled: true })
    shown.unmount()
  })

  // Jay, 2026-11-14 (HexFleet): Sound, Music and Haptics in one row cut Haptics off on a 402pt iPhone.
  it('lays the sound toggles out two to a row, so a third wraps instead of running off the dialog', () => {
    Platform.OS = 'ios'
    ;(useMusicSettings as jest.Mock).mockReturnValue({ settings: { enabled: false }, set: jest.fn() })
    ;(useSoundSettings as jest.Mock).mockReturnValue({ settings: { enabled: false }, set: jest.fn() })
    ;(useHapticSettings as jest.Mock).mockReturnValue({ settings: { vibrate: false }, set: jest.fn() })
    const { unmount } = render(<BaseSettingsDialog {...baseProps} showMusic />)

    for (const label of ['Sound off', 'Music off', 'Haptics off']) {
      expect(flatStyle(findRippleByLabel(label).style)).toMatchObject({ flexBasis: '45%', flexGrow: 1 })
    }
    unmount()
  })

  // Jay, 2026-12-03 (How Big?): the highlight started right at the icon's edge. A row reaches 12pt past
  // its icon on both sides, only into the scroll content's own padding, so the web never clips it.
  it("gives each row 12pt of room around its icon, within the scroll content's own padding", () => {
    Platform.OS = 'ios'
    ;(useExpoKeepAwake as jest.Mock).mockReturnValue(mockExpoKeepAwake)
    const { unmount } = render(<BaseSettingsDialog {...baseProps} deferBottomEdgeGestures={false} onDeferBottomEdgeGestures={jest.fn()} />)

    const area = flatStyle((Dialog.ScrollArea as unknown as jest.Mock).mock.lastCall![0].style)
    const content = flatStyle((FadingScrollView as unknown as jest.Mock).mock.lastCall![0].contentContainerStyle)
    expect(Number(area.paddingHorizontal) + Number(content.paddingHorizontal)).toBe(24)
    expect(flatStyle(findRippleByLabel('Keep awake on').style)).toMatchObject({ marginHorizontal: -12, paddingHorizontal: 12 })
    const haptics = (TouchableRipple as jest.Mock).mock.calls.find(([props]) => String(props.accessibilityLabel).startsWith('Haptics'))![0]
    expect(flatStyle(haptics.style)).toMatchObject({ paddingHorizontal: 12 })
    expect(Number(content.paddingHorizontal)).toBeGreaterThanOrEqual(12)
    unmount()
  })

  // Jay, 2026-12-03 (How Big?, on the web): with no toggle rows at all the empty group still took a
  // section's 24pt gap, between the header and APPEARANCE, and its GENERAL label stood over nothing.
  it('draws no toggle group, and no GENERAL label, when it has no rows', () => {
    Platform.OS = 'web'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideSound leading={<Text>Our own rules</Text>} />)

    expect(container.textContent).not.toContain('GENERAL')
    expect((TouchableRipple as jest.Mock).mock.calls).toHaveLength(0)
    unmount()
  })

  // Jay, 2026-11-15 (HexFleet): with the iPhone on silent he took the sound for broken. iOS can't tell an app the switch is on
  it('says on iOS that silent mode mutes whichever of Sound and Music show, and nowhere else', () => {
    Platform.OS = 'ios'
    const both = render(<BaseSettingsDialog {...baseProps} showMusic />)
    expect(both.container.textContent).toContain('Silent mode mutes sound and music')
    both.unmount()

    const sound = render(<BaseSettingsDialog {...baseProps} />)
    expect(sound.container.textContent).toContain('Silent mode mutes sound')
    expect(sound.container.textContent).not.toContain('Silent mode mutes sound and music')
    sound.unmount()

    const music = render(<BaseSettingsDialog {...baseProps} hideSound showMusic />)
    expect(music.container.textContent).toContain('Silent mode mutes music')
    music.unmount()

    const neither = render(<BaseSettingsDialog {...baseProps} hideSound />)
    expect(neither.container.textContent).not.toContain('Silent mode')
    neither.unmount()

    for (const os of ['android', 'web'] as const) {
      Platform.OS = os
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} showMusic />)
      expect(container.textContent).not.toContain('Silent mode')
      unmount()
    }
  })

  it('hides Sound via hideSound, without hiding Haptics alongside it', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideSound />)

    expect(container.textContent).not.toContain('Sound')
    expect(container.textContent).toContain('Haptics')
    unmount()
  })

  it('hides Haptics via hideHaptics even on native, without hiding Sound alongside it', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideHaptics />)

    expect(container.textContent).toContain('Sound')
    expect(container.textContent).not.toContain('Haptics')
    unmount()
  })

  it('omits the whole Sound/Haptics row when both are hidden', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideSound hideHaptics />)

    expect(container.textContent).not.toContain('Sound')
    expect(container.textContent).not.toContain('Haptics')
    unmount()
  })

  describe('Blur', () => {
    // Any non-null value stands in for the expo-blur module an app hands to auto-paper's Provider.
    const expoBlur = { BlurView: () => null }

    it("shows under Appearance once expo-blur is handed to auto-paper, and flips auto-paper's own setting", () => {
      Platform.OS = 'ios'
      ;(useBlurModule as jest.Mock).mockReturnValue(expoBlur)
      const set = jest.fn()
      ;(useThemeSettings as jest.Mock).mockReturnValueOnce({ settings: { blur: true }, set })
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

      const text = container.textContent ?? ''
      expect(text.indexOf('APPEARANCE')).toBeLessThan(text.indexOf('Blur'))
      findRippleByLabel('Blur on').onPress()

      expect(set).toHaveBeenCalledWith({ blur: false })
      unmount()
    })

    it('says what it blurs, under the label', () => {
      Platform.OS = 'ios'
      ;(useBlurModule as jest.Mock).mockReturnValue(expoBlur)
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(container.textContent).toContain('Frost behind dialogs')
      unmount()
    })

    it('turns blur back on from off', () => {
      Platform.OS = 'web'
      ;(useBlurModule as jest.Mock).mockReturnValue(expoBlur)
      const set = jest.fn()
      ;(useThemeSettings as jest.Mock).mockReturnValueOnce({ settings: { blur: false }, set })
      const { unmount } = render(<BaseSettingsDialog {...baseProps} />)

      findRippleByLabel('Blur off').onPress()

      expect(set).toHaveBeenCalledWith({ blur: true })
      unmount()
    })

    it('hides in an app that never handed expo-blur to auto-paper', () => {
      Platform.OS = 'ios'
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(container.textContent).not.toContain('Blur')
      unmount()
    })

    it('hides for a null module too', () => {
      Platform.OS = 'ios'
      ;(useBlurModule as jest.Mock).mockReturnValue(null)
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(container.textContent).not.toContain('Blur')
      unmount()
    })

    it("hides on Android, where these cards can't blur", () => {
      Platform.OS = 'android'
      ;(useBlurModule as jest.Mock).mockReturnValue(expoBlur)
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(container.textContent).not.toContain('Blur')
      unmount()
    })

    it('hides along with the rest of Appearance via hideAppearance', () => {
      Platform.OS = 'ios'
      ;(useBlurModule as jest.Mock).mockReturnValue(expoBlur)
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideAppearance />)

      expect(container.textContent).not.toContain('Blur')
      unmount()
    })
  })

  it('hides Appearance via hideAppearance', () => {
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideAppearance />)

    expect(container.textContent).not.toContain('APPEARANCE')
    unmount()
  })

  it('hides Check for Updates via hideUpdateCheck even on native', () => {
    Platform.OS = 'ios'
    const { container, unmount } = render(<BaseSettingsDialog {...baseProps} hideUpdateCheck />)

    expect(container.textContent).not.toContain('Check for Updates')
    expect(container.textContent).not.toContain('VERSION')
    unmount()
  })

  describe('the About section', () => {
    const links = { moreGames: 'https://games.example.com', support: 'https://games.example.com/support', privacy: 'https://games.example.com/privacy' }

    beforeEach(() => {
      ;(TouchableRipple as jest.Mock).mockClear()
      ;(Button as jest.Mock).mockClear()
      ;(Linking.openURL as jest.Mock).mockClear()
    })

    it.each([undefined, {}])('is left out with no pages to open (%p)', (none) => {
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} links={none} />)

      expect(container.textContent).not.toContain('ABOUT')
      unmount()
    })

    it.each(['ios', 'android', 'web'] as const)('opens each page in the browser on %s, and leaves Settings open', (os) => {
      Platform.OS = os
      const onDismiss = jest.fn()
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} links={links} />)

      expect(container.textContent).toContain('ABOUT')
      for (const [label, url] of [
        ['More Games', links.moreGames],
        ['Support', links.support],
        ['Privacy Policy', links.privacy]
      ]) {
        const row = findRippleByLabel(label)
        expect(row.accessibilityRole).toBe('link')
        row.onPress()
        expect(Linking.openURL).toHaveBeenLastCalledWith(url)
      }
      expect(onDismiss).not.toHaveBeenCalled()
      unmount()
    })

    it('has a row only for the pages it was given', () => {
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} links={{ privacy: links.privacy }} />)

      expect(container.textContent).toContain('Privacy Policy')
      expect(container.textContent).not.toContain('More Games')
      expect(container.textContent).not.toContain('Support')
      unmount()
    })

    it("sits under the app's own sections and over the version", () => {
      Platform.OS = 'ios'
      const { container, unmount } = render(
        <BaseSettingsDialog {...baseProps} links={links}>
          <Text>Board settings go here</Text>
        </BaseSettingsDialog>
      )

      const text = container.textContent!
      expect(text.indexOf('Board settings go here')).toBeLessThan(text.indexOf('ABOUT'))
      expect(text.indexOf('ABOUT')).toBeLessThan(text.indexOf('VERSION'))
      unmount()
    })

    it('gives the address when nothing on the device can open it', async () => {
      ;(Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('No app can open this'))
      const { container, unmount } = render(<BaseSettingsDialog {...baseProps} links={links} />)

      await act(async () => {
        findRippleByLabel('Privacy Policy').onPress()
      })

      expect(container.textContent).toContain("Couldn't Open the Page")
      expect(container.textContent).toContain(links.privacy)
      unmount()
    })
  })

  describe('as a page (presentation)', () => {
    const lastDialog = () => (Dialog as unknown as jest.Mock).mock.lastCall![0]
    const lastPage = () => (BaseStatsScreen as unknown as jest.Mock).mock.lastCall![0]

    beforeEach(() => {
      ;(BaseStatsScreen as unknown as jest.Mock).mockClear()
      ;(DialogHeader as unknown as jest.Mock).mockClear()
      ;(Button as jest.Mock).mockClear()
    })

    it('is a dialog unless asked, with Done and no page', () => {
      const { unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(BaseStatsScreen).not.toHaveBeenCalled()
      expect(findButtonByLabel('Done')).toBeTruthy()
      unmount()
    })

    it("fills the window, square and unblurred, on the dialog's own surface", () => {
      const { unmount } = render(<BaseSettingsDialog {...baseProps} presentation='page' />)

      expect(lastDialog()).toMatchObject({ visible: true, blur: false })
      expect(flatStyle(lastDialog().style)).toMatchObject({ alignSelf: 'stretch', position: 'absolute', left: 0, borderRadius: 0, width: 402, maxWidth: 402 })
      // The theme's surface, which the rows are drawn to read on
      expect(lastPage()).toMatchObject({ title: 'Settings', bg: '#00000f', fg: '#000002' })
      unmount()
    })

    it("runs under the status bar and the home indicator, past the dialog's insets", () => {
      ;(useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 59, bottom: 34, left: 0, right: 0 })
      const { unmount } = render(<BaseSettingsDialog {...baseProps} presentation='page' />)

      expect(flatStyle(lastDialog().style)).toMatchObject({ top: -59, bottom: -34 })
      expect(lastPage().insets).toMatchObject({ top: 59, bottom: 34 })
      ;(useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 })
      unmount()
    })

    it('closes with Back, on the page and on Android, in place of Done', () => {
      const onDismiss = jest.fn()
      const { unmount } = render(<BaseSettingsDialog {...baseProps} onDismiss={onDismiss} presentation='page' />)

      expect((Button as jest.Mock).mock.calls.some(([props]) => props.children === 'Done')).toBe(false)
      expect(DialogHeader).not.toHaveBeenCalled()
      lastPage().onBack()
      expect(onDismiss).toHaveBeenCalledTimes(1)
      // auto-paper's Dialog calls it for the hardware button
      lastDialog().onDismiss()
      expect(onDismiss).toHaveBeenCalledTimes(2)
      unmount()
    })

    it('has the same rows in the same order as the dialog', () => {
      Platform.OS = 'ios'
      const rows = (presentation: 'dialog' | 'page') => {
        const { container, unmount } = render(
          <BaseSettingsDialog {...baseProps} presentation={presentation} onShowHowToPlay={jest.fn()} links={{ privacy: 'https://example.com/privacy' }} leading={<Text>Rules of the game</Text>}>
            <Text>Board settings go here</Text>
          </BaseSettingsDialog>
        )
        const text = container.textContent!.replace(/^Settings/, '').replace(/Done$/, '')
        unmount()
        return text
      }

      const page = rows('page')
      expect(page).toBe(rows('dialog'))
      expect(page).toContain('Rules of the game')
      expect(page).toContain('Board settings go here')
      expect(page).toContain('Check for Updates')
    })
  })

  describe('frame', () => {
    function lastFrameProps() {
      const calls = (ScreenFrame as unknown as jest.Mock).mock.calls
      return calls[calls.length - 1][0]
    }

    it('lays the sheet out in a pass-through frame with its own portal host', () => {
      const { unmount } = render(<BaseSettingsDialog {...baseProps} />)

      expect(lastFrameProps()).toMatchObject({ portalHost: true, passThrough: true })
      unmount()
    })

    it('mounts no frame before the first open', () => {
      ;(ScreenFrame as unknown as jest.Mock).mockClear()
      const { unmount } = render(<BaseSettingsDialog {...baseProps} visible={false} />)

      expect(ScreenFrame).not.toHaveBeenCalled()
      unmount()
    })

    it('keeps the frame mounted after closing, so the close fade is not cut short', () => {
      const { rerender, unmount } = render(<BaseSettingsDialog {...baseProps} visible={false} />)
      rerender(<BaseSettingsDialog {...baseProps} visible />)
      ;(ScreenFrame as unknown as jest.Mock).mockClear()
      rerender(<BaseSettingsDialog {...baseProps} visible={false} />)

      expect(ScreenFrame).toHaveBeenCalled()
      const dialogCalls = (Dialog as unknown as jest.Mock).mock.calls
      expect(dialogCalls[dialogCalls.length - 1][0].visible).toBe(false)
      unmount()
    })
  })
})
