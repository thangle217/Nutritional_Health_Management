import { useQuery } from '@tanstack/react-query'
import { ShieldCheck, Stethoscope, UserCheck, Users, Utensils } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { adminUsersApi } from './api'

export function AdminUsersWidget() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin-users-summary'],
    queryFn: adminUsersApi.summary,
  })

  return (
    <article className="feature-card grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
          <Users size={18} className="text-pine" aria-hidden="true" />
          Tài khoản &amp; Phân quyền
        </h2>
        {data && data.pendingApprovalUsers > 0 && (
          <StatusBadge label={`${data.pendingApprovalUsers} chờ duyệt`} tone="warning" />
        )}
      </div>

      {isPending && <p className="text-sm text-quiet">Đang tải thống kê tài khoản…</p>}
      {isError && <p className="text-sm text-quiet">Chưa tải được thống kê tài khoản.</p>}

      {data && (
        <div className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-quiet">
              <UserCheck size={14} aria-hidden="true" /> Hoạt động / Tổng
            </p>
            <p className="mt-1 text-lg font-extrabold text-ink">
              {data.activeUsers} / {data.totalUsers}
            </p>
          </div>
          <div className="rounded-xl bg-accent/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-quiet">
              <Stethoscope size={14} aria-hidden="true" /> Nhân sự y tế
            </p>
            <p className="mt-1 text-lg font-extrabold text-ink">
              {data.headDoctorCount + data.doctorCount}
              <span className="ml-1 text-xs font-semibold text-quiet">
                ({data.headDoctorCount} TK · {data.doctorCount} BS)
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-cream-soft p-3">
            <p className="text-xs font-semibold text-quiet">Bệnh nhân</p>
            <p className="mt-1 text-lg font-extrabold text-ink">
              {data.patientCount}
              <span className="ml-1 text-xs font-semibold text-pine">
                ({data.activeTrackingAssignments} đang theo dõi)
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-cream-soft p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-quiet">
              <ShieldCheck size={14} aria-hidden="true" /> Khóa / Tạm ngưng
            </p>
            <p className="mt-1 text-lg font-extrabold text-ink">{data.lockedOrSuspendedUsers}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild>
          <Link to="/admin/users">
            <Users size={16} aria-hidden="true" />
            Quản lý tài khoản
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/admin/foods">
            <Utensils size={16} aria-hidden="true" />
            Nhóm thực phẩm
          </Link>
        </Button>
      </div>
    </article>
  )
}
