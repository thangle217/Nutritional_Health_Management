import { useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email, password } from './forms'

const COUNTRY_CODES = [
  { code: 'VN', name: 'Việt Nam', dialCode: '+84' },
  { code: 'US', name: 'Hoa Kỳ / Canada', dialCode: '+1' },
  { code: 'SG', name: 'Singapore', dialCode: '+65' },
  { code: 'AU', name: 'Úc', dialCode: '+61' },
  { code: 'JP', name: 'Nhật Bản', dialCode: '+81' },
  { code: 'KR', name: 'Hàn Quốc', dialCode: '+82' },
  { code: 'GB', name: 'Anh', dialCode: '+44' },
  { code: 'FR', name: 'Pháp', dialCode: '+33' },
  { code: 'DE', name: 'Đức', dialCode: '+49' },
  { code: 'TH', name: 'Thái Lan', dialCode: '+66' },
] as const

const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/

function formatE164Phone(dialCode: string, rawLocal: string): string {
  const cleaned = rawLocal.trim().replace(/[\s().-]+/g, '')
  if (!cleaned) return ''
  if (cleaned.startsWith('+')) {
    return cleaned
  }
  const withoutLeadingZeros = cleaned.replace(/^0+/, '')
  return `${dialCode}${withoutLeadingZeros}`
}

const schema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ và tên.').max(120, 'Họ và tên tối đa 120 ký tự.'),
  email,
  countryCode: z.string().min(1),
  localPhone: z.string().trim().min(1, 'Nhập số điện thoại.'),
  password,
  confirmPassword: z.string().min(1, 'Nhập lại mật khẩu để xác nhận.'),
}).superRefine((data, ctx) => {
  const e164 = formatE164Phone(data.countryCode, data.localPhone)
  if (data.localPhone.trim() && !E164_PHONE_REGEX.test(e164)) {
    ctx.addIssue({
      code: 'custom',
      path: ['localPhone'],
      message: 'Nhập số điện thoại hợp lệ (VD: 0901234567).',
    })
  }
  if (data.confirmPassword && data.confirmPassword !== data.password) {
    ctx.addIssue({
      code: 'custom',
      path: ['confirmPassword'],
      message: 'Mật khẩu xác nhận không khớp.',
    })
  }
})

export function RegisterPage() {
  const navigate = useNavigate()
  const [failure, setFailure] = useState<unknown>(null)
  const phoneId = useId()
  const countryId = useId()
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      countryCode: '+84',
      localPhone: '',
      password: '',
      confirmPassword: '',
    },
  })
  const selectedDialCode = useWatch({ control, name: 'countryCode' }) ?? '+84'
  const phoneError = errors.localPhone?.message
  const phoneDescription = [`${phoneId}-hint`, phoneError && `${phoneId}-error`].filter(Boolean).join(' ')

  return <AuthCard title="Đăng ký" description="Tạo tài khoản bệnh nhân. Mã xác minh sẽ được gửi qua email.">
    <form noValidate onSubmit={handleSubmit(async data => {
      setFailure(null)
      const body = {
        fullName: data.fullName,
        email: data.email,
        phone: formatE164Phone(data.countryCode, data.localPhone),
        password: data.password,
      }
      try {
        await apiClient('/auth/register', { method: 'POST', body, auth: false })
        navigate('/verify-email', { state: { email: body.email } })
      } catch (error) { setFailure(error) }
    })}>
      <FormField label="Họ và tên" autoComplete="name" {...register('fullName')} error={errors.fullName?.message} />
      <FormField label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
      <div className="form-field nc-auth-field">
        <label htmlFor={phoneId}>Số điện thoại</label>
        <p className="nc-auth-field__hint" id={`${phoneId}-hint`}>
          Chọn quốc gia và nhập số điện thoại bình thường (VD: 0901234567).
        </p>
        <div className="grid gap-2">
          <select
            id={countryId}
            aria-label="Quốc gia"
            className="min-h-12 w-full rounded-xl border border-input bg-cream px-3.5 text-sm font-medium text-ink transition-colors focus:border-pine focus:bg-paper"
            {...register('countryCode')}
          >
            {COUNTRY_CODES.map(country => (
              <option key={country.code} value={country.dialCode}>
                {country.name} ({country.dialCode})
              </option>
            ))}
          </select>
          <div className="nc-phone-group" data-invalid={phoneError ? 'true' : undefined}>
            <span className="nc-phone-group__prefix" aria-hidden="true">
              {selectedDialCode}
            </span>
            <input
              id={phoneId}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="0901 234 567"
              aria-invalid={phoneError ? true : undefined}
              aria-describedby={phoneDescription || undefined}
              {...register('localPhone')}
            />
          </div>
        </div>
        {phoneError && <p className="field-error" id={`${phoneId}-error`}>{phoneError}</p>}
      </div>
      <FormField label="Mật khẩu" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." {...register('password')} error={errors.password?.message} />
      <FormField label="Xác nhận mật khẩu" type="password" autoComplete="new-password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
      <FormFailure error={failure} />
      <Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang đăng ký…' : 'Đăng ký'}</Button>
    </form>
    <p className="nc-auth-secondary">Đã có tài khoản? <Link className="text-link" to="/login">Đăng nhập</Link></p>
  </AuthCard>
}
