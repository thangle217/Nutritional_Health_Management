import { ArrowRight } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'
import '@/features/auth/public.css'

export function PublicLayout() {
  const { user } = useAuth()
  const isLanding = useLocation().pathname === '/'
  return (
    <div className="page-frame nc-public">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <header className={isLanding ? 'nc-public-header public-header' : 'nc-public-header'}>
        <div className="shell nc-public-header__inner">
          <div className={isLanding ? 'nc-public-brand' : undefined}><Brand /></div>
          {isLanding && (
            <>
              <nav className="nc-public-header__sections" aria-label="Điều hướng chính">
                <Link to="/#services">Tính năng</Link>
                <Link to="/#sample-menu">Thực đơn mẫu</Link>
                <Link to="/#team">Đội ngũ</Link>
              </nav>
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
      </header>
      <main id="main-content" className="grow" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
