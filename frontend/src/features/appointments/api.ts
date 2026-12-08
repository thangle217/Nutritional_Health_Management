import { apiClient } from '@/services/apiClient'
import type { PageResponse } from '@/features/intake/types'
import type {
  AppointmentResponse,
  AppointmentStatus,
  CreateAppointmentRequest,
  ManageAppointmentRequest,
  SpecialistDirectoryItemResponse,
} from './types'

export function listSpecialists(): Promise<SpecialistDirectoryItemResponse[]> {
  return apiClient<SpecialistDirectoryItemResponse[]>('/appointments/specialists')
}

export function listMyAppointments(): Promise<AppointmentResponse[]> {
  return apiClient<AppointmentResponse[]>('/appointments')
}

export function createAppointment(body: CreateAppointmentRequest): Promise<AppointmentResponse> {
  return apiClient<AppointmentResponse>('/appointments', { method: 'POST', body })
}

export function cancelMyAppointment(id: string): Promise<AppointmentResponse> {
  return apiClient<AppointmentResponse>(`/appointments/${id}/cancel`, { method: 'POST' })
}

export function acceptProposedSlot(id: string): Promise<AppointmentResponse> {
  return apiClient<AppointmentResponse>(`/appointments/${id}/accept-proposal`, { method: 'POST' })
}

export function listHeadDoctorAppointments(params: {
  status?: AppointmentStatus | ''
  page?: number
  size?: number
}): Promise<PageResponse<AppointmentResponse>> {
  const query = new URLSearchParams({
    page: String(params.page ?? 0),
    size: String(params.size ?? 10),
  })
  if (params.status) query.set('status', params.status)
  return apiClient<PageResponse<AppointmentResponse>>(`/head-doctor/appointments?${query.toString()}`)
}

export function manageAppointment(
  id: string,
  body: ManageAppointmentRequest,
): Promise<AppointmentResponse> {
  return apiClient<AppointmentResponse>(`/head-doctor/appointments/${id}/manage`, {
    method: 'POST',
    body,
  })
}

export function listDoctorAppointments(): Promise<AppointmentResponse[]> {
  return apiClient<AppointmentResponse[]>('/doctors/me/appointments')
}
