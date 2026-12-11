import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Check } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { Button } from '@/components/ui/button'
import { formatVietnamDateTime } from '@/features/intake/status'
import { roleHome } from '@/routes/rolePaths'
import { apiClient, ApiError } from '@/services/apiClient'

interface Notice { id: string; kind: string; createdAt: string; readAt: string | null }
const labels: Record<string, string> = {
  MESSAGE: 'Bạn có tin nhắn mới', TRANSFER: 'Cảnh báo được bàn giao cho bạn',
  ALERT: 'Có cảnh báo cần xem', APPOINTMENT: 'Có cập nhật về lịch hẹn',
  SAFETY_REVIEW: 'Có yêu cầu rà soát an toàn thực phẩm', JOURNAL_SUBMITTED: 'Đã gửi nhật ký ngày',
  JOURNAL_NOT_SUBMITTED: 'Nhật ký ngày chưa được gửi', MISSED_DATA_REMINDER: 'Nhắc cập nhật dữ liệu',
  AUTO_SUSPENDED: 'Ca theo dõi đã tạm ngừng', PRESCRIPTION_DUE: 'Phiếu chỉ định sắp hết hạn',
}

export function InboxLink() {
  const { user } = useAuth()
  if (!user) return null
  return <Link className="button button-outline" to={roleHome[user.role] + '/notifications'}>
    <Bell size={17} aria-hidden="true" /> Hộp thông báo
  </Link>
}

export function Inbox() {
  const { user } = useAuth()
  const [page, setPage] = useState(0)
  const client = useQueryClient()
  const key = ['notifications', user?.userId]
  const query = useQuery({
    queryKey: [...key, page], enabled: !!user, refetchInterval: 15000,
    queryFn: () => apiClient<{ content: Notice[]; hasNext: boolean }>('/notifications?page=' + page),
  })
  const mark = useMutation({
    mutationFn: (id: string) => apiClient('/notifications/' + id + '/read', { method: 'PATCH' }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  const error = query.error ?? mark.error
  if (error instanceof ApiError && error.response.status === 403) return <ForbiddenState home={user && roleHome[user.role] || '/'} />
  return <section className="space-y-4 rounded-3xl border border-line bg-paper p-6">
    <h1 className="flex items-center gap-2 text-2xl font-bold text-ink"><Bell aria-hidden="true" /> Hộp thông báo</h1>
    {query.isLoading && <LoadingState />}
    {error && <ErrorState message={error.message} onRetry={() => { mark.reset(); void query.refetch() }} />}
    {query.data?.content.length === 0 && <EmptyState message="Bạn chưa có thông báo." />}
    <ul className="divide-y divide-line">{query.data?.content.map(n => <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div><p className="font-semibold">{labels[n.kind] ?? 'Thông báo mới'}</p>
        <time className="text-sm text-quiet" dateTime={n.createdAt}>{formatVietnamDateTime(n.createdAt)}</time></div>
      {n.readAt ? <span className="flex items-center gap-1 text-sm text-quiet"><Check size={15} /> Đã đọc</span>
        : <Button type="button" variant="outline" disabled={mark.isPending} onClick={() => mark.mutate(n.id)}>Đánh dấu đã đọc</Button>}
    </li>)}</ul>
    {(page > 0 || query.data?.hasNext) && <nav className="flex gap-2" aria-label="Trang thông báo">
      <Button type="button" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Trang trước</Button>
      <Button type="button" variant="outline" disabled={!query.data?.hasNext} onClick={() => setPage(page + 1)}>Trang sau</Button>
    </nav>}
  </section>
}
