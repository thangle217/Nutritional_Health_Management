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

export function formatVietnamDate(date: Date) {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'long',
    timeZone: APP_TIME_ZONE,
  }).format(date)
}
