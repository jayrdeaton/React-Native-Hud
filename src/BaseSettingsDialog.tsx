import { SettingsPage, type SettingsPageProps, SettingsRow } from '@rific/dialogs/settings'
import { SettingsToggle } from '@rific/feedback-press'
import { Platform } from 'react-native'

// What the Profiles row says (BaseSettingsDialogProps.profilesRow): a label over a caption, and its icon
export interface ProfilesRowLook {
  label: string
  caption: string
  icon?: string
}

const DEFAULT_PROFILES_ROW: ProfilesRowLook = { label: 'Profiles', caption: 'Add or edit players', icon: 'account-multiple-outline' }

// Everything SettingsPage takes, but for what this fills in itself.
export interface BaseSettingsDialogProps extends Omit<SettingsPageProps, 'keepAwakeCaption' | 'rowsAfter' | 'rowsBefore'> {
  // Optional, and always passed as a pair - omit both entirely for a game with no full-screen edge-
  // anchored swipe controls (nothing to guard). Native only regardless of whether the pair is passed:
  // a browser has no system edge gestures to guard. On Android the app also has to spread
  // @tastic/edge-guard's edgeGuardScreenOptions over its play screen's options, or the row does nothing.
  deferBottomEdgeGestures?: boolean
  onDeferBottomEdgeGestures?: (value: boolean) => void
  // Omit to hide the row entirely (a game with no how-to-play flow, or a screen where replaying one
  // would be disruptive - e.g. over a live match). Called AFTER this page's own onDismiss, so the
  // two overlays never stack: wire it straight to @tastic/hud/guide's `useGuide().open`.
  onShowHowToPlay?: () => void
  // Shows the game's rules sheet: a Rules row under How to Play, for a game whose full rules are a sheet of
  // their own beside its quick intro (AlphaTastic's, CardTastic's). Omit it to hide the row. Called AFTER
  // onDismiss, like onShowHowToPlay (Jay, 2026-12-17: Home's rules buttons went, so a game's rules are
  // found from its cog).
  onShowRules?: () => void
  // Opens the game's Profiles screen (@tastic/profile's roster), so it's one tap from every screen
  // with a cog rather than only behind a seat picker's Manage row (Jay, 2026-11-20). Omit it to hide
  // the row: a game with no profiles, or over a match in play, as with How to Play. Called AFTER
  // onDismiss, like onShowHowToPlay: wire it to the game's own navigation, which this package can't
  // know (expo-router's `router.push('/profiles')` in the fleet).
  onShowProfiles?: () => void
  // What the Profiles row says, for a game whose row opens one profile rather than the roster (@tastic/shell's: the profile in seat 1,
  // "Profile" over its name, opening its Edit Profile screen, Jay 2026-11-20). Defaults to Profiles, "Add or edit players", and a
  // group of people
  profilesRow?: ProfilesRowLook
}

// Every game's Settings: @rific/dialogs' page, with the rows only a game has. Edge Guard goes over Keep Awake, and the rows that open
// something go under Sound, Music and Haptics.
export function BaseSettingsDialog({ deferBottomEdgeGestures, onDeferBottomEdgeGestures, onShowHowToPlay, onShowRules, onShowProfiles, profilesRow = DEFAULT_PROFILES_ROW, onDismiss, ...settings }: BaseSettingsDialogProps) {
  const showEdgeGuard = Platform.OS !== 'web' && deferBottomEdgeGestures !== undefined && onDeferBottomEdgeGestures !== undefined
  const showRows = onShowHowToPlay !== undefined || onShowRules !== undefined || onShowProfiles !== undefined
  const leaveFor = (show: () => void) => () => {
    onDismiss()
    show()
  }

  return (
    <SettingsPage
      {...settings}
      onDismiss={onDismiss}
      keepAwakeCaption='Stop auto-lock mid-match'
      rowsBefore={showEdgeGuard && <SettingsToggle icon={deferBottomEdgeGestures ? 'shield-check-outline' : 'shield-off-outline'} label='Edge Guard' caption='Require second swipe' value={deferBottomEdgeGestures} onValueChange={onDeferBottomEdgeGestures} />}
      rowsAfter={
        showRows && (
          <>
            {onShowHowToPlay && <SettingsRow icon='help-circle-outline' label='How to Play' caption='Replay quick intro' onPress={leaveFor(onShowHowToPlay)} />}
            {onShowRules && <SettingsRow icon='information-outline' label='Rules' caption='Every rule of the game' onPress={leaveFor(onShowRules)} />}
            {onShowProfiles && <SettingsRow icon={profilesRow.icon ?? 'account-multiple-outline'} label={profilesRow.label} caption={profilesRow.caption} onPress={leaveFor(onShowProfiles)} />}
          </>
        )
      }
    />
  )
}
