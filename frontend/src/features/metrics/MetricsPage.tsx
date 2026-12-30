import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import type { HealthArt } from '@/components/shared/HealthIllustration'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { formatVietnamDateTime } from '@/features/intake/status'
import { ApiError } from '@/services/apiClient'
import { metricsApi } from './api'
import type { VitalKind, VitalMeasurementView } from './api'

const vitalSchema = z.object({
  kind: z.enum(['WEIGHT', 'BP', 'GLUCOSE']),
  value1: z.number({ message: 'Vui lòng nhập giá trị đo hợp lệ.' }).positive('Giá trị phải lớn hơn 0.'),
  value2: z.number({ message: 'Vui lòng nhập tâm trương hợp lệ.' }).positive('Tâm trương phải lớn hơn 0.').nullable(),
  unit: z.string().min(1, 'Vui lòng chọn đơn vị đo.'),
  contextCode: z.string().min(1, 'Vui lòng chọn bối cảnh đo.'),
  recordedHeightCm: z.number({ message: 'Chiều cao không hợp lệ.' }).min(50, 'Chiều cao phải nằm trong khoảng 50–250 cm.').max(250, 'Chiều cao phải nằm trong khoảng 50–250 cm.').nullable(),
}).superRefine((val, ctx) => {
  if (val.kind === 'BP') {
    if (val.value1 < 50 || val.value1 > 300) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp tâm thu (Systolic) phải nằm trong khoảng 50–300 mmHg.', path: ['value1'] })
    }
    if (val.value2 == null) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp bắt buộc nhập đủ Tâm thu và Tâm trương.', path: ['value2'] })
    } else if (val.value2 < 30 || val.value2 > 200) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp tâm trương (Diastolic) phải nằm trong khoảng 30–200 mmHg.', path: ['value2'] })
    } else if (val.value1 <= val.value2) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp tâm thu (Systolic) phải lớn hơn tâm trương (Diastolic).', path: ['value1'] })
    }
  } else if (val.kind === 'GLUCOSE') {
    if (val.unit === 'MMOL_L' && (val.value1 < 1.0 || val.value1 > 40.0)) {
      ctx.addIssue({ code: 'custom', message: 'Đường huyết (mmol/L) phải nằm trong khoảng 1.0–40.0 mmol/L.', path: ['value1'] })
    }
    if (val.unit === 'MG_DL' && (val.value1 < 18 || val.value1 > 720)) {
      ctx.addIssue({ code: 'custom', message: 'Đường huyết (mg/dL) phải nằm trong khoảng 18–720 mg/dL.', path: ['value1'] })
    }
  } else if (val.kind === 'WEIGHT') {
    if (val.value1 < 10 || val.value1 > 350) {
      ctx.addIssue({ code: 'custom', message: 'Cân nặng phải nằm trong khoảng 10–350 kg.', path: ['value1'] })
    }
  }
})

const contextLabels: Record<string, string> = {
  RESTING: 'Khi nghỉ',
  FASTING: 'Lúc đói',
  POST_MEAL_2H: 'Sau ăn 2 giờ',
  RANDOM: 'Bất kỳ',
  MORNING: 'Buổi sáng',
  EVENING: 'Buổi tối',
}

const assessmentLabels = {
  RED: 'Cảnh báo đỏ',
  WITHIN_CONFIG: 'Trong ngưỡng theo dõi',
  REVIEW_REQUIRED: 'Cần xem xét',
  NOT_APPLICABLE: 'Chưa đánh giá',
}

const vitalCards = {
  BP: { title: 'Huyết áp', unitLabel: 'Huyết áp (mmHg)', art: 'pressure' },
  GLUCOSE: { title: 'Đường huyết', unitLabel: 'Đường huyết (mmol/L)', art: 'glucose' },
  WEIGHT: { title: 'Cân nặng', unitLabel: 'Cân nặng (kg)', art: 'weight' },
} satisfies Record<VitalKind, { title: string; unitLabel: string; art: HealthArt }>
const vitalKinds: VitalKind[] = ['BP', 'GLUCOSE', 'WEIGHT']

function measurementLabel(measurement: VitalMeasurementView) {
  if (measurement.kind === 'BP') return `${measurement.value1}/${measurement.value2} mmHg`
  if (measurement.kind === 'WEIGHT') return `${measurement.value1} kg`
  return `${measurement.value1} ${measurement.unit === 'MG_DL' ? 'mg/dL' : 'mmol/L'}`
}

