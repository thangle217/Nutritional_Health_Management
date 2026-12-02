import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  ADMIN: [
    { path: 'settings', lazy: { Component: () => import('./AdminSettingsOpsPage').then(m => m.AdminSettingsOpsPage) } },
    { path: 'audit-logs', lazy: { Component: () => import('./AuditLogsPage').then(m => m.AuditLogsPage) } },
  ],
}
