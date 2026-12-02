// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEF, useStore } from '../store/useStore.js'
import { sameLine } from '../lib/buddy.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock('./Buddy.jsx', () => ({ default: () => <div /> }))
vi.mock('./confetti.js', () => ({ confetti: vi.fn() }))
vi.mock('../sheets.jsx', () => ({ askAddDeviceData: vi.fn() }))

const { BuddyCard } = await import('./BuddyParts.jsx')

let host, root, originalS

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 1, 12))
  originalS = useStore.getState().S
  useStore.setState({
    S: {
      ...DEF,
      profile: { ...DEF.profile, name: 'Alex' },
      workouts: [],
      buddy: { kind: 'block', name: 'Trino', level: 1, line: null, lastLine: '', lastLineDate: null, lastLineKey: '' },
    },
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  useStore.setState({ S: originalS })
  host.remove()
  vi.useRealTimers()
})

const renderForDay = day => act(() => root.render(<BuddyCard key={day} />))
const shownLine = () => host.querySelector('.bcard-bubble .tw-ghost')?.textContent

describe('Trino’s offline home-screen line', () => {
  it('remembers yesterday’s fallback and shows a different one the next day', () => {
    renderForDay('first day')
    const yesterday = shownLine()
    expect(yesterday).toBeTruthy()
    expect(useStore.getState().S.buddy.lastLine).toBe(yesterday)
    expect(useStore.getState().S.buddy.lastLineDate).toBe('2026-11-01')
    const firstRenderToday = yesterday

    vi.setSystemTime(new Date(2026, 10, 2, 12))
    renderForDay('next day')

    expect(shownLine()).toBeTruthy()
    expect(sameLine(shownLine(), firstRenderToday), `${firstRenderToday} -> ${shownLine()}`).toBe(false)
    expect(useStore.getState().S.buddy.lastLine).toBe(shownLine())
    expect(useStore.getState().S.buddy.lastLineDate).toBe('2026-11-02')
  })
})
