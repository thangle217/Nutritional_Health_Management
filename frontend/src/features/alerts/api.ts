import { apiClient } from '@/services/apiClient'

export interface AlertView {
  id: string
  patientId: string
  patientName: string
  assignmentId: string | null
  type: 'RED_VITAL' | 'YELLOW_CALORIE'
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'
  journalDate: string | null
  occurredAt: string
  acknowledgeDueAt: string | null
  resolveDueAt: string | null
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  resolvedAt: string | null
  resolvedBy: string | null
  resolution: string | null
  acknowledgeOverdue: boolean
  resolveOverdue: boolean
  detailSummary?: string | null
  disclaimer: string
}

export interface AlertSummaryView {
  openRedCount: number
  acknowledgedRedCount: number
  openYellowCount: number
  overdueSlaCount: number
  pendingCorrectionCount: number
}

export interface ThresholdClauseInput {
  operand: 'SYSTOLIC' | 'DIASTOLIC' | 'GLUCOSE'
  comparison: 'LT' | 'LE' | 'GT' | 'GE'
  limitValue: number
}

export interface ThresholdRuleView {
  id: string
  code: string
  versionNo: number
  kind: 'BP' | 'GLUCOSE'
  unit: string
  contextCode: string
  patientId: string | null
  conditionId: string | null
  conditionPriority: number | null
  status: 'DRAFT' | 'APPROVED' | 'RETIRED'
  effectiveFrom: string
  effectiveUntil: string | null
  clauses: (ThresholdClauseInput & { id: string })[]
}

export const alertsApi = {
  listAlerts: (status?: string, type?: string) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (type) params.set('type', type)
    const qs = params.toString()
    return apiClient<AlertView[]>(qs ? `/alerts?${qs}` : '/alerts')
  },
  summary: () => apiClient<AlertSummaryView>('/alerts/summary'),
  acknowledge: (id: string) => apiClient<AlertView>(`/alerts/${id}/acknowledge`, { method: 'POST' }),
  resolve: (id: string, resolution: string) =>
    apiClient<AlertView>(`/alerts/${id}/resolve`, { method: 'POST', body: { resolution } }),
  listThresholds: () => apiClient<ThresholdRuleView[]>('/head-doctor/thresholds'),
  createThreshold: (body: {
    code: string
    kind: 'BP' | 'GLUCOSE'
    unit: string
    contextCode: string
    patientId?: string | null
    conditionId?: string | null
    conditionPriority?: number | null
    effectiveFrom: string
    approveImmediately: boolean
    clauses: ThresholdClauseInput[]
  }) => apiClient<ThresholdRuleView>('/head-doctor/thresholds', { method: 'POST', body }),
  retireThreshold: (id: string) => apiClient<void>(`/head-doctor/thresholds/${id}/retire`, { method: 'POST' }),
}
