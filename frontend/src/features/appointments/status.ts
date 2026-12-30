import type { StatusTone } from '@/components/shared/StatusBadge'
import type { AppointmentRequestType, AppointmentStatus } from './types'

export const appointmentStatusMeta: Record<AppointmentStatus, { label: string; tone: StatusTone }> = {
  REQUESTED: { label: 'Chờ xác nhận', tone: 'info' },
  NEEDS_INFORMATION: { label: 'Cần phản hồi', tone: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'success' },
  COMPLETED: { label: 'Đã hoàn tất', tone: 'muted' },
  DECLINED: { label: 'Từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'muted' },
  NO_SHOW: { label: 'Vắng mặt', tone: 'danger' },
}

export const requestTypeLabel: Record<AppointmentRequestType, string> = {
  INITIAL_EXAM: 'Khám lần đầu',
  FOLLOW_UP: 'Tái khám',
  CONSULTATION: 'Tư vấn dinh dưỡng',
}

export const CLINIC_TIME_SLOTS = {
  morning: ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00'],
  afternoon: ['13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'],
} as const

export function shiftVietnamDateIso(baseIso: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(baseIso.trim())
  if (!match) return baseIso
  const d = new Date(`${baseIso.trim()}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return baseIso
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

export function combineVietnamDateTimeToIso(dateIso: string, timeHHmm: string): string | null {
  const dateTrimmed = dateIso.trim()
  const timeTrimmed = timeHHmm.trim()
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateTrimmed)
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeTrimmed)
  if (!dateMatch || !timeMatch) return null
  const year = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const day = Number(dateMatch[3])
  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null
  // Verify calendar date did not overflow (e.g. 2026-02-31)
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year
    || check.getUTCMonth() + 1 !== month
    || check.getUTCDate() !== day
  ) {
    return null
  }
  const date = new Date(`${dateTrimmed}T${timeTrimmed}:00+07:00`)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function toIsoOrNull(localDateTimeValue: string): string | null {
  const trimmed = localDateTimeValue.trim()
  if (!trimmed) return null
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}
