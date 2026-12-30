import { apiClient } from '@/services/apiClient'

export type MealSlot = 'BREAKFAST' | 'AM_SNACK' | 'LUNCH' | 'PM_SNACK' | 'DINNER' | 'EVENING_SNACK'
export type MealOutcome = 'AS_PLANNED' | 'DIFFERENT' | 'SKIPPED'

export const MEAL_SLOTS: { slot: MealSlot; label: string }[] = [
  { slot: 'BREAKFAST', label: 'Bữa sáng' },
  { slot: 'AM_SNACK', label: 'Phụ sáng' },
  { slot: 'LUNCH', label: 'Bữa trưa' },
  { slot: 'PM_SNACK', label: 'Phụ chiều' },
  { slot: 'DINNER', label: 'Bữa tối' },
  { slot: 'EVENING_SNACK', label: 'Phụ tối' },
]

export interface JournalItemInput {
  foodVersionId?: string | null
  foodName: string
  quantity: number
  unit: string
  kcal?: number | null
  proteinG?: number | null
  carbG?: number | null
  fatG?: number | null
  sodiumMg?: number | null
}

export interface MealInput {
  slot: MealSlot
  outcome: MealOutcome
  items: JournalItemInput[]
}

export interface DailyJournalResponse {
  patientId: string
  journalDate: string
  appliedDayId: string | null
  state: 'DRAFT' | 'SUBMITTED'
  submittedAt: string | null
  editDeadline: string
  editable: boolean
  totalKcal: number | null
  targetKcal: number | null
  proteinG: number | null
  carbG: number | null
  fatG: number | null
  sodiumMg: number | null
  totalWaterMl: number
  missingSlots: MealSlot[]
  meals: {
    slot: MealSlot
    outcome: MealOutcome
    recordedAt: string
    items: (JournalItemInput & { id: string; slot: MealSlot })[]
  }[]
  waterEntries: { id: string; quantityMl: number; recordedAt: string }[]
  calorieAssessment: {
    id: string
    state: 'NOT_ASSESSED' | 'WITHIN_TARGET' | 'YELLOW'
    actualKcal: number | null
    targetKcal: number | null
    deviationPercent: number | null
    reason: string | null
    assessedAt: string
  } | null
  revisions: {
    id: string
    editorId: string
    changedAt: string
    reason: string | null
  }[]
  pausedDay?: boolean
}

export interface SubmitJournalResponse {
  journal: DailyJournalResponse
  yellowAlertTriggered: boolean
  yellowAlertId: string | null
  chatCardCreated: boolean
  missingSlotsWarning: MealSlot[]
}

export interface CorrectionRequestView {
  id: string
  patientId: string
  patientName: string
  journalDate: string
  patientReason: string
  proposedChange: Record<string, unknown>
  createdAt: string
  status: 'OPEN' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'
  reviewedBy: string | null
  reviewedAt: string | null
  response: string | null
}

export interface TodaySummaryResponse {
  date: string
  journalState: 'DRAFT' | 'SUBMITTED'
  recordedMealsCount: number
  totalMealSlots: number
  totalKcal: number | null
  targetKcal: number | null
  totalWaterMl: number
  calorieState: string
  deviationPercent: number | null
  withinEditWindow: boolean
  requiredVitalsCount: number
}

export interface JournalHistoryDayView {
  journalDate: string
  state: 'DRAFT' | 'SUBMITTED'
  submittedAt: string | null
  editable: boolean
  mealsCount: number
  totalKcal: number | null
  targetKcal: number | null
  proteinG: number | null
  carbG: number | null
  fatG: number | null
  sodiumMg: number | null
  totalWaterMl: number
  calorieState: 'NOT_ASSESSED' | 'WITHIN_TARGET' | 'YELLOW'
  deviationPercent: number | null
  meals: {
    slot: MealSlot
    outcome: MealOutcome
    recordedAt: string
    items: (JournalItemInput & { id: string; slot: MealSlot })[]
  }[]
}

export const journalApi = {
  getTodaySummary: () => apiClient<TodaySummaryResponse>('/food-journals/summary/today'),
  getByDate: (date: string) => apiClient<DailyJournalResponse>(`/food-journals/${date}`),
  getHistory: (params?: { from?: string; to?: string; patientId?: string }) => {
    const query = new URLSearchParams()
    if (params?.from) query.set('from', params.from)
    if (params?.to) query.set('to', params.to)
    if (params?.patientId) query.set('patientId', params.patientId)
    const qs = query.toString()
    return apiClient<JournalHistoryDayView[]>(`/food-journals/history${qs ? `?${qs}` : ''}`)
  },
  save: (date: string, body: { meals: MealInput[]; waterEntries: { quantityMl: number }[]; revisionReason?: string }) =>
    apiClient<DailyJournalResponse>(`/food-journals/${date}`, { method: 'PUT', body }),
  submit: (date: string, confirmMissingMeals: boolean) =>
    apiClient<SubmitJournalResponse>(`/food-journals/${date}/submit`, { method: 'POST', body: { confirmMissingMeals } }),
  listCorrections: () => apiClient<CorrectionRequestView[]>('/journal-correction-requests'),
  createCorrection: (date: string, body: { patientReason: string; proposedChange: Record<string, unknown> }) =>
    apiClient<CorrectionRequestView>(`/food-journals/${date}/correction-requests`, { method: 'POST', body }),
  reviewCorrection: (id: string, body: { decision: 'APPROVED' | 'REJECTED'; response: string }) =>
    apiClient<CorrectionRequestView>(`/journal-correction-requests/${id}/review`, { method: 'POST', body }),
}

export function todayVietnamIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '01'
  return `${get('year')}-${get('month')}-${get('day')}`
}
