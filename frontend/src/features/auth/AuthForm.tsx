import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { createContext, useContext, useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '@/services/apiClient'
import { ForbiddenState } from '@/components/ViewState'

const AuthMorningContext = createContext<{
  isMorning: boolean
  setIsMorning: (value: boolean) => void
}>({
  isMorning: false,
  setIsMorning: () => {},
})

function InSpaceIllustration({ isMorning = false }: { isMorning?: boolean }) {
  return (
    <div
      className="relative flex size-full items-center justify-center overflow-hidden transition-colors duration-700"
      style={{
        background: isMorning
          ? 'linear-gradient(180deg, #FDE8C4 0%, #F9D29D 48%, #9FD3C7 100%)'
          : '#123832',
      }}
    >
      {/* S-curve seamless cream divider */}
      <svg
        className="absolute inset-y-0 -left-1 z-10 hidden h-full w-36 lg:block"
        viewBox="0 0 160 800"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,0 L125,0 C25,230 145,480 20,800 L0,800 Z" fill="#FAF6EE" />
      </svg>

      <svg viewBox="0 0 720 680" className="size-full object-cover" fill="none" aria-hidden="true">
        {/* Moon (Night) <-> Morning Sun (Day) */}
        <g
          className="device-motion"
          style={{
            transform: isMorning ? 'translate(-80px, 28px)' : 'translate(0px, 0px)',
          }}
        >
          <circle
            cx="585"
            cy="115"
            r={isMorning ? 62 : 44}
            fill={isMorning ? '#F59E0B' : '#FAF6EE'}
            opacity={isMorning ? '0.25' : '0.12'}
          />
          <circle cx="585" cy="115" r={isMorning ? 36 : 24} fill={isMorning ? '#F59E0B' : '#FAF6EE'} />
        </g>

        {!isMorning ? (
          <>
            <circle cx="290" cy="120" r="3" fill="#FAF6EE" opacity="0.7" />
            <circle cx="430" cy="84" r="2.5" fill="#A7DFCE" opacity="0.8" />
            <circle cx="515" cy="172" r="3" fill="#FAF6EE" opacity="0.55" />
          </>
        ) : (
          <g opacity="0.85">
            <rect x="260" y="95" width="110" height="26" rx="13" fill="#FAF6EE" />
            <rect x="295" y="82" width="60" height="22" rx="11" fill="#FAF6EE" />
            <rect x="460" y="195" width="120" height="24" rx="12" fill="#FAF6EE" />
          </g>
        )}

        {/* Mountains */}
        <polygon points="120,540 340,250 540,540" fill={isMorning ? '#5A9A8B' : '#1C4D44'} />
        <polygon points="320,540 560,200 740,540" fill={isMorning ? '#3C7A6C' : '#0E2C27'} />

        {/* Warm light beam only when door opens */}
        <polygon
          points="266,525 399,525 465,680 185,680"
          fill="#FEF3C7"
          style={{
            opacity: isMorning ? 0.28 : 0,
            transition: 'opacity 600ms ease',
          }}
        />

        {/* Door frame & interior */}
        <rect x="250" y="265" width="165" height="260" rx="8" fill={isMorning ? '#FCD34D' : '#24574E'} />
        <rect x="266" y="280" width="133" height="230" fill={isMorning ? '#FEF3C7' : '#0F2E28'} />

        {/* Closed door (Night / Hidden password) */}
        <g
          style={{
            opacity: isMorning ? 0 : 1,
            transition: 'opacity 450ms ease',
          }}
        >
          <rect x="266" y="280" width="133" height="230" rx="4" fill="#1E5F54" stroke="#3A8F7E" strokeWidth="2.5" />
          <rect x="284" y="302" width="97" height="82" rx="5" fill="#174D44" />
          <rect x="284" y="400" width="97" height="88" rx="5" fill="#174D44" />
          <circle cx="382" cy="396" r="7" fill="#A7DFCE" />
        </g>

        {/* Open door (Morning / Visible password) */}
        <g
          className="device-motion"
          style={{
            opacity: isMorning ? 1 : 0,
            transform: isMorning ? 'translateX(0px)' : 'translateX(-18px)',
          }}
        >
          <polygon points="415,265 498,232 498,558 415,525" fill="#267365" />
          <circle cx="480" cy="396" r="8" fill="#FAF6EE" />
        </g>

        {/* Side building & steps */}
        <rect x="498" y="355" width="200" height="170" rx="6" fill={isMorning ? '#1E5F54' : '#16463E'} />
        <rect x="526" y="400" width="40" height="50" rx="6" fill={isMorning ? '#FEF3C7' : '#24574E'} />
        <rect x="586" y="400" width="40" height="50" rx="6" fill={isMorning ? '#FEF3C7' : '#24574E'} />
        <rect x="220" y="525" width="215" height="16" rx="4" fill={isMorning ? '#D99B52' : '#3A8F7E'} />
        <rect x="200" y="541" width="235" height="16" rx="4" fill={isMorning ? '#B87A38' : '#1E5F54'} />
        <rect x="0" y="557" width="720" height="123" fill={isMorning ? '#1B4D45' : '#0B2420'} />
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
  description: string
  children: ReactNode
}) {
  const [isMorning, setIsMorning] = useState(false)

  return (
    <AuthMorningContext.Provider value={{ isMorning, setIsMorning }}>
      <div className="auth-backdrop">
        <div className="auth-shell nc-fade-up">
          <section className="auth-card">
            <div>
              <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-quiet transition-colors hover:text-pine" to="/">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Về trang chủ</span>
              </Link>
            </div>

            <div className="my-4">
              <h1>{title}</h1>
              <p className="auth-description">{description}</p>
              {children}
            </div>

            <p className="text-xs font-medium text-quiet">
              NutriCare • Nền tảng chăm sóc dinh dưỡng lâm sàng chuẩn y khoa
            </p>
          </section>

          <div className="hidden lg:col-span-7 lg:block" aria-hidden="true">
            <InSpaceIllustration isMorning={isMorning} />
          </div>
        </div>
      </div>
    </AuthMorningContext.Provider>
  )
}

export function FormField({
  label,
  error,
  ref,
  ...input
}: ComponentProps<'input'> & { label: string; error?: string }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const { setIsMorning } = useContext(AuthMorningContext)
  const passwordField = input.type === 'password'

  function toggleVisibility() {
    const next = !visible
    setVisible(next)
    setIsMorning(next)
  }

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          {...input}
          ref={ref}
          id={id}
          type={passwordField && visible ? 'text' : input.type}
          className={passwordField ? 'pr-12' : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + '-error' : undefined}
        />
        {passwordField && (
          <button
            className="password-toggle"
            type="button"
            onClick={toggleVisibility}
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          >
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && (
        <p className="field-error" id={id + '-error'}>
          {error}
        </p>
      )}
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
  return (
    <p className="form-error" role="alert">
      {message}
    </p>
  )
}
