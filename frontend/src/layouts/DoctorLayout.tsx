import { useState } from 'react'
import { Activity, AlertTriangle, BarChart3, Bell, Calendar, ClipboardList, FileText, LayoutDashboard, LogOut, MessageCircle, PauseCircle, SlidersHorizontal, Users } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ChangePasswordDialog } from '@/components/shared/ChangePasswordDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { WorkspaceOutlet } from '@/components/shared/WorkspaceOutlet'
import { StaffNavigation } from '@/components/shared/WorkspaceNavigation'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { useUnreadNotificationsCount } from '@/features/notifications/useUnreadCount'
import { ApiError, logout } from '@/services/apiClient'

const doctorNav = [
  { to: '/doctor', label: 'Tổng quan theo dõi', Icon: LayoutDashboard, end: true },
  { to: '/doctor/patients', label: 'Theo dõi bệnh nhân', Icon: Users, end: false },
  { to: '/doctor/declarations', label: 'Bệnh lý & Dị ứng', Icon: ClipboardList, end: false },
  { to: '/doctor/prescriptions', label: 'Phiếu thực đơn', Icon: FileText, end: false },
  { to: '/doctor/templates', label: 'Thực đơn mẫu', Icon: Activity, end: false },
  { to: '/doctor/foods', label: 'Kho món ăn', Icon: Activity, end: false },
  { to: '/doctor/corrections', label: 'Sửa nhật ký', Icon: SlidersHorizontal, end: false },
  { to: '/doctor/alerts', label: 'Cảnh báo chỉ số', Icon: AlertTriangle, end: false },
  { to: '/doctor/tracking-pauses', label: 'Tạm dừng theo dõi', Icon: PauseCircle, end: false },
  { to: '/doctor/appointments', label: 'Lịch hẹn khám', Icon: Calendar, end: false },
  { to: '/doctor/chat', label: 'Hội thoại bệnh nhân', Icon: MessageCircle, end: false },
  { to: '/doctor/notifications', label: 'Thông báo', Icon: Bell, end: false },
  { to: '/doctor/reports', label: 'Báo cáo', Icon: BarChart3, end: false },
]

export function DoctorLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const unreadCount = useUnreadNotificationsCount()
  const navLinks = doctorNav.map((item) => (item.to === '/doctor/notifications' ? { ...item, badge: unreadCount } : item))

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
        {/* Two-tone Sidebar (#1E5F54 upper / #123832 lower) */}
        <aside className="nc-doctor-sidebar flex min-w-0 flex-col lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start">
          <div className="space-y-2 bg-pine p-4 text-paper sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="nc-staff-brand"><Brand to="/doctor" /></div>
              <div className="flex items-center gap-1.5 lg:hidden">
                <ChangePasswordDialog
                  triggerClassName="nc-account-action"
                />
                <ConfirmDialog
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      className="nc-account-action"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      <span>Đăng xuất</span>
                    </Button>
                  }
                  title="Đăng xuất khỏi NutriCare?"
                  description="Bạn cần đăng nhập lại để tiếp tục."
                  confirmLabel="Đăng xuất"
                  onConfirm={() => void signOut()}
                />
              </div>
            </div>
            <p className="break-words text-sm font-semibold text-paper">{user?.fullName}</p>
          </div>

          <div className="flex min-h-0 flex-1 flex-col justify-between gap-4 bg-ink p-3 text-paper">
            <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
              <StaffNavigation label="Cổng bác sĩ" links={navLinks} vertical />
            </div>

            <div className="hidden flex-col gap-2.5 border-t border-white/10 pt-4 lg:flex">
              <div className="flex flex-wrap items-center gap-2">
                <ChangePasswordDialog
                  triggerClassName="nc-account-action"
                />
                <ConfirmDialog
                  trigger={
                    <button
                      type="button"
                      disabled={pending}
                      className="nc-account-action"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      <span>Đăng xuất</span>
                    </button>
                  }
                  title="Đăng xuất khỏi NutriCare?"
                  description="Bạn cần đăng nhập lại để tiếp tục."
                  confirmLabel="Đăng xuất"
                  onConfirm={() => void signOut()}
                />
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 p-4 sm:p-7" id="main-content">
          <WorkspaceOutlet links={doctorNav} />
        </main>
      </div>
    </div>
  )
}
