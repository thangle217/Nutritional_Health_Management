import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Settings } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { formatDateTimeDMY } from '@/utils/format'
import { adminOpsApi } from './api'

const TASK_LABELS: Record<string, string> = {
  BR06_COMPLIANCE_SWEEP: 'Quét tuân thủ nhật ký',
  BR07_PRESCRIPTION_DUE_SWEEP: 'Nhắc phiếu sắp hết hạn',
  DB_BACKUP_CHECK: 'Kiểm tra sao lưu dữ liệu',
}

const OP_STATUS_LABELS: Record<string, string> = {
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  RUNNING: 'Đang chạy',
}

const SETTING_LABELS: Record<string, string> = {
  'clinic.working_hours': 'Khung giờ làm việc của cơ sở',
  'journal.edit_window_hours': 'Thời hạn tự sửa nhật ký (giờ)',
  'alert.red_ack_sla_minutes': 'SLA tiếp nhận cảnh báo Đỏ (phút)',
  'alert.red_resolve_sla_minutes': 'SLA giải quyết cảnh báo Đỏ (phút)',
  'assignment.max_active_patients': 'Số ca tối đa mỗi bác sĩ được theo dõi',
}

const SETTING_HINTS: Record<string, string> = {
  'clinic.working_hours': 'Đối tượng JSON gồm timezone, start, end, days (vd: {"timezone":"Asia/Ho_Chi_Minh","start":"07:30","end":"17:00","days":["MON","TUE"]})',
  'journal.edit_window_hours': 'Số nguyên giờ (vd: 48)',
  'alert.red_ack_sla_minutes': 'Số nguyên phút (vd: 60)',
  'alert.red_resolve_sla_minutes': 'Số nguyên phút (vd: 120)',
  'assignment.max_active_patients': 'Số nguyên số ca tối đa mỗi bác sĩ (vd: 30)',
}

const DAY_LABELS: Record<string, string> = {
  MON: 'T2',
  TUE: 'T3',
  WED: 'T4',
  THU: 'T5',
  FRI: 'T6',
  SAT: 'T7',
  SUN: 'CN',
}

function formatSettingValue(key: string, valueJson: unknown): string {
  if (key === 'journal.edit_window_hours' && (typeof valueJson === 'number' || typeof valueJson === 'string')) {
    return `${valueJson} giờ`
  }
  if ((key === 'alert.red_ack_sla_minutes' || key === 'alert.red_resolve_sla_minutes') && (typeof valueJson === 'number' || typeof valueJson === 'string')) {
    return `${valueJson} phút`
  }
  if (key === 'assignment.max_active_patients' && (typeof valueJson === 'number' || typeof valueJson === 'string')) {
    return `${valueJson} ca`
  }
  if (key === 'clinic.working_hours' && valueJson && typeof valueJson === 'object' && !Array.isArray(valueJson)) {
    const obj = valueJson as { start?: string; end?: string; timezone?: string; days?: string[] }
    const daysText = Array.isArray(obj.days) && obj.days.length > 0
      ? ` · ${obj.days.map(d => DAY_LABELS[d] ?? d).join(', ')}`
      : ''
    const tzText = obj.timezone ? ` (${obj.timezone})` : ''
    return `${obj.start ?? '—'} – ${obj.end ?? '—'}${daysText}${tzText}`
  }
  return JSON.stringify(valueJson)
}

