import type { FeatureRoutes } from '@/routes/featureRoutes'
import { DoctorTrackingPausesPage } from './DoctorTrackingPausesPage'

export const routes: FeatureRoutes = {
  DOCTOR: [{ path: 'tracking-pauses', element: <DoctorTrackingPausesPage /> }],
  HEAD_DOCTOR: [{ path: 'tracking-pauses', element: <DoctorTrackingPausesPage /> }],
}
