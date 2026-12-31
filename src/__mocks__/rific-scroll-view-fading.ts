import React from 'react'

// FadingScrollView (BaseSettingsDialog's rows) is a pass-through to the react-native mock's ScrollView, so
// tests keep reading the rows off ScrollView.mock.calls.
export const FadingScrollView = jest.fn((props: { children?: React.ReactNode; [key: string]: unknown }) => {
  const { ScrollView } = jest.requireActual('./react-native')
  return React.createElement(ScrollView, props, props.children)
})
