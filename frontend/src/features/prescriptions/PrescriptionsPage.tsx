import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { apiClient, ApiError } from '@/services/apiClient'
import { useAuth } from '@/app/authContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { isValidPrescription } from './validation'

type Row = Record<string, unknown>

function DoctorPrescriptionEditor() {
  const client = useQueryClient()
  const [assignmentId, setAssignmentId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [targetKcal, setTargetKcal] = useState('1800')
  const [protein, setProtein] = useState('30')
  const [carb, setCarb] = useState('50')
  const [fat, setFat] = useState('20')
  const mutation = useMutation({
    mutationFn: () => apiClient('/prescriptions', { method: 'POST', body: { assignmentId, start, end, targetKcal: Number(targetKcal), proteinPercent: Number(protein), carbPercent: Number(carb), fatPercent: Number(fat), waterMl: 2000 } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['prescriptions'] }),
  })
  const validMacros = isValidPrescription(Number(targetKcal), Number(protein), Number(carb), Number(fat))
  return <section className="grid gap-5"><header className="portal-banner"><CalendarDays aria-hidden="true" /><div><h1 className="text-2xl font-extrabold">Soạn phiếu chỉ định</h1><p>Phiếu phải dài 7–30 ngày, kcal lớn hơn 0 và P+C+L bằng 100%.</p></div></header><form className="feature-card grid gap-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}><label className="form-field">Mã phân công đang theo dõi<input className="min-h-11 rounded-xl border border-input bg-white px-3" required value={assignmentId} onChange={event => setAssignmentId(event.target.value)} /></label><div className="grid gap-3 sm:grid-cols-2"><label className="form-field">Ngày bắt đầu<input type="date" className="min-h-11 rounded-xl border border-input bg-white px-3" required value={start} onChange={event => setStart(event.target.value)} /></label><label className="form-field">Ngày kết thúc<input type="date" className="min-h-11 rounded-xl border border-input bg-white px-3" required value={end} onChange={event => setEnd(event.target.value)} /></label></div><label className="form-field">Mục tiêu năng lượng (kcal)<input type="number" min="1" className="min-h-11 rounded-xl border border-input bg-white px-3" required value={targetKcal} onChange={event => setTargetKcal(event.target.value)} /></label><div className="grid gap-3 sm:grid-cols-3">{[['Protein (%)', protein, setProtein], ['Carbohydrate (%)', carb, setCarb], ['Lipid (%)', fat, setFat]].map(([label, value, setter]) => <label className="form-field" key={String(label)}>{String(label)}<input type="number" min="0" max="100" className="min-h-11 rounded-xl border border-input bg-white px-3" value={String(value)} onChange={event => (setter as (value: string) => void)(event.target.value)} /></label>)}</div>{!validMacros && <p className="form-error">Tổng Protein + Carbohydrate + Lipid phải bằng 100%.</p>}{mutation.error && <p className="form-error">{(mutation.error as Error).message}</p>}<Button disabled={mutation.isPending || !validMacros}>Tạo phiếu nháp</Button></form><p className="text-sm text-quiet"><ShieldAlert className="mr-1 inline" size={16} />Món `SUSPENDED` bị chặn; món `RESTRICTED` phải có lý do và hướng dẫn bệnh nhân trước khi ban hành.</p></section>
}

export function PrescriptionsPage() {
  const { user } = useAuth()
  const patient = user?.role === 'PATIENT'
  const query = useQuery({ queryKey: ['prescription-calendar'], queryFn: () => apiClient<Row[]>('/prescriptions/my-calendar'), enabled: Boolean(user) && patient })
  if (!patient) return <DoctorPrescriptionEditor />
  if (query.isLoading) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.error) return <ErrorState message={(query.error as Error).message} onRetry={() => void query.refetch()} />
  const rows = query.data ?? []
  return <section className="grid gap-5"><header className="portal-banner"><CalendarDays aria-hidden="true" /><div><h1 className="text-2xl font-extrabold">Thực đơn cá nhân</h1><p>Xem lịch ăn đã được ban hành.</p></div></header><p className="text-sm text-quiet"><ShieldAlert className="mr-1 inline" size={16} />Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>{rows.length === 0 ? <EmptyState message="Chưa có phiếu chỉ định được ban hành." /> : <div className="grid gap-3">{rows.map(row => <article className="feature-card" key={`${String(row.planDate)}-${String(row.dayId)}`}><h2 className="font-bold">{String(row.planDate)}</h2><p className="text-sm text-quiet">{String(row.displayState)} · Mục tiêu {String(row.targetKcal)} kcal · Nước {String(row.waterMl)} ml</p></article>)}</div>}</section>
}
