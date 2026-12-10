import type { FeatureRoutes } from '@/routes/featureRoutes'
import { DoctorAppointmentsPage } from './DoctorAppointmentsPage'
import { HeadDoctorAppointmentsPage } from './HeadDoctorAppointmentsPage'
import { PatientAppointmentsPage } from './PatientAppointmentsPage'

export const routes: FeatureRoutes = {
  PATIENT: [{ path: 'appointments', element: <PatientAppointmentsPage /> }],
  DOCTOR: [{ path: 'appointments', element: <DoctorAppointmentsPage /> }],
  HEAD_DOCTOR: [{ path: 'appointments', element: <HeadDoctorAppointmentsPage /> }],
}
