import type { DashboardWidget } from '@/components/dashboardSlots'
import { DoctorAlertWidget } from './DoctorAlertWidget'

export const widgets: DashboardWidget[] = [
  { id: 'pv-thien-doctor-alerts', slot: 'SCR-DOC-01', Component: DoctorAlertWidget },
]
