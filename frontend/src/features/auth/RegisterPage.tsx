import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email, password } from './forms'

const schema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ và tên.').max(120, 'Họ và tên tối đa 120 ký tự.'),
  email,
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/, 'Dùng định dạng quốc tế, ví dụ +84901234567.'),
  password,
})

export function RegisterPage() {
  const navigate = useNavigate()
  const [failure, setFailure] = useState<unknown>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })

  return <AuthCard title="Đăng ký" description="Tạo tài khoản bệnh nhân. Mã xác minh sẽ được gửi qua email.">
    <form noValidate onSubmit={handleSubmit(async body => {
      setFailure(null)
      try {
        await apiClient('/auth/register', { method: 'POST', body, auth: false })
        navigate('/verify-email', { state: { email: body.email } })
      } catch (error) { setFailure(error) }
    })}>
      <FormField label="Họ và tên" autoComplete="name" {...register('fullName')} error={errors.fullName?.message} />
      <FormField label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
      <FormField label="Số điện thoại" type="tel" autoComplete="tel" hint="Gồm mã quốc gia, ví dụ +84901234567." {...register('phone')} error={errors.phone?.message} />
      <FormField label="Mật khẩu" type="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." {...register('password')} error={errors.password?.message} />
      <FormFailure error={failure} />
      <Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang đăng ký…' : 'Đăng ký'}</Button>
    </form>
    <p className="nc-auth-secondary">Đã có tài khoản? <Link className="text-link" to="/login">Đăng nhập</Link></p>
  </AuthCard>
}
