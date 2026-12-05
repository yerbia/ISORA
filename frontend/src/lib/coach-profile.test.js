import { describe, expect, it } from 'vitest'
import { coachGoalFromProfile, coachExperienceFromProfile, syncCoachPreferences } from './coach-profile.js'

describe('Coach profile integration', () => {
  it('maps profile goals and onboarding experience into Coach answers', () => {
    expect(coachGoalFromProfile('fitness')).toBe('general')
    expect(coachGoalFromProfile('active')).toBe('general')
    expect(coachExperienceFromProfile('beginner')).toBe('new')
    expect(coachExperienceFromProfile('advanced')).toBe('regular')
  })

  it('keeps Tu Perfil goal and weekly schedule changes in the synced Coach profile', () => {
    const coach = { goal: 'strength', daysPerWeek: 3, preferredDays: [1, 3, 5], sessionMin: 45, limitations: 'knee' }
    syncCoachPreferences(coach, { goal: 'fitness', weekTarget: 2, rotationDays: null }, { goal: 'fitness', weekTarget: 2 })
    expect(coach).toEqual({
      goal: 'general', daysPerWeek: 2, preferredDays: [1, 3, 5], sessionMin: 45, limitations: 'knee'
    })

    syncCoachPreferences(coach, { goal: 'muscle', weekTarget: 3, rotationDays: [2, 4, 6] }, { rotationDays: [2, 4, 6] })
    expect(coach).toMatchObject({ daysPerWeek: 3, preferredDays: [2, 4, 6] })
    expect(coach.goal).toBe('general')
  })

  it('clearing a profile goal clears the Coach goal without changing unrelated answers', () => {
    const coach = { goal: 'muscle', daysPerWeek: 4, sessionMin: 60 }
    syncCoachPreferences(coach, { goal: null, weekTarget: 4 }, { goal: null })
    expect(coach).toEqual({ goal: null, daysPerWeek: 4, sessionMin: 60 })
  })
})
