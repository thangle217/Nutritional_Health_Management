import type { Role } from '@/types/auth'

export const roleHome: Record<Role, string> = {
  PATIENT: '/patient',
  DOCTOR: '/doctor',
  HEAD_DOCTOR: '/head-doctor',
  ADMIN: '/admin',
}
