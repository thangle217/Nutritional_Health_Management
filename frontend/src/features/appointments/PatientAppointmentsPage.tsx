import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { Activity, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, CalendarCheck2, CalendarDays, Check, Clock, PauseCircle, Phone, PhoneCall, Search, UserRound, X } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { CatalogPhoto } from '@/components/shared/CatalogPhoto'
import { doctorPhoto } from '@/components/shared/catalogPhotos'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { formatVietnamDateTime } from '@/features/intake/status'
import { todayVietnamIso } from '@/features/journals/api'
import { PatientTrackingPauseSection } from '@/features/tracking-pauses/PatientTrackingPauseSection'
import { ApiError } from '@/services/apiClient'
import { formatDateDMY, formatDateRangeDMY } from '@/utils/format'
import {
  acceptProposedSlot,
  cancelMyAppointment,
  createAppointment,
  listMyAppointments,
  listSpecialists,
} from './api'
import {
  appointmentStatusMeta,
  CLINIC_TIME_SLOTS,
  combineVietnamDateTimeToIso,
  requestTypeLabel,
  shiftVietnamDateIso,
} from './status'
import type { AppointmentRequestType, SpecialistDirectoryItemResponse } from './types'
import './patient-appointments.css'

type PatientTab = 'APPOINTMENTS' | 'PAUSES'

function doctorSearchText(value: string) {
  return value.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd')
}

function DoctorPortrait({ doctorId }: { doctorId: string | null }) {
  return (
    <CatalogPhoto src={doctorPhoto(doctorId)} fallback={
      <span className="doctor-portrait-empty"><UserRound size={36} aria-hidden="true" /></span>
    } />
  )
}

function appointmentTime(start: string | null, end: string | null) {
  return formatDateRangeDMY(start, end)
}

