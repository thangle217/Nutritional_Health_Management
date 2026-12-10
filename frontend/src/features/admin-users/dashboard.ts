import type { DashboardWidget } from '@/components/dashboardSlots'
import { AdminUsersWidget } from './AdminUsersWidget'

export const widgets: DashboardWidget[] = [
  { id: 'admin-users-overview', slot: 'SCR-ADM-00', Component: AdminUsersWidget },
]
