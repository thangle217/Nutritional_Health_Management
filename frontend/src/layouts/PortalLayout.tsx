import { useState } from 'react'
import type { ReactNode } from 'react'
import { LayoutDashboard, LogOut } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ApiError, logout } from '@/services/apiClient'

export function PortalLayout({
  title,
  home,
  banner,
  navItems = [],
}: {
  title: string
  home: string
  banner?: ReactNode
  navItems?: { to: string; label: string; end?: boolean }[]
}) {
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

  const links = navItems.length > 0 ? navItems : [{ to: home, label: 'Tổng quan', end: true }]

  return (
    <div className="page-frame portal-frame">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <header className="portal-header">
        <div className="shell flex flex-wrap items-center justify-between gap-3">
          <Brand to={home} />
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="text-right text-sm">
              <p className="font-bold text-ink">{user?.fullName}</p>
              <p className="text-xs font-semibold text-pine">{title}</p>
            </div>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="outline" disabled={pending}>
                  <LogOut size={16} aria-hidden="true" />
                  <span>Đăng xuất</span>
                </Button>
              }
              title="Đăng xuất khỏi NutriCare?"
              description="Bạn cần đăng nhập lại để tiếp tục phiên làm việc."
              confirmLabel="Đăng xuất"
              onConfirm={() => void signOut()}
            />
          </div>
        </div>
      </header>
      <div className="shell portal-shell">
        <aside className="portal-sidebar">
          <nav aria-label={title} className="space-y-1">
            {links.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                <LayoutDashboard size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="portal-main" id="main-content">
          {banner}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
