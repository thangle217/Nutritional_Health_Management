import type { FeatureRoutes } from '@/routes/featureRoutes'
import { HeadDoctorIntakeQueuePage } from './HeadDoctorIntakeQueuePage'
import { PatientIntakePage } from './PatientIntakePage'

export const routes: FeatureRoutes = {
  PATIENT: [{ path: 'intake', element: <PatientIntakePage /> }],
  HEAD_DOCTOR: [{ path: 'intake-queue', element: <HeadDoctorIntakeQueuePage /> }],
}
