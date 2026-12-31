import { AutoAppearancePicker, Dialog, useAutoPaperTheme, useBlurModule, useThemeSettings } from '@rific/auto-paper'
import { useExpoKeepAwake, useKeepAwakeSettings } from '@rific/core'
import { Button, SegmentedButtons, SoundContext, TouchableRipple, useHapticSettings, useMusicSettings, useSoundSettings, useVibration } from '@rific/feedback-press'
import { FadingScrollView } from '@rific/scroll-view/fading'
import { useUpdater } from '@rific/updater'
import { useIsTouchPrimaryDevice } from '@tastic/core'
import { ReactNode, useContext, useState } from 'react'
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Icon, Portal, Text } from 'react-native-paper'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { BaseStatsScreen } from './BaseStatsScreen'
import { ConfirmDialog } from './ConfirmDialog'
import { accentHeaderProps, useDialogAccent } from './DialogAccent'
import { DialogHeader } from './DialogHeader'
import { DialogSurfaceLayer, useDialogSurface } from './DialogSurface'
import { useLettering } from './Lettering'
import { overlayActionStyles, overlayStyles } from './overlayCard'
import { releasedLabel } from './releasedLabel'
import { ScreenFrame } from './ScreenFrame'
import { SettingIcon } from './SettingIcon'
import { useUpdateConfirmBridge } from './useUpdateConfirmBridge'

// What the Profiles row says (BaseSettingsDialogProps.profilesRow): a label over a caption, and its icon
export interface ProfilesRowLook {
  label: string
  caption: string
  icon?: string
}

const DEFAULT_PROFILES_ROW: ProfilesRowLook = { label: 'Profiles', caption: 'Add or edit players', icon: 'account-multiple-outline' }

// The app's own web pages, each a row in the ABOUT section (BaseSettingsDialogProps.links). Leave one out to hide its row.
export interface SettingsLinks {
  // Where the app's other games are listed. One page that stays current, rather than a list of games in every app, which would need a
  // release of each one whenever a game is added (Jay, 2026-12-29)
  moreGames?: string
  support?: string
  // The App Store requires a link to the privacy policy inside the app, not only in its listing (guideline 5.1.1(i))
  privacy?: string
}

type AboutLink = { key: keyof SettingsLinks; label: string; caption: string; icon: string }

const ABOUT_LINKS: readonly AboutLink[] = [
  { key: 'moreGames', label: 'More Games', caption: 'Free, with no ads', icon: 'gamepad-variant-outline' },
  { key: 'support', label: 'Support', caption: 'Questions and help', icon: 'lifebuoy' },
  { key: 'privacy', label: 'Privacy Policy', caption: 'How your data is handled', icon: 'shield-lock-outline' }
]

