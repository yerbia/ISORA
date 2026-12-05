// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { setLang, t } from './i18n.js'

afterEach(async () => {
  await setLang('en')
})

describe('Android Coach setup Spanish copy', () => {
  it('translates the server option and uses the Entren.ar product name', async () => {
    await setLang('es')

    expect(t('Use the server Coach')).toBe('Usar el entrenador del servidor')
    expect(t('Runs on your ISORA server')).toBe('Funciona en tu servidor Entren.ar')
  })
})
