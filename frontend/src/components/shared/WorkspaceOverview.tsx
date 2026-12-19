import { useQuery } from '@tanstack/react-query'
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, ClipboardCheck,
  ClipboardList, Phone, Settings, ShieldCheck, UserCheck, Users, Utensils,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { adminUsersApi } from '@/features/admin-users/api'
import { getAssignmentCandidates, getDoctorsLoad, getMyDoctorDashboard } from '@/features/assignments/api'
import { listHeadDoctorIntakes, listMyIntakes } from '@/features/intake/api'
import { intakeStatusMeta, OPEN_INTAKE_STATUSES } from '@/features/intake/status'
import { journalApi } from '@/features/journals/api'
import type { CurrentUser } from '@/types/auth'
import { formatVietnamDate } from '@/utils/format'
import { EnergyCounter, HealthIllustration } from './HealthIllustration'
import type { HealthArt } from './HealthIllustration'
import { StatusBadge } from './StatusBadge'

interface Task {
  to: string
  label: string
  icon: LucideIcon
  art?: HealthArt
}

const patientTasks: Task[] = [
  { to: '/patient/journal', label: 'Mở nhật ký hôm nay', icon: BookOpen },
  { to: '/patient/metrics', label: 'Ghi chỉ số sức khỏe', icon: Activity, art: 'pressure' },
  { to: '/patient/prescription', label: 'Xem thực đơn', icon: Utensils, art: 'meal' },
  { to: '/patient/appointments', label: 'Xem lịch hẹn', icon: ClipboardCheck, art: 'report' },
]

const staffTasks: Record<Exclude<CurrentUser['role'], 'PATIENT'>, Task[]> = {
  DOCTOR: [
    { to: '/doctor/alerts', label: 'Xem cảnh báo chỉ số', icon: Activity },
    { to: '/doctor/prescriptions', label: 'Quản lý phiếu thực đơn', icon: ClipboardList },
    { to: '/doctor/appointments', label: 'Xem lịch hẹn', icon: ClipboardCheck },
  ],
  HEAD_DOCTOR: [
    { to: '/head-doctor/intake-queue', label: 'Duyệt hồ sơ tiếp nhận', icon: ClipboardCheck },
    { to: '/head-doctor/assignments', label: 'Phân công bác sĩ', icon: UserCheck },
    { to: '/head-doctor/catalog-reviews', label: 'Duyệt món ăn', icon: Utensils },
  ],
  ADMIN: [
    { to: '/admin/users', label: 'Quản lý tài khoản', icon: Users },
    { to: '/admin/settings', label: 'Kiểm tra cấu hình', icon: Settings },
    { to: '/admin/audit-logs', label: 'Xem nhật ký kiểm toán', icon: ShieldCheck },
  ],
}

function getTasks(user: CurrentUser): Task[] {
  if (user.role !== 'PATIENT') return staffTasks[user.role]
  if (user.portalAccess === 'FULL') return patientTasks

  const tasks: Task[] = [
    { to: '/patient/intake', label: 'Xem hồ sơ tiếp nhận', icon: ClipboardList },
    { to: '/onboarding', label: 'Hồ sơ ban đầu', icon: ClipboardCheck },
    { to: '/patient/appointments', label: 'Xem lịch hẹn', icon: ClipboardCheck },
  ]
  if (!user.phoneVerified) {
    tasks.unshift({ to: '/verify-phone', label: 'Xác minh số điện thoại', icon: Phone })
  }
  return tasks.slice(0, 3)
}

function OverviewSignal({ label, value, detail, progress, isPending, isError, retry, extra }: {
  label: string
  value?: string | number
  detail?: string
  progress?: { value: number; max: number }
  isPending: boolean
  isError: boolean
  retry: () => unknown
  extra?: ReactNode
}) {
  return (
    <div className="nc-overview__signal">
      <p>{label}</p>
      {isPending ? <p className="nc-overview__signal-note" role="status">Đang tải…</p> : isError ? (
        <div className="nc-overview__signal-note">
          <p>Chưa tải được dữ liệu.</p>
          <button type="button" onClick={retry}>Thử lại</button>
        </div>
      ) : (
        <>
          <strong>{value}</strong>
          {progress && progress.max > 0 && (
            <progress value={Math.min(progress.value, progress.max)} max={progress.max} aria-label={label} />
          )}
          {detail && <p className="nc-overview__signal-note">{detail}</p>}
          {extra}
        </>
      )}
    </div>
  )
}

function TodaySignal() {
  const query = useQuery({ queryKey: ['journal-today-summary'], queryFn: journalApi.getTodaySummary })
  const data = query.data
  const amount = new Intl.NumberFormat('vi-VN')
  return <OverviewSignal label="Bữa ăn đã ghi hôm nay" value={data ? `${data.recordedMealsCount} / ${data.totalMealSlots}` : undefined}
    progress={data ? { value: data.recordedMealsCount, max: data.totalMealSlots } : undefined}
    extra={data && <>
      <div className="health-overview-figures">
        <EnergyCounter value={data.totalKcal} target={data.targetKcal} compact />
        <div className="health-overview-water">
          <HealthIllustration kind="water" />
          <strong>{amount.format(data.totalWaterMl)} ml</strong>
          <span>Nước đã ghi</span>
        </div>
      </div>
      {data.journalState === 'SUBMITTED' && <StatusBadge label="Đã gửi nhật ký" tone="success" />}
      {data.requiredVitalsCount > 0 && <p className="nc-overview__signal-note">Chỉ số được yêu cầu hôm nay: {data.requiredVitalsCount}</p>}
      {data.calorieState === 'YELLOW' && <div>
        <StatusBadge label="Năng lượng lệch mục tiêu trên 15%" tone="warning" />
        <p className="mt-1 text-xs text-quiet">Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.</p>
      </div>}
    </>}
    isPending={query.isPending} isError={query.isError} retry={query.refetch} />
}

