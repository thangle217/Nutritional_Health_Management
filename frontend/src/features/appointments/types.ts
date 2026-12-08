export type AppointmentRequestType = 'INITIAL_EXAM' | 'FOLLOW_UP' | 'CONSULTATION'

export type AppointmentStatus =
  | 'REQUESTED'
  | 'NEEDS_INFORMATION'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'NO_SHOW'

export type AppointmentAction =
  | 'CONFIRMED'
  | 'NEEDS_INFORMATION'
  | 'DECLINED'
  | 'COMPLETED'
  | 'NO_SHOW'

export interface SpecialistDirectoryItemResponse {
  doctorId: string
  fullName: string
  role: string
  specialty: string | null
  qualifications: string | null
  experience: string | null
  academicTitle: string | null
  workContact: string | null
}

export interface AppointmentResponse {
  id: string
  patientId: string
  patientCode: number | null
  patientFullName: string | null
  patientVerifiedPhone: string | null
  assignmentId: string | null
  requestType: AppointmentRequestType
  preferredStart: string | null
  preferredEnd: string | null
  patientReason: string | null
  confirmedStart: string | null
  confirmedEnd: string | null
  confirmedDoctorId: string | null
  confirmedDoctorName: string | null
  doctorWorkContact: string | null
  status: AppointmentStatus
  response: string | null
  createdAt: string | null
}

export interface CreateAppointmentRequest {
  requestType: AppointmentRequestType
  preferredStart: string | null
  preferredEnd: string | null
  patientReason: string | null
}

export interface ManageAppointmentRequest {
  action: AppointmentAction
  confirmedStart?: string | null
  confirmedEnd?: string | null
  confirmedDoctorId?: string | null
  response?: string | null
}