export function AdminSettingsOpsPage() {
  const [selectedKey, setSelectedKey] = useState('')
  const [valueText, setValueText] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingPayload, setPendingPayload] = useState<{ key: string; parsed: unknown; reason: string } | null>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const settingsQuery = useQuery({ queryKey: ['admin-settings'], queryFn: adminOpsApi.listSettings })
  const opsQuery = useQuery({ queryKey: ['admin-operations'], queryFn: adminOpsApi.listOperations })

  const updateMutation = useMutation({
    mutationFn: (payload: { key: string; parsed: unknown; reason: string }) =>
      adminOpsApi.updateSetting(payload.key, { valueJson: payload.parsed, changeReason: payload.reason }),
    onSuccess: () => {
      setErrorMsg(null)
      setChangeReason('')
      setPendingPayload(null)
      toast('Đã cập nhật tham số hệ thống và lưu lịch sử thay đổi.')
      void qc.invalidateQueries({ queryKey: ['admin-settings'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'JSON không hợp lệ hoặc lỗi lưu.')),
  })

  const triggerMutation = useMutation({
    mutationFn: (taskCode: 'BR06_COMPLIANCE_SWEEP' | 'BR07_PRESCRIPTION_DUE_SWEEP' | 'DB_BACKUP_CHECK') =>
      adminOpsApi.triggerOperation({ taskCode, note: 'Kích hoạt thủ công từ màn hình Quản trị' }),
    onSuccess: (run) => {
      toast(`Đã chạy tác vụ ${TASK_LABELS[run.taskCode] ?? run.taskCode} (${OP_STATUS_LABELS[run.status] ?? run.status}).`)
      void qc.invalidateQueries({ queryKey: ['admin-operations'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể chạy tác vụ.'),
  })

  if (settingsQuery.isPending || opsQuery.isPending) return <LoadingState />
  if ((settingsQuery.error instanceof ApiError && settingsQuery.error.response.status === 403)
    || (opsQuery.error instanceof ApiError && opsQuery.error.response.status === 403)) {
    return <ForbiddenState home="/admin" />
  }
  if (settingsQuery.isError || opsQuery.isError) {
    return <ErrorState message="Chưa tải được cấu hình hệ thống." onRetry={() => { void settingsQuery.refetch(); void opsQuery.refetch() }} />
  }

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-line bg-paper p-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
          <Settings size={24} className="text-pine" /> Tham số hệ thống &amp; Tác vụ nền
        </h1>
        <p className="mt-1 text-sm text-quiet">
          Mọi thay đổi tham số đều tăng phiên bản và bắt buộc ghi rõ lý do vào lịch sử cấu hình và nhật ký kiểm toán.
        </p>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-3 rounded-2xl border border-line bg-paper p-5">
          <h2 className="text-lg font-bold text-ink">Danh sách tham số cấu hình</h2>
          {settingsQuery.data.length === 0 ? <EmptyState message="Chưa có tham số hệ thống." /> : (
            settingsQuery.data.map(s => (
              <div key={s.settingKey} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ink">
                    {SETTING_LABELS[s.settingKey] ?? s.settingKey}{' '}
                    <span className="text-xs font-medium text-quiet">(v{s.versionNo})</span>
                  </p>
                  <p className="font-mono text-[11px] text-quiet">{s.settingKey}</p>
                  {!SETTING_LABELS[s.settingKey] && s.description && <p className="text-xs text-quiet">{s.description}</p>}
                  <p className="mt-1 text-xs font-semibold text-pine">{formatSettingValue(s.settingKey, s.valueJson)}</p>
                </div>
                <Button variant="outline" onClick={() => { setSelectedKey(s.settingKey); setValueText(JSON.stringify(s.valueJson, null, 2)) }}>
                  Chỉnh sửa
                </Button>
              </div>
            ))
          )}
        </div>

        <form
          noValidate
          className="grid content-start gap-3 rounded-2xl border border-line bg-paper p-5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!selectedKey.trim() || !changeReason.trim()) {
              setErrorMsg('Bắt buộc chọn tham số và nhập lý do thay đổi.')
              return
            }
            let parsed: unknown
            try {
              parsed = JSON.parse(valueText)
            } catch {
              setErrorMsg('Giá trị JSON không hợp lệ. Vui lòng kiểm tra cú pháp (ví dụ: 60, true, "văn bản" hoặc {"key": 1}).')
              return
            }
            setErrorMsg(null)
            setPendingPayload({ key: selectedKey.trim(), parsed, reason: changeReason.trim() })
            setConfirmOpen(true)
          }}
        >
          <h2 className="text-lg font-bold text-ink">Cập nhật tham số</h2>
          <div className="form-field">
            <label htmlFor="set-key">Mã tham số (chọn từ danh sách bên trái)</label>
            <input
              id="set-key"
              readOnly
              value={selectedKey}
              placeholder="Bấm 'Chỉnh sửa' ở một tham số bên trái"
              className="cursor-not-allowed opacity-85"
            />
            {selectedKey && SETTING_HINTS[selectedKey] && (
              <p className="text-xs text-quiet">Định dạng gợi ý: {SETTING_HINTS[selectedKey]}</p>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="set-val">Giá trị cấu hình (JSON)</label>
            <textarea
              id="set-val"
              rows={4}
              value={valueText}
              onChange={(e) => setValueText(e.target.value)}
              className="w-full rounded-xl border border-input bg-cream p-3 font-mono text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-reason">Lý do thay đổi (bắt buộc)</label>
            <input id="set-reason" value={changeReason} onChange={(e) => setChangeReason(e.target.value)} placeholder="VD: Điều chỉnh theo quy chế mới" />
          </div>
          <div>
            <Button type="submit" disabled={updateMutation.isPending || !selectedKey}>Lưu thay đổi</Button>
            {!selectedKey && <p className="mt-1 text-xs text-quiet">Hãy bấm nút “Chỉnh sửa” ở một tham số bên trái trước khi lưu.</p>}
          </div>
        </form>
      </div>

      <div className="grid gap-4 rounded-2xl border border-line bg-paper p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">Tác vụ nền &amp; Kiểm tra sao lưu</h2>
          <div className="flex flex-wrap gap-2">
            {(['BR06_COMPLIANCE_SWEEP', 'BR07_PRESCRIPTION_DUE_SWEEP', 'DB_BACKUP_CHECK'] as const).map(code => (
              <ConfirmDialog
                key={code}
                trigger={<Button variant="outline" disabled={triggerMutation.isPending}><Play size={14} /> {TASK_LABELS[code] ?? code}</Button>}
                title={`Chạy tác vụ ${TASK_LABELS[code] ?? code}?`}
                description={code === 'DB_BACKUP_CHECK'
                  ? 'Thực hiện kiểm tra tình trạng sao lưu cơ sở dữ liệu ngay lập tức và lưu kết quả vào nhật ký vận hành.'
                  : 'Tác vụ quét có chống tạo sự kiện nhắc nhở trùng trong ngày và ghi vết vào nhật ký vận hành.'}
                confirmLabel="Chạy ngay"
                confirmVariant="primary"
                onConfirm={() => triggerMutation.mutate(code)}
              />
            ))}
          </div>
        </div>
        {opsQuery.data.length === 0 ? <EmptyState message="Chưa có lượt chạy tác vụ nào." /> : (
          <div className="grid gap-2">
            {opsQuery.data.map(op => (
              <div key={op.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ink">#{op.id} — {TASK_LABELS[op.taskCode] ?? op.taskCode}</p>
                  <p className="text-xs text-quiet">Bắt đầu: {formatDateTimeDMY(op.startedAt)}</p>
                </div>
                <StatusBadge
                  label={OP_STATUS_LABELS[op.status] ?? op.status}
                  tone={op.status === 'SUCCEEDED' ? 'success' : op.status === 'FAILED' ? 'danger' : 'info'}
                />
              </div>
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setPendingPayload(null)
        }}
        title={pendingPayload ? `Lưu tham số "${SETTING_LABELS[pendingPayload.key] ?? pendingPayload.key}"?` : 'Lưu tham số hệ thống?'}
        description={pendingPayload
          ? `Mã: ${pendingPayload.key} · Giá trị mới: ${formatSettingValue(pendingPayload.key, pendingPayload.parsed)} · Lý do: "${pendingPayload.reason}". Thay đổi sẽ tạo phiên bản mới và ghi vào nhật ký kiểm toán.`
          : 'Thay đổi sẽ được lưu vào lịch sử cấu hình.'}
        confirmLabel="Xác nhận lưu"
        confirmVariant="primary"
        onConfirm={() => {
          if (pendingPayload) updateMutation.mutate(pendingPayload)
        }}
      />
    </section>
  )
}
