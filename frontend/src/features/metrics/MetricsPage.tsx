import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { BathroomScaleSVG, BloodPressureMonitorSVG, GlucometerSVG } from '@/components/VitalWidgets'
import { ApiError } from '@/services/apiClient'
import { metricsApi } from './api'
import type { VitalKind, VitalMeasurementView } from './api'

const vitalSchema = z.object({
  kind: z.enum(['WEIGHT', 'BP', 'GLUCOSE']),
  value1: z.number().positive('Giá trị phải lớn hơn 0'),
  value2: z.number().positive('Giá trị phải lớn hơn 0').nullable(),
  unit: z.string().min(1),
  contextCode: z.string().min(1),
  recordedHeightCm: z.number().positive().nullable(),
}).superRefine((val, ctx) => {
  if (val.kind === 'BP') {
    if (val.value2 == null) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp bắt buộc nhập đủ Tâm thu và Tâm trương', path: ['value2'] })
    } else if (val.value1 < val.value2) {
      ctx.addIssue({ code: 'custom', message: 'Huyết áp tâm thu (Systolic) phải >= tâm trương (Diastolic)', path: ['value1'] })
    }
  }
})

const GLUCOSE_CONTEXT_LABELS: Record<string, string> = {
  FASTING: 'Lúc đói',
  POST_MEAL_2H: 'Sau ăn 2 giờ',
  RANDOM: 'Bất kỳ',
}

const ALL_CONTEXT_LABELS: Record<string, string> = {
  RESTING: 'Nghỉ ngơi',
  MORNING: 'Buổi sáng',
  EVENING: 'Buổi tối',
  FASTING: 'Lúc đói',
  POST_MEAL_2H: 'Sau ăn 2 giờ',
  RANDOM: 'Bất kỳ',
}

const UNIT_LABELS: Record<string, string> = {
  MMHG: 'mmHg',
  MMOL_L: 'mmol/L',
  MG_DL: 'mg/dL',
  KG: 'kg',
}

const ASSESSMENT_LABELS: Record<string, string> = {
  RED: 'Cảnh báo Đỏ',
  WITHIN_CONFIG: 'Trong ngưỡng',
  REVIEW_REQUIRED: 'Chưa có ngưỡng',
  NOT_APPLICABLE: 'Theo dõi',
}

function toMmolL(value: number, unit: string) {
  return unit === 'MG_DL' ? Number((value / 18).toFixed(1)) : value
}

