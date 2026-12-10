import { useState } from 'react'
import { Activity, AlertTriangle, BarChart3, Calendar, ClipboardList, FileText, LayoutDashboard, LogOut, MessageCircle, PauseCircle, SlidersHorizontal, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ChangePasswordDialog } from '@/components/shared/ChangePasswordDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/toastContext'
import { Button } from '@/components/ui/button'
import { ApiError, logout } from '@/services/apiClient'
import { DOCTOR_CASE_LIMIT } from '@/utils/format'

const doctorNav = [
  { to: '/doctor', label: 'Tổng quan theo dõi', Icon: LayoutDashboard, end: true },
  { to: '/doctor/declarations', label: 'Bệnh lý & Dị ứng', Icon: ClipboardList, end: false },
  { to: '/doctor/prescriptions', label: 'Phiếu thực đơn', Icon: FileText, end: false },
  { to: '/doctor/templates', label: 'Thực đơn mẫu', Icon: Activity, end: false },
  { to: '/doctor/foods', label: 'Kho món ăn', Icon: Activity, end: false },
  { to: '/doctor/corrections', label: 'Hiệu chỉnh 48h', Icon: SlidersHorizontal, end: false },
  { to: '/doctor/alerts', label: 'Cảnh báo chỉ số', Icon: AlertTriangle, end: false },
  { to: '/doctor/tracking-pauses', label: 'Tạm dừng theo dõi', Icon: PauseCircle, end: false },
  { to: '/doctor/appointments', label: 'Lịch hẹn khám', Icon: Calendar, end: false },
  { to: '/doctor/chat', label: 'Hội thoại bệnh nhân', Icon: MessageCircle, end: false },
  { to: '/doctor/reports', label: 'Báo cáo', Icon: BarChart3, end: false },
]

export function DoctorLayout() {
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

  return (
    <div className="min-h-dvh bg-cream-deep p-3 pb-20 sm:p-6 md:pb-8">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      <div className="mx-auto grid min-h-[760px] max-w-7xl overflow-hidden rounded-3xl border border-input bg-cream shadow-xl lg:grid-cols-12">
        {/* Two-tone Sidebar (#1E5F54 upper / #123832 lower) */}
        <aside className="flex flex-col lg:col-span-3">
          <div className="space-y-3 bg-pine p-5 text-paper sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-full bg-paper text-sm font-extrabold text-ink">
                  N
                </span>
                <span className="text-lg font-extrabold tracking-tight">NutriCare BS</span>
              </div>
              <div className="flex items-center gap-1.5 lg:hidden">
                <ChangePasswordDialog
                  label="Đổi MK"
                  triggerClassName="inline-flex min-h-9 items-center gap-1 rounded-full border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-bold text-paper transition hover:bg-white/25"
                />
                <ConfirmDialog
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      className="min-h-9 rounded-full border-white/25 bg-white/15 px-3 py-1.5 text-xs text-paper hover:bg-white/25"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      <span>Thoát</span>
                    </Button>
                  }
                  title="Đăng xuất khỏi NutriCare?"
                  description="Bạn cần đăng nhập lại để tiếp tục."
                  confirmLabel="Đăng xuất"
                  onConfirm={() => void signOut()}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
              <div className="text-xs font-semibold text-[#D5EFE6]">Bác sĩ phụ trách</div>
              <div className="mt-0.5 truncate text-sm font-bold text-white">{user?.fullName ?? 'Cổng bác sĩ'}</div>
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A7DFCE]">
                <Users size={13} aria-hidden="true" />
                <span>Định mức tối đa: {DOCTOR_CASE_LIMIT} ca (BR-01)</span>
              </div>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-5 bg-ink p-4 text-paper sm:p-6">
            <nav aria-label="Cổng bác sĩ" className="flex gap-1.5 overflow-x-auto lg:flex-col">
              {doctorNav.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition lg:w-full ${
                      isActive ? 'bg-pine text-white shadow-xs' : 'text-[#D5EFE6] hover:bg-white/10'
                    }`
                  }
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="hidden flex-col gap-2.5 border-t border-white/10 pt-4 lg:flex">
              <span className="text-xs font-semibold text-[#A7DFCE]">Cổng bác sĩ • BR-01 ({DOCTOR_CASE_LIMIT} ca)</span>
              <div className="flex flex-wrap items-center gap-2">
                <ChangePasswordDialog
                  triggerClassName="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-paper transition hover:bg-white/20"
                />
                <ConfirmDialog
                  trigger={
                    <button
                      type="button"
                      disabled={pending}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-paper transition hover:bg-white/20"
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

        <main className="min-w-0 p-5 sm:p-8 lg:col-span-9" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
