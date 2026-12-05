import type { DashboardWidget } from '@/components/dashboardSlots'
import { PatientTodayWidget } from './PatientTodayWidget'

export const widgets: DashboardWidget[] = [
  { id: 'pv-thien-patient-today', slot: 'SCR-PAT-01', Component: PatientTodayWidget },
]