export interface BaseSettingsDialogProps {
  visible: boolean
  onDismiss: () => void
  // 'dialog' (the default) is the card over the screen. 'page' fills the window, for an app with too many settings to scroll through in
  // a card (Jay, 2026-12-29), with Back in place of Done. The same rows in the same order, and it opens and closes with `visible` and
  // `onDismiss` either way: over whatever screen it's opened from, so a game in play stays mounted under it. Its top runs under the
  // status bar on the theme's surface, so an app whose bar is styled for something else (a dark table in light mode) has to restyle it
  // while the page is up. One or the other for an app, not switched while it's open.
  presentation?: 'dialog' | 'page'
  // Each app's own OTA version (e.g. release.otaVersion) - not something this package can read
  // itself, since every consuming app tracks its own release.ts independently. Accepts a number too
  // since that's what release.otaVersion actually is in most apps (a bare incrementing counter, not
  // a formatted string) - this just interpolates it into the VERSION label same as the original
  // inline JSX did.
  version: string | number
  // Optional, and always passed as a pair - omit both entirely for a game with no full-screen edge-
  // anchored swipe controls (nothing to guard). Native only regardless of whether the pair is passed:
  // a browser has no system edge gestures to guard. On Android the app also has to spread
  // @tastic/edge-guard's edgeGuardScreenOptions over its play screen's options, or the row does nothing.
  deferBottomEdgeGestures?: boolean
  onDeferBottomEdgeGestures?: (value: boolean) => void
  // No Keep Awake props: that row reads @rific/core's Keep Awake setting itself (see showKeepAwake).
  // Explicit opt-outs for the rows that pull their own state straight from @rific/feedback-press,
  // @rific/auto-paper, and @rific/updater's own shared contexts/hooks rather than from anything the
  // caller passes in - unlike Edge Guard above, there's no "value" to omit for
  // these, so hiding one takes its own explicit flag instead. All default to shown, matching every
  // app's existing behavior before this prop existed.
  hideSound?: boolean
  // Haptics is already native-only (see the row's own Platform.OS check) - this hides it even
  // there, for a game that's deliberately silent on vibration.
  hideHaptics?: boolean
  // Opt in, unlike the rows above: a Music toggle beside Sound, for a game with music
  // (@rific/feedback-press's useMusic, gated on its own Music setting, apart from Sound). Most
  // games have none, so it's hidden unless asked for.
  showMusic?: boolean
  hideAppearance?: boolean
  // Check for Updates is already native-only (a web build has no OTA update concept at all) - this
  // hides it even there, for a native app that isn't wired up for EAS/OTA updates at all.
  hideUpdateCheck?: boolean
  // Surfaces a failed update check (e.g. via @rific/toaster's error()) - omit for an app with no
  // toast system wired up; the check itself still runs and still reports success/no-update through
  // the ordinary info overlay either way. Meaningless (never called) when hideUpdateCheck is set.
  onUpdateError?: (message: string) => void
  // Omit to hide the row entirely (a game with no how-to-play flow, or a screen where replaying one
  // would be disruptive - e.g. over a live match). Called AFTER this dialog's own onDismiss, so the
  // two overlays never stack: wire it straight to @tastic/hud/guide's `useGuide().open`.
  onShowHowToPlay?: () => void
  // Shows the game's rules sheet: a Rules row under How to Play, for a game whose full rules are a sheet of
  // their own beside its quick intro (AlphaTastic's, CardTastic's). Omit it to hide the row. Called AFTER
  // this dialog's own onDismiss, like onShowHowToPlay, so the sheet never opens over a still-visible
  // Settings card (Jay, 2026-12-17: Home's rules buttons went, so a game's rules are found from its cog).
  onShowRules?: () => void
  // Opens the game's Profiles screen (@tastic/profile's roster), so it's one tap from every screen
  // with a cog rather than only behind a seat picker's Manage row (Jay, 2026-11-20). Omit it to hide
  // the row: a game with no profiles, or over a match in play, as with How to Play. Called AFTER this
  // dialog's own onDismiss, like onShowHowToPlay: wire it to the game's own navigation, which this
  // package can't know (expo-router's `router.push('/profiles')` in the fleet).
  onShowProfiles?: () => void
  // What the Profiles row says, for a game whose row opens one profile rather than the roster (@tastic/shell's: the profile in seat 1,
  // "Profile" over its name, opening its Edit Profile screen, Jay 2026-11-20). Defaults to Profiles, "Add or edit players", and a
  // group of people
  profilesRow?: ProfilesRowLook
  // The ABOUT section, under the app's own sections: More Games, Support and Privacy Policy, each opening its page in the browser (a
  // new tab on the web, so a game in play stays where it is). Omit it, or every page in it, and there is no section.
  links?: SettingsLinks
  // App-specific extra settings sections (board options, CPU difficulty, stats backup, ...),
  // rendered between Appearance and Check for Updates - this component only owns the settings
  // every game shares, never anything about how a particular game plays.
  children?: ReactNode
  // App-specific sections shown FIRST, above every shared row: a game's own rules, which someone
  // opening Settings from that game is most likely there for (Solitaire, Jay 2026-11-10: rules below
  // Sound, How to Play and Appearance went unfound). When given, the shared rows get a GENERAL
  // label, so every gap between sections is still followed by a label. Omit it (or pass null) where
  // there is nothing to put first: the sheet is then exactly as before.
  leading?: ReactNode
}

