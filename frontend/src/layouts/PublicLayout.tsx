import { ArrowUpRight, HeartHandshake } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'

export function PublicLayout() {
  const { user } = useAuth()
  return (
    <div className="page-frame">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <header className="public-header">
        <div className="shell flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-7">
            <Brand />
            <nav className="hidden items-center gap-6 text-sm font-semibold text-[#364A45] md:flex" aria-label="Điều hướng chính">
              <a className="transition-colors hover:text-pine" href="/#services">
                Dịch vụ
              </a>
              <a className="transition-colors hover:text-pine" href="/#sample-menu">
                Thực đơn mẫu
              </a>
              <a className="transition-colors hover:text-pine" href="/#team">
                Đội ngũ
              </a>
            </nav>
          </div>
          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Tài khoản">
            {user ? (
              <Button asChild>
                <Link to={roleHome[user.role]}>
                  Vào cổng <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
                  <Link to="/login">Đăng nhập</Link>
                </Button>
                <Button asChild>
                  <Link to="/register">Đăng ký</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="grow">
        <Outlet />
      </main>
      <footer className="public-footer">
        <div className="shell flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-base font-extrabold text-paper">
            <span className="grid size-9 place-items-center rounded-full bg-pine text-paper">N</span>
            <span>NutriCare</span>
          </div>
          <p className="flex items-center gap-2 text-[#A7DFCE]">
            <HeartHandshake size={16} aria-hidden="true" /> Chăm sóc dinh dưỡng cá nhân hóa chuẩn y khoa
          </p>
        </div>
      </footer>
    </div>
  )
}
