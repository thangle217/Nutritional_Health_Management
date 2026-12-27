import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/toastContext'
import { apiClient } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email, otp, password } from './forms'

const formSchema = z.object({ email, code: z.string(), newPassword: z.string() })
const resetSchema = z.object({ email, code: otp, newPassword: password })

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'email' | 'code' | 'edit-email'>('email')
  const [failure, setFailure] = useState<unknown>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const { register, handleSubmit, resetField, setError, setFocus, formState: { errors, isSubmitting } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: typeof location.state?.email === 'string' ? location.state.email : '', code: '', newPassword: '' },
  })
  const sent = step === 'code'

  useEffect(() => {
    if (step === 'edit-email') setFocus('email', { shouldSelect: true })
  }, [setFocus, step])

  function editEmail() {
    resetField('code')
    resetField('newPassword')
    setFailure(null)
    setStep('edit-email')
  }

  return <AuthCard
    title="Đặt lại mật khẩu"
    description={sent ? 'Nhập mã 6 chữ số trong email rồi chọn mật khẩu mới.' : 'Nhập email bạn đã dùng để đăng ký tài khoản.'}
  >
    <form noValidate onSubmit={handleSubmit(async data => {
      setFailure(null)
      try {
        if (!sent) {
          await apiClient('/auth/forgot-password', { method: 'POST', body: { email: data.email }, auth: false })
          setStep('code')
          toast('Nếu email đã đăng ký, bạn sẽ nhận được mã xác minh.')
          return
        }
        const parsed = resetSchema.safeParse(data)
        if (!parsed.success) {
          const fields = z.flattenError(parsed.error).fieldErrors
          if (fields.code?.[0]) setError('code', { message: fields.code[0] }, { shouldFocus: true })
          if (fields.newPassword?.[0]) {
            setError('newPassword', { message: fields.newPassword[0] }, { shouldFocus: !fields.code?.length })
          }
          return
        }
        await apiClient('/auth/forgot-password', { method: 'POST', body: parsed.data, auth: false })
        toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.')
        navigate('/login', { replace: true, state: { email: data.email } })
      } catch (error) { setFailure(error) }
    })}>
      <div className="nc-auth-email-step">
        <FormField label="Email" type="email" autoComplete="email" readOnly={sent} {...register('email')} error={errors.email?.message} />
        {sent && (
          <button className="text-link nc-auth-recovery" type="button" disabled={isSubmitting} onClick={editEmail}>
            Sửa email nhận mã
          </button>
        )}
      </div>
      {sent && <>
        <FormField label="Mã xác minh" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...register('code')} error={errors.code?.message} />
        <FormField label="Mật khẩu mới" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." {...register('newPassword')} error={errors.newPassword?.message} />
      </>}
      <FormFailure error={failure} />
      <Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang xử lý…' : sent ? 'Đặt lại mật khẩu' : 'Gửi mã xác minh'}</Button>
    </form>
    <p className="nc-auth-secondary"><Link className="text-link" to="/login">Về trang đăng nhập</Link></p>
  </AuthCard>
}
