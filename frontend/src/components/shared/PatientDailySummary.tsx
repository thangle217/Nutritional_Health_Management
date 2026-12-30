import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { journalApi } from '@/features/journals/api'
import { HealthIllustration } from './HealthIllustration'
import { StatusBadge } from './StatusBadge'
import './patient-daily-summary.css'

const amount = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function PatientDailySummary() {
  const query = useQuery({ queryKey: ['journal-today-summary'], queryFn: journalApi.getTodaySummary })
  const data = query.data
  const mealProgress = data && Math.min(data.recordedMealsCount, data.totalMealSlots)
  const energyTarget = data?.targetKcal

  return (
    <section className="nc-patient-summary" aria-labelledby="patient-summary-title" aria-busy={query.isPending}>
      <header className="nc-patient-summary__heading">
        <HealthIllustration kind="meal" />
        <h2 id="patient-summary-title">Hôm nay đã ghi</h2>
      </header>
      {query.isPending && <p role="status">Đang tải nhật ký…</p>}
      {query.isError && (
        <div role="alert">
          <p>Chưa tải được nhật ký hôm nay.</p>
          <button className="text-link min-h-11" type="button" onClick={() => void query.refetch()}>Thử lại</button>
        </div>
      )}
      {data && !query.isError && (
        <>
          <div className="nc-patient-summary__meals">
            <p><strong>{data.recordedMealsCount}</strong><span> / {data.totalMealSlots} bữa ăn</span></p>
            {data.totalMealSlots > 0 && (
              <progress value={mealProgress} max={data.totalMealSlots} aria-label="Số bữa đã ghi" />
            )}
          </div>
          <dl className="nc-patient-summary__measures">
            <div className="nc-patient-summary__measure nc-patient-summary__measure--energy">
              <HealthIllustration kind="energy" />
              <dt>Năng lượng</dt>
              <dd>{data.totalKcal == null
                ? <span className="nc-patient-summary__empty">Chưa ghi</span>
                : <><strong>{amount.format(data.totalKcal)}</strong> kcal</>}
              </dd>
              {energyTarget != null && <dd className="nc-patient-summary__goal">Mục tiêu {amount.format(energyTarget)} kcal</dd>}
            </div>
            <div className="nc-patient-summary__measure nc-patient-summary__measure--water">
              <HealthIllustration kind="water" />
              <dt>Nước uống</dt>
              <dd><strong>{amount.format(data.totalWaterMl)}</strong> ml</dd>
            </div>
          </dl>
          {data.journalState === 'SUBMITTED' && <StatusBadge label="Đã gửi nhật ký" tone="success" />}
          {data.requiredVitalsCount > 0 && (
            <Link className="nc-patient-summary__vitals" to="/patient/metrics">
              <span>Ghi {data.requiredVitalsCount} chỉ số được yêu cầu</span><ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          {data.calorieState === 'YELLOW' && (
            <div>
              <StatusBadge label="Năng lượng lệch mục tiêu trên 15%" tone="warning" />
              <p className="mt-1 text-xs text-quiet">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
