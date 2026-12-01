export type Role = 'PATIENT' | 'DOCTOR' | 'HEAD_DOCTOR' | 'ADMIN'
export type PortalAccess = 'LIMITED' | 'FULL'

export interface CurrentUser {
  userId: string
  role: Role
  patientId: string | null
  clinicianId: string | null
  fullName: string
  email: string
  phoneVerified: boolean
  portalAccess: PortalAccess | null
}

export interface AuthSession {
  accessToken: string
  expiresIn: number
  user: CurrentUser
}

export interface ApiErrorResponse {
  timestamp?: string
  status: number
  code: string
  message: string
  fieldErrors?: Record<string, string>
  traceId?: string
}
