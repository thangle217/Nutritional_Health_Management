import { apiClient } from '@/services/apiClient'
import type { PatientProfile } from '@/features/onboarding/api'

export interface UpdatePatientProfilePayload {
  fullName: string
  dateOfBirth: string | null
  sex: string | null
  address: string | null
  baselineHeightCm: number | null
  baselineWeightKg: number | null
  activityLevel: string | null
  goals: string | null
  medicalHistory: string | null
}

export function getMyProfile() {
  return apiClient<PatientProfile>('/patients/me')
}

export function updateMyProfile(payload: UpdatePatientProfilePayload) {
  return apiClient<PatientProfile>('/patients/me', {
    method: 'PUT',
    body: payload,
  })
}

export function changePassword(payload: { currentPassword: string; newPassword: string }) {
  return apiClient<void>('/auth/change-password', {
    method: 'POST',
    body: payload,
  })
}
