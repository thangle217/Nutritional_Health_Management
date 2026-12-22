import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/toastContext'
import { apiClient } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email, otp } from './forms'

const schema = z.object({ email, code: otp })

export function VerifyEmailPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [failure, setFailure] = useState<unknown>(null)
  const [resending, setResending] = useState(false)
  const { register, handleSubmit, getValues, trigger, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: typeof location.state?.email === 'string' ? location.state.email : '' },
  })

  async function resend() {
    if (!(await trigger('email', { shouldFocus: true }))) return
    setResending(true)
    setFailure(null)
    try {
      await apiClient('/auth/resend-email-otp', { method: 'POST', body: { email: getValues('email') }, auth: false })
      toast('Nếu cần xác minh, bạn sẽ nhận được mã qua email.')
    } catch (error) { setFailure(error) } finally { setResending(false) }
  }

  return <AuthCard title="Xác minh email" description="Nhập mã 6 chữ số đã gửi đến email đăng ký.">
    <form noValidate onSubmit={handleSubmit(async body => {
      setFailure(null)
      try {
        await apiClient('/auth/verify-email', { method: 'POST', body, auth: false })
        toast('Đã xác minh email. Bạn có thể đăng nhập.')
        navigate('/login', { replace: true, state: { email: body.email } })
      } catch (error) { setFailure(error) }
    })}>
      <FormField label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
      <FormField label="Mã xác minh" inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...register('code')} error={errors.code?.message} />
      <FormFailure error={failure} />
      <Button className="w-full" type="submit" disabled={isSubmitting || resending}>{isSubmitting ? 'Đang xác minh…' : 'Xác minh'}</Button>
    </form>
    <div className="nc-auth-secondary">
      <Button variant="ghost" type="button" disabled={resending || isSubmitting} onClick={() => void resend()}>
        {resending ? 'Đang gửi…' : 'Gửi lại mã'}
      </Button>
      <Link className="text-link" to="/login">Về trang đăng nhập</Link>
    </div>
  </AuthCard>
}
