import type { FeatureRoutes } from '@/routes/featureRoutes'
import { DoctorPatientMonitorPage } from './DoctorPatientMonitorPage'

export const routes: FeatureRoutes = {
  DOCTOR: [{ path: 'patients', element: <DoctorPatientMonitorPage /> }],
  HEAD_DOCTOR: [{ path: 'patients', element: <DoctorPatientMonitorPage /> }],
}
