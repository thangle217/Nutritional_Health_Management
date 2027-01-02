import { describe, expect, it } from 'vitest'
import {
  formatDateDMY,
  formatDateRangeDMY,
  formatDateTimeDMY,
  formatVietnamDate,
} from './format'

describe('date formatting (dd/MM/yyyy in Asia/Ho_Chi_Minh)', () => {
  it('formats pure YYYY-MM-DD strings without timezone shift', () => {
    expect(formatDateDMY('2026-12-05')).toBe('05/12/2026')
    expect(formatDateDMY('2026-01-09')).toBe('09/01/2026')
    expect(formatVietnamDate('2026-12-29')).toBe('29/12/2026')
  })

  it('converts UTC timestamps across midnight to Asia/Ho_Chi_Minh date', () => {
    expect(formatDateDMY('2026-12-05T18:30:00Z')).toBe('06/12/2026')
    expect(formatVietnamDate(new Date('2026-12-05T18:30:00Z'))).toBe('06/12/2026')
  })

  it('formats date-time as dd/MM/yyyy HH:mm in Asia/Ho_Chi_Minh', () => {
    expect(formatDateTimeDMY('2026-12-05T18:30:00Z')).toBe('06/12/2026 01:30')
    expect(formatDateTimeDMY('2026-12-05T17:00:00Z')).toBe('06/12/2026 00:00')
  })

  it('formats same-day and cross-day appointment ranges cleanly', () => {
    expect(formatDateRangeDMY('2026-12-06T01:30:00Z', '2026-12-06T02:00:00Z')).toBe(
      '06/12/2026 08:30 → 09:00',
    )
    expect(formatDateRangeDMY('2026-12-06T16:30:00Z', '2026-12-06T18:15:00Z')).toBe(
      '06/12/2026 23:30 → 07/12/2026 01:15',
    )
    expect(formatDateRangeDMY('2026-12-06T02:00:00Z', '2026-12-06T01:00:00Z')).toBe(
      '06/12/2026 09:00',
    )
    expect(formatDateRangeDMY('2026-12-06T01:30:00Z', null)).toBe('06/12/2026 08:30')
  })

  it('returns fallback for empty or invalid values', () => {
    expect(formatDateDMY(null)).toBe('—')
    expect(formatDateDMY(undefined)).toBe('—')
    expect(formatDateDMY('')).toBe('—')
    expect(formatDateDMY('not-a-date')).toBe('—')
    expect(formatDateDMY(null, 'Chưa có')).toBe('Chưa có')
    expect(formatDateTimeDMY('bad-iso')).toBe('—')
    expect(formatDateRangeDMY(null, '2026-12-06T02:00:00Z')).toBe('—')
  })
})
