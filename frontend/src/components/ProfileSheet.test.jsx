// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Avatar } from './ProfileSheet.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ apiBlob: vi.fn() }))
vi.mock('../lib/api.js', () => ({
  api: vi.fn(),
  apiBlob: mocks.apiBlob,
  apiUpload: vi.fn()
}))

let host, root
beforeEach(() => {
  mocks.apiBlob.mockReset()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:avatar-test'),
    revokeObjectURL: vi.fn()
  })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('Avatar', () => {
  it('loads the private uploaded avatar through the authenticated blob API and falls back on image errors', async () => {
    mocks.apiBlob.mockResolvedValue(new Blob(['image'], { type: 'image/png' }))
    await act(async () => {
      root.render(<Avatar profile={{ name: 'Ana', photo: '/api/profile/avatar' }} />)
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    expect(mocks.apiBlob).toHaveBeenCalledWith('/api/profile/avatar')
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(host.querySelector('img.avatar-photo, .avatar-photo-fallback')).toBeTruthy()
    await act(async () => {
      host.querySelector('img.avatar-photo')?.dispatchEvent(new Event('error'))
    })
    expect(host.querySelector('img.avatar-photo')).toBe(null)
    expect(host.querySelector('.avatar-photo-fallback').textContent).toBe('A')
  })

  it('shows the profile initial rather than a broken image when the avatar request fails', async () => {
    mocks.apiBlob.mockRejectedValue(new Error('offline'))
    await act(async () => {
      root.render(<Avatar profile={{ name: 'Ana', photo: '/api/profile/avatar' }} />)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(host.querySelector('img.avatar-photo')).toBe(null)
    expect(host.querySelector('.avatar-photo-fallback').textContent).toBe('A')
  })

  it('shows the profile initial if the browser cannot create an object URL', async () => {
    mocks.apiBlob.mockResolvedValue(new Blob(['image'], { type: 'image/png' }))
    URL.createObjectURL.mockImplementation(() => { throw new Error('unsupported') })

    await act(async () => {
      root.render(<Avatar profile={{ name: 'Ana', photo: '/api/profile/avatar' }} />)
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    expect(host.querySelector('img.avatar-photo')).toBe(null)
    expect(host.querySelector('.avatar-photo-fallback').textContent).toBe('A')
  })
})
