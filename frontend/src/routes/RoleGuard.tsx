import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import type { Role } from '@/types/auth'
import { roleHome } from './rolePaths'

export function RoleGuard({ role }: { role: Role }) {
  const { user, loading, error, retry } = useAuth()
  const location = useLocation()
  if (loading) return <main className="shell py-12"><LoadingState /></main>
  if (!user && error) return <main className="shell py-12"><ErrorState message={error} onRetry={retry} /></main>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (user.role !== role) return <main className="shell py-12"><ForbiddenState home={roleHome[user.role]} /></main>
  return <Outlet />
}
