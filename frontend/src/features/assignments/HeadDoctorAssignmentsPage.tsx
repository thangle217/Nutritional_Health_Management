import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRightLeft, UserPlus, Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { formatVietnamDateTime } from '@/features/intake/status'
import { ApiError } from '@/services/apiClient'
import {
  assignOrTransfer,
  getActiveAssignments,
  getAssignmentCandidates,
  getDoctorsLoad,
  resumeHeadDoctorAssignment,
} from './api'

type AssignmentMode = 'NEW' | 'TRANSFER'

const CAPACITY_FULL_MESSAGE =
  'Bác sĩ đã đủ 30 ca đang theo dõi. Hãy chọn bác sĩ khác hoặc để bệnh nhân chờ suất.'

const ASSIGNMENT_STATUS_LABELS: Record<string, string> = {
  TRACKING: 'Đang theo dõi',
  PAUSED: 'Tạm dừng',
  AUTO_SUSPENDED: 'Tự tạm ngưng',
  WAITING_CAPACITY: 'Chờ suất',
  ENDED: 'Đã kết thúc',
}

export function HeadDoctorAssignmentsPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const preselectedPatientId = searchParams.get('patientId') ?? ''

  const [prevPreselected, setPrevPreselected] = useState(preselectedPatientId)
  const [mode, setMode] = useState<AssignmentMode>('NEW')
  const [selectedPatientId, setSelectedPatientId] = useState(preselectedPatientId)
  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [filterDoctorId, setFilterDoctorId] = useState('')

  if (preselectedPatientId !== prevPreselected) {
    setPrevPreselected(preselectedPatientId)
    if (preselectedPatientId) {
      setMode('NEW')
      setSelectedPatientId(preselectedPatientId)
    }
  }

  const doctorsLoadQuery = useQuery({
    queryKey: ['doctors-load'],
    queryFn: getDoctorsLoad,
  })

  const candidatesQuery = useQuery({
    queryKey: ['assignment-candidates'],
    queryFn: getAssignmentCandidates,
  })

  const activeAssignmentsQuery = useQuery({
    queryKey: ['active-assignments'],
    queryFn: () => getActiveAssignments(),
  })

  const assignMutation = useMutation({
    mutationFn: assignOrTransfer,
    onSuccess: async res => {
      setFormError(null)
      setReason('')
      setSelectedPatientId('')
      setSelectedDoctorId('')
      toast(
        res.transferred
          ? 'Đã điều chuyển bệnh nhân sang bác sĩ mới.'
          : 'Đã phân công bác sĩ.',
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['doctors-load'] }),
        queryClient.invalidateQueries({ queryKey: ['assignment-candidates'] }),
        queryClient.invalidateQueries({ queryKey: ['active-assignments'] }),
        queryClient.invalidateQueries({ queryKey: ['my-tracked-patients'] }),
      ])
    },
    onError: async error => {
      if (error instanceof ApiError && error.response.status === 409) {
        const message =
          error.response.code === 'DOCTOR_CAPACITY_FULL'
            ? CAPACITY_FULL_MESSAGE
            : error.message
        setFormError(message)
        toast(message)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['doctors-load'] }),
          queryClient.invalidateQueries({ queryKey: ['active-assignments'] }),
        ])
        return
      }
      setFormError(
        error instanceof ApiError ? error.message : 'Không thể thực hiện phân công bác sĩ.',
      )
    },
  })

  const resumeMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      resumeHeadDoctorAssignment(assignmentId, 'Trưởng khoa phục hồi ca theo dõi'),
    onSuccess: async res => {
      toast(
        res.status === 'TRACKING'
          ? 'Bệnh nhân đã được tiếp tục theo dõi.'
          : 'Bác sĩ đã đủ 30 ca đang theo dõi. Bệnh nhân tiếp tục chờ suất.',
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['doctors-load'] }),
        queryClient.invalidateQueries({ queryKey: ['active-assignments'] }),
        queryClient.invalidateQueries({ queryKey: ['my-tracked-patients'] }),
      ])
    },
    onError: error => {
      toast(error instanceof ApiError ? error.message : 'Không thể phục hồi phân công.')
    },
  })

  const firstError =
    doctorsLoadQuery.error ?? candidatesQuery.error ?? activeAssignmentsQuery.error
  if (
    doctorsLoadQuery.isLoading ||
    candidatesQuery.isLoading ||
    activeAssignmentsQuery.isLoading
  ) {
    return <LoadingState />
  }

  if (firstError) {
    if (firstError instanceof ApiError && firstError.response.status === 403) {
      return <ForbiddenState home="/head-doctor" />
    }
    const msg =
      firstError instanceof ApiError ? firstError.message : 'Không tải được dữ liệu phân công.'
    return (
      <ErrorState
        message={msg}
        onRetry={() => {
          void doctorsLoadQuery.refetch()
          void candidatesQuery.refetch()
          void activeAssignmentsQuery.refetch()
        }}
      />
    )
  }

  const doctors = doctorsLoadQuery.data ?? []
  const candidates = candidatesQuery.data ?? []
  const activeAssignments = activeAssignmentsQuery.data ?? []

  const selectedCandidate =
    mode === 'NEW' ? candidates.find(c => c.patientId === selectedPatientId) : undefined
  const selectedCurrentAssignment =
    mode === 'TRANSFER'
      ? activeAssignments.find(a => a.patientId === selectedPatientId)
      : undefined

  const filteredActive = filterDoctorId
    ? activeAssignments.filter(a => a.doctorId === filterDoctorId)
    : activeAssignments

  const canConfirm = Boolean(selectedPatientId && selectedDoctorId)

  function handleValidateMissing() {
    if (!selectedPatientId) {
      setFormError('Vui lòng chọn bệnh nhân cần phân công hoặc điều chuyển.')
      return
    }
    if (!selectedDoctorId) {
      setFormError('Vui lòng chọn bác sĩ tiếp nhận.')
    }
  }

  function handleConfirmAssign() {
    if (!canConfirm) {
      handleValidateMissing()
      return
    }
    setFormError(null)
    assignMutation.mutate({
      patientId: selectedPatientId,
      doctorId: selectedDoctorId,
      reason: reason.trim() ? reason.trim() : null,
    })
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Phân công bác sĩ</h1>
        <p className="mt-1 text-sm text-quiet">
          Phân công hoặc điều chuyển bệnh nhân. Mỗi bác sĩ có thể theo dõi tối đa 30 ca cùng lúc.
        </p>
        <Link className="button button-outline mt-3" to="/head-doctor/notifications">Hộp thông báo</Link>
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Tải hiện tại từng bác sĩ */}
        <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <Users size={18} className="text-pine" aria-hidden="true" />
              <span>Tải bác sĩ hiện tại</span>
            </h2>
            <span className="text-xs font-semibold text-quiet">{doctors.length} bác sĩ</span>
          </div>

          {doctors.length === 0 ? (
            <EmptyState message="Chưa có bác sĩ hoặc trưởng khoa trong danh sách." />
          ) : (
            <div className="grid gap-3">
              {doctors.map(doc => {
                const isFull = doc.trackingCount >= doc.maxSlots
                const pct =
                  doc.maxSlots > 0
                    ? Math.min(100, Math.round((doc.trackingCount / doc.maxSlots) * 100))
                    : 0
                return (
                  <div
                    key={doc.doctorId}
                    className="space-y-2 rounded-2xl border border-line bg-cream-soft p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-ink">{doc.fullName}</p>
                        <p className="text-xs text-quiet">
                          {doc.role === 'HEAD_DOCTOR' ? 'Trưởng khoa' : 'Bác sĩ'}
                          {doc.specialty ? ` • ${doc.specialty}` : ''}
                        </p>
                      </div>
                      <StatusBadge
                        label={
                          isFull
                            ? `Đầy ${doc.capacityLabel}`
                            : `Còn ${doc.maxSlots - doc.trackingCount} suất`
                        }
                        tone={isFull ? 'danger' : 'success'}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs font-semibold text-ink">
                      <span className="tabular-nums">Đang theo dõi: {doc.capacityLabel}</span>
                      <span className="text-quiet tabular-nums">
                        Tạm dừng / Chờ: {doc.otherAssignedCount}
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-cream-deep">
                      <div
                        className={`h-full rounded-full ${isFull ? 'bg-destructive' : 'bg-pine'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Form phân công / điều chuyển */}
        <section className="space-y-5 rounded-3xl border border-line bg-paper p-6 shadow-xs xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">Thực hiện phân công / điều chuyển</h2>
            <div className="flex gap-2" role="group" aria-label="Chế độ phân công">
              <button
                type="button"
                onClick={() => {
                  setMode('NEW')
                  setSelectedPatientId('')
                  setFormError(null)
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                  mode === 'NEW'
                    ? 'border-pine bg-pine text-paper'
                    : 'border-line bg-cream-soft text-ink hover:border-pine'
                }`}
              >
                <UserPlus size={14} aria-hidden="true" />
                <span>Phân công mới ({candidates.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('TRANSFER')
                  setSelectedPatientId('')
                  setFormError(null)
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                  mode === 'TRANSFER'
                    ? 'border-pine bg-pine text-paper'
                    : 'border-line bg-cream-soft text-ink hover:border-pine'
                }`}
              >
                <ArrowRightLeft size={14} aria-hidden="true" />
                <span>Điều chuyển ({activeAssignments.length})</span>
              </button>
            </div>
          </div>

          {formError && (
            <div role="alert" className="form-error">
              {formError}
            </div>
          )}

          {mode === 'NEW' && candidates.length === 0 ? (
            <EmptyState message="Không có hồ sơ đã xác minh nào đang chờ phân công mới." />
          ) : mode === 'TRANSFER' && activeAssignments.length === 0 ? (
            <EmptyState message="Chưa có ca theo dõi hiệu lực nào để điều chuyển." />
          ) : (
            <div className="grid gap-4">
              <div className="form-field">
                <label htmlFor="assign-patient-select">
                  {mode === 'NEW'
                    ? 'Bệnh nhân đã xác minh'
                    : 'Bệnh nhân đang phân công'}
                </label>
                <select
                  id="assign-patient-select"
                  value={selectedPatientId}
                  onChange={e => setSelectedPatientId(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                >
                  <option value="">-- Chọn bệnh nhân --</option>
                  {mode === 'NEW'
                    ? candidates.map(c => (
                        <option key={c.patientId} value={c.patientId}>
                          BN-{c.patientCode ?? '—'} • {c.fullName}
                          {c.requestedDoctorName ? ` (NV: ${c.requestedDoctorName})` : ''}
                        </option>
                      ))
                    : activeAssignments.map(a => (
                        <option key={a.assignmentId} value={a.patientId}>
                          BN-{a.patientCode ?? '—'} • {a.patientFullName} — BS hiện tại:{' '}
                          {a.doctorFullName}
                          {a.activeSlot ? ` (Suất #${a.activeSlot})` : ''}
                        </option>
                      ))}
                </select>
              </div>

              {selectedCandidate?.requestedDoctorName && (
                <p className="rounded-xl border border-line bg-cream-soft px-4 py-2.5 text-xs text-ink">
                  <span className="font-bold">Nguyện vọng bác sĩ (chỉ để tham khảo):</span>{' '}
                  {selectedCandidate.requestedDoctorName}
                </p>
              )}

              {selectedCurrentAssignment && (
                <p className="rounded-xl border border-[#fcd34d] bg-[#fef3c7] px-4 py-2.5 text-xs text-[#92400e]">
                  Điều chuyển sẽ đóng ca hiện tại của{' '}
                  <span className="font-bold">{selectedCurrentAssignment.doctorFullName}</span>{' '}
                  (ENDED), thu hồi quyền truy cập của bác sĩ cũ và mở hội thoại mới cho bác sĩ tiếp
                  nhận.
                </p>
              )}

              <div className="form-field">
                <label htmlFor="assign-doctor-select">Bác sĩ tiếp nhận</label>
                <select
                  id="assign-doctor-select"
                  value={selectedDoctorId}
                  onChange={e => setSelectedDoctorId(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                >
                  <option value="">-- Chọn bác sĩ --</option>
                  {doctors.map(doc => {
                    const isSameActiveDoctor =
                      mode === 'TRANSFER' &&
                      selectedCurrentAssignment?.doctorId === doc.doctorId
                    return (
                      <option
                        key={doc.doctorId}
                        value={doc.doctorId}
                        disabled={isSameActiveDoctor}
                      >
                        {doc.fullName} ({doc.capacityLabel}
                        {doc.trackingCount >= doc.maxSlots ? ' — Đầy suất' : ''})
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="assign-reason">Lý do phân công / điều chuyển</label>
                <textarea
                  id="assign-reason"
                  rows={2}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Ghi chú lý do phân công hoặc điều chuyển bác sĩ…"
                  className="w-full rounded-xl border border-input bg-cream px-4 py-2.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                />
              </div>

              <div className="flex justify-end pt-2">
                {canConfirm ? (
                  <ConfirmDialog
                    trigger={
                      <Button type="button" disabled={assignMutation.isPending}>
                        {assignMutation.isPending
                          ? 'Đang xử lý…'
                          : mode === 'TRANSFER'
                            ? 'Xác nhận Điều chuyển'
                            : 'Xác nhận Phân công'}
                      </Button>
                    }
                    title={
                      mode === 'TRANSFER'
                        ? 'Xác nhận điều chuyển bác sĩ?'
                        : 'Xác nhận phân công bác sĩ?'
                    }
                    description={
                      mode === 'TRANSFER'
                        ? 'Ca cũ sẽ chuyển sang ENDED, bác sĩ cũ nhận 403 với hồ sơ/chat và hệ thống tạo Conversation mới với bác sĩ tiếp nhận.'
                        : 'Bệnh nhân được phân công bác sĩ và có thể mở hội thoại tư vấn.'
                    }
                    confirmLabel="Xác nhận"
                    confirmVariant="primary"
                    onConfirm={handleConfirmAssign}
                  />
                ) : (
                  <Button
                    type="button"
                    disabled={assignMutation.isPending}
                    onClick={handleValidateMissing}
                  >
                    {mode === 'TRANSFER' ? 'Xác nhận Điều chuyển' : 'Xác nhận Phân công'}
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Danh sách phân công hiện hành */}
      <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">Các ca phân công hiện hành</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-active-doctor" className="text-xs font-semibold text-quiet">
              Lọc theo bác sĩ:
            </label>
            <select
              id="filter-active-doctor"
              value={filterDoctorId}
              onChange={e => setFilterDoctorId(e.target.value)}
              className="min-h-10 rounded-xl border border-input bg-cream px-3 text-xs font-semibold text-ink"
            >
              <option value="">Tất cả bác sĩ</option>
              {doctors.map(doc => (
                <option key={doc.doctorId} value={doc.doctorId}>
                  {doc.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredActive.length === 0 ? (
          <EmptyState message="Chưa có ca phân công hiệu lực nào." />
        ) : (
          <div className="overflow-x-auto">
            <table className="nc-care-assignment-table w-full border-collapse text-left text-sm" role="table">
              <thead role="rowgroup">
                <tr className="border-b border-line text-xs font-bold text-quiet uppercase" role="row">
                  <th className="py-3 pr-4" scope="col" role="columnheader">Bệnh nhân</th>
                  <th className="py-3 pr-4" scope="col" role="columnheader">Bác sĩ phụ trách</th>
                  <th className="py-3 pr-4" scope="col" role="columnheader">Trạng thái</th>
                  <th className="py-3 pr-4" scope="col" role="columnheader">Suất</th>
                  <th className="py-3 pr-4" scope="col" role="columnheader">Bắt đầu</th>
                  <th className="py-3 text-right" scope="col" role="columnheader">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line" role="rowgroup">
                {filteredActive.map(item => (
                  <tr key={item.assignmentId} role="row">
                    <td className="py-3 pr-4 font-semibold text-ink" role="cell">
                      BN-{item.patientCode ?? '—'} • {item.patientFullName}
                    </td>
                    <td className="py-3 pr-4 text-ink" role="cell" data-column="Bác sĩ phụ trách">{item.doctorFullName}</td>
                    <td className="py-3 pr-4" role="cell" data-column="Trạng thái">
                      <StatusBadge
                        label={ASSIGNMENT_STATUS_LABELS[item.status] ?? item.status}
                        tone={item.status === 'TRACKING' ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="py-3 pr-4 tabular-nums" role="cell" data-column="Số suất">
                      {item.activeSlot ? `#${item.activeSlot}` : '—'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-quiet" role="cell" data-column="Bắt đầu">
                      {formatVietnamDateTime(item.startedAt)}
                    </td>
                    <td className="py-3 text-right" role="cell">
                      <div className="flex flex-wrap justify-end gap-2">
                        {(item.status === 'PAUSED' ||
                          item.status === 'AUTO_SUSPENDED' ||
                          item.status === 'WAITING_CAPACITY') && (
                          <ConfirmDialog
                            trigger={
                              <Button
                                type="button"
                                className="min-h-9 px-3 py-1.5 text-xs"
                                disabled={resumeMutation.isPending}
                              >
                                Phục hồi ca
                              </Button>
                            }
                            title="Phục hồi ca theo dõi?"
                            description="Bệnh nhân tiếp tục được theo dõi khi bác sĩ còn suất trống. Nếu đã đủ 30 ca, bệnh nhân sẽ tiếp tục chờ."
                            confirmLabel="Phục hồi"
                            confirmVariant="primary"
                            onConfirm={() => resumeMutation.mutate(item.assignmentId)}
                          />
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-9 px-3 py-1.5 text-xs"
                          onClick={() => {
                            setMode('TRANSFER')
                            setSelectedPatientId(item.patientId)
                            setFormError(null)
                          }}
                        >
                          Điều chuyển
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
