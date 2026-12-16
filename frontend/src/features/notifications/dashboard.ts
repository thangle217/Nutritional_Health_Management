import type { DashboardWidget } from '@/components/dashboardSlots'
import { InboxWidget } from './Inbox'

export const widgets: DashboardWidget[] = [
  { id: 'patient-notifications', slot: 'SCR-PAT-01', Component: InboxWidget },
  { id: 'doctor-notifications', slot: 'SCR-DOC-01', Component: InboxWidget },
  { id: 'head-doctor-notifications', slot: 'SCR-HD-00', Component: InboxWidget },
  { id: 'admin-notifications', slot: 'SCR-ADM-00', Component: InboxWidget },
]
