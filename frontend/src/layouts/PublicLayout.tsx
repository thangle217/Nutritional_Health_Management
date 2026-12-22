import { ArrowRight } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'
import '@/features/auth/public.css'
import '@/features/auth/public-redesign.css'

const landingSections = [
  { id: '#services', label: 'Tính năng' },
  { id: '#sample-menu', label: 'Thực đơn mẫu' },
  { id: '#team', label: 'Đội ngũ' },
]

function LandingSections({ hash, compact = false }: { hash: string; compact?: boolean }) {
  return (
    <nav
      className={`nc-public-header__sections ${compact ? 'nc-public-header__sections--compact' : 'nc-public-header__sections--desktop'}`}
      aria-label="Điều hướng chính"
    >
      {landingSections.map(({ id, label }) => (
        <a key={id} href={id} aria-current={hash === id ? 'location' : undefined}>{label}</a>
      ))}
    </nav>
  )
}

export function PublicLayout() {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const isLanding = pathname === '/'
  const main = useRef<HTMLElement>(null)
  const previousPathname = useRef(pathname)

  useLayoutEffect(() => {
    const changed = previousPathname.current !== pathname
    previousPathname.current = pathname
    if (!changed || hash || navigationType === 'POP') return
    main.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [hash, navigationType, pathname])

  return (
    <div className="page-frame nc-public">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <header className={isLanding ? 'nc-public-header public-header' : 'nc-public-header'}>
        <div className="shell nc-public-header__inner">
          <Brand />
          {isLanding && (
            <>
              <LandingSections hash={hash} />
              <nav className="nc-public-account" aria-label="Tài khoản">
                {user ? (
                  <Button asChild>
                    <Link to={roleHome[user.role]}>Mở cổng <ArrowRight size={16} aria-hidden="true" /></Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="ghost"><Link to="/login">Đăng nhập</Link></Button>
                    <Button asChild>
                      <Link to="/register">Đăng ký</Link>
                    </Button>
                  </>
                )}
              </nav>
            </>
          )}
        </div>
        {isLanding && <LandingSections hash={hash} compact />}
      </header>
      <main id="main-content" className="grow" tabIndex={-1} ref={main}>
        <Outlet />
      </main>
    </div>
  )
}
