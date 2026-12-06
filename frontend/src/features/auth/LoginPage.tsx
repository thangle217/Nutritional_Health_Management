import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { useAuth } from '@/app/authContext'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'
import { ApiError, login } from '@/services/apiClient'
import { AuthCard, FormFailure, FormField } from './AuthForm'
import { email } from './forms'

const schema = z.object({ email, password: z.string().min(1, 'Nhập mật khẩu.').max(72) })

export function LoginPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [failure, setFailure] = useState<unknown>(null)
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: typeof location.state?.email === 'string' ? location.state.email : '' },
  })

  const from = typeof location.state?.from === 'string' ? location.state.from : ''
  if (user) {
    const home = roleHome[user.role]
    const patientExtra = user.role === 'PATIENT'
      && (from === '/onboarding' || from.startsWith('/onboarding?')
        || from === '/verify-phone' || from.startsWith('/verify-phone?'))
    const match = from === home || from.startsWith(home + '/') || from.startsWith(home + '?') || patientExtra
    return <Navigate replace to={match ? from : home} />
  }

  return <AuthCard title="Đăng nhập" description="Truy cập cổng NutriCare của bạn.">
    <form noValidate onSubmit={handleSubmit(async data => {
      setFailure(null)
      try { await login(data) } catch (error) { setFailure(error) }
    })}>
      <FormField label="Email" type="email" autoComplete="username" {...register('email')} error={errors.email?.message} />
      <FormField label="Mật khẩu" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
      <FormFailure error={failure} />
      {failure instanceof ApiError && failure.response.code === 'EMAIL_NOT_VERIFIED' &&
        <Button type="button" variant="outline" onClick={() => navigate('/verify-email', { state: { email: getValues('email') } })}>Xác minh email</Button>}
      <Button className="w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}</Button>
    </form>
    <div className="auth-links"><Link className="text-link" to="/forgot-password">Quên mật khẩu?</Link><Link className="text-link" to="/register">Tạo tài khoản</Link></div>
  </AuthCard>
}
