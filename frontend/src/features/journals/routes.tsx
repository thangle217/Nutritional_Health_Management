import type { FeatureRoutes } from '@/routes/featureRoutes'

export const routes: FeatureRoutes = {
  PATIENT: [
    { path: 'journal', lazy: { Component: () => import('./JournalPage').then(m => m.JournalPage) } },
    { path: 'corrections', lazy: { Component: () => import('./CorrectionRequestsPage').then(m => m.CorrectionRequestsPage) } },
  ],
  DOCTOR: [
    { path: 'corrections', lazy: { Component: () => import('./CorrectionRequestsPage').then(m => m.CorrectionRequestsPage) } },
  ],
  HEAD_DOCTOR: [
    { path: 'corrections', lazy: { Component: () => import('./CorrectionRequestsPage').then(m => m.CorrectionRequestsPage) } },
  ],
}
