import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { alertsApi } from './api'

const KIND_LABELS: Record<string, string> = {
  BP: 'Huyết áp',
  GLUCOSE: 'Đường huyết',
}

const UNIT_LABELS: Record<string, string> = {
  MMHG: 'mmHg',
  MMOL_L: 'mmol/L',
  MG_DL: 'mg/dL',
}

const CONTEXT_LABELS: Record<string, string> = {
  RESTING: 'Nghỉ ngơi',
  MORNING: 'Buổi sáng',
  EVENING: 'Buổi tối',
  FASTING: 'Lúc đói',
  POST_MEAL_2H: 'Sau ăn 2 giờ',
  POSTPRANDIAL: 'Sau ăn',
  RANDOM: 'Bất kỳ',
}

const OPERAND_LABELS: Record<string, string> = {
  SYSTOLIC: 'Tâm thu',
  DIASTOLIC: 'Tâm trương',
  GLUCOSE: 'Đường huyết',
}

const COMPARISON_SYMBOLS: Record<string, string> = {
  GE: '≥',
  GT: '>',
  LE: '≤',
  LT: '<',
}

const RULE_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'Đang áp dụng',
  RETIRED: 'Đã ngừng',
  DRAFT: 'Bản nháp',
}

export function ThresholdsPage() {
  const [code, setCode] = useState('BP_HIGH_GENERAL')
  const [kind, setKind] = useState<'BP' | 'GLUCOSE'>('BP')
  const [unit, setUnit] = useState('MMHG')
  const [contextCode, setContextCode] = useState('RESTING')
  const [operand, setOperand] = useState<'SYSTOLIC' | 'DIASTOLIC' | 'GLUCOSE'>('SYSTOLIC')
  const [comparison, setComparison] = useState<'GT' | 'GE' | 'LT' | 'LE'>('GE')
  const [limitValue, setLimitValue] = useState('140')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['head-doctor-thresholds'],
    queryFn: alertsApi.listThresholds,
  })

  const createMutation = useMutation({
    mutationFn: () => alertsApi.createThreshold({
      code: code.trim(),
      kind,
      unit,
      contextCode: contextCode.trim(),
      effectiveFrom: new Date().toISOString(),
      approveImmediately: true,
      clauses: [{ operand, comparison, limitValue: Number(limitValue) }],
    }),
    onSuccess: () => {
      setErrorMsg(null)
      toast('Đã tạo và ban hành quy tắc ngưỡng cảnh báo Đỏ.')
      void qc.invalidateQueries({ queryKey: ['head-doctor-thresholds'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể tạo ngưỡng.'),
  })

  const retireMutation = useMutation({
    mutationFn: (id: string) => alertsApi.retireThreshold(id),
    onSuccess: () => {
      toast('Đã ngừng áp dụng quy tắc ngưỡng.')
      void qc.invalidateQueries({ queryKey: ['head-doctor-thresholds'] })
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Không thể ngừng áp dụng ngưỡng.'),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/head-doctor" />
  if (query.isError) return <ErrorState message="Chưa tải được danh sách ngưỡng cảnh báo." onRetry={() => void query.refetch()} />

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-line bg-paper p-5">
        <h1 className="text-2xl font-extrabold text-ink">Cấu hình ngưỡng cảnh báo Đỏ (Trưởng khoa)</h1>
        <p className="mt-1 text-sm text-quiet">
          Thứ tự ưu tiên áp dụng: Ngưỡng cá nhân &rarr; Ngưỡng bệnh lý đã xác nhận (theo mức ưu tiên) &rarr; Ngưỡng chung.
          Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.
        </p>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      <form
        className="grid gap-3 rounded-2xl border border-line bg-paper p-5 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault()
          createMutation.mutate()
        }}
      >
        <div className="form-field">
          <label htmlFor="th-code">Mã quy tắc</label>
          <input id="th-code" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="th-kind">Loại chỉ số</label>
          <select
            id="th-kind"
            value={kind}
            onChange={(e) => {
              const next = e.target.value as 'BP' | 'GLUCOSE'
              setKind(next)
              if (next === 'BP') { setUnit('MMHG'); setContextCode('RESTING'); setOperand('SYSTOLIC') }
              else { setUnit('MMOL_L'); setContextCode('FASTING'); setOperand('GLUCOSE') }
            }}
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
          >
            <option value="BP">Huyết áp</option>
            <option value="GLUCOSE">Đường huyết</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="th-ctx">Bối cảnh đo</label>
          <select
            id="th-ctx"
            value={contextCode}
            onChange={(e) => setContextCode(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
          >
            {(kind === 'BP'
              ? ['RESTING', 'MORNING', 'EVENING']
              : ['FASTING', 'POST_MEAL_2H', 'POSTPRANDIAL', 'RANDOM']
            ).map(ctx => (
              <option key={ctx} value={ctx}>{CONTEXT_LABELS[ctx] ?? ctx}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="th-op">Đại lượng</label>
          <select id="th-op" value={operand} onChange={(e) => setOperand(e.target.value as 'SYSTOLIC' | 'DIASTOLIC' | 'GLUCOSE')}
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper">
            {kind === 'BP' ? (
              <>
                <option value="SYSTOLIC">Tâm thu</option>
                <option value="DIASTOLIC">Tâm trương</option>
              </>
            ) : <option value="GLUCOSE">Đường huyết</option>}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="th-cmp">Phép so sánh</label>
          <select id="th-cmp" value={comparison} onChange={(e) => setComparison(e.target.value as 'GT' | 'GE' | 'LT' | 'LE')}
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper">
            <option value="GE">&ge; (Lớn hơn hoặc bằng)</option>
            <option value="GT">&gt; (Lớn hơn)</option>
            <option value="LE">&le; (Nhỏ hơn hoặc bằng)</option>
            <option value="LT">&lt; (Nhỏ hơn)</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="th-limit">Giá trị ngưỡng ({UNIT_LABELS[unit] ?? unit})</label>
          <input id="th-limit" type="number" step="0.1" value={limitValue} onChange={(e) => setLimitValue(e.target.value)} />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={createMutation.isPending}>Tạo &amp; ban hành ngưỡng</Button>
        </div>
      </form>

      {query.data.length === 0 ? (
        <EmptyState message="Chưa có quy tắc ngưỡng nào được cấu hình." />
      ) : (
        <div className="grid gap-3">
          {query.data.map(rule => (
            <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
              <div>
                <p className="font-bold text-ink">
                  {rule.code} (v{rule.versionNo}) — {KIND_LABELS[rule.kind] ?? rule.kind} ({UNIT_LABELS[rule.unit] ?? rule.unit}, {CONTEXT_LABELS[rule.contextCode] ?? rule.contextCode})
                </p>
                <p className="text-xs text-quiet">
                  Điều kiện: {rule.clauses.map(c => `${OPERAND_LABELS[c.operand] ?? c.operand} ${COMPARISON_SYMBOLS[c.comparison] ?? c.comparison} ${c.limitValue}`).join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={RULE_STATUS_LABELS[rule.status] ?? rule.status}
                  tone={rule.status === 'APPROVED' ? 'success' : rule.status === 'RETIRED' ? 'muted' : 'info'}
                />
                {rule.status !== 'RETIRED' && (
                  <ConfirmDialog
                    trigger={<Button variant="outline">Ngừng áp dụng</Button>}
                    title="Ngừng áp dụng quy tắc ngưỡng?"
                    description={`Quy tắc ${rule.code} v${rule.versionNo} sẽ ngừng hiệu lực áp dụng.`}
                    confirmLabel="Ngừng áp dụng"
                    onConfirm={() => retireMutation.mutate(rule.id)}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
