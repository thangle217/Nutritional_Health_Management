import { apiClient, authSession } from '@/services/apiClient'

export interface ReportColumn {
  key: string
  label: string
}

export interface ReportResponse {
  reportId: number
  title: string
  scopeDescription: string
  fromDate: string
  toDate: string
  generatedAt: string
  columns: ReportColumn[]
  rows: Record<string, unknown>[]
}

export const reportsApi = {
  getReport: (reportId: number, from?: string, to?: string) => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const qs = params.toString()
    return apiClient<ReportResponse>(`/reports/${reportId}${qs ? `?${qs}` : ''}`)
  },
  async downloadCsv(reportId: number, from?: string, to?: string) {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const qs = params.toString()
    const token = authSession.get()?.accessToken
    const headers = new Headers()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const res = await fetch(`/api/v1/reports/${reportId}/export.csv${qs ? `?${qs}` : ''}`, {
      headers,
      credentials: 'same-origin',
    })
    if (!res.ok) {
      let msg = 'Không thể xuất file CSV (kiểm tra quyền truy cập hoặc khoảng ngày).'
      try {
        const err = await res.json() as { message?: string }
        if (err?.message) msg = err.message
      } catch {
        // ignore non-JSON error body
      }
      throw new Error(msg)
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `report-${reportId}.csv`
    a.click()
    URL.revokeObjectURL(url)
  },
}
