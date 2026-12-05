import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Settings } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { adminOpsApi } from './api'

export function AdminSettingsOpsPage() {
  const [selectedKey, setSelectedKey] = useState('')
  const [valueText, setValueText] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const settingsQuery = useQuery({ queryKey: ['admin-settings'], queryFn: adminOpsApi.listSettings })
  const opsQuery = useQuery({ queryKey: ['admin-operations'], queryFn: adminOpsApi.listOperations })

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!selectedKey.trim() || !changeReason.trim()) {
        throw new Error('Bắt buộc chọn tham số và nhập lý do thay đổi.')
      }
      const parsed = JSON.parse(valueText) as unknown
      return adminOpsApi.updateSetting(selectedKey.trim(), { valueJson: parsed, changeReason: changeReason.trim() })
    },
    onSuccess: () => {
      setErrorMsg(null)
      setChangeReason('')
      toast('Đã cập nhật tham số hệ thống và lưu lịch sử thay đổi.')
      void qc.invalidateQueries({ queryKey: ['admin-settings'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'JSON không hợp lệ hoặc lỗi lưu.')),
  })

  const triggerMutation = useMutation({
    mutationFn: (taskCode: 'BR06_COMPLIANCE_SWEEP' | 'BR07_PRESCRIPTION_DUE_SWEEP' | 'DB_BACKUP_CHECK') =>
      adminOpsApi.triggerOperation({ taskCode, note: 'Kích hoạt thủ công từ màn hình Quản trị' }),
    onSuccess: (run) => {
      toast(`Đã chạy tác vụ ${run.taskCode} (${run.status}).`)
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
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <Settings size={24} className="text-pine" /> Tham số hệ thống &amp; Tác vụ nền (Admin)
        </h1>
        <p className="mt-1 text-sm text-quiet">
          Mọi thay đổi tham số đều tăng phiên bản và bắt buộc ghi lý do vào system_setting_history + audit_event.
        </p>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-3 rounded-2xl border border-line bg-paper p-5">
          <h2 className="text-lg font-bold">Danh sách tham số (system_setting)</h2>
          {settingsQuery.data.length === 0 ? <EmptyState message="Chưa có tham số hệ thống." /> : (
            settingsQuery.data.map(s => (
              <div key={s.settingKey} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div>
                  <p className="font-bold">{s.settingKey} <span className="text-xs text-quiet">(v{s.versionNo})</span></p>
                  <p className="text-xs text-quiet">{s.description ?? '—'}</p>
                  <code className="text-xs text-pine">{JSON.stringify(s.valueJson)}</code>
                </div>
                <Button variant="outline" onClick={() => { setSelectedKey(s.settingKey); setValueText(JSON.stringify(s.valueJson, null, 2)) }}>
                  Chỉnh sửa
                </Button>
              </div>
            ))
          )}
        </div>

        <form
          className="grid content-start gap-3 rounded-2xl border border-line bg-paper p-5"
          onSubmit={(e) => {
            e.preventDefault()
            updateMutation.mutate()
          }}
        >
          <h2 className="text-lg font-bold">Cập nhật tham số</h2>
          <div className="form-field">
            <label htmlFor="set-key">Mã tham số (setting_key)</label>
            <input id="set-key" value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="set-val">Giá trị JSON (value_json)</label>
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
            <Button type="submit" disabled={updateMutation.isPending}>Lưu thay đổi</Button>
          </div>
        </form>
      </div>

      <div className="grid gap-4 rounded-2xl border border-line bg-paper p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Tác vụ nền &amp; Sao lưu (operation_run)</h2>
          <div className="flex flex-wrap gap-2">
            {(['BR06_COMPLIANCE_SWEEP', 'BR07_PRESCRIPTION_DUE_SWEEP', 'DB_BACKUP_CHECK'] as const).map(code => (
              <ConfirmDialog
                key={code}
                trigger={<Button variant="outline" disabled={triggerMutation.isPending}><Play size={14} /> {code}</Button>}
                title={`Chạy tác vụ ${code}?`}
                description="Tác vụ nền sử dụng dedupe_key chống trùng lặp và sẽ được ghi nhận vào operation_run."
                confirmLabel="Chạy ngay"
                onConfirm={() => triggerMutation.mutate(code)}
              />
            ))}
          </div>
        </div>
        {opsQuery.data.length === 0 ? <EmptyState message="Chưa có lượt chạy tác vụ nào." /> : (
          <div className="grid gap-2">
            {opsQuery.data.map(op => (
              <div key={op.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                <div>
                  <p className="font-bold">#{op.id} — {op.taskCode}</p>
                  <p className="text-xs text-quiet">Bắt đầu: {new Date(op.startedAt).toLocaleString('vi-VN')}</p>
                </div>
                <StatusBadge
                  label={op.status}
                  tone={op.status === 'SUCCEEDED' ? 'success' : op.status === 'FAILED' ? 'danger' : 'info'}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
