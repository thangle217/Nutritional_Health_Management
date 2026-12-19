import { useState } from 'react'
import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import type { HealthArt } from '@/components/shared/HealthIllustration'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { APP_TIME_ZONE } from '@/utils/format'
import { metricsApi } from './api'

const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: APP_TIME_ZONE })
const shortDateTime = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: APP_TIME_ZONE,
})
const pine = '#205e50'
const blue = '#31559a'
const coral = '#a1393f'
const axis = { fontSize: 12, fill: '#304740' }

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
  const weight = data?.weightSeries.map(p => ({ date: shortDateTime.format(new Date(p.measuredAt)), value: p.weightKg, bmi: p.bmi })) ?? []
  const bp = data?.bpSeries.map(p => ({ date: shortDateTime.format(new Date(p.measuredAt)), systolic: p.systolic, diastolic: p.diastolic })) ?? []
  const glucose = data?.glucoseSeries.map(p => ({
    date: shortDateTime.format(new Date(p.measuredAt)),
    value: p.unit === 'MG_DL' ? Number((p.value / 18).toFixed(1)) : p.value,
  })) ?? []
  const nutrition = data?.nutritionSeries.map(p => ({ ...p, date: shortDate.format(new Date(p.date)) })) ?? []

  return (
    <section className="grid gap-5">
      <header className="health-report-hero">
        <h1 className="text-xl font-extrabold leading-tight sm:text-3xl">Biểu đồ tiến độ sức khỏe &amp; dinh dưỡng</h1>
        <HealthIllustration kind="report" />
        <div className="health-report-hero__filters" role="group" aria-label="Khoảng thời gian">
          {[7, 30, 90].map(period => (
            <Button key={period} aria-pressed={period === days} variant={days === period ? 'primary' : 'outline'} onClick={() => setDays(period)}>
              {period} ngày
            </Button>
          ))}
        </div>
      </header>
      {query.isPending ? <LoadingState /> : query.error instanceof ApiError && query.error.response.status === 403 ? <ForbiddenState home="/patient" />
        : query.isError ? <ErrorState message="Chưa tải được biểu đồ tiến độ." onRetry={() => void query.refetch()} /> : (
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartPanel title="Cân nặng (kg) và BMI" art="weight" hasData={weight.length > 0}>
              <LineChart data={weight}>
                <CartesianGrid vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="date" tick={axis} />
                <YAxis yAxisId="weight" unit=" kg" tick={axis} width={54} />
                <YAxis yAxisId="bmi" orientation="right" tick={axis} width={32} />
                <Tooltip />
                <Legend />
                <Line yAxisId="weight" dataKey="value" name="Cân nặng (kg)" stroke={pine} strokeWidth={2} isAnimationActive={false} />
                <Line yAxisId="bmi" dataKey="bmi" name="BMI" stroke={blue} strokeDasharray="4 3" strokeWidth={2} isAnimationActive={false} />
              </LineChart>
            </ChartPanel>
            <ChartPanel title="Huyết áp (mmHg)" art="pressure" hasData={bp.length > 0}>
              <LineChart data={bp}>
                <CartesianGrid vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="date" tick={axis} />
                <YAxis tick={axis} width={38} />
                <Tooltip />
                <Legend />
                <Line dataKey="systolic" name="Tâm thu" stroke={coral} strokeWidth={2} isAnimationActive={false} />
                <Line dataKey="diastolic" name="Tâm trương" stroke={blue} strokeDasharray="4 3" strokeWidth={2} isAnimationActive={false} />
              </LineChart>
            </ChartPanel>
            <ChartPanel title="Đường huyết (mmol/L)" art="glucose" hasData={glucose.length > 0}>
              <LineChart data={glucose}>
                <CartesianGrid vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="date" tick={axis} />
                <YAxis tick={axis} width={38} />
                <Tooltip />
                <Line dataKey="value" name="Đường huyết (mmol/L)" stroke={pine} strokeWidth={2} isAnimationActive={false} />
              </LineChart>
            </ChartPanel>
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
        )}
    </section>
  )
}
