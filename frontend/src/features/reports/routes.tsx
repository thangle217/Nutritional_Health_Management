import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  DOCTOR: [
    { path: 'reports', lazy: { Component: () => import('./ReportsPage').then(m => m.ReportsPage) } },
  ],
  HEAD_DOCTOR: [
    { path: 'reports', lazy: { Component: () => import('./ReportsPage').then(m => m.ReportsPage) } },
  ],
  ADMIN: [
    { path: 'reports', lazy: { Component: () => import('./ReportsPage').then(m => m.ReportsPage) } },
  ],
}
