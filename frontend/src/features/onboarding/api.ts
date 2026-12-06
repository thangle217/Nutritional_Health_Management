import { apiClient } from '@/services/apiClient'

export interface CatalogItem {
  id: string
  name: string
}

export interface DeclarationSummary {
  id: string
  kind: 'CONDITION' | 'ALLERGY' | string
  conditionId: string | null
  conditionName: string | null
  allergenId: string | null
  allergenName: string | null
  patientDescription: string | null
  status: 'PENDING' | 'NEEDS_INFORMATION' | 'CONFIRMED' | 'DECLINED' | 'INACTIVE' | string
  severity: 'UNKNOWN' | 'NON_CRITICAL' | 'CRITICAL' | null
  submittedAt: string | null
}

export interface PatientProfile {
  userId: string
  patientId: string
  patientCode: number | null
  formattedPatientCode: string | null
  joinedOn: string | null
  fullName: string
  email: string
  phone: string
  emailVerified: boolean
  emailVerifiedAt: string | null
  phoneVerified: boolean
  phoneVerifiedAt: string | null
  portalAccess: 'LIMITED' | 'FULL'
  dateOfBirth: string | null
  sex: string | null
  address: string | null
  baselineHeightCm: number | null
  baselineWeightKg: number | null
  baselineBmi: number | null
  activityLevel: string | null
  goals: string | null
  medicalHistory: string | null
}

export interface OnboardingData {
  profile: PatientProfile
  conditions: CatalogItem[]
  allergens: CatalogItem[]
  declarations: DeclarationSummary[]
  onboardingCompleted: boolean
}

export interface SaveOnboardingPayload {
  draft: boolean
  dateOfBirth: string | null
  sex: string | null
  address: string | null
  baselineHeightCm: number | null
  baselineWeightKg: number | null
  activityLevel: string | null
  goals: string | null
  medicalHistory: string | null
  conditionsUnknown: boolean
  conditionIds: string[]
  conditionNote: string | null
  allergiesUnknown: boolean
  allergenIds: string[]
  allergyNote: string | null
}

export const SEX_OPTIONS = [
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'MALE', label: 'Nam' },
  { value: 'OTHER', label: 'Khác' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Không muốn tiết lộ' },
] as const

export const ACTIVITY_OPTIONS = [
  { value: 'SEDENTARY', label: 'Ít vận động (chủ yếu ngồi)' },
  { value: 'LIGHT', label: 'Vận động nhẹ (1–2 buổi/tuần)' },
  { value: 'MODERATE', label: 'Vận động vừa (3–4 buổi/tuần)' },
  { value: 'ACTIVE', label: 'Vận động nhiều (5–6 buổi/tuần)' },
  { value: 'VERY_ACTIVE', label: 'Cường độ cao / Lao động nặng' },
] as const

export function calculateBmi(heightCm: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (heightCm == null || weightKg == null || !Number.isFinite(heightCm) || !Number.isFinite(weightKg)) {
    return null
  }
  if (heightCm <= 0 || weightKg <= 0) {
    return null
  }
  const heightM = heightCm / 100
  return Math.round((weightKg / (heightM * heightM)) * 100) / 100
}

export function bmiClassification(bmi: number | null): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' } {
  if (bmi == null) return { label: 'Chưa đủ dữ liệu', tone: 'muted' }
  if (bmi < 18.5) return { label: 'Thiếu cân', tone: 'info' }
  if (bmi < 23) return { label: 'Bình thường', tone: 'success' }
  if (bmi < 25) return { label: 'Thừa cân', tone: 'warning' }
  return { label: 'Béo phì', tone: 'danger' }
}

export function formatVietnamDate(value: string | null | undefined): string {
  if (!value) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return value
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function getMyOnboarding() {
  return apiClient<OnboardingData>('/patients/me/onboarding')
}

export function saveMyOnboarding(payload: SaveOnboardingPayload) {
  return apiClient<OnboardingData>('/patients/me/onboarding', {
    method: 'PUT',
    body: payload,
  })
}

export function requestPhoneOtp() {
  return apiClient<void>('/auth/verify-phone', {
    method: 'POST',
    body: {},
  })
}

export function confirmPhoneOtp(code: string) {
  return apiClient<void>('/auth/verify-phone', {
    method: 'POST',
    body: { code },
  })
}
