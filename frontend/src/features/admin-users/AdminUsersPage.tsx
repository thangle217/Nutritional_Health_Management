import { useEffect, useId, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import type { Role } from '@/types/auth'
import { DOCTOR_CASE_LIMIT } from '@/utils/format'
import {
  adminUsersApi,
  formatVietnamDateTime,
  ROLE_META,
  STATUS_META,
  type AdminUserItem,
  type UserStatus,
} from './api'

type StaffRole = Exclude<Role, 'PATIENT'>

type ActionModalState =
  | { type: 'status'; target: AdminUserItem; nextStatus: UserStatus }
  | { type: 'role'; target: AdminUserItem }
  | { type: 'reset-password'; target: AdminUserItem }

const createStaffSchema = z.object({
  fullName: z.string().trim().min(1, 'Họ và tên không được để trống.').max(120, 'Họ và tên tối đa 120 ký tự.'),
  email: z.email('Nhập địa chỉ email hợp lệ.').max(254, 'Email tối đa 254 ký tự.'),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9][0-9]{7,14}$/, 'Nhập số điện thoại theo định dạng E.164 (VD: +84901234567).'),
  role: z.enum(['DOCTOR', 'HEAD_DOCTOR', 'ADMIN']),
  initialStatus: z.enum(['ACTIVE', 'PENDING_APPROVAL']),
  specialty: z.string().max(120, 'Chuyên khoa tối đa 120 ký tự.').optional(),
  qualifications: z.string().max(120, 'Bằng cấp tối đa 120 ký tự.').optional(),
  experience: z.string().max(120, 'Kinh nghiệm tối đa 120 ký tự.').optional(),
  academicTitle: z.string().max(120, 'Chức danh tối đa 120 ký tự.').optional(),
  workContact: z.string().max(120, 'Liên hệ công việc tối đa 120 ký tự.').optional(),
  reason: z.string().max(500, 'Lý do tối đa 500 ký tự.').optional(),
})

type CreateStaffFormValues = z.infer<typeof createStaffSchema>

