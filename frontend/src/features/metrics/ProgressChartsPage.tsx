import { useState } from 'react'
import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import type { HealthArt } from '@/components/shared/HealthIllustration'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { APP_TIME_ZONE } from '@/utils/format'
import { metricsApi } from './api'
import { ProgressVitalCard } from './ProgressVitalCard'
import type { TrendPoint } from './ProgressVitalCard'
import './progress-page.css'

const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: APP_TIME_ZONE })
const pine = '#205e50'
const blue = '#31559a'
const axis = { fontSize: 12, fill: '#304740' }

function chronological(points: TrendPoint[] = []) {
  return points.sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
}

function ChartPanel({ title, art, hasData, children }: { title: string; art: HealthArt; hasData: boolean; children: ReactElement }) {
  return (
    <article className="health-chart">
      <header className="health-chart__heading">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <HealthIllustration kind={art} />
      </header>
      <div className="health-chart__body">
        {hasData
          ? <div className="h-64"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
          : <EmptyState message="Chưa có dữ liệu trong khoảng thời gian này." />}
      </div>
    </article>
  )
}

export function ProgressChartsPage() {
  const [days, setDays] = useState(30)
  const query = useQuery({
    queryKey: ['patient-progress', days],
    queryFn: () => metricsApi.myProgress(days),
  })
  const data = query.data
  const weight = chronological(data?.weightSeries.map(p => ({ at: p.measuredAt, value: p.weightKg, other: p.bmi })))
  const bp = chronological(data?.bpSeries.map(p => ({ at: p.measuredAt, value: p.systolic, other: p.diastolic, context: p.contextCode })))
  const glucose = chronological(data?.glucoseSeries.map(p => ({
    at: p.measuredAt, value: p.unit === 'MG_DL' ? Number((p.value / 18).toFixed(1)) : p.value, context: p.contextCode,
  })))
  const nutrition = data?.nutritionSeries.map(p => ({ ...p, date: shortDate.format(new Date(p.date)) })) ?? []

  return (
    <section className="progress-page">
      <header className="progress-page__header">
        <div>
          <h1>Biểu đồ tiến độ sức khỏe &amp; dinh dưỡng</h1>
          <p>Chọn một kỳ để đối chiếu số đo, năng lượng và lượng nước đã ghi.</p>
        </div>
        <HealthIllustration kind="report" />
        <div className="progress-page__period nc-care-period" role="group" aria-label="Khoảng thời gian">
          {[7, 30, 90].map(period => (
            <Button key={period} aria-pressed={period === days} variant={days === period ? 'primary' : 'outline'} onClick={() => setDays(period)}>
              {period} ngày
            </Button>
          ))}
        </div>
      </header>
      {query.isPending ? <LoadingState /> : query.error instanceof ApiError && query.error.response.status === 403 ? <ForbiddenState home="/patient" />
        : query.isError ? <ErrorState message="Chưa tải được biểu đồ tiến độ." onRetry={() => void query.refetch()} /> : (
          <div className="progress-page__sections">
            <section className="progress-subsection" aria-labelledby="progress-vitals-title">
              <h2 id="progress-vitals-title">Chỉ số sức khỏe</h2>
              <div className="progress-vitals-board" key={days}>
              <ProgressVitalCard kind="weight" points={weight} />
              <ProgressVitalCard kind="pressure" points={bp} />
              <ProgressVitalCard kind="glucose" points={glucose} />
              </div>
            </section>
            <section className="progress-subsection" aria-labelledby="progress-nutrition-title">
              <h2 id="progress-nutrition-title">Ăn uống theo ngày</h2>
              <div className="progress-nutrition-board">
              <ChartPanel title="Năng lượng (kcal)" art="energy" hasData={nutrition.some(row => row.actualKcal != null || row.targetKcal != null)}>
                <BarChart data={nutrition}>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" />
                  <XAxis dataKey="date" tick={axis} />
                  <YAxis tick={axis} width={48} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="actualKcal" name="Đã ghi" fill={pine} isAnimationActive={false} />
                  <Bar dataKey="targetKcal" name="Mục tiêu" fill="#a37326" isAnimationActive={false} />
                </BarChart>
              </ChartPanel>
              <ChartPanel title="Nước uống (ml)" art="water" hasData={nutrition.some(row => row.waterMl > 0)}>
                <BarChart data={nutrition}>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" />
                  <XAxis dataKey="date" tick={axis} />
                  <YAxis tick={axis} width={48} />
                  <Tooltip />
                  <Bar dataKey="waterMl" name="Nước uống (ml)" fill={blue} isAnimationActive={false} />
                </BarChart>
              </ChartPanel>
              </div>
            </section>
          </div>
        )}
    </section>
  )
}
