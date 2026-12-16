import { useQuery } from '@tanstack/react-query'
import { FileBarChart2, Settings, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { adminOpsApi } from './api'

export function AdminOpsWidget() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin-ops-summary'],
    queryFn: adminOpsApi.summary,
  })

  return (
    <article className="feature-card grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Settings size={18} className="text-pine" /> Vận hành &amp; Kiểm toán
        </h2>
        {data && data.failedOperationsLast24h > 0 && (
          <StatusBadge label={`${data.failedOperationsLast24h} tác vụ lỗi`} tone="danger" />
        )}
      </div>
      {isPending && <p className="text-sm text-quiet">Đang tải thống kê vận hành…</p>}
      {isError && <p className="text-sm text-quiet">Chưa tải được thống kê vận hành.</p>}
      {data && (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="text-quiet">Tham số cấu hình</p>
            <p className="text-lg font-extrabold">{data.settingsCount}</p>
          </div>
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="text-quiet">Tác vụ 24h qua</p>
            <p className="text-lg font-extrabold">{data.operationsLast24h}</p>
          </div>
          <div className="rounded-xl bg-accent/60 p-3 col-span-2">
            <p className="text-quiet">Sự kiện kiểm toán 24h qua</p>
            <p className="text-lg font-extrabold">{data.auditEventsLast24h}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild><Link to="/admin/settings">Tham số &amp; Tác vụ</Link></Button>
        <Button asChild variant="outline"><Link to="/admin/audit-logs"><ShieldCheck size={16} /> Nhật ký kiểm toán</Link></Button>
        <Button asChild variant="ghost"><Link to="/admin/reports"><FileBarChart2 size={16} /> Báo cáo vận hành</Link></Button>
      </div>
    </article>
  )
}
