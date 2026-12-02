import { ArrowLeft, Eye, EyeOff, Leaf } from 'lucide-react'
import { useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '@/services/apiClient'
import { ForbiddenState } from '@/components/ViewState'

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="shell auth-shell">
    <div className="auth-aside" aria-hidden="true">
      <span className="auth-emblem"><Leaf size={40} /></span>
    </div>
    <section className="auth-card">
      <Link className="text-link flex w-fit items-center gap-2" to="/"><ArrowLeft size={17} aria-hidden="true" /> Trang chủ</Link>
      <h1>{title}</h1>
      <p className="auth-description">{description}</p>
      {children}
    </section>
  </div>
}

export function FormField({ label, error, ref, ...input }: ComponentProps<'input'> & { label: string; error?: string }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const passwordField = input.type === 'password'
  return <div className="form-field">
    <label htmlFor={id}>{label}</label>
    <div className="relative">
      <input {...input} ref={ref} id={id} type={passwordField && visible ? 'text' : input.type}
        className={passwordField ? 'pr-12' : undefined} aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined} />
      {passwordField && <button className="password-toggle" type="button" onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>}
    </div>
    {error && <p className="field-error" id={id + '-error'}>{error}</p>}
  </div>
}

export function FormFailure({ error }: { error: unknown }) {
  if (!error) return null
  if (error instanceof ApiError && error.response.status === 403 && error.response.code !== 'EMAIL_NOT_VERIFIED') {
    return <ForbiddenState home="/login" />
  }
  if (error instanceof ApiError && error.response.fieldErrors) {
    return <div className="form-error" role="alert">
      <p>{error.message}</p><ul>{Object.entries(error.response.fieldErrors).map(([field, message]) => <li key={field}>{message}</li>)}</ul>
    </div>
  }
  const message = error instanceof ApiError ? error.message : 'Yêu cầu chưa được xử lý. Vui lòng thử lại.'
  return <p className="form-error" role="alert">{message}</p>
}
