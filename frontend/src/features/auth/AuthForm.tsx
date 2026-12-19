import { Eye, EyeOff } from 'lucide-react'
import { createContext, useContext, useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { ForbiddenState } from '@/components/ViewState'
import { ApiError } from '@/services/apiClient'
import './auth.css'

const PasswordPreviewContext = createContext<(visible: boolean) => void>(() => {})

function DoorIllustration({ open }: { open: boolean }) {
  return (
    <div className="nc-auth-scene" data-open={open} aria-hidden="true">
      <svg className="nc-auth-scene__divider" viewBox="0 0 65 640" preserveAspectRatio="none">
        <path d="M0 0h35C65 166 4 291 23 413c9 60 31 134 27 227H0Z" />
      </svg>
      <svg className="nc-auth-scene__art" viewBox="0 0 360 420" fill="none">
        <circle className="nc-auth-scene__sun" cx="265" cy="82" r="24" />
        <path className="nc-auth-scene__hill" d="M0 300 98 197l70 78 87-120 105 143v73H0z" />
        <path className="nc-auth-scene__ground" d="M0 353h360v67H0z" />
        <path className="nc-auth-scene__frame" d="M126 353V219a54 54 0 0 1 108 0v134z" />
        <path className="nc-auth-scene__inside" d="M139 353V219a41 41 0 0 1 82 0v134z" />
        {open ? (
          <path className="nc-auth-scene__door" d="m221 221 44-24v176l-44-20z" />
        ) : (
          <g>
            <path className="nc-auth-scene__door" d="M139 353V219a41 41 0 0 1 82 0v134z" />
            <circle cx="206" cy="284" r="4" fill="#e0f4aa" />
          </g>
        )}
        <path d="M93 354h174M78 373h204" stroke="#789c87" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const headingId = useId()

  return (
    <PasswordPreviewContext.Provider value={setPasswordVisible}>
      <div className="nc-auth">
        <div className="nc-auth-shell">
          <section className="nc-auth-card" aria-labelledby={headingId}>
            <h1 id={headingId}>{title}</h1>
            {description && <p className="nc-auth-description">{description}</p>}
            {children}
          </section>
          <DoorIllustration open={passwordVisible} />
        </div>
      </div>
    </PasswordPreviewContext.Provider>
  )
}

export function FormField({
  label,
  error,
  hint,
  ref,
  id: providedId,
  className,
  'aria-describedby': describedBy,
  ...input
}: ComponentProps<'input'> & { label: string; error?: string; hint?: string }) {
  const generatedId = useId()
  const id = providedId ?? generatedId
  const [visible, setVisible] = useState(false)
  const setPasswordVisible = useContext(PasswordPreviewContext)
  const passwordField = input.type === 'password'
  const descriptionIds = [describedBy, hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ')

  function toggleVisibility() {
    const next = !visible
    setVisible(next)
    setPasswordVisible(next)
  }

  return (
    <div className="form-field nc-auth-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="nc-auth-field__hint" id={id + '-hint'}>{hint}</p>}
      <div className="relative">
        <input
          {...input}
          ref={ref}
          id={id}
          type={passwordField && visible ? 'text' : input.type}
          className={[className, passwordField && 'pr-12'].filter(Boolean).join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={descriptionIds || undefined}
        />
        {passwordField && (
          <button
            className="password-toggle"
            type="button"
            onClick={toggleVisibility}
            aria-controls={id}
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          >
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && <p className="field-error" id={id + '-error'}>{error}</p>}
    </div>
  )
}

export function FormFailure({ error }: { error: unknown }) {
  if (!error) return null
  if (error instanceof ApiError && error.response.status === 403 && error.response.code !== 'EMAIL_NOT_VERIFIED') {
    return <ForbiddenState home="/login" />
  }
  if (error instanceof ApiError && error.response.fieldErrors) {
    return (
      <div className="form-error" role="alert">
        <p>{error.message}</p>
        <ul className="mt-1 list-disc pl-5">
          {Object.entries(error.response.fieldErrors).map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      </div>
    )
  }
  const message = error instanceof ApiError ? error.message : 'Yêu cầu chưa được xử lý. Vui lòng thử lại.'
  return <p className="form-error" role="alert">{message}</p>
}
