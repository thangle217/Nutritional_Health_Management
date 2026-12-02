import { ArrowUpRight, HeartHandshake } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { roleHome } from '@/routes/rolePaths'

export function PublicLayout() {
  const { user } = useAuth()
  return <div className="page-frame">
    <a className="skip-link" href="#main-content">Đến nội dung</a>
    <header className="public-header">
      <div className="shell flex items-center justify-between gap-3">
        <Brand />
        <nav className="flex items-center gap-1 sm:gap-3" aria-label="Điều hướng chính">
          {user
            ? <Button asChild><Link to={roleHome[user.role]}>Vào cổng <ArrowUpRight size={16} aria-hidden="true" /></Link></Button>
            : <><Button asChild variant="ghost"><Link to="/login">Đăng nhập</Link></Button>
                <Button asChild className="hidden sm:inline-flex"><Link to="/register">Đăng ký</Link></Button></>}
        </nav>
      </div>
    </header>
    <main id="main-content" className="grow"><Outlet /></main>
    <footer className="public-footer"><div className="shell flex flex-wrap items-center justify-between gap-4">
      <Brand /><p className="flex items-center gap-2"><HeartHandshake size={16} aria-hidden="true" /> Chăm sóc dinh dưỡng cá nhân</p>
    </div></footer>
  </div>
}
