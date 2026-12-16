import { useQuery } from '@tanstack/react-query'
import { FileBarChart2, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { alertsApi } from './api'

export function DoctorAlertWidget() {
  const { user } = useAuth()
  const isHeadDoctor = user?.role === 'HEAD_DOCTOR'
  const base = isHeadDoctor ? '/head-doctor' : '/doctor'

  const { data, isPending, isError } = useQuery({
    queryKey: ['alerts-summary'],
    queryFn: alertsApi.summary,
  })

  return (
    <article className="feature-card grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <ShieldAlert size={18} className="text-destructive" />
          {isHeadDoctor ? 'Cảnh báo toàn khoa' : 'Cảnh báo & Hiệu chỉnh 48h'}
        </h2>
        {data && data.overdueSlaCount > 0 && <StatusBadge label={`${data.overdueSlaCount} quá hạn SLA`} tone="danger" />}
      </div>
      {isPending && <p className="text-sm text-quiet">Đang tải tổng quan cảnh báo…</p>}
      {isError && <p className="text-sm text-quiet">Chưa tải được thống kê cảnh báo.</p>}
      {data && (
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl border border-[#fca5a5] bg-[#fee2e2] p-3">
              <p className="text-quiet">Cảnh báo Đỏ mở</p>
              <p className="text-lg font-extrabold text-[#991b1b]">{data.openRedCount}</p>
            </div>
            <div className="rounded-xl border border-[#fcd34d] bg-[#fef3c7] p-3">
              <p className="text-quiet">Cảnh báo Vàng mở</p>
              <p className="text-lg font-extrabold text-[#92400e]">{data.openYellowCount}</p>
            </div>
            <div className="rounded-xl bg-accent/60 p-3">
              <p className="text-quiet">Đỏ đã tiếp nhận</p>
              <p className="text-lg font-extrabold text-ink">{data.acknowledgedRedCount}</p>
            </div>
            <div className="rounded-xl bg-accent/60 p-3">
              <p className="text-quiet">Chờ duyệt sau 48h</p>
              <p className="text-lg font-extrabold text-ink">{data.pendingCorrectionCount}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild><Link to={`${base}/alerts`}>Xử lý cảnh báo</Link></Button>
        {isHeadDoctor ? (
          <Button asChild variant="outline"><Link to="/head-doctor/thresholds"><SlidersHorizontal size={16} /> Ngưỡng chỉ số</Link></Button>
        ) : (
          <Button asChild variant="outline"><Link to="/doctor/corrections">Hiệu chỉnh 48h</Link></Button>
        )}
        <Button asChild variant="ghost"><Link to={`${base}/reports`}><FileBarChart2 size={16} /> Báo cáo</Link></Button>
      </div>
    </article>
  )
}
