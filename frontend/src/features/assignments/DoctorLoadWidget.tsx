import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { getMyDoctorDashboard } from './api'

export function DoctorLoadWidget() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['my-doctor-dashboard'],
    queryFn: getMyDoctorDashboard,
  })

  const full = data ? data.trackingCount >= data.maxSlots : false
  const percent = data && data.maxSlots > 0
    ? Math.min(100, Math.round((data.trackingCount / data.maxSlots) * 100))
    : 0

  return (
    <article className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-pine uppercase">
            <Users size={16} aria-hidden="true" />
            <span>Tải ca theo dõi (BR-01)</span>
          </div>
          {data && (
            <StatusBadge
              label={full ? 'Đủ 30/30 suất' : `Còn ${data.maxSlots - data.trackingCount} suất`}
              tone={full ? 'warning' : 'success'}
            />
          )}
        </div>

        {isLoading && <p className="text-sm text-quiet">Đang tải số ca đang phụ trách…</p>}
        {isError && <p className="text-sm text-destructive">Không tải được thông tin tải bác sĩ.</p>}

        {data && (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-extrabold text-ink tabular-nums">{data.capacityLabel}</p>
              <span className="text-xs font-medium text-quiet">
                Tạm dừng / Chờ suất: {data.otherAssignedCount}
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-cream-deep"
              role="progressbar"
              aria-valuenow={data.trackingCount}
              aria-valuemin={0}
              aria-valuemax={data.maxSlots}
              aria-label="Tỷ lệ ca theo dõi đang hoạt động"
            >
              <div
                className={`h-full rounded-full transition-all ${full ? 'bg-destructive' : 'bg-pine'}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-quiet">
        Ca đang tạm dừng (PAUSED) hoặc chờ suất không chiếm định mức 30 ca TRACKING.
      </p>
    </article>
  )
}
