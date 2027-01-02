import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, ShieldCheck } from 'lucide-react'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { formatDateTimeDMY } from '@/utils/format'
import { adminOpsApi } from './api'

const ACTION_LABELS: Record<string, string> = {
  ADMIN_USER_CREATED: 'Tạo tài khoản',
  ADMIN_USER_STATUS_CHANGED: 'Đổi trạng thái tài khoản',
  ADMIN_USER_ROLE_CHANGED: 'Đổi vai trò tài khoản',
  SYSTEM_SETTING_UPDATED: 'Cập nhật tham số hệ thống',
  OPERATION_TRIGGERED: 'Kích hoạt tác vụ nền',
  AUDIT_CLINICAL_VIEW: 'Mở xem dữ liệu lâm sàng',
  ASSIGNMENT_CREATED: 'Phân công bác sĩ',
  ASSIGNMENT_TRANSFERRED: 'Điều chuyển bác sĩ',
  ASSIGNMENT_RESUMED: 'Phục hồi theo dõi',
  ASSIGNMENT_WAITING_CAPACITY: 'Chuyển chờ suất',
  INTAKE_REVIEWED: 'Xét duyệt tiếp nhận',
  INTAKE_VERIFIED: 'Xác minh hồ sơ tiếp nhận',
  INTAKE_DECLINED: 'Từ chối hồ sơ tiếp nhận',
  INTAKE_NEEDS_INFORMATION: 'Yêu cầu bổ sung hồ sơ',
  APPOINTMENT_MANAGED: 'Quản lý lịch hẹn',
  TRACKING_PAUSE_APPROVED: 'Duyệt tạm dừng theo dõi',
  TRACKING_PAUSE_REJECTED: 'Từ chối tạm dừng theo dõi',
  REPORT_EXPORT_CSV: 'Xuất báo cáo CSV',
  PRESCRIPTION_PUBLISHED: 'Ban hành phiếu thực đơn',
  PRESCRIPTION_VERSION_PUBLISHED: 'Ban hành phiên bản thực đơn',
  PRESCRIPTION_CLOSED: 'Đóng phiếu thực đơn',
  PRESCRIPTION_CANCELLED: 'Hủy phiếu thực đơn',
  PRESCRIPTION_STOPPED_EARLY: 'Dừng sớm phiếu thực đơn',
  THRESHOLD_APPROVED: 'Ban hành ngưỡng cảnh báo',
  THRESHOLD_RETIRED: 'Ngừng áp dụng ngưỡng',
  FOOD_REVIEWED: 'Duyệt món ăn',
  TEMPLATE_REVIEWED: 'Duyệt thực đơn mẫu',
  ALERT_ACKNOWLEDGED: 'Tiếp nhận cảnh báo',
  ALERT_RESOLVED: 'Giải quyết cảnh báo',
}

const OBJECT_TYPE_LABELS: Record<string, string> = {
  app_user: 'Tài khoản',
  system_setting: 'Tham số hệ thống',
  operation_run: 'Tác vụ nền',
  audit_event: 'Nhật ký kiểm toán',
  assignment: 'Phân công theo dõi',
  patient_intake: 'Hồ sơ tiếp nhận',
  appointment: 'Lịch hẹn',
  tracking_pause: 'Tạm dừng theo dõi',
  report: 'Báo cáo',
  prescription: 'Phiếu thực đơn',
  prescription_version: 'Phiên bản thực đơn',
  food_version: 'Món ăn',
  meal_template_version: 'Thực đơn mẫu',
  threshold_rule: 'Ngưỡng cảnh báo',
  alert: 'Cảnh báo',
  journal_correction_request: 'Yêu cầu hiệu chỉnh',
}

const META_KEY_LABELS: Record<string, string> = {
  role: 'Vai trò',
  newStatus: 'Trạng thái mới',
  previousStatus: 'Trạng thái cũ',
  status: 'Trạng thái',
  taskCode: 'Tác vụ',
  operationRunId: 'Mã lượt chạy',
  reportId: 'Mã báo cáo',
  format: 'Định dạng',
  includeClinical: 'Mở dữ liệu lâm sàng',
  decision: 'Quyết định',
  action: 'Thao tác',
  doctorId: 'Mã bác sĩ',
  activeSlot: 'Suất theo dõi',
  assignmentId: 'Mã phân công',
  transferred: 'Điều chuyển bác sĩ',
  patientId: 'Mã bệnh nhân',
  intakeId: 'Mã hồ sơ tiếp nhận',
}

const META_VALUE_LABELS: Record<string, string> = {
  DOCTOR: 'Bác sĩ điều trị',
  HEAD_DOCTOR: 'Trưởng khoa',
  ADMIN: 'Quản trị viên',
  PATIENT: 'Bệnh nhân',
  ACTIVE: 'Đang hoạt động',
  PENDING_APPROVAL: 'Chờ duyệt',
  SUSPENDED: 'Tạm ngưng',
  LOCKED: 'Đang khóa',
  CLOSED: 'Đã đóng',
  BR06_COMPLIANCE_SWEEP: 'Quét tuân thủ nhật ký',
  BR07_PRESCRIPTION_DUE_SWEEP: 'Nhắc phiếu sắp hết hạn',
  DB_BACKUP_CHECK: 'Kiểm tra sao lưu dữ liệu',
  CONFIRMED: 'Đã xác nhận',
  DECLINED: 'Từ chối',
  NEEDS_INFORMATION: 'Cần bổ sung',
  VERIFIED: 'Đã xác minh',
  true: 'Có',
  false: 'Không',
}

