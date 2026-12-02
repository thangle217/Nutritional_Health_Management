import { createContext, useContext } from 'react'
import type { CurrentUser } from '@/types/auth'

export const AuthContext = createContext<{
  user: CurrentUser | null
  loading: boolean
  error: string | null
  retry: () => void
} | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth requires AuthProvider')
  return auth
}
