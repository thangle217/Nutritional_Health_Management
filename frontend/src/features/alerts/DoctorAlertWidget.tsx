import { useQuery } from '@tanstack/react-query'
import { FileBarChart2, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { alertsApi } from './api'

export function DoctorAlertWidget() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['alerts-summary'],
    queryFn: alertsApi.summary,
  })

  return (
    <article className="feature-card grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ShieldAlert size={18} className="text-destructive" /> Cảnh báo &amp; Hiệu chỉnh 48h
        </h2>
        {data && data.overdueSlaCount > 0 && <StatusBadge label={`${data.overdueSlaCount} quá hạn SLA`} tone="danger" />}
      </div>
      {isPending && <p className="text-sm text-quiet">Đang tải tổng quan cảnh báo…</p>}
      {isError && <p className="text-sm text-quiet">Chưa tải được thống kê cảnh báo.</p>}
      {data && (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-[#fce8e8] p-3">
            <p className="text-quiet">Cảnh báo Đỏ mở</p>
            <p className="text-lg font-extrabold text-[#902633]">{data.openRedCount}</p>
          </div>
          <div className="rounded-xl bg-[#fff0d4] p-3">
            <p className="text-quiet">Cảnh báo Vàng mở</p>
            <p className="text-lg font-extrabold text-[#774013]">{data.openYellowCount}</p>
          </div>
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="text-quiet">Đỏ đã tiếp nhận</p>
            <p className="text-lg font-extrabold">{data.acknowledgedRedCount}</p>
          </div>
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="text-quiet">Chờ duyệt sau 48h</p>
            <p className="text-lg font-extrabold">{data.pendingCorrectionCount}</p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild><Link to="/doctor/alerts">Xử lý cảnh báo</Link></Button>
        <Button asChild variant="outline"><Link to="/doctor/corrections">Hiệu chỉnh 48h</Link></Button>
        <Button asChild variant="ghost"><Link to="/doctor/reports"><FileBarChart2 size={16} /> Báo cáo</Link></Button>
      </div>
    </article>
  )
}
