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
      {isLanding && (
        <footer className="public-footer">
          <div className="shell grid gap-6 md:grid-cols-3 md:items-start">
            <div className="space-y-2">
              <p className="text-lg font-extrabold tracking-tight text-paper">NutriCare</p>
              <p className="max-w-sm text-xs leading-relaxed text-[#d5efe6]/85">
                Nền tảng theo dõi dinh dưỡng lâm sàng, nhật ký sinh hiệu và kết nối trực tiếp cùng bác sĩ điều trị.
              </p>
            </div>
            <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link className="text-[#d5efe6] hover:text-paper hover:underline" to="/#services">Tính năng</Link>
              <Link className="text-[#d5efe6] hover:text-paper hover:underline" to="/#sample-menu">Thực đơn mẫu</Link>
              <Link className="text-[#d5efe6] hover:text-paper hover:underline" to="/#team">Đội ngũ</Link>
              <Link className="text-[#d5efe6] hover:text-paper hover:underline" to="/login">Đăng nhập</Link>
              <Link className="text-[#d5efe6] hover:text-paper hover:underline" to="/register">Đăng ký</Link>
            </nav>
            <div className="space-y-1.5 text-xs leading-relaxed text-[#d5efe6]/80">
              <p>
                Hệ thống hỗ trợ theo dõi dinh dưỡng, không thay thế chẩn đoán hay cấp cứu y khoa — gọi <strong>115</strong> khi có dấu hiệu nguy hiểm.
              </p>
              <p className="font-semibold text-[#d5efe6]">© 2026 NutriCare · Nhóm 12</p>
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}
