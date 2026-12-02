import { useAuth } from '@/app/authContext'
import { EmptyState } from './ViewState'
import { widgets } from './dashboardSlots'
import type { DashboardSlot } from './dashboardSlots'
import { DOCTOR_CASE_LIMIT, formatVietnamDate } from '@/utils/format'

export function Dashboard({ slot, title }: { slot?: DashboardSlot; title: string }) {
  const { user } = useAuth()
  const entries = widgets.filter(widget => widget.slot === slot)
  return <section>
    <div className="dashboard-heading">
      <p>{formatVietnamDate(new Date())}</p>
      <h1>{title}</h1>
      {user && <p>Xin chào, {user.fullName}.</p>}
    </div>
    {slot === 'SCR-DOC-01' && <p className="mb-4 text-quiet">Tối đa {DOCTOR_CASE_LIMIT} ca theo dõi đang hoạt động trên mỗi bác sĩ.</p>}
    {slot === 'SCR-PAT-01' && <p className="mb-4 text-quiet">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>}
    <div className="dashboard-grid" data-slot={slot}>
      {entries.length === 0 && <EmptyState message="Chưa có dữ liệu tổng quan." />}
      {entries.map(({ id, Component }) => <Component key={id} />)}
    </div>
  </section>
}
