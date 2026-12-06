import type { FeatureRoutes } from '@/routes/featureRoutes'
import { HeadDoctorAssignmentsPage } from './HeadDoctorAssignmentsPage'

export const routes: FeatureRoutes = {
  HEAD_DOCTOR: [{ path: 'assignments', element: <HeadDoctorAssignmentsPage /> }],
}
