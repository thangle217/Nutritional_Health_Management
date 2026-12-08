import type { StatusTone } from '@/components/shared/StatusBadge'
import type { AppointmentRequestType, AppointmentStatus } from './types'

export const appointmentStatusMeta: Record<AppointmentStatus, { label: string; tone: StatusTone }> = {
  REQUESTED: { label: 'Đã nhận yêu cầu (chưa chốt)', tone: 'info' },
  NEEDS_INFORMATION: { label: 'Đề xuất giờ / Cần bổ sung', tone: 'warning' },
  CONFIRMED: { label: 'Lịch hẹn chính thức', tone: 'success' },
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

export function toIsoOrNull(localDateTimeValue: string): string | null {
  const trimmed = localDateTimeValue.trim()
  if (!trimmed) return null
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}
