import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, PauseCircle, PlayCircle, XCircle } from 'lucide-react'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import {
  getActiveAssignments,
  getMyDoctorPatients,
  resumeHeadDoctorAssignment,
  resumeMyAssignment,
} from '@/features/assignments/api'
import { ApiError } from '@/services/apiClient'
import { formatDateDMY } from '@/utils/format'
import {
  createTrackingPause,
  decideTrackingPause,
  listDoctorPauses,
  listHeadDoctorPauses,
} from './api'
import { pauseStatusMeta, todayInVietnamIso } from './status'
import type { PauseDecision, TrackingPauseResponse, TrackingPauseStatus } from './types'

const FILTERS: { value: TrackingPauseStatus | ''; label: string }[] = [
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Đã từ chối' },
  { value: '', label: 'Tất cả' },
]

const ASSIGNMENT_STATUS_LABELS: Record<string, string> = {
  TRACKING: 'Đang theo dõi',
  PAUSED: 'Tạm dừng',
  AUTO_SUSPENDED: 'Tự tạm ngưng',
  WAITING_CAPACITY: 'Chờ suất',
}

export function DoctorTrackingPausesPage() {
  const { user } = useAuth()
  const isHeadDoctor = user?.role === 'HEAD_DOCTOR'
  const toast = useToast()
  const queryClient = useQueryClient()
  const today = todayInVietnamIso()

  const [statusFilter, setStatusFilter] = useState<TrackingPauseStatus | ''>('PENDING')
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [errorsById, setErrorsById] = useState<Record<string, string>>({})

  const [emergencyPatientId, setEmergencyPatientId] = useState('')
  const [emergencyStart, setEmergencyStart] = useState(today)
  const [emergencyEnd, setEmergencyEnd] = useState(today)
  const [emergencyReason, setEmergencyReason] = useState('')
  const [emergencyError, setEmergencyError] = useState<string | null>(null)

  const pausesQuery = useQuery({
    queryKey: ['doctor-tracking-pauses', user?.role, statusFilter],
    queryFn: () =>
      isHeadDoctor
        ? listHeadDoctorPauses(statusFilter, 0, 100).then(page => page.content)
        : listDoctorPauses(statusFilter),
  })

  const myPatientsQuery = useQuery({
    queryKey: ['doctor-my-patients-all', user?.role],
    queryFn: () =>
      isHeadDoctor
        ? getActiveAssignments().then(items =>
            items.map(a => ({
              assignmentId: a.assignmentId,
              patientId: a.patientId,
              patientCode: a.patientCode,
              fullName: a.patientFullName,
              status: a.status,
              activeSlot: a.activeSlot,
              startedAt: a.startedAt,
            })),
          )
        : getMyDoctorPatients(0, 100).then(page => page.content),
  })

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['doctor-tracking-pauses'] }),
      queryClient.invalidateQueries({ queryKey: ['doctor-my-patients-all'] }),
      queryClient.invalidateQueries({ queryKey: ['my-tracked-patients'] }),
      queryClient.invalidateQueries({ queryKey: ['my-doctor-dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['active-assignments'] }),
    ])
  }

  const decisionMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      reviewNote,
    }: {
      id: string
      decision: PauseDecision
      reviewNote: string | null
    }) => decideTrackingPause(id, { decision, reviewNote }),
    onSuccess: async (_res, vars) => {
      setErrorsById(prev => ({ ...prev, [vars.id]: '' }))
      toast(
        vars.decision === 'APPROVED'
          ? 'Đã duyệt tạm dừng theo dõi.'
          : 'Đã từ chối đơn tạm dừng.',
      )
      await refreshAll()
    },
    onError: (error, vars) => {
      const msg = error instanceof ApiError ? error.message : 'Không thể xử lý đơn tạm dừng.'
      setErrorsById(prev => ({ ...prev, [vars.id]: msg }))
    },
  })

  const emergencyMutation = useMutation({
    mutationFn: createTrackingPause,
    onSuccess: async () => {
      setEmergencyError(null)
      setEmergencyPatientId('')
      setEmergencyReason('')
      toast('Đã tạo tạm dừng khẩn cấp cho bệnh nhân.')
      await refreshAll()
    },
    onError: error => {
      setEmergencyError(
        error instanceof ApiError ? error.message : 'Không thể tạo tạm dừng khẩn cấp.',
      )
    },
  })

  const resumeMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      isHeadDoctor
        ? resumeHeadDoctorAssignment(assignmentId, 'Trưởng khoa phục hồi theo dõi')
        : resumeMyAssignment(assignmentId, 'Bác sĩ phục hồi theo dõi'),
    onSuccess: async res => {
      toast(
        res.status === 'TRACKING'
          ? 'Bệnh nhân đã được tiếp tục theo dõi.'
          : 'Bác sĩ đã đủ 30 ca đang theo dõi. Bệnh nhân tiếp tục chờ suất.',
      )
      await refreshAll()
    },
    onError: error => {
      toast(error instanceof ApiError ? error.message : 'Không thể phục hồi phân công.')
    },
  })

  function submitDecision(item: TrackingPauseResponse, decision: PauseDecision) {
    const note = (notesById[item.id] ?? '').trim()
    if (decision === 'REJECTED' && !note) {
      setErrorsById(prev => ({
        ...prev,
        [item.id]: 'Bắt buộc nhập lý do khi từ chối đơn tạm dừng.',
      }))
      return
    }
    setErrorsById(prev => ({ ...prev, [item.id]: '' }))
    decisionMutation.mutate({ id: item.id, decision, reviewNote: note || null })
  }

  function handleEmergencySubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!emergencyPatientId) {
      setEmergencyError('Vui lòng chọn bệnh nhân đang theo dõi.')
      return
    }
    if (!emergencyStart || !emergencyEnd || emergencyEnd < emergencyStart) {
      setEmergencyError('Khoảng ngày tạm dừng không hợp lệ.')
      return
    }
    if (emergencyStart < today) {
      setEmergencyError('Ngày bắt đầu phải từ hôm nay trở đi.')
      return
    }
    if (emergencyReason.trim().length < 3) {
      setEmergencyError('Vui lòng nhập lý do tạm dừng khẩn cấp.')
      return
    }
    setEmergencyError(null)
    emergencyMutation.mutate({
      patientId: emergencyPatientId,
      startDate: emergencyStart,
      endDate: emergencyEnd,
      reason: emergencyReason.trim(),
    })
  }

  const firstError = pausesQuery.error ?? myPatientsQuery.error
  if (pausesQuery.isLoading || myPatientsQuery.isLoading) return <LoadingState />

  if (firstError) {
    if (firstError instanceof ApiError && firstError.response.status === 403) {
      return <ForbiddenState home={isHeadDoctor ? '/head-doctor' : '/doctor'} />
    }
    const msg =
      firstError instanceof ApiError ? firstError.message : 'Không tải được dữ liệu tạm dừng.'
    return (
      <ErrorState
        message={msg}
        onRetry={() => {
          void pausesQuery.refetch()
          void myPatientsQuery.refetch()
        }}
      />
    )
  }

  const pauses = pausesQuery.data ?? []
  const myPatients = myPatientsQuery.data ?? []
  const trackingPatients = myPatients.filter(p => p.status === 'TRACKING')
  const resumablePatients = myPatients.filter(
    p => p.status === 'PAUSED' || p.status === 'AUTO_SUSPENDED' || p.status === 'WAITING_CAPACITY',
  )

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Tạm dừng theo dõi</h1>
          <p className="mt-1 text-sm text-quiet">
            Xem xét yêu cầu tạm dừng và tiếp tục theo dõi khi cần.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái tạm dừng">
          {FILTERS.map(opt => {
            const active = statusFilter === opt.value
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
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

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Danh sách đơn tạm dừng */}
        <section className="space-y-4 xl:col-span-7">
          {pauses.length === 0 ? (
            <EmptyState message="Không có đơn tạm dừng nào trong mục này." />
          ) : (
            pauses.map(item => {
              const meta = pauseStatusMeta[item.status]
              const note = notesById[item.id] ?? ''
              const fieldError = errorsById[item.id]
              const canRejectWithConfirm = note.trim().length > 0

              return (
                <article
                  key={item.id}
                  className="space-y-3 rounded-3xl border border-line bg-paper p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-ink">
                        {item.patientFullName || 'Bệnh nhân'}{' '}
                        <span className="text-xs font-semibold text-quiet">
                          (BN-{item.patientCode ?? '—'})
                        </span>
                      </h2>
                      <p className="text-xs font-semibold text-pine">
                        Từ {formatDateDMY(item.startDate)} đến {formatDateDMY(item.endDate)}
                      </p>
                    </div>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>

                  <p className="rounded-2xl border border-line bg-cream-soft px-4 py-3 text-sm text-ink">
                    <span className="font-semibold">Lý do:</span> {item.reason}
                  </p>

                  {item.status === 'APPROVED' && item.startDate > today && (
                    <p className="rounded-xl border border-[#bfdbfe] bg-[#e3eef9] px-3 py-2 text-xs font-medium text-[#1e40af]">
                      Đã duyệt theo lịch — ca sẽ tự động chuyển sang Tạm dừng từ ngày {formatDateDMY(item.startDate)}.
                    </p>
                  )}

                  {item.status === 'PENDING' && (
                    <div className="space-y-3 border-t border-line pt-3">
                      <div className="form-field">
                        <label htmlFor={`pause-note-${item.id}`}>
                          Ghi chú duyệt (bắt buộc khi từ chối)
                        </label>
                        <input
                          id={`pause-note-${item.id}`}
                          type="text"
                          value={note}
                          onChange={e =>
                            setNotesById(prev => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Nhập phản hồi cho bệnh nhân…"
                        />
                        {fieldError && (
                          <p role="alert" className="field-error">
                            {fieldError}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          type="button"
                          disabled={decisionMutation.isPending}
                          onClick={() => submitDecision(item, 'APPROVED')}
                        >
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>Duyệt tạm dừng</span>
                        </Button>

                        {canRejectWithConfirm ? (
                          <ConfirmDialog
                            trigger={
                              <Button
                                type="button"
                                variant="danger"
                                disabled={decisionMutation.isPending}
                              >
                                <XCircle size={15} aria-hidden="true" />
                                <span>Từ chối</span>
                              </Button>
                            }
                            title="Từ chối đơn xin tạm dừng?"
                            description="Bệnh nhân sẽ nhận được lý do từ chối và vẫn tiếp tục theo dõi bình thường."
                            confirmLabel="Xác nhận từ chối"
                            onConfirm={() => submitDecision(item, 'REJECTED')}
                          />
                        ) : (
                          <Button
                            type="button"
                            variant="danger"
                            disabled={decisionMutation.isPending}
                            onClick={() => submitDecision(item, 'REJECTED')}
                          >
                            <XCircle size={15} aria-hidden="true" />
                            <span>Từ chối</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {item.status !== 'PENDING' && item.reviewNote && (
                    <p className="text-xs text-quiet">
                      <span className="font-bold text-ink">Ghi chú duyệt:</span> {item.reviewNote}
                    </p>
                  )}
                </article>
              )
            })
          )}
        </section>

        {/* Tạm dừng khẩn cấp + Phục hồi ca */}
        <div className="space-y-6 xl:col-span-5">
          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <PauseCircle size={18} className="text-pine" aria-hidden="true" />
              <span>Tạo tạm dừng khẩn cấp</span>
            </h2>

            {emergencyError && (
              <div role="alert" className="form-error">
                {emergencyError}
              </div>
            )}

            <form noValidate className="grid gap-3" onSubmit={handleEmergencySubmit}>
              <div className="form-field">
                <label htmlFor="emergency-patient">Bệnh nhân đang theo dõi</label>
                <select
                  id="emergency-patient"
                  value={emergencyPatientId}
                  onChange={e => setEmergencyPatientId(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink"
                >
                  <option value="">-- Chọn bệnh nhân --</option>
                  {trackingPatients.map(p => (
                    <option key={p.assignmentId} value={p.patientId}>
                      BN-{p.patientCode ?? '—'} • {p.fullName} (Suất #{p.activeSlot ?? '—'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="form-field">
                  <label htmlFor="emergency-start">Từ ngày</label>
                  <input
                    id="emergency-start"
                    type="date"
                    min={today}
                    value={emergencyStart}
                    onChange={e => setEmergencyStart(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="emergency-end">Đến ngày</label>
                  <input
                    id="emergency-end"
                    type="date"
                    min={today}
                    value={emergencyEnd}
                    onChange={e => setEmergencyEnd(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="emergency-reason">Lý do lâm sàng / khẩn cấp</label>
                <textarea
                  id="emergency-reason"
                  rows={2}
                  value={emergencyReason}
                  onChange={e => setEmergencyReason(e.target.value)}
                  placeholder="Ví dụ: Bệnh nhân nhập viện điều trị nội trú…"
                  className="w-full rounded-xl border border-input bg-cream px-3 py-2 text-sm font-medium text-ink"
                />
              </div>

              <Button type="submit" disabled={emergencyMutation.isPending}>
                {emergencyMutation.isPending ? 'Đang xử lý…' : 'Áp dụng Tạm dừng khẩn cấp'}
              </Button>
            </form>
          </section>

          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <PlayCircle size={18} className="text-pine" aria-hidden="true" />
              <span>Ca có thể phục hồi theo dõi</span>
            </h2>

            {resumablePatients.length === 0 ? (
              <EmptyState message="Không có bệnh nhân đang tạm dừng hoặc chờ suất theo dõi." />
            ) : (
              <div className="grid gap-3">
                {resumablePatients.map(p => (
                  <div
                    key={p.assignmentId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-cream-soft p-3.5 text-sm"
                  >
                    <div>
                      <p className="font-bold text-ink">
                        BN-{p.patientCode ?? '—'} • {p.fullName}
                      </p>
                      <StatusBadge label={ASSIGNMENT_STATUS_LABELS[p.status] ?? p.status} tone="warning" />
                    </div>
                    <ConfirmDialog
                      trigger={
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-9 px-3 py-1.5 text-xs"
                          disabled={resumeMutation.isPending}
                        >
                          Phục hồi ca
                        </Button>
                      }
                      title="Phục hồi ca theo dõi?"
                      description="Bệnh nhân tiếp tục được theo dõi nếu còn suất trống. Khi đã đủ 30 ca, bệnh nhân sẽ chờ suất."
                      confirmLabel="Phục hồi"
                      onConfirm={() => resumeMutation.mutate(p.assignmentId)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
