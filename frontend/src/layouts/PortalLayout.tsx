import { useState } from 'react'
import type { ReactNode } from 'react'
import { LayoutDashboard, LogOut } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ApiError, logout } from '@/services/apiClient'

export function PortalLayout({ title, home, banner }: { title: string; home: string; banner?: ReactNode }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      toast(error instanceof ApiError ? error.message : 'Chưa thể đăng xuất. Vui lòng thử lại.')
    } finally {
      setPending(false)
    }
  }

  return <div className="page-frame portal-frame">
    <a className="skip-link" href="#main-content">Đến nội dung</a>
    <header className="portal-header">
      <div className="shell flex flex-wrap items-center justify-between gap-3">
        <Brand to={home} />
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <div className="text-sm"><p className="font-bold">{user?.fullName}</p><p>{title}</p></div>
          <ConfirmDialog
            trigger={<Button variant="outline" disabled={pending}><LogOut size={18} aria-hidden="true" /> Đăng xuất</Button>}
            title="Đăng xuất khỏi NutriCare?"
            description="Bạn cần đăng nhập lại để tiếp tục."
            confirmLabel="Đăng xuất"
            onConfirm={() => void signOut()}
          />
        </div>
      </div>
    </header>
    <div className="shell portal-shell">
      <aside className="portal-sidebar">
        <nav aria-label={title}><NavLink to={home} end><LayoutDashboard size={20} aria-hidden="true" /> Tổng quan</NavLink></nav>
      </aside>
      <main className="portal-main" id="main-content">{banner}<Outlet /></main>
    </div>
  </div>
}
