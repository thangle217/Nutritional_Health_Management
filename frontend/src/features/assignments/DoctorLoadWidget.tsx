import { useQuery } from '@tanstack/react-query'
import { ClipboardCheck, UserCheck, Users } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { getAssignmentCandidates, getDoctorsLoad, getMyDoctorDashboard } from './api'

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
        Ca đang tạm dừng hoặc chờ suất không chiếm định mức 30 ca đang theo dõi.
      </p>
    </article>
  )
}

export function HeadDoctorOverviewWidget() {
  const loadsQuery = useQuery({ queryKey: ['doctors-load'], queryFn: getDoctorsLoad })
  const candidatesQuery = useQuery({ queryKey: ['assignment-candidates'], queryFn: getAssignmentCandidates })

  const doctors = loadsQuery.data ?? []
  const totalTracking = doctors.reduce((sum, d) => sum + d.trackingCount, 0)
  const candidatesCount = candidatesQuery.data?.length ?? 0

  return (
    <article className="feature-card flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <UserCheck size={18} className="text-pine" aria-hidden="true" />
            Điều phối tiếp nhận &amp; Phân công
          </h2>
          {candidatesCount > 0 && <StatusBadge label={`${candidatesCount} chờ phân công`} tone="warning" />}
        </div>

        {(loadsQuery.isLoading || candidatesQuery.isLoading) && (
          <p className="text-sm text-quiet">Đang tải số liệu phân công toàn khoa…</p>
        )}

        {loadsQuery.data && (
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-accent/60 p-3">
              <p className="text-xs font-semibold text-quiet">Bác sĩ / Trưởng khoa</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{doctors.length}</p>
            </div>
            <div className="rounded-xl bg-accent/60 p-3">
              <p className="text-xs font-semibold text-quiet">Ca đang theo dõi</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{totalTracking}</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link to="/head-doctor/intake-queue">
            <ClipboardCheck size={16} aria-hidden="true" /> Hàng đợi tiếp nhận
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/head-doctor/assignments">
            <UserCheck size={16} aria-hidden="true" /> Phân công bác sĩ
          </Link>
        </Button>
      </div>
    </article>
  )
}
