export const APP_TIME_ZONE = 'Asia/Ho_Chi_Minh'
export const DOCTOR_CASE_LIMIT = 30

export const units = {
  height: 'cm',
  weight: 'kg',
  energy: 'kcal',
  macros: 'g',
  sodium: 'mg',
  cholesterol: 'mg',
  water: 'ml',
  pressure: 'mmHg',
  glucose: 'mmol/L',
} as const

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const dmyPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: APP_TIME_ZONE,
})

const dmyTimePartsFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: APP_TIME_ZONE,
})

function extractParts(formatter: Intl.DateTimeFormat, date: Date): Record<string, string> {
  const parts: Record<string, string> = {}
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value
    }
  }
  return parts
}

function parseDateInput(input: Date | string | null | undefined): Date | null {
  if (input == null || input === '') return null
  const date = input instanceof Date ? input : new Date(input)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateDMY(input: Date | string | null | undefined, fallback = '—'): string {
  if (input == null || input === '') return fallback
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return fallback
    const match = ISO_DATE_RE.exec(trimmed)
    if (match) return `${match[3]}/${match[2]}/${match[1]}`
    const parsed = parseDateInput(trimmed)
    if (!parsed) return fallback
    const p = extractParts(dmyPartsFormatter, parsed)
    return `${p.day}/${p.month}/${p.year}`
  }
  const parsed = parseDateInput(input)
  if (!parsed) return fallback
  const p = extractParts(dmyPartsFormatter, parsed)
  return `${p.day}/${p.month}/${p.year}`
}

export function formatDateTimeDMY(input: Date | string | null | undefined, fallback = '—'): string {
  const parsed = parseDateInput(input)
  if (!parsed) return fallback
  const p = extractParts(dmyTimePartsFormatter, parsed)
  const hour = p.hour === '24' ? '00' : p.hour
  return `${p.day}/${p.month}/${p.year} ${hour}:${p.minute}`
}

export function formatDateRangeDMY(
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
  fallback = '—',
): string {
  if (start == null || start === '') return fallback
  const startDt = parseDateInput(start)
  if (end == null || end === '') return formatDateTimeDMY(start, fallback)
  const endDt = parseDateInput(end)
  if (!startDt || !endDt || startDt > endDt) return formatDateTimeDMY(start, fallback)

  const sp = extractParts(dmyTimePartsFormatter, startDt)
  const ep = extractParts(dmyTimePartsFormatter, endDt)
  const sh = sp.hour === '24' ? '00' : sp.hour
  const eh = ep.hour === '24' ? '00' : ep.hour
  const startDate = `${sp.day}/${sp.month}/${sp.year}`
  const endDate = `${ep.day}/${ep.month}/${ep.year}`
  if (startDate === endDate) {
    return `${startDate} ${sh}:${sp.minute} → ${eh}:${ep.minute}`
  }
  return `${startDate} ${sh}:${sp.minute} → ${endDate} ${eh}:${ep.minute}`
}

export function formatVietnamDate(date: Date | string | null | undefined): string {
  return formatDateDMY(date)
}