export function PatientAppointmentsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { hash } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const bookingHeading = useRef<HTMLHeadingElement>(null)
  const doctorSearchInput = useRef<HTMLInputElement>(null)

  const activeTab: PatientTab = searchParams.get('tab') === 'pauses' ? 'PAUSES' : 'APPOINTMENTS'
  const [visitedPauses, setVisitedPauses] = useState(activeTab === 'PAUSES')
  const showPauses = visitedPauses || activeTab === 'PAUSES'
  const [doctorSearch, setDoctorSearch] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('')
  const [selectedSpecialist, setSelectedSpecialist] =
    useState<SpecialistDirectoryItemResponse | null>(null)

  const [requestType, setRequestType] = useState<AppointmentRequestType>('INITIAL_EXAM')
  const [preferredDate, setPreferredDate] = useState('')
  const [preferredTime, setPreferredTime] = useState('')
  const [patientReason, setPatientReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const todayIso = todayVietnamIso()
  const maxDateIso = shiftVietnamDateIso(todayIso, 365)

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
      setPreferredDate('')
      setPreferredTime('')
      setPatientReason('')
      setSelectedSpecialist(null)
      toast('Đã gửi yêu cầu tới Trưởng khoa điều phối. Sau khi được xác nhận, lịch sẽ hiển thị ở mục Lịch đã xác nhận và trên cổng bác sĩ phụ trách.')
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
    let startIso: string | null = null
    if (preferredTime && !preferredDate) {
      setFormError('Vui lòng chọn ngày bắt đầu mong muốn khi đã chọn giờ khám.')
      return
    }
    if (preferredDate && !preferredTime) {
      setFormError('Vui lòng chọn giờ bắt đầu mong muốn cho ngày đã chọn.')
      return
    }
    if (preferredDate && preferredTime) {
      if (preferredDate < todayIso) {
        setFormError('Ngày bắt đầu mong muốn phải từ hôm nay trở đi.')
        return
      }
      startIso = combineVietnamDateTimeToIso(preferredDate, preferredTime)
      if (!startIso) {
        setFormError('Ngày hoặc giờ bắt đầu không hợp lệ.')
        return
      }
      if (new Date(startIso).getTime() <= Date.now()) {
        setFormError('Thời gian bắt đầu phải sau thời điểm hiện tại.')
        return
      }
    }
    setFormError(null)
    const prefix = selectedSpecialist
      ? `[Chuyên gia mong muốn: ${selectedSpecialist.fullName}] `
      : ''
    const combinedReason = `${prefix}${patientReason.trim()}`.trim()
    createMutation.mutate({
      requestType,
      preferredStart: startIso,
      preferredEnd: null,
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
  const searchTerm = doctorSearchText(doctorSearch.trim())
  const filteredSpecialists = specialists.filter(doctor =>
    (!specialtyFilter || doctor.specialty === specialtyFilter)
    && (!searchTerm || doctorSearchText(`${doctor.fullName} ${doctor.specialty ?? ''}`).includes(searchTerm)),
  )

  const appointments = appointmentsQuery.data ?? []
  const confirmedAppointments = appointments.filter(a => a.status === 'CONFIRMED')
  const otherAppointments = appointments.filter(a => a.status !== 'CONFIRMED')

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="health-page-title text-2xl font-extrabold text-ink"><HealthIllustration kind="report" /> Lịch hẹn</h1>
          <p className="mt-1 text-sm text-quiet">Xem lịch khám, gửi yêu cầu hẹn mới hoặc quản lý tạm dừng theo dõi.</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn mục lịch hẹn">
          <button
            type="button"
            aria-pressed={activeTab === 'APPOINTMENTS'}
            onClick={() => {
              setSearchParams(prev => {
                const next = new URLSearchParams(prev)
                next.delete('tab')
                return next
              }, { replace: true })
            }}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              activeTab === 'APPOINTMENTS'
                ? 'border-pine bg-pine text-paper'
                : 'border-line bg-paper text-ink hover:bg-cream-soft'
            }`}
          >
            <CalendarCheck2 size={15} aria-hidden="true" />
            <span>Lịch khám</span>
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'PAUSES'}
            onClick={() => {
              setVisitedPauses(true)
              setSearchParams(prev => {
                const next = new URLSearchParams(prev)
                next.set('tab', 'pauses')
                return next
              }, { replace: true })
            }}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              activeTab === 'PAUSES'
                ? 'border-pine bg-pine text-paper'
                : 'border-line bg-paper text-ink hover:bg-cream-soft'
            }`}
          >
            <PauseCircle size={15} aria-hidden="true" />
            <span>Tạm dừng theo dõi</span>
          </button>
        </div>
      </header>

      {showPauses && (
        <Activity mode={activeTab === 'PAUSES' ? 'visible' : 'hidden'}>
          <PatientTrackingPauseSection />
        </Activity>
      )}
      <Activity mode={activeTab === 'APPOINTMENTS' ? 'visible' : 'hidden'}>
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
                <Link to="/verify-phone">Xác minh số điện thoại</Link>
              </Button>
            </div>
          )}

          {/* Lịch hẹn chính thức (CHỈ CONFIRMED) */}
          <section className="appointment-panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">Lịch đã xác nhận</h2>
              {phoneVerified && <Button asChild><a href="#find-doctor">Đặt lịch khám</a></Button>}
            </div>
            {confirmedAppointments.length === 0 ? (
              <p className="text-sm text-quiet">Chưa có lịch nào được xác nhận.</p>
            ) : (
              <div className="grid gap-3">
                {confirmedAppointments.map(appt => (
                  <article
                    id={'appt-' + appt.id}
                    tabIndex={-1}
                    key={appt.id}
                    className="appointment-confirmed"
                  >
                    <div className="appointment-confirmed__summary">
                      <span className="appointment-avatar"><DoctorPortrait doctorId={appt.confirmedDoctorId} /></span>
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold">{appt.confirmedDoctorName || requestTypeLabel[appt.requestType]}</p>
                        {appt.confirmedDoctorName && <p className="text-sm text-quiet">{requestTypeLabel[appt.requestType]}</p>}
                        <p className="appointment-confirmed__time">
                          <CalendarDays size={15} aria-hidden="true" />
                          {appointmentTime(appt.confirmedStart, appt.confirmedEnd)}
                        </p>
                        {appt.response && <p className="text-sm text-quiet">{appt.response}</p>}
                      </div>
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

          {/* Bước 1: Khám phá chuyên gia & lọc chuyên khoa */}
          <section id="find-doctor" className="appointment-panel scroll-mt-32" aria-labelledby="find-doctor-title" tabIndex={-1}>
            <div className="appointment-directory-header">
              <div>
                <h2 id="find-doctor-title" className="text-xl font-bold tracking-tight text-ink">Chọn bác sĩ</h2>
                <p className="mt-1 text-sm text-quiet">
                  Phòng khám sẽ xác nhận người phụ trách sau khi nhận yêu cầu.
                </p>
              </div>
            </div>
            <div className="appointment-filters">
              <label className="grid min-w-0 gap-1 text-sm font-semibold text-ink">
                Tìm bác sĩ
                <span className="appointment-search">
                  <Search size={17} aria-hidden="true" />
                  <input type="search" ref={doctorSearchInput} value={doctorSearch} onChange={(event) => setDoctorSearch(event.target.value)}
                    className="scroll-mt-40" placeholder="Tên hoặc chuyên khoa" />
                </span>
              </label>
              {specialties.length > 0 && (
                <div className="grid min-w-0 gap-1">
                  <label htmlFor="specialty-filter" className="text-sm font-semibold text-quiet">
                    Chuyên khoa
                  </label>
                  <select
                    id="specialty-filter"
                    value={specialtyFilter}
                    onChange={e => setSpecialtyFilter(e.target.value)}
                    className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-paper px-3 text-sm text-ink"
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
              <div className="doctor-directory">
                {filteredSpecialists.map(doc => {
                  const chosen = selectedSpecialist?.doctorId === doc.doctorId
                  return (
                    <article
                      key={doc.doctorId}
                      className="doctor-card"
                      data-selected={chosen || undefined}
                    >
                      <div className="doctor-card__portrait">
                        <DoctorPortrait doctorId={doc.doctorId} />
                      </div>
                      <div className="doctor-card__detail">
                        <h3>{doc.fullName}</h3>
                        {doc.specialty && <p>{doc.specialty}</p>}
                        {doc.experience && (
                          <p>{doc.experience} kinh nghiệm</p>
                        )}
                        {doc.workContact && (
                          <a
                            href={`tel:${doc.workContact}`}
                            className="doctor-card__contact"
                          >
                            <Phone size={15} aria-hidden="true" />
                            <span>{doc.workContact}</span>
                          </a>
                        )}
                        <Button
                          type="button"
                          variant={chosen ? 'primary' : 'outline'}
                          className="doctor-card__select"
                          aria-pressed={chosen}
                          onClick={() => {
                            setSelectedSpecialist(chosen ? null : doc)
                            if (!chosen) bookingHeading.current?.focus()
                          }}
                        >
                          {chosen ? 'Bỏ chọn bác sĩ' : 'Chọn bác sĩ'}
                          {!chosen && <ArrowUpRight size={16} aria-hidden="true" />}
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {/* Bước 2: Biểu mẫu đặt lịch */}
          <section className="appointment-panel">
            <div>
              <h2 ref={bookingHeading} tabIndex={-1} className="scroll-mt-32 text-lg font-bold text-ink">Yêu cầu đặt lịch</h2>
              <p className="mt-1 text-sm text-quiet">
                Yêu cầu đặt lịch được gửi đến Trưởng khoa duyệt và điều phối lịch cho bác sĩ phụ trách.
              </p>
            </div>
            {!phoneVerified && (
              <p className="rounded-xl border border-line bg-cream-soft px-3.5 py-2 text-xs text-quiet">
                Vui lòng xác minh số điện thoại trước khi gửi yêu cầu đặt lịch khám.
              </p>
            )}

            {selectedSpecialist && (
              <div className="appointment-selected">
                <div className="appointment-selected__profile">
                  <span className="appointment-avatar"><DoctorPortrait doctorId={selectedSpecialist.doctorId} /></span>
                  <div>
                    <p className="text-sm text-quiet">Bác sĩ mong muốn</p>
                    <p className="font-semibold text-ink">{selectedSpecialist.fullName}</p>
                    {selectedSpecialist.specialty && <p className="text-sm text-quiet">{selectedSpecialist.specialty}</p>}
                    <p className="mt-0.5 text-xs text-quiet">
                      Yêu cầu đặt lịch được gửi đến Trưởng khoa duyệt và điều phối lịch cho bác sĩ phụ trách.
                    </p>
                  </div>
                </div>
                <Button type="button" variant="outline" onClick={() => doctorSearchInput.current?.focus()}>
                  Đổi bác sĩ
                </Button>
              </div>
            )}

            {formError && (
              <div role="alert" className="form-error">
                {formError}
              </div>
            )}

            <form noValidate className="grid gap-5" onSubmit={handleBookingSubmit}>
              <div className="form-field sm:max-w-sm">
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

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="appointment-slot-card">
                  <div className="form-field">
                    <label htmlFor="appt-pref-date" className="inline-flex items-center gap-1.5">
                      <CalendarDays size={15} className="text-pine" aria-hidden="true" />
                      <span>Ngày bắt đầu mong muốn (tùy chọn)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="appt-pref-date"
                        type="date"
                        min={todayIso}
                        max={maxDateIso}
                        value={preferredDate}
                        onChange={e => {
                          setPreferredDate(e.target.value)
                          if (formError) setFormError(null)
                        }}
                        className="min-h-11 w-full rounded-xl border border-input bg-paper px-3 text-sm font-medium text-ink"
                      />
                      {preferredDate && (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 shrink-0 px-3 text-xs"
                          onClick={() => setPreferredDate('')}
                        >
                          Xóa
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn nhanh ngày khám">
                    {[
                      { label: 'Hôm nay', iso: todayIso },
                      { label: 'Ngày mai', iso: shiftVietnamDateIso(todayIso, 1) },
                      { label: '+3 ngày', iso: shiftVietnamDateIso(todayIso, 3) },
                      { label: 'Tuần sau', iso: shiftVietnamDateIso(todayIso, 7) },
                    ].map(opt => (
                      <button
                        key={opt.label}
                        type="button"
                        className="slot-pill"
                        aria-pressed={preferredDate === opt.iso}
                        onClick={() => {
                          setPreferredDate(opt.iso)
                          if (formError) setFormError(null)
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {preferredDate && (
                    <p className="text-xs font-semibold text-pine">
                      Ngày đã chọn: {formatDateDMY(preferredDate)}
                    </p>
                  )}
                </div>

                <div className="appointment-slot-card">
                  <div className="form-field">
                    <label htmlFor="appt-pref-time" className="inline-flex items-center gap-1.5">
                      <Clock size={15} className="text-pine" aria-hidden="true" />
                      <span>Giờ bắt đầu mong muốn (tùy chọn)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="appt-pref-time"
                        type="time"
                        step={900}
                        value={preferredTime}
                        onChange={e => {
                          setPreferredTime(e.target.value)
                          if (formError) setFormError(null)
                        }}
                        className="min-h-11 w-full rounded-xl border border-input bg-paper px-3 text-sm font-medium text-ink"
                      />
                      {preferredTime && (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 shrink-0 px-3 text-xs"
                          onClick={() => setPreferredTime('')}
                        >
                          Xóa
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-quiet">Buổi sáng</p>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Khung giờ buổi sáng">
                        {CLINIC_TIME_SLOTS.morning.map(slot => (
                          <button
                            key={slot}
                            type="button"
                            className="slot-pill"
                            aria-pressed={preferredTime === slot}
                            onClick={() => {
                              setPreferredTime(slot)
                              if (formError) setFormError(null)
                            }}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-quiet">Buổi chiều</p>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Khung giờ buổi chiều">
                        {CLINIC_TIME_SLOTS.afternoon.map(slot => (
                          <button
                            key={slot}
                            type="button"
                            className="slot-pill"
                            aria-pressed={preferredTime === slot}
                            onClick={() => {
                              setPreferredTime(slot)
                              if (formError) setFormError(null)
                            }}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {preferredDate && preferredTime && (
                <div className="inline-flex w-fit flex-wrap items-center gap-2 rounded-xl border border-[#b8caad] bg-[#edf3e9] px-3.5 py-2 text-xs font-semibold text-pine">
                  <CalendarCheck2 size={15} aria-hidden="true" />
                  <span>Thời gian mong muốn: {formatDateDMY(preferredDate)} lúc {preferredTime}</span>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="appt-reason">Lý do khám (tùy chọn)</label>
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

          {/* Yêu cầu chờ duyệt, đề xuất giờ thay thế & lịch sử */}
          <section className="space-y-4 rounded-xl border border-line bg-paper p-4 sm:p-6">
            <h2 className="text-lg font-bold text-ink">Yêu cầu và lịch sử</h2>
            {otherAppointments.length === 0 ? (
              <EmptyState message="Không có yêu cầu đặt lịch nào khác." />
            ) : (
              <div className="grid gap-3">
                {otherAppointments.map(appt => {
                  const meta = appointmentStatusMeta[appt.status]
                  const hasProposal =
                    appt.status === 'NEEDS_INFORMATION' &&
                    Boolean(appt.confirmedDoctorId) &&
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

                      {appt.preferredStart && (
                        <p className="text-xs text-quiet">
                          Thời gian bắt đầu mong muốn: {formatVietnamDateTime(appt.preferredStart)}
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

                      {appt.status === 'NEEDS_INFORMATION' && !hasProposal && (
                        <p className="text-xs text-quiet">
                          Liên hệ phòng khám để xác nhận giờ hẹn mới hoặc hủy yêu cầu này để gửi khung giờ khác.
                        </p>
                      )}

                      {hasProposal && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fcd34d] bg-[#fef3c7] px-4 py-3 text-xs text-[#92400e]">
                          <div>
                            <p className="font-bold">Khung giờ mới được đề xuất:</p>
                            <p>
                              {appointmentTime(appt.confirmedStart, appt.confirmedEnd)}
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
      </Activity>
    </div>
  )
}
