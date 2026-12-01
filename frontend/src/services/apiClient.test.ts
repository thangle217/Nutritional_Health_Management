import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient, authSession, logout, refreshSession } from './apiClient'
import type { AuthSession } from '@/types/auth'

const first: AuthSession = {
  accessToken: 'old-token',
  expiresIn: 900,
  user: {
    userId: 'patient-one', role: 'PATIENT', patientId: 'patient-one', clinicianId: null,
    fullName: 'Nguyễn Văn An', email: 'an@example.vn', phoneVerified: false, portalAccess: 'LIMITED',
  },
}
const rotated = { ...first, accessToken: 'new-token' }

afterEach(() => {
  authSession.set(null)
  vi.unstubAllGlobals()
})

describe('apiClient', () => {
  it('sends the bearer token and shares one refresh for parallel 401s', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, options) => {
      if (input === '/api/v1/auth/refresh') return Response.json(rotated)
      const token = new Headers(options?.headers).get('Authorization')
      if (token === 'Bearer old-token') return Response.json({ code: 'UNAUTHORIZED', message: 'Hết phiên' }, { status: 401 })
      expect(token).toBe('Bearer new-token')
      return Response.json({ ok: true })
    })
    vi.stubGlobal('fetch', fetchMock)
    authSession.set(first)

    await expect(Promise.all([apiClient('/patients/me'), apiClient('/patients/me')]))
      .resolves.toEqual([{ ok: true }, { ok: true }])
    const refreshCalls = fetchMock.mock.calls.filter(([input]) => input === '/api/v1/auth/refresh')
    expect(refreshCalls).toHaveLength(1)
    expect(refreshCalls[0]?.[1]).toMatchObject({ method: 'POST', credentials: 'same-origin' })
  })

  it('preserves the backend 403 payload without refreshing', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      code: 'FORBIDDEN', message: 'Bạn không có quyền', traceId: 'request-1',
    }, { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)
    authSession.set(first)

    await expect(apiClient('/admin/users')).rejects.toMatchObject({
      response: { status: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền', traceId: 'request-1' },
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('clears a rejected refresh and signs out via the API', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ code: 'INVALID_SESSION', message: 'Hết phiên' }, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    authSession.set(first)
    await expect(refreshSession()).rejects.toMatchObject({ response: { status: 401 } })
    expect(authSession.get()).toBeNull()

    authSession.set(first)
    await logout()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/logout', expect.objectContaining({ method: 'POST' }))
    expect(authSession.get()).toBeNull()
  })
})
