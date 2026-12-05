import { useZoneBounds } from '@tastic/split-screen'

import { AlignResult, PlacementOptions, usePlacement } from './useAutoAlign'

// useAutoAlign for a popover that may live inside a @tastic/split-screen zone (see useZoneBounds'
// own doc): the same placement, kept inside the zone as well as the safe area. Outside a zone (a
// solo, non-split-screen screen, the shared band between two players, or before the layout has
// measured the shared row) useZoneBounds() is null and this is useAutoAlign exactly.
//
// The window's edges aren't the boundary that matters for a trigger inside a zone: a popover that
// only avoids the window can open into the shared row, or across it into the other player's half.
// So the zone's edges stand in for the window's wherever they're closer: its whole rectangle where
// the layout gives one (@tastic/split-screen's FourZoneLayout, a player's quarter), or the shared
// row's edge on the side the zone sits (DualZoneLayout: `sharedEdgeY` and `zoneSide`). The other
// edges stay the safe area's. The decision itself is useAutoAlign's (placePopover in
// useAutoAlign.ts): below if it fits, above if it fits, then beside with `beside`, then the bigger
// of above and below, scrolled.
//
// One more twist for a zone turned 180° (`zone.rotated`, player 2's face to face): PopoverBody
// positions itself against its trigger in the zone's own frame, which the turn reverses - its
// 'below' is drawn above the trigger, its 'right' to the trigger's left. measureInWindow reports
// where the trigger is drawn (after the turn), so the placement mirrors the trigger and the limits
// and decides from that player's side, which gives the labels PopoverBody needs as they are. (Up to
// 0.43 this hook flipped a real-world decision instead, and its comments said measureInWindow
// reported the frame before any turn; React Native's DOM measureInWindow asks for the transform,
// `includeTransform: true`, and the web reads the drawn box.)
export function useZoneClampedAlign(open: boolean, contentWidth: number, contentHeight: number, options?: PlacementOptions): AlignResult {
  const zone = useZoneBounds()
  return usePlacement(open, contentWidth, contentHeight, { beside: options?.beside, zone })
}
