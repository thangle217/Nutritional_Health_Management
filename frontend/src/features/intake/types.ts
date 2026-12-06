export type IntakeStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'NEEDS_INFORMATION'
  | 'VERIFIED'
  | 'DECLINED'
  | 'WITHDRAWN'

export type IntakeDecision = 'VERIFIED' | 'NEEDS_INFORMATION' | 'DECLINED'

export interface AttachmentResponse {
  id: string
  fileName: string
  mimeType: string
  sizeBytes: number
  uploadedAt: string | null
  downloadUrl: string
}

export interface IntakeResponse {
  id: string
  patientId: string
  patientFullName: string | null
  patientCode: number | null
  previouslyExaminedHere: boolean
  requestedDoctorId: string | null
  requestedDoctorName: string | null
  facilityVisitRef: string | null
  declarationNotes: string | null
  status: IntakeStatus
  submittedAt: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  response: string | null
  attachments: AttachmentResponse[]
}

export interface DoctorOptionResponse {
  doctorId: string
  fullName: string
  specialty: string | null
}

export interface CreateIntakeRequest {
  previouslyExaminedHere: boolean
  requestedDoctorId: string | null
  facilityVisitRef: string | null
  declarationNotes: string | null
  submitNow: boolean
}

export interface UpdateIntakeRequest {
  previouslyExaminedHere: boolean
  requestedDoctorId: string | null
  facilityVisitRef: string | null
  declarationNotes: string | null
}

export interface ReviewIntakeRequest {
  decision: IntakeDecision
  response: string | null
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
