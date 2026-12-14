// A dial's measurements (SectionedDropdown's compact form, and each row of its list form): the round trigger, the
// glyph in it and the gauge ring around it (TriggerGauge). Exported, from `./chrome` too (no Skia here), so a control
// drawn beside the dials can take their size and their arcs' widths: @tastic/shell's Players button, under the
// options on its two-seat page (Jay, 2026-12-12: "Yes, match them").

// The trigger's box, and the gauge's `size`.
export const DIAL_SIZE = 44
// The trigger's glyph, unless its picked option gives one of its own.
export const DIAL_ICON_SIZE = 22
// How far the ring's center line sits outside the trigger's box: small, so the dashes sit close in around the glyph
// rather than floating well outside its silhouette. The ring's radius is DIAL_SIZE / 2 + DIAL_ARC_GAP.
export const DIAL_ARC_GAP = 2
// A lit dash: thick, so the active option looks filled in rather than just recolored.
export const DIAL_LIT_WIDTH = 7
// An unlit dash: thin, a faint outline beside the lit ones, at this opacity in the muted color.
export const DIAL_UNLIT_WIDTH = 3
export const DIAL_UNLIT_OPACITY = 0.35
// The space between two dashes, along the ring's center line at its radius, so the ring reads as one dashed line
// whatever its count: each dash is its share of the circle less this, and its round ends reach half its stroke's
// width into the space on either side.
export const DIAL_DASH_GAP = 9
// From a list row's dial (its DIAL_SIZE trigger) to the row's label, the Settings sheet's toggle rows' icon too.
export const DIAL_LABEL_GAP = 12
