import { useState } from 'react'
import { Bell, BookOpen, Calendar, ClipboardList, Ellipsis, Heart, LayoutDashboard, LogOut, MessageCircle, TrendingUp, User, Utensils } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { WorkspaceMenu } from '@/components/shared/WorkspaceNavigation'
import { WorkspaceOutlet } from '@/components/shared/WorkspaceOutlet'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { useUnreadNotificationsCount } from '@/features/notifications/useUnreadCount'
import { ApiError, logout } from '@/services/apiClient'

const dockLinks = [
  { to: '/patient', label: 'Tổng quan', shortLabel: 'Tổng quan', Icon: LayoutDashboard, end: true, fullOnly: false },
  { to: '/patient/intake', label: 'Tiếp nhận', shortLabel: 'Tiếp nhận', Icon: ClipboardList, end: false, fullOnly: false },
  { to: '/patient/prescription', label: 'Thực đơn', shortLabel: 'Thực đơn', Icon: Utensils, end: false, fullOnly: true },
  { to: '/patient/metrics', label: 'Sinh hiệu', shortLabel: 'Sinh hiệu', Icon: Heart, end: false, fullOnly: true },
  { to: '/patient/journal', label: 'Nhật ký', shortLabel: 'Nhật ký', Icon: BookOpen, end: false, fullOnly: true },
  { to: '/patient/progress', label: 'Tiến độ', shortLabel: 'Tiến độ', Icon: TrendingUp, end: false, fullOnly: true },
  { to: '/patient/appointments', label: 'Lịch hẹn & Tạm dừng', shortLabel: 'Lịch hẹn', Icon: Calendar, end: false, fullOnly: false },
  { to: '/patient/chat', label: 'Tin nhắn', shortLabel: 'Tin nhắn', Icon: MessageCircle, end: false, fullOnly: true },
  { to: '/patient/profile', label: 'Hồ sơ', shortLabel: 'Hồ sơ', Icon: User, end: false, fullOnly: false },
  { to: '/patient/notifications', label: 'Thông báo', shortLabel: 'Thông báo', Icon: Bell, end: false, fullOnly: false },
  { to: '/patient/declarations', label: 'Bệnh lý và dị ứng', shortLabel: 'Khai báo', Icon: ClipboardList, end: false, fullOnly: true },
  { to: '/patient/corrections', label: 'Sửa nhật ký đã gửi', shortLabel: 'Sửa nhật ký', Icon: BookOpen, end: false, fullOnly: true },
  { to: '/patient/foods', label: 'Tra cứu món ăn', shortLabel: 'Tra cứu món', Icon: Utensils, end: false, fullOnly: true },
]

const fullPrimary = ['/patient', '/patient/journal', '/patient/metrics', '/patient/appointments']
const limitedPrimary = ['/patient', '/patient/intake', '/patient/appointments', '/patient/profile']

export function PatientLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const unreadCount = useUnreadNotificationsCount()
  const full = user?.portalAccess === 'FULL'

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

  const visibleDock = dockLinks
    .filter((item) => full || !item.fullOnly)
    .map((item) => (item.to === '/patient/notifications' ? { ...item, badge: unreadCount } : item))
  const mobilePaths = full ? fullPrimary : limitedPrimary
  const desktopPaths = full ? [...fullPrimary, '/patient/prescription'] : limitedPrimary
  const primaryMobile = mobilePaths.flatMap((path) => visibleDock.filter(({ to }) => to === path))
  const primaryDesktop = desktopPaths.flatMap((path) => visibleDock.filter(({ to }) => to === path))
  const showAccess = !full || pathname.replace(/\/$/, '') === '/patient'

  return (
    <div className="page-frame portal-frame nc-patient-portal">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>

      {/* Desktop Top Header with Center Floating Icon Dock */}
      <header className="portal-header">
        <div className="shell flex items-center justify-between gap-3">
          <Brand to="/patient" />

          <nav aria-label="Cổng bệnh nhân" className="nc-patient-desktop">
            {primaryDesktop.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end}>{label}</NavLink>
            ))}
            <WorkspaceMenu label="Thêm" links={visibleDock.filter(({ to }) => !desktopPaths.includes(to))} />
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden text-right text-sm sm:block">
              <p className="nc-patient-name font-bold">{user?.fullName}</p>
            </div>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="outline" disabled={pending} aria-label="Đăng xuất">
                  <LogOut size={16} aria-hidden="true" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </Button>
              }
              title="Đăng xuất khỏi NutriCare?"
              description="Bạn cần đăng nhập lại để tiếp tục theo dõi dinh dưỡng."
              confirmLabel="Đăng xuất"
              onConfirm={() => void signOut()}
            />
          </div>
        </div>
      </header>

      <nav aria-label="Điều hướng di động" className="nc-patient-mobile">
        {primaryMobile.map(({ to, shortLabel, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} aria-hidden="true" className="shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight font-bold whitespace-nowrap">{shortLabel}</span>
          </NavLink>
        ))}
        <WorkspaceMenu label="Thêm" icon={Ellipsis} links={visibleDock.filter(({ to }) => !mobilePaths.includes(to))} />
      </nav>

      <main className="shell portal-main py-6" id="main-content">
        {showAccess && <div className="workspace-access">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge label={full ? 'Cổng đầy đủ' : 'Cổng hạn chế'} tone={full ? 'success' : 'info'} />
            <p className="text-sm text-[#2A3F3A]">
              {full
                ? 'Bạn đã có bác sĩ theo dõi.'
                : 'Hoàn tất tiếp nhận và chờ phân công bác sĩ để dùng các công cụ theo dõi.'}
            </p>
          </div>
          {!full && (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline">
                <Link to={user?.phoneVerified ? '/patient/intake' : '/verify-phone'}>
                  {user?.phoneVerified ? 'Xem tiếp nhận' : 'Xác minh số điện thoại'}
                </Link>
              </Button>
            </div>
          )}
        </div>}
        <WorkspaceOutlet links={visibleDock} />
      </main>
    </div>
  )
}