function formatMetaValue(val: unknown): string {
  if (typeof val === 'object' && val !== null) return JSON.stringify(val)
  const str = String(val)
  return META_VALUE_LABELS[str] ?? str
}

export function AuditLogsPage() {
  const [includeClinical, setIncludeClinical] = useState(false)
  const [reasonDraft, setReasonDraft] = useState('')
  const [activeReason, setActiveReason] = useState<string | undefined>(undefined)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['admin-audit-logs', includeClinical, activeReason],
    queryFn: () => adminOpsApi.listAuditLogs(includeClinical, activeReason),
  })

  if (query.isPending) return <LoadingState />
  if (query.error instanceof ApiError && query.error.response.status === 403) return <ForbiddenState home="/admin" />
  if (query.isError) return <ErrorState message="Chưa tải được nhật ký kiểm toán." onRetry={() => void query.refetch()} />

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-line bg-paper p-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
          <ShieldCheck size={24} className="text-pine" /> Nhật ký kiểm toán hệ thống
        </h1>
        <p className="mt-1 text-sm text-quiet">
          Dữ liệu lâm sàng của bệnh nhân được che mặc định. Chỉ mở xem khi có lý do hỗ trợ kỹ thuật hợp lệ (hệ thống tự ghi nhận lượt mở xem).
        </p>
      </div>

      {errorMsg && <p className="form-error" role="alert">{errorMsg}</p>}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-4">
        <input
          aria-label="Lý do hỗ trợ kỹ thuật"
          placeholder="Nhập lý do hỗ trợ kỹ thuật để mở khóa xem thông tin lâm sàng..."
          value={reasonDraft}
          onChange={(e) => setReasonDraft(e.target.value)}
          className="min-h-11 flex-1 rounded-xl border border-input bg-cream px-3 text-sm text-ink transition-colors focus:border-pine focus:bg-paper"
        />
        {!includeClinical ? (
          <Button
            variant="outline"
            onClick={() => {
              if (!reasonDraft.trim()) {
                setErrorMsg('Bắt buộc nhập lý do hỗ trợ kỹ thuật trước khi mở khóa.')
                return
              }
              setErrorMsg(null)
              setActiveReason(reasonDraft.trim())
              setIncludeClinical(true)
            }}
          >
            <Eye size={16} /> Mở xem chi tiết
          </Button>
        ) : (
          <Button variant="outline" onClick={() => { setIncludeClinical(false); setActiveReason(undefined) }}>
            Che lại dữ liệu lâm sàng
          </Button>
        )}
      </div>

      {query.data.length === 0 ? (
        <EmptyState message="Chưa có bản ghi kiểm toán nào." />
      ) : (
        <div className="grid gap-2">
          {query.data.map(log => {
            const metaEntries = Object.entries(log.metadata ?? {}).filter(([k]) => k !== 'masked' && k !== 'notice' && k !== 'seed_tag')
            return (
              <div key={log.id} className="grid gap-1.5 rounded-2xl border border-line bg-paper p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">{ACTION_LABELS[log.action] ?? log.action}</span>
                    <StatusBadge label={OBJECT_TYPE_LABELS[log.objectType] ?? log.objectType} tone="info" />
                    {log.clinicalMasked && <StatusBadge label="Đã che lâm sàng" tone="muted" />}
                  </div>
                  <span className="text-xs text-quiet">{formatDateTimeDMY(log.occurredAt)}</span>
                </div>
                <p className="text-xs text-quiet">
                  Người thực hiện: {log.actorName ?? log.actorId ?? 'Hệ thống'} • Lý do: {log.reason ?? '—'}
                </p>
                {log.clinicalMasked ? (
                  <p className="text-xs text-muted-foreground">
                    Thông tin bệnh nhân &amp; chi tiết hồ sơ đang được che (nhập lý do hỗ trợ để mở xem).
                  </p>
                ) : (
                  (log.patientName || log.patientId || log.objectId || metaEntries.length > 0) && (
                    <div className="mt-1 rounded-xl border border-line bg-cream-soft px-3 py-2 text-xs text-ink">
                      {(log.patientName || log.patientId) && (
                        <p>
                          <span className="font-semibold">Bệnh nhân:</span>{' '}
                          {log.patientName ? `${log.patientName} (${log.patientId})` : log.patientId}
                        </p>
                      )}
                      {log.objectId && (
                        <p>
                          <span className="font-semibold">Mã đối tượng:</span> {log.objectId}
                        </p>
                      )}
                      {metaEntries.length > 0 && (
                        <p className="break-all">
                          <span className="font-semibold">Chi tiết:</span>{' '}
                          {metaEntries.map(([k, v]) => `${META_KEY_LABELS[k] ?? k}: ${formatMetaValue(v)}`).join(' · ')}
                        </p>
                      )}
                    </div>
                  )
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
