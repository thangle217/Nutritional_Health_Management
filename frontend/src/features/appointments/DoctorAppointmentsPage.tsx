import { useQuery } from '@tanstack/react-query'
import { Calendar, Phone } from 'lucide-react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { formatVietnamDateTime } from '@/features/intake/status'
import { ApiError } from '@/services/apiClient'
import { listDoctorAppointments } from './api'
import { appointmentStatusMeta, requestTypeLabel } from './status'

export function DoctorAppointmentsPage() {
  const query = useQuery({
    queryKey: ['doctor-appointments'],
    queryFn: listDoctorAppointments,
  })

  if (query.isLoading) return <LoadingState />

  if (query.isError) {
    if (query.error instanceof ApiError && query.error.response.status === 403) {
      return <ForbiddenState home="/doctor" />
    }
    const msg =
      query.error instanceof ApiError ? query.error.message : 'Không tải được lịch khám của bạn.'
    return <ErrorState message={msg} onRetry={() => void query.refetch()} />
  }

  const items = query.data ?? []

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-ink px-6 py-7 text-paper sm:px-8">
        <p className="text-xs font-bold tracking-wider text-[#A7DFCE] uppercase">
          Lịch hẹn khám (UC-APPT-01)
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Lịch khám được phân công phụ trách
        </h1>
        <p className="mt-1 text-sm text-[#d5efe6]">
          Số điện thoại bệnh nhân chỉ hiển thị khi đã được xác minh OTP (UC-COMM-01).
        </p>
      </section>

      {items.length === 0 ? (
        <EmptyState message="Bạn chưa có lịch khám nào được phân công." />
      ) : (
        <div className="grid gap-4">
          {items.map(appt => {
            const meta = appointmentStatusMeta[appt.status]
            return (
              <article
                key={appt.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-paper p-6 shadow-xs"
              >
                <div className="space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Calendar size={16} className="text-pine" aria-hidden="true" />
                    <h2 className="text-base font-bold text-ink">
                      {appt.patientFullName || 'Bệnh nhân'} (BN-{appt.patientCode ?? '—'})
                    </h2>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>
                  <p className="text-xs font-semibold text-pine">
                    {requestTypeLabel[appt.requestType]} •{' '}
                    {formatVietnamDateTime(appt.confirmedStart)} →{' '}
                    {formatVietnamDateTime(appt.confirmedEnd)}
                  </p>
                  {appt.patientReason && (
                    <p className="text-quiet">Lý do: {appt.patientReason}</p>
                  )}
                </div>

                {appt.patientVerifiedPhone && (
                  <a
                    href={`tel:${appt.patientVerifiedPhone}`}
                    className="button button-outline min-h-9 px-4 py-1.5 text-xs"
                  >
                    <Phone size={14} aria-hidden="true" />
                    <span>Gọi bệnh nhân ({appt.patientVerifiedPhone})</span>
                  </a>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
