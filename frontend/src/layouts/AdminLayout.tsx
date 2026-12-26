import { useState } from 'react'
import { Bell, FileSpreadsheet, LayoutDashboard, LogOut, Settings, ShieldAlert, Users, Utensils } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ChangePasswordDialog } from '@/components/shared/ChangePasswordDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { WorkspaceOutlet } from '@/components/shared/WorkspaceOutlet'
import { StaffNavigation } from '@/components/shared/WorkspaceNavigation'
import { useToast } from '@/components/toastContext'
import { useUnreadNotificationsCount } from '@/features/notifications/useUnreadCount'
import { ApiError, logout } from '@/services/apiClient'

const adminNav = [
  { to: '/admin', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Tài khoản', Icon: Users, end: false },
  { to: '/admin/foods', label: 'Nhóm thực phẩm', Icon: Utensils, end: false },
  { to: '/admin/settings', label: 'Cấu hình', Icon: Settings, end: false },
  { to: '/admin/audit-logs', label: 'Nhật ký kiểm toán', Icon: ShieldAlert, end: false },
  { to: '/admin/reports', label: 'Báo cáo', Icon: FileSpreadsheet, end: false },
  { to: '/admin/notifications', label: 'Thông báo', Icon: Bell, end: false },
]

export function AdminLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const unreadCount = useUnreadNotificationsCount()
  const navLinks = adminNav.map((item) => (item.to === '/admin/notifications' ? { ...item, badge: unreadCount } : item))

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

  return (
    <div className="min-h-dvh bg-cream pb-16">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <div className="nc-staff-header">
        <div className="shell">
          <header className="nc-staff-header__top">
            <div className="nc-staff-brand">
              <Brand to="/admin" />
              <span>Cổng quản trị</span>
            </div>
            <div className="nc-staff-header__account">
              <span className="hidden text-xs font-bold sm:block">{user?.fullName}</span>
              <ChangePasswordDialog triggerClassName="nc-account-action" />
              <ConfirmDialog
                trigger={
                  <button
                    type="button"
                    disabled={pending}
                    className="nc-account-action"
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </button>
                }
                title="Đăng xuất khỏi NutriCare?"
                description="Bạn cần đăng nhập lại để tiếp tục quản trị hệ thống."
                confirmLabel="Đăng xuất"
                onConfirm={() => void signOut()}
              />
            </div>
          </header>
          <StaffNavigation label="Cổng quản trị" links={navLinks} />
        </div>
      </div>

      <main className="shell pt-6" id="main-content">
        <WorkspaceOutlet links={adminNav} />
      </main>
    </div>
  )
}
