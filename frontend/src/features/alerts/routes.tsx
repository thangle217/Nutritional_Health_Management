import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  DOCTOR: [
    { path: 'alerts', lazy: { Component: () => import('./AlertsQueuePage').then(m => m.AlertsQueuePage) } },
  ],
  HEAD_DOCTOR: [
    { path: 'alerts', lazy: { Component: () => import('./AlertsQueuePage').then(m => m.AlertsQueuePage) } },
    { path: 'thresholds', lazy: { Component: () => import('./ThresholdsPage').then(m => m.ThresholdsPage) } },
  ],
}
