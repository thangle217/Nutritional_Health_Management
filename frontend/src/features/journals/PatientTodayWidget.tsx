import { useQuery } from '@tanstack/react-query'
import { Activity, Droplets, LineChart, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { journalApi } from './api'

export function PatientTodayWidget() {
  const { user } = useAuth()
  const isFull = user?.portalAccess === 'FULL'
  const { data, isPending, isError } = useQuery({
    queryKey: ['journal-today-summary'],
    queryFn: journalApi.getTodaySummary,
    enabled: isFull,
  })

  return (
    <article className="feature-card grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Utensils size={18} className="text-pine" /> Hôm nay của bạn
        </h2>
        {isFull && data && (
          <StatusBadge
            label={data.calorieState === 'YELLOW' ? 'Lệch > 15% Calo' : data.journalState === 'SUBMITTED' ? 'Đã gửi' : 'Đang ghi'}
            tone={data.calorieState === 'YELLOW' ? 'warning' : data.journalState === 'SUBMITTED' ? 'success' : 'info'}
          />
        )}
      </div>
      {!isFull ? (
        <>
          <p className="text-sm text-quiet">
            Hoàn tất hồ sơ tiếp nhận và chờ Trưởng khoa phân công bác sĩ để mở khóa ghi nhật ký, sinh hiệu và biểu đồ tiến độ.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild variant="outline"><Link to="/patient/intake">Xem yêu cầu tiếp nhận</Link></Button>
          </div>
        </>
      ) : (
        <>
          {isPending && <p className="text-sm text-quiet">Đang tải tổng quan hôm nay…</p>}
          {isError && <p className="text-sm text-quiet">Chưa có dữ liệu nhật ký hôm nay.</p>}
          {data && (
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-accent/60 p-3">
                <p className="text-quiet">Năng lượng</p>
                <p className="text-lg font-extrabold">{data.totalKcal ?? 0} kcal</p>
              </div>
              <div className="rounded-xl bg-accent/60 p-3">
                <p className="flex items-center gap-1 text-quiet"><Droplets size={14} /> Nước</p>
                <p className="text-lg font-extrabold">{data.totalWaterMl} ml</p>
              </div>
              <div className="rounded-xl bg-accent/60 p-3">
                <p className="text-quiet">Tiến độ bữa ăn</p>
                <p className="text-lg font-extrabold">{data.recordedMealsCount}/{data.totalMealSlots} bữa</p>
              </div>
              <div className="rounded-xl bg-accent/60 p-3">
                <p className="flex items-center gap-1 text-quiet"><Activity size={14} /> Chỉ số bắt buộc</p>
                <p className="text-lg font-extrabold">{data.requiredVitalsCount} mục</p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild><Link to="/patient/journal">Ghi nhật ký</Link></Button>
            <Button asChild variant="outline"><Link to="/patient/metrics">Chỉ số</Link></Button>
            <Button asChild variant="ghost"><Link to="/patient/progress"><LineChart size={16} /> Tiến độ</Link></Button>
          </div>
        </>
      )}
    </article>
  )
}