function toNullable(value?: string): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function ModalShell({
  open,
  titleId,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean
  titleId: string
  title: string
  description: string
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="dialog-overlay" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-50 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-paper p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-extrabold text-ink">
              {title}
            </h2>
            <p className="mt-1 text-sm text-quiet">{description}</p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-quiet transition-colors hover:bg-cream hover:text-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()

  const createTitleId = useId()
  const actionTitleId = useId()

  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const searchTimerRef = useRef<number | null>(null)
  const [roleFilter, setRoleFilter] = useState<Role | ''>('')
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('')
  const [page, setPage] = useState(0)

  useEffect(() => () => {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
  }, [])

  function scheduleSearch(value: string) {
    setSearchInput(value)
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
    searchTimerRef.current = window.setTimeout(() => {
      setPage(0)
      setSearchTerm(value.trim())
    }, 300)
  }

  function applySearchNow(value: string) {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current)
    setSearchInput(value)
    setPage(0)
    setSearchTerm(value.trim())
  }

  const [createOpen, setCreateOpen] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [actionModal, setActionModal] = useState<ActionModalState | null>(null)
  const [actionReason, setActionReason] = useState('')
  const [nextRole, setNextRole] = useState<StaffRole>('DOCTOR')
  const [roleSpecialty, setRoleSpecialty] = useState('')
  const [roleWorkContact, setRoleWorkContact] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  const [issuedCredential, setIssuedCredential] = useState<{
    email: string
    temporaryPassword: string
    label: string
  } | null>(null)

  const usersQuery = useQuery({
    queryKey: ['admin-users', searchTerm, roleFilter, statusFilter, page],
    queryFn: () =>
      adminUsersApi.list({
        search: searchTerm,
        role: roleFilter,
        status: statusFilter,
        page,
        size: 12,
      }),
  })

  const summaryQuery = useQuery({
    queryKey: ['admin-users-summary'],
    queryFn: adminUsersApi.summary,
  })

  const createForm = useForm<CreateStaffFormValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '+84',
      role: 'DOCTOR',
      initialStatus: 'ACTIVE',
      specialty: '',
      qualifications: '',
      experience: '',
      academicTitle: '',
      workContact: '',
      reason: '',
    },
  })

  const selectedCreateRole = useWatch({ control: createForm.control, name: 'role' })
  const showClinicianCreateFields = selectedCreateRole === 'DOCTOR' || selectedCreateRole === 'HEAD_DOCTOR'

  const invalidateAdminQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-users-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-ops-summary'] }),
    ])
  }

  const createMutation = useMutation({
    mutationFn: (values: CreateStaffFormValues) =>
      adminUsersApi.createStaff({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        role: values.role,
        initialStatus: values.initialStatus,
        specialty: showClinicianCreateFields ? toNullable(values.specialty) : null,
        qualifications: showClinicianCreateFields ? toNullable(values.qualifications) : null,
        experience: showClinicianCreateFields ? toNullable(values.experience) : null,
        academicTitle: showClinicianCreateFields ? toNullable(values.academicTitle) : null,
        workContact: showClinicianCreateFields ? toNullable(values.workContact) : null,
        reason: toNullable(values.reason),
      }),
    onSuccess: async result => {
      setCreateError(null)
      setCreateOpen(false)
      createForm.reset()
      setIssuedCredential({
        email: result.user.email,
        temporaryPassword: result.temporaryPassword,
        label: `Đã tạo tài khoản ${ROLE_META[result.user.role].label} (${result.user.fullName})`,
      })
      toast('Đã tạo tài khoản nhân sự và ghi nhật ký kiểm toán.')
      await invalidateAdminQueries()
    },
    onError: error => {
      setCreateError(error instanceof ApiError ? error.message : 'Không thể tạo tài khoản nhân sự.')
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ userId, status, reason }: { userId: string; status: UserStatus; reason: string }) =>
      adminUsersApi.updateStatus(userId, { status, reason }),
    onSuccess: async updated => {
      setActionError(null)
      setActionModal(null)
      setActionReason('')
      toast(`Đã chuyển trạng thái ${updated.fullName} sang ${STATUS_META[updated.status].label}.`)
      await invalidateAdminQueries()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể cập nhật trạng thái tài khoản.')
    },
  })

  const roleMutation = useMutation({
    mutationFn: ({
      userId,
      role,
      reason,
      specialty,
      workContact,
    }: {
      userId: string
      role: StaffRole
      reason: string
      specialty?: string | null
      workContact?: string | null
    }) =>
      adminUsersApi.updateRole(userId, {
        role,
        reason,
        specialty,
        workContact,
      }),
    onSuccess: async updated => {
      setActionError(null)
      setActionModal(null)
      setActionReason('')
      toast(`Đã đổi vai trò ${updated.fullName} thành ${ROLE_META[updated.role].label}.`)
      await invalidateAdminQueries()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể đổi vai trò tài khoản.')
    },
  })

  const resetPasswordMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      adminUsersApi.resetPassword(userId, { reason }),
    onSuccess: async result => {
      setActionError(null)
      setActionModal(null)
      setActionReason('')
      setIssuedCredential({
        email: result.email,
        temporaryPassword: result.temporaryPassword,
        label: 'Đã đặt lại mật khẩu và thu hồi toàn bộ phiên đăng nhập cũ',
      })
      toast('Đã đặt lại mật khẩu tài khoản và ghi nhật ký kiểm toán.')
      await invalidateAdminQueries()
    },
    onError: error => {
      setActionError(error instanceof ApiError ? error.message : 'Không thể đặt lại mật khẩu.')
    },
  })

  function openStatusModal(target: AdminUserItem, nextStatus: UserStatus) {
    setActionError(null)
    setActionReason('')
    setActionModal({ type: 'status', target, nextStatus })
  }

  function openRoleModal(target: AdminUserItem) {
    setActionError(null)
    setActionReason('')
    const suggested: StaffRole =
      target.role === 'DOCTOR' ? 'HEAD_DOCTOR' : target.role === 'HEAD_DOCTOR' ? 'DOCTOR' : 'DOCTOR'
    setNextRole(suggested)
    setRoleSpecialty(target.clinician?.specialty ?? '')
    setRoleWorkContact(target.clinician?.workContact ?? '')
    setActionModal({ type: 'role', target })
  }

  function openResetModal(target: AdminUserItem) {
    setActionError(null)
    setActionReason('')
    setActionModal({ type: 'reset-password', target })
  }

  function submitActionModal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actionModal) return
    const trimmedReason = actionReason.trim()
    if (trimmedReason.length < 3) {
      setActionError('Bắt buộc nhập lý do tối thiểu 3 ký tự để ghi nhật ký kiểm toán.')
      return
    }
    setActionError(null)
    if (actionModal.type === 'status') {
      statusMutation.mutate({
        userId: actionModal.target.id,
        status: actionModal.nextStatus,
        reason: trimmedReason,
      })
    } else if (actionModal.type === 'role') {
      roleMutation.mutate({
        userId: actionModal.target.id,
        role: nextRole,
        reason: trimmedReason,
        specialty: nextRole !== 'ADMIN' ? toNullable(roleSpecialty) : null,
        workContact: nextRole !== 'ADMIN' ? toNullable(roleWorkContact) : null,
      })
    } else {
      resetPasswordMutation.mutate({
        userId: actionModal.target.id,
        reason: trimmedReason,
      })
    }
  }

  async function copyTempPassword() {
    if (!issuedCredential) return
    try {
      await navigator.clipboard.writeText(issuedCredential.temporaryPassword)
      toast('Đã sao chép mật khẩu tạm vào bộ nhớ tạm.')
    } catch {
      toast('Không thể sao chép tự động; vui lòng sao chép thủ công.')
    }
  }

  if (usersQuery.isPending) return <LoadingState />

  if (usersQuery.isError) {
    if (usersQuery.error instanceof ApiError && usersQuery.error.response.status === 403) {
      return <ForbiddenState home="/admin" />
    }
    const message =
      usersQuery.error instanceof ApiError
        ? usersQuery.error.message
        : 'Chưa tải được danh sách tài khoản hệ thống.'
    return <ErrorState message={message} onRetry={() => void usersQuery.refetch()} />
  }

  const pageData = usersQuery.data
  const summary = summaryQuery.data
  const actionPending =
    statusMutation.isPending || roleMutation.isPending || resetPasswordMutation.isPending

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Quản lý tài khoản</h1>
        </div>

        <Button
          type="button"
          onClick={() => {
            setCreateError(null)
            setCreateOpen(true)
          }}
        >
          <UserPlus size={16} aria-hidden="true" />
          <span>Tạo tài khoản nhân sự</span>
        </Button>
      </section>

      {/* One-time temporary password banner */}
      {issuedCredential && (
        <section
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#b7dfce] bg-[#e6f4ee] px-5 py-4 text-sm text-[#14533c]"
        >
          <div className="space-y-1">
            <p className="flex items-center gap-2 font-bold">
              <CheckCircle2 size={18} aria-hidden="true" />
              {issuedCredential.label}
            </p>
            <p>
              Email: <strong>{issuedCredential.email}</strong> · Mật khẩu tạm (chỉ hiển thị một lần):{' '}
              <code
                data-testid="temp-password-value"
                className="rounded-lg bg-paper px-2.5 py-1 font-mono text-sm font-bold text-ink"
              >
                {issuedCredential.temporaryPassword}
              </code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => void copyTempPassword()}>
              <Copy size={15} aria-hidden="true" />
              <span>Sao chép</span>
            </Button>
            <Button type="button" variant="ghost" onClick={() => setIssuedCredential(null)}>
              Ẩn thông báo
            </Button>
          </div>
        </section>
      )}

      {/* Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold text-quiet">Tổng tài khoản</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{summary.totalUsers}</p>
            <p className="mt-1 text-xs text-pine">
              {summary.activeUsers} đang hoạt động
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold text-quiet">Nhân sự y tế</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">
              {summary.headDoctorCount + summary.doctorCount}
            </p>
            <p className="mt-1 text-xs text-quiet">
              {summary.headDoctorCount} Trưởng khoa · {summary.doctorCount} Bác sĩ
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold text-quiet">Chờ duyệt / Xác minh</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{summary.pendingApprovalUsers}</p>
            <p className="mt-1 text-xs text-quiet">Tài khoản chưa kích hoạt</p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold text-quiet">Đang khóa / Tạm ngưng</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{summary.lockedOrSuspendedUsers}</p>
            <p className="mt-1 text-xs text-quiet">
              {summary.activeAdminCount} Admin đang hoạt động
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <section className="rounded-2xl border border-line bg-paper p-4 shadow-2xs">
        <form
          noValidate
          className="grid gap-3 md:grid-cols-12"
          onSubmit={event => {
            event.preventDefault()
            applySearchNow(searchInput)
          }}
        >
          <div className="form-field md:col-span-5">
            <label htmlFor="admin-user-search">Tìm kiếm tài khoản</label>
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-quiet"
                aria-hidden="true"
              />
              <input
                id="admin-user-search"
                type="search"
                value={searchInput}
                onChange={event => scheduleSearch(event.target.value)}
                placeholder="Tên (không cần dấu), email, SĐT, BN-4…"
                className="pr-9 pl-10"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => applySearchNow('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-quiet transition-colors hover:bg-cream-soft hover:text-ink"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="form-field md:col-span-3">
            <label htmlFor="admin-user-role-filter">Vai trò</label>
            <select
              id="admin-user-role-filter"
              value={roleFilter}
              onChange={event => {
                setRoleFilter(event.target.value as Role | '')
                setPage(0)
              }}
              className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
            >
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">Quản trị viên</option>
              <option value="HEAD_DOCTOR">Trưởng khoa</option>
              <option value="DOCTOR">Bác sĩ điều trị</option>
              <option value="PATIENT">Bệnh nhân</option>
            </select>
          </div>

          <div className="form-field md:col-span-2">
            <label htmlFor="admin-user-status-filter">Trạng thái</label>
            <select
              id="admin-user-status-filter"
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value as UserStatus | '')
                setPage(0)
              }}
              className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
            >
              <option value="">Tất cả</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="PENDING_APPROVAL">Chờ duyệt</option>
              <option value="SUSPENDED">Tạm ngưng</option>
              <option value="LOCKED">Đang khóa</option>
              <option value="CLOSED">Đã đóng</option>
            </select>
          </div>

          <div className="flex items-end gap-2 md:col-span-2">
            <Button type="submit" className="w-full">
              Lọc
            </Button>
            {(searchTerm || roleFilter || statusFilter) && (
              <Button
                type="button"
                variant="outline"
                aria-label="Đặt lại bộ lọc"
                onClick={() => {
                  applySearchNow('')
                  setRoleFilter('')
                  setStatusFilter('')
                }}
              >
                <RefreshCw size={15} aria-hidden="true" />
              </Button>
            )}
          </div>
        </form>
      </section>

      {/* Users Table */}
      <section className="overflow-hidden rounded-3xl border border-line bg-paper shadow-xs">
        {pageData.items.length === 0 ? (
          <div className="p-6">
            <EmptyState message="Không tìm thấy tài khoản nào khớp bộ lọc hiện tại." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-cream-soft text-xs font-bold tracking-wide text-quiet uppercase">
                  <th className="px-5 py-3.5">Người dùng</th>
                  <th className="px-4 py-3.5">Vai trò &amp; Hồ sơ</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5">Đăng nhập gần nhất</th>
                  <th className="px-5 py-3.5 text-right">Thao tác quản trị</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageData.items.map(item => {
                  const isSelf = currentUser?.userId === item.id
                  const isLastActiveAdmin =
                    item.role === 'ADMIN' &&
                    item.status === 'ACTIVE' &&
                    (summary?.activeAdminCount ?? 2) <= 1
                  const roleMeta = ROLE_META[item.role]
                  const statusMeta = STATUS_META[item.status]
                  const canActivate = item.status !== 'ACTIVE'
                  const canLockOrSuspend = item.status === 'ACTIVE' || item.status === 'PENDING_APPROVAL'
                  const canChangeRole = item.role !== 'PATIENT' && !isSelf && !isLastActiveAdmin

                  return (
                    <tr key={item.id} className="transition-colors hover:bg-cream/40">
                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-ink">{item.fullName}</span>
                          {isSelf && <StatusBadge label="Tài khoản hiện tại" tone="info" />}
                          {item.formattedPatientCode && (
                            <span className="rounded-md bg-cream-soft px-2 py-0.5 font-mono text-xs font-bold text-pine">
                              {item.formattedPatientCode}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-quiet">{item.email}</p>
                        <p className="text-xs text-quiet">{item.phone}</p>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <StatusBadge label={roleMeta.label} tone={roleMeta.tone} />
                        {item.clinician && (
                          <div className="mt-1.5 space-y-0.5 text-xs text-quiet">
                            <p>{item.clinician.specialty ?? 'Chưa cập nhật chuyên khoa'}</p>
                            <p className="font-semibold text-pine">
                              Tải hiện tại: {item.clinician.activeTrackingCases}/{DOCTOR_CASE_LIMIT} ca
                            </p>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-quiet">
                          <span>{item.emailVerified ? 'Email ✓' : 'Email chưa XM'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.phoneVerified ? 'SĐT ✓' : 'SĐT chưa XM'}</span>
                        </div>
                        {item.failedLoginCount > 0 && (
                          <p className="mt-1 text-xs font-medium text-destructive">
                            Sai mật khẩu: {item.failedLoginCount} lần
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top text-xs text-quiet">
                        <p>{formatVietnamDateTime(item.lastLoginAt)}</p>
                        <p className="mt-1">Tạo: {formatVietnamDateTime(item.createdAt)}</p>
                      </td>

                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-wrap justify-end gap-2">
                          {canActivate && (
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-9 px-3 py-1.5 text-xs"
                              onClick={() => openStatusModal(item, 'ACTIVE')}
                            >
                              <Unlock size={14} aria-hidden="true" />
                              <span>{item.status === 'PENDING_APPROVAL' ? 'Duyệt / Kích hoạt' : 'Mở khóa'}</span>
                            </Button>
                          )}

                          {canLockOrSuspend && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isSelf || isLastActiveAdmin}
                              title={
                                isSelf
                                  ? 'Không thể tự khóa tài khoản của chính mình'
                                  : isLastActiveAdmin
                                    ? 'Không thể khóa Quản trị viên đang hoạt động cuối cùng'
                                    : undefined
                              }
                              className="min-h-9 px-3 py-1.5 text-xs"
                              onClick={() => openStatusModal(item, 'LOCKED')}
                            >
                              <Lock size={14} aria-hidden="true" />
                              <span>Khóa</span>
                            </Button>
                          )}

                          {item.role !== 'PATIENT' && (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={!canChangeRole}
                              title={
                                isSelf
                                  ? 'Không thể tự đổi vai trò của chính mình'
                                  : isLastActiveAdmin
                                    ? 'Không thể hạ vai trò Quản trị viên cuối cùng'
                                    : undefined
                              }
                              className="min-h-9 px-3 py-1.5 text-xs"
                              onClick={() => openRoleModal(item)}
                            >
                              <UserCog size={14} aria-hidden="true" />
                              <span>Đổi vai trò</span>
                            </Button>
                          )}

                          {!isSelf && (
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-9 px-3 py-1.5 text-xs"
                              onClick={() => openResetModal(item)}
                            >
                              <KeyRound size={14} aria-hidden="true" />
                              <span>Đặt lại MK</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pageData.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-cream-soft/60 px-5 py-3.5 text-sm">
            <p className="text-quiet">
              Hiển thị trang <strong>{pageData.page + 1}</strong> / <strong>{pageData.totalPages}</strong> (tổng{' '}
              <strong>{pageData.totalItems}</strong> tài khoản)
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={pageData.page <= 0}
                className="min-h-9 px-3.5 py-1.5 text-xs"
                onClick={() => setPage(prev => Math.max(0, prev - 1))}
              >
                Trang trước
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pageData.page + 1 >= pageData.totalPages}
                className="min-h-9 px-3.5 py-1.5 text-xs"
                onClick={() => setPage(prev => prev + 1)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Modal 1: Create Staff Account */}
      <ModalShell
        open={createOpen}
        titleId={createTitleId}
        title="Tạo tài khoản nhân sự mới"
        description="Hệ thống sẽ sinh mật khẩu tạm an toàn và tự tạo hồ sơ clinician nếu vai trò là Bác sĩ hoặc Trưởng khoa."
        onClose={() => setCreateOpen(false)}
      >
        {createError && (
          <div role="alert" className="form-error mb-4">
            {createError}
          </div>
        )}

        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={createForm.handleSubmit(values => createMutation.mutate(values))}
        >
          <div className="form-field sm:col-span-2">
            <label htmlFor="staff-fullname">Họ và tên</label>
            <input
              id="staff-fullname"
              type="text"
              placeholder="VD: BS. Nguyễn Minh Quân"
              aria-invalid={Boolean(createForm.formState.errors.fullName)}
              {...createForm.register('fullName')}
            />
            {createForm.formState.errors.fullName && (
              <p className="field-error">{createForm.formState.errors.fullName.message}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="staff-email">Email công việc</label>
            <input
              id="staff-email"
              type="email"
              placeholder="bacsi@nhom12.local"
              aria-invalid={Boolean(createForm.formState.errors.email)}
              {...createForm.register('email')}
            />
            {createForm.formState.errors.email && (
              <p className="field-error">{createForm.formState.errors.email.message}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="staff-phone">Số điện thoại (E.164)</label>
            <input
              id="staff-phone"
              type="tel"
              placeholder="+84901234567"
              aria-invalid={Boolean(createForm.formState.errors.phone)}
              {...createForm.register('phone')}
            />
            {createForm.formState.errors.phone && (
              <p className="field-error">{createForm.formState.errors.phone.message}</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="staff-role">Vai trò nhân sự</label>
            <select
              id="staff-role"
              className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
              {...createForm.register('role')}
            >
              <option value="DOCTOR">Bác sĩ điều trị</option>
              <option value="HEAD_DOCTOR">Trưởng khoa</option>
              <option value="ADMIN">Quản trị viên</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="staff-status">Trạng thái khởi tạo</label>
            <select
              id="staff-status"
              className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
              {...createForm.register('initialStatus')}
            >
              <option value="ACTIVE">Kích hoạt ngay</option>
              <option value="PENDING_APPROVAL">Chờ duyệt</option>
            </select>
          </div>

          {showClinicianCreateFields && (
            <>
              <div className="form-field">
                <label htmlFor="staff-specialty">Chuyên khoa</label>
                <input
                  id="staff-specialty"
                  type="text"
                  placeholder="VD: Dinh dưỡng lâm sàng"
                  {...createForm.register('specialty')}
                />
              </div>

              <div className="form-field">
                <label htmlFor="staff-academic">Chức danh</label>
                <input
                  id="staff-academic"
                  type="text"
                  placeholder="VD: Bác sĩ điều trị"
                  {...createForm.register('academicTitle')}
                />
              </div>

              <div className="form-field">
                <label htmlFor="staff-qualifications">Bằng cấp / Chứng chỉ</label>
                <input
                  id="staff-qualifications"
                  type="text"
                  placeholder="VD: Bác sĩ Chuyên khoa I"
                  {...createForm.register('qualifications')}
                />
              </div>

              <div className="form-field">
                <label htmlFor="staff-work-contact">Số máy bàn / Liên hệ khoa</label>
                <input
                  id="staff-work-contact"
                  type="text"
                  placeholder="VD: 028-3800-1010"
                  {...createForm.register('workContact')}
                />
              </div>
            </>
          )}

          <div className="form-field sm:col-span-2">
            <label htmlFor="staff-reason">Ghi chú kiểm toán (tùy chọn)</label>
            <input
              id="staff-reason"
              type="text"
              placeholder="VD: Cấp tài khoản theo quyết định tuyển dụng tháng 12"
              {...createForm.register('reason')}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy bỏ
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Đang tạo…' : 'Xác nhận tạo tài khoản'}
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Modal 2: Status / Role / Reset Password Confirmation with Mandatory Reason */}
      <ModalShell
        open={actionModal !== null}
        titleId={actionTitleId}
        title={
          actionModal?.type === 'status'
            ? `Cập nhật trạng thái: ${actionModal.target.fullName}`
            : actionModal?.type === 'role'
              ? `Đổi vai trò: ${actionModal.target.fullName}`
              : actionModal?.type === 'reset-password'
                ? `Đặt lại mật khẩu: ${actionModal.target.fullName}`
                : ''
        }
        description={
          actionModal?.type === 'status'
            ? 'Thao tác khóa/tạm ngưng sẽ thu hồi ngay toàn bộ phiên đăng nhập đang hoạt động và ghi Audit Log.'
            : actionModal?.type === 'role'
              ? 'Đổi vai trò giữa Bác sĩ và Trưởng khoa sẽ tự động đồng bộ cascade sang bảng clinician trong cùng transaction.'
              : 'Hệ thống sẽ sinh mật khẩu tạm mới, mở khóa đếm sai mật khẩu và thu hồi toàn bộ phiên đăng nhập cũ.'
        }
        onClose={() => setActionModal(null)}
      >
        {actionModal && (
          <form noValidate className="grid gap-4" onSubmit={submitActionModal}>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-cream-soft px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-ink">{actionModal.target.email}</p>
                <p className="text-quiet">
                  Hiện tại: {ROLE_META[actionModal.target.role].label} · {STATUS_META[actionModal.target.status].label}
                </p>
              </div>
              {actionModal.type === 'status' && (
                <StatusBadge
                  label={`Chuyển sang: ${STATUS_META[actionModal.nextStatus].label}`}
                  tone={STATUS_META[actionModal.nextStatus].tone}
                />
              )}
            </div>

            {actionError && (
              <div role="alert" className="form-error">
                {actionError}
              </div>
            )}

            {actionModal.type === 'status' && (
              <div className="form-field">
                <label htmlFor="modal-next-status">Trạng thái mục tiêu</label>
                <select
                  id="modal-next-status"
                  value={actionModal.nextStatus}
                  onChange={event =>
                    setActionModal({
                      ...actionModal,
                      nextStatus: event.target.value as UserStatus,
                    })
                  }
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                >
                  <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                  <option value="SUSPENDED">Tạm ngưng (SUSPENDED)</option>
                  <option value="LOCKED">Khóa tài khoản (LOCKED)</option>
                  <option value="CLOSED">Đóng tài khoản (CLOSED)</option>
                </select>
              </div>
            )}

            {actionModal.type === 'role' && (
              <>
                <div className="form-field">
                  <label htmlFor="modal-next-role">Vai trò mới</label>
                  <select
                    id="modal-next-role"
                    value={nextRole}
                    onChange={event => setNextRole(event.target.value as StaffRole)}
                    className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                  >
                    <option value="DOCTOR">Bác sĩ điều trị</option>
                    <option value="HEAD_DOCTOR">Trưởng khoa</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>

                {nextRole !== 'ADMIN' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="form-field">
                      <label htmlFor="modal-role-specialty">Chuyên khoa (tùy chọn)</label>
                      <input
                        id="modal-role-specialty"
                        type="text"
                        value={roleSpecialty}
                        onChange={event => setRoleSpecialty(event.target.value)}
                        placeholder="Giữ nguyên nếu để trống"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="modal-role-contact">Liên hệ công việc (tùy chọn)</label>
                      <input
                        id="modal-role-contact"
                        type="text"
                        value={roleWorkContact}
                        onChange={event => setRoleWorkContact(event.target.value)}
                        placeholder="Giữ nguyên nếu để trống"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="form-field">
              <label htmlFor="modal-audit-reason">
                Lý do thực hiện (bắt buộc ghi Audit Log)
              </label>
              <textarea
                id="modal-audit-reason"
                rows={3}
                value={actionReason}
                onChange={event => setActionReason(event.target.value)}
                placeholder="VD: Bổ nhiệm Trưởng khoa theo quyết định nội bộ số 12/2026"
                className="w-full rounded-xl border border-input bg-cream px-4 py-3 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
              />
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-cream-soft px-3.5 py-2.5 text-xs text-quiet">
              {actionModal.type === 'status' && actionModal.nextStatus !== 'ACTIVE' ? (
                <ShieldAlert size={16} className="mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
              ) : (
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-pine" aria-hidden="true" />
              )}
              <span>
                Mọi thay đổi tài khoản đều được lưu dấu vết kèm mã người thực hiện, thời điểm UTC và lý do kiểm toán.
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <Button type="button" variant="outline" onClick={() => setActionModal(null)}>
                Quay lại
              </Button>
              <Button
                type="submit"
                variant={
                  actionModal.type === 'status' && actionModal.nextStatus !== 'ACTIVE'
                    ? 'danger'
                    : 'primary'
                }
                disabled={actionPending}
              >
                {actionPending ? 'Đang xử lý…' : 'Xác nhận thực hiện'}
              </Button>
            </div>
          </form>
        )}
      </ModalShell>
    </div>
  )
}
