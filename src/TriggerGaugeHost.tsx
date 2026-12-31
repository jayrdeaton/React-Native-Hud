import { lazySkia } from '@rific/skia'

import { DialFaceLayer, useDialFace } from './DialFace'
import type { TriggerGaugeProps } from './TriggerGauge'

// TriggerGauge.tsx imports @shopify/react-native-skia at its top level, and this file is reached from
// the main barrel, so a static import here would evaluate Skia the moment any app imports
// `@tastic/hud`. On web that binds Skia to a CanvasKit that hasn't loaded yet (its `Skia` object is
// built from global.CanvasKit at module-evaluation time), and in every app's Jest run it throws
// ("Native Skia Module failed to correctly install JSI Bindings!": no app mocks Skia). So the gauge
// module is only imported when a gauge mounts, behind @rific/skia's loader, which loads CanvasKit on web
// and resolves at once on native. An app's own native host file can import its Skia component directly
// (@rific/skia's README, "The host pair"), but a package barrel can't, so this is used on both.
const LazyTriggerGauge = lazySkia<TriggerGaugeProps>(() => import('./TriggerGauge').then((mod) => ({ default: mod.TriggerGauge })))

// A game with a dial of its own (DialFaceProvider) draws that here instead, and never loads Skia for it.
export default function TriggerGaugeHost(props: TriggerGaugeProps) {
  const face = useDialFace()
  if (face) return <DialFaceLayer segments={props.segments} litIndices={props.litIndices} size={props.size} accentColor={props.accentColor} mutedColor={props.mutedColor} />
  return <LazyTriggerGauge {...props} />
}
