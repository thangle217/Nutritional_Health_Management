import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { apiClient, ApiError } from '@/services/apiClient'
import { useAuth } from '@/app/authContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { StatusBadge } from '@/components/StatusBadge'

type Row = Record<string, unknown>

export function DeclarationsPage() {
  const { user } = useAuth()
  const client = useQueryClient()
  const patient = user?.role === 'PATIENT'
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState('ALLERGY')
  const [severity, setSeverity] = useState('UNKNOWN')
  const query = useQuery({ queryKey: ['declarations', user?.role], queryFn: () => apiClient<Row[]>(patient ? '/patients/me/declarations' : '/declarations'), enabled: Boolean(user) })
  const safety = useQuery({ queryKey: ['food-safety-reviews'], queryFn: () => apiClient<Row[]>('/food-safety-reviews'), enabled: Boolean(user) && !patient })
  const create = useMutation({ mutationFn: () => apiClient('/patients/me/declarations', { method: 'POST', body: { kind, description, severity: kind === 'ALLERGY' ? severity : null } }), onSuccess: () => { setDescription(''); void client.invalidateQueries({ queryKey: ['declarations'] }) } })
  const review = useMutation({ mutationFn: ({ id, result }: { id: string; result: string }) => apiClient(`/declarations/${id}/reviews`, { method: 'POST', body: { result } }), onSuccess: () => void client.invalidateQueries({ queryKey: ['declarations'] }) })
  const resolve = useMutation({ mutationFn: (id: string) => apiClient(`/food-safety-reviews/${id}/resolve`, { method: 'POST', body: { resolution: 'Đã rà soát và xử lý theo chỉ định.' } }), onSuccess: () => void client.invalidateQueries({ queryKey: ['food-safety-reviews'] }) })
  if (query.isLoading) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.error) return <ErrorState message={(query.error as Error).message} onRetry={() => void query.refetch()} />
  const rows = query.data ?? []
  return <section className="grid gap-5"><header className="portal-banner"><div><h1 className="text-2xl font-extrabold">Bệnh lý và dị ứng</h1><p>{patient ? 'Khai báo để bác sĩ phụ trách xem xét.' : 'Các khai báo của ca đang được bạn phụ trách.'}</p></div></header>
    {patient && <form className="feature-card grid gap-3" onSubmit={event => { event.preventDefault(); create.mutate() }}><label className="form-field">Loại<select className="min-h-11 rounded-xl border border-input bg-white px-3" value={kind} onChange={event => setKind(event.target.value)}><option value="ALLERGY">Dị ứng</option><option value="CONDITION">Bệnh lý</option></select></label>{kind === 'ALLERGY' && <label className="form-field">Mức độ<select className="min-h-11 rounded-xl border border-input bg-white px-3" value={severity} onChange={event => setSeverity(event.target.value)}><option>UNKNOWN</option><option>NON_CRITICAL</option><option>CRITICAL</option></select></label>}<label className="form-field">Mô tả<textarea className="min-h-24 rounded-xl border border-input bg-white p-3" required value={description} onChange={event => setDescription(event.target.value)} /></label>{create.error && <p className="form-error">{(create.error as Error).message}</p>}<Button disabled={create.isPending}>Gửi khai báo</Button></form>}
    {rows.length === 0 ? <EmptyState message="Chưa có khai báo phù hợp." /> : <div className="grid gap-3">{rows.map(item => <article className="feature-card flex flex-wrap items-center justify-between gap-3" key={String(item.id)}><div><h2 className="font-bold">{String(item.kind)}</h2><p className="text-sm text-quiet">{String(item.patientDescription ?? '')}</p></div><div className="flex items-center gap-2"><StatusBadge label={String(item.status)} tone={item.status === 'CONFIRMED' ? 'success' : item.status === 'DECLINED' ? 'danger' : 'warning'} />{!patient && item.status !== 'CONFIRMED' && <><Button variant="outline" onClick={() => review.mutate({ id: String(item.id), result: 'CONFIRMED' })}>Xác nhận</Button><Button variant="ghost" onClick={() => review.mutate({ id: String(item.id), result: 'NEEDS_INFORMATION' })}>Cần bổ sung</Button></>}</div></article>)}</div>}
    {!patient && <section className="grid gap-3"><h2 className="text-xl font-extrabold">Rà soát an toàn thực đơn</h2>{safety.error ? <ErrorState message={(safety.error as Error).message} onRetry={() => void safety.refetch()} /> : (safety.data ?? []).length === 0 ? <EmptyState message="Không có xung đột món ăn đang mở." /> : safety.data?.map(item => <article className="feature-card flex items-center justify-between gap-3" key={String(item.id)}><div><strong>Ngày {String(item.planDate)}</strong><p className="text-sm text-quiet">Trạng thái: {String(item.state)}</p></div><Button onClick={() => resolve.mutate(String(item.id))}>Đóng rà soát</Button></article>)}</section>}
  </section>
}
