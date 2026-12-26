import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useAuth } from '@/app/authContext'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { reportsApi } from './api'

const CLINICAL_REPORTS = [
  { id: 1, label: '1. Tuân thủ nhật ký' },
  { id: 2, label: '2. Lệch Calo & Cảnh báo Vàng' },
  { id: 3, label: '3. Cảnh báo Đỏ & SLA' },
  { id: 4, label: '4. Tải theo dõi Bác sĩ' },
  { id: 5, label: '5. Hiệu chỉnh sau 48h' },
  { id: 6, label: '6. Theo dõi tự động' },
]

const CELL_ENUM_LABELS: Record<string, string> = {
  SUBMITTED: 'Đã gửi',
  DRAFT: 'Bản nháp',
  NOT_ASSESSED: 'Chưa đánh giá',
  WITHIN_TARGET: 'Đạt mục tiêu',
  YELLOW: 'Cảnh báo Vàng',
  OPEN: 'Chưa tiếp nhận',
  ACKNOWLEDGED: 'Đã tiếp nhận',
  RESOLVED: 'Đã giải quyết',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  RUNNING: 'Đang chạy',
  JOURNAL_SUBMITTED: 'Đã gửi nhật ký',
  JOURNAL_NOT_SUBMITTED: 'Chưa gửi nhật ký',
  MISSED_DATA_REMINDER: 'Nhắc thiếu dữ liệu',
  MISSED_DATA_DAY2: 'Thiếu dữ liệu ngày 2',
  MISSED_DATA_DAY3: 'Nhắc thiếu dữ liệu ngày 3',
  NOT_STARTED: 'Chưa ghi nhận',
  INCOMPLETE: 'Ghi chưa đủ',
  RECORDED_BUT_NOT_SENT: 'Đã lưu nháp, chưa gửi',
  AUTO_SUSPENDED: 'Tự động tạm ngưng',
  PRESCRIPTION_DUE: 'Phiếu sắp hết hạn',
  BR06_COMPLIANCE_SWEEP: 'Quét tuân thủ nhật ký',
  BR07_PRESCRIPTION_DUE_SWEEP: 'Nhắc phiếu sắp hết hạn',
  DB_BACKUP_CHECK: 'Kiểm tra sao lưu dữ liệu',
}

const viPercent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function formatReportCell(key: string, val: unknown): string {
  if (val == null || val === '') {
    return key.includes('sla') ? 'Đang trong hạn' : '—'
  }
  if (typeof val === 'boolean') {
    if (key.includes('sla')) return val ? 'Đạt' : 'Chưa đạt'
    return val ? 'Có' : 'Không'
  }
  if (key.includes('percent')) {
    const num = Number(val)
    if (Number.isFinite(num)) return `${viPercent.format(num)}%`
  }
  if (typeof val === 'number') {
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)))
  }
  const str = String(val)
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-')
    return `${d}/${m}/${y}`
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(str)) {
    const dt = new Date(str)
    if (!Number.isNaN(dt.getTime())) return dt.toLocaleString('vi-VN')
  }
  if (/^\d+\.\d+$/.test(str)) {
    return String(Number(str))
  }
  return CELL_ENUM_LABELS[str] ?? str
}

export function ReportsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const available = isAdmin ? [{ id: 7, label: '7. Vận hành & Tác vụ nền' }] : CLINICAL_REPORTS

  const [reportId, setReportId] = useState<number>(isAdmin ? 7 : 1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [exporting, setExporting] = useState(false)
  const toast = useToast()

  const query = useQuery({
    queryKey: ['report', reportId, from, to],
    queryFn: () => reportsApi.getReport(reportId, from || undefined, to || undefined),
  })

  async function handleExport() {
    setExporting(true)
    try {
      await reportsApi.downloadCsv(reportId, from || undefined, to || undefined)
      toast(`Đã xuất file report-${reportId}.csv`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Lỗi xuất CSV')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Báo cáo tổng hợp &amp; Xuất CSV</h1>
          <p className="mt-1 text-sm text-quiet">
            {isAdmin
              ? 'Tổng hợp lượt chạy tác vụ nền và vận hành hệ thống (kiểm tra quyền và ghi nhật ký khi xuất CSV).'
              : 'Dữ liệu lịch sử giữ đúng bác sĩ phụ trách tại thời điểm phát sinh và kiểm tra quyền ngay lúc xuất CSV.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="form-field">
            <label htmlFor="report-from-date">Từ ngày</label>
            <input
              id="report-from-date"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 min-h-11 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
            />
          </div>
          <div className="form-field">
            <label htmlFor="report-to-date">Đến ngày</label>
            <input
              id="report-to-date"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 min-h-11 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
            />
          </div>
          <Button variant="outline" disabled={exporting} onClick={() => void handleExport()}>
            <Download size={16} /> Xuất CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {available.map(r => (
          <Button
            key={r.id}
            type="button"
            variant={reportId === r.id ? 'primary' : 'outline'}
            aria-pressed={reportId === r.id}
            onClick={() => setReportId(r.id)}
          >
            {r.label}
          </Button>
        ))}
      </div>

      {query.isPending && <LoadingState />}
      {query.error instanceof ApiError && query.error.response.status === 403 && <ForbiddenState />}
      {query.isError && !(query.error instanceof ApiError && query.error.response.status === 403) && (
        <ErrorState
          message={query.error instanceof ApiError ? query.error.message : 'Chưa tải được dữ liệu báo cáo.'}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.data && (
        <div className="grid gap-3 rounded-2xl border border-line bg-paper p-5">
          <div>
            <h2 className="text-lg font-bold text-ink">{query.data.title}</h2>
            <p className="text-xs text-quiet">
              {query.data.scopeDescription} • Kỳ: {formatReportCell('fromDate', query.data.fromDate)} &rarr; {formatReportCell('toDate', query.data.toDate)}
            </p>
          </div>
          {query.data.rows.length === 0 ? (
            <EmptyState message="Không có bản ghi nào trong kỳ báo cáo." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-accent/50">
                    {query.data.columns.map(col => (
                      <th key={col.key} className="whitespace-nowrap px-3 py-2 font-bold text-ink">{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {query.data.rows.map((row, idx) => (
                    <tr key={idx} className="border-b border-line/60">
                      {query.data.columns.map(col => (
                        <td key={col.key} className="px-3 py-2 text-ink">{formatReportCell(col.key, row[col.key])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
