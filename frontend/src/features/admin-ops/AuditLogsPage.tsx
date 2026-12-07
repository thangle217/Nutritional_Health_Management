import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, ShieldCheck } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { adminOpsApi } from './api'

export function AuditLogsPage() {
  const [includeClinical, setIncludeClinical] = useState(false)
  const [reasonDraft, setReasonDraft] = useState('')
  const [activeReason, setActiveReason] = useState<string | undefined>(undefined)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['admin-audit-logs', includeClinical, activeReason],
    queryFn: () => adminOpsApi.listAuditLogs(includeClinical, activeReason),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/admin" />
  if (query.isError) return <ErrorState message="Chưa tải được nhật ký kiểm toán." onRetry={() => void query.refetch()} />

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-line bg-paper p-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <ShieldCheck size={24} className="text-pine" /> Nhật ký kiểm toán (Audit Log)
        </h1>
        <p className="mt-1 text-sm text-quiet">
          Dữ liệu lâm sàng của bệnh nhân được che mặc định. Chỉ mở xem khi có lý do hỗ trợ kỹ thuật hợp lệ (hệ thống tự ghi audit).
        </p>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-4">
        <input
          placeholder="Nhập lý do hỗ trợ kỹ thuật để mở khóa xem thông tin lâm sàng..."
          value={reasonDraft}
          onChange={(e) => setReasonDraft(e.target.value)}
          className="min-h-11 flex-1 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
        />
        {!includeClinical ? (
          <Button
            variant="outline"
            onClick={() => {
              if (!reasonDraft.trim()) {
                setErrorMsg('Bắt buộc nhập lý do hỗ trợ kỹ thuật trước khi mở khóa.')
                return
              }
              setErrorMsg(null)
              setActiveReason(reasonDraft.trim())
              setIncludeClinical(true)
            }}
          >
            <Eye size={16} /> Mở xem chi tiết
          </Button>
        ) : (
          <Button variant="outline" onClick={() => { setIncludeClinical(false); setActiveReason(undefined) }}>
            Che lại dữ liệu lâm sàng
          </Button>
        )}
      </div>

      {query.data.length === 0 ? (
        <EmptyState message="Chưa có bản ghi kiểm toán nào." />
      ) : (
        <div className="grid gap-2">
          {query.data.map(log => (
            <div key={log.id} className="grid gap-1 rounded-2xl border border-line bg-paper p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold">{log.action}</span>
                  <StatusBadge label={log.objectType} tone="info" />
                  {log.clinicalMasked && <StatusBadge label="Đã che lâm sàng" tone="muted" />}
                </div>
                <span className="text-xs text-quiet">{new Date(log.occurredAt).toLocaleString('vi-VN')}</span>
              </div>
              <p className="text-xs text-quiet">
                Người thực hiện: {log.actorName ?? log.actorId ?? 'Hệ thống'} • Lý do: {log.reason ?? '—'}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
