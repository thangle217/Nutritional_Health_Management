import type { StatusTone } from '@/components/shared/StatusBadge'
import { APP_TIME_ZONE } from '@/utils/format'
import type { TrackingPauseStatus } from './types'

export const pauseStatusMeta: Record<TrackingPauseStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'info' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Đã rút', tone: 'muted' },
}

export function todayInVietnamIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(new Date())
}
