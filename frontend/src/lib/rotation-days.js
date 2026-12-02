import { cleanProfile } from './profile.js'
import { weekOrder, weekStartOf } from './format.js'

export function rotationDaysOf(S) {
  const profile = cleanProfile(S?.profile)
  const order = weekOrder(weekStartOf(S))
  if (profile.rotationDays) return order.filter(day => profile.rotationDays.includes(day))
  if (!profile.weekTarget) return order
  const defaultOrder = weekOrder(1)
  const defaultDays = Array.from({ length: profile.weekTarget }, (_, i) => defaultOrder[Math.floor(i * 7 / profile.weekTarget)])
  return order.filter(day => defaultDays.includes(day))
}

export function isManagedRotation(S) {
  return !!S?.queue?.rotationId && !!S?.rotation?.id && S.queue.rotationId === S.rotation.id
}

export function isManagedRotationRestDay(S, iso) {
  return isManagedRotation(S) && !rotationDaysOf(S).includes(new Date(iso + 'T12:00:00').getDay())
}

export function rotationHasRestDays(S) {
  const profile = cleanProfile(S?.profile)
  return (profile.weekTarget > 0 || profile.rotationDays !== null) && rotationDaysOf(S).length < 7
}

export function saveRotationDays(S, days) {
  const selected = new Set((Array.isArray(days) ? days : []).filter(day => Number.isInteger(day) && day >= 0 && day <= 6))
  const ordered = weekOrder(weekStartOf(S)).filter(day => selected.has(day))
  if (!ordered.length) return false
  S.profile = { ...cleanProfile(S.profile), rotationDays: ordered, weekTarget: ordered.length }
  return true
}
