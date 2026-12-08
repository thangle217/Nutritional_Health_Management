import { apiClient } from '@/services/apiClient'
import type { PageResponse } from '@/features/intake/types'
import type {
  ActiveAssignmentItemResponse,
  AssignDoctorRequest,
  AssignmentCandidateResponse,
  AssignmentResponse,
  DoctorDashboardResponse,
  DoctorLoadResponse,
  DoctorPatientSummaryResponse,
} from './types'

export function getDoctorsLoad(): Promise<DoctorLoadResponse[]> {
  return apiClient<DoctorLoadResponse[]>('/head-doctor/doctors-load')
}

export function getAssignmentCandidates(): Promise<AssignmentCandidateResponse[]> {
  return apiClient<AssignmentCandidateResponse[]>('/head-doctor/assignment-candidates')
}

export function getActiveAssignments(doctorId?: string): Promise<ActiveAssignmentItemResponse[]> {
  const query = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : ''
  return apiClient<ActiveAssignmentItemResponse[]>(`/head-doctor/assignments${query}`)
}

export function assignOrTransfer(body: AssignDoctorRequest): Promise<AssignmentResponse> {
  return apiClient<AssignmentResponse>('/head-doctor/assignments', {
    method: 'POST',
    body,
  })
}

export function resumeHeadDoctorAssignment(
  assignmentId: string,
  reason?: string,
): Promise<AssignmentResponse> {
  return apiClient<AssignmentResponse>(`/head-doctor/assignments/${assignmentId}/resume`, {
    method: 'POST',
    body: { reason: reason ?? null },
  })
}

export function resumeMyAssignment(
  assignmentId: string,
  reason?: string,
): Promise<AssignmentResponse> {
  return apiClient<AssignmentResponse>(`/doctors/me/assignments/${assignmentId}/resume`, {
    method: 'POST',
    body: { reason: reason ?? null },
  })
}

export function getMyDoctorDashboard(): Promise<DoctorDashboardResponse> {
  return apiClient<DoctorDashboardResponse>('/doctors/me/dashboard')
}

export function getMyDoctorPatients(
  page = 0,
  size = 20,
): Promise<PageResponse<DoctorPatientSummaryResponse>> {
  return apiClient<PageResponse<DoctorPatientSummaryResponse>>(
    `/doctors/me/patients?page=${page}&size=${size}`,
  )
}
