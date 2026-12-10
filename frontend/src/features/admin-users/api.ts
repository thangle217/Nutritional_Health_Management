import { apiClient } from '@/services/apiClient'
import type { Role } from '@/types/auth'

export type UserStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'CLOSED'

export interface ClinicianInfo {
  specialty: string | null
  qualifications: string | null
  experience: string | null
  academicTitle: string | null
  workContact: string | null
  activeTrackingCases: number
}

export interface AdminUserItem {
  id: string
  role: Role
  fullName: string
  email: string
  phone: string
  status: UserStatus
  emailVerified: boolean
  phoneVerified: boolean
  failedLoginCount: number
  lockedUntil: string | null
  lastLoginAt: string | null
  createdAt: string
  patientCode: number | null
  formattedPatientCode: string | null
  clinician: ClinicianInfo | null
}

export interface AdminUserPage {
  items: AdminUserItem[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export interface AdminUserSummary {
  totalUsers: number
  activeUsers: number
  pendingApprovalUsers: number
  lockedOrSuspendedUsers: number
  closedUsers: number
  adminCount: number
  activeAdminCount: number
  headDoctorCount: number
  doctorCount: number
  patientCount: number
  activeTrackingAssignments: number
}

export interface CreateStaffPayload {
  fullName: string
  email: string
  phone: string
  role: Exclude<Role, 'PATIENT'>
  initialStatus?: 'ACTIVE' | 'PENDING_APPROVAL'
  specialty?: string | null
  qualifications?: string | null
  experience?: string | null
  academicTitle?: string | null
  workContact?: string | null
  reason?: string | null
}

export interface CreateStaffResult {
  user: AdminUserItem
  temporaryPassword: string
}

export interface UpdateStatusPayload {
  status: UserStatus
  reason: string
}

export interface UpdateRolePayload {
  role: Exclude<Role, 'PATIENT'>
  reason: string
  specialty?: string | null
  qualifications?: string | null
  experience?: string | null
  academicTitle?: string | null
  workContact?: string | null
}

export interface ResetPasswordPayload {
  reason: string
}

export interface ResetPasswordResult {
  userId: string
  email: string
  temporaryPassword: string
}

export interface ListUsersQuery {
  search?: string
  role?: Role | ''
  status?: UserStatus | ''
  page?: number
  size?: number
}

export const ROLE_META: Record<Role, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' }> = {
  ADMIN: { label: 'Quản trị viên', tone: 'info' },
  HEAD_DOCTOR: { label: 'Trưởng khoa', tone: 'warning' },
  DOCTOR: { label: 'Bác sĩ điều trị', tone: 'success' },
  PATIENT: { label: 'Bệnh nhân', tone: 'muted' },
}

export const STATUS_META: Record<UserStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' }> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  PENDING_APPROVAL: { label: 'Chờ duyệt / Xác minh', tone: 'warning' },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'danger' },
  LOCKED: { label: 'Đang khóa', tone: 'danger' },
  CLOSED: { label: 'Đã đóng', tone: 'muted' },
}

export const adminUsersApi = {
  list(params: ListUsersQuery = {}) {
    const query = new URLSearchParams()
    if (params.search?.trim()) query.set('search', params.search.trim())
    if (params.role) query.set('role', params.role)
    if (params.status) query.set('status', params.status)
    query.set('page', String(params.page ?? 0))
    query.set('size', String(params.size ?? 20))
    return apiClient<AdminUserPage>(`/admin/users?${query.toString()}`)
  },
  summary() {
    return apiClient<AdminUserSummary>('/admin/users/summary')
  },
  createStaff(payload: CreateStaffPayload) {
    return apiClient<CreateStaffResult>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  updateStatus(userId: string, payload: UpdateStatusPayload) {
    return apiClient<AdminUserItem>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },
  updateRole(userId: string, payload: UpdateRolePayload) {
    return apiClient<AdminUserItem>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },
  resetPassword(userId: string, payload: ResetPasswordPayload) {
    return apiClient<ResetPasswordResult>(`/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}

export function formatVietnamDateTime(iso: string | null): string {
  if (!iso) return 'Chưa có'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date)
}
