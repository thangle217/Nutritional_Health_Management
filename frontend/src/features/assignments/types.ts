export type AssignmentStatus =
  | 'TRACKING'
  | 'PAUSED'
  | 'AUTO_SUSPENDED'
  | 'WAITING_CAPACITY'
  | 'ENDED'

export interface DoctorLoadResponse {
  doctorId: string
  fullName: string
  role: string
  specialty: string | null
  workContact: string | null
  trackingCount: number
  maxSlots: number
  otherAssignedCount: number
  capacityLabel: string
}

export interface AssignmentCandidateResponse {
  patientId: string
  patientCode: number | null
  fullName: string
  intakeId: string
  verifiedAt: string | null
  requestedDoctorId: string | null
  requestedDoctorName: string | null
}

export interface ActiveAssignmentItemResponse {
  assignmentId: string
  patientId: string
  patientCode: number | null
  patientFullName: string
  doctorId: string
  doctorFullName: string
  status: AssignmentStatus
  activeSlot: number | null
  startedAt: string | null
}

export interface AssignDoctorRequest {
  patientId: string
  doctorId: string
  reason: string | null
}

export interface AssignmentResponse {
  id: string
  patientId: string
  doctorId: string
  assignedBy: string
  status: AssignmentStatus
  activeSlot: number | null
  reason: string | null
  startedAt: string | null
  endedAt: string | null
  conversationId: string
  transferred: boolean
}

export interface DoctorDashboardResponse {
  doctorId: string
  trackingCount: number
  maxSlots: number
  otherAssignedCount: number
  capacityLabel: string
}

export interface DoctorPatientSummaryResponse {
  assignmentId: string
  patientId: string
  patientCode: number | null
  fullName: string
  status: AssignmentStatus
  activeSlot: number | null
  startedAt: string | null
}
