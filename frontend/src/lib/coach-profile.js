const PROFILE_GOALS = {
  strength: 'strength',
  muscle: 'muscle',
  fitness: 'general',
  active: 'general'
}
const PROFILE_EXPERIENCE = { beginner: 'new', intermediate: 'regular', advanced: 'regular' }

export const coachGoalFromProfile = goal =>
  Object.prototype.hasOwnProperty.call(PROFILE_GOALS, goal) ? PROFILE_GOALS[goal] : null

export const coachExperienceFromProfile = experience =>
  Object.prototype.hasOwnProperty.call(PROFILE_EXPERIENCE, experience) ? PROFILE_EXPERIENCE[experience] : null

export function syncCoachPreferences(coachProfile, profile, patch) {
  if (!coachProfile || typeof coachProfile !== 'object') return

  if (Object.prototype.hasOwnProperty.call(patch, 'goal')) {
    coachProfile.goal = coachGoalFromProfile(profile.goal)
  }

  if (!Object.prototype.hasOwnProperty.call(patch, 'weekTarget')
    && !Object.prototype.hasOwnProperty.call(patch, 'rotationDays')) return

  const rotationDays = Array.isArray(profile.rotationDays)
    ? [...new Set(profile.rotationDays.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))]
    : []
  if (rotationDays.length) {
    coachProfile.daysPerWeek = rotationDays.length
    coachProfile.preferredDays = rotationDays.sort((a, b) => a - b)
  } else if (Number.isInteger(profile.weekTarget) && profile.weekTarget >= 1 && profile.weekTarget <= 7) {
    coachProfile.daysPerWeek = profile.weekTarget
  }
}
