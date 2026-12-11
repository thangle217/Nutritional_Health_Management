import type { DashboardWidget } from '@/components/dashboardSlots'
import { InboxLink } from './Inbox'

export const widgets: DashboardWidget[] = [
  { id: 'patient-notifications', slot: 'SCR-PAT-01', Component: InboxLink },
  { id: 'doctor-notifications', slot: 'SCR-DOC-01', Component: InboxLink },
  { id: 'admin-notifications', slot: 'SCR-ADM-00', Component: InboxLink },
]
