import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, ClipboardCheck, Save, Scale, ShieldCheck, Stethoscope } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import {
  ACTIVITY_OPTIONS,
  bmiClassification,
  calculateBmi,
  formatVietnamDate,
  getMyOnboarding,
  saveMyOnboarding,
  SEX_OPTIONS,
  type OnboardingData,
} from './api'

type ExamBranch = 'EXAMINED_OR_UNSURE' | 'NEVER_EXAMINED' | ''

interface FormState {
  dateOfBirth: string
  sex: string
  address: string
  baselineHeightCm: string
  baselineWeightKg: string
  activityLevel: string
  goals: string
  medicalHistory: string
  conditionsUnknown: boolean
  conditionIds: string[]
  conditionNote: string
  allergiesUnknown: boolean
  allergenIds: string[]
  allergyNote: string
  examBranch: ExamBranch
}

function buildInitialForm(data: OnboardingData): FormState {
  const { profile, declarations } = data
  const existingConditionIds = declarations
    .filter(d => d.kind === 'CONDITION' && d.conditionId)
    .map(d => d.conditionId as string)
  const existingAllergenIds = declarations
    .filter(d => d.kind === 'ALLERGY' && d.allergenId)
    .map(d => d.allergenId as string)

  return {
    dateOfBirth: profile.dateOfBirth ?? '',
    sex: profile.sex ?? '',
    address: profile.address ?? '',
    baselineHeightCm: profile.baselineHeightCm != null ? String(profile.baselineHeightCm) : '',
    baselineWeightKg: profile.baselineWeightKg != null ? String(profile.baselineWeightKg) : '',
    activityLevel: profile.activityLevel ?? '',
    goals: profile.goals ?? '',
    medicalHistory: profile.medicalHistory ?? '',
    conditionsUnknown: false,
    conditionIds: Array.from(new Set(existingConditionIds)),
    conditionNote: '',
    allergiesUnknown: false,
    allergenIds: Array.from(new Set(existingAllergenIds)),
    allergyNote: '',
    examBranch: '',
  }
}

function parsePositiveField(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { value: null, invalid: false }
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { value: null, invalid: true }
  }
  return { value: parsed, invalid: false }
}

function toNullable(raw: string): string | null {
  const trimmed = raw.trim()
  return trimmed ? trimmed : null
}

export function OnboardingPage() {
  const onboardingQuery = useQuery({
    queryKey: ['my-onboarding'],
    queryFn: getMyOnboarding,
  })

  if (onboardingQuery.isLoading) return <LoadingState />

  if (onboardingQuery.isError) {
    if (onboardingQuery.error instanceof ApiError && onboardingQuery.error.response.status === 403) {
      return <ForbiddenState home="/patient" />
    }
    const msg =
      onboardingQuery.error instanceof ApiError
        ? onboardingQuery.error.message
        : 'Không tải được bảng hỏi hồ sơ ban đầu.'
    return <ErrorState message={msg} onRetry={() => void onboardingQuery.refetch()} />
  }

  return <OnboardingForm key={onboardingQuery.data!.profile.patientId} data={onboardingQuery.data!} />
}

