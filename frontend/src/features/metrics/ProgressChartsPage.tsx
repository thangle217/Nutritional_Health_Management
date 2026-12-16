import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { metricsApi } from './api'

function shortDate(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (m) return `${m[3]}/${m[2]}`
  const dt = new Date(iso)
  const dd = String(dt.getDate()).padStart(2, '0')
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}`
}

function shortDateTime(iso: string) {
  const dt = new Date(iso)
  const dd = String(dt.getDate()).padStart(2, '0')
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const hh = String(dt.getHours()).padStart(2, '0')
  const mi = String(dt.getMinutes()).padStart(2, '0')
  return `${hh}:${mi} ${dd}/${mm}`
}

export function ProgressChartsPage() {
  const [days, setDays] = useState(30)
  const query = useQuery({
    queryKey: ['patient-progress', days],
    queryFn: () => metricsApi.myProgress(days),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/patient" />
  if (query.isError) return <ErrorState message="Chưa tải được biểu đồ tiến độ." onRetry={() => void query.refetch()} />

  const data = query.data
  const weightData = data.weightSeries.map(p => ({ date: shortDateTime(p.measuredAt), weightKg: p.weightKg, bmi: p.bmi }))
  const bpData = data.bpSeries.map(p => ({ date: shortDateTime(p.measuredAt), systolic: p.systolic, diastolic: p.diastolic }))
  const glucoseData = data.glucoseSeries.map(p => ({ date: shortDateTime(p.measuredAt), value: p.value }))
  const nutritionData = data.nutritionSeries.map(p => ({
    date: shortDate(p.date),
    actualKcal: p.actualKcal ?? 0,
    targetKcal: p.targetKcal ?? 0,
    waterMl: p.waterMl,
  }))

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-5">
        <div>
          <h1 className="text-2xl font-extrabold">Biểu đồ tiến độ sức khỏe &amp; dinh dưỡng</h1>
          <p className="mt-1 text-sm text-quiet">{data.disclaimer}</p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map(d => (
            <Button key={d} variant={days === d ? 'primary' : 'outline'} onClick={() => setDays(d)}>
              {d} ngày
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-line bg-paper p-5">
          <h2 className="mb-3 text-lg font-bold">1. Cân nặng (kg) &amp; BMI</h2>
          {weightData.length === 0 ? <EmptyState message="Chưa có dữ liệu cân nặng." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="weightKg" name="Cân nặng (kg)" stroke="#1e5f54" strokeWidth={2} />
                  <Line type="monotone" dataKey="bmi" name="BMI" stroke="#254973" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-line bg-paper p-5">
          <h2 className="mb-3 text-lg font-bold">2. Huyết áp (mmHg)</h2>
          {bpData.length === 0 ? <EmptyState message="Chưa có dữ liệu huyết áp." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bpData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="systolic" name="Tâm thu" stroke="#a32635" strokeWidth={2} />
                  <Line type="monotone" dataKey="diastolic" name="Tâm trương" stroke="#1e5f54" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-line bg-paper p-5">
          <h2 className="mb-3 text-lg font-bold">3. Đường huyết</h2>
          {glucoseData.length === 0 ? <EmptyState message="Chưa có dữ liệu đường huyết." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={glucoseData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="value" name="Đường huyết" stroke="#774013" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-line bg-paper p-5">
          <h2 className="mb-3 text-lg font-bold">4. Năng lượng (kcal) &amp; Nước (ml)</h2>
          {nutritionData.length === 0 ? <EmptyState message="Chưa có dữ liệu dinh dưỡng." /> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={nutritionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis yAxisId="left" domain={[0, (max: number) => Math.max(500, Math.ceil(max * 1.15))]} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, (max: number) => Math.max(500, Math.ceil(max * 1.15))]} />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="actualKcal" name="Calo thực tế (kcal)" fill="#1e5f54" />
                  <Bar yAxisId="left" dataKey="targetKcal" name="Calo mục tiêu (kcal)" fill="#a8b9af" />
                  <Bar yAxisId="right" dataKey="waterMl" name="Nước uống (ml)" fill="#38bdf8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </div>
    </section>
  )
}
