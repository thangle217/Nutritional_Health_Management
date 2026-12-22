import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { getActiveAssignments } from '@/features/assignments/api'
import { todayVietnamIso } from '@/features/journals/api'
import { apiClient, ApiError } from '@/services/apiClient'
import { isValidPrescription } from './validation'
import { PrescriptionMeals } from './PrescriptionMeals'
import './patient-plan.css'

type Row = Record<string, unknown>

interface DoctorPatientSummary {
  assignmentId: string
  patientId: string
  patientCode: number | null
  fullName: string
  status: string
  activeSlot: number | null
}

interface PrescriptionSummary {
  prescriptionId: string
  versionId: string
  versionNo: number
  patientId: string
  patientName: string
  patientCode: number | null
  assignmentId: string
  periodStart: string
  periodEnd: string
  prescriptionStatus: string
  versionStatus: string
  targetKcal: number
  proteinPercent: number
  carbPercent: number
  fatPercent: number
  waterMl: number
}

interface PrescriptionDetails {
  versionId: string
  days: { id: string; planDate: string; note: string | null }[]
  items: {
    id: string
    dayId: string
    slot: string
    foodVersionId: string
    foodName: string
    quantity: number
    unit: string
    warningCode: string | null
  }[]
}

const SLOT_LABELS: Record<string, string> = {
  BREAKFAST: 'Bữa sáng',
  AM_SNACK: 'Phụ sáng',
  LUNCH: 'Bữa trưa',
  PM_SNACK: 'Phụ chiều',
  DINNER: 'Bữa tối',
  EVENING_SNACK: 'Phụ tối',
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  ISSUED: 'Đã ban hành',
  PUBLISHED: 'Đã ban hành',
  ACTIVE: 'Đang áp dụng',
  PENDING_START: 'Sắp áp dụng',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
  STOPPED_EARLY: 'Dừng sớm',
  EXPIRED: 'Hết hạn',
}

interface CalendarDayRow {
  planDate: string
  dayId: string
  versionId: string
  prescriptionId: string
  targetKcal: number
  proteinPercent: number
  carbPercent: number
  fatPercent: number
  waterMl: number
  displayState: string
  items?: PrescriptionDetails['items']
}

