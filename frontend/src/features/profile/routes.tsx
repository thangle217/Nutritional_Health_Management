import type { FeatureRoutes } from '@/routes/featureRoutes'
import { PatientProfilePage } from './PatientProfilePage'

export const routes: FeatureRoutes = {
  PATIENT: [{ path: 'profile', element: <PatientProfilePage /> }],
}
