import { apiClient, authSession } from '@/services/apiClient'
import type { PatientProfile } from '@/features/onboarding/api'
import type {
  CreateIntakeRequest,
  DoctorOptionResponse,
  IntakeResponse,
  IntakeStatus,
  PageResponse,
  ReviewIntakeRequest,
  UpdateIntakeRequest,
} from './types'

export async function listMyIntakes(): Promise<IntakeResponse[]> {
  const session = authSession.get()
  const items = await apiClient<IntakeResponse[]>('/intake-requests')
  if (session?.user.portalAccess === 'LIMITED' && items.some(item => item.status === 'VERIFIED')) {
    // A verified intake can still be waiting for assignment. Only the server grants access.
    const profile = await apiClient<PatientProfile>('/patients/me').catch(() => null)
    const current = authSession.get()
    if (profile?.portalAccess === 'FULL' && profile.userId === session.user.userId &&
        current && current.user.userId === profile.userId && current.user.portalAccess === 'LIMITED') {
      authSession.set({ ...current, user: { ...current.user, portalAccess: profile.portalAccess } })
    }
  }
  return items
}

export function listAvailableDoctors(): Promise<DoctorOptionResponse[]> {
  return apiClient<DoctorOptionResponse[]>('/intake-requests/doctors')
}

export function createIntake(body: CreateIntakeRequest): Promise<IntakeResponse> {
  return apiClient<IntakeResponse>('/intake-requests', { method: 'POST', body })
}

export function updateIntake(id: string, body: UpdateIntakeRequest): Promise<IntakeResponse> {
  return apiClient<IntakeResponse>(`/intake-requests/${id}`, { method: 'PUT', body })
}

export function submitIntake(id: string): Promise<IntakeResponse> {
  return apiClient<IntakeResponse>(`/intake-requests/${id}/submit`, { method: 'POST' })
}

export function withdrawIntake(id: string): Promise<IntakeResponse> {
  return apiClient<IntakeResponse>(`/intake-requests/${id}/withdraw`, { method: 'POST' })
}

export function deleteDraftIntake(id: string): Promise<void> {
  return apiClient<void>(`/intake-requests/${id}`, { method: 'DELETE' })
}

export function listHeadDoctorIntakes(params: {
  status?: IntakeStatus | ''
  page?: number
  size?: number
}): Promise<PageResponse<IntakeResponse>> {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  query.set('page', String(params.page ?? 0))
  query.set('size', String(params.size ?? 10))
  return apiClient<PageResponse<IntakeResponse>>(`/head-doctor/intakes?${query.toString()}`)
}

export function reviewIntake(id: string, body: ReviewIntakeRequest): Promise<IntakeResponse> {
  return apiClient<IntakeResponse>(`/head-doctor/intakes/${id}/review`, {
    method: 'POST',
    body,
  })
}
