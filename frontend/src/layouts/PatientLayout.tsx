import { useState } from 'react'
import { BookOpen, Calendar, ClipboardList, Heart, LayoutDashboard, LogOut, MessageCircle, TrendingUp, User, Utensils } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Brand } from '@/components/Brand'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ApiError, logout } from '@/services/apiClient'

const dockLinks = [
  { to: '/patient', label: 'Tổng quan', shortLabel: 'Tổng quan', Icon: LayoutDashboard, end: true, fullOnly: false },
  { to: '/patient/intake', label: 'Tiếp nhận', shortLabel: 'Tiếp nhận', Icon: ClipboardList, end: false, fullOnly: false },
  { to: '/patient/prescription', label: 'Thực đơn', shortLabel: 'Thực đơn', Icon: Utensils, end: false, fullOnly: true },
  { to: '/patient/metrics', label: 'Sinh hiệu', shortLabel: 'Sinh hiệu', Icon: Heart, end: false, fullOnly: true },
  { to: '/patient/journal', label: 'Nhật ký', shortLabel: 'Nhật ký', Icon: BookOpen, end: false, fullOnly: true },
  { to: '/patient/progress', label: 'Tiến độ', shortLabel: 'Tiến độ', Icon: TrendingUp, end: false, fullOnly: true },
  { to: '/patient/appointments', label: 'Lịch hẹn', shortLabel: 'Lịch hẹn', Icon: Calendar, end: false, fullOnly: false },
  { to: '/patient/chat', label: 'Tin nhắn', shortLabel: 'Tin nhắn', Icon: MessageCircle, end: false, fullOnly: true },
  { to: '/patient/profile', label: 'Hồ sơ', shortLabel: 'Hồ sơ', Icon: User, end: false, fullOnly: false },
]

export function PatientLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)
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

  const visibleDock = dockLinks.filter((item) => full || !item.fullOnly)

  return (
    <div className="page-frame portal-frame">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>

      {/* Desktop Top Header with Center Floating Icon Dock */}
      <header className="portal-header">
        <div className="shell flex items-center justify-between gap-3">
          <Brand to="/patient" />

          <nav aria-label="Cổng bệnh nhân" className="patient-dock hidden max-w-[60vw] overflow-x-auto md:inline-flex">
            {visibleDock.map(({ to, label, Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={label}
                aria-label={label}
                className={({ isActive }) => `patient-dock-item shrink-0 ${isActive ? 'active' : ''}`}
              >
                <Icon size={19} aria-hidden="true" />
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden text-right text-sm sm:block">
              <p className="font-bold text-ink">{user?.fullName}</p>
              <p className="text-xs font-semibold text-pine">Cổng bệnh nhân</p>
            </div>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="outline" disabled={pending}>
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

      {/* Mobile Bottom Tab Bar with horizontal scroll so no item is dropped */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around gap-1 overflow-x-auto border-t border-white/10 bg-ink px-2 py-1.5 md:hidden"
      >
        {visibleDock.map(({ to, shortLabel, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-bottom-item shrink-0 min-w-[3.75rem] ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} aria-hidden="true" className="shrink-0" />
            <span className="mt-0.5 text-[10px] leading-tight font-bold whitespace-nowrap">{shortLabel}</span>
          </NavLink>
        ))}
      </nav>

      <main className="shell portal-main py-6" id="main-content">
        <div className="portal-banner">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge label={full ? 'Cổng đầy đủ' : 'Cổng hạn chế'} tone={full ? 'success' : 'info'} />
            <p className="text-sm text-[#2A3F3A]">
              {full
                ? 'Bạn đã được phân công bác sĩ theo dõi và mở toàn bộ tính năng điều trị.'
                : 'Bạn sẽ có quyền truy cập đầy đủ sau khi hoàn tất xác minh và được phân công bác sĩ.'}
            </p>
          </div>
          {!full && (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" className="min-h-9 px-3.5 py-1.5 text-xs">
                <Link to="/onboarding">Hồ sơ ban đầu</Link>
              </Button>
              {!user?.phoneVerified && (
                <Button asChild className="min-h-9 px-3.5 py-1.5 text-xs">
                  <Link to="/verify-phone">Xác minh SĐT</Link>
                </Button>
              )}
            </div>
          )}
        </div>
        <Outlet />
      </main>
    </div>
  )
}
