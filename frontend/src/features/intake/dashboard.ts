import type { DashboardWidget } from '@/components/dashboardSlots'
import { PatientIntakeWidget } from './PatientIntakeWidget'

export const widgets: DashboardWidget[] = [
  {
    id: 'patient-intake-summary',
    slot: 'SCR-PAT-01',
    Component: PatientIntakeWidget,
  },
]
