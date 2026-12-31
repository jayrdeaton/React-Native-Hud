// Only what's used here: the color picker's and the gauge's clamp, and ControlSchemePicker's touch check, which reads the real browser and
// so is a plain jest.fn() a test can answer for.
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export const useIsTouchPrimaryDevice = jest.fn(() => true)