export function MetricsPage() {
  const [kind, setKind] = useState<VitalKind>('BP')
  const [value1, setValue1] = useState('')
  const [value2, setValue2] = useState('')
  const [unit, setUnit] = useState('MMHG')
  const [contextCode, setContextCode] = useState('RESTING')
  const [heightCm, setHeightCm] = useState('')
  const [replacesId, setReplacesId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [emergencyNotice, setEmergencyNotice] = useState<string | null>(null)

  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['health-metrics'],
    queryFn: () => metricsApi.list(),
  })

  const createMutation = useMutation({
    onMutate: () => { setFormError(null); setEmergencyNotice(null) },
    mutationFn: () => {
      if (!value1.trim()) {
        throw new Error('Vui lòng nhập giá trị đo.')
      }
      if (kind === 'BP' && !value2.trim()) {
        throw new Error('Vui lòng nhập huyết áp tâm trương (Diastolic).')
      }
      const parsed = vitalSchema.safeParse({
        kind,
        value1: Number(value1),
        value2: kind === 'BP' ? Number(value2) : null,
        unit,
        contextCode,
        recordedHeightCm: kind === 'WEIGHT' && heightCm.trim() ? Number(heightCm) : null,
      })
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Dữ liệu chỉ số không hợp lệ.')
      }
      return metricsApi.create({
        ...parsed.data,
        measuredAt: new Date().toISOString(),
        replacesId,
      })
    },
    onSuccess: (created) => {
      setFormError(null)
      setReplacesId(null)
      setValue1('')
      setValue2('')
      setHeightCm('')
      if (created.emergencyCritical) {
        setEmergencyNotice(created.emergencyGuidance ?? 'Chỉ số ở mức nguy kịch! Vui lòng gọi cấp cứu 115 hoặc đến ngay cơ sở y tế gần nhất.')
      } else {
        setEmergencyNotice(null)
      }
      toast(created.emergencyCritical
        ? 'CẢNH BÁO NGUY KỊCH: Vui lòng gọi cấp cứu 115 hoặc đến ngay cơ sở y tế gần nhất!'
        : created.assessment?.state === 'RED'
          ? 'Đã lưu chỉ số. Hệ thống ghi nhận Cảnh báo Đỏ theo ngưỡng cấu hình và đã thông báo bác sĩ.'
          : 'Đã ghi nhận chỉ số sức khỏe.')
      void qc.invalidateQueries({ queryKey: ['health-metrics'] })
      void qc.invalidateQueries({ queryKey: ['patient-progress'] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'Không thể lưu chỉ số.')),
  })

  function switchKind(next: VitalKind, previous?: VitalMeasurementView) {
    setKind(next)
    setReplacesId(previous?.id ?? null)
    setFormError(null)
    setUnit(previous?.unit ?? (next === 'BP' ? 'MMHG' : next === 'GLUCOSE' ? 'MMOL_L' : 'KG'))
    const defaultContext = next === 'BP' ? 'RESTING' : next === 'GLUCOSE' ? 'FASTING' : 'MORNING'
    setContextCode(previous?.contextCode && previous.contextCode in contextLabels ? previous.contextCode : defaultContext)
    setValue1(previous ? String(previous.value1) : '')
    setValue2(previous?.value2 != null ? String(previous.value2) : '')
    setHeightCm(previous?.recordedHeightCm ? String(previous.recordedHeightCm) : '')
  }

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/patient" />
  if (query.isError) return <ErrorState message="Chưa tải được lịch sử chỉ số sức khỏe." onRetry={() => void query.refetch()} />

  const latest = query.data.find(measurement => measurement.kind === kind)
  const replacedIds = new Set(query.data.flatMap(measurement => measurement.replacesId ? [measurement.replacesId] : []))

  return (
    <section className="grid gap-6">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-extrabold text-ink">Ghi nhận chỉ số sức khỏe</h1>
        <p className="mt-1 text-sm text-quiet">Chọn chỉ số và nhập kết quả bạn vừa đo.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          noValidate
          className="grid gap-4 rounded-2xl border border-line bg-paper p-5"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate()
          }}
        >
          <div className="health-vital-selector" role="group" aria-label="Chọn chỉ số sức khỏe">
            {vitalKinds.map(k => (
              <button key={k} type="button" aria-pressed={kind === k}
                onClick={() => { if (kind !== k) switchKind(k) }}>
                <HealthIllustration kind={vitalCards[k].art} />
                <span>{vitalCards[k].unitLabel}</span>
              </button>
            ))}
          </div>

          {replacesId && (
            <div className="flex items-center justify-between rounded-xl bg-accent px-3 py-2 text-sm text-ink">
              <span>Đang nhập bản ghi thay thế (giữ nguyên bản ghi cũ).</span>
              <Button type="button" variant="ghost" onClick={() => switchKind(kind)}>Hủy thay thế</Button>
            </div>
          )}

          {emergencyNotice && (
            <div role="alert" className="rounded-xl border-2 border-red-600 bg-red-50 p-4 text-sm font-bold text-red-900">
              <p className="text-base">🚨 Cảnh báo khẩn cấp — Gọi 115 ngay</p>
              <p className="mt-1 font-medium">{emergencyNotice}</p>
            </div>
          )}

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor="vital-v1">
                {kind === 'BP' ? 'Tâm thu (mmHg)' : kind === 'GLUCOSE' ? 'Giá trị đường huyết' : 'Cân nặng (kg)'}
              </label>
              <input id="vital-v1" type="number" step="0.1" value={value1} onChange={(e) => { setValue1(e.target.value); setFormError(null) }} />
            </div>

            {kind === 'BP' && (
              <div className="form-field">
                <label htmlFor="vital-v2">Tâm trương (mmHg)</label>
                <input id="vital-v2" type="number" step="0.1" value={value2} onChange={(e) => { setValue2(e.target.value); setFormError(null) }} />
              </div>
            )}

            {kind === 'GLUCOSE' && (
              <div className="form-field">
                <label htmlFor="vital-unit">Đơn vị</label>
                <select
                  id="vital-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
                >
                  <option value="MMOL_L">mmol/L</option>
                  <option value="MG_DL">mg/dL</option>
                </select>
              </div>
            )}

            {kind === 'WEIGHT' && (
              <div className="form-field">
                <label htmlFor="vital-height">Chiều cao ghi nhận (cm - tùy chọn)</label>
                <input id="vital-height" type="number" step="0.5" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
              </div>
            )}

            <div className="form-field sm:col-span-2">
              <label htmlFor="vital-context">Bối cảnh đo</label>
              <select
                id="vital-context"
                value={contextCode}
                onChange={(e) => setContextCode(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
              >
                {kind === 'BP' && (
                  <>
                    <option value="RESTING">Khi nghỉ</option>
                    <option value="MORNING">Buổi sáng</option>
                    <option value="EVENING">Buổi tối</option>
                  </>
                )}
                {kind === 'GLUCOSE' && (
                  <>
                    <option value="FASTING">Lúc đói</option>
                    <option value="POST_MEAL_2H">Sau ăn 2 giờ</option>
                    <option value="RANDOM">Bất kỳ</option>
                  </>
                )}
                {kind === 'WEIGHT' && (
                  <>
                    <option value="MORNING">Buổi sáng</option>
                    <option value="EVENING">Buổi tối</option>
                  </>
                )}
              </select>
            </div>
          </div>

          <div>
            <Button type="submit" disabled={createMutation.isPending}>Lưu chỉ số</Button>
          </div>
        </form>

        <aside className="health-vital-card" data-art={vitalCards[kind].art}>
          <div className="health-vital-card__description">
            <h2 className="text-lg font-bold">Lần đo gần nhất</h2>
            {latest ? (
              <>
                <p className="health-vital-card__number">{measurementLabel(latest)}</p>
                {latest.bmi != null && <p className="health-vital-card__label">BMI {latest.bmi.toFixed(1)}</p>}
                <p className="health-vital-card__label">{formatVietnamDateTime(latest.measuredAt)}{contextLabels[latest.contextCode] ? ` · ${contextLabels[latest.contextCode]}` : ''}</p>
              </>
            ) : <p className="health-vital-card__label">Chưa có lần đo nào cho chỉ số này.</p>}
          </div>
          <HealthIllustration className="health-vital-card__art" kind={vitalCards[kind].art} />
          {latest?.assessment?.state === 'RED' && <p className="health-vital-card__hint">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa</p>}
          {kind === 'WEIGHT' && <p className="health-vital-card__hint">Nhập chiều cao (cm) để tự động tính chỉ số BMI.</p>}
        </aside>
      </div>

      <section className="health-sheet" aria-labelledby="health-sheet-title">
        <header className="health-sheet__heading">
          <div>
            <h2 id="health-sheet-title" className="text-lg font-bold">Lịch sử chỉ số gần đây</h2>
            <Link className="text-link inline-flex min-h-11 items-center gap-1.5" to="/patient/progress">
              Xem biểu đồ tiến độ <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <HealthIllustration kind="report" />
        </header>
        {query.data.length === 0 ? (
          <div className="health-sheet__rows py-3"><EmptyState message="Chưa có bản ghi chỉ số nào." /></div>
        ) : (
          <ul className="health-sheet__rows">
            {query.data.map(m => (
            <li key={m.id} className="health-sheet__row">
              <div>
                <p className="font-bold text-ink">
                  {vitalCards[m.kind].title} {measurementLabel(m)}
                </p>
                <p className="text-sm text-quiet">{formatVietnamDateTime(m.measuredAt)}{contextLabels[m.contextCode] ? ` · ${contextLabels[m.contextCode]}` : ''}</p>
                {m.assessment?.state === 'RED' && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
                  </p>
                )}
              </div>
              <div className="health-sheet__actions">
                {m.replacesId && <StatusBadge label="Bản thay thế" tone="info" />}
                {replacedIds.has(m.id) && <StatusBadge label="Đã thay thế" tone="muted" />}
                {m.assessment && (
                  <StatusBadge
                    label={assessmentLabels[m.assessment.state]}
                    tone={m.assessment.state === 'RED' ? 'danger' : m.assessment.state === 'WITHIN_CONFIG' ? 'success' : 'muted'}
                  />
                )}
                {!replacedIds.has(m.id) && (
                  <Button variant="outline" onClick={() => { switchKind(m.kind, m); document.getElementById('vital-v1')?.focus() }}>
                    Thay thế
                  </Button>
                )}
              </div>
            </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}
