import { Navigate } from 'react-router'
import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  ADMIN: [
    { path: 'dashboard', element: <Navigate to="/admin" replace /> },
    {
      path: 'users',
      lazy: {
        Component: () => import('./AdminUsersPage').then(module => module.AdminUsersPage),
      },
    },
  ],
}
