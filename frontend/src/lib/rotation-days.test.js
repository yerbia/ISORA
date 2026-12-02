import { describe, expect, it } from 'vitest'
import { cleanProfile, emptyProfile } from './profile.js'
import { isManagedRotationRestDay, rotationDaysOf, rotationHasRestDays, saveRotationDays } from './rotation-days.js'

describe('rotation training days', () => {
  it('spaces the weekly target consistently without moving it when the display week start changes', () => {
    expect(rotationDaysOf({ profile: { weekTarget: 3 } })).toEqual([1, 3, 5])
    expect(rotationDaysOf({ profile: { weekTarget: 3 }, weekStart: 0 })).toEqual([1, 3, 5])
    expect(rotationDaysOf({ profile: { weekTarget: 0 } })).toEqual([1, 2, 3, 4, 5, 6, 0])
  })

  it('keeps a custom selection and its count in the saved profile', () => {
    const state = { profile: { weekTarget: 3 }, weekStart: 1 }
    expect(saveRotationDays(state, [5, 1, 3])).toBe(true)
    expect(state.profile).toMatchObject({ weekTarget: 3, rotationDays: [1, 3, 5] })
    expect(rotationDaysOf(state)).toEqual([1, 3, 5])
    expect(saveRotationDays(state, [])).toBe(false)
  })

  it('normalizes invalid custom days and preserves legacy profiles', () => {
    expect(cleanProfile({ ...emptyProfile(), weekTarget: 4, rotationDays: [1, 1, 8, '3'] }))
      .toMatchObject({ weekTarget: 1, rotationDays: [1] })
    expect(cleanProfile({ ...emptyProfile(), weekTarget: 3 }).rotationDays).toBeNull()
  })

  it('only treats an owned rotation as scheduled and leaves explicit pins to the queue rules', () => {
    const state = {
      profile: { weekTarget: 3 },
      queue: { rotationId: 'rot' },
      rotation: { id: 'rot' },
    }
    expect(isManagedRotationRestDay(state, '2026-09-10')).toBe(true)
    expect(isManagedRotationRestDay(state, '2026-09-11')).toBe(false)
    expect(isManagedRotationRestDay({ ...state, rotation: { id: 'other' } }, '2026-09-10')).toBe(false)
    expect(rotationHasRestDays(state)).toBe(true)
  })
})
