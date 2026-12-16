import { useState } from 'react'
import { AlertTriangle, BarChart3, Calendar, ClipboardCheck, LayoutDashboard, LogOut, ShieldCheck, SlidersHorizontal, UserCheck, Utensils } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ChangePasswordDialog } from '@/components/shared/ChangePasswordDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/toastContext'
import { ApiError, logout } from '@/services/apiClient'
import { DOCTOR_CASE_LIMIT, formatVietnamDate } from '@/utils/format'

const headNav = [
  { to: '/head-doctor', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
  { to: '/head-doctor/intake-queue', label: 'Tiếp nhận', Icon: ClipboardCheck, end: false },
  { to: '/head-doctor/assignments', label: 'Phân công', Icon: UserCheck, end: false },
  { to: '/head-doctor/catalog-reviews', label: 'Duyệt món', Icon: Utensils, end: false },
  { to: '/head-doctor/templates', label: 'Thực đơn mẫu', Icon: Utensils, end: false },
  { to: '/head-doctor/alerts', label: 'Cảnh báo', Icon: AlertTriangle, end: false },
  { to: '/head-doctor/thresholds', label: 'Ngưỡng chỉ số', Icon: SlidersHorizontal, end: false },
  { to: '/head-doctor/appointments', label: 'Lịch khám', Icon: Calendar, end: false },
  { to: '/head-doctor/reports', label: 'Báo cáo', Icon: BarChart3, end: false },
]

export function HeadDoctorLayout() {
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
    <div className="min-h-dvh bg-cream pb-16">
      <a className="skip-link" href="#main-content">
        Đến nội dung
      </a>
      {/* High-contrast Deep Pine Header (#123832 / #1B4D45) */}
      <div className="bg-ink px-4 pt-5 pb-9 text-paper sm:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex shrink-0 items-center gap-3">
                <div className="grid size-10 place-items-center rounded-full bg-paper font-extrabold text-ink">N</div>
                <div>
                  <div className="text-base leading-tight font-bold">NutriCare</div>
                  <div className="text-xs font-semibold text-[#A7DFCE]">Khoa Dinh dưỡng • Cổng trưởng khoa</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="hidden text-right text-xs sm:block">
                  <div className="font-bold text-white">{user?.fullName}</div>
                  <div className="text-[#A7DFCE]">{formatVietnamDate(new Date())}</div>
                </div>
                <ChangePasswordDialog />
                <ConfirmDialog
                  trigger={
                    <button
                      type="button"
                      disabled={pending}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-4 py-2 text-xs font-bold text-paper transition hover:bg-white/20"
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
            </div>

            <nav
              aria-label="Cổng trưởng khoa"
              className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-white/10 p-1.5"
            >
              {headNav.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                      isActive ? 'bg-paper font-bold text-ink' : 'text-[#E6F4EE] hover:bg-white/10'
                    }`
                  }
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </header>

          {/* 4 KPI Summary Cards on #1B4D45 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Định mức bác sĩ</div>
              <div className="mt-1 text-2xl font-extrabold text-white tabular-nums">{DOCTOR_CASE_LIMIT} ca / BS</div>
              <div className="mt-1 text-xs text-[#A7DFCE]">Giới hạn ca đang theo dõi hiệu lực</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Tiếp nhận bệnh nhân</div>
              <div className="mt-1 text-2xl font-extrabold text-white">Hàng đợi duyệt</div>
              <div className="mt-1 text-xs text-[#A7DFCE]">Xác minh hồ sơ & minh chứng</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Phê duyệt thực phẩm</div>
              <div className="mt-1 text-2xl font-extrabold text-white">Chuẩn y khoa</div>
              <div className="mt-1 text-xs text-[#A7DFCE]">Kiểm soát dinh dưỡng & natri</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#CBEAE0]">
                <span>Trạng thái cổng</span>
                <ShieldCheck size={15} className="text-[#4ADE80]" aria-hidden="true" />
              </div>
              <div className="mt-1 text-2xl font-extrabold text-white">Trực tuyến</div>
              <div className="mt-1 text-xs text-[#A7DFCE]">Đồng bộ phân công toàn khoa</div>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-8" id="main-content">
        <Outlet />
      </main>
    </div>
  )
}
