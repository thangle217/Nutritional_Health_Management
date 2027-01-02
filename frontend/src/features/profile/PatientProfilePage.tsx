import { HealthIllustration } from '@/components/shared/HealthIllustration'
import { Activity, useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ClipboardList,
  KeyRound,
  PhoneCall,
  Save,
  Scale,
  ShieldAlert,
  UserRound,
} from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { password } from '@/features/auth/forms'
import {
  ACTIVITY_OPTIONS,
  bmiClassification,
  calculateBmi,
  formatVietnamDate,
  getMyOnboarding,
  SEX_OPTIONS,
} from '@/features/onboarding/api'
import { ApiError, authSession, refreshSession } from '@/services/apiClient'
import { MedicationsSection } from '@/features/declarations/MedicationsSection'
import { changePassword, getMyProfile, updateMyProfile } from './api'

type ProfileTab = 'basic' | 'declarations'

const optionalPositive = (max: number, zeroMsg: string, maxMsg: string) =>
  z.string().trim().superRefine((val, ctx) => {
    if (!val) return
    const num = Number(val)
    if (!Number.isFinite(num) || num <= 0) {
      ctx.addIssue({ code: 'custom', message: zeroMsg })
    } else if (num > max) {
      ctx.addIssue({ code: 'custom', message: maxMsg })
    }
  })

const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Họ tên không được để trống.').max(120, 'Họ tên tối đa 120 ký tự.'),
  dateOfBirth: z.string().optional(),
  sex: z.string().optional(),
  address: z.string().max(255, 'Địa chỉ tối đa 255 ký tự.').optional(),
  baselineHeightCm: optionalPositive(300, 'Chiều cao phải lớn hơn 0 cm.', 'Chiều cao không được vượt quá 300 cm.'),
  baselineWeightKg: optionalPositive(500, 'Cân nặng phải lớn hơn 0 kg.', 'Cân nặng không được vượt quá 500 kg.'),
  activityLevel: z.string().optional(),
  goals: z.string().max(1000, 'Mục tiêu tối đa 1000 ký tự.').optional(),
  medicalHistory: z.string().max(2000, 'Tiền sử tối đa 2000 ký tự.').optional(),
})

type ProfileFormValues = z.infer<typeof profileSchema>

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại.').max(72),
    newPassword: password,
    confirmPassword: z.string().min(1, 'Xác nhận mật khẩu mới.'),
  })
  .refine(values => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  })

type PasswordFormValues = z.infer<typeof passwordSchema>

const declarationStatusMeta: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' }> = {
  PENDING: { label: 'Chờ bác sĩ duyệt', tone: 'warning' },
  NEEDS_INFORMATION: { label: 'Cần bổ sung', tone: 'info' },
  CONFIRMED: { label: 'Bác sĩ đã xác nhận', tone: 'success' },
  DECLINED: { label: 'Từ chối', tone: 'danger' },
  INACTIVE: { label: 'Ngừng hiệu lực', tone: 'muted' },
}

function toNullable(value?: string): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  return Number.isFinite(num) && num > 0 ? num : null
}

