import { describe, it, expect } from 'vitest'
import { cleanBuddy, emptyBuddy, totalXP, levelOf, xpForLevel, gearFor, moodOf, daysBetween, fallbackLine, lineKey, sameLine, LINES, LINES_ES } from './buddy.js'

describe('the buddy', () => {
  it('keeps a valid buddy, always called Trino', () => {
    expect(cleanBuddy({ kind: 'block', name: '  Momo ', born: '2026-10-18', level: 3 })).toEqual({ kind: 'block', name: 'Trino', born: '2026-10-18', level: 3, line: null, lastLine: '', lastLineDate: null, lastLineKey: '' })
    // one buddy now: an earlier shape or name of your own becomes Trino, keeping its level
    expect(cleanBuddy({ kind: 'drop', name: 'Remi', level: 4 })).toMatchObject({ kind: 'block', name: 'Trino', level: 4 })
    expect(cleanBuddy({ kind: 'block' }).name).toBe('Trino')
    expect(cleanBuddy({ level: -2 })).toEqual(emptyBuddy())
    expect(cleanBuddy({ kind: 'block', line: { key: 'k', text: 'hi' }, lastLine: 'See you tomorrow.', lastLineDate: '2026-10-18', lastLineKey: '2026-10-18:new' })).toMatchObject({
      line: { key: 'k', text: 'hi' }, lastLine: 'See you tomorrow.', lastLineDate: '2026-10-18', lastLineKey: '2026-10-18:new'
    })
  })

  it('earns XP for workouts, sets (capped) and records', () => {
    const sets = w => w.n
    expect(totalXP([{ n: 10 }], sets)).toBe(40 + 20)
    expect(totalXP([{ n: 100 }], sets)).toBe(40 + 60)
    expect(totalXP([{ n: 0, prs: ['a', 'b'] }], sets)).toBe(40 + 50)
    expect(totalXP(undefined, sets)).toBe(0)
  })

  it('levels up on a widening ladder', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000])
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100, pct: 0 })
    expect(levelOf(150)).toEqual({ level: 2, into: 50, need: 200, pct: 25 })
    expect(levelOf(1000).level).toBe(5)
  })

  it('earns its gear by level', () => {
    expect(gearFor(1)).toEqual({ band: false, phones: false, crown: false })
    expect(gearFor(6)).toEqual({ band: true, phones: true, crown: false })
    expect(gearFor(12).crown).toBe(true)
  })

  it('reads its mood from the day, most pressing first', () => {
    const base = { active: false, doneToday: false, plannedToday: false, hour: 14, daysSinceLast: 1, everTrained: true }
    expect(moodOf({ ...base, active: true, doneToday: true })).toBe('active')
    expect(moodOf({ ...base, doneToday: true, plannedToday: true })).toBe('proud')
    expect(moodOf({ ...base, plannedToday: true, hour: 23 })).toBe('hyped')
    expect(moodOf({ ...base, hour: 1 })).toBe('sleepy')
    expect(moodOf({ ...base, everTrained: false })).toBe('new')
    expect(moodOf({ ...base, daysSinceLast: 5 })).toBe('missing')
    expect(moodOf(base)).toBe('chill')
  })

  it('counts days, has eight lines per mood and keeps a contextual fallback stable', () => {
    expect(daysBetween('2026-10-14', '2026-10-18')).toBe(4)
    expect(Object.values(LINES).every(lines => lines.length === 8)).toBe(true)
    expect(Object.values(LINES_ES).every(lines => lines.length === 8)).toBe(true)
    expect(fallbackLine('chill', '2026-10-18', { action: 'rest', goal: 'fitness' })).toBe(fallbackLine('chill', '2026-10-18', { action: 'rest', goal: 'fitness' }))
    expect(LINES.chill).toContain(fallbackLine('chill', '2026-10-18'))
    expect(lineKey('proud', '2026-10-18', { action: 'finished', level: 2 })).toContain('2026-10-18:proud:finished')
    expect(fallbackLine('chill', '2026-10-18', {}, 'es')).toMatch(/^(Día|Tómatelo|Recuperar|Un día|Deja|Descansa|Tu objetivo|Trino)/)
  })

  it('does not let the level context lock the same fallback line every day', () => {
    const context = { action: 'planned', session: 'Legs', level: 6, goal: 'fitness' }
    const first = fallbackLine('hyped', '2026-11-01', context, 'es')
    const next = fallbackLine('hyped', '2026-11-02', { ...context, previousLine: first.replace('{2}', '6') }, 'es')
    expect(first).not.toBe(next)
  })

  it('avoids showing yesterday’s fallback again in every mood and language', () => {
    for (const [lang, lines] of [['en', LINES], ['es', LINES_ES]]) {
      for (const mood of Object.keys(lines)) {
        const context = { name: 'Alex', session: 'Legs', level: 6, action: 'planned', goal: 'fitness' }
        const yesterday = fallbackLine(mood, '2026-11-01', context, lang)
          .replace('{0}', context.name).replace('{1}', context.session).replace('{2}', String(context.level))
        const today = fallbackLine(mood, '2026-11-02', { ...context, previousLine: yesterday }, lang)
          .replace('{0}', context.name).replace('{1}', context.session).replace('{2}', String(context.level))
        expect(sameLine(today, yesterday), `${lang}/${mood}`).toBe(false)
      }
    }
  })

  it('treats capitalization and punctuation variants as the same line', () => {
    expect(sameLine('¡Tú puedes, Alex!', 'tú PUEDES Alex')).toBe(true)
    expect(sameLine('Tú puedes, Alex.', 'Hoy puedes, Alex.')).toBe(false)
  })
})