function IntakeSignal() {
  const query = useQuery({ queryKey: ['my-intakes'], queryFn: listMyIntakes })
  const latest = query.data?.find((intake) => OPEN_INTAKE_STATUSES.has(intake.status)) ?? query.data?.[0]
  return <OverviewSignal label="Trạng thái tiếp nhận" value={latest ? intakeStatusMeta[latest.status].label : 'Chưa có hồ sơ'}
    isPending={query.isPending} isError={query.isError} retry={query.refetch} />
}

function DoctorSignal() {
  const query = useQuery({ queryKey: ['my-doctor-dashboard'], queryFn: getMyDoctorDashboard })
  const data = query.data
  return <OverviewSignal label="Ca đang theo dõi" value={data?.capacityLabel}
    progress={data ? { value: data.trackingCount, max: data.maxSlots } : undefined}
    detail={data ? `${data.otherAssignedCount} ca tạm dừng hoặc chờ suất` : undefined}
    extra={data && data.maxSlots > 0 && data.trackingCount >= data.maxSlots ? <StatusBadge label="Đã đủ số ca theo dõi" tone="warning" /> : undefined}
    isPending={query.isPending} isError={query.isError} retry={query.refetch} />
}

function HeadDoctorSignal() {
  const query = useQuery({
    queryKey: ['head-doctor-intakes', 'workspace-submitted'],
    queryFn: () => listHeadDoctorIntakes({ status: 'SUBMITTED', size: 1 }),
  })
  return <OverviewSignal label="Hồ sơ chờ duyệt" value={query.data?.totalElements}
    isPending={query.isPending} isError={query.isError} retry={query.refetch} />
}

function AdminSignal() {
  const query = useQuery({ queryKey: ['admin-users-summary'], queryFn: adminUsersApi.summary })
  return <OverviewSignal label="Tài khoản chờ duyệt" value={query.data?.pendingApprovalUsers}
    detail={query.data ? `${query.data.activeUsers} tài khoản đang hoạt động` : undefined}
    isPending={query.isPending} isError={query.isError} retry={query.refetch} />
}

function WorkspaceSignal({ user }: { user: CurrentUser }) {
  switch (user.role) {
    case 'PATIENT': return user.portalAccess === 'FULL' ? <TodaySignal /> : <IntakeSignal />
    case 'DOCTOR': return <DoctorSignal />
    case 'HEAD_DOCTOR': return <HeadDoctorSignal />
    case 'ADMIN': return <AdminSignal />
  }
}

function DepartmentMetrics() {
  const load = useQuery({ queryKey: ['doctors-load'], queryFn: getDoctorsLoad })
  const candidates = useQuery({ queryKey: ['assignment-candidates'], queryFn: getAssignmentCandidates })
  const metrics = [
    {
      label: 'Ca đang theo dõi toàn khoa',
      value: load.data?.reduce((total, doctor) => total + doctor.trackingCount, 0),
      pending: load.isPending, error: load.isError, retry: load.refetch,
    },
    {
      label: 'Suất theo dõi còn trống',
      value: load.data?.reduce((total, doctor) => total + Math.max(0, doctor.maxSlots - doctor.trackingCount), 0),
      pending: load.isPending, error: load.isError, retry: load.refetch,
    },
    {
      label: 'Hồ sơ đủ điều kiện phân công',
      value: candidates.data?.length,
      pending: candidates.isPending, error: candidates.isError, retry: candidates.refetch,
    },
  ]
  return (
    <section aria-labelledby="department-metrics" className="nc-dashboard-details">
      <h2 id="department-metrics">Theo dõi toàn khoa</h2>
      <ul className="nc-department-metrics">
        {metrics.map(({ label, value, pending, error, retry }) => (
          <li key={label}>
            <OverviewSignal label={label} value={value} isPending={pending} isError={error} retry={retry} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function WorkspaceOverview({ user, title }: { user: CurrentUser; title: string }) {
  const tasks = getTasks(user)
  const [primary, ...shortcuts] = tasks

  return (
    <>
      <div className="nc-overview">
        <div className="nc-overview__copy">
          <h1>{title}</h1>
          <p className="nc-overview__date">{formatVietnamDate(new Date())}</p>
          {primary && <Link className="nc-overview__primary" to={primary.to}>{primary.label}<ArrowUpRight size={17} aria-hidden="true" /></Link>}
        </div>
        <WorkspaceSignal user={user} />
      </div>
      <section aria-label="Thao tác nhanh" className="nc-workspace-tasks">
        <h2>Thao tác nhanh</h2>
        <ul>
          {shortcuts.map(({ to, label, icon: Icon, art }) => (
            <li key={to}>
              <Link to={to} className={art ? 'nc-task nc-task--illustrated' : 'nc-task'}>
                <span className="nc-task__icon">{art ? <HealthIllustration kind={art} /> : <Icon size={21} aria-hidden="true" />}</span>
                <strong>{label}</strong>
                <ArrowRight size={17} aria-hidden="true" className="nc-task__arrow" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {user.role === 'HEAD_DOCTOR' && <DepartmentMetrics />}
    </>
  )
}
