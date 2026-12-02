import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, authSession, refreshSession } from '@/services/apiClient'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(authSession.subscribe, authSession.get)
  const [startup, setStartup] = useState<{ loading: boolean; error: string | null }>({ loading: true, error: null })
  const queryClient = useQueryClient()
  const restore = useCallback(() => {
    void refreshSession().then(
      () => setStartup({ loading: false, error: null }),
      (error: unknown) => setStartup({
        loading: false,
        error: error instanceof ApiError && error.response.status === 401
          ? null : 'Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.',
      }),
    )
  }, [])

  const retry = () => {
    setStartup({ loading: true, error: null })
    restore()
  }

  useEffect(() => { restore() }, [restore])
  useEffect(() => {
    let previousUser = authSession.get()?.user.userId
    return authSession.subscribe(() => {
      const nextUser = authSession.get()?.user.userId
      if (previousUser && previousUser !== nextUser) queryClient.clear()
      previousUser = nextUser
    })
  }, [queryClient])

  return <AuthContext.Provider value={{ user: session?.user ?? null, ...startup, retry }}>
    {children}
  </AuthContext.Provider>
}
