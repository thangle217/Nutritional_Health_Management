import type { DashboardWidget } from '@/components/dashboardSlots'
import { DoctorLoadWidget, HeadDoctorOverviewWidget } from './DoctorLoadWidget'

export const widgets: DashboardWidget[] = [
  {
    id: 'doctor-tracking-load',
    slot: 'SCR-DOC-01',
    Component: DoctorLoadWidget,
  },
  {
    id: 'head-doctor-overview',
    slot: 'SCR-HD-00',
    Component: HeadDoctorOverviewWidget,
  },
]