function formatDateVi(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

function enumerateDates(startIso: string, endIso: string): string[] {
  if (!startIso || !endIso || startIso > endIso) return []
  const result: string[] = []
  const cur = new Date(`${startIso}T00:00:00Z`)
  const end = new Date(`${endIso}T00:00:00Z`)
  while (cur <= end && result.length < 31) {
    result.push(cur.toISOString().slice(0, 10))
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  return result
}

function normalizeUnit(raw: string) {
  const trimmed = raw.trim()
  if (trimmed.toLowerCase() === 'g') return 'G'
  if (trimmed.toLowerCase() === 'ml') return 'ML'
  return trimmed
}

const FOOD_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Đang dùng',
  RESTRICTED: 'Hạn chế',
  SUSPENDED: 'Đình chỉ',
}

const fieldInput =
  'min-h-11 w-full min-w-0 truncate rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

const message = (e: unknown) => (e ? (e as Error).message : '')

function DoctorPrescriptionEditor() {
  const { user } = useAuth()
  const toast = useToast()
  const client = useQueryClient()

  const [assignmentId, setAssignmentId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [targetKcal, setTargetKcal] = useState('1800')
  const [protein, setProtein] = useState('30')
  const [carb, setCarb] = useState('50')
  const [fat, setFat] = useState('20')
  const [waterMl, setWaterMl] = useState('2000')
  const [versionId, setVersionId] = useState('')
  const [prescriptionId, setPrescriptionId] = useState('')
  const [selectedDayId, setSelectedDayId] = useState('')
  const [planDate, setPlanDate] = useState('')
  const [sourceDate, setSourceDate] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [slot, setSlot] = useState('BREAKFAST')
  const [foodVersionId, setFoodVersionId] = useState('')
  const [quantity, setQuantity] = useState('100')
  const [unit, setUnit] = useState('G')
  const [warningCode, setWarningCode] = useState('')
  const [warningReason, setWarningReason] = useState('')
  const [patientInstruction, setPatientInstruction] = useState('')
  const [closeReason, setCloseReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const patientsQuery = useQuery({
    queryKey: ['prescription-patients', user?.role, user?.userId],
    queryFn: async () => {
      if (user?.role !== 'HEAD_DOCTOR') {
        return apiClient<{ content: DoctorPatientSummary[] }>('/doctors/me/patients?size=100')
      }
      const assignments = await getActiveAssignments()
      return { content: assignments.map(({ patientFullName, ...assignment }) => ({ ...assignment, fullName: patientFullName })) }
    },
    refetchOnMount: 'always',
  })

  const prescriptionsQuery = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => apiClient<PrescriptionSummary[]>('/prescriptions'),
  })

  const detailsQuery = useQuery({
    queryKey: ['prescription-details', versionId],
    queryFn: () => apiClient<PrescriptionDetails>(`/prescriptions/versions/${versionId}/details`),
    enabled: Boolean(versionId),
  })

  const foods = useQuery({
    queryKey: ['prescription-foods'],
    queryFn: () => apiClient<Row[]>('/foods'),
  })

  const valid = isValidPrescription(Number(targetKcal), Number(protein), Number(carb), Number(fat))

  const create = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () =>
      apiClient<{ id: string; prescriptionId: string; effectiveOn?: string }>('/prescriptions', {
        method: 'POST',
        body: {
          assignmentId,
          start,
          end,
          targetKcal: Number(targetKcal),
          proteinPercent: Number(protein),
          carbPercent: Number(carb),
          fatPercent: Number(fat),
          waterMl: Math.max(1, Number(waterMl) || 2000),
        },
      }),
    onSuccess: d => {
      setFormError(null)
      setVersionId(d.id)
      setPrescriptionId(d.prescriptionId)
      setSelectedDayId('')
      setPlanDate(start)
      setSourceDate(start)
      setTargetDate('')
      toast('Đã tạo phiếu thực đơn nháp.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
    },
    onError: err => setFormError(message(err)),
  })

  const addDay = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () => apiClient<{ id: string }>(`/prescriptions/versions/${versionId}/days`, { method: 'POST', body: { planDate } }),
    onSuccess: d => {
      setFormError(null)
      setSelectedDayId(d.id)
      if (!sourceDate) setSourceDate(planDate)
      toast('Đã thêm ngày vào phiếu thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setFormError(message(err)),
  })

  const addItem = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () =>
      apiClient(`/prescriptions/days/${selectedDayId}/items`, {
        method: 'POST',
        body: {
          slot,
          foodVersionId,
          quantity: Number(quantity),
          unit: normalizeUnit(unit) || 'G',
          warningCode: warningCode || null,
          warningReason: warningCode === 'RESTRICTED' ? warningReason : null,
          patientInstruction: warningCode === 'RESTRICTED' ? patientInstruction : null,
        },
      }),
    onSuccess: () => {
      setFormError(null)
      toast('Đã thêm món ăn vào ngày thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setFormError(message(err)),
  })

  const copyDay = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () =>
      apiClient(`/prescriptions/versions/${versionId}/days/copy`, {
        method: 'POST',
        body: { sourceDate, targetDate },
      }),
    onSuccess: () => {
      setFormError(null)
      toast('Đã sao chép thực đơn ngày.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setFormError(message(err)),
  })

  const copyToRemainingDays = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: async (targets: string[]) => {
      for (const date of targets) {
        await apiClient(`/prescriptions/versions/${versionId}/days/copy`, {
          method: 'POST',
          body: { sourceDate, targetDate: date },
        })
      }
      return targets.length
    },
    onSuccess: count => {
      setFormError(null)
      toast(`Đã sao chép thực đơn sang ${count} ngày còn lại trong kỳ.`)
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setFormError(message(err)),
  })

  const publish = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () => apiClient(`/prescriptions/versions/${versionId}/publish`, { method: 'POST' }),
    onSuccess: () => {
      setFormError(null)
      toast('Đã ban hành phiếu thực đơn cho bệnh nhân.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setFormError(message(err)),
  })

  const close = useMutation({
    onMutate: () => setFormError(null),
    mutationFn: () =>
      apiClient(`/prescriptions/${prescriptionId}/close`, {
        method: 'POST',
        body: { status: 'STOPPED_EARLY', reason: closeReason.trim() },
      }),
    onSuccess: () => {
      setFormError(null)
      setCloseReason('')
      toast('Đã dừng sớm phiếu thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
    },
    onError: err => setFormError(message(err)),
  })

  const error = formError
  const allPatients = patientsQuery.data?.content ?? []
  const trackedPatients = allPatients.filter(p => p.status === 'TRACKING')
  const pausedOrSuspendedCount = allPatients.filter(
    p => p.status === 'PAUSED' || p.status === 'AUTO_SUSPENDED' || p.status === 'WAITING_CAPACITY',
  ).length
  const existingPrescriptions = prescriptionsQuery.data ?? []
  const activePrescription = existingPrescriptions.find(p => p.versionId === versionId)
  const days = detailsQuery.data?.days ?? []
  const items = detailsQuery.data?.items ?? []
  const existingDaySet = new Set(days.map(d => d.planDate))
  const hasSourceDay = Boolean(sourceDate) && existingDaySet.has(sourceDate)
  const isDraft = !activePrescription || activePrescription.versionStatus === 'DRAFT'
  const canStop = Boolean(
    prescriptionId &&
      closeReason.trim() &&
      activePrescription &&
      (activePrescription.prescriptionStatus === 'ISSUED' || activePrescription.prescriptionStatus === 'EXPIRED'),
  )
  const remainingDates = activePrescription
    ? enumerateDates(activePrescription.periodStart, activePrescription.periodEnd).filter(
        d => d !== sourceDate && !existingDaySet.has(d),
      )
    : []

  return (
    <section className="grid gap-5">
      <header className="portal-banner">
        <CalendarDays aria-hidden="true" className="text-pine" />
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold text-ink">Soạn phiếu chỉ định thực đơn</h1>
          <p className="text-sm text-quiet">Phiếu áp dụng 7–30 ngày, 6 khung bữa và kiểm soát dị ứng tự động.</p>
        </div>
      </header>

      <form
        noValidate
        className="feature-card grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          if (!assignmentId) {
            setFormError('Vui lòng chọn bệnh nhân đang theo dõi.')
            return
          }
          if (!start || !end) {
            setFormError('Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc.')
            return
          }
          setFormError(null)
          create.mutate()
        }}
      >
        <div className="form-field">
          <label htmlFor="presc-patient">Bệnh nhân phụ trách (đang theo dõi)</label>
          <select
            id="presc-patient"
            className={fieldInput}
            value={assignmentId}
            onChange={e => setAssignmentId(e.target.value)}
          >
            <option value="">-- Chọn bệnh nhân --</option>
            {trackedPatients.map(p => (
              <option key={p.assignmentId} value={p.assignmentId}>
                BN-{p.patientCode ?? '—'} · {p.fullName} (Suất #{p.activeSlot ?? '—'})
              </option>
            ))}
          </select>
          {patientsQuery.isLoading && (
            <p className="text-xs text-quiet">Đang tải danh sách bệnh nhân phụ trách…</p>
          )}
          {patientsQuery.isError && (
            <p className="form-error" role="alert">
              Không tải được danh sách bệnh nhân phụ trách. Vui lòng thử tải lại trang.
            </p>
          )}
          {!patientsQuery.isLoading && !patientsQuery.isError && trackedPatients.length === 0 && (
            <p className="rounded-xl border border-[#fcd34d] bg-[#fef3c7] px-3 py-2 text-xs font-medium text-ink">
              {pausedOrSuspendedCount > 0 ? (
                <>
                  Hiện chưa có bệnh nhân nào ở trạng thái Đang theo dõi (có{' '}
                  <strong>{pausedOrSuspendedCount}</strong> ca đang tạm dừng / tự tạm ngưng). Hãy phục hồi ca tại{' '}
                  <Link
                    to={user?.role === 'HEAD_DOCTOR' ? '/head-doctor/assignments' : '/doctor/tracking-pauses'}
                    className="whitespace-nowrap font-bold text-pine underline"
                  >
                    {user?.role === 'HEAD_DOCTOR' ? 'Quản lý phân công' : 'Tạm dừng theo dõi'}
                  </Link>
                  .
                </>
              ) : (
                <>
                  Bạn chưa phụ trách trực tiếp bệnh nhân nào đang theo dõi.{' '}
                  {user?.role === 'HEAD_DOCTOR' ? (
                    <Link to="/head-doctor/assignments" className="font-bold text-pine underline">
                      Đi tới Quản lý phân công
                    </Link>
                  ) : (
                    'Vui lòng chờ Trưởng khoa phân công ca.'
                  )}
                </>
              )}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="form-field">
            <label htmlFor="presc-start">Ngày bắt đầu</label>
            <input id="presc-start" type="date" value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="presc-end">Ngày kết thúc</label>
            <input id="presc-end" type="date" value={end} onChange={e => setEnd(e.target.value)} />
          </div>
        </div>

        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="form-field">
            <label htmlFor="presc-kcal">Mục tiêu năng lượng (kcal)</label>
            <input id="presc-kcal" type="number" min="1" value={targetKcal} onChange={e => setTargetKcal(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="presc-pro">Đạm (%)</label>
            <input id="presc-pro" type="number" min="0" max="100" value={protein} onChange={e => setProtein(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="presc-carb">Tinh bột (%)</label>
            <input id="presc-carb" type="number" min="0" max="100" value={carb} onChange={e => setCarb(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="presc-fat">Chất béo (%)</label>
            <input id="presc-fat" type="number" min="0" max="100" value={fat} onChange={e => setFat(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="presc-water">Mục tiêu nước (ml)</label>
            <input id="presc-water" type="number" min="200" step="100" value={waterMl} onChange={e => setWaterMl(e.target.value)} />
          </div>
        </div>

        {!valid && <p className="form-error">Tổng tỷ lệ Đạm + Tinh bột + Chất béo phải bằng 100% và năng lượng &gt; 0.</p>}
        <div>
          <Button type="submit" disabled={create.isPending || !valid}>Tạo phiếu nháp</Button>
        </div>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}

      {existingPrescriptions.length > 0 && (
        <section className="feature-card grid gap-3">
          <h2 className="text-lg font-bold text-ink">Phiếu thực đơn hiện có ({existingPrescriptions.length})</h2>
          <div className="grid gap-2">
            {existingPrescriptions.map(p => (
              <div
                key={p.versionId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream-soft p-3 text-sm"
              >
                <div>
                  <p className="font-bold text-ink">
                    BN-{p.patientCode ?? '—'} · {p.patientName} (v{p.versionNo})
                  </p>
                  <p className="text-xs text-quiet">
                    {formatDateVi(p.periodStart)} &rarr; {formatDateVi(p.periodEnd)} · {Number(p.targetKcal)} kcal · Nước {p.waterMl} ml
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label={STATUS_LABELS[p.prescriptionStatus] ?? p.prescriptionStatus}
                    tone={p.prescriptionStatus === 'ISSUED' ? 'success' : p.prescriptionStatus === 'DRAFT' ? 'warning' : 'muted'}
                  />
                  <Button
                    type="button"
                    variant={versionId === p.versionId ? 'primary' : 'outline'}
                    className="min-h-9 px-3 py-1.5 text-xs"
                    onClick={() => {
                      setVersionId(p.versionId)
                      setPrescriptionId(p.prescriptionId)
                      setSelectedDayId('')
                      setPlanDate(p.periodStart)
                      setSourceDate(p.periodStart)
                      setTargetDate('')
                      setFormError(null)
                    }}
                  >
                    {versionId === p.versionId ? 'Đang mở' : 'Chi tiết / Soạn'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {versionId && (
        <section className="feature-card grid gap-4">
          <h2 className="text-xl font-bold text-ink">Soạn ngày và khung bữa</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input className={fieldInput} type="date" aria-label="Ngày trong phiếu" value={planDate} onChange={e => setPlanDate(e.target.value)} />
            <Button type="button" onClick={() => addDay.mutate()} disabled={!isDraft || !planDate || addDay.isPending}>
              Thêm ngày
            </Button>
            <select
              aria-label="Chọn ngày đã tạo"
              className={fieldInput}
              value={selectedDayId}
              onChange={e => setSelectedDayId(e.target.value)}
            >
              <option value="">Chọn ngày ({days.length})</option>
              {days.map(d => (
                <option key={d.id} value={d.id}>{formatDateVi(d.planDate)}</option>
              ))}
            </select>
          </div>

          {selectedDayId && (
            <div className="grid gap-3 rounded-xl border border-line bg-cream-soft p-4 sm:grid-cols-2 lg:grid-cols-3">
              <select aria-label="Khung bữa" className={fieldInput} value={slot} onChange={e => setSlot(e.target.value)}>
                {Object.entries(SLOT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
              <select
                aria-label="Chọn món ăn"
                className={fieldInput}
                value={foodVersionId}
                onChange={e => {
                  const nextId = e.target.value
                  setFoodVersionId(nextId)
                  const selected = (foods.data ?? []).find(f => String(f.id) === nextId)
                  if (selected?.baseUnit) {
                    setUnit(normalizeUnit(String(selected.baseUnit)))
                  }
                }}
              >
                <option value="">Chọn món ăn</option>
                {(foods.data ?? []).map(f => (
                  <option key={String(f.id)} value={String(f.id)}>
                    {String(f.name)} · {FOOD_STATUS_LABELS[String(f.foodStatus)] ?? String(f.foodStatus)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input className={fieldInput} value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="Số lượng" />
                <input className={fieldInput} value={unit} onChange={e => setUnit(e.target.value)} placeholder="Đơn vị G/ML" />
              </div>
              <select aria-label="Cảnh báo món" className={fieldInput} value={warningCode} onChange={e => setWarningCode(e.target.value)}>
                <option value="">Không cảnh báo</option>
                <option value="RESTRICTED">Món hạn chế</option>
                <option value="CRITICAL">Dị ứng nghiêm trọng</option>
              </select>
              {warningCode === 'RESTRICTED' && (
                <>
                  <input className={fieldInput} value={warningReason} onChange={e => setWarningReason(e.target.value)} placeholder="Lý do hạn chế" />
                  <input className={fieldInput} value={patientInstruction} onChange={e => setPatientInstruction(e.target.value)} placeholder="Hướng dẫn bệnh nhân" />
                </>
              )}
              <div>
                <Button type="button" onClick={() => addItem.mutate()} disabled={!isDraft || !foodVersionId || addItem.isPending}>
                  Thêm món
                </Button>
              </div>
            </div>
          )}

          {days.length > 0 && (
            <div className="grid gap-2">
              {days.map(d => {
                const dayItems = items.filter(it => it.dayId === d.id)
                return (
                  <div key={d.id} className="rounded-xl border border-line bg-cream-soft p-3 text-xs">
                    <p className="font-bold text-ink">Ngày {formatDateVi(d.planDate)} ({dayItems.length} món)</p>
                    {dayItems.length > 0 && (
                      <ul className="mt-1 grid gap-1 text-quiet">
                        {dayItems.map(it => (
                          <li key={it.id}>
                            {SLOT_LABELS[it.slot] ?? it.slot}: <strong className="text-ink">{it.foodName}</strong> ({it.quantity} {it.unit})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={fieldInput} type="date" aria-label="Ngày nguồn" value={sourceDate} onChange={e => setSourceDate(e.target.value)} />
            <input className={fieldInput} type="date" aria-label="Ngày đích" value={targetDate} onChange={e => setTargetDate(e.target.value)} />
            <Button type="button" variant="outline" onClick={() => copyDay.mutate()} disabled={!isDraft || !hasSourceDay || !targetDate || copyDay.isPending}>
              Sao chép ngày
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => copyToRemainingDays.mutate(remainingDates)}
              disabled={!isDraft || !hasSourceDay || remainingDates.length === 0 || copyToRemainingDays.isPending}
            >
              {copyToRemainingDays.isPending ? 'Đang sao chép...' : `Chép sang ${remainingDates.length} ngày còn lại`}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ConfirmDialog
              trigger={<Button type="button" disabled={!isDraft || publish.isPending}>Ban hành</Button>}
              title="Ban hành phiếu thực đơn?"
              description="Phiếu sẽ được áp dụng cho bệnh nhân theo từng ngày và kiểm tra xung đột dị ứng."
              confirmLabel="Xác nhận ban hành"
              onConfirm={() => publish.mutate()}
            />
            <input
              className="min-h-11 flex-1 rounded-xl border border-input bg-cream px-3 text-sm text-ink"
              value={closeReason}
              onChange={e => setCloseReason(e.target.value)}
              placeholder="Lý do dừng sớm phiếu..."
            />
            <ConfirmDialog
              trigger={
                <Button type="button" variant="outline" disabled={!canStop || close.isPending}>
                  Dừng sớm
                </Button>
              }
              title="Dừng sớm phiếu thực đơn?"
              description="Các ngày chưa diễn ra sẽ được gỡ khỏi lịch áp dụng của bệnh nhân."
              confirmLabel="Xác nhận dừng"
              onConfirm={() => close.mutate()}
            />
          </div>
          <p className="text-sm text-quiet">
            Món đang bị đình chỉ hoặc dị ứng nghiêm trọng/chưa rõ mức độ đã xác nhận sẽ được hệ thống tự động chặn.
          </p>
        </section>
      )}

      <p className="text-sm text-quiet">
        <ShieldAlert className="mr-1 inline" size={16} />
        Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.
      </p>
    </section>
  )
}

const calendarNumber = new Intl.NumberFormat('vi-VN')

function PatientPrescriptionCalendar() {
  const [dayId, setDayId] = useState('')
  const query = useQuery({
    queryKey: ['prescription-calendar'],
    queryFn: () => apiClient<CalendarDayRow[]>('/prescriptions/my-calendar'),
  })
  if (query.isLoading) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState />
  if (query.error) return <ErrorState message={(query.error as Error).message} onRetry={() => void query.refetch()} />
  const rows = query.data ?? []
  const today = todayVietnamIso()
  const selected = rows.find(row => row.dayId === dayId)
    ?? rows.find(row => row.planDate === today)
    ?? rows.find(row => row.displayState === 'ACTIVE' || row.displayState === 'PENDING_START')
    ?? rows.at(-1)
  const dayIndex = selected ? rows.indexOf(selected) : -1
  return (
    <section className="patient-plan">
      <header className="patient-plan__header">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Thực đơn cá nhân</h1>
          <p className="mt-1 text-sm">Bữa ăn và mục tiêu dinh dưỡng theo ngày trong phiếu của bác sĩ.</p>
          <Link className="patient-plan__directory" to="/patient/foods">Tra cứu món ăn</Link>
        </div>
        <HealthIllustration kind="meal" />
      </header>
      {!selected ? (
        <EmptyState message="Chưa có phiếu chỉ định được ban hành." />
      ) : (
        <>
          <div className="patient-plan__calendar">
            <div className="patient-plan__dates" role="group" aria-label="Lịch thực đơn">
              <Button type="button" variant="outline" aria-label="Ngày thực đơn trước" disabled={dayIndex <= 0}
                onClick={() => { const row = rows[dayIndex - 1]; if (row) setDayId(row.dayId) }}><ChevronLeft size={17} aria-hidden="true" /></Button>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">
              Ngày áp dụng
              <select className={fieldInput} value={selected.dayId} onChange={event => setDayId(event.target.value)}>
                {rows.map(row => <option key={row.dayId} value={row.dayId}>{formatDateVi(row.planDate)}</option>)}
              </select>
            </label>
              <Button type="button" variant="outline" aria-label="Ngày thực đơn sau" disabled={dayIndex >= rows.length - 1}
                onClick={() => { const row = rows[dayIndex + 1]; if (row) setDayId(row.dayId) }}><ChevronRight size={17} aria-hidden="true" /></Button>
            </div>
            <StatusBadge label={STATUS_LABELS[selected.displayState] ?? selected.displayState}
              tone={selected.displayState === 'ACTIVE' ? 'success' : selected.displayState === 'PENDING_START' ? 'info' : 'muted'} />
          </div>
          <div className="patient-plan__layout">
            <PrescriptionMeals key={selected.dayId} date={selected.planDate} items={selected.items ?? []} />
            <aside className="patient-plan__targets" aria-label="Mục tiêu trong ngày">
              <h2>Mục tiêu trong ngày</h2>
          <dl className="health-plan-targets">
            <div>
              <HealthIllustration kind="energy" /><dt>Mục tiêu năng lượng</dt><dd>{calendarNumber.format(selected.targetKcal)} kcal</dd>
            </div>
            <div>
              <HealthIllustration kind="water" /><dt>Mục tiêu nước</dt><dd>{calendarNumber.format(selected.waterMl)} ml</dd>
            </div>
          </dl>
          <section className="health-plan-macros">
            <h3 className="font-bold">Tỷ lệ các chất dinh dưỡng</h3>
            <div className="health-plan-macros__bar" aria-hidden="true">
              <span style={{ width: `${selected.proteinPercent}%` }} />
              <span style={{ width: `${selected.carbPercent}%` }} />
              <span style={{ width: `${selected.fatPercent}%` }} />
            </div>
            <dl>
              <div><dt>Đạm</dt><dd>{selected.proteinPercent}%</dd></div>
              <div><dt>Tinh bột</dt><dd>{selected.carbPercent}%</dd></div>
              <div><dt>Chất béo</dt><dd>{selected.fatPercent}%</dd></div>
            </dl>
          </section>
            </aside>
          </div>
        </>
      )}
    </section>
  )
}

export function PrescriptionsPage() {
  const { user } = useAuth()
  return user?.role === 'PATIENT' ? <PatientPrescriptionCalendar /> : <DoctorPrescriptionEditor />
}
