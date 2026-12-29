import React, { useImperativeHandle } from 'react'

const noop = () => {}
const stub = ({ children }: { children?: React.ReactNode }) => children ?? null

export type MockMeasureInWindowCallback = (x: number, y: number, width: number, height: number) => void

// Default measurement for every `<View ref={...}>` in this mock - deterministic (not tied to any
// real layout, since jsdom never lays anything out) so useAutoAlign's math is reproducible without
// every test needing to override it. Override per-test via `mockMeasureInWindow.mockImplementationOnce(...)`
// (imported directly from this file, not through the 'react-native' module-name-mapper redirect,
// so TypeScript sees it - the real react-native types don't declare this export).
export const mockMeasureInWindow = jest.fn((cb: MockMeasureInWindowCallback) => cb(0, 0, 0, 0))

const StyleSheet = {
  create: <T extends object>(styles: T): T => styles,
  flatten: (style: unknown) => style,
  absoluteFill: {},
  hairlineWidth: 1
}

const mockListener = { remove: noop }

const Appearance = {
  getColorScheme: jest.fn(() => 'light' as 'light' | 'dark' | null),
  addChangeListener: jest.fn(() => mockListener)
}

const Platform = {
  OS: 'ios' as 'ios' | 'android' | 'web',
  select: <T extends Record<string, unknown>>(spec: T) => spec.ios ?? spec.default
}

// HowToPlayDialog subscribes to hardwareBackPress while open. A test that needs to fire it pulls the
// registered handler out of `mockBackHandlerAdd.mock.calls` directly, same technique as
// mockMeasureInWindow above - not through the 'react-native' module-name-mapper redirect.
export const mockBackHandlerRemove = jest.fn()
export const mockBackHandlerAdd = jest.fn((_event: string, _handler: () => boolean) => ({ remove: mockBackHandlerRemove }))
const BackHandler = { addEventListener: mockBackHandlerAdd }

// Resolves like the real one when a browser takes the address.
const Linking = { openURL: jest.fn((_url: string) => Promise.resolve(true)) }

export { Appearance, BackHandler, Linking, Platform, StyleSheet }
export const StatusBar = stub
// forwardRef, not a bare `jest.fn(stub)` like the others below - useAutoAlign (and everything
// built on it: PopoverBody's caller in SectionedDropdown/InlineColorPicker) measures its trigger
// via `triggerRef.current.measureInWindow(...)`, which only ever fires if a ref actually attaches.
// A plain function component silently drops a `ref` (React warns and leaves `.current` null),
// which would leave `measured` permanently false and every popover's content permanently
// unrenderable in tests - this is the one RN primitive in this package that's ever given a ref.
// The render function is still its own jest.fn (exported separately, since forwardRef's return
// value isn't itself callable/inspectable the way a plain jest.fn is) so tests can inspect a
// <View>'s props - e.g. its computed `style` - via `mockViewRender.mock.calls`, same as they
// already can for ScrollView/Pressable below.
export const mockViewRender = jest.fn((props: { children?: React.ReactNode } & Record<string, unknown>, ref: React.Ref<{ measureInWindow: typeof mockMeasureInWindow }>) => {
  useImperativeHandle(ref, () => ({ measureInWindow: mockMeasureInWindow }))
  return props.children ?? null
})
export const View = React.forwardRef(mockViewRender)
// Still a plain jest.fn (InlineColorPicker.test.tsx reads a <ScrollView>'s captured props straight off
// `ScrollView.mock.calls`), but it also attaches an imperative handle: HowToPlayDialog pages its cards
// with `scrollRef.current?.scrollTo(...)`, which only fires if a ref actually attaches. React 19 hands
// a function component its `ref` as an ordinary prop, so no forwardRef wrapper (which would lose
// `.mock`) is needed. Tests assert on `mockScrollTo` directly.
export const mockScrollTo = jest.fn()
export const ScrollView = jest.fn(({ children, ref }: { children?: React.ReactNode; ref?: React.Ref<{ scrollTo: typeof mockScrollTo }> }) => {
  useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }))
  return children ?? null
})
export const Pressable = jest.fn(stub)
export const useWindowDimensions = jest.fn(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 }))
