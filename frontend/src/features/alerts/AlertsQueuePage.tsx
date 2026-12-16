import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ShieldAlert } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { alertsApi } from './api'

const ALERT_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Chưa tiếp nhận',
  ACKNOWLEDGED: 'Đã tiếp nhận',
  RESOLVED: 'Đã giải quyết',
}

export function AlertsQueuePage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [resolutions, setResolutions] = useState<Record<string, string>>({})
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['alerts', statusFilter, typeFilter],
    queryFn: () => alertsApi.listAlerts(statusFilter || undefined, typeFilter || undefined),
  })

  const ackMutation = useMutation({
    mutationFn: (id: string) => alertsApi.acknowledge(id),
    onSuccess: () => {
      setErrorMsg(null)
      toast('Đã tiếp nhận cảnh báo (tách biệt với trạng thái đã đọc thông báo).')
      void qc.invalidateQueries({ queryKey: ['alerts'] })
      void qc.invalidateQueries({ queryKey: ['alerts-summary'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể tiếp nhận cảnh báo.'),
  })

  const resolveMutation = useMutation({
    mutationFn: ({ id, resolution }: { id: string; resolution: string }) => alertsApi.resolve(id, resolution),
    onSuccess: () => {
      setErrorMsg(null)
      toast('Đã giải quyết cảnh báo kèm kết luận xử lý.')
      void qc.invalidateQueries({ queryKey: ['alerts'] })
      void qc.invalidateQueries({ queryKey: ['alerts-summary'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể giải quyết cảnh báo.'),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.isError) return <ErrorState message="Chưa tải được danh sách cảnh báo." onRetry={() => void query.refetch()} />

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <ShieldAlert size={24} className="text-destructive" /> Xử lý Cảnh báo Đỏ &amp; Vàng (SLA 60p / 2h)
          </h1>
          <p className="mt-1 text-sm text-quiet">
            Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa. Tiếp nhận cảnh báo tách biệt với việc đọc thông báo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Lọc theo loại cảnh báo"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink transition-colors focus:border-pine focus:bg-paper"
          >
            <option value="">Tất cả loại</option>
            <option value="RED_VITAL">Cảnh báo Đỏ (Sinh hiệu)</option>
            <option value="YELLOW_CALORIE">Cảnh báo Vàng (Calo &gt;15%)</option>
          </select>
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-11 rounded-xl border border-input bg-cream px-3 text-sm font-semibold text-ink transition-colors focus:border-pine focus:bg-paper"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="OPEN">Chưa tiếp nhận</option>
            <option value="ACKNOWLEDGED">Đã tiếp nhận</option>
            <option value="RESOLVED">Đã giải quyết</option>
          </select>
        </div>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      {query.data.length === 0 ? (
        <EmptyState message="Không có cảnh báo nào phù hợp bộ lọc." />
      ) : (
        <div className="grid gap-3">
          {query.data.map(alert => (
            <article key={alert.id} className="grid gap-3 rounded-2xl border border-line bg-paper p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={alert.type === 'RED_VITAL' ? 'Cảnh báo Đỏ' : 'Cảnh báo Vàng'}
                    tone={alert.type === 'RED_VITAL' ? 'danger' : 'warning'}
                  />
                  <StatusBadge
                    label={ALERT_STATUS_LABELS[alert.status] ?? alert.status}
                    tone={alert.status === 'RESOLVED' ? 'success' : alert.status === 'ACKNOWLEDGED' ? 'info' : 'danger'}
                  />
                  {(alert.acknowledgeOverdue || alert.resolveOverdue) && (
                    <StatusBadge label="Quá hạn SLA" tone="danger" />
                  )}
                </div>
                <span className="text-xs text-quiet">Phát sinh: {new Date(alert.occurredAt).toLocaleString('vi-VN')}</span>
              </div>

              <div>
                <p className="font-bold text-ink">
                  {alert.patientName}
                  {alert.detailSummary && (
                    <span className="ml-2 font-semibold text-pine">— {alert.detailSummary}</span>
                  )}
                </p>
                {alert.type === 'RED_VITAL' && alert.acknowledgeDueAt && alert.resolveDueAt && (
                  <p className="text-xs text-quiet">
                    Hạn tiếp nhận (60p): {new Date(alert.acknowledgeDueAt).toLocaleString('vi-VN')} •
                    Hạn giải quyết (2h): {new Date(alert.resolveDueAt).toLocaleString('vi-VN')}
                  </p>
                )}
                {alert.journalDate && (
                  <p className="text-xs text-quiet">
                    Ngày nhật ký: {new Date(alert.journalDate + 'T00:00:00').toLocaleDateString('vi-VN')}
                  </p>
                )}
                {alert.resolution && <p className="mt-1 text-sm text-ink">Kết luận xử lý: {alert.resolution}</p>}
                <p className="mt-1 text-xs text-muted-foreground">
                  Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
                </p>
              </div>

              {alert.status !== 'RESOLVED' && (
                <div className="flex flex-wrap items-center gap-2">
                  {alert.status === 'OPEN' && (
                    <Button variant="outline" disabled={ackMutation.isPending} onClick={() => ackMutation.mutate(alert.id)}>
                      <Check size={16} /> Tiếp nhận
                    </Button>
                  )}
                  <input
                    placeholder="Nhập kết luận xử lý (bắt buộc khi giải quyết)..."
                    value={resolutions[alert.id] ?? ''}
                    onChange={(e) => setResolutions(prev => ({ ...prev, [alert.id]: e.target.value }))}
                    className="min-h-10 flex-1 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
                  />
                  <Button
                    disabled={resolveMutation.isPending}
                    onClick={() => {
                      const text = (resolutions[alert.id] ?? '').trim()
                      if (!text) {
                        setErrorMsg('Bắt buộc nhập kết luận xử lý khi giải quyết cảnh báo.')
                        return
                      }
                      resolveMutation.mutate({ id: alert.id, resolution: text })
                    }}
                  >
                    Giải quyết
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
