import type { FeatureRoutes } from '@/routes/featureRoutes'
import { PrescriptionsPage } from './PrescriptionsPage'
export const routes: FeatureRoutes = { PATIENT: [{ path: 'prescription', element: <PrescriptionsPage /> }], DOCTOR: [{ path: 'prescriptions', element: <PrescriptionsPage /> }], HEAD_DOCTOR: [{ path: 'prescriptions', element: <PrescriptionsPage /> }] }
