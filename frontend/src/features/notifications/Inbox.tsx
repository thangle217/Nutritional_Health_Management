import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bell, Check } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { Button } from '@/components/ui/button'
import { formatVietnamDateTime } from '@/features/intake/status'
import { roleHome } from '@/routes/rolePaths'
import { apiClient, ApiError } from '@/services/apiClient'
import { resolveNotificationTarget } from './navigation'

interface Notice { id: string; kind: string; createdAt: string; readAt: string | null }
const labels: Record<string, string> = {
  MESSAGE: 'Bạn có tin nhắn mới', TRANSFER: 'Cảnh báo được bàn giao cho bạn',
  ALERT: 'Có cảnh báo cần xem', APPOINTMENT: 'Có cập nhật về lịch hẹn',
  SAFETY_REVIEW: 'Có yêu cầu rà soát an toàn thực phẩm', JOURNAL_SUBMITTED: 'Đã gửi nhật ký ngày',
  JOURNAL_NOT_SUBMITTED: 'Nhật ký ngày chưa được gửi', MISSED_DATA_REMINDER: 'Nhắc cập nhật dữ liệu',
  AUTO_SUSPENDED: 'Ca theo dõi đã tạm ngừng', PRESCRIPTION_DUE: 'Phiếu chỉ định sắp hết hạn',
  PAUSE_REQUESTED: 'Bệnh nhân gửi đơn xin tạm dừng theo dõi',
  PAUSE_APPROVED: 'Đơn tạm dừng theo dõi đã được duyệt',
  PAUSE_REJECTED: 'Đơn tạm dừng theo dõi bị từ chối',
  PAUSE_WITHDRAWN: 'Bệnh nhân đã rút đơn xin tạm dừng',
  PAUSE_STARTED: 'Kỳ tạm dừng theo dõi đã bắt đầu',
  ASSIGNMENT_RESUMED: 'Ca theo dõi đã được phục hồi',
  ASSIGNMENT_WAITING_CAPACITY: 'Ca theo dõi đang chờ suất phục hồi',
  INTAKE_SUBMITTED: 'Có hồ sơ tiếp nhận mới chờ duyệt',
  INTAKE_WITHDRAWN: 'Bệnh nhân đã rút hồ sơ tiếp nhận',
  INTAKE_VERIFIED: 'Hồ sơ tiếp nhận của bạn đã được duyệt',
  INTAKE_NEEDS_INFORMATION: 'Hồ sơ tiếp nhận cần bổ sung thông tin',
  INTAKE_DECLINED: 'Hồ sơ tiếp nhận không được duyệt',
  ASSIGNMENT_CREATED: 'Đã có phân công bác sĩ theo dõi mới',
  ASSIGNMENT_TRANSFERRED: 'Phân công bác sĩ theo dõi đã được điều chuyển',
  DECLARATION_SUBMITTED: 'Bệnh nhân gửi khai báo bệnh lý / dị ứng mới',
  DECLARATION_REVIEWED: 'Khai báo bệnh lý / dị ứng đã được bác sĩ xem xét',
  FOOD_PROPOSED: 'Có đề xuất món ăn mới chờ duyệt',
  FOOD_APPROVED: 'Đề xuất món ăn của bạn đã được công bố',
  FOOD_REJECTED: 'Đề xuất món ăn của bạn bị từ chối',
  FOOD_STATUS_CHANGED: 'Món ăn trong phiếu thực đơn đã thay đổi trạng thái an toàn',
  TEMPLATE_PROPOSED: 'Có thực đơn mẫu mới chờ duyệt',
  TEMPLATE_APPROVED: 'Thực đơn mẫu của bạn đã được công bố',
  TEMPLATE_REJECTED: 'Thực đơn mẫu của bạn bị từ chối',
  PRESCRIPTION_PUBLISHED: 'Bác sĩ đã ban hành phiếu thực đơn mới cho bạn',
  PRESCRIPTION_CLOSED: 'Phiếu thực đơn của bạn đã được đóng / dừng sớm',
  CORRECTION_REQUESTED: 'Bệnh nhân gửi yêu cầu hiệu chỉnh nhật ký sau 48 giờ',
  CORRECTION_APPROVED: 'Yêu cầu hiệu chỉnh nhật ký của bạn đã được duyệt',
  CORRECTION_REJECTED: 'Yêu cầu hiệu chỉnh nhật ký của bạn bị từ chối',
  ALERT_ACKNOWLEDGED: 'Bác sĩ đã tiếp nhận cảnh báo chỉ số của bạn',
  ALERT_RESOLVED: 'Bác sĩ đã xử lý và kết luận cảnh báo chỉ số của bạn',
}

