import React from 'react'

// SettingsPage has tests of its own in @rific/dialogs. Here it draws just the places BaseSettingsDialog fills, in the real one's order.
export const SettingsPage = jest.fn(({ visible, leading, rowsBefore, rowsAfter, children }: { visible: boolean; leading?: React.ReactNode; rowsBefore?: React.ReactNode; rowsAfter?: React.ReactNode; children?: React.ReactNode }) => (visible ? React.createElement(React.Fragment, null, leading, rowsBefore, 'Keep Awake', rowsAfter, children) : null))

export const SettingsRow = jest.fn(({ label, caption }: { label: string; caption?: string }) => `${label}${caption ?? ''}`)
