import { apiClient } from '@/services/apiClient'
import type {
  CreateIntakeRequest,
  DoctorOptionResponse,
  IntakeResponse,
  IntakeStatus,
  PageResponse,
  ReviewIntakeRequest,
  UpdateIntakeRequest,
} from './types'

export function listMyIntakes(): Promise<IntakeResponse[]> {
  return apiClient<IntakeResponse[]>('/intake-requests')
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
