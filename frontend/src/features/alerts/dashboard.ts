import type { DashboardWidget } from '@/components/dashboardSlots'
import { DoctorAlertWidget } from './DoctorAlertWidget'

export const widgets: DashboardWidget[] = [
  { id: 'pv-thien-doctor-alerts', slot: 'SCR-DOC-01', Component: DoctorAlertWidget },
  { id: 'pv-thien-head-doctor-alerts', slot: 'SCR-HD-00', Component: DoctorAlertWidget },
]
