import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/toastContext'
import { apiClient } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email, otp, password } from './forms'

const formSchema = z.object({ email, code: z.string(), newPassword: z.string(), confirmNewPassword: z.string() })
const resetSchema = z.object({
  email,
  code: otp,
  newPassword: password,
  confirmNewPassword: z.string().min(1, 'Nhập lại mật khẩu mới để xác nhận.'),
}).refine(data => data.confirmNewPassword === data.newPassword, {
  path: ['confirmNewPassword'],
  message: 'Mật khẩu xác nhận không khớp.',
})

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<unknown>(null)
  const navigate = useNavigate()
  const toast = useToast()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '', code: '', newPassword: '', confirmNewPassword: '' },
  })

  return <AuthCard
    title="Đặt lại mật khẩu"
    description={sent ? 'Nhập mã 6 chữ số trong email rồi chọn mật khẩu mới.' : 'Nhập email bạn đã dùng để đăng ký tài khoản.'}
  >
    <form noValidate onSubmit={handleSubmit(async data => {
      setFailure(null)
      try {
        if (!sent) {
          await apiClient('/auth/forgot-password', { method: 'POST', body: { email: data.email }, auth: false })
          setSent(true)
          toast('Nếu email đã đăng ký, bạn sẽ nhận được mã xác minh.')
          return
        }
        const parsed = resetSchema.safeParse(data)
        if (!parsed.success) {
          const fields = z.flattenError(parsed.error).fieldErrors
          if (fields.code?.[0]) setError('code', { message: fields.code[0] })
          if (fields.newPassword?.[0]) setError('newPassword', { message: fields.newPassword[0] })
          if (fields.confirmNewPassword?.[0]) setError('confirmNewPassword', { message: fields.confirmNewPassword[0] })
          return
        }
        await apiClient('/auth/forgot-password', {
          method: 'POST',
          body: { email: parsed.data.email, code: parsed.data.code, newPassword: parsed.data.newPassword },
          auth: false,
        })
        toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.')
        navigate('/login', { replace: true, state: { email: data.email } })
      } catch (error) { setFailure(error) }
    })}>
      <FormField label="Email" type="email" autoComplete="email" readOnly={sent} {...register('email')} error={errors.email?.message} />
      {sent && <>
        <FormField label="Mã xác minh" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...register('code')} error={errors.code?.message} />
        <FormField label="Mật khẩu mới" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." {...register('newPassword')} error={errors.newPassword?.message} />
        <FormField label="Xác nhận mật khẩu mới" type="password" autoComplete="new-password" {...register('confirmNewPassword')} error={errors.confirmNewPassword?.message} />
      </>}
      <FormFailure error={failure} />
      <Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang xử lý…' : sent ? 'Đặt lại mật khẩu' : 'Gửi mã xác minh'}</Button>
    </form>
    <p className="nc-auth-secondary"><Link className="text-link" to="/login">Về trang đăng nhập</Link></p>
  </AuthCard>
}
