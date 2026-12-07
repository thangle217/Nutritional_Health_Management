import type { StatusTone } from '@/components/shared/StatusBadge'
import { APP_TIME_ZONE } from '@/utils/format'
import type { IntakeStatus } from './types'

export const intakeStatusMeta: Record<IntakeStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Bản nháp', tone: 'muted' },
  SUBMITTED: { label: 'Chờ duyệt', tone: 'info' },
  NEEDS_INFORMATION: { label: 'Cần bổ sung', tone: 'warning' },
  VERIFIED: { label: 'Đã xác minh', tone: 'success' },
  DECLINED: { label: 'Từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'muted' },
}

export const OPEN_INTAKE_STATUSES = new Set<IntakeStatus>([
  'DRAFT',
  'SUBMITTED',
  'NEEDS_INFORMATION',
])

export function formatVietnamDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: APP_TIME_ZONE,
  }).format(parsed)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
