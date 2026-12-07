import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  PATIENT: [
    { path: 'metrics', lazy: { Component: () => import('./MetricsPage').then(m => m.MetricsPage) } },
    { path: 'progress', lazy: { Component: () => import('./ProgressChartsPage').then(m => m.ProgressChartsPage) } },
  ],
}
