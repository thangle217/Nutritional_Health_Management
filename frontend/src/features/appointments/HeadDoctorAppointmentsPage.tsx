import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck2, CheckCircle2, MessageSquareWarning, Phone, XCircle } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { getDoctorsLoad } from '@/features/assignments/api'
import { formatVietnamDateTime } from '@/features/intake/status'
import { ApiError } from '@/services/apiClient'
import { listHeadDoctorAppointments, manageAppointment } from './api'
import { appointmentStatusMeta, requestTypeLabel, toIsoOrNull } from './status'
import type { AppointmentAction, AppointmentResponse, AppointmentStatus } from './types'

const FILTERS: { value: AppointmentStatus | ''; label: string }[] = [
  { value: 'REQUESTED', label: 'Chờ xác nhận' },
  { value: 'NEEDS_INFORMATION', label: 'Đề xuất giờ / Chờ BN' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'COMPLETED', label: 'Hoàn tất' },
  { value: 'DECLINED', label: 'Đã từ chối' },
  { value: '', label: 'Tất cả' },
]

interface DraftRowState {
  start: string
  end: string
  doctorId: string
  response: string
  error: string
}

const emptyDraft: DraftRowState = { start: '', end: '', doctorId: '', response: '', error: '' }

function toVietnamLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00'
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`
}

export function HeadDoctorAppointmentsPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('REQUESTED')
  const [page, setPage] = useState(0)
  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>({})

  const queueQuery = useQuery({
    queryKey: ['head-doctor-appointments', statusFilter, page],
    queryFn: () => listHeadDoctorAppointments({ status: statusFilter, page, size: 10 }),
  })

  const doctorsQuery = useQuery({
    queryKey: ['doctors-load'],
    queryFn: getDoctorsLoad,
  })

  const manageMutation = useMutation({
    mutationFn: ({
      id,
      action,
      confirmedStart,
      confirmedEnd,
      confirmedDoctorId,
      response,
    }: {
      id: string
      action: AppointmentAction
      confirmedStart?: string | null
      confirmedEnd?: string | null
      confirmedDoctorId?: string | null
      response?: string | null
    }) =>
      manageAppointment(id, {
        action,
        confirmedStart,
        confirmedEnd,
        confirmedDoctorId,
        response,
      }),
    onSuccess: async (_updated, vars) => {
      setDrafts(prev => ({
        ...prev,
        [vars.id]: emptyDraft,
      }))
      toast('Đã cập nhật trạng thái lịch khám.')
      await queryClient.invalidateQueries({ queryKey: ['head-doctor-appointments'] })
    },
    onError: (error, vars) => {
      const msg = error instanceof ApiError ? error.message : 'Không thể cập nhật lịch khám.'
      setDrafts(prev => ({
        ...prev,
        [vars.id]: { ...(prev[vars.id] ?? emptyDraft), error: msg },
      }))
    },
  })

  function getDraft(item: AppointmentResponse): DraftRowState {
    const existing = drafts[item.id]
    if (existing) return existing
    const defaultEndIso = item.preferredEnd
      ?? (item.preferredStart
        ? (() => {
            const ms = new Date(item.preferredStart).getTime()
            return Number.isNaN(ms) ? null : new Date(ms + 30 * 60_000).toISOString()
          })()
        : null)
    const wantedMatch = /\[Chuyên gia mong muốn:\s*([^\]]+)\]/i.exec(item.patientReason ?? '')
    const wantedName = wantedMatch?.[1]?.trim().toLowerCase() ?? ''
    const matchedDoctorId = wantedName
      ? (doctorsQuery.data ?? []).find(doc => doc.fullName.trim().toLowerCase() === wantedName)?.doctorId ?? ''
      : ''
    return {
      start: toVietnamLocalInput(item.preferredStart),
      end: toVietnamLocalInput(defaultEndIso),
      doctorId: matchedDoctorId,
      response: '',
      error: '',
    }
  }

  function patchDraft(item: AppointmentResponse, patch: Partial<DraftRowState>) {
    setDrafts(prev => ({
      ...prev,
      [item.id]: { ...(prev[item.id] ?? getDraft(item)), ...patch },
    }))
  }

  function handleAction(item: AppointmentResponse, action: AppointmentAction) {
    const draft = getDraft(item)
    const scheduling = action === 'CONFIRMED' || action === 'NEEDS_INFORMATION'
    const startIso = scheduling ? toIsoOrNull(draft.start) : null
    const endIso = scheduling ? toIsoOrNull(draft.end) : null
    if (startIso && Date.parse(startIso) <= Date.now()) {
      patchDraft(item, { error: 'Thời gian bắt đầu phải sau thời điểm hiện tại.' })
      return
    }

    if (action === 'CONFIRMED') {
      if (!startIso || !endIso || endIso <= startIso) {
        patchDraft(item, { error: 'Vui lòng chọn thời gian bắt đầu và kết thúc hợp lệ.' })
        return
      }
      if (!draft.doctorId) {
        patchDraft(item, { error: 'Vui lòng chọn bác sĩ phụ trách lịch khám.' })
        return
      }
      patchDraft(item, { error: '' })
      manageMutation.mutate({
        id: item.id,
        action,
        confirmedStart: startIso,
        confirmedEnd: endIso,
        confirmedDoctorId: draft.doctorId,
        response: draft.response.trim() || null,
      })
      return
    }

    if (action === 'NEEDS_INFORMATION' || action === 'DECLINED') {
      if (!draft.response.trim()) {
        patchDraft(item, {
          error: 'Bắt buộc nhập phản hồi / lý do khi đề xuất giờ khác hoặc từ chối.',
        })
        return
      }
      if (startIso && !draft.doctorId) {
        patchDraft(item, { error: 'Vui lòng chọn bác sĩ phụ trách lịch khám.' })
        return
      }
      if ((startIso || endIso) && (!startIso || !endIso || endIso <= startIso)) {
        patchDraft(item, { error: 'Khung giờ đề xuất không hợp lệ.' })
        return
      }
      patchDraft(item, { error: '' })
      manageMutation.mutate({
        id: item.id,
        action,
        confirmedStart: startIso,
        confirmedEnd: endIso,
        confirmedDoctorId: startIso ? draft.doctorId : null,
        response: draft.response.trim(),
      })
      return
    }

    patchDraft(item, { error: '' })
    manageMutation.mutate({
      id: item.id,
      action,
      response: draft.response.trim() || null,
    })
  }

  const firstError = queueQuery.error ?? doctorsQuery.error
  if (queueQuery.isLoading || doctorsQuery.isLoading) return <LoadingState />

  if (firstError) {
    if (firstError instanceof ApiError && firstError.response.status === 403) {
      return <ForbiddenState home="/head-doctor" />
    }
    const msg =
      firstError instanceof ApiError ? firstError.message : 'Không tải được hàng đợi lịch khám.'
    return (
      <ErrorState
        message={msg}
        onRetry={() => {
          void queueQuery.refetch()
          void doctorsQuery.refetch()
        }}
      />
    )
  }

  const pageData = queueQuery.data
  const items = pageData?.content ?? []
  const doctors = doctorsQuery.data ?? []

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
        <div>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">
            Xác nhận &amp; Quản lý lịch khám bệnh nhân
          </h1>
          <p className="mt-1 text-sm text-quiet">
            Xem yêu cầu, xác nhận lịch hoặc đề xuất giờ khác cho bệnh nhân.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái lịch khám">
          {FILTERS.map(opt => {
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

      {items.length === 0 ? (
        <EmptyState message="Không có lịch khám nào trong trạng thái đã chọn." />
      ) : (
        <div className="grid gap-4">
          {items.map(item => {
            const meta = appointmentStatusMeta[item.status]
            const draft = getDraft(item)
            const canDeclineWithConfirm = draft.response.trim().length > 0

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
                      <span className="text-xs font-semibold text-pine">
                        • {requestTypeLabel[item.requestType]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-quiet">
                      Gửi lúc: {formatVietnamDateTime(item.createdAt)}
                      {item.preferredStart
                        ? ` | Mong muốn: ${formatVietnamDateTime(item.preferredStart)}${
                            item.preferredEnd ? ` → ${formatVietnamDateTime(item.preferredEnd)}` : ''
                          }`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.patientVerifiedPhone && (
                      <a
                        href={`tel:${item.patientVerifiedPhone}`}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-cream-soft px-3 py-1 text-xs font-bold text-pine hover:border-pine"
                      >
                        <Phone size={13} aria-hidden="true" />
                        <span>{item.patientVerifiedPhone}</span>
                      </a>
                    )}
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>
                </div>

                {item.patientReason && (
                  <p className="rounded-2xl border border-line bg-cream-soft px-4 py-3 text-sm text-ink">
                    <span className="font-semibold">Lý do bệnh nhân:</span> {item.patientReason}
                  </p>
                )}

                {(item.status === 'REQUESTED' || item.status === 'NEEDS_INFORMATION') && (
                  <div className="space-y-3 border-t border-line pt-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="form-field">
                        <label htmlFor={`hd-appt-start-${item.id}`}>Bắt đầu xác nhận / đề xuất</label>
                        <input
                          id={`hd-appt-start-${item.id}`}
                          type="datetime-local"
                          value={draft.start}
                          onChange={e => patchDraft(item, { start: e.target.value })}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`hd-appt-end-${item.id}`}>Kết thúc</label>
                        <input
                          id={`hd-appt-end-${item.id}`}
                          type="datetime-local"
                          value={draft.end}
                          onChange={e => patchDraft(item, { end: e.target.value })}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor={`hd-appt-doc-${item.id}`}>Bác sĩ phụ trách</label>
                        <select
                          id={`hd-appt-doc-${item.id}`}
                          value={draft.doctorId}
                          onChange={e => patchDraft(item, { doctorId: e.target.value })}
                          className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink"
                        >
                          <option value="">-- Chọn bác sĩ --</option>
                          {doctors.map(doc => (
                            <option key={doc.doctorId} value={doc.doctorId}>
                              {doc.fullName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor={`hd-appt-resp-${item.id}`}>
                        Phản hồi / Ghi chú (bắt buộc khi đề xuất giờ khác hoặc từ chối)
                      </label>
                      <input
                        id={`hd-appt-resp-${item.id}`}
                        type="text"
                        value={draft.response}
                        onChange={e => patchDraft(item, { response: e.target.value })}
                        placeholder="Nhập hướng dẫn hoặc khung giờ đề xuất…"
                      />
                    </div>

                    {draft.error && (
                      <p role="alert" className="field-error">
                        {draft.error}
                      </p>
                    )}

                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        disabled={manageMutation.isPending}
                        onClick={() => handleAction(item, 'CONFIRMED')}
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>Xác nhận lịch</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        disabled={manageMutation.isPending}
                        onClick={() => handleAction(item, 'NEEDS_INFORMATION')}
                      >
                        <MessageSquareWarning size={15} aria-hidden="true" />
                        <span>Đề xuất giờ / Cần bổ sung</span>
                      </Button>

                      {canDeclineWithConfirm ? (
                        <ConfirmDialog
                          trigger={
                            <Button
                              type="button"
                              variant="danger"
                              disabled={manageMutation.isPending}
                            >
                              <XCircle size={15} aria-hidden="true" />
                              <span>Từ chối</span>
                            </Button>
                          }
                          title="Từ chối yêu cầu đặt lịch?"
                          description="Bệnh nhân sẽ nhận được lý do từ chối."
                          confirmLabel="Xác nhận từ chối"
                          onConfirm={() => handleAction(item, 'DECLINED')}
                        />
                      ) : (
                        <Button
                          type="button"
                          variant="danger"
                          disabled={manageMutation.isPending}
                          onClick={() => handleAction(item, 'DECLINED')}
                        >
                          <XCircle size={15} aria-hidden="true" />
                          <span>Từ chối</span>
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {item.status === 'CONFIRMED' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                    {draft.error && <p role="alert" className="text-danger">{draft.error}</p>}
                    <p className="font-semibold text-ink">
                      Lịch đã chốt: {formatVietnamDateTime(item.confirmedStart)} →{' '}
                      {formatVietnamDateTime(item.confirmedEnd)} • BS:{' '}
                      {item.confirmedDoctorName || '—'}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        className="min-h-9 px-3.5 py-1.5 text-xs"
                        disabled={manageMutation.isPending}
                        onClick={() => handleAction(item, 'COMPLETED')}
                      >
                        <CalendarCheck2 size={14} aria-hidden="true" />
                        <span>Hoàn tất</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-9 px-3.5 py-1.5 text-xs"
                        disabled={manageMutation.isPending}
                        onClick={() => handleAction(item, 'NO_SHOW')}
                      >
                        Vắng mặt
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {pageData && pageData.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-line bg-paper px-5 py-3 text-sm">
          <span className="text-quiet">
            Trang {pageData.page + 1} / {pageData.totalPages} ({pageData.totalElements} lịch)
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
    </div>
  )
}
