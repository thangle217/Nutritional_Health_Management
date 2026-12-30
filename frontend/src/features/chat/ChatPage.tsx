import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { AlertTriangle, Calendar, FileText, Paperclip, Phone } from 'lucide-react'
import { useAuth } from '@/app/authContext'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { Button } from '@/components/ui/button'
import { AttachmentPreviewModal } from '@/features/intake/AttachmentPreviewModal'
import type { AttachmentResponse } from '@/features/intake/types'
import { formatVietnamDateTime } from '@/features/intake/status'
import { InboxLink } from '@/features/notifications/Inbox'
import { ApiError } from '@/services/apiClient'
import { listMessages, listThreads, type ChatThread, type Message } from './api'
import { Composer } from './Composer'

const assignmentStatusLabels: Record<string, string> = {
  TRACKING: 'Đang theo dõi',
  PAUSED: 'Đang tạm dừng',
  AUTO_SUSPENDED: 'Tự tạm ngưng',
  WAITING_CAPACITY: 'Chờ suất',
  ENDED: 'Lịch sử chỉ đọc',
}

const eventLabels: Record<string, string> = {
  JOURNAL_SUBMITTED: 'Nhật ký ngày', JOURNAL_NOT_SUBMITTED: 'Nhật ký chưa gửi',
  MISSED_DATA_REMINDER: 'Nhắc cập nhật dữ liệu', AUTO_SUSPENDED: 'Tạm ngừng theo dõi',
  PRESCRIPTION_DUE: 'Phiếu chỉ định sắp hết hạn', APPOINTMENT: 'Đề nghị tái khám',
  RED_VITAL: 'Cảnh báo đỏ về chỉ số', YELLOW_CALORIE: 'Cảnh báo vàng về năng lượng',
}

function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return error instanceof ApiError && error.response.status === 403
    ? <ForbiddenState /> : <ErrorState message={error.message} onRetry={retry} />
}

function MessageItem({ item, own, peer, patient, preview }: {
  item: Message; own: boolean; peer: string; patient: boolean; preview: (file: AttachmentResponse) => void
}) {
  const alert = item.kind === 'RED_VITAL' || item.kind === 'YELLOW_CALORIE'
  const Icon = alert ? AlertTriangle : item.appointmentId ? Calendar : FileText
  return <li className={'max-w-full space-y-1 rounded-2xl border border-line p-3 text-sm ' +
    (own ? 'ml-auto bg-pine text-paper' : 'mr-auto bg-cream-soft text-ink')}>
    <p className="font-semibold">{item.senderId ? (own ? 'Bạn' : peer) : 'NutriCare'}</p>
    {item.kind !== 'MESSAGE' && <p className="flex items-center gap-2 font-bold"><Icon size={16} />{eventLabels[item.kind] ?? 'Sự kiện theo dõi'}</p>}
    {item.body && <p className="whitespace-pre-wrap break-words">{item.body}</p>}
    {item.attachments.map(f => <button type="button" key={f.id} className="flex items-center gap-1 underline" onClick={() => preview(f)}>
      <Paperclip size={15} />{f.fileName}</button>)}
    {item.appointmentId && patient && <Link className="underline" to={'/patient/appointments#appt-' + item.appointmentId}>Xem yêu cầu tái khám</Link>}
    {alert && <p className="text-xs text-muted-foreground">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa</p>}
    <time dateTime={item.createdAt} className="text-xs">{formatVietnamDateTime(item.createdAt)}</time>
  </li>
}

function ThreadPanel({ thread, userId, patient }: { thread: ChatThread; userId: string; patient: boolean }) {
  const [page, setPage] = useState(0)
  const [preview, setPreview] = useState<AttachmentResponse | null>(null)
  const query = useQuery({ queryKey: ['messages', thread.id, userId, page],
    queryFn: () => listMessages(thread.id, page), refetchInterval: 5000 })
  if (query.error) return <LoadError error={query.error} retry={() => void query.refetch()} />
  return <section className="nc-care-chat-thread min-w-0 space-y-4 rounded-xl border border-line bg-paper p-4 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold text-ink">{thread.peerName}</h2>
      {thread.callPhone && <a className="button button-outline" href={'tel:' + thread.callPhone}>
        <Phone size={16} />{patient ? 'Gọi tư vấn' : 'Gọi SĐT đã xác minh'}</a>}
    </header>
    {query.isLoading && <LoadingState />}
    {query.data?.content.length === 0 && <EmptyState message="Hội thoại này chưa có tin nhắn." />}
    {(page > 0 || query.data?.hasNext) && <nav aria-label="Trang tin nhắn" className="flex gap-2">
      <Button type="button" variant="outline" disabled={!query.data?.hasNext} onClick={() => setPage(page + 1)}>Tin cũ hơn</Button>
      <Button type="button" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Tin mới hơn</Button>
    </nav>}
    <ol aria-label="Tin nhắn" className="grid gap-2">{query.data?.content.slice().reverse().map(m =>
      <MessageItem key={m.id} item={m} own={userId === m.senderId} peer={thread.peerName} patient={patient} preview={setPreview} />)}</ol>
    {thread.active ? <Composer threadId={thread.id} clinician={!patient} onSent={() => setPage(0)} />
      : <p className="rounded-xl bg-cream p-3 text-sm">Lịch sử chỉ đọc. Phân công này đã kết thúc.</p>}
    <AttachmentPreviewModal attachment={preview} onClose={() => setPreview(null)} />
  </section>
}

export function ChatPage() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const [page, setPage] = useState(0)
  const [id, setId] = useState<string | null>(null)
  const patientId = params.get('patientId')
  const query = useQuery({ queryKey: ['chat-threads', user?.userId, page, patientId], enabled: !!user,
    queryFn: () => listThreads(page, patientId), refetchInterval: 5000 })
  const selected = query.data?.content.find(t => t.id === id) ?? query.data?.content[0]
  return <section className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-ink">
      <h1 className="health-page-title text-2xl font-bold">{user?.role === 'PATIENT' && <HealthIllustration kind="chat" />} Hội thoại tư vấn</h1>
      <InboxLink />
    </header>
    {query.isLoading && <LoadingState />}
    {query.error ? <LoadError error={query.error} retry={() => void query.refetch()} /> :
      query.data && (selected && user ? <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Danh sách hội thoại" className="nc-care-chat-threads grid gap-2 rounded-xl border border-line bg-paper p-3">
          {query.data.content.map(t => <button type="button" key={t.id} aria-pressed={selected.id === t.id}
            className="rounded-xl p-3 text-left text-ink aria-pressed:bg-cream" onClick={() => setId(t.id)}>
            <strong className="block">{t.peerName}</strong><span className="text-sm">{(t.assignmentStatus && assignmentStatusLabels[t.assignmentStatus]) || (t.active ? 'Đang theo dõi' : 'Lịch sử chỉ đọc')}</span>
          </button>)}
          {page > 0 && <Button type="button" variant="outline" onClick={() => setPage(page - 1)}>Trang trước</Button>}
          {query.data.hasNext && <Button type="button" variant="outline" onClick={() => setPage(page + 1)}>Trang sau</Button>}
        </nav>
        <ThreadPanel key={selected.id} thread={selected} userId={user.userId} patient={user.role === 'PATIENT'} />
      </div> : <EmptyState message="Chưa có hội thoại cho phân công này." />)}
    </section>
}
