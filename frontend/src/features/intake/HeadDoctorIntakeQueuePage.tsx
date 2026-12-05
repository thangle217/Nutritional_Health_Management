import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Eye, MessageSquareWarning, XCircle } from 'lucide-react'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import { AttachmentPreviewModal } from './AttachmentPreviewModal'
import { listHeadDoctorIntakes, reviewIntake } from './api'
import { formatFileSize, formatVietnamDateTime, intakeStatusMeta } from './status'
import type { AttachmentResponse, IntakeDecision, IntakeResponse, IntakeStatus } from './types'

const FILTER_OPTIONS: { value: IntakeStatus | ''; label: string }[] = [
  { value: 'SUBMITTED', label: 'Chờ duyệt' },
  { value: 'NEEDS_INFORMATION', label: 'Cần bổ sung' },
  { value: 'VERIFIED', label: 'Đã xác minh' },
  { value: 'DECLINED', label: 'Đã từ chối' },
  { value: '', label: 'Tất cả' },
]

export function HeadDoctorIntakeQueuePage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<IntakeStatus | ''>('SUBMITTED')
  const [page, setPage] = useState(0)
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [errorsById, setErrorsById] = useState<Record<string, string>>({})
  const [conflictBanner, setConflictBanner] = useState<string | null>(null)
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentResponse | null>(null)

  const queueQuery = useQuery({
    queryKey: ['head-doctor-intakes', statusFilter, page],
    queryFn: () => listHeadDoctorIntakes({ status: statusFilter, page, size: 10 }),
  })

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      response,
    }: {
      id: string
      decision: IntakeDecision
      response: string | null
    }) => reviewIntake(id, { decision, response }),
    onSuccess: async (_updated, variables) => {
      setConflictBanner(null)
      setErrorsById(prev => ({ ...prev, [variables.id]: '' }))
      const message =
        variables.decision === 'VERIFIED'
          ? 'Đã xác minh hồ sơ tiếp nhận.'
          : variables.decision === 'NEEDS_INFORMATION'
            ? 'Đã gửi yêu cầu bổ sung cho bệnh nhân.'
            : 'Đã từ chối hồ sơ tiếp nhận.'
      toast(message)
      await queryClient.invalidateQueries({ queryKey: ['head-doctor-intakes'] })
    },
    onError: async (error, variables) => {
      if (error instanceof ApiError && error.response.status === 409) {
        const msg = 'Hồ sơ đã được xử lý trước đó. Hàng đợi đang được tải lại.'
        setConflictBanner(msg)
        toast(msg)
        await queryClient.invalidateQueries({ queryKey: ['head-doctor-intakes'] })
        return
      }
      const msg = error instanceof ApiError ? error.message : 'Không thể xử lý duyệt hồ sơ.'
      setErrorsById(prev => ({ ...prev, [variables.id]: msg }))
    },
  })

  function submitDecision(item: IntakeResponse, decision: IntakeDecision) {
    const note = (notesById[item.id] ?? '').trim()
    if ((decision === 'NEEDS_INFORMATION' || decision === 'DECLINED') && !note) {
      setErrorsById(prev => ({
        ...prev,
        [item.id]: 'Bắt buộc nhập lý do / nội dung phản hồi khi yêu cầu bổ sung hoặc từ chối.',
      }))
      return
    }
    setErrorsById(prev => ({ ...prev, [item.id]: '' }))
    reviewMutation.mutate({ id: item.id, decision, response: note || null })
  }

  if (queueQuery.isLoading) return <LoadingState />

  if (queueQuery.isError) {
    if (queueQuery.error instanceof ApiError && queueQuery.error.response.status === 403) {
      return <ForbiddenState home="/head-doctor" />
    }
    const msg =
      queueQuery.error instanceof ApiError
        ? queueQuery.error.message
        : 'Không tải được hàng đợi tiếp nhận.'
    return <ErrorState message={msg} onRetry={() => void queueQuery.refetch()} />
  }

  const pageData = queueQuery.data
  const items = pageData?.content ?? []

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
        <div>
          <p className="text-xs font-bold tracking-wide text-pine uppercase">
            Hàng đợi xác minh (SCR-HD-01B)
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">
            Duyệt hồ sơ tiếp nhận bệnh nhân
          </h1>
          <p className="mt-1 text-sm text-quiet">
            Xác minh lượt khám và minh chứng trước khi mở bước phân công bác sĩ. Nguyện vọng bác sĩ chỉ
            mang tính tham khảo.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái tiếp nhận">
          {FILTER_OPTIONS.map(opt => {
            const active = statusFilter === opt.value
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.value)
                  setPage(0)
                }}
                className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-pine bg-pine text-paper'
                    : 'border-line bg-cream-soft text-ink hover:border-pine'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </section>

      {conflictBanner && (
        <div
          role="alert"
          className="rounded-2xl border border-[#fcd34d] bg-[#fef3c7] px-4 py-3 text-sm font-medium text-[#92400e]"
        >
          {conflictBanner}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState message="Không có hồ sơ tiếp nhận nào trong trạng thái đã chọn." />
      ) : (
        <div className="grid gap-4">
          {items.map(item => {
            const meta = intakeStatusMeta[item.status]
            const noteValue = notesById[item.id] ?? ''
            const fieldError = errorsById[item.id]
            const canDeclineWithConfirm = noteValue.trim().length > 0

            return (
              <article
                key={item.id}
                className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">
                        {item.patientFullName || 'Bệnh nhân'}
                      </h2>
                      <span className="rounded-full bg-cream-deep px-2.5 py-0.5 text-xs font-bold text-ink">
                        BN-{item.patientCode ?? '—'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      Nộp lúc: {formatVietnamDateTime(item.submittedAt)}
                    </p>
                  </div>
                  <StatusBadge label={meta.label} tone={meta.tone} />
                </div>

                <div className="grid gap-2 rounded-2xl border border-line bg-cream-soft p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <p>
                    <span className="font-semibold">Lịch sử khám:</span>{' '}
                    {item.previouslyExaminedHere ? 'Đã từng khám tại cơ sở' : 'Chưa từng khám'}
                  </p>
                  <p>
                    <span className="font-semibold">Mã lượt khám:</span>{' '}
                    {item.facilityVisitRef || '—'}
                  </p>
                  <p>
                    <span className="font-semibold">Nguyện vọng BS (tham khảo):</span>{' '}
                    {item.requestedDoctorName || 'Không chọn'}
                  </p>
                  {item.declarationNotes && (
                    <p className="sm:col-span-2 lg:col-span-3">
                      <span className="font-semibold">Ghi chú bệnh nhân:</span>{' '}
                      {item.declarationNotes}
                    </p>
                  )}
                </div>

                {item.attachments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-quiet uppercase">Minh chứng đính kèm</p>
                    <div className="flex flex-wrap gap-2">
                      {item.attachments.map(att => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setPreviewAttachment(att)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream-soft px-3.5 py-1.5 text-xs font-semibold text-pine hover:border-pine"
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>
                            {att.fileName} ({formatFileSize(att.sizeBytes)})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {item.status === 'SUBMITTED' && (
                  <div className="space-y-3 border-t border-line pt-4">
                    <div className="form-field">
                      <label htmlFor={`review-note-${item.id}`}>
                        Phản hồi / Lý do duyệt (bắt buộc khi yêu cầu bổ sung hoặc từ chối)
                      </label>
                      <textarea
                        id={`review-note-${item.id}`}
                        rows={2}
                        value={noteValue}
                        onChange={e =>
                          setNotesById(prev => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Nhập ghi chú xác minh hoặc thông tin cần bệnh nhân bổ sung…"
                        className="w-full rounded-xl border border-input bg-cream px-4 py-2.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                      />
                      {fieldError && (
                        <p role="alert" className="field-error">
                          {fieldError}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        disabled={reviewMutation.isPending}
                        onClick={() => submitDecision(item, 'VERIFIED')}
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>Xác minh (VERIFIED)</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        disabled={reviewMutation.isPending}
                        onClick={() => submitDecision(item, 'NEEDS_INFORMATION')}
                      >
                        <MessageSquareWarning size={16} aria-hidden="true" />
                        <span>Yêu cầu bổ sung</span>
                      </Button>

                      {canDeclineWithConfirm ? (
                        <ConfirmDialog
                          trigger={
                            <Button type="button" variant="danger" disabled={reviewMutation.isPending}>
                              <XCircle size={16} aria-hidden="true" />
                              <span>Từ chối</span>
                            </Button>
                          }
                          title="Từ chối hồ sơ tiếp nhận?"
                          description="Bệnh nhân sẽ nhận được lý do từ chối và cần tạo yêu cầu tiếp nhận mới nếu muốn đăng ký lại."
                          confirmLabel="Xác nhận từ chối"
                          onConfirm={() => submitDecision(item, 'DECLINED')}
                        />
                      ) : (
                        <Button
                          type="button"
                          variant="danger"
                          disabled={reviewMutation.isPending}
                          onClick={() => submitDecision(item, 'DECLINED')}
                        >
                          <XCircle size={16} aria-hidden="true" />
                          <span>Từ chối</span>
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {item.status === 'VERIFIED' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="text-xs text-quiet">
                      Đã xác minh lúc {formatVietnamDateTime(item.reviewedAt)}
                      {item.response ? ` — ${item.response}` : ''}
                    </p>
                    <Button asChild className="min-h-10 px-4 py-2 text-xs">
                      <Link to={`/head-doctor/assignments?patientId=${item.patientId}`}>
                        <span>Phân công bác sĩ ngay</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                )}

                {(item.status === 'NEEDS_INFORMATION' || item.status === 'DECLINED') &&
                  item.response && (
                    <p className="rounded-xl border border-line bg-cream-soft px-4 py-2.5 text-xs text-ink">
                      <span className="font-bold">Phản hồi đã gửi:</span> {item.response}
                    </p>
                  )}
              </article>
            )
          })}
        </div>
      )}

      {pageData && pageData.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-line bg-paper px-5 py-3 text-sm">
          <span className="text-quiet">
            Trang {pageData.page + 1} / {pageData.totalPages} ({pageData.totalElements} hồ sơ)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 0}
              onClick={() => setPage(p => Math.max(0, p - 1))}
            >
              Trang trước
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page + 1 >= pageData.totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              Trang sau
            </Button>
          </div>
        </div>
      )}

      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  )
}
