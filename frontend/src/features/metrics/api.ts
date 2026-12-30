import { apiClient } from '@/services/apiClient'

export type VitalKind = 'WEIGHT' | 'BP' | 'GLUCOSE'

export interface VitalMeasurementView {
  id: string
  patientId: string
  kind: VitalKind
  measuredAt: string
  enteredAt: string
  unit: string
  contextCode: string
  value1: number
  value2: number | null
  recordedHeightCm: number | null
  bmi: number | null
  replacesId: string | null
  assessment: {
    id: string
    ruleId: string | null
    state: 'RED' | 'WITHIN_CONFIG' | 'REVIEW_REQUIRED' | 'NOT_APPLICABLE'
    matchedValues: string[] | null
    assessedAt: string
  } | null
  redAlertId: string | null
  emergencyCritical?: boolean
  emergencyGuidance?: string | null
}

export interface ProgressResponse {
  patientId: string
  disclaimer: string
  weightSeries: { measuredAt: string; weightKg: number; bmi: number | null }[]
  bpSeries: { measuredAt: string; systolic: number; diastolic: number; contextCode: string }[]
  glucoseSeries: { measuredAt: string; value: number; unit: string; contextCode: string }[]
  nutritionSeries: { date: string; actualKcal: number | null; targetKcal: number | null; waterMl: number }[]
}

export const metricsApi = {
  list: (kind?: VitalKind) =>
    apiClient<VitalMeasurementView[]>(kind ? `/health-metrics?kind=${kind}` : '/health-metrics'),
  listByPatient: (patientId: string, kind?: VitalKind) => {
    const qs = new URLSearchParams({ patientId })
    if (kind) qs.set('kind', kind)
    return apiClient<VitalMeasurementView[]>(`/health-metrics?${qs.toString()}`)
  },
  create: (body: {
    kind: VitalKind
    measuredAt: string
    unit: string
    contextCode: string
    value1: number
    value2?: number | null
    recordedHeightCm?: number | null
    replacesId?: string | null
  }) => apiClient<VitalMeasurementView>('/health-metrics', { method: 'POST', body }),
  myProgress: (days = 30) => apiClient<ProgressResponse>(`/patients/me/progress?days=${days}`),
  patientProgress: (patientId: string, days = 30) =>
    apiClient<ProgressResponse>(`/patients/${encodeURIComponent(patientId)}/progress?days=${days}`),
}
