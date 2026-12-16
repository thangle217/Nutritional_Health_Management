import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, LayoutDashboard, LogOut, Settings, ShieldAlert, Users, Utensils } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '@/app/authContext'
import { ChangePasswordDialog } from '@/components/shared/ChangePasswordDialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/toastContext'
import { adminOpsApi } from '@/features/admin-ops/api'
import { adminUsersApi } from '@/features/admin-users/api'
import { ApiError, logout } from '@/services/apiClient'
import { formatVietnamDate } from '@/utils/format'

const adminNav = [
  { to: '/admin', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Tài khoản', Icon: Users, end: false },
  { to: '/admin/foods', label: 'Nhóm thực phẩm', Icon: Utensils, end: false },
  { to: '/admin/settings', label: 'Cấu hình', Icon: Settings, end: false },
  { to: '/admin/audit-logs', label: 'Nhật ký kiểm toán', Icon: ShieldAlert, end: false },
  { to: '/admin/reports', label: 'Báo cáo', Icon: FileSpreadsheet, end: false },
]

export function AdminLayout() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [pending, setPending] = useState(false)

  const usersSummary = useQuery({
    queryKey: ['admin-users-summary'],
    queryFn: adminUsersApi.summary,
    enabled: user?.role === 'ADMIN',
  })

  const opsSummary = useQuery({
    queryKey: ['admin-ops-summary'],
    queryFn: adminOpsApi.summary,
    enabled: user?.role === 'ADMIN',
  })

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
                  <div className="text-xs font-semibold text-[#A7DFCE]">Trung tâm Quản trị Hệ thống</div>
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
                  description="Bạn cần đăng nhập lại để tiếp tục quản trị hệ thống."
                  confirmLabel="Đăng xuất"
                  onConfirm={() => void signOut()}
                />
              </div>
            </div>

            <nav
              aria-label="Cổng quản trị"
              className="flex flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-white/10 p-1.5"
            >
              {adminNav.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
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
              <div className="text-xs font-semibold text-[#CBEAE0]">Quản lý tài khoản</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {usersSummary.data ? `${usersSummary.data.totalUsers} tài khoản` : '4 Vai trò'}
              </div>
              <div className="mt-1 text-xs text-[#A7DFCE]">
                {usersSummary.data
                  ? `${usersSummary.data.activeUsers} hoạt động · ${usersSummary.data.pendingApprovalUsers} chờ duyệt`
                  : 'Phân quyền & đồng bộ clinician'}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Nhân sự y tế &amp; Ca theo dõi</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {usersSummary.data
                  ? `${usersSummary.data.headDoctorCount + usersSummary.data.doctorCount} bác sĩ`
                  : 'Nhân sự khoa'}
              </div>
              <div className="mt-1 text-xs text-[#A7DFCE]">
                {usersSummary.data
                  ? `${usersSummary.data.activeTrackingAssignments} ca đang theo dõi · ${usersSummary.data.patientCount} bệnh nhân`
                  : 'Đồng bộ nhân sự & giới hạn 30 ca'}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Tham số &amp; Tác vụ 24h</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {opsSummary.data ? `${opsSummary.data.settingsCount} tham số` : 'Ngưỡng y khoa'}
              </div>
              <div className="mt-1 text-xs text-[#A7DFCE]">
                {opsSummary.data
                  ? `${opsSummary.data.operationsLast24h} tác vụ nền (${opsSummary.data.failedOperationsLast24h} lỗi)`
                  : 'Sinh hiệu & nhắc nhở tự động'}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#1B4D45] p-5">
              <div className="text-xs font-semibold text-[#CBEAE0]">Kiểm toán bảo mật</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {opsSummary.data ? `${opsSummary.data.auditEventsLast24h} sự kiện` : 'Nhật ký kiểm toán'}
              </div>
              <div className="mt-1 text-xs text-[#A7DFCE]">
                {usersSummary.data
                  ? `${usersSummary.data.lockedOrSuspendedUsers} tài khoản đang khóa / tạm ngưng`
                  : 'Ghi vết mọi thao tác nhạy cảm'}
              </div>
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
