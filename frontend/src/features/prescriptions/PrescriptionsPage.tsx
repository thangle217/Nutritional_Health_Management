import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CalendarDays, Printer, ShieldAlert, Trash2, Wand2 } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FoodCombobox, type FoodComboboxOption } from '@/components/shared/FoodCombobox'
import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { StatusBadge } from '@/components/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { getActiveAssignments } from '@/features/assignments/api'
import type { DrugFoodInteractionView } from '@/features/declarations/MedicationsSection'
import { todayVietnamIso } from '@/features/journals/api'
import { apiClient, ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import { calculateFoodNutrition, type CalculableFood } from '@/utils/nutritionCalc'
import { isValidPrescription } from './validation'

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

interface PrescriptionItemView {
  id: string
  dayId: string
  slot: string
  foodVersionId: string
  foodName: string
  quantity: number
  unit: string
  warningCode: string | null
  warningReason?: string | null
  patientInstruction?: string | null
  kcal?: number | null
  proteinG?: number | null
  carbG?: number | null
  fatG?: number | null
  sugarG?: number | null
  sodiumMg?: number | null
  glycemicIndex?: number | null
}

interface PrescriptionDetails {
  versionId: string
  patientId?: string
  effectiveOn?: string
  throughDate?: string
  status?: string
  targetKcal?: number
  proteinPercent?: number
  carbPercent?: number
  fatPercent?: number
  waterMl?: number
  days: { id: string; planDate: string; note: string | null }[]
  items: PrescriptionItemView[]
}

interface TemplateOption {
  id: string
  name: string
  versionNo: number
  status: string
}

interface ApplyTemplateResult {
  daysAdded: number
  itemsAdded: number
  skippedItems: string[]
}

interface FoodSafetyAlert {
  foodVersionId: string
  level: 'BLOCKED' | 'WARNING'
  reasonCode: string
  summary: string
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
  items?: PrescriptionItemView[]
}

function countDaysInclusive(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 0
  const s = new Date(`${startIso}T00:00:00Z`).getTime()
  const e = new Date(`${endIso}T00:00:00Z`).getTime()
  return Math.floor((e - s) / 86_400_000) + 1
}

const PERIOD_PRESETS = [
  { label: '+1 tuần (7 ngày)', days: 7 },
  { label: '+10 ngày', days: 10 },
  { label: '+2 tuần (14 ngày)', days: 14 },
  { label: '+3 tuần (21 ngày)', days: 21 },
  { label: '+1 tháng (30 ngày)', days: 30 },
] as const

function addDaysIso(startIso: string, deltaDays: number): string {
  const d = new Date(`${startIso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return startIso
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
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

function formatUnitLabel(raw: string): string {
  return raw.replace(/_/g, ' ').toLowerCase()
}

function normalizeUnit(raw: string) {
  const trimmed = raw.trim()
  if (trimmed.toLowerCase() === 'g') return 'G'
  if (trimmed.toLowerCase() === 'ml') return 'ML'
  return trimmed
}

function computeDayTotals(dayItems: PrescriptionItemView[]) {
  let kcal = 0
  let proteinG = 0
  let carbG = 0
  let fatG = 0
  let sugarG = 0
  let sodiumMg = 0
  let maxGi = 0
  for (const it of dayItems) {
    kcal += Number(it.kcal ?? 0)
    proteinG += Number(it.proteinG ?? 0)
    carbG += Number(it.carbG ?? 0)
    fatG += Number(it.fatG ?? 0)
    sugarG += Number(it.sugarG ?? 0)
    sodiumMg += Number(it.sodiumMg ?? 0)
    if (it.glycemicIndex != null && Number(it.glycemicIndex) > maxGi) {
      maxGi = Number(it.glycemicIndex)
    }
  }
  const macroKcal = proteinG * 4 + carbG * 4 + fatG * 9
  const proPct = macroKcal > 0 ? Math.round((proteinG * 4 * 100) / macroKcal) : 0
  const carbPct = macroKcal > 0 ? Math.round((carbG * 4 * 100) / macroKcal) : 0
  const fatPct = macroKcal > 0 ? Math.round((fatG * 9 * 100) / macroKcal) : 0
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(proteinG * 10) / 10,
    carbG: Math.round(carbG * 10) / 10,
    fatG: Math.round(fatG * 10) / 10,
    sugarG: Math.round(sugarG * 10) / 10,
    sodiumMg: Math.round(sodiumMg),
    maxGi: Math.round(maxGi),
    proPct,
    carbPct,
    fatPct,
  }
}

const FOOD_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Đang dùng',
  RESTRICTED: 'Hạn chế',
  SUSPENDED: 'Đình chỉ',
}

const fieldInput =
  'h-11 min-h-11 w-full min-w-0 truncate rounded-xl border border-input bg-cream px-3 py-2 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper'

const WARNING_CODE_LABELS: Record<string, string> = {
  RESTRICTED: 'Hạn chế',
  ALLERGY_REVIEW: 'Lưu ý dị ứng',
}

const message = (e: unknown) => (e ? (e as Error).message : '')

function DoctorPrescriptionEditor() {
  const { user } = useAuth()
  const toast = useToast()
  const client = useQueryClient()
  const detailSectionRef = useRef<HTMLElement>(null)
  const shouldScrollDetailRef = useRef(false)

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
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [skippedNotes, setSkippedNotes] = useState<string[]>([])
  const [adjStart, setAdjStart] = useState('')
  const [adjEnd, setAdjEnd] = useState('')
  const [adjReason, setAdjReason] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)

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

  const publishedTemplates = useQuery({
    queryKey: ['published-templates'],
    queryFn: () => apiClient<TemplateOption[]>('/meal-plan-templates?status=PUBLISHED'),
  })

  const existingPrescriptions = prescriptionsQuery.data ?? []
  const activePrescription = existingPrescriptions.find(p => p.versionId === versionId)
  const activePatientId = detailsQuery.data?.patientId ?? activePrescription?.patientId

  useEffect(() => {
    if (versionId && shouldScrollDetailRef.current) {
      shouldScrollDetailRef.current = false
      requestAnimationFrame(() => {
        if (typeof detailSectionRef.current?.scrollIntoView === 'function') {
          detailSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      })
    }
  }, [versionId])

  const foodInteractionsQuery = useQuery({
    queryKey: ['prescription-food-interactions', activePatientId, foodVersionId],
    enabled: Boolean(activePatientId && foodVersionId),
    queryFn: () =>
      apiClient<DrugFoodInteractionView[]>(
        `/patients/${activePatientId}/drug-food-interactions?foodVersionId=${encodeURIComponent(foodVersionId)}`,
      ),
  })

  const patientInteractionsQuery = useQuery({
    queryKey: ['prescription-patient-interactions', activePatientId],
    enabled: Boolean(activePatientId),
    queryFn: () => apiClient<DrugFoodInteractionView[]>(`/patients/${activePatientId}/drug-food-interactions`),
  })

  const foodSafetyQuery = useQuery({
    queryKey: ['prescription-food-safety', versionId],
    enabled: Boolean(versionId),
    queryFn: () => apiClient<FoodSafetyAlert[]>(`/prescriptions/versions/${versionId}/food-safety`),
  })

  const periodDays = countDaysInclusive(start, end)
  const validPeriod = periodDays >= 7 && periodDays <= 30
  const validWater = waterMl.trim() !== '' && Number.isFinite(Number(waterMl)) && Number(waterMl) >= 200
  const validMacros = isValidPrescription(Number(targetKcal), Number(protein), Number(carb), Number(fat))

  const create = useMutation({
    onMutate: () => setCreateError(null),
    mutationFn: () =>
      apiClient<{ id: string; prescriptionId: string }>('/prescriptions', {
        method: 'POST',
        body: {
          assignmentId,
          start,
          end,
          targetKcal: Number(targetKcal),
          proteinPercent: Number(protein),
          carbPercent: Number(carb),
          fatPercent: Number(fat),
          waterMl: Number(waterMl),
        },
      }),
    onSuccess: d => {
      setCreateError(null)
      setEditorError(null)
      setSkippedNotes([])
      setVersionId(d.id)
      setPrescriptionId(d.prescriptionId)
      setSelectedDayId('')
      setPlanDate(start)
      setSourceDate(start)
      setTargetDate('')
      toast('Đã tạo phiếu thực đơn nháp.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
    },
    onError: err => setCreateError(message(err)),
  })

  const addDay = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: (dateOverride?: string) => {
      const target = dateOverride ?? planDate
      return apiClient<{ id: string }>(`/prescriptions/versions/${versionId}/days`, { method: 'POST', body: { planDate: target } })
    },
    onSuccess: (d, dateOverride) => {
      const createdDate = dateOverride ?? planDate
      setEditorError(null)
      setSelectedDayId(d.id)
      if (!sourceDate) setSourceDate(createdDate)
      toast('Đã thêm ngày vào phiếu thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const createMissingDays = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: async (dates: string[]) => {
      let firstId = ''
      for (const date of dates) {
        const created = await apiClient<{ id: string }>(`/prescriptions/versions/${versionId}/days`, {
          method: 'POST',
          body: { planDate: date },
        })
        if (!firstId && created?.id) firstId = created.id
      }
      return { firstId, count: dates.length, firstDate: dates[0] ?? '' }
    },
    onSuccess: ({ firstId, count, firstDate }) => {
      setEditorError(null)
      if (firstId && !selectedDayId) setSelectedDayId(firstId)
      if (firstDate && !sourceDate) setSourceDate(firstDate)
      toast(`Đã tạo ${count} ngày thực đơn trong kỳ. Giờ bạn có thể chọn từng món ăn cho từng ngày.`)
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => {
      setEditorError(message(err))
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
  })

  const deleteDay = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: (dayId: string) => apiClient(`/prescriptions/versions/${versionId}/days/${dayId}`, { method: 'DELETE' }),
    onSuccess: (_d, dayId) => {
      if (selectedDayId === dayId) setSelectedDayId('')
      toast('Đã xóa ngày khỏi phiếu nháp.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const addItem = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: ({ dayId, cleanQty }: { dayId: string; dayDate?: string; cleanQty: number }) =>
      apiClient(`/prescriptions/days/${dayId}/items`, {
        method: 'POST',
        body: {
          slot,
          foodVersionId,
          quantity: cleanQty,
          unit: normalizeUnit(unit),
          warningCode: warningCode || null,
          warningReason: warningCode ? warningReason.trim() : null,
          patientInstruction: warningCode ? patientInstruction.trim() : null,
        },
      }),
    onSuccess: (_res, vars) => {
      setEditorError(null)
      if (vars.dayDate && (!sourceDate || sourceItemCount === 0)) {
        setSourceDate(vars.dayDate)
      }
      toast('Đã thêm món ăn vào ngày thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const deleteItem = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: ({ dayId, itemId }: { dayId: string; itemId: string }) =>
      apiClient(`/prescriptions/days/${dayId}/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Đã xóa món khỏi ngày thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const applyTemplate = useMutation({
    onMutate: () => { setEditorError(null); setSkippedNotes([]) },
    mutationFn: () =>
      apiClient<ApplyTemplateResult>(`/prescriptions/versions/${versionId}/apply-template`, {
        method: 'POST',
        body: { templateVersionId: selectedTemplateId },
      }),
    onSuccess: res => {
      setSkippedNotes(res.skippedItems ?? [])
      toast(`Đã áp dụng mẫu: thêm ${res.daysAdded} ngày và ${res.itemsAdded} món ăn.`)
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const createAdjustment = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: () =>
      apiClient<{ id: string }>(`/prescriptions/${prescriptionId}/versions`, {
        method: 'POST',
        body: {
          effectiveOn: adjStart,
          throughDate: adjEnd,
          targetKcal: Number(activePrescription?.targetKcal ?? targetKcal),
          proteinPercent: Number(activePrescription?.proteinPercent ?? protein),
          carbPercent: Number(activePrescription?.carbPercent ?? carb),
          fatPercent: Number(activePrescription?.fatPercent ?? fat),
          waterMl: Number(activePrescription?.waterMl ?? waterMl),
          changeReason: adjReason.trim(),
        },
      }),
    onSuccess: d => {
      setEditorError(null)
      setAdjReason('')
      setVersionId(d.id)
      setSelectedDayId('')
      toast('Đã tạo phiên bản điều chỉnh nháp.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
      void client.invalidateQueries({ queryKey: ['prescription-details', d.id] })
    },
    onError: err => setEditorError(message(err)),
  })

  const copyDay = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: ({ src, target }: { src: string; target: string }) =>
      apiClient(`/prescriptions/versions/${versionId}/days/copy`, {
        method: 'POST',
        body: { sourceDate: src, targetDate: target },
      }),
    onSuccess: (_res, vars) => {
      setEditorError(null)
      toast(`Đã sao chép thực đơn từ ${formatDateDMY(vars.src)} sang ${formatDateDMY(vars.target)}.`)
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const copyToRemainingDays = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: async ({ src, targets }: { src: string; targets: string[] }) => {
      for (const date of targets) {
        await apiClient(`/prescriptions/versions/${versionId}/days/copy`, {
          method: 'POST',
          body: { sourceDate: src, targetDate: date },
        })
      }
      return targets.length
    },
    onSuccess: count => {
      setEditorError(null)
      toast(`Đã sao chép thực đơn sang ${count} ngày chưa có món.`)
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const publish = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: () => apiClient(`/prescriptions/versions/${versionId}/publish`, { method: 'POST' }),
    onSuccess: () => {
      setEditorError(null)
      toast('Đã ban hành phiếu thực đơn cho bệnh nhân.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const isFuturePrescription = Boolean(
    activePrescription?.periodStart && activePrescription.periodStart > todayVietnamIso(),
  )

  const close = useMutation({
    onMutate: () => setEditorError(null),
    mutationFn: () =>
      apiClient(`/prescriptions/${prescriptionId}/close`, {
        method: 'POST',
        body: {
          status: isFuturePrescription ? 'CANCELLED' : 'STOPPED_EARLY',
          reason: closeReason.trim(),
        },
      }),
    onSuccess: () => {
      setEditorError(null)
      setCloseReason('')
      toast(isFuturePrescription ? 'Đã hủy phiếu thực đơn.' : 'Đã dừng sớm phiếu thực đơn.')
      void client.invalidateQueries({ queryKey: ['prescriptions'] })
      void client.invalidateQueries({ queryKey: ['prescription-details', versionId] })
    },
    onError: err => setEditorError(message(err)),
  })

  const allPatients = patientsQuery.data?.content ?? []
  const trackedPatients = allPatients.filter(p => p.status === 'TRACKING')
  const pausedOrSuspendedCount = allPatients.filter(
    p => p.status === 'PAUSED' || p.status === 'AUTO_SUSPENDED' || p.status === 'WAITING_CAPACITY',
  ).length
  const days = detailsQuery.data?.days ?? []
  const items = detailsQuery.data?.items ?? []
  const sortedDays = [...days].sort((a, b) => a.planDate.localeCompare(b.planDate))
  const existingDaySet = new Set(sortedDays.map(d => d.planDate))
  const versionStatus = detailsQuery.data?.status ?? activePrescription?.versionStatus
  const isDraft = !versionStatus || versionStatus === 'DRAFT'
  const activeDayId = selectedDayId && sortedDays.some(d => d.id === selectedDayId)
    ? selectedDayId
    : (isDraft && sortedDays.length > 0 ? sortedDays[0]!.id : '')
  const activeDay = sortedDays.find(d => d.id === activeDayId) ?? null
  const canStop = Boolean(
    prescriptionId &&
      closeReason.trim() &&
      activePrescription &&
      (activePrescription.prescriptionStatus === 'ISSUED' || activePrescription.prescriptionStatus === 'EXPIRED'),
  )
  const effStart = detailsQuery.data?.effectiveOn ?? activePrescription?.periodStart ?? ''
  const effEnd = detailsQuery.data?.throughDate ?? activePrescription?.periodEnd ?? ''
  const allPeriodDates = effStart && effEnd ? enumerateDates(effStart, effEnd) : sortedDays.map(d => d.planDate)
  const missingPeriodDates = allPeriodDates.filter(d => !existingDaySet.has(d))
  const itemCountByDate = new Map(sortedDays.map(d => [d.planDate, items.filter(it => it.dayId === d.id).length]))
  const dayWithItems = sortedDays.find(d => (itemCountByDate.get(d.planDate) ?? 0) > 0)
  const effectiveSourceDate = sourceDate && existingDaySet.has(sourceDate)
    ? sourceDate
    : (activeDay && (itemCountByDate.get(activeDay.planDate) ?? 0) > 0
      ? activeDay.planDate
      : (dayWithItems?.planDate ?? activeDay?.planDate ?? sortedDays[0]?.planDate ?? ''))
  const hasSourceDay = Boolean(effectiveSourceDate) && existingDaySet.has(effectiveSourceDate)
  const sourceItemCount = itemCountByDate.get(effectiveSourceDate) ?? 0
  const copyTargetDates = allPeriodDates.filter(d => d !== effectiveSourceDate)
  const emptyTargetDates = copyTargetDates.filter(d => (itemCountByDate.get(d) ?? 0) === 0)
  const effectiveTargetDate = targetDate && copyTargetDates.includes(targetDate)
    ? targetDate
    : (emptyTargetDates[0] ?? copyTargetDates[0] ?? '')
  const foodSafetyByFoodId = new Map<string, FoodSafetyAlert[]>()
  for (const alert of foodSafetyQuery.data ?? []) {
    const existing = foodSafetyByFoodId.get(alert.foodVersionId)
    if (existing) existing.push(alert)
    else foodSafetyByFoodId.set(alert.foodVersionId, [alert])
  }
  const selectedFood = (foods.data ?? []).find(f => String(f.id) === foodVersionId)
  const selectedFoodAlerts = foodVersionId ? (foodSafetyByFoodId.get(foodVersionId) ?? []) : []
  const selectedFoodBlockedAlerts = selectedFoodAlerts.filter(a => a.level === 'BLOCKED')
  const selectedFoodWarningAlerts = selectedFoodAlerts.filter(a => a.level === 'WARNING')
  const selectedFoodBlocked = selectedFoodBlockedAlerts.length > 0
  const hasPendingAllergyBlock = selectedFoodBlockedAlerts.some(a => a.reasonCode === 'ALLERGY_PENDING')
  const declarationsPath = `${user?.role === 'HEAD_DOCTOR' ? '/head-doctor' : '/doctor'}/declarations`

  const foodOptions: FoodComboboxOption[] = (foods.data ?? []).map(f => {
    const id = String(f.id)
    const statusCode = String(f.foodStatus ?? '')
    const baseQty = f.baseQuantity != null ? Number(f.baseQuantity) : 100
    const baseUnit = f.baseUnit ? formatUnitLabel(String(f.baseUnit)) : 'g'
    const alerts = foodSafetyByFoodId.get(id) ?? []
    const alertLevel: 'BLOCKED' | 'WARNING' | undefined = alerts.some(a => a.level === 'BLOCKED')
      ? 'BLOCKED'
      : alerts.some(a => a.level === 'WARNING')
        ? 'WARNING'
        : undefined
    return {
      id,
      name: String(f.name ?? ''),
      statusCode,
      statusLabel: FOOD_STATUS_LABELS[statusCode] ?? statusCode,
      meta: f.kcal != null ? `${Math.round(Number(f.kcal))} kcal / ${baseQty} ${baseUnit}` : undefined,
      alertLevel,
      alertSummary: alerts.length > 0 ? alerts.map(a => a.summary).join(' · ') : undefined,
    }
  })

  function handleSelectFood(nextId: string) {
    setFoodVersionId(nextId)
    const selected = (foods.data ?? []).find(f => String(f.id) === nextId)
    if (selected?.baseUnit) {
      setUnit(normalizeUnit(String(selected.baseUnit)))
    }
    const alerts = nextId ? (foodSafetyByFoodId.get(nextId) ?? []) : []
    const isBlocked = alerts.some(a => a.level === 'BLOCKED')
    if (!isBlocked && alerts.some(a => a.reasonCode === 'ALLERGY_NON_CRITICAL')) {
      setWarningCode('ALLERGY_REVIEW')
    } else if (!isBlocked && (alerts.some(a => a.reasonCode === 'FOOD_RESTRICTED' && a.level === 'WARNING') || (selected && String(selected.foodStatus) === 'RESTRICTED'))) {
      setWarningCode('RESTRICTED')
    } else if (warningCode === 'RESTRICTED' || warningCode === 'ALLERGY_REVIEW') {
      setWarningCode('')
    }
  }
  const allowedUnits = (() => {
    const raw: string[] = []
    if (selectedFood?.baseUnit) raw.push(String(selectedFood.baseUnit))
    if (Array.isArray(selectedFood?.unitConversions)) {
      for (const u of selectedFood.unitConversions) {
        if (typeof u === 'string' && u.trim()) raw.push(u)
      }
    }
    if (raw.length === 0) return ['G', 'ML', 'phần']
    const seen = new Set<string>()
    return raw.filter(u => {
      const key = u.trim().toLowerCase()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  })()
  const selectedFoodSuspended = selectedFood && String(selectedFood.foodStatus) === 'SUSPENDED'
  const selectedFoodRestricted = selectedFood && String(selectedFood.foodStatus) === 'RESTRICTED'
  const targetKcalNum = Number(detailsQuery.data?.targetKcal ?? activePrescription?.targetKcal ?? targetKcal)
  const targetProPct = Number(detailsQuery.data?.proteinPercent ?? activePrescription?.proteinPercent ?? protein)
  const targetCarbPct = Number(detailsQuery.data?.carbPercent ?? activePrescription?.carbPercent ?? carb)
  const targetFatPct = Number(detailsQuery.data?.fatPercent ?? activePrescription?.fatPercent ?? fat)
  const foodInteractions = foodInteractionsQuery.data ?? []
  const patientInteractions = patientInteractionsQuery.data ?? []

  return (
    <section className="grid gap-5">
      <header className="portal-banner nc-no-print">
        <CalendarDays aria-hidden="true" className="text-pine" />
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold text-ink">Soạn phiếu chỉ định thực đơn</h1>
          <p className="text-sm text-quiet">Phiếu áp dụng 7–30 ngày, 6 khung bữa, tổng hợp dinh dưỡng trực tiếp &amp; cảnh báo dị ứng/tương tác thuốc.</p>
        </div>
      </header>

      <form
        noValidate
        className="feature-card nc-no-print grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          if (!assignmentId) {
            setCreateError('Vui lòng chọn bệnh nhân đang theo dõi.')
            return
          }
          if (!start || !end) {
            setCreateError('Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc.')
            return
          }
          if (!validPeriod) {
            setCreateError(`Kỳ phiếu hiện tại dài ${periodDays} ngày. Phiếu mới phải dài từ 7 đến 30 ngày.`)
            return
          }
          if (!validMacros) {
            setCreateError('Tổng tỷ lệ Đạm + Tinh bột + Chất béo phải bằng 100% và mục tiêu năng lượng > 0.')
            return
          }
          if (!validWater) {
            setCreateError('Mục tiêu nước uống phải là số tối thiểu 200 ml.')
            return
          }
          setCreateError(null)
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
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chọn nhanh độ dài kỳ phiếu">
          <span className="text-xs font-semibold text-quiet">Chọn nhanh thời hạn từ ngày bắt đầu:</span>
          {PERIOD_PRESETS.map(preset => {
            const isActive = Boolean(start && end && periodDays === preset.days)
            return (
              <button
                key={preset.days}
                type="button"
                disabled={!start}
                aria-pressed={isActive}
                onClick={() => {
                  setEnd(addDaysIso(start, preset.days - 1))
                  setCreateError(null)
                }}
                className={`min-h-8 rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? 'border-pine bg-pine text-paper'
                    : 'border-line bg-cream-soft text-ink hover:border-pine hover:bg-mint-soft/40'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
        {start && end && (
          <p className={`text-xs font-semibold ${validPeriod ? 'text-pine' : 'text-destructive'}`}>
            Kỳ phiếu: {formatDateDMY(start)} → {formatDateDMY(end)} · Độ dài: {periodDays} ngày {validPeriod ? '(hợp lệ: 7–30 ngày)' : '(không hợp lệ — phải từ 7 đến 30 ngày)'}
          </p>
        )}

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

        {!validMacros && <p className="form-error">Tổng tỷ lệ Đạm + Tinh bột + Chất béo phải bằng 100% và năng lượng &gt; 0.</p>}
        {!validWater && <p className="form-error">Mục tiêu nước uống phải là số tối thiểu 200 ml.</p>}
        {createError && <p className="form-error" role="alert">{createError}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={create.isPending}>Tạo phiếu nháp</Button>
        </div>
      </form>

      {existingPrescriptions.length > 0 && (
        <section className="feature-card nc-no-print grid gap-3">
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
                    {formatDateDMY(p.periodStart)} &rarr; {formatDateDMY(p.periodEnd)} · {calendarNumber.format(Number(p.targetKcal))} kcal · Nước {calendarNumber.format(p.waterMl)} ml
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
                      shouldScrollDetailRef.current = true
                      setVersionId(p.versionId)
                      setPrescriptionId(p.prescriptionId)
                      setSelectedDayId('')
                      setPlanDate(p.periodStart)
                      setSourceDate(p.periodStart)
                      setTargetDate('')
                      setAdjStart('')
                      setAdjEnd(p.periodEnd)
                      setSkippedNotes([])
                      setEditorError(null)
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
        <section ref={detailSectionRef} className="feature-card nc-print-area scroll-mt-24 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-ink">
                {activePrescription ? `Phiếu thực đơn — ${activePrescription.patientName} (v${activePrescription.versionNo})` : 'Soạn ngày và khung bữa'}
              </h2>
              {effStart && effEnd && (
                <p className="text-xs text-quiet">
                  Hiệu lực: {formatDateDMY(effStart)} → {formatDateDMY(effEnd)} · Mục tiêu: {calendarNumber.format(targetKcalNum)} kcal ({targetProPct}% Đạm / {targetCarbPct}% Tinh bột / {targetFatPct}% Béo) · Nước {calendarNumber.format(Number(detailsQuery.data?.waterMl ?? activePrescription?.waterMl ?? waterMl))} ml
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 nc-no-print">
              <StatusBadge
                label={STATUS_LABELS[versionStatus ?? 'DRAFT'] ?? (versionStatus ?? 'DRAFT')}
                tone={isDraft ? 'warning' : 'success'}
              />
              <Button type="button" variant="outline" className="min-h-9 px-3 py-1.5 text-xs" onClick={() => window.print()}>
                <Printer size={14} aria-hidden="true" /> In / Xuất PDF
              </Button>
            </div>
          </div>

          {editorError && <p className="form-error nc-no-print" role="alert">{editorError}</p>}
          {detailsQuery.isError && (
            <p className="form-error nc-no-print" role="alert">
              {detailsQuery.error instanceof ApiError && detailsQuery.error.response.status === 403
                ? 'Không thể mở chi tiết chỉnh sửa phiếu vì bệnh nhân hiện không ở trạng thái Đang theo dõi (có thể đang tạm dừng hoặc đã chuyển ca). Hãy kiểm tra mục Tạm dừng theo dõi.'
                : `Chưa tải được chi tiết phiếu thực đơn: ${message(detailsQuery.error)}`}
            </p>
          )}

          {patientInteractions.length > 0 && (
            <div className="grid gap-1 rounded-xl border border-[#fcd34d] bg-[#fef3c7]/60 p-3 text-xs text-ink">
              <p className="flex items-center gap-1.5 font-bold text-[#92400e]">
                <AlertTriangle size={14} aria-hidden="true" />
                Lưu ý tương tác Thuốc – Thực phẩm của bệnh nhân ({patientInteractions.length})
              </p>
              {patientInteractions.map((ix, i) => (
                <p key={`${ix.medicationName}-${ix.foodName}-${i}`}>
                  • <strong>{ix.medicationName}</strong> ↔ <strong>{ix.foodName}</strong> ({ix.severity === 'HIGH' ? 'Cao' : 'Trung bình'}): {ix.guidance}
                </p>
              ))}
            </div>
          )}

          {isDraft && (publishedTemplates.data ?? []).length > 0 && (
            <div className="nc-no-print grid gap-2 rounded-xl border border-line bg-cream-soft p-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="form-field min-w-[220px] flex-1">
                  <label htmlFor="apply-tpl-select">Tùy chọn nhanh: Áp dụng từ thực đơn mẫu đã công bố</label>
                  <select
                    id="apply-tpl-select"
                    className={fieldInput}
                    value={selectedTemplateId}
                    onChange={e => setSelectedTemplateId(e.target.value)}
                  >
                    <option value="">-- Chọn thực đơn mẫu --</option>
                    {(publishedTemplates.data ?? []).map(t => (
                      <option key={t.id} value={t.id}>{t.name} (v{t.versionNo})</option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!selectedTemplateId || applyTemplate.isPending}
                  onClick={() => applyTemplate.mutate()}
                >
                  <Wand2 size={15} aria-hidden="true" /> Áp dụng mẫu vào phiếu
                </Button>
              </div>
              <p className="text-xs text-quiet">
                Tùy chọn nhanh — bạn có thể bỏ qua để tự chọn từng món bên dưới, hoặc áp dụng mẫu trước rồi thêm/xóa từng món.
              </p>
            </div>
          )}

          {skippedNotes.length > 0 && (
            <div className="nc-no-print rounded-xl border border-[#fcd34d] bg-[#fef3c7] p-3 text-xs text-ink" role="alert">
              <p className="font-bold">Một số món trong thực đơn mẫu đã được tự động bỏ qua để đảm bảo an toàn:</p>
              <ul className="mt-1 list-disc pl-5">
                {skippedNotes.map((s, idx) => <li key={idx}>{s}</li>)}
              </ul>
            </div>
          )}

          {isDraft && (
            <div className="nc-no-print grid gap-3 rounded-xl border border-line bg-cream-soft p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">Bước 1: Tạo và chọn ngày thực đơn</h3>
                  <p className="text-xs text-quiet">
                    {effStart && effEnd
                      ? `Kỳ hiệu lực: ${formatDateDMY(effStart)} → ${formatDateDMY(effEnd)} · Đã tạo ${sortedDays.length}/${allPeriodDates.length} ngày`
                      : `Đã tạo ${sortedDays.length} ngày`}
                  </p>
                </div>
                {missingPeriodDates.length > 0 && (
                  <Button
                    type="button"
                    variant={sortedDays.length === 0 ? 'primary' : 'outline'}
                    className="min-h-9 px-3.5 py-1.5 text-xs"
                    disabled={createMissingDays.isPending}
                    onClick={() => createMissingDays.mutate(missingPeriodDates)}
                  >
                    <CalendarDays size={14} aria-hidden="true" />
                    {createMissingDays.isPending
                      ? 'Đang tạo ngày...'
                      : sortedDays.length === 0
                        ? `Tạo sẵn tất cả ${allPeriodDates.length} ngày`
                        : `Tạo thêm ${missingPeriodDates.length} ngày còn thiếu`}
                  </Button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  className={fieldInput}
                  type="date"
                  aria-label="Ngày trong phiếu"
                  min={effStart || undefined}
                  max={effEnd || undefined}
                  value={planDate}
                  onChange={e => setPlanDate(e.target.value)}
                />
                <Button
                  type="button"
                  variant={sortedDays.length === 0 ? 'outline' : 'primary'}
                  disabled={!planDate || addDay.isPending || createMissingDays.isPending}
                  onClick={() => {
                    if (effStart && effEnd && (planDate < effStart || planDate > effEnd)) {
                      setEditorError(`Ngày thêm vào phải nằm trong kỳ hiệu lực (${formatDateDMY(effStart)} → ${formatDateDMY(effEnd)}).`)
                      return
                    }
                    setEditorError(null)
                    addDay.mutate(undefined)
                  }}
                >
                  Thêm ngày
                </Button>
                <select
                  aria-label="Chọn ngày đã tạo"
                  className={fieldInput}
                  value={activeDayId}
                  onChange={e => {
                    const nextId = e.target.value
                    setSelectedDayId(nextId)
                    const picked = sortedDays.find(d => d.id === nextId)
                    if (picked && ((itemCountByDate.get(picked.planDate) ?? 0) > 0 || sourceItemCount === 0)) {
                      setSourceDate(picked.planDate)
                    }
                  }}
                >
                  <option value="">Chọn ngày ({sortedDays.length})</option>
                  {sortedDays.map(d => (
                    <option key={d.id} value={d.id}>{formatDateDMY(d.planDate)}</option>
                  ))}
                </select>
              </div>

              {sortedDays.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Danh sách ngày trong phiếu">
                  {sortedDays.map(d => {
                    const dayItems = items.filter(it => it.dayId === d.id)
                    const totals = computeDayTotals(dayItems)
                    const isSelected = d.id === activeDayId
                    return (
                      <button
                        key={d.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedDayId(d.id)
                          if ((itemCountByDate.get(d.planDate) ?? 0) > 0 || sourceItemCount === 0) {
                            setSourceDate(d.planDate)
                          }
                        }}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          isSelected
                            ? 'border-pine bg-pine text-paper'
                            : 'border-line bg-paper text-ink hover:border-pine'
                        }`}
                      >
                        <span>{formatDateDMY(d.planDate)}</span>
                        <span className={isSelected ? 'text-paper/90' : 'text-quiet'}>
                          · {dayItems.length} món
                          {totals.kcal > 0 ? ` · ${calendarNumber.format(totals.kcal)} kcal` : ''}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {isDraft && (
            <div className="nc-no-print grid gap-3 rounded-xl border border-pine/30 bg-cream-soft p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">Bước 2: Chọn từng món ăn</h3>
                {activeDay && (
                  <span className="rounded-full border border-pine/30 bg-paper px-3 py-1 text-xs font-semibold text-pine">
                    Đang thêm vào: Ngày {formatDateDMY(activeDay.planDate)}
                  </span>
                )}
              </div>

              {!activeDayId ? (
                <div className="grid gap-3 rounded-xl border border-dashed border-pine/40 bg-paper p-4 text-sm text-quiet">
                  <p>
                    Phiếu nháp chưa có ngày nào nên chưa thể thêm món. Bấm một nút bên dưới để tạo ngày, khung chọn từng món ăn theo bữa Sáng / Trưa / Tối / Phụ sẽ mở ngay tại đây.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {missingPeriodDates.length > 0 && (
                      <Button
                        type="button"
                        disabled={createMissingDays.isPending || addDay.isPending}
                        onClick={() => createMissingDays.mutate(missingPeriodDates)}
                      >
                        <CalendarDays size={15} aria-hidden="true" />
                        {createMissingDays.isPending ? 'Đang tạo ngày...' : `Tạo sẵn tất cả ${allPeriodDates.length} ngày`}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!(effStart || planDate) || addDay.isPending || createMissingDays.isPending}
                      onClick={() => {
                        const firstDate = effStart || planDate
                        if (firstDate) {
                          setPlanDate(firstDate)
                          setEditorError(null)
                          addDay.mutate(firstDate)
                        }
                      }}
                    >
                      Tạo ngày đầu tiên ({formatDateDMY(effStart || planDate)})
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="form-field">
                    <label htmlFor="rx-slot">Khung bữa</label>
                    <select
                      id="rx-slot"
                      aria-label="Khung bữa"
                      className={fieldInput}
                      value={slot}
                      onChange={e => setSlot(e.target.value)}
                    >
                      {Object.entries(SLOT_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field sm:col-span-2 lg:col-span-2">
                    <label htmlFor="rx-food-select">Tìm &amp; chọn món ăn</label>
                    <FoodCombobox
                      id="rx-food-select"
                      ariaLabel="Chọn món ăn"
                      options={foodOptions}
                      value={foodVersionId}
                      onChange={handleSelectFood}
                      placeholder={`Gõ tên món để tìm và chọn (${foodOptions.length} món)...`}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rx-qty">Số lượng</label>
                    <input id="rx-qty" className={fieldInput} type="number" min="0.1" step="any" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="Số lượng" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rx-unit">Đơn vị tính</label>
                    <select
                      id="rx-unit"
                      aria-label="Đơn vị tính"
                      className={fieldInput}
                      value={allowedUnits.find(u => normalizeUnit(u).toLowerCase() === unit.toLowerCase()) ?? allowedUnits[0]}
                      onChange={e => setUnit(normalizeUnit(e.target.value))}
                    >
                      {allowedUnits.map(u => (
                        <option key={u} value={u}>
                          {formatUnitLabel(u)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="rx-warning">Cảnh báo món</label>
                    <select id="rx-warning" aria-label="Cảnh báo món" className={fieldInput} value={warningCode} onChange={e => setWarningCode(e.target.value)}>
                      <option value="">Không cảnh báo</option>
                      <option value="RESTRICTED">Món hạn chế (bắt buộc lý do &amp; hướng dẫn)</option>
                      <option value="ALLERGY_REVIEW">Xác nhận dị ứng nhẹ (bắt buộc lý do &amp; hướng dẫn)</option>
                    </select>
                  </div>
                  {warningCode && (
                    <>
                      <div className="form-field">
                        <label htmlFor="rx-warning-reason">Lý do hạn chế / xác nhận dị ứng *</label>
                        <input id="rx-warning-reason" className={fieldInput} value={warningReason} onChange={e => setWarningReason(e.target.value)} placeholder="Lý do hạn chế / xác nhận dị ứng *" />
                      </div>
                      <div className="form-field">
                        <label htmlFor="rx-warning-instruction">Hướng dẫn bệnh nhân *</label>
                        <input id="rx-warning-instruction" className={fieldInput} value={patientInstruction} onChange={e => setPatientInstruction(e.target.value)} placeholder="Hướng dẫn bệnh nhân *" />
                      </div>
                    </>
                  )}
                  {selectedFood && (() => {
                    const preview = calculateFoodNutrition(selectedFood as unknown as CalculableFood, Number(quantity), unit)
                    if (preview.kcal == null) return null
                    return (
                      <p className="sm:col-span-2 lg:col-span-3 rounded-xl border border-pine/25 bg-mint-soft/50 px-3 py-2 text-xs font-semibold text-ink tabular-nums">
                        Dự tính dinh dưỡng món đang chọn:{' '}
                        <strong className="text-pine">≈ {preview.kcal} kcal</strong>
                        {preview.proteinG != null && <> · Đạm {preview.proteinG}g</>}
                        {preview.carbG != null && <> · Tinh bột {preview.carbG}g</>}
                        {preview.sugarG != null && <> · Đường {preview.sugarG}g</>}
                        {preview.fatG != null && <> · Béo {preview.fatG}g</>}
                        {preview.sodiumMg != null && <> · Natri {preview.sodiumMg} mg</>}
                      </p>
                    )
                  })()}
                  {selectedFoodSuspended && !selectedFoodBlockedAlerts.some(a => a.reasonCode === 'FOOD_SUSPENDED') && (
                    <p className="sm:col-span-2 lg:col-span-3 text-xs font-bold text-destructive">
                      Món này đang ở trạng thái Đình chỉ — hệ thống không cho phép thêm vào phiếu chỉ định.
                    </p>
                  )}
                  {selectedFoodBlockedAlerts.length > 0 && (
                    <div className="sm:col-span-2 lg:col-span-3 grid gap-1.5 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                      <p className="flex items-center gap-1.5 font-bold">
                        <ShieldAlert size={14} className="shrink-0 text-red-700" aria-hidden="true" />
                        Không thể thêm món &ldquo;{String(selectedFood?.name ?? '')}&rdquo; do vi phạm an toàn:
                      </p>
                      <ul className="list-disc pl-5">
                        {selectedFoodBlockedAlerts.map((a, i) => (
                          <li key={i}>{a.summary}</li>
                        ))}
                      </ul>
                      {hasPendingAllergyBlock && (
                        <Link to={declarationsPath} className="w-fit font-bold text-red-800 underline">
                          Mở mục Bệnh lý &amp; Dị ứng để duyệt khai báo
                        </Link>
                      )}
                    </div>
                  )}
                  {selectedFoodWarningAlerts.length > 0 && (
                    <div className="sm:col-span-2 lg:col-span-3 grid gap-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-[#92400e]">
                      <p className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                        Cảnh báo món &ldquo;{String(selectedFood?.name ?? '')}&rdquo; — cần xác nhận trước khi thêm:
                      </p>
                      <ul className="list-disc pl-5">
                        {selectedFoodWarningAlerts.map((a, i) => (
                          <li key={i}>{a.summary}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selectedFoodRestricted && !selectedFoodWarningAlerts.some(a => a.reasonCode === 'FOOD_RESTRICTED') && (
                    <p className="sm:col-span-2 lg:col-span-3 text-xs font-semibold text-[#92400e]">
                      Món này thuộc nhóm Hạn chế — bắt buộc ghi rõ lý do và hướng dẫn bệnh nhân.
                    </p>
                  )}
                  {foodInteractions.length > 0 && (
                    <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-900">
                      <strong>Cảnh báo tương tác với thuốc bệnh nhân đang dùng:</strong>
                      <ul className="mt-1 list-disc pl-4">
                        {foodInteractions.map((ix, i) => (
                          <li key={i}><strong>{ix.medicationName}</strong>: {ix.guidance}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
                    <Button
                      type="button"
                      disabled={!foodVersionId || Boolean(selectedFoodSuspended) || selectedFoodBlocked || addItem.isPending}
                      onClick={() => {
                        const qtyNum = Number(quantity)
                        if (!quantity.trim() || !Number.isFinite(qtyNum) || qtyNum <= 0) {
                          setEditorError('Số lượng món ăn phải là số lớn hơn 0.')
                          return
                        }
                        if (!normalizeUnit(unit)) {
                          setEditorError('Vui lòng nhập đơn vị tính (g, ml...).')
                          return
                        }
                        if (warningCode && (!warningReason.trim() || !patientInstruction.trim())) {
                          setEditorError('Vui lòng nhập đầy đủ Lý do và Hướng dẫn bệnh nhân khi chọn món có cảnh báo.')
                          return
                        }
                        setEditorError(null)
                        addItem.mutate({ dayId: activeDayId, dayDate: activeDay?.planDate, cleanQty: qtyNum })
                      }}
                    >
                      Thêm món
                    </Button>
                    {!foodVersionId && <span className="text-xs text-quiet">Hãy chọn món ăn trước khi thêm.</span>}
                  </div>
                </div>
              )}
            </div>
          )}

          {sortedDays.length > 0 && (
            <div className="grid gap-3">
              {sortedDays.map(d => {
                const dayItems = items.filter(it => it.dayId === d.id)
                const totals = computeDayTotals(dayItems)
                const kcalPct = targetKcalNum > 0 ? Math.round((totals.kcal * 100) / targetKcalNum) : 0
                const kcalOutOfRange = targetKcalNum > 0 && Math.abs(totals.kcal - targetKcalNum) / targetKcalNum > 0.15
                const isSelectedDay = isDraft && d.id === activeDayId
                return (
                  <div
                    key={d.id}
                    className={`rounded-xl border bg-cream-soft p-3 text-xs ${
                      isSelectedDay ? 'border-pine ring-1 ring-pine/30' : 'border-line'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-ink">Ngày {formatDateDMY(d.planDate)} ({dayItems.length} món)</p>
                      {isDraft && (
                        <div className="nc-no-print flex flex-wrap items-center gap-2">
                          {!isSelectedDay && (
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-8 px-2.5 py-1 text-xs"
                              onClick={() => {
                                setSelectedDayId(d.id)
                                if ((itemCountByDate.get(d.planDate) ?? 0) > 0 || sourceItemCount === 0) {
                                  setSourceDate(d.planDate)
                                }
                              }}
                            >
                              Chọn ngày này để thêm món
                            </Button>
                          )}
                          <ConfirmDialog
                            trigger={
                              <Button
                                type="button"
                                variant="ghost"
                                className="min-h-8 px-2 py-1 text-xs text-destructive"
                                disabled={deleteDay.isPending}
                              >
                                <Trash2 size={13} aria-hidden="true" /> Xóa ngày
                              </Button>
                            }
                            title={`Xóa ngày thực đơn ${formatDateDMY(d.planDate)}?`}
                            description="Toàn bộ món ăn đã cấu hình trong ngày này sẽ bị xóa khỏi phiếu nháp."
                            confirmLabel="Xóa ngày"
                            confirmVariant="danger"
                            onConfirm={() => deleteDay.mutate(d.id)}
                          />
                        </div>
                      )}
                    </div>
                    {dayItems.length > 0 && (
                      <>
                        <div className="mt-2 grid gap-1.5 rounded-lg border border-line bg-paper p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className={`font-bold ${kcalOutOfRange ? 'text-[#92400e]' : 'text-pine'}`}>
                              Năng lượng: {calendarNumber.format(totals.kcal)} / {calendarNumber.format(targetKcalNum)} kcal ({kcalPct}%)
                            </span>
                            <span className="text-quiet">
                              Đạm {totals.proPct}% (mục tiêu {targetProPct}%) · Tinh bột {totals.carbPct}% ({targetCarbPct}%) · Béo {totals.fatPct}% ({targetFatPct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#e4e9e1]">
                            <div
                              className={`h-full rounded-full ${kcalOutOfRange ? 'bg-amber-500' : 'bg-pine'}`}
                              style={{ width: `${Math.min(100, kcalPct)}%` }}
                            />
                          </div>
                          <p className="text-quiet">
                            Đường: <strong className={totals.sugarG > 25 ? 'text-[#92400e]' : 'text-ink'}>{totals.sugarG} g</strong>{' '}·{' '}
                            Natri: <strong className={totals.sodiumMg > 2000 ? 'text-[#92400e]' : 'text-ink'}>{calendarNumber.format(totals.sodiumMg)} mg</strong>
                            {totals.maxGi > 0 && <>{' '}·{' '}GI cao nhất: <strong className={totals.maxGi >= 70 ? 'text-[#92400e]' : 'text-ink'}>{totals.maxGi}</strong></>}
                            {kcalOutOfRange && <span className="ml-2 font-semibold text-[#92400e]"> (Lệch &gt; 15% so với mục tiêu)</span>}
                          </p>
                        </div>
                        <ul className="mt-2 grid gap-1.5 text-quiet">
                          {dayItems.map(it => {
                            const itemAlerts = foodSafetyByFoodId.get(it.foodVersionId) ?? []
                            const blockedAlerts = itemAlerts.filter(a => a.level === 'BLOCKED')
                            const unresolvedWarnings = blockedAlerts.length === 0
                              ? itemAlerts.filter(a => a.level === 'WARNING' && (!it.warningCode || (a.reasonCode === 'ALLERGY_NON_CRITICAL' && it.warningCode !== 'ALLERGY_REVIEW')))
                              : []
                            const hasBlocked = blockedAlerts.length > 0
                            const hasWarning = unresolvedWarnings.length > 0
                            return (
                              <li
                                key={it.id}
                                className={`flex flex-wrap items-center justify-between gap-2 ${
                                  hasBlocked
                                    ? 'rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-red-900'
                                    : hasWarning
                                      ? 'rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[#92400e]'
                                      : ''
                                }`}
                              >
                                <span>
                                  {SLOT_LABELS[it.slot] ?? it.slot}:{' '}
                                  <strong className={hasBlocked ? 'text-red-800' : hasWarning ? 'text-[#92400e]' : 'text-ink'}>
                                    {it.foodName}
                                  </strong>{' '}
                                  ({calendarNumber.format(it.quantity)} {it.unit.toLowerCase()})
                                  {it.kcal != null && <span className="ml-1">· {calendarNumber.format(Number(it.kcal))} kcal</span>}
                                  {it.warningCode && <span className="ml-1 font-semibold text-[#92400e]">[{WARNING_CODE_LABELS[it.warningCode] ?? it.warningCode}]</span>}
                                  {(hasBlocked || hasWarning) && (
                                    <span className={`block text-[11px] font-semibold ${hasBlocked ? 'text-red-700' : 'text-[#92400e]'}`}>
                                      {(hasBlocked ? blockedAlerts : unresolvedWarnings).map(a => a.summary).join(' · ')}
                                    </span>
                                  )}
                                </span>
                                {isDraft && (
                                  <ConfirmDialog
                                    trigger={
                                      <button
                                        type="button"
                                        className="nc-no-print text-xs font-semibold text-destructive underline"
                                        disabled={deleteItem.isPending}
                                      >
                                        Xóa
                                      </button>
                                    }
                                    title={`Xóa món "${it.foodName}"?`}
                                    description={`Món ăn sẽ bị gỡ khỏi ${SLOT_LABELS[it.slot] ?? it.slot} của ngày ${formatDateDMY(d.planDate)}.`}
                                    confirmLabel="Xóa món"
                                    confirmVariant="danger"
                                    onConfirm={() => deleteItem.mutate({ dayId: d.id, itemId: it.id })}
                                  />
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {isDraft && sortedDays.length > 0 && (
            <div className="nc-no-print grid gap-3 rounded-xl border border-line bg-cream-soft p-4">
              <p className="text-xs font-bold text-ink">Sao chép nhanh thực đơn giữa các ngày</p>
              <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="form-field">
                  <label htmlFor="rx-copy-source">Sao chép từ ngày (ngày nguồn)</label>
                  <select
                    id="rx-copy-source"
                    aria-label="Ngày nguồn"
                    className={fieldInput}
                    value={effectiveSourceDate}
                    onChange={e => setSourceDate(e.target.value)}
                  >
                    {sortedDays.map(d => {
                      const count = itemCountByDate.get(d.planDate) ?? 0
                      return (
                        <option key={d.id} value={d.planDate}>
                          {formatDateDMY(d.planDate)} ({count} món)
                        </option>
                      )
                    })}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="rx-copy-target">Sang ngày (ngày đích)</label>
                  <select
                    id="rx-copy-target"
                    aria-label="Ngày đích"
                    className={fieldInput}
                    value={effectiveTargetDate}
                    disabled={copyTargetDates.length === 0}
                    onChange={e => setTargetDate(e.target.value)}
                  >
                    {copyTargetDates.length === 0 ? (
                      <option value="">Không có ngày đích khác</option>
                    ) : (
                      copyTargetDates.map(d => {
                        const exists = existingDaySet.has(d)
                        const count = itemCountByDate.get(d) ?? 0
                        const label = !exists
                          ? 'chưa tạo'
                          : count === 0
                            ? '0 món'
                            : `${count} món — sẽ ghi đè`
                        return (
                          <option key={d} value={d}>
                            {formatDateDMY(d)} ({label})
                          </option>
                        )
                      })
                    )}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyDay.mutate({ src: effectiveSourceDate, target: effectiveTargetDate })}
                  disabled={!hasSourceDay || sourceItemCount === 0 || !effectiveTargetDate || copyDay.isPending || copyToRemainingDays.isPending}
                >
                  {copyDay.isPending ? 'Đang sao chép...' : 'Sao chép ngày'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyToRemainingDays.mutate({ src: effectiveSourceDate, targets: emptyTargetDates })}
                  disabled={!hasSourceDay || sourceItemCount === 0 || emptyTargetDates.length === 0 || copyToRemainingDays.isPending || copyDay.isPending}
                >
                  {copyToRemainingDays.isPending
                    ? 'Đang sao chép...'
                    : emptyTargetDates.length > 0
                      ? `Chép sang ${emptyTargetDates.length} ngày chưa có món`
                      : 'Tất cả ngày đã có món'}
                </Button>
              </div>
              {sourceItemCount === 0 && (
                <p className="text-xs text-quiet">
                  Ngày nguồn ({formatDateDMY(effectiveSourceDate)}) chưa có món ăn nào. Hãy thêm ít nhất 1 món ở Bước 2 hoặc chọn một ngày nguồn đã có món để sao chép.
                </p>
              )}
            </div>
          )}

          {!isDraft && activePrescription?.prescriptionStatus === 'ISSUED' && (
            <div className="nc-no-print grid gap-2 rounded-xl border border-line bg-cream-soft p-3">
              <h3 className="text-sm font-bold text-ink">Tạo phiên bản điều chỉnh giữa kỳ (hỗ trợ cả &lt; 7 ngày cuối kỳ)</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <input className={fieldInput} type="date" aria-label="Ngày bắt đầu điều chỉnh" value={adjStart} onChange={e => setAdjStart(e.target.value)} />
                <input className={fieldInput} type="date" aria-label="Ngày kết thúc điều chỉnh" value={adjEnd} onChange={e => setAdjEnd(e.target.value)} />
                <input className={fieldInput} placeholder="Lý do điều chỉnh *" value={adjReason} onChange={e => setAdjReason(e.target.value)} />
              </div>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!adjStart || !adjEnd || !adjReason.trim() || createAdjustment.isPending}
                  onClick={() => createAdjustment.mutate()}
                >
                  Tạo bản điều chỉnh nháp
                </Button>
              </div>
            </div>
          )}

          {isDraft ? (
            <div className="nc-no-print flex flex-wrap items-center gap-3">
              <ConfirmDialog
                trigger={<Button type="button" disabled={publish.isPending}>Ban hành</Button>}
                title="Ban hành phiếu thực đơn?"
                description="Phiếu sẽ được áp dụng cho bệnh nhân theo từng ngày và kiểm tra xung đột dị ứng."
                confirmLabel="Xác nhận ban hành"
                confirmVariant="primary"
                onConfirm={() => publish.mutate()}
              />
              {items.length === 0 && (
                <p className="text-xs text-quiet">
                  Thêm ít nhất 1 ngày có món ăn trước khi ban hành phiếu cho bệnh nhân.
                </p>
              )}
            </div>
          ) : (activePrescription?.prescriptionStatus === 'ISSUED' || activePrescription?.prescriptionStatus === 'EXPIRED') ? (
            <div className="nc-no-print flex flex-wrap items-center gap-2">
              <input
                className="min-h-11 flex-1 rounded-xl border border-input bg-cream px-3 text-sm text-ink"
                value={closeReason}
                onChange={e => setCloseReason(e.target.value)}
                placeholder={isFuturePrescription ? 'Lý do hủy phiếu...' : 'Lý do dừng sớm phiếu...'}
              />
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="outline" disabled={!canStop || close.isPending}>
                    {isFuturePrescription ? 'Hủy phiếu' : 'Dừng sớm'}
                  </Button>
                }
                title={isFuturePrescription ? 'Hủy phiếu thực đơn?' : 'Dừng sớm phiếu thực đơn?'}
                description={isFuturePrescription
                  ? 'Toàn bộ các ngày của phiếu chưa bắt đầu sẽ được gỡ khỏi lịch áp dụng để bạn có thể ban hành thực đơn mới.'
                  : 'Các ngày chưa diễn ra và ngày hôm nay (nếu bệnh nhân chưa ghi nhật ký) sẽ được gỡ khỏi lịch áp dụng để bạn có thể ban hành thực đơn thay thế.'}
                confirmLabel={isFuturePrescription ? 'Xác nhận hủy' : 'Xác nhận dừng'}
                confirmVariant="danger"
                onConfirm={() => close.mutate()}
              />
            </div>
          ) : null}
          <p className="text-sm text-quiet">
            Món đang bị đình chỉ hoặc dị ứng nghiêm trọng/chưa rõ mức độ đã xác nhận sẽ được hệ thống tự động chặn.
          </p>
        </section>
      )}

      <p className="nc-no-print text-sm text-quiet">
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
  const interactionsQuery = useQuery({
    queryKey: ['drug-food-interactions', 'me'],
    queryFn: () => apiClient<DrugFoodInteractionView[]>('/patients/me/drug-food-interactions'),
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
  const interactions = interactionsQuery.data ?? []
  return (
    <section className="grid gap-5">
      <header className="health-report-hero health-report-hero--meal nc-no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Thực đơn cá nhân</h1>
          <p className="mt-1 text-sm">Bữa ăn và mục tiêu dinh dưỡng theo ngày trong phiếu của bác sĩ.</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Link className="health-report-hero__link" to="/patient/foods">Tra cứu món ăn</Link>
            {selected && (
              <Button type="button" variant="outline" className="min-h-9 bg-paper px-3 py-1.5 text-xs text-ink" onClick={() => window.print()}>
                <Printer size={14} aria-hidden="true" /> In / Xuất PDF thực đơn
              </Button>
            )}
          </div>
        </div>
        <HealthIllustration kind="meal" />
      </header>
      {!selected ? (
        <EmptyState message="Chưa có phiếu chỉ định được ban hành." />
      ) : (
        <article className="feature-card nc-print-area grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">
              Ngày áp dụng
              <select className={`${fieldInput} nc-no-print`} value={selected.dayId} onChange={event => setDayId(event.target.value)}>
                {rows.map(row => <option key={row.dayId} value={row.dayId}>{formatDateDMY(row.planDate)}</option>)}
              </select>
              <span className="hidden print:inline font-bold">{formatDateDMY(selected.planDate)}</span>
            </label>
            <StatusBadge label={STATUS_LABELS[selected.displayState] ?? selected.displayState}
              tone={selected.displayState === 'ACTIVE' ? 'success' : selected.displayState === 'PENDING_START' ? 'info' : 'muted'} />
          </div>
          <dl className="health-plan-targets">
            <div>
              <HealthIllustration kind="energy" /><dt>Mục tiêu năng lượng</dt><dd>{calendarNumber.format(selected.targetKcal)} kcal</dd>
            </div>
            <div>
              <HealthIllustration kind="water" /><dt>Mục tiêu nước</dt><dd>{calendarNumber.format(selected.waterMl)} ml</dd>
            </div>
          </dl>
          <section className="health-plan-macros">
            <h2 className="font-bold">Tỷ lệ các chất dinh dưỡng</h2>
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
          {selected.items && selected.items.length > 0 && (
            <section className="grid gap-2">
              <h2 className="font-bold">Món theo bữa</h2>
              <ul className="divide-y divide-line rounded-xl border border-line bg-cream-soft px-3">
                {selected.items.map(item => (
                  <li key={item.id} className="grid gap-0.5 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span><strong>{SLOT_LABELS[item.slot] ?? item.slot}:</strong> {item.foodName}</span>
                      <span className="font-semibold text-pine tabular-nums">{calendarNumber.format(item.quantity)} {item.unit.toLowerCase()}</span>
                    </div>
                    {item.patientInstruction && (
                      <p className="text-xs text-[#92400e]">Lưu ý bác sĩ: {item.patientInstruction}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {interactions.length > 0 && (
            <section className="grid gap-1.5 rounded-xl border border-[#fcd34d] bg-[#fef3c7]/60 p-3 text-xs text-ink">
              <h2 className="flex items-center gap-1.5 font-bold text-[#92400e]">
                <AlertTriangle size={15} aria-hidden="true" /> Lưu ý tương tác Thuốc – Thực phẩm
              </h2>
              {interactions.map((ix, i) => (
                <p key={i}>
                  • <strong>{ix.medicationName}</strong> ↔ <strong>{ix.foodName}</strong>: {ix.guidance}
                </p>
              ))}
            </section>
          )}
        </article>
      )}
    </section>
  )
}

export function PrescriptionsPage() {
  const { user } = useAuth()
  return user?.role === 'PATIENT' ? <PatientPrescriptionCalendar /> : <DoctorPrescriptionEditor />
}
