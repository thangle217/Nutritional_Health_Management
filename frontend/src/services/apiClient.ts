import type { ApiErrorResponse, AuthSession } from '@/types/auth'

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; auth?: boolean }

export class ApiError extends Error {
  constructor(readonly response: ApiErrorResponse) {
    super(response.message)
    this.name = 'ApiError'
  }
}

let session: AuthSession | null = null
let refreshing: Promise<AuthSession> | undefined
const listeners = new Set<() => void>()

export const authSession = {
  get: () => session,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  set(value: AuthSession | null) {
    if (session !== value) {
      session = value
      listeners.forEach(listener => listener())
    }
  },
}

async function parseError(response: Response) {
  const fallback: ApiErrorResponse = {
    status: response.status,
    code: 'HTTP_ERROR',
    message: 'Máy chủ chưa thể xử lý yêu cầu. Vui lòng thử lại.',
  }
  try {
    const payload = await response.json() as Partial<ApiErrorResponse> | null
    if (payload && typeof payload.code === 'string' && typeof payload.message === 'string') {
      return new ApiError({ ...payload, status: response.status, code: payload.code, message: payload.message })
    }
  } catch {
    // A proxy may return HTML or an empty response.
  }
  return new ApiError(fallback)
}

async function request<T>(path: string, options: RequestOptions, token?: string): Promise<T> {
  const { body, headers, ...init } = options
  delete init.auth
  const requestHeaders = new Headers(headers)
  requestHeaders.set('Accept', 'application/json')
  if (body !== undefined) requestHeaders.set('Content-Type', 'application/json')
  if (token) requestHeaders.set('Authorization', `Bearer ${token}`)
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      ...init,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    })
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: 'Không kết nối được máy chủ. Vui lòng thử lại.' })
  }
  if (!response.ok) throw await parseError(response)
  if (response.status === 204 || !response.headers.get('Content-Type')?.includes('application/json')) return undefined as T
  return await response.json() as T
}

async function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request('nutricare-auth-session', action) : await action()
}

export function refreshSession(): Promise<AuthSession> {
  refreshing ??= withSessionLock(async () => {
    try {
      const updated = await request<AuthSession>('/auth/refresh', { method: 'POST', body: {} })
      authSession.set(updated)
      return updated
    } catch (error) {
      if (error instanceof ApiError && error.response.status === 401) authSession.set(null)
      throw error
    }
  }).finally(() => { refreshing = undefined })
  return refreshing
}

export function login(body: { email: string; password: string }) {
  return withSessionLock(async () => {
    const updated = await request<AuthSession>('/auth/login', { method: 'POST', body })
    authSession.set(updated)
    return updated
  })
}

export function logout() {
  return withSessionLock(async () => {
    try {
      await request('/auth/logout', { method: 'POST', body: {}, keepalive: true })
    } finally {
      authSession.set(null)
    }
  })
}

export async function apiClient<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (options.auth === false) return request<T>(path, options)
  const initial = session
  try {
    return await request<T>(path, options, initial?.accessToken)
  } catch (error) {
    if (!(error instanceof ApiError) || error.response.status !== 401 || !initial || !session) throw error
    const updated = session === initial ? await refreshSession() : session
    if (updated.user.userId !== initial.user.userId) throw error
    return request<T>(path, options, updated.accessToken)
  }
}
