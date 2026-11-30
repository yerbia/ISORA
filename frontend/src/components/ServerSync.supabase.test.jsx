// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { connectionView } from './ServerSync.jsx'

describe('Android account synchronization', () => {
  it('asks for account sign-in when the server rejects the session', () => {
    const view = connectionView({ status: 'auth', lastError: { status: 401 } }, { mobile: true, online: true })
    expect(view.action).toBe('signin')
    expect(view.banner).not.toMatch(/pair|code/i)
  })

  it('offers account sign-in when the device is local', () => {
    expect(connectionView({ status: 'local' }, { mobile: true, online: true }).action).toBe('signin')
  })
})