export function MetricsPage() {
  const [kind, setKind] = useState<VitalKind>('BP')
  const [value1, setValue1] = useState('120')
  const [value2, setValue2] = useState('80')
  const [unit, setUnit] = useState('MMHG')
  const [contextCode, setContextCode] = useState('RESTING')
  const [heightCm, setHeightCm] = useState('')
  const [replacesId, setReplacesId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const toast = useToast()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ['health-metrics'],
    queryFn: () => metricsApi.list(),
  })

  const progressQuery = useQuery({
    queryKey: ['patient-progress', 30],
    queryFn: () => metricsApi.myProgress(30),
  })

  const createMutation = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () => {
      const parsed = vitalSchema.safeParse({
        kind,
        value1: Number(value1),
        value2: kind === 'BP' ? Number(value2) : null,
        unit,
        contextCode,
        recordedHeightCm: kind === 'WEIGHT' && heightCm.trim() ? Number(heightCm) : null,
      })
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? 'Dữ liệu chỉ số không hợp lệ')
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
      toast(created.assessment?.state === 'RED'
        ? 'Đã lưu chỉ số. Hệ thống ghi nhận Cảnh báo Đỏ theo ngưỡng cấu hình và đã thông báo bác sĩ.'
        : 'Đã ghi nhận chỉ số sức khỏe.')
      void qc.invalidateQueries({ queryKey: ['health-metrics'] })
      void qc.invalidateQueries({ queryKey: ['patient-progress'] })
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : (err instanceof Error ? err.message : 'Không thể lưu chỉ số.')),
  })

  function switchKind(next: VitalKind) {
    setKind(next)
    setFormError(null)
    if (next === 'BP') {
      setUnit('MMHG')
      setContextCode('RESTING')
      setValue1('120')
      setValue2('80')
    } else if (next === 'GLUCOSE') {
      setUnit('MMOL_L')
      setContextCode('FASTING')
      setValue1('5.4')
      setValue2('')
    } else {
      setUnit('KG')
      setContextCode('MORNING')
      setValue1('62')
      setValue2('')
    }
  }

  function startReplace(m: VitalMeasurementView) {
    setKind(m.kind)
    setFormError(null)
    setReplacesId(m.id)
    setUnit(m.unit)
    setContextCode(m.contextCode)
    setValue1(String(m.value1))
    setValue2(m.value2 != null ? String(m.value2) : '')
    setHeightCm(m.recordedHeightCm != null ? String(m.recordedHeightCm) : '')
  }

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/patient" />
  if (query.isError) return <ErrorState message="Chưa tải được lịch sử chỉ số sức khỏe." onRetry={() => void query.refetch()} />

  const num1 = Number(value1) || 0
  const num2 = Number(value2) || 0

  const weightMeasurements = query.data.filter(m => m.kind === 'WEIGHT')
  const progressWeights = progressQuery.data?.weightSeries ?? []
  const weightHistory = progressWeights.length > 0
    ? [...progressWeights].reverse().map(p => Number(p.weightKg))
    : weightMeasurements.map(m => Number(m.value1))
  const [latestWeight, previousWeight] = weightHistory
  const weightDeltaKg = latestWeight != null && previousWeight != null
    ? Number((latestWeight - previousWeight).toFixed(1))
    : 0

  const enteredHeightCm = heightCm.trim() ? Number(heightCm) : null
  const latestRecordedHeightCm = weightMeasurements.find(m => m.recordedHeightCm != null && m.recordedHeightCm > 0)?.recordedHeightCm ?? null
  const latestProgressBmi = [...progressWeights].reverse().find(p => p.bmi != null)?.bmi ?? null
  const latestRecordedBmi = weightMeasurements.find(m => m.bmi != null)?.bmi ?? null
  const heightForCalc = enteredHeightCm && enteredHeightCm > 0 ? enteredHeightCm : latestRecordedHeightCm
  const resolvedBmi = heightForCalc && num1 > 0
    ? Number((num1 / Math.pow(heightForCalc / 100, 2)).toFixed(1))
    : (latestProgressBmi ?? latestRecordedBmi)

  const progressGlucose = progressQuery.data?.glucoseSeries ?? []
  const glucoseHistory = progressGlucose.length > 0
    ? [...progressGlucose].reverse().map(p => toMmolL(Number(p.value), p.unit))
    : query.data.filter(m => m.kind === 'GLUCOSE').map(m => toMmolL(Number(m.value1), m.unit))
  const glucoseDisplayValue = toMmolL(num1, unit)
  const glucoseContextLabel = GLUCOSE_CONTEXT_LABELS[contextCode] ?? contextCode

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-line bg-paper p-5">
        <h1 className="text-2xl font-extrabold text-ink">Ghi nhận chỉ số sức khỏe</h1>
        <p className="mt-1 text-sm text-quiet">
          Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa. Mọi bản ghi thay thế đều giữ nguyên dữ liệu gốc.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          className="grid gap-4 rounded-2xl border border-line bg-paper p-5"
          onSubmit={(e) => {
            e.preventDefault()
            createMutation.mutate()
          }}
        >
          <div className="flex flex-wrap gap-2">
            {(['BP', 'GLUCOSE', 'WEIGHT'] as VitalKind[]).map(k => (
              <Button key={k} type="button" variant={kind === k ? 'primary' : 'outline'} onClick={() => switchKind(k)}>
                {k === 'BP' ? 'Huyết áp (mmHg)' : k === 'GLUCOSE' ? 'Đường huyết' : 'Cân nặng (kg)'}
              </Button>
            ))}
          </div>

          {replacesId && (
            <div className="flex items-center justify-between rounded-xl bg-accent px-3 py-2 text-sm text-ink">
              <span>Đang nhập bản ghi thay thế (giữ nguyên bản ghi cũ).</span>
              <Button type="button" variant="ghost" onClick={() => setReplacesId(null)}>Hủy thay thế</Button>
            </div>
          )}

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor="vital-v1">
                {kind === 'BP' ? 'Tâm thu (Systolic - mmHg)' : kind === 'GLUCOSE' ? 'Giá trị đường huyết' : 'Cân nặng (kg)'}
              </label>
              <input id="vital-v1" type="number" step="0.1" value={value1} onChange={(e) => { setValue1(e.target.value); if (formError) setFormError(null) }} />
            </div>

            {kind === 'BP' && (
              <div className="form-field">
                <label htmlFor="vital-v2">Tâm trương (Diastolic - mmHg)</label>
                <input id="vital-v2" type="number" step="0.1" value={value2} onChange={(e) => { setValue2(e.target.value); if (formError) setFormError(null) }} />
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
                    <option value="RESTING">Nghỉ ngơi</option>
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

        <aside className="flex flex-col items-stretch justify-center gap-2 rounded-2xl border border-line bg-paper p-5">
          {kind === 'BP' && (
            <BloodPressureMonitorSVG
              sys={num1}
              dia={num2}
              statusLabel={num1 >= 140 || num2 >= 90 ? 'Cần chú ý' : 'Trong ngưỡng'}
              tone={num1 >= 140 || num2 >= 90 ? 'danger' : 'success'}
            />
          )}
          {kind === 'GLUCOSE' && (
            <GlucometerSVG
              value={glucoseDisplayValue}
              context={glucoseContextLabel}
              history={glucoseHistory}
            />
          )}
          {kind === 'WEIGHT' && (
            resolvedBmi != null ? (
              <BathroomScaleSVG
                weightKg={num1}
                bmi={resolvedBmi}
                deltaKg={weightDeltaKg}
                history={weightHistory}
              />
            ) : (
              <div className="vital-dark-card" role="group" aria-label={`Cân nặng ${num1} kg, chưa có BMI`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-paper">Cân nặng &amp; BMI</span>
                  <StatusBadge label="BMI --" tone="muted" />
                </div>
                <div className="vital-float-pill">
                  <div className="text-xs font-semibold text-quiet">Cân nặng (WT)</div>
                  <div className="mt-1 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                    {num1.toFixed(1)} <span className="text-sm font-bold text-quiet">kg</span>
                  </div>
                  <p className="mt-2 text-xs text-quiet">Nhập chiều cao (cm) để tự động tính chỉ số BMI.</p>
                </div>
              </div>
            )
          )}
          <p className="text-center text-xs text-muted-foreground">
            Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
          </p>
        </aside>
      </div>

      <div className="grid gap-3">
        <h2 className="text-lg font-bold text-ink">Lịch sử chỉ số gần đây</h2>
        {query.data.length === 0 ? (
          <EmptyState message="Chưa có bản ghi chỉ số nào." />
        ) : (() => {
          const replacedIds = new Set(query.data.map(item => item.replacesId).filter((id): id is string => Boolean(id)))
          return query.data.map(m => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
              <div>
                <p className="font-bold text-ink">
                  {m.kind === 'BP' ? `Huyết áp ${m.value1}/${m.value2} mmHg`
                    : m.kind === 'GLUCOSE' ? `Đường huyết ${m.value1} ${UNIT_LABELS[m.unit] ?? m.unit}`
                    : `Cân nặng ${m.value1} kg${m.bmi ? ` (BMI ${m.bmi})` : ''}`}
                </p>
                <p className="text-xs text-quiet">
                  Bối cảnh: {ALL_CONTEXT_LABELS[m.contextCode] ?? m.contextCode} • Đo lúc: {new Date(m.measuredAt).toLocaleString('vi-VN')}
                </p>
                {m.assessment?.state === 'RED' && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {m.replacesId && <StatusBadge label="Bản thay thế" tone="info" />}
                {replacedIds.has(m.id) && <StatusBadge label="Đã thay thế" tone="muted" />}
                {m.assessment && (
                  <StatusBadge
                    label={ASSESSMENT_LABELS[m.assessment.state] ?? m.assessment.state}
                    tone={m.assessment.state === 'RED' ? 'danger' : m.assessment.state === 'WITHIN_CONFIG' ? 'success' : 'muted'}
                  />
                )}
                <Button variant="ghost" onClick={() => startReplace(m)}>
                  Thay thế
                </Button>
              </div>
            </div>
          ))
        })()}
      </div>
    </section>
  )
}
