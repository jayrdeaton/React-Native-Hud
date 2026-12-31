import { getContrastColor, getContrastRatio, getRgb, getTonalColor } from '@rific/auto-paper'

// WCAG's 4.5:1 for text
const TEXT_CONTRAST = 4.5
const STEP = 0.01

/**
 * `color` as given where a label in it reads on `background`, else the nearest shade of it that does: darker on a light
 * background, lighter on a dark one. Anything that isn't a color auto-paper can read comes back unchanged.
 */
export const readableOn = (color: string, background: string): string => {
  const rgb = getRgb(color)
  if (!rgb || getContrastRatio(color, background) >= TEXT_CONTRAST) return color
  const ink = getContrastColor(background)
  const step = ink === '#ffffff' ? STEP : -STEP
  const own = (Math.max(rgb.r, rgb.g, rgb.b) + Math.min(rgb.r, rgb.g, rgb.b)) / 510
  for (let lightness = own + step; lightness > 0 && lightness < 1; lightness += step) {
    const shade = getTonalColor(color, lightness)
    if (getContrastRatio(shade, background) >= TEXT_CONTRAST) return shade
  }
  return ink
}
