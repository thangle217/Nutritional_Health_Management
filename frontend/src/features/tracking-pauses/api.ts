import { apiClient } from '@/services/apiClient'
import type { PageResponse } from '@/features/intake/types'
import type {
  CreateTrackingPauseRequest,
  TrackingPauseDecisionRequest,
  TrackingPauseResponse,
  TrackingPauseStatus,
} from './types'

export function listMyPauses(): Promise<TrackingPauseResponse[]> {
  return apiClient<TrackingPauseResponse[]>('/tracking-pauses')
}

export function listDoctorPauses(status?: TrackingPauseStatus | ''): Promise<TrackingPauseResponse[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return apiClient<TrackingPauseResponse[]>(`/tracking-pauses${query}`)
}

export function listHeadDoctorPauses(
  status?: TrackingPauseStatus | '',
  page = 0,
  size = 20,
): Promise<PageResponse<TrackingPauseResponse>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (status) params.set('status', status)
  return apiClient<PageResponse<TrackingPauseResponse>>(`/tracking-pauses?${params.toString()}`)
}

export function createTrackingPause(
  body: CreateTrackingPauseRequest,
): Promise<TrackingPauseResponse> {
  return apiClient<TrackingPauseResponse>('/tracking-pauses', { method: 'POST', body })
}

export function withdrawTrackingPause(id: string): Promise<TrackingPauseResponse> {
  return apiClient<TrackingPauseResponse>(`/tracking-pauses/${id}/withdraw`, { method: 'POST' })
}

export function decideTrackingPause(
  id: string,
  body: TrackingPauseDecisionRequest,
): Promise<TrackingPauseResponse> {
  return apiClient<TrackingPauseResponse>(`/tracking-pauses/${id}/decision`, {
    method: 'POST',
    body,
  })
}
