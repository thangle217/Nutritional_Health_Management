import type { DashboardWidget } from '@/components/dashboardSlots'
import { DoctorLoadWidget } from './DoctorLoadWidget'

export const widgets: DashboardWidget[] = [
  {
    id: 'doctor-tracking-load',
    slot: 'SCR-DOC-01',
    Component: DoctorLoadWidget,
  },
]
