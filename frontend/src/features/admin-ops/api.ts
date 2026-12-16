import { apiClient } from '@/services/apiClient'

export interface SettingHistoryView {
  id: number
  settingKey: string
  versionNo: number
  oldValueJson: unknown
  newValueJson: unknown
  changeReason: string
  changedBy: string
  changedAt: string
}

export interface SystemSettingView {
  settingKey: string
  valueJson: unknown
  description: string | null
  versionNo: number
  updatedBy: string | null
  updatedAt: string
  history: SettingHistoryView[]
}

export interface OperationRunView {
  id: number
  taskCode: string
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED'
  startedAt: string
  finishedAt: string | null
  metadata: Record<string, unknown>
}

export interface AuditLogView {
  id: number
  actorId: string | null
  actorName: string | null
  action: string
  objectType: string
  objectId: string | null
  patientId: string | null
  patientName?: string | null
  reason: string | null
  sourceIp: string | null
  metadata: Record<string, unknown>
  clinicalMasked: boolean
  occurredAt: string
}

export interface AdminOpsSummaryView {
  settingsCount: number
  operationsLast24h: number
  failedOperationsLast24h: number
  auditEventsLast24h: number
}

export const adminOpsApi = {
  summary: () => apiClient<AdminOpsSummaryView>('/admin/ops-summary'),
  listSettings: () => apiClient<SystemSettingView[]>('/admin/settings'),
  getSetting: (key: string) => apiClient<SystemSettingView>(`/admin/settings/${encodeURIComponent(key)}`),
  updateSetting: (key: string, body: { valueJson: unknown; description?: string; changeReason: string }) =>
    apiClient<SystemSettingView>(`/admin/settings/${encodeURIComponent(key)}`, { method: 'PUT', body }),
  listOperations: () => apiClient<OperationRunView[]>('/admin/operations'),
  triggerOperation: (body: { taskCode: 'BR06_COMPLIANCE_SWEEP' | 'BR07_PRESCRIPTION_DUE_SWEEP' | 'DB_BACKUP_CHECK'; note?: string }) =>
    apiClient<OperationRunView>('/admin/operations', { method: 'POST', body }),
  listAuditLogs: (includeClinical: boolean, supportReason?: string) => {
    const params = new URLSearchParams({ includeClinical: String(includeClinical) })
    if (includeClinical && supportReason) params.set('supportReason', supportReason)
    return apiClient<AuditLogView[]>(`/admin/audit-logs?${params.toString()}`)
  },
}