function OnboardingForm({ data }: { data: OnboardingData }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<FormState>(() => buildInitialForm(data))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: (payload: { draft: boolean; state: FormState }) => {
      const h = parsePositiveField(payload.state.baselineHeightCm)
      const w = parsePositiveField(payload.state.baselineWeightKg)
      return saveMyOnboarding({
        draft: payload.draft,
        dateOfBirth: toNullable(payload.state.dateOfBirth),
        sex: toNullable(payload.state.sex),
        address: toNullable(payload.state.address),
        baselineHeightCm: h.value,
        baselineWeightKg: w.value,
        activityLevel: toNullable(payload.state.activityLevel),
        goals: toNullable(payload.state.goals),
        medicalHistory: toNullable(payload.state.medicalHistory),
        conditionsUnknown: payload.state.conditionsUnknown,
        conditionIds: payload.state.conditionsUnknown ? [] : payload.state.conditionIds,
        conditionNote: payload.state.conditionsUnknown ? null : toNullable(payload.state.conditionNote),
        allergiesUnknown: payload.state.allergiesUnknown,
        allergenIds: payload.state.allergiesUnknown ? [] : payload.state.allergenIds,
        allergyNote: payload.state.allergiesUnknown ? null : toNullable(payload.state.allergyNote),
      })
    },
    onSuccess: async (saved, variables) => {
      setFormError(null)
      setFieldErrors({})
      queryClient.setQueryData(['my-onboarding'], saved)
      await queryClient.invalidateQueries({ queryKey: ['my-profile'] })

      if (variables.draft) {
        toast('Đã lưu nháp bảng hỏi hồ sơ ban đầu.')
        return
      }

      toast('Đã lưu bảng hỏi hồ sơ ban đầu.')
      const nextTarget =
        variables.state.examBranch === 'NEVER_EXAMINED' ? '/patient/appointments' : '/patient/intake'
      const phoneVerified = saved.profile.phoneVerified || Boolean(user?.phoneVerified)
      if (!phoneVerified) {
        navigate(`/verify-phone?next=${encodeURIComponent(nextTarget)}`, { state: { next: nextTarget } })
      } else {
        navigate(nextTarget)
      }
    },
    onError: error => {
      if (error instanceof ApiError) {
        setFormError(error.message)
        if (error.response.fieldErrors) {
          setFieldErrors(error.response.fieldErrors)
        }
      } else {
        setFormError('Không thể lưu bảng hỏi. Vui lòng thử lại.')
      }
    },
  })

  const { profile, conditions, allergens, declarations } = data
  const heightParsed = parsePositiveField(form.baselineHeightCm)
  const weightParsed = parsePositiveField(form.baselineWeightKg)
  const liveBmi = calculateBmi(heightParsed.value, weightParsed.value)
  const bmiMeta = bmiClassification(liveBmi)

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(prev => ({ ...prev, [key]: value }))
    setFieldErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function toggleSelection(key: 'conditionIds' | 'allergenIds', id: string) {
    setForm(prev => {
      const current = prev[key]
      const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id]
      return { ...prev, [key]: next }
    })
  }

  function validate(draft: boolean): Record<string, string> {
    const errs: Record<string, string> = {}
    if (heightParsed.invalid) {
      errs.baselineHeightCm = 'Chiều cao phải lớn hơn 0 cm.'
    } else if (heightParsed.value != null && heightParsed.value > 300) {
      errs.baselineHeightCm = 'Chiều cao không được vượt quá 300 cm.'
    }

    if (weightParsed.invalid) {
      errs.baselineWeightKg = 'Cân nặng phải lớn hơn 0 kg.'
    } else if (weightParsed.value != null && weightParsed.value > 500) {
      errs.baselineWeightKg = 'Cân nặng không được vượt quá 500 kg.'
    }

    if (!draft) {
      if (!form.dateOfBirth.trim()) errs.dateOfBirth = 'Vui lòng nhập ngày sinh.'
      if (!form.sex.trim()) errs.sex = 'Vui lòng chọn giới tính.'
      if (heightParsed.value == null && !errs.baselineHeightCm) {
        errs.baselineHeightCm = 'Vui lòng nhập chiều cao ban đầu (cm).'
      }
      if (weightParsed.value == null && !errs.baselineWeightKg) {
        errs.baselineWeightKg = 'Vui lòng nhập cân nặng ban đầu (kg).'
      }
      if (!form.activityLevel.trim()) errs.activityLevel = 'Vui lòng chọn mức độ vận động.'
      if (!form.goals.trim()) errs.goals = 'Vui lòng nhập mục tiêu dinh dưỡng cá nhân.'
      if (!form.examBranch) {
        errs.examBranch = 'Vui lòng chọn tình trạng khám trực tiếp tại cơ sở.'
      }
    }
    return errs
  }

  function handleSaveDraft() {
    const errs = validate(true)
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setFormError('Vui lòng kiểm tra các thông số chưa hợp lệ trước khi lưu nháp.')
      return
    }
    setFieldErrors({})
    setFormError(null)
    saveMutation.mutate({ draft: true, state: form })
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const errs = validate(false)
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setFormError('Vui lòng hoàn tất các thông tin cơ bản bắt buộc và lựa chọn tình trạng khám.')
      return
    }
    setFieldErrors({})
    setFormError(null)
    saveMutation.mutate({ draft: false, state: form })
  }

  return (
    <div className="space-y-6 nc-fade-up">
      {/* Header Banner confirming Patient Code and Join Date */}
      <section className="rounded-3xl bg-ink px-6 py-7 text-paper sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-wider text-mint-glow uppercase">
              Bảng hỏi hồ sơ ban đầu (UC-PROF-01 · SCR-PUB-05)
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Hoàn tất hồ sơ dinh dưỡng của bạn
            </h1>
            <p className="max-w-2xl text-sm text-[#d5efe6]">
              Bạn có thể lưu nháp bất cứ lúc nào và quay lại điền tiếp. Nếu chưa chắc chắn về bệnh lý hoặc dị ứng, hãy tích chọn &ldquo;Chưa rõ&rdquo; — bác sĩ sẽ xác minh lâm sàng sau.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm backdrop-blur-xs">
            <div className="flex items-center gap-2 text-xs font-semibold text-mint-glow">
              <ClipboardCheck size={15} aria-hidden="true" />
              <span>Hồ sơ đã kích hoạt</span>
            </div>
            <p className="mt-1 text-base font-extrabold tracking-wide text-paper">
              {profile.formattedPatientCode ?? 'Đang cấp mã'}
            </p>
            <p className="text-xs text-[#d5efe6]">
              Ngày tham gia: <strong className="text-paper">{formatVietnamDate(profile.joinedOn)}</strong>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge label="Email đã xác minh" tone="success" />
              <StatusBadge
                label={profile.phoneVerified ? 'SĐT đã xác minh' : 'Chưa xác minh SĐT'}
                tone={profile.phoneVerified ? 'success' : 'warning'}
              />
            </div>
          </div>
        </div>
      </section>

      {formError && (
        <div role="alert" className="form-error">
          {formError}
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Basic Info + Live BMI Card */}
        <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">1. Thông tin cơ bản &amp; Chỉ số nền</h2>
              <p className="mt-0.5 text-sm text-quiet">
                Dùng làm mốc tham chiếu ban đầu cho bác sĩ xây dựng thực đơn cá nhân.
              </p>
            </div>
            <Link to="/patient" className="text-link text-sm">
              Về trang tổng quan
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
              <div className="form-field">
                <label htmlFor="onboarding-dob">Ngày sinh</label>
                <input
                  id="onboarding-dob"
                  type="date"
                  value={form.dateOfBirth}
                  aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                  onChange={e => updateField('dateOfBirth', e.target.value)}
                />
                {fieldErrors.dateOfBirth && <p className="field-error">{fieldErrors.dateOfBirth}</p>}
              </div>

              <div className="form-field">
                <label htmlFor="onboarding-sex">Giới tính</label>
                <select
                  id="onboarding-sex"
                  value={form.sex}
                  aria-invalid={Boolean(fieldErrors.sex)}
                  onChange={e => updateField('sex', e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                >
                  <option value="">-- Chọn giới tính --</option>
                  {SEX_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.sex && <p className="field-error">{fieldErrors.sex}</p>}
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="onboarding-address">Địa chỉ liên hệ</label>
                <input
                  id="onboarding-address"
                  type="text"
                  placeholder="Ví dụ: Quận 3, TP.HCM"
                  value={form.address}
                  aria-invalid={Boolean(fieldErrors.address)}
                  onChange={e => updateField('address', e.target.value)}
                />
                {fieldErrors.address && <p className="field-error">{fieldErrors.address}</p>}
              </div>

              <div className="form-field">
                <label htmlFor="onboarding-height">Chiều cao ban đầu (cm)</label>
                <input
                  id="onboarding-height"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="Ví dụ: 170"
                  value={form.baselineHeightCm}
                  aria-invalid={Boolean(fieldErrors.baselineHeightCm) || heightParsed.invalid}
                  onChange={e => updateField('baselineHeightCm', e.target.value)}
                />
                {(fieldErrors.baselineHeightCm || (heightParsed.invalid && 'Chiều cao phải lớn hơn 0 cm.')) && (
                  <p className="field-error">
                    {fieldErrors.baselineHeightCm ?? 'Chiều cao phải lớn hơn 0 cm.'}
                  </p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="onboarding-weight">Cân nặng ban đầu (kg)</label>
                <input
                  id="onboarding-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  placeholder="Ví dụ: 74.5"
                  value={form.baselineWeightKg}
                  aria-invalid={Boolean(fieldErrors.baselineWeightKg) || weightParsed.invalid}
                  onChange={e => updateField('baselineWeightKg', e.target.value)}
                />
                {(fieldErrors.baselineWeightKg || (weightParsed.invalid && 'Cân nặng phải lớn hơn 0 kg.')) && (
                  <p className="field-error">
                    {fieldErrors.baselineWeightKg ?? 'Cân nặng phải lớn hơn 0 kg.'}
                  </p>
                )}
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="onboarding-activity">Mức độ vận động hằng ngày</label>
                <select
                  id="onboarding-activity"
                  value={form.activityLevel}
                  aria-invalid={Boolean(fieldErrors.activityLevel)}
                  onChange={e => updateField('activityLevel', e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-input bg-cream px-4 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                >
                  <option value="">-- Chọn mức vận động --</option>
                  {ACTIVITY_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.activityLevel && <p className="field-error">{fieldErrors.activityLevel}</p>}
              </div>

              <div className="form-field sm:col-span-2">
                <label htmlFor="onboarding-goals">Mục tiêu dinh dưỡng cá nhân</label>
                <textarea
                  id="onboarding-goals"
                  rows={3}
                  placeholder="Ví dụ: Kiểm soát đường huyết lúc đói và giảm 4 kg trong 2 tháng…"
                  value={form.goals}
                  aria-invalid={Boolean(fieldErrors.goals)}
                  onChange={e => updateField('goals', e.target.value)}
                  className="w-full rounded-xl border border-input bg-cream px-4 py-3 text-sm font-medium text-ink focus:border-pine focus:bg-paper"
                />
                {fieldErrors.goals && <p className="field-error">{fieldErrors.goals}</p>}
              </div>
            </div>

            {/* Dark Vital BMI Preview Card */}
            <aside className="lg:col-span-4">
              <div className="vital-dark-card h-full justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-mint-glow uppercase">
                    <Scale size={16} aria-hidden="true" />
                    BMI ban đầu (kg/m²)
                  </span>
                  <StatusBadge label={bmiMeta.label} tone={bmiMeta.tone} />
                </div>

                <div className="vital-float-pill text-center">
                  <p className="text-xs font-semibold text-quiet">Chỉ số tự tính tức thì</p>
                  <p
                    data-testid="live-bmi-value"
                    className="mt-1 text-4xl font-extrabold tracking-tight text-ink"
                  >
                    {liveBmi != null ? liveBmi.toFixed(2) : '—'}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-pine">kg/m²</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="vital-sub-tile">
                    <p className="text-[#a7dfce]">Chiều cao</p>
                    <p className="mt-0.5 text-sm font-bold text-paper">
                      {heightParsed.value != null ? `${heightParsed.value} cm` : '—'}
                    </p>
                  </div>
                  <div className="vital-sub-tile">
                    <p className="text-[#a7dfce]">Cân nặng</p>
                    <p className="mt-0.5 text-sm font-bold text-paper">
                      {weightParsed.value != null ? `${weightParsed.value} kg` : '—'}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#d5efe6]">
                  Công thức: Cân nặng (kg) / [Chiều cao (m)]². Hệ thống lưu cố định chỉ số nền để so sánh tiến độ sau này.
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* Section 2: Medical Conditions & Allergies (Supports "Chưa rõ") */}
        <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-ink">2. Tiền sử bệnh lý &amp; Dị ứng thực phẩm</h2>
            <p className="mt-0.5 text-sm text-quiet">
              Thông tin khai báo tại đây được lưu ở trạng thái <strong className="text-ink">Chờ bác sĩ xác nhận</strong>, không tự động xác nhận lâm sàng.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Conditions */}
            <div className="space-y-4 rounded-2xl border border-line bg-cream-soft p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">Tiền sử bệnh lý</h3>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-pine">
                  <input
                    type="checkbox"
                    className="size-4 accent-pine"
                    checked={form.conditionsUnknown}
                    onChange={e => updateField('conditionsUnknown', e.target.checked)}
                  />
                  <span>Chưa rõ / Chưa xác định</span>
                </label>
              </div>

              {!form.conditionsUnknown && (
                <>
                  <div className="grid gap-2">
                    {conditions.map(item => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink hover:border-pine"
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-pine"
                          checked={form.conditionIds.includes(item.id)}
                          onChange={() => toggleSelection('conditionIds', item.id)}
                        />
                        <span>{item.name}</span>
                      </label>
                    ))}
                  </div>
                  <div className="form-field">
                    <label htmlFor="onboarding-condition-note">Mô tả bệnh lý khác (nếu có)</label>
                    <input
                      id="onboarding-condition-note"
                      type="text"
                      placeholder="Ví dụ: Tiền đái tháo đường, rối loạn tiêu hóa…"
                      value={form.conditionNote}
                      onChange={e => updateField('conditionNote', e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="form-field">
                <label htmlFor="onboarding-medical-history">Ghi chú tiền sử sức khỏe tổng quát</label>
                <textarea
                  id="onboarding-medical-history"
                  rows={2}
                  placeholder="Thuốc đang dùng, phẫu thuật gần đây hoặc ghi chú cho bác sĩ…"
                  value={form.medicalHistory}
                  onChange={e => updateField('medicalHistory', e.target.value)}
                  className="w-full rounded-xl border border-input bg-paper px-4 py-2.5 text-sm font-medium text-ink focus:border-pine"
                />
              </div>
            </div>

            {/* Allergies */}
            <div className="space-y-4 rounded-2xl border border-line bg-cream-soft p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">Dị ứng thực phẩm đã biết</h3>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-pine">
                  <input
                    type="checkbox"
                    className="size-4 accent-pine"
                    checked={form.allergiesUnknown}
                    onChange={e => updateField('allergiesUnknown', e.target.checked)}
                  />
                  <span>Chưa rõ dị ứng</span>
                </label>
              </div>

              {!form.allergiesUnknown ? (
                <>
                  <div className="grid gap-2">
                    {allergens.map(item => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink hover:border-pine"
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-pine"
                          checked={form.allergenIds.includes(item.id)}
                          onChange={() => toggleSelection('allergenIds', item.id)}
                        />
                        <span>{item.name}</span>
                      </label>
                    ))}
                  </div>
                  <div className="form-field">
                    <label htmlFor="onboarding-allergy-note">Mô tả dị ứng / phản ứng khác (nếu có)</label>
                    <input
                      id="onboarding-allergy-note"
                      type="text"
                      placeholder="Ví dụ: Nổi mề đay khi ăn tôm cua, đầy bụng khi uống sữa…"
                      value={form.allergyNote}
                      onChange={e => updateField('allergyNote', e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <p className="rounded-xl border border-line bg-paper px-4 py-3 text-xs text-quiet">
                  Bạn đã chọn &ldquo;Chưa rõ dị ứng&rdquo;. Bạn vẫn có thể tiếp tục và bổ sung bất cứ lúc nào trong mục Hồ sơ sau khi khám.
                </p>
              )}

              {declarations.length > 0 && (
                <div className="space-y-2 border-t border-line pt-3">
                  <p className="text-xs font-bold text-quiet uppercase">Khai báo đã ghi nhận</p>
                  <ul className="space-y-1.5 text-xs">
                    {declarations.map(item => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2"
                      >
                        <span className="font-semibold text-ink">
                          {item.conditionName ?? item.allergenName ?? item.patientDescription ?? 'Khai báo tự do'}
                        </span>
                        <StatusBadge
                          label={item.status === 'CONFIRMED' ? 'Đã xác nhận' : 'Chờ bác sĩ duyệt'}
                          tone={item.status === 'CONFIRMED' ? 'success' : 'warning'}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: Branching Question */}
        <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
          <div className="mb-4 flex items-center gap-2.5">
            <Stethoscope size={20} className="text-pine" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-ink">
                3. Bạn đã từng khám trực tiếp tại cơ sở chưa?
              </h2>
              <p className="text-sm text-quiet">
                Hệ thống sẽ dẫn bạn đến đúng quy trình Tiếp nhận hồ sơ hoặc Đặt lịch khám ban đầu.
              </p>
            </div>
          </div>

          <fieldset className="grid gap-3 sm:grid-cols-2" aria-invalid={Boolean(fieldErrors.examBranch)}>
            <legend className="sr-only">Tình trạng khám trực tiếp tại cơ sở</legend>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                form.examBranch === 'EXAMINED_OR_UNSURE'
                  ? 'border-pine bg-mint-soft'
                  : 'border-line bg-cream-soft hover:border-pine/60'
              }`}
            >
              <input
                type="radio"
                name="examBranch"
                value="EXAMINED_OR_UNSURE"
                className="mt-1 size-4 accent-pine"
                checked={form.examBranch === 'EXAMINED_OR_UNSURE'}
                onChange={() => updateField('examBranch', 'EXAMINED_OR_UNSURE')}
              />
              <div>
                <p className="font-bold text-ink">Đã khám / Không chắc chắn</p>
                <p className="mt-0.5 text-xs text-quiet">
                  Chuyển sang màn hình Gửi yêu cầu tiếp nhận để Trưởng khoa đối chiếu hồ sơ khám.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                form.examBranch === 'NEVER_EXAMINED'
                  ? 'border-pine bg-mint-soft'
                  : 'border-line bg-cream-soft hover:border-pine/60'
              }`}
            >
              <input
                type="radio"
                name="examBranch"
                value="NEVER_EXAMINED"
                className="mt-1 size-4 accent-pine"
                checked={form.examBranch === 'NEVER_EXAMINED'}
                onChange={() => updateField('examBranch', 'NEVER_EXAMINED')}
              />
              <div>
                <p className="font-bold text-ink">Chưa từng khám lần nào</p>
                <p className="mt-0.5 text-xs text-quiet">
                  Chuyển sang màn hình Đặt lịch khám trực tiếp lần đầu tại cơ sở dinh dưỡng.
                </p>
              </div>
            </label>
          </fieldset>
          {fieldErrors.examBranch && <p className="field-error">{fieldErrors.examBranch}</p>}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <div className="flex items-center gap-2 text-xs text-quiet">
              {profile.phoneVerified ? (
                <>
                  <CheckCircle2 size={16} className="text-pine" aria-hidden="true" />
                  <span>Số điện thoại đã xác minh — sẵn sàng gửi yêu cầu.</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} className="text-[#92400e]" aria-hidden="true" />
                  <span>Bước kế tiếp sẽ yêu cầu xác minh SMS OTP trước khi nộp Tiếp nhận / Đặt lịch.</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={handleSaveDraft}
              >
                <Save size={16} aria-hidden="true" />
                <span>{saveMutation.isPending ? 'Đang lưu…' : 'Lưu nháp'}</span>
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                <span>
                  {saveMutation.isPending
                    ? 'Đang lưu…'
                    : profile.phoneVerified
                      ? 'Lưu & Tiếp tục'
                      : 'Tiếp tục → Xác minh SĐT & Gửi yêu cầu'}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>
      </form>
    </div>
  )
}