export function PatientProfilePage() {
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<ProfileTab>('basic')
  const [visitedDeclarations, setVisitedDeclarations] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const profileQuery = useQuery({
    queryKey: ['my-profile'],
    queryFn: getMyProfile,
  })

  const onboardingQuery = useQuery({
    queryKey: ['my-onboarding'],
    queryFn: getMyOnboarding,
    enabled: activeTab === 'declarations',
  })

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: '',
      dateOfBirth: '',
      sex: '',
      address: '',
      baselineHeightCm: '',
      baselineWeightKg: '',
      activityLevel: '',
      goals: '',
      medicalHistory: '',
    },
  })

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  const [watchedHeight = '', watchedWeight = ''] = useWatch({
    control: profileForm.control,
    name: ['baselineHeightCm', 'baselineWeightKg'],
  })

  const profile = profileQuery.data
  useEffect(() => {
    if (!profile || profileForm.formState.isDirty) return
    profileForm.reset({
      fullName: profile.fullName ?? '',
      dateOfBirth: profile.dateOfBirth ?? '',
      sex: profile.sex ?? '',
      address: profile.address ?? '',
      baselineHeightCm: profile.baselineHeightCm != null ? String(profile.baselineHeightCm) : '',
      baselineWeightKg: profile.baselineWeightKg != null ? String(profile.baselineWeightKg) : '',
      activityLevel: profile.activityLevel ?? '',
      goals: profile.goals ?? '',
      medicalHistory: profile.medicalHistory ?? '',
    })
  }, [profile, profileForm])

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      updateMyProfile({
        fullName: values.fullName.trim(),
        dateOfBirth: toNullable(values.dateOfBirth),
        sex: toNullable(values.sex),
        address: toNullable(values.address),
        baselineHeightCm: toNumberOrNull(values.baselineHeightCm),
        baselineWeightKg: toNumberOrNull(values.baselineWeightKg),
        activityLevel: toNullable(values.activityLevel),
        goals: toNullable(values.goals),
        medicalHistory: toNullable(values.medicalHistory),
      }),
    onSuccess: async updated => {
      setProfileError(null)
      profileForm.reset({
        fullName: updated.fullName ?? '',
        dateOfBirth: updated.dateOfBirth ?? '',
        sex: updated.sex ?? '',
        address: updated.address ?? '',
        baselineHeightCm: updated.baselineHeightCm != null ? String(updated.baselineHeightCm) : '',
        baselineWeightKg: updated.baselineWeightKg != null ? String(updated.baselineWeightKg) : '',
        activityLevel: updated.activityLevel ?? '',
        goals: updated.goals ?? '',
        medicalHistory: updated.medicalHistory ?? '',
      })
      queryClient.setQueryData(['my-profile'], updated)
      await queryClient.invalidateQueries({ queryKey: ['my-onboarding'] })
      try {
        await refreshSession()
      } catch {
        // Ignore refresh failures in isolated test environments.
      }
      toast('Đã lưu thông tin hồ sơ cá nhân.')
    },
    onError: error => {
      setProfileError(error instanceof ApiError ? error.message : 'Không thể lưu thông tin hồ sơ.')
    },
  })

  const passwordMutation = useMutation({
    mutationFn: (values: PasswordFormValues) =>
      changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: () => {
      setPasswordError(null)
      passwordForm.reset()
      authSession.set(null)
      toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.')
      navigate('/login', { replace: true })
    },
    onError: error => {
      setPasswordError(error instanceof ApiError ? error.message : 'Không thể đổi mật khẩu.')
    },
  })

  if (profileQuery.isLoading) return <LoadingState />

  if (profileQuery.isError) {
    if (profileQuery.error instanceof ApiError && profileQuery.error.response.status === 403) {
      return <ForbiddenState home="/patient" />
    }
    const msg =
      profileQuery.error instanceof ApiError
        ? profileQuery.error.message
        : 'Không tải được hồ sơ cá nhân.'
    return <ErrorState message={msg} onRetry={() => void profileQuery.refetch()} />
  }

  const current = profileQuery.data!
  const liveBmi = calculateBmi(toNumberOrNull(watchedHeight), toNumberOrNull(watchedWeight)) ?? current.baselineBmi
  const bmiMeta = bmiClassification(liveBmi)

  return (
    <div className="space-y-5">
      <header className="border-b border-line pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="health-page-title text-2xl font-extrabold text-ink"><HealthIllustration kind="profile" /> Hồ sơ cá nhân</h1>
            <p className="font-semibold text-ink">{current.fullName}</p>
            <p className="text-sm text-quiet">
              Mã bệnh nhân <strong className="text-ink">{current.formattedPatientCode ?? '—'}</strong>
              {' · Tham gia ngày '}
              <strong className="text-ink">{formatVietnamDate(current.joinedOn)}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={current.emailVerified ? 'Email đã xác minh' : 'Email chưa xác minh'}
              tone={current.emailVerified ? 'success' : 'warning'}
            />
            <StatusBadge
              label={current.phoneVerified ? 'Điện thoại đã xác minh' : 'Điện thoại chưa xác minh'}
              tone={current.phoneVerified ? 'success' : 'warning'}
            />
            <Button asChild variant="outline">
              <Link to="/onboarding">Bảng hỏi ban đầu</Link>
            </Button>
          </div>
        </div>
      </header>

      {!current.phoneVerified && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#fcd34d] bg-[#fef3c7] px-5 py-4 text-sm text-[#92400e]"
        >
          <div className="flex items-start gap-3">
            <PhoneCall size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Số điện thoại ({current.phone}) chưa được xác minh</p>
              <p className="mt-0.5">
                Xác minh để nộp hồ sơ tiếp nhận và đặt lịch khám.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" className="min-h-9 px-4 py-1.5 text-xs">
              <Link to="/verify-phone?next=%2Fpatient%2Fprofile">Xác minh số điện thoại</Link>
          </Button>
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Phân mục hồ sơ cá nhân"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-paper p-1"
        onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const next = event.key === 'Home' || (event.key !== 'End' && activeTab === 'declarations') ? 'basic' : 'declarations'
          if (next === 'declarations') setVisitedDeclarations(true)
          setActiveTab(next)
          event.currentTarget.querySelector<HTMLButtonElement>(`#profile-tab-${next}`)?.focus()
        }}
      >
        <button
          type="button"
          role="tab"
          id="profile-tab-basic"
          aria-controls="profile-panel-basic"
          tabIndex={activeTab === 'basic' ? 0 : -1}
          aria-selected={activeTab === 'basic'}
          onClick={() => setActiveTab('basic')}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
            activeTab === 'basic' ? 'bg-pine text-paper' : 'text-ink hover:bg-cream'
          }`}
        >
          <UserRound size={16} aria-hidden="true" />
          <span>Thông tin cá nhân</span>
        </button>
        <button
          type="button"
          role="tab"
          id="profile-tab-declarations"
          aria-controls="profile-panel-declarations"
          tabIndex={activeTab === 'declarations' ? 0 : -1}
          aria-selected={activeTab === 'declarations'}
          onClick={() => {
            setVisitedDeclarations(true)
            setActiveTab('declarations')
          }}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
            activeTab === 'declarations' ? 'bg-pine text-paper' : 'text-ink hover:bg-cream'
          }`}
        >
          <ClipboardList size={16} aria-hidden="true" />
          <span>Bệnh lý &amp; Dị ứng</span>
        </button>
      </div>

      <Activity mode={activeTab === 'basic' ? 'visible' : 'hidden'}>
        <div role="tabpanel" id="profile-panel-basic" aria-labelledby="profile-tab-basic" className="grid gap-5 lg:grid-cols-12">
          {/* Basic Profile Form */}
          <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8 lg:col-span-8">
            <h2 className="text-lg font-bold text-ink">Thông tin cá nhân</h2>

            {profileError && (
              <div role="alert" className="form-error mt-4">
                {profileError}
              </div>
            )}

            <form
              noValidate
              className="mt-5 grid gap-4 sm:grid-cols-2"
              onSubmit={profileForm.handleSubmit(values => updateMutation.mutate(values))}
            >
              <div className="form-field">
                <label htmlFor="profile-email">Email tài khoản</label>
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  value={current.email}
                  className="cursor-not-allowed opacity-75"
                />
              </div>

              <div className="form-field">
                <label htmlFor="profile-phone">Số điện thoại</label>
                <input
                  id="profile-phone"
                  type="tel"
                  readOnly
                  value={current.phone}
                  className="cursor-not-allowed opacity-75"
                />
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="profile-fullname">Họ và tên</label>
                <input
                  id="profile-fullname"
                  type="text"
                  aria-invalid={Boolean(profileForm.formState.errors.fullName)}
                  {...profileForm.register('fullName')}
                />
                {profileForm.formState.errors.fullName && (
                  <p className="field-error">{profileForm.formState.errors.fullName.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="profile-dob">Ngày sinh</label>
                <input
                  id="profile-dob"
                  type="date"
                  aria-invalid={Boolean(profileForm.formState.errors.dateOfBirth)}
                  {...profileForm.register('dateOfBirth')}
                />
              </div>

              <div className="form-field">
                <label htmlFor="profile-sex">Giới tính</label>
                <select
                  id="profile-sex"
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                  {...profileForm.register('sex')}
                >
                  <option value="">-- Chọn giới tính --</option>
                  {SEX_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="profile-address">Địa chỉ</label>
                <input
                  id="profile-address"
                  type="text"
                  placeholder="Nhập địa chỉ hiện tại…"
                  aria-invalid={Boolean(profileForm.formState.errors.address)}
                  {...profileForm.register('address')}
                />
                {profileForm.formState.errors.address && (
                  <p className="field-error">{profileForm.formState.errors.address.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="profile-height">Chiều cao nền (cm)</label>
                <input
                  id="profile-height"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  aria-invalid={Boolean(profileForm.formState.errors.baselineHeightCm)}
                  {...profileForm.register('baselineHeightCm')}
                />
                {profileForm.formState.errors.baselineHeightCm && (
                  <p className="field-error">{profileForm.formState.errors.baselineHeightCm.message}</p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="profile-weight">Cân nặng nền (kg)</label>
                <input
                  id="profile-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  aria-invalid={Boolean(profileForm.formState.errors.baselineWeightKg)}
                  {...profileForm.register('baselineWeightKg')}
                />
                {profileForm.formState.errors.baselineWeightKg && (
                  <p className="field-error">{profileForm.formState.errors.baselineWeightKg.message}</p>
                )}
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="profile-activity">Mức độ vận động</label>
                <select
                  id="profile-activity"
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                  {...profileForm.register('activityLevel')}
                >
                  <option value="">-- Chọn mức vận động --</option>
                  {ACTIVITY_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="profile-goals">Mục tiêu dinh dưỡng</label>
                <textarea
                  id="profile-goals"
                  rows={3}
                  className="w-full rounded-xl border border-input bg-cream px-4 py-3 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                  {...profileForm.register('goals')}
                />
                {profileForm.formState.errors.goals && (
                  <p className="field-error">{profileForm.formState.errors.goals.message}</p>
                )}
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="profile-history">Tiền sử sức khỏe tổng quát</label>
                <textarea
                  id="profile-history"
                  rows={2}
                  className="w-full rounded-xl border border-input bg-cream px-4 py-3 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                  {...profileForm.register('medicalHistory')}
                />
                {profileForm.formState.errors.medicalHistory && (
                  <p className="field-error">{profileForm.formState.errors.medicalHistory.message}</p>
                )}
              </div>

              <div className="flex justify-end pt-2 sm:col-span-2">
                <Button type="submit" disabled={updateMutation.isPending}>
                  <Save size={16} aria-hidden="true" />
                  <span>{updateMutation.isPending ? 'Đang lưu…' : 'Lưu thông tin hồ sơ'}</span>
                </Button>
              </div>
            </form>
          </section>

          {/* Right Column: BMI Card + Verification + Change Password */}
          <div className="space-y-6 lg:col-span-4">
            <section className="vital-dark-card h-auto gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-mint-glow uppercase">
                  <Scale size={16} aria-hidden="true" />
                  BMI cơ sở
                </span>
                <StatusBadge label={bmiMeta.label} tone={bmiMeta.tone} />
              </div>
              <div className="vital-float-pill text-center">
                <p data-testid="profile-bmi-value" className="text-3xl font-extrabold text-ink">
                  {liveBmi != null ? `${liveBmi.toFixed(2)} kg/m²` : '—'}
                </p>
              </div>
            </section>

            <details className="rounded-xl border border-line bg-paper p-5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold text-ink">
                <KeyRound size={18} className="text-pine" aria-hidden="true" />
                Đổi mật khẩu
              </summary>
              <p className="mt-1 text-sm text-quiet">
                Bạn sẽ cần đăng nhập lại sau khi đổi mật khẩu.
              </p>

              {passwordError && (
                <div role="alert" className="form-error mt-3">
                  {passwordError}
                </div>
              )}

              <form
                noValidate
                className="mt-4 grid gap-3.5"
                onSubmit={passwordForm.handleSubmit(values => passwordMutation.mutate(values))}
              >
                <div className="form-field">
                  <label htmlFor="pw-current">Mật khẩu hiện tại</label>
                  <input
                    id="pw-current"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={Boolean(passwordForm.formState.errors.currentPassword)}
                    {...passwordForm.register('currentPassword')}
                  />
                  {passwordForm.formState.errors.currentPassword && (
                    <p className="field-error">{passwordForm.formState.errors.currentPassword.message}</p>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="pw-new">Mật khẩu mới</label>
                  <input
                    id="pw-new"
                    type="password"
                    autoComplete="new-password"
                    aria-invalid={Boolean(passwordForm.formState.errors.newPassword)}
                    {...passwordForm.register('newPassword')}
                  />
                  {passwordForm.formState.errors.newPassword && (
                    <p className="field-error">{passwordForm.formState.errors.newPassword.message}</p>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="pw-confirm">Xác nhận mật khẩu mới</label>
                  <input
                    id="pw-confirm"
                    type="password"
                    autoComplete="new-password"
                    aria-invalid={Boolean(passwordForm.formState.errors.confirmPassword)}
                    {...passwordForm.register('confirmPassword')}
                  />
                  {passwordForm.formState.errors.confirmPassword && (
                    <p className="field-error">{passwordForm.formState.errors.confirmPassword.message}</p>
                  )}
                </div>

                <Button type="submit" variant="outline" disabled={passwordMutation.isPending}>
                  {passwordMutation.isPending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
                </Button>
              </form>
            </details>
          </div>
        </div>
      </Activity>
      {visitedDeclarations && (
        <Activity mode={activeTab === 'declarations' ? 'visible' : 'hidden'}>
          <section role="tabpanel" id="profile-panel-declarations" aria-labelledby="profile-tab-declarations" className="rounded-xl border border-line bg-paper p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Khai báo Bệnh lý &amp; Dị ứng</h2>
              <p className="mt-1 text-sm text-quiet">
                Bác sĩ phụ trách xác nhận các khai báo của bạn.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to="/patient/declarations">Quản lý khai báo chi tiết</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/onboarding">Bổ sung qua bảng hỏi ban đầu</Link>
              </Button>
            </div>
          </div>

          <div className="mt-5">
            {onboardingQuery.isLoading ? (
              <LoadingState />
            ) : onboardingQuery.isError ? (
              <ErrorState
                message="Không tải được danh sách khai báo bệnh lý và dị ứng."
                onRetry={() => void onboardingQuery.refetch()}
              />
            ) : (onboardingQuery.data?.declarations.length ?? 0) === 0 ? (
              <EmptyState message="Chưa có khai báo bệnh lý hoặc dị ứng nào." />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {onboardingQuery.data!.declarations.map(item => {
                  const status = declarationStatusMeta[item.status] ?? { label: item.status, tone: 'muted' as const }
                  return (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-line bg-cream-soft p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-pine uppercase">
                          <ShieldAlert size={14} aria-hidden="true" />
                          {item.kind === 'ALLERGY' ? 'Dị ứng' : 'Bệnh lý'}
                        </span>
                        <StatusBadge label={status.label} tone={status.tone} />
                      </div>
                      <p className="mt-2 font-bold text-ink">
                        {item.conditionName ?? item.allergenName ?? 'Khai báo mô tả tự do'}
                      </p>
                      {item.patientDescription && (
                        <p className="mt-1 text-xs text-quiet">{item.patientDescription}</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="mt-6">
            <MedicationsSection readOnly />
          </div>
          </section>
        </Activity>
      )}
    </div>
  )
}
