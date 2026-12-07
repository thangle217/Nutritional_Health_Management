import type { FeatureRoutes } from '@/routes/featureRoutes'
import { DeclarationsPage } from './DeclarationsPage'
export const routes: FeatureRoutes = { PATIENT: [{ path: 'declarations', element: <DeclarationsPage /> }], DOCTOR: [{ path: 'declarations', element: <DeclarationsPage /> }], HEAD_DOCTOR: [{ path: 'declarations', element: <DeclarationsPage /> }] }
