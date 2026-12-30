import { useState } from 'react'
import { AlertTriangle, BarChart3, Bell, Calendar, ClipboardCheck, ClipboardList, FileText, LayoutDashboard, LogOut, MessageCircle, PauseCircle, SlidersHorizontal, UserCheck, Users, Utensils } from 'lucide-react'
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

const headNav = [
  { to: '/head-doctor', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
  { to: '/head-doctor/intake-queue', label: 'Tiếp nhận', Icon: ClipboardCheck, end: false },
  { to: '/head-doctor/assignments', label: 'Phân công', Icon: UserCheck, end: false },
  { to: '/head-doctor/patients', label: 'Theo dõi bệnh nhân', Icon: Users, end: false },
  { to: '/head-doctor/tracking-pauses', label: 'Tạm dừng theo dõi', Icon: PauseCircle, end: false },
  { to: '/head-doctor/appointments', label: 'Lịch khám', Icon: Calendar, end: false },
  { to: '/head-doctor/alerts', label: 'Cảnh báo', Icon: AlertTriangle, end: false },
  { to: '/head-doctor/catalog-reviews', label: 'Duyệt món', Icon: Utensils, end: false },
  { to: '/head-doctor/templates', label: 'Thực đơn mẫu', Icon: Utensils, end: false },
  { to: '/head-doctor/thresholds', label: 'Ngưỡng chỉ số', Icon: SlidersHorizontal, end: false },
  { to: '/head-doctor/prescriptions', label: 'Phiếu thực đơn', Icon: FileText, end: false },
  { to: '/head-doctor/declarations', label: 'Bệnh lý và dị ứng', Icon: ClipboardList, end: false },
  { to: '/head-doctor/corrections', label: 'Sửa nhật ký', Icon: SlidersHorizontal, end: false },
  { to: '/head-doctor/chat', label: 'Hội thoại', Icon: MessageCircle, end: false },
  { to: '/head-doctor/notifications', label: 'Thông báo', Icon: Bell, end: false },
  { to: '/head-doctor/reports', label: 'Báo cáo', Icon: BarChart3, end: false },
]

export function HeadDoctorLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const unreadCount = useUnreadNotificationsCount()
  const navLinks = headNav.map((item) => (item.to === '/head-doctor/notifications' ? { ...item, badge: unreadCount } : item))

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
              <Brand to="/head-doctor" />
              <span>Cổng trưởng khoa</span>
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
                description="Bạn cần đăng nhập lại để tiếp tục quản lý khoa."
                confirmLabel="Đăng xuất"
                onConfirm={() => void signOut()}
              />
            </div>
          </header>
          <StaffNavigation label="Cổng trưởng khoa" links={navLinks} />
        </div>
      </div>

      <main className="shell pt-6" id="main-content">
        <WorkspaceOutlet links={headNav} />
      </main>
    </div>
  )
}
