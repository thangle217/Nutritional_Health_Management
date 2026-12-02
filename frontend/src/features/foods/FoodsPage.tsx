import { useQuery } from '@tanstack/react-query'
import { Search, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { apiClient, ApiError } from '@/services/apiClient'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { StatusBadge } from '@/components/StatusBadge'

export function FoodsPage() {
  const [q, setQ] = useState('')
  const foods = useQuery({ queryKey: ['foods', q], queryFn: () => apiClient<Array<Record<string, unknown>>>(`/foods${q ? `?q=${encodeURIComponent(q)}` : ''}`) })
  if (foods.isLoading) return <LoadingState />
  if (foods.error instanceof ApiError && foods.error.response.status === 403) return <ForbiddenState />
  if (foods.error) return <ErrorState message={(foods.error as Error).message} onRetry={() => void foods.refetch()} />
  const rows = foods.data ?? []
  return <section className="grid gap-5">
    <header className="portal-banner"><Search aria-hidden="true" /><div className="grid flex-1 gap-1"><h1 className="text-2xl font-extrabold">Danh mục món ăn</h1><p>Tra cứu món đã được Trưởng khoa công bố.</p></div><input className="min-h-11 rounded-xl border border-input bg-white px-3" placeholder="Tìm theo tên món" value={q} onChange={e => setQ(e.target.value)} aria-label="Tìm món ăn" /></header>
    <p className="text-sm text-quiet"><ShieldAlert className="mr-1 inline" size={16} />Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>
    {rows.length === 0 ? <EmptyState message="Chưa có món phù hợp." /> : <div className="grid gap-3 md:grid-cols-2">{rows.map(row => <article className="feature-card" key={String(row.id)}><div className="flex items-start justify-between gap-3"><h2 className="font-bold">{String(row.name)}</h2><StatusBadge label={String(row.status)} tone={row.status === 'PUBLISHED' ? 'success' : 'muted'} /></div><p className="mt-3 text-sm text-quiet">{String(row.kcal)} kcal · P {String(row.protein_g)}g · C {String(row.carb_g)}g · L {String(row.fat_g)}g</p><p className="mt-1 text-xs text-quiet">Natri: {String(row.sodium_mg)} mg</p></article>)}</div>}
  </section>
}