// The settings shell every @tastic game shares - the optional edge-guard and keep-awake toggles,
// sound/haptics, appearance, and update checking - extracted after the same six rows were
// independently copied into LightCycles, AirHockey, BoxHockey, Pong, and Snake and then needed
// hand-editing in every one of them, twice, for what were meant to be identical fixes. `children`
// is the seam for whatever isn't shared: a game with its own board/difficulty settings (or a stats
// backup flow, or anything else genuinely specific to it) renders those below Appearance, not by
// forking this component.
export function BaseSettingsDialog({ visible, onDismiss, presentation = 'dialog', version, deferBottomEdgeGestures, onDeferBottomEdgeGestures, hideSound = false, hideHaptics = false, showMusic = false, hideAppearance = false, hideUpdateCheck = false, onUpdateError, onShowHowToPlay, onShowRules, onShowProfiles, profilesRow = DEFAULT_PROFILES_ROW, links, children, leading }: BaseSettingsDialogProps) {
  const { colors, isV3, roundness } = useAutoPaperTheme()
  const accent = useDialogAccent()
  const ownSurface = useDialogSurface() !== undefined
  const page = presentation === 'page'
  const { label: lettering } = useLettering()
  // The sheet lays out in a frame the window's size (below).
  const window = useWindowDimensions()
  // The overlay cards' width (ConfirmDialog, the guide, every app's result card): 24pt from the
  // frame's edges, never under a notch, capped at their 360 (overlayStyles.card). auto-paper's Dialog
  // would give the sheet a 32pt margin and a 400 cap, 16pt narrower than a card on a phone, which
  // showed when Settings and a confirm opened one after the other. The card is centered, so the
  // Dialog's own 32pt padding is simply overhung.
  const insets = useSafeAreaInsets()
  const sheetWidth = Math.min(overlayStyles.card.maxWidth, window.width - 2 * Math.max(insets.left, insets.right, SHEET_GUTTER))
  // Gates the Keep Awake row below (alongside its own condition) - true unconditionally on native
  // (see the hook's own doc), so this only actually excludes a desktop/laptop browser.
  const isTouchPrimary = useIsTouchPrimaryDevice()
  const { settings: hapticSettings, set: setHapticSettings } = useHapticSettings()
  const { settings: soundSettings, set: setSoundSettings } = useSoundSettings()
  const { settings: musicSettings, set: setMusicSettings } = useMusicSettings()
  const { settings: keepAwakeSettings, set: setKeepAwakeSettings } = useKeepAwakeSettings()
  const expoKeepAwake = useExpoKeepAwake()
  // Sound/Haptics toggle themselves: the ripple's automatic press feedback fires on onPressIn,
  // before onPress applies the toggle, so it reflects the OLD enabled value - backwards from what
  // a settings toggle should confirm (turning off would click/buzz, turning on would go silent).
  // Both rows disable their own automatic channel below (soundDisabled/hapticDisabled) and fire it
  // manually here instead, gated on the NEW value so it only plays when switching that channel on.
  const sound = useContext(SoundContext)
  const { forceShort: forceHapticFeedback } = useVibration()
  const { settings: themeSettings, set: setThemeSettings } = useThemeSettings()
  const expoBlur = useBlurModule()
  // Covers check()'s three purely-informational cases (dev-mode disabled, web unsupported, no
  // update found) via onInfo below - a retro card overlay instead of the native Alert.alert those
  // cases fall back to by default.
  const [infoMessage, setInfoMessage] = useState<{ title: string; message: string } | null>(null)
  // autoCheck: false - every consuming app's own root layout already runs the background check via
  // its own useUpdater() instance; a second instance with autoCheck's default (true) would set up a
  // second AppState listener and double every foreground-resume update check. This instance only
  // ever checks on an explicit tap of the button below. Deliberately its own useUpdater() instance
  // rather than sharing UpdateToast's, for the same reason, and because this one asks: a check made by
  // hand gets a Restart/Later card where UpdateToast only says an update is ready.
  const { manifest: updateManifest, onConfirm: onUpdateConfirm, respond: respondToUpdateConfirm } = useUpdateConfirmBridge()
  const { check, checking, updateReady } = useUpdater({
    autoCheck: false,
    autoPrompt: false,
    onConfirm: onUpdateConfirm,
    onError: onUpdateError,
    onInfo: (title, message) => setInfoMessage({ title, message })
  })
  const updateManifestDate = updateManifest ? new Date(updateManifest.createdAt) : null
  // The frame below is mounted from the first open on and then kept, so the Dialog's close fade
  // still plays after `visible` turns false. Never mounting it before that keeps a screen that never
  // opens Settings free of the extra (pass-through) layer, mounts the Portal at open time like the
  // Dialog's own Portal always was (so it lands above portals mounted earlier), and means nothing
  // here needs a Paper Portal.Host until the sheet is actually opened. The update and info cards are
  // only reachable from inside the sheet, so they never need it earlier either.
  const [opened, setOpened] = useState(visible)
  if (visible && !opened) setOpened(true)

  const showEdgeGuard = Platform.OS !== 'web' && deferBottomEdgeGestures !== undefined && onDeferBottomEdgeGestures !== undefined
  // Only in an app that opted in by handing expo-keep-awake to @rific/core's KeepAwakeProvider, and
  // only where it can work: core withholds the module from a browser without the Screen Wake Lock
  // API (from @rific/core 0.4.1), so without it the setting would do nothing. Only on touch-first
  // devices, since a desktop/laptop browser stays awake on its own while someone plays with its
  // keyboard or mouse.
  const showKeepAwake = isTouchPrimary && expoKeepAwake !== undefined
  const showHaptics = Platform.OS !== 'web' && !hideHaptics
  const showSound = !hideSound
  const showAppearance = !hideAppearance
  // See the Blur row's own comment below for why it hides on Android and without expo-blur.
  const showBlur = showAppearance && Platform.OS !== 'android' && expoBlur !== undefined && expoBlur !== null
  const showUpdateCheck = Platform.OS !== 'web' && !hideUpdateCheck
  // See the note's own comment below
  const silentNote = Platform.OS !== 'ios' ? null : showSound && showMusic ? 'Silent mode mutes sound and music' : showSound ? 'Silent mode mutes sound' : showMusic ? 'Silent mode mutes music' : null
  const aboutLinks = ABOUT_LINKS.filter(({ key }) => links?.[key])
  // openURL rejects where nothing on the device can open a web page (a browser switched off by parental controls), and the card then
  // gives the address, so it can still be read on another device.
  const openLink = (url: string) => Linking.openURL(url).catch(() => setInfoMessage({ title: "Couldn't Open the Page", message: url }))
  const hasLeading = leading !== undefined && leading !== null && leading !== false
  // Whether the group of toggles under the header has any row at all. Without one (an app with no sound
  // on the web, How Big?), the group isn't drawn: an empty one still took the 24pt gap between
  // sections, which stood between the header and APPEARANCE (Jay, 2026-12-03), and its GENERAL label
  // stood over nothing.
  const hasToggles = showEdgeGuard || showKeepAwake || showSound || showMusic || showHaptics || onShowHowToPlay !== undefined || onShowRules !== undefined || onShowProfiles !== undefined

  // Every row, the same in the dialog and on the page.
  const rows = (
    <View style={styles.content}>
      {hasLeading && leading}
      {/* Grouped tightly together (styles.toggleGroup's small internal gap, not the 24px gap
      between sections below) - same bare-row shape for all of them, no segmented control
      and no section heading (each row's own label already says what it is). Haptics only
      joins on native - there's nothing for it to control on web. */}
      {hasToggles && (
        <View style={styles.toggleGroup}>
          {/* Unlabeled while it opens the sheet (each row's own label says what it is); labeled
        once an app's leading sections sit above it, like every other section after a gap. */}
          {hasLeading && (
            <Text variant='labelMedium' style={[styles.sectionLabel, styles.toggleGroupLabel, { color: colors.onSurfaceVariant }, lettering]}>
              GENERAL
            </Text>
          )}
          {/* iOS and Android. On iOS the app mirrors it into UserDefaults for
        @tastic/edge-guard's config plugin swizzle to read, guarding the top (Notification
        Center/Control Center) and the bottom (home-indicator swipe, incidentally
        Reachability too). On Android the app hands it to edge-guard's
        edgeGuardScreenOptions, which hides the system bars on the play screen in sticky
        immersive mode, so a swipe from any edge only brings them back for a moment. Either
        way it's the same "Require second swipe". Off by default: a deliberate opt-in for
        whoever's actually hit an accidental-swipe-near-an-edge problem mid-game and come
        looking for a fix, not a surprise every player gets by default. */}
          {showEdgeGuard && (
            <TouchableRipple onPress={() => onDeferBottomEdgeGestures!(!deferBottomEdgeGestures)} style={styles.toggleButton} accessibilityLabel={`Edge guard ${deferBottomEdgeGestures ? 'on' : 'off'}`}>
              <View style={styles.toggleContent}>
                <SettingIcon source={deferBottomEdgeGestures ? 'shield-check-outline' : 'shield-off-outline'} color={deferBottomEdgeGestures ? colors.tertiary : colors.onSurfaceVariant} containerColor={deferBottomEdgeGestures ? colors.tertiaryContainer : colors.surfaceVariant} />
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    Edge Guard
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    Require second swipe
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}

          {/* The app's own useKeepAwake('game') does the keeping awake; this only flips the shared setting. */}
          {showKeepAwake && (
            <TouchableRipple onPress={() => setKeepAwakeSettings({ enabled: !keepAwakeSettings.enabled })} style={styles.toggleButton} accessibilityLabel={`Keep awake ${keepAwakeSettings.enabled ? 'on' : 'off'}`}>
              <View style={styles.toggleContent}>
                <SettingIcon source={keepAwakeSettings.enabled ? 'eye' : 'eye-closed'} color={keepAwakeSettings.enabled ? colors.tertiary : colors.onSurfaceVariant} containerColor={keepAwakeSettings.enabled ? colors.tertiaryContainer : colors.surfaceVariant} />
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    Keep Awake
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    Stop auto-lock mid-match
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}

          {/* Side by side, not stacked - neither needs a full row's width (single-line label,
        no description under it the way Edge Guard has), so sharing one row reads
        just as clearly and takes half the vertical space. toggleRow carries the same
        edge-alignment negative margin toggleButton normally carries itself; the buttons
        inside it use toggleButtonInRow (flex: 1) instead so the two don't double up on it.
        The row itself only renders when at least one of the two will - an empty flex row
        still eats its own gap/margin otherwise. */}
          {(showSound || showMusic || showHaptics) && (
            <View style={styles.toggleRow}>
              {showSound && (
                <TouchableRipple
                  soundDisabled
                  onPress={() => {
                    const enabled = !soundSettings.enabled
                    setSoundSettings({ enabled })
                    if (enabled) sound.selection?.()
                  }}
                  style={styles.toggleButtonInRow}
                  accessibilityLabel={`Sound ${soundSettings.enabled ? 'on' : 'off'}`}
                >
                  <View style={styles.toggleContent}>
                    <SettingIcon source={soundSettings.enabled ? 'volume-high' : 'volume-off'} color={soundSettings.enabled ? colors.tertiary : colors.onSurfaceVariant} containerColor={soundSettings.enabled ? colors.tertiaryContainer : colors.surfaceVariant} />
                    <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                      Sound
                    </Text>
                  </View>
                </TouchableRipple>
              )}

              {/* Music has its own setting, apart from Sound (feedback-press's useMusic plays only
            while it's on). No sound of its own when switched on: the music fading in is
            the confirmation. */}
              {showMusic && (
                <TouchableRipple onPress={() => setMusicSettings({ enabled: !musicSettings.enabled })} style={styles.toggleButtonInRow} accessibilityLabel={`Music ${musicSettings.enabled ? 'on' : 'off'}`}>
                  <View style={styles.toggleContent}>
                    <SettingIcon source={musicSettings.enabled ? 'music' : 'music-off'} color={musicSettings.enabled ? colors.tertiary : colors.onSurfaceVariant} containerColor={musicSettings.enabled ? colors.tertiaryContainer : colors.surfaceVariant} />
                    <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                      Music
                    </Text>
                  </View>
                </TouchableRipple>
              )}

              {/* Already native-only (see showHaptics's own definition) - hideHaptics can hide
            it there too, for a game that's deliberately silent on vibration. */}
              {showHaptics && (
                <TouchableRipple
                  hapticDisabled
                  onPress={() => {
                    const vibrate = !hapticSettings.vibrate
                    setHapticSettings({ vibrate })
                    if (vibrate) forceHapticFeedback()
                  }}
                  style={styles.toggleButtonInRow}
                  accessibilityLabel={`Haptics ${hapticSettings.vibrate ? 'on' : 'off'}`}
                >
                  <View style={styles.toggleContent}>
                    <SettingIcon source={hapticSettings.vibrate ? 'vibrate' : 'vibrate-off'} color={hapticSettings.vibrate ? colors.tertiary : colors.onSurfaceVariant} containerColor={hapticSettings.vibrate ? colors.tertiaryContainer : colors.surfaceVariant} />
                    <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                      Haptics
                    </Text>
                  </View>
                </TouchableRipple>
              )}
            </View>
          )}

          {/* iOS's silent mode mutes Sound and Music: feedback-press plays them in the ambient audio
        session, the convention for game sounds. A player who doesn't know that thinks the sound
        is broken (Jay, HexFleet, 2026-11-15), and iOS gives apps no reliable way to read the
        switch, so the rows can't show it themselves; this says so under them, always, on iOS.
        Android's silent mode leaves media playing, and the web has none. */}
          {silentNote && (
            <Text variant='bodySmall' style={[styles.silentNote, { color: colors.onSurfaceVariant }]}>
              {silentNote}
            </Text>
          )}

          {/* Not a toggle, but it reads like one of the rows above and belongs with them rather than
        down in `children` (which sits below Appearance) - this is the "replay the intro"
        entry point every game's own how-to-play flow shares. Dismisses this dialog first so
        the guide's own overlay never opens on top of a still-visible Settings card. */}
          {onShowHowToPlay && (
            <TouchableRipple
              onPress={() => {
                onDismiss()
                onShowHowToPlay()
              }}
              style={styles.toggleButton}
              accessibilityLabel='How to Play'
            >
              <View style={styles.toggleContent}>
                <SettingIcon source='help-circle-outline' color={colors.secondary} containerColor={colors.secondaryContainer} />
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    How to Play
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    Replay quick intro
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}

          {/* The game's full rules, beside its quick intro: a navigation row like How to Play, closing
        this dialog before the sheet opens. */}
          {onShowRules && (
            <TouchableRipple
              onPress={() => {
                onDismiss()
                onShowRules()
              }}
              style={styles.toggleButton}
              accessibilityLabel='Rules'
            >
              <View style={styles.toggleContent}>
                <SettingIcon source='information-outline' color={colors.secondary} containerColor={colors.secondaryContainer} />
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    Rules
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    Every rule of the game
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}

          {/* The Profiles screen, one tap from any cog (Jay, 2026-11-20): who plays is chosen on a
        seat, but adding, renaming and retagging people shouldn't need a trip through a setup
        screen to find. A navigation row like How to Play, so it sits with it, and it closes
        this dialog before the screen opens. */}
          {onShowProfiles && (
            <TouchableRipple
              onPress={() => {
                onDismiss()
                onShowProfiles()
              }}
              style={styles.toggleButton}
              accessibilityLabel={`${profilesRow.label}, ${profilesRow.caption}`}
            >
              <View style={styles.toggleContent}>
                <SettingIcon source={profilesRow.icon ?? DEFAULT_PROFILES_ROW.icon!} color={colors.secondary} containerColor={colors.secondaryContainer} />
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    {profilesRow.label}
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    {profilesRow.caption}
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}
        </View>
      )}

      {showAppearance && (
        <View style={styles.section}>
          <Text variant='labelMedium' style={[styles.sectionLabel, { color: colors.onSurfaceVariant }, lettering]}>
            APPEARANCE
          </Text>
          <AutoAppearancePicker showLabels={false} segmentedButtons={SegmentedButtons} />
          {/* Blur (Jay, 2026-10-15): one fleet-wide switch for auto-paper's own `blur` setting,
          which every blur-capable surface follows on its own (this sheet, and the
          OverlayCard behind ConfirmDialog and the guide). Off, or wherever
          blur can't happen, those surfaces paint the theme's raised surface instead. So the
          row only shows where turning it on would change something: not on Android
          (auto-paper's BlurView needs a blur target there, which these cards don't have) and
          not in an app that never handed expo-blur to auto-paper's Provider. */}
          {showBlur && (
            <TouchableRipple onPress={() => setThemeSettings({ blur: !themeSettings.blur })} style={styles.toggleButton} accessibilityLabel={`Blur ${themeSettings.blur ? 'on' : 'off'}`}>
              <View style={styles.toggleContent}>
                <SettingIcon source={themeSettings.blur ? 'blur' : 'blur-off'} color={themeSettings.blur ? colors.tertiary : colors.onSurfaceVariant} containerColor={themeSettings.blur ? colors.tertiaryContainer : colors.surfaceVariant} />
                {/* The one-word label alone didn't say what blurs (Jay, 2026-10-15). One line
                  even on a 360pt phone (216pt of room). */}
                <View style={styles.flexShrink}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    Blur
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    Frost behind dialogs
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          )}
        </View>
      )}

      {children}

      {/* The app's own pages, last of the settings and over the version, where people look for them. The trailing icon says a
      row leaves the app, unlike How to Play and Profiles, and Settings stays open behind the browser. */}
      {aboutLinks.length > 0 && (
        <View style={styles.toggleGroup}>
          <Text variant='labelMedium' style={[styles.sectionLabel, styles.toggleGroupLabel, { color: colors.onSurfaceVariant }, lettering]}>
            ABOUT
          </Text>
          {aboutLinks.map(({ key, label, caption, icon }) => (
            <TouchableRipple key={key} onPress={() => void openLink(links![key]!)} style={styles.toggleButton} accessibilityRole='link' accessibilityLabel={label} accessibilityHint='Opens in your browser'>
              <View style={styles.toggleContent}>
                <SettingIcon source={icon} color={colors.secondary} containerColor={colors.secondaryContainer} />
                <View style={styles.linkText}>
                  <Text variant='bodyLarge' style={{ color: colors.onSurface }}>
                    {label}
                  </Text>
                  <Text variant='bodySmall' numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
                    {caption}
                  </Text>
                </View>
                <Icon source='open-in-new' size={18} color={colors.onSurfaceVariant} />
              </View>
            </TouchableRipple>
          ))}
        </View>
      )}

      {/* Native only (a web build has no OTA update concept at all, desktop or mobile browser
      alike) - hideUpdateCheck can hide it there too, for a native app that isn't wired up
      for EAS/OTA updates at all. */}
      {showUpdateCheck && (
        <View style={styles.section}>
          <Text variant='labelMedium' style={[styles.sectionLabel, { color: colors.onSurfaceVariant }, lettering]}>
            VERSION {version}
            {updateReady ? ' · UPDATE READY' : ''}
          </Text>
          <Button mode='outlined' onPress={check} loading={checking} disabled={checking}>
            Check for Updates
          </Button>
        </View>
      )}
    </View>
  )

  // The whole output goes through one Portal to the root, into a pass-through ScreenFrame with its own
  // Portal.Host, and the Dialog and the two ConfirmDialogs below portal into THAT host, so the sheet
  // and the cards opened from it share one host mounted at first open. (The frame used to turn the
  // sheet for a drawn rotation; nothing turns since @tastic/core 0.15, and it was kept as it was
  // rather than reworking the sheet's portals untested on a device.) It stays mounted once the sheet
  // has opened, which keeps the Dialog's close fade.
  if (!opened) return null
  return (
    <Portal>
      <ScreenFrame portalHost passThrough>
        {page ? (
          // The dialog's own layer with its card stretched over the whole window, status bar and home indicator included, so the page
          // fades, takes Android's back button and closes as the dialog does. Never blurred: what's behind it is a whole screen.
          <Dialog visible={visible} onDismiss={onDismiss} blur={false} style={[styles.page, { bottom: -insets.bottom, maxWidth: window.width, top: -insets.top, width: window.width }]}>
            {/* The page every game's Stats is: Back beside the title, or in the corner of a window wider than tall. On the theme's
              surface, which the dialog is on, so an app's own rows read the same on both. */}
            <BaseStatsScreen title='Settings' onBack={onDismiss} hitSlop={4} insets={insets} maxContentWidth={PAGE_MAX_WIDTH} fg={colors.onSurface} bg={colors.surface}>
              <View style={styles.pageRows}>{rows}</View>
            </BaseStatsScreen>
          </Dialog>
        ) : (
          <Dialog visible={visible} onDismiss={onDismiss} blur={ownSurface ? false : undefined} style={[styles.dialog, { width: sheetWidth }]}>
            {/* A game's own dialog surface (DialogSurface.tsx) goes in first, behind the rows, as on every OverlayCard. */}
            <DialogSurfaceLayer radius={(isV3 ? 7 : 1) * roundness} />
            {/* react-native-paper's Dialog.ScrollArea has a fixed 24px marginBottom baked in (meant to
              reserve room for a Dialog.Actions row below it) - overridden to 0: the Done row below
              carries its own spacing. It is the sheet's first child, so it runs to the card's top edge. */}
            <Dialog.ScrollArea style={styles.scrollArea}>
              <FadingScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* The fleet's one dialog header and Done button (DialogHeader, overlayActionStyles' single
                  button), so the sheet reads as one family with ConfirmDialog, the guide and every app's
                  result cards (Jay, 2026-10-15). The header scrolls away with the rows, so a long sheet
                  gives them the whole card once scrolled; Done stays pinned below. Tapping outside still
                  closes it too. */}
                <DialogHeader icon='cog' title='Settings' {...accentHeaderProps(accent)} />
                {rows}
              </FadingScrollView>
            </Dialog.ScrollArea>
            <View style={[overlayActionStyles.actions, styles.footer]}>
              <Button mode='contained' onPress={onDismiss} style={overlayActionStyles.actionButtonSingle} buttonColor={accent.fill} textColor={accent.onFill}>
                Done
              </Button>
            </View>
          </Dialog>
        )}
        <ConfirmDialog visible={!!updateManifest} title='Update Available' message={updateManifestDate ? releasedLabel(updateManifestDate) : ''} confirmLabel='Restart' cancelLabel='Later' icon='update' onConfirm={() => respondToUpdateConfirm(true)} onCancel={() => respondToUpdateConfirm(false)} />
        {/* onCancel with no cancelLabel adds no button: it's only so Android back dismisses the
            message the way OK does (ConfirmDialog consumes back either way). */}
        <ConfirmDialog visible={!!infoMessage} title={infoMessage?.title ?? ''} message={infoMessage?.message ?? ''} confirmLabel='OK' icon='information-outline' onConfirm={() => setInfoMessage(null)} onCancel={() => setInfoMessage(null)} />
      </ScreenFrame>
    </Portal>
  )
}

// The backdrop gutter every overlay card keeps from the screen's edges.
const SHEET_GUTTER = 24

// The page's column, padding included: the Stats and Profiles screens' in a window wider than tall, and its rows' own in any other.
const PAGE_MAX_WIDTH = 640

// How far a toggle row's highlight reaches past its icon and its words on each side.
const ROW_REACH = 12

const styles = StyleSheet.create({
  // The rows' sections, 24pt apart.
  content: {
    gap: 24
  },
  // Caps the card so it never grows past the screen - without this the dialog just keeps
  // growing to fit its content and the overflow gets clipped by the screen edge, which is
  // what happened in landscape where there's less height to work with. Dialog.ScrollArea +
  // ScrollView below then take over and let the content scroll within that bound.
  dialog: {
    maxHeight: '90%'
  },
  flexShrink: {
    flexShrink: 1
  },
  // The overlay cards' 24pt padding, as the sheet's own insets (its scroll area pads 24 sideways).
  footer: {
    paddingBottom: 24,
    paddingHorizontal: 24
  },
  // Fills the row, so the icon that says it leaves the app stands at the row's end.
  linkText: {
    flex: 1
  },
  // Out of the dialog wrapper's padding and past the card's 400 cap, rounded corners and all. `stretch` undoes the card's own centering:
  // on the web an absolute box with any other alignment is as tall as its content, whatever its top and bottom, and nothing scrolled. Its
  // width is the window's in points (above): React Native takes a percentage on an absolute box from inside its parent's padding.
  page: {
    alignSelf: 'stretch',
    borderRadius: 0,
    left: 0,
    position: 'absolute'
  },
  pageRows: {
    alignSelf: 'center',
    maxWidth: PAGE_MAX_WIDTH,
    width: '100%'
  },
  // No hairline dividers above and below the scroll area (Paper's MD2-era borders): none of the
  // fleet's other dialogs draws one, so the sheet matches them (Jay, 2026-10-15). Half the card's 24pt
  // side inset (Paper's is all 24): the other 12 is the scroll content's own (scrollContent), so a row
  // can reach into it (ROW_REACH).
  scrollArea: {
    borderBottomWidth: 0,
    borderTopWidth: 0,
    marginBottom: 0,
    paddingHorizontal: 24 - ROW_REACH
  },
  // The header and the rows scroll together: the card's 24pt inset above the header, the overlay
  // cards' 16pt gap between it and the rows, and 16pt below the last row before the Done row. The
  // other half of the card's side inset, inside the scroll view, where a row reaching past its icon
  // stays within the scroll view's bounds.
  scrollContent: {
    gap: 16,
    paddingBottom: 16,
    paddingHorizontal: ROW_REACH,
    paddingTop: 24
  },
  section: {
    gap: 12
  },
  sectionLabel: {
    letterSpacing: 2
  },
  // Lined up with the toggles' labels: past the 36pt icon badge (SettingIcon) and the 12pt gap
  silentNote: {
    marginBottom: 4,
    paddingLeft: 48
  },
  // A row reaches ROW_REACH past its icon and its words on both sides (marginHorizontal negative,
  // paddingHorizontal back), so its press and hover highlight has room around the icon rather than
  // starting at its edge (Jay, 2026-12-03), while the icon stays lined up with the section labels. It
  // reaches only into the scroll content's own side padding (scrollContent): when it reached into
  // the dialog's padding outside the scroll view, the web clipped it and sliced the badge's edge off.
  toggleButton: {
    borderRadius: 12,
    marginHorizontal: -ROW_REACH,
    overflow: 'hidden',
    paddingHorizontal: ROW_REACH,
    paddingVertical: 10
  },
  // Same shape as toggleButton, half the row instead of its own width - two of these side by side in
  // toggleRow share the row's own edge alignment instead of each carrying their own. Two to a row:
  // three (Sound, Music, Haptics) don't fit across a phone's dialog (Haptics was cut off on a 402pt
  // iPhone), so a third wraps onto its own row and grows to fill it, like the full-width rows above.
  toggleButtonInRow: {
    borderRadius: 12,
    flexBasis: '45%',
    flexGrow: 1,
    overflow: 'hidden',
    paddingHorizontal: ROW_REACH,
    paddingVertical: 10
  },
  toggleContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12
  },
  toggleGroup: {
    gap: 4
  },
  // The 12pt a section's label sits above its rows (styles.section), less the group's own 4pt gap.
  toggleGroupLabel: {
    marginBottom: 8
  },
  // Reaches past its buttons as toggleButton does (each button pads ROW_REACH back in).
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginHorizontal: -ROW_REACH
  }
})
