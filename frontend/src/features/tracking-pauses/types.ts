export type TrackingPauseStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'

export type PauseDecision = 'APPROVED' | 'REJECTED'

export interface TrackingPauseResponse {
  id: string
  patientId: string
  patientCode: number | null
  patientFullName: string | null
  assignmentId: string
  doctorId: string | null
  doctorFullName: string | null
  startDate: string
  endDate: string
  reason: string
  requestedBy: string
  requestedAt: string | null
  status: TrackingPauseStatus
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
}

export interface CreateTrackingPauseRequest {
  startDate: string
  endDate: string
  reason: string
  patientId?: string | null
}

export interface TrackingPauseDecisionRequest {
  decision: PauseDecision
  reviewNote: string | null
}
