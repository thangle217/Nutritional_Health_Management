import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { apiClient, ApiError } from '@/services/apiClient'
import { useAuth } from '@/app/authContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { StatusBadge } from '@/components/StatusBadge'

type Food = Record<string, unknown>
type Group = { id: string; name: string; active: boolean }
const input = 'min-h-10 rounded-xl border border-input bg-white px-3'
const message = (error: unknown) => error ? (error as Error).message : ''

export function FoodsPage() {
  const { user } = useAuth(); const role = user?.role; const client = useQueryClient()
  const [q, setQ] = useState(''); const [statusFilter, setStatusFilter] = useState(role === 'HEAD_DOCTOR' || role === 'DOCTOR' ? 'IN_REVIEW' : 'PUBLISHED')
  const [groupName, setGroupName] = useState(''); const [foodName, setFoodName] = useState(''); const [selectedGroup, setSelectedGroup] = useState(''); const [note, setNote] = useState('')
  const groups = useQuery({ queryKey: ['food-groups'], queryFn: () => apiClient<Group[]>(role === 'ADMIN' ? '/admin/food-groups' : '/food-groups') })
  const foods = useQuery({ queryKey: ['foods', q, statusFilter], queryFn: () => apiClient<Food[]>(`/foods?status=${statusFilter}${q ? `&q=${encodeURIComponent(q)}` : ''}`) })
  const groupMutation = useMutation({ mutationFn: () => apiClient('/admin/food-groups', { method: 'POST', body: { name: groupName } }), onSuccess: () => { setGroupName(''); void client.invalidateQueries({ queryKey: ['food-groups'] }) } })
  const foodMutation = useMutation({ mutationFn: () => apiClient('/foods', { method: 'POST', body: { foodGroupId: selectedGroup, name: foodName, preparation: '', baseUnit: 'g', baseQuantity: 100, kcal: 0, proteinG: 0, carbG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0, cholesterolMg: 0, glycemicIndex: null } }), onSuccess: () => { setFoodName(''); void client.invalidateQueries({ queryKey: ['foods'] }) } })
  const review = useMutation({ mutationFn: ({ id, result }: { id: string; result: string }) => apiClient(`/head-doctor/food-versions/${id}/review`, { method: 'POST', body: { result, note } }), onSuccess: () => void client.invalidateQueries({ queryKey: ['foods'] }) })
  const changeStatus = useMutation({ mutationFn: ({ id, value }: { id: string; value: string }) => apiClient(`/head-doctor/foods/${id}/status`, { method: 'PATCH', body: { status: value, reason: value === 'RESTRICTED' ? note : null } }), onSuccess: () => void client.invalidateQueries({ queryKey: ['foods'] }) })
  if (foods.isLoading || groups.isLoading) return <LoadingState />
  if (foods.error instanceof ApiError && foods.error.response.status === 403) return <ForbiddenState />
  if (foods.error) return <ErrorState message={message(foods.error)} onRetry={() => void foods.refetch()} />
  const rows = foods.data ?? []; const mutationError = groupMutation.error || foodMutation.error || review.error || changeStatus.error
  return <section className="grid gap-5"><header className="portal-banner"><Search aria-hidden="true" /><div className="grid flex-1 gap-1"><h1 className="text-2xl font-extrabold">Danh mục món ăn</h1><p>Tra cứu và quản trị món theo vai trò.</p></div><input className={input} placeholder="Tìm theo tên món" value={q} onChange={e => setQ(e.target.value)} aria-label="Tìm món ăn" /></header>
    {role !== 'PATIENT' && <label className="form-field">Trạng thái món<select className={input} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="PUBLISHED">PUBLISHED</option><option value="IN_REVIEW">IN_REVIEW</option><option value="REJECTED">REJECTED</option></select></label>}
    {role === 'ADMIN' && <form className="feature-card flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); groupMutation.mutate() }}><label className="form-field flex-1">Nhóm thực phẩm mới<input className={input} required value={groupName} onChange={e => setGroupName(e.target.value)} /></label><Button className="self-end">Thêm nhóm</Button></form>}
    {(role === 'DOCTOR' || role === 'HEAD_DOCTOR') && <form className="feature-card flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); foodMutation.mutate() }}><label className="form-field flex-1">Đề xuất món mới<input className={input} required value={foodName} onChange={e => setFoodName(e.target.value)} /></label><label className="form-field">Nhóm<select className={input} required value={selectedGroup} onChange={e => setSelectedGroup(e.target.value)}><option value="">Chọn nhóm</option>{(groups.data ?? []).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><Button className="self-end">Gửi duyệt</Button></form>}
    {role === 'HEAD_DOCTOR' && <label className="form-field">Ghi chú duyệt / lý do hạn chế<input className={input} value={note} onChange={e => setNote(e.target.value)} /></label>}
    {mutationError && <p className="form-error" role="alert">{message(mutationError)}</p>}<p className="text-sm text-quiet"><ShieldAlert className="mr-1 inline" size={16} />Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>
    {rows.length === 0 ? <EmptyState message="Chưa có món phù hợp." /> : <div className="grid gap-3 md:grid-cols-2">{rows.map(row => <article className="feature-card" key={String(row.id)}><div className="flex items-start justify-between gap-3"><h2 className="font-bold">{String(row.name)}</h2><StatusBadge label={`${String(row.status)} · ${String(row.foodStatus)}`} tone={row.status === 'PUBLISHED' ? 'success' : 'muted'} /></div><p className="mt-3 text-sm text-quiet">{String(row.kcal)} kcal · P {String(row.proteinG)}g · C {String(row.carbG)}g · L {String(row.fatG)}g · Natri {String(row.sodiumMg)} mg</p>{role === 'HEAD_DOCTOR' && <div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => review.mutate({ id: String(row.id), result: 'PUBLISHED' })}>Duyệt công bố</Button><Button variant="outline" onClick={() => review.mutate({ id: String(row.id), result: 'REJECTED' })}>Từ chối</Button>{['AVAILABLE', 'RESTRICTED', 'SUSPENDED'].map(value => <Button variant="ghost" key={value} onClick={() => changeStatus.mutate({ id: String(row.foodId), value })}>{value}</Button>)}</div>}</article>)}</div>}
  </section>
}