export function InboxLink() {
  const { user } = useAuth()
  if (!user) return null
  return <Link className="button button-outline" to={roleHome[user.role] + '/notifications'}>
    <Bell size={17} aria-hidden="true" /> Hộp thông báo
  </Link>
}

export function InboxWidget() {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: ['notifications', user?.userId, 0],
    enabled: !!user,
    queryFn: () => apiClient<{ content: Notice[]; hasNext: boolean }>('/notifications?page=0'),
  })
  if (!user) return null
  const unread = (data?.content ?? []).filter(n => !n.readAt).length
  return (
    <article className="feature-card flex flex-col justify-between gap-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Bell size={18} className="text-pine" aria-hidden="true" /> Hộp thông báo
          </h2>
          {unread > 0 && (
            <span className="rounded-full bg-pine px-2.5 py-0.5 text-xs font-bold text-paper">
              {unread} chưa đọc
            </span>
          )}
        </div>
        <p className="text-sm text-quiet">
          {unread > 0
            ? `Bạn có ${unread} thông báo mới chưa đọc về lịch hẹn, tin nhắn hoặc theo dõi.`
            : 'Theo dõi thông báo lịch khám, tin nhắn và cập nhật điều trị.'}
        </p>
      </div>
      <div>
        <Link className="button button-outline w-full" to={roleHome[user.role] + '/notifications'}>
          <Bell size={17} aria-hidden="true" /> Mở hộp thông báo
        </Link>
      </div>
    </article>
  )
}

export function Inbox() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const client = useQueryClient()
  const key = ['notifications', user?.userId]
  const query = useQuery({
    queryKey: [...key, page], enabled: !!user, refetchInterval: 15000,
    queryFn: () => apiClient<{ content: Notice[]; hasNext: boolean }>('/notifications?page=' + page),
  })
  const mark = useMutation({
    mutationFn: (id: string) => apiClient('/notifications/' + id + '/read', { method: 'PATCH' }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: key })
      void client.invalidateQueries({ queryKey: ['notifications-unread-count', user?.userId] })
    },
  })
  const error = query.error ?? mark.error
  if (error instanceof ApiError && error.response.status === 403) return <ForbiddenState home={user && roleHome[user.role] || '/'} />
  return <section className="space-y-4">
    <header className="border-b border-line pb-4">
      <h1 className="health-page-title text-2xl font-bold text-ink">{user?.role === 'PATIENT' && <HealthIllustration kind="bell" />} Hộp thông báo</h1>
    </header>
    {query.isLoading && <LoadingState />}
    {error && <ErrorState message={error.message} onRetry={() => { mark.reset(); void query.refetch() }} />}
    {query.data?.content.length === 0 && <EmptyState message="Bạn chưa có thông báo." />}
    {query.data && query.data.content.length > 0 && (
      <ul className="divide-y divide-line rounded-xl border border-line bg-paper">{query.data.content.map(n => {
        const target = user ? resolveNotificationTarget(n.kind, user) : null
        return (
          <li
            key={n.id}
            className={`flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5 ${
              n.readAt ? '' : 'bg-cream-soft/50'
            }`}
          >
            <div>
              <p className={n.readAt ? 'font-semibold text-ink' : 'font-bold text-ink'}>
                {labels[n.kind] ?? 'Thông báo mới'}
              </p>
              <time className="text-sm text-quiet" dateTime={n.createdAt}>{formatVietnamDateTime(n.createdAt)}</time>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {target && (
                <Button
                  type="button"
                  variant={n.readAt ? 'outline' : 'primary'}
                  className="min-h-9 px-3.5 py-1.5 text-xs"
                  onClick={() => {
                    if (!n.readAt) mark.mutate(n.id)
                    void navigate(target.to)
                  }}
                >
                  <span>{target.label}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              )}
              {n.readAt
                ? <span className="flex items-center gap-1 text-sm text-quiet"><Check size={15} aria-hidden="true" /> Đã đọc</span>
                : <Button type="button" variant="outline" className="min-h-9 px-3.5 py-1.5 text-xs" disabled={mark.isPending} onClick={() => mark.mutate(n.id)}>Đánh dấu đã đọc</Button>}
            </div>
          </li>
        )
      })}</ul>
    )}
    {(page > 0 || query.data?.hasNext) && <nav className="flex gap-2" aria-label="Trang thông báo">
      <Button type="button" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Trang trước</Button>
      <Button type="button" variant="outline" disabled={!query.data?.hasNext} onClick={() => setPage(page + 1)}>Trang sau</Button>
    </nav>}
  </section>
}
