import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, PhoneCall, Send, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { otp } from '@/features/auth/forms'
import { getMyProfile } from '@/features/profile/api'
import { ApiError, refreshSession } from '@/services/apiClient'
import { confirmPhoneOtp, requestPhoneOtp } from './api'

const schema = z.object({ code: otp })

function resolveNextPath(searchNext: string | null, stateNext: unknown): string {
  const candidate = typeof stateNext === 'string' ? stateNext : searchNext
  if (candidate && (candidate === '/patient' || candidate.startsWith('/patient/'))) {
    return candidate
  }
  return '/patient/intake'
}

export function VerifyPhonePage() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()

  const nextPath = resolveNextPath(
    searchParams.get('next'),
    (location.state as { next?: unknown } | null)?.next,
  )

  const [failure, setFailure] = useState<string | null>(null)
  const [otpSent, setOtpSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const profileQuery = useQuery({
    queryKey: ['my-profile'],
    queryFn: getMyProfile,
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { code: '' },
  })

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown(prev => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  if (profileQuery.isLoading) return <LoadingState />

  if (profileQuery.isError) {
    if (profileQuery.error instanceof ApiError && profileQuery.error.response.status === 403) {
      return <ForbiddenState home="/patient" />
    }
    const msg =
      profileQuery.error instanceof ApiError
        ? profileQuery.error.message
        : 'Không tải được thông tin số điện thoại.'
    return <ErrorState message={msg} onRetry={() => void profileQuery.refetch()} />
  }

  const profile = profileQuery.data!
  const verified = profile.phoneVerified || Boolean(user?.phoneVerified)

  async function handleSendOtp() {
    setSending(true)
    setFailure(null)
    try {
      await requestPhoneOtp()
      setOtpSent(true)
      setCooldown(60)
      toast('Đã gửi mã xác minh SMS OTP tới số điện thoại đăng ký.')
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : 'Chưa thể gửi mã SMS OTP. Vui lòng thử lại.')
    } finally {
      setSending(false)
    }
  }

  async function onConfirm(values: z.infer<typeof schema>) {
    setFailure(null)
    try {
      await confirmPhoneOtp(values.code)
      try {
        await refreshSession()
      } catch {
        // Keep moving even if session refresh fails in isolated tests; queries will still refresh.
      }
      await queryClient.invalidateQueries({ queryKey: ['my-profile'] })
      await queryClient.invalidateQueries({ queryKey: ['my-onboarding'] })
      toast('Đã xác minh số điện thoại thành công.')
      navigate(nextPath, { replace: true })
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : 'Mã xác minh không hợp lệ hoặc đã hết hạn.')
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 nc-fade-up">
      <section className="rounded-3xl bg-ink px-6 py-7 text-paper sm:px-8">
        <p className="text-xs font-bold tracking-wider text-mint-glow uppercase">
          Xác minh số điện thoại (UC-AUTH-04 · SCR-PUB-05B)
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Xác minh số điện thoại qua SMS OTP
        </h1>
        <p className="mt-2 text-sm text-[#d5efe6]">
          Số điện thoại đã xác minh là điều kiện bắt buộc để gửi Yêu cầu tiếp nhận hồ sơ và Đặt lịch khám trực tiếp tại cơ sở.
        </p>
      </section>

      <section className="rounded-3xl border border-line bg-paper p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cream-soft px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="feature-icon">
              <PhoneCall size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-quiet">Số điện thoại đăng ký</p>
              <p className="text-base font-extrabold text-ink">{profile.phone}</p>
            </div>
          </div>
          <StatusBadge
            label={verified ? 'Đã xác minh' : 'Chưa xác minh'}
            tone={verified ? 'success' : 'warning'}
          />
        </div>

        {verified ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-[#b7dfce] bg-[#e6f4ee] px-4 py-3.5 text-sm text-[#14533c]"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Số điện thoại của bạn đã được xác minh</p>
                <p className="mt-0.5">
                  Bạn đã mở quyền gửi hồ sơ tiếp nhận và đặt lịch khám tại NutriCare.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button asChild variant="outline">
                <Link to="/patient/profile">Về hồ sơ cá nhân</Link>
              </Button>
              <Button asChild>
                <Link to={nextPath}>
                  <span>Tiếp tục ngay</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cream p-4 text-sm">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-pine" aria-hidden="true" />
                <p className="text-quiet">
                  {otpSent
                    ? 'Mã xác minh 6 chữ số đã được gửi và có hiệu lực trong 10 phút.'
                    : 'Bấm gửi mã để nhận mã xác minh 6 chữ số qua tin nhắn SMS.'}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={sending || cooldown > 0}
                onClick={() => void handleSendOtp()}
              >
                <Send size={15} aria-hidden="true" />
                <span>
                  {sending
                    ? 'Đang gửi…'
                    : cooldown > 0
                      ? `Gửi lại sau ${cooldown}s`
                      : otpSent
                        ? 'Gửi lại mã SMS'
                        : 'Gửi mã SMS OTP'}
                </span>
              </Button>
            </div>

            {failure && (
              <div role="alert" className="form-error">
                {failure}
              </div>
            )}

            <form noValidate className="space-y-4" onSubmit={handleSubmit(onConfirm)}>
              <div className="form-field">
                <label htmlFor="verify-phone-otp">Mã xác minh SMS (6 chữ số)</label>
                <input
                  id="verify-phone-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Nhập 6 chữ số…"
                  aria-invalid={Boolean(errors.code)}
                  {...register('code')}
                />
                {errors.code && <p className="field-error">{errors.code.message}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link to="/onboarding" className="text-link text-sm">
                  Quay lại bảng hỏi ban đầu
                </Link>
                <Button type="submit" disabled={isSubmitting}>
                  <span>{isSubmitting ? 'Đang xác minh…' : 'Xác minh số điện thoại'}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  )
}
