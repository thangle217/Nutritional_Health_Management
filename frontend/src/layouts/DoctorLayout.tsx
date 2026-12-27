import { useState } from 'react'
import { AlertTriangle, BarChart3, Bell, Calendar, ClipboardList, FileText, LayoutDashboard, LogOut, MessageCircle, PauseCircle, SlidersHorizontal, Soup, Utensils } from 'lucide-react'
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

const doctorNavGroups = [
  {
    label: 'Điều trị',
    links: [
      { to: '/doctor', label: 'Tổng quan theo dõi', Icon: LayoutDashboard, end: true },
      { to: '/doctor/alerts', label: 'Cảnh báo chỉ số', Icon: AlertTriangle, end: false },
      { to: '/doctor/tracking-pauses', label: 'Tạm dừng theo dõi', Icon: PauseCircle, end: false },
      { to: '/doctor/declarations', label: 'Bệnh lý & Dị ứng', Icon: ClipboardList, end: false },
      { to: '/doctor/corrections', label: 'Sửa nhật ký', Icon: SlidersHorizontal, end: false },
    ],
  },
  {
    label: 'Dinh dưỡng',
    links: [
      { to: '/doctor/prescriptions', label: 'Phiếu thực đơn', Icon: FileText, end: false },
      { to: '/doctor/templates', label: 'Thực đơn mẫu', Icon: Soup, end: false },
      { to: '/doctor/foods', label: 'Kho món ăn', Icon: Utensils, end: false },
    ],
  },
  {
    label: 'Lịch và liên lạc',
    links: [
      { to: '/doctor/appointments', label: 'Lịch hẹn khám', Icon: Calendar, end: false },
      { to: '/doctor/chat', label: 'Hội thoại bệnh nhân', Icon: MessageCircle, end: false },
      { to: '/doctor/notifications', label: 'Thông báo', Icon: Bell, end: false },
    ],
  },
  {
    label: 'Thống kê',
    links: [
      { to: '/doctor/reports', label: 'Báo cáo', Icon: BarChart3, end: false },
    ],
  },
]

const doctorNav = doctorNavGroups.flatMap(({ links }) => links)

export function DoctorLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const unreadCount = useUnreadNotificationsCount()
  const navGroups = doctorNavGroups.map((group) => ({
    ...group,
    links: group.links.map((item) => (item.to === '/doctor/notifications' ? { ...item, badge: unreadCount } : item)),
  }))
  const navLinks = navGroups.flatMap(({ links }) => links)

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
    <div className="min-h-dvh bg-cream-deep p-3 pb-20 sm:p-6 md:pb-8">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <div className="mx-auto grid min-h-[760px] max-w-7xl rounded-2xl border border-line bg-cream lg:grid-cols-[14.5rem_minmax(0,1fr)]">
        <aside className="nc-doctor-sidebar">
          <div className="nc-doctor-sidebar__identity nc-staff-brand">
            <Brand to="/doctor" />
            <span>{user?.fullName}</span>
          </div>

          <StaffNavigation label="Cổng bác sĩ" links={navLinks} groups={navGroups} />

          <div className="nc-doctor-sidebar__account">
            <ChangePasswordDialog triggerClassName="nc-account-action" />
            <ConfirmDialog
              trigger={
                <button type="button" disabled={pending} className="nc-account-action">
                  <LogOut size={15} aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              }
              title="Đăng xuất khỏi NutriCare?"
              description="Bạn cần đăng nhập lại để tiếp tục."
              confirmLabel="Đăng xuất"
              onConfirm={() => void signOut()}
            />
          </div>
        </aside>

        <main className="min-w-0 p-4 sm:p-7" id="main-content">
          <WorkspaceOutlet links={doctorNav} />
        </main>
      </div>
    </div>
  )
}
