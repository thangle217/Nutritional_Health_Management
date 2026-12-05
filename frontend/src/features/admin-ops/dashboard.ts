import type { DashboardWidget } from '@/components/dashboardSlots'
import { AdminOpsWidget } from './AdminOpsWidget'

export const widgets: DashboardWidget[] = [
  { id: 'pv-thien-admin-ops', slot: 'SCR-ADM-00', Component: AdminOpsWidget },
]
