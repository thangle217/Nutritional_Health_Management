import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck2, Check, PauseCircle, Phone, PhoneCall, Stethoscope, X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { formatVietnamDateTime } from '@/features/intake/status'
import { PatientTrackingPauseSection } from '@/features/tracking-pauses/PatientTrackingPauseSection'
import { ApiError } from '@/services/apiClient'
import {
  acceptProposedSlot,
  cancelMyAppointment,
  createAppointment,
  listMyAppointments,
  listSpecialists,
} from './api'
import { appointmentStatusMeta, requestTypeLabel, toIsoOrNull } from './status'
import type { AppointmentRequestType, SpecialistDirectoryItemResponse } from './types'

type PatientTab = 'APPOINTMENTS' | 'PAUSES'

export function PatientAppointmentsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { hash } = useLocation()

  const [activeTab, setActiveTab] = useState<PatientTab>('APPOINTMENTS')
  const [specialtyFilter, setSpecialtyFilter] = useState('')
  const [selectedSpecialist, setSelectedSpecialist] =
    useState<SpecialistDirectoryItemResponse | null>(null)

  const [requestType, setRequestType] = useState<AppointmentRequestType>('INITIAL_EXAM')
  const [preferredStart, setPreferredStart] = useState('')
  const [preferredEnd, setPreferredEnd] = useState('')
  const [patientReason, setPatientReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const specialistsQuery = useQuery({
    queryKey: ['appointment-specialists'],
    queryFn: listSpecialists,
  })

  const appointmentsQuery = useQuery({
    queryKey: ['my-appointments'],
    queryFn: listMyAppointments,
  })

  async function refreshAppointments() {
    await queryClient.invalidateQueries({ queryKey: ['my-appointments'] })
  }

  useEffect(() => {
    if (hash.startsWith('#appt-') && !appointmentsQuery.isLoading && !specialistsQuery.isLoading) {
      document.getElementById(hash.slice(1))?.focus()
    }
  }, [hash, appointmentsQuery.isLoading, specialistsQuery.isLoading])

  const createMutation = useMutation({
    mutationFn: createAppointment,
    onSuccess: async () => {
      setFormError(null)
      setPreferredStart('')
      setPreferredEnd('')
      setPatientReason('')
      setSelectedSpecialist(null)
      toast('Đã nhận yêu cầu đặt lịch (chưa tính là lịch hẹn chính thức tới khi được xác nhận).')
      await refreshAppointments()
    },
    onError: error => {
      setFormError(error instanceof ApiError ? error.message : 'Không thể gửi yêu cầu đặt lịch.')
    },
  })

  const acceptProposalMutation = useMutation({
    mutationFn: acceptProposedSlot,
    onSuccess: async () => {
      toast('Đã chốt lịch hẹn chính thức theo khung giờ đề xuất.')
      await refreshAppointments()
    },
    onError: error => {
      toast(error instanceof ApiError ? error.message : 'Không thể xác nhận khung giờ đề xuất.')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: cancelMyAppointment,
    onSuccess: async () => {
      toast('Đã hủy yêu cầu đặt lịch.')
      await refreshAppointments()
    },
    onError: error => {
      toast(error instanceof ApiError ? error.message : 'Không thể hủy lịch hẹn.')
    },
  })

  function handleBookingSubmit(event: React.FormEvent) {
    event.preventDefault()
    const startIso = toIsoOrNull(preferredStart)
    const endIso = toIsoOrNull(preferredEnd)
    if (endIso && (!startIso || endIso <= startIso)) {
      setFormError('Thời gian kết thúc mong muốn phải sau thời gian bắt đầu.')
      return
    }
    setFormError(null)
    const prefix = selectedSpecialist
      ? `[Chuyên gia mong muốn: ${selectedSpecialist.fullName}] `
      : ''
    const combinedReason = `${prefix}${patientReason.trim()}`.trim()
    createMutation.mutate({
      requestType,
      preferredStart: startIso,
      preferredEnd: endIso,
      patientReason: combinedReason || null,
    })
  }

  const firstError = appointmentsQuery.error ?? specialistsQuery.error
  if (appointmentsQuery.isLoading || specialistsQuery.isLoading) return <LoadingState />

  if (firstError) {
    if (firstError instanceof ApiError && firstError.response.status === 403) {
      return <ForbiddenState home="/patient" />
    }
    const msg =
      firstError instanceof ApiError ? firstError.message : 'Không tải được dữ liệu lịch khám.'
    return (
      <ErrorState
        message={msg}
        onRetry={() => {
          void appointmentsQuery.refetch()
          void specialistsQuery.refetch()
        }}
      />
    )
  }

  const phoneVerified = Boolean(user?.phoneVerified)
  const specialists = specialistsQuery.data ?? []
  const specialties = Array.from(
    new Set(specialists.map(s => s.specialty).filter((s): s is string => Boolean(s))),
  )
  const filteredSpecialists = specialtyFilter
    ? specialists.filter(s => s.specialty === specialtyFilter)
    : specialists

  const appointments = appointmentsQuery.data ?? []
  const confirmedAppointments = appointments.filter(a => a.status === 'CONFIRMED')
  const otherAppointments = appointments.filter(a => a.status !== 'CONFIRMED')

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-ink px-6 py-7 text-paper sm:px-8">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#A7DFCE] uppercase">
            Lịch khám &amp; Tạm dừng (SCR-PAT-07)
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Lịch hẹn chuyên gia &amp; Tạm dừng theo dõi
          </h1>
          <p className="mt-1 text-sm text-[#d5efe6]">
            Chọn chuyên gia dinh dưỡng, đề xuất khung giờ khám phù hợp hoặc gửi đơn xin tạm dừng
            theo dõi khi cần thiết.
          </p>
        </div>

        <div className="flex gap-2" role="tablist" aria-label="Chức năng lịch hẹn và tạm dừng">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'APPOINTMENTS'}
            onClick={() => setActiveTab('APPOINTMENTS')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === 'APPOINTMENTS'
                ? 'bg-paper text-ink'
                : 'border border-white/20 bg-white/10 text-paper hover:bg-white/20'
            }`}
          >
            <CalendarCheck2 size={15} aria-hidden="true" />
            <span>Lịch khám &amp; Tái khám</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PAUSES'}
            onClick={() => setActiveTab('PAUSES')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === 'PAUSES'
                ? 'bg-paper text-ink'
                : 'border border-white/20 bg-white/10 text-paper hover:bg-white/20'
            }`}
          >
            <PauseCircle size={15} aria-hidden="true" />
            <span>Xin tạm dừng theo dõi</span>
          </button>
        </div>
      </section>

      {activeTab === 'PAUSES' ? (
        <PatientTrackingPauseSection />
      ) : (
        <div className="space-y-6">
          {!phoneVerified && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#fcd34d] bg-[#fef3c7] px-5 py-4 text-sm text-[#92400e]"
            >
              <div className="flex items-start gap-3">
                <PhoneCall size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-bold">Cần xác minh số điện thoại trước khi đặt lịch khám</p>
                  <p className="mt-0.5">
                    Trưởng khoa và bác sĩ cần số điện thoại đã xác minh để liên hệ xác nhận lịch hẹn.
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" className="min-h-9 px-4 py-1.5 text-xs">
                <Link to="/verify-phone">Đi xác minh SĐT</Link>
              </Button>
            </div>
          )}

          {/* Bước 1: Khám phá chuyên gia & lọc chuyên khoa */}
          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
                  <Stethoscope size={18} className="text-pine" aria-hidden="true" />
                  <span>Đội ngũ bác sĩ &amp; chuyên gia dinh dưỡng</span>
                </h2>
                <p className="mt-0.5 text-xs text-quiet">
                  Lọc theo chuyên khoa và chọn bác sĩ để điền gợi ý vào biểu mẫu đặt lịch.
                </p>
              </div>
              {specialties.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="specialty-filter" className="text-xs font-semibold text-quiet">
                    Chuyên khoa:
                  </label>
                  <select
                    id="specialty-filter"
                    value={specialtyFilter}
                    onChange={e => setSpecialtyFilter(e.target.value)}
                    className="min-h-10 rounded-xl border border-input bg-cream px-3 text-xs font-semibold text-ink"
                  >
                    <option value="">Tất cả chuyên khoa</option>
                    {specialties.map(sp => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {filteredSpecialists.length === 0 ? (
              <EmptyState message="Chưa có thông tin bác sĩ phù hợp bộ lọc." />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredSpecialists.map(doc => {
                  const chosen = selectedSpecialist?.doctorId === doc.doctorId
                  return (
                    <article
                      key={doc.doctorId}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
                        chosen ? 'border-pine bg-mint-soft' : 'border-line bg-cream-soft'
                      }`}
                    >
                      <div className="space-y-1 text-sm">
                        <p className="text-xs font-bold text-pine uppercase">
                          {doc.academicTitle || (doc.role === 'HEAD_DOCTOR' ? 'Trưởng khoa' : 'Bác sĩ')}
                        </p>
                        <h3 className="text-base font-bold text-ink">{doc.fullName}</h3>
                        <p className="text-xs text-quiet">{doc.specialty || 'Dinh dưỡng lâm sàng'}</p>
                        {doc.experience && (
                          <p className="text-xs text-ink">Kinh nghiệm: {doc.experience}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        {doc.workContact && (
                          <a
                            href={`tel:${doc.workContact}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-pine underline-offset-4 hover:underline"
                          >
                            <Phone size={13} aria-hidden="true" />
                            <span>{doc.workContact}</span>
                          </a>
                        )}
                        <Button
                          type="button"
                          variant={chosen ? 'primary' : 'outline'}
                          className="min-h-9 px-3.5 py-1.5 text-xs"
                          onClick={() => setSelectedSpecialist(chosen ? null : doc)}
                        >
                          {chosen ? 'Đã chọn đặt lịch' : 'Chọn đặt lịch'}
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {/* Bước 2: Biểu mẫu đặt lịch */}
          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
            <h2 className="text-lg font-bold text-ink">Gửi yêu cầu đặt lịch khám</h2>

            {selectedSpecialist && (
              <p className="rounded-xl border border-line bg-mint-soft px-4 py-2.5 text-xs font-semibold text-ink">
                Đang gợi ý khám cùng: <span className="font-bold">{selectedSpecialist.fullName}</span>
              </p>
            )}

            {formError && (
              <div role="alert" className="form-error">
                {formError}
              </div>
            )}

            <form className="grid gap-4" onSubmit={handleBookingSubmit}>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="form-field">
                  <label htmlFor="appt-type">Loại lịch khám</label>
                  <select
                    id="appt-type"
                    value={requestType}
                    onChange={e => setRequestType(e.target.value as AppointmentRequestType)}
                    className="min-h-12 w-full rounded-xl border border-input bg-cream px-3 text-sm font-medium text-ink"
                  >
                    <option value="INITIAL_EXAM">Khám lần đầu</option>
                    <option value="FOLLOW_UP">Tái khám</option>
                    <option value="CONSULTATION">Tư vấn dinh dưỡng</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="appt-pref-start">Khung giờ mong muốn (từ)</label>
                  <input
                    id="appt-pref-start"
                    type="datetime-local"
                    value={preferredStart}
                    onChange={e => setPreferredStart(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="appt-pref-end">Đến</label>
                  <input
                    id="appt-pref-end"
                    type="datetime-local"
                    value={preferredEnd}
                    onChange={e => setPreferredEnd(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="appt-reason">Lý do khám / Triệu chứng cần tư vấn</label>
                <textarea
                  id="appt-reason"
                  rows={2}
                  value={patientReason}
                  onChange={e => setPatientReason(e.target.value)}
                  placeholder="Mô tả ngắn nhu cầu khám hoặc tái khám…"
                  className="w-full rounded-xl border border-input bg-cream px-4 py-2.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={!phoneVerified || createMutation.isPending}>
                  {createMutation.isPending ? 'Đang gửi…' : 'Gửi yêu cầu đặt lịch'}
                </Button>
              </div>
            </form>
          </section>

          {/* Lịch hẹn chính thức (CHỈ CONFIRMED) */}
          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
            <h2 className="text-lg font-bold text-ink">Lịch hẹn chính thức</h2>
            {confirmedAppointments.length === 0 ? (
              <EmptyState message="Chưa có lịch hẹn nào được xác nhận chính thức (CONFIRMED)." />
            ) : (
              <div className="grid gap-3">
                {confirmedAppointments.map(appt => (
                  <article
                    id={'appt-' + appt.id}
                    tabIndex={-1}
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#b7dfce] bg-[#e6f4ee] p-4 text-sm text-[#14533c]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label="Lịch hẹn chính thức" tone="success" />
                        <span className="font-bold">{requestTypeLabel[appt.requestType]}</span>
                      </div>
                      <p className="font-semibold">
                        Thời gian: {formatVietnamDateTime(appt.confirmedStart)} →{' '}
                        {formatVietnamDateTime(appt.confirmedEnd)}
                      </p>
                      <p>
                        Bác sĩ phụ trách: <span className="font-bold">{appt.confirmedDoctorName || '—'}</span>
                      </p>
                      {appt.response && <p className="text-xs">Ghi chú: {appt.response}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {appt.doctorWorkContact && (
                        <Button asChild variant="primary" className="min-h-9 px-3.5 py-1.5 text-xs">
                          <a href={`tel:${appt.doctorWorkContact}`}>
                            <Phone size={14} aria-hidden="true" />
                            <span>Gọi phòng khám ({appt.doctorWorkContact})</span>
                          </a>
                        </Button>
                      )}
                      <ConfirmDialog
                        trigger={
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-9 px-3 py-1.5 text-xs"
                            disabled={cancelMutation.isPending}
                          >
                            <X size={14} aria-hidden="true" />
                            <span>Hủy lịch</span>
                          </Button>
                        }
                        title="Hủy lịch hẹn đã xác nhận?"
                        description="Lịch hẹn sẽ chuyển sang trạng thái Đã hủy."
                        confirmLabel="Xác nhận hủy"
                        onConfirm={() => cancelMutation.mutate(appt.id)}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Yêu cầu chờ duyệt, đề xuất giờ thay thế & lịch sử */}
          <section className="space-y-4 rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
            <h2 className="text-lg font-bold text-ink">Yêu cầu đang xử lý &amp; Lịch sử</h2>
            {otherAppointments.length === 0 ? (
              <EmptyState message="Không có yêu cầu đặt lịch nào khác." />
            ) : (
              <div className="grid gap-3">
                {otherAppointments.map(appt => {
                  const meta = appointmentStatusMeta[appt.status]
                  const hasProposal =
                    appt.status === 'NEEDS_INFORMATION' &&
                    Boolean(appt.confirmedStart) &&
                    Boolean(appt.confirmedEnd)

                  return (
                    <article
                      id={'appt-' + appt.id}
                      tabIndex={-1}
                      key={appt.id}
                      className="space-y-2 rounded-2xl border border-line bg-cream-soft p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-ink">
                          {requestTypeLabel[appt.requestType]}
                        </span>
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </div>

                      {appt.status === 'REQUESTED' && (
                        <p className="text-xs font-semibold text-pine">
                          Đã nhận yêu cầu (chưa tính là lịch hẹn chính thức).
                        </p>
                      )}

                      {appt.preferredStart && (
                        <p className="text-xs text-quiet">
                          Khung giờ mong muốn: {formatVietnamDateTime(appt.preferredStart)}
                          {appt.preferredEnd ? ` → ${formatVietnamDateTime(appt.preferredEnd)}` : ''}
                        </p>
                      )}

                      {appt.patientReason && (
                        <p className="text-ink">
                          <span className="font-semibold">Lý do:</span> {appt.patientReason}
                        </p>
                      )}

                      {appt.response && (
                        <p className="rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink">
                          <span className="font-bold">Phản hồi Trưởng khoa:</span> {appt.response}
                        </p>
                      )}

                      {hasProposal && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fcd34d] bg-[#fef3c7] px-4 py-3 text-xs text-[#92400e]">
                          <div>
                            <p className="font-bold">Khung giờ mới được đề xuất:</p>
                            <p>
                              {formatVietnamDateTime(appt.confirmedStart)} →{' '}
                              {formatVietnamDateTime(appt.confirmedEnd)}
                              {appt.confirmedDoctorName ? ` • ${appt.confirmedDoctorName}` : ''}
                            </p>
                          </div>
                          <Button
                            type="button"
                            className="min-h-9 px-3.5 py-1.5 text-xs"
                            disabled={acceptProposalMutation.isPending}
                            onClick={() => acceptProposalMutation.mutate(appt.id)}
                          >
                            <Check size={14} aria-hidden="true" />
                            <span>Đồng ý khung giờ mới</span>
                          </Button>
                        </div>
                      )}

                      {(appt.status === 'REQUESTED' || appt.status === 'NEEDS_INFORMATION') && (
                        <div className="flex justify-end pt-1">
                          <ConfirmDialog
                            trigger={
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-9 px-3 py-1.5 text-xs"
                                disabled={cancelMutation.isPending}
                              >
                                Hủy yêu cầu
                              </Button>
                            }
                            title="Hủy yêu cầu đặt lịch?"
                            description="Yêu cầu đặt lịch sẽ chuyển sang trạng thái Đã hủy."
                            confirmLabel="Xác nhận hủy"
                            onConfirm={() => cancelMutation.mutate(appt.id)}
                          />
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
