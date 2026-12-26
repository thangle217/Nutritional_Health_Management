import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/app/authContext'
import { Button } from '@/components/ui/button'
import { ErrorState, ForbiddenState, LoadingState } from '@/components/ViewState'
import { apiClient } from '@/services/apiClient'
import type { Role } from '@/types/auth'
import { roleHome } from './rolePaths'

export function RoleGuard({ role }: { role: Role }) {
  const { user, loading, error, retry } = useAuth()
  const location = useLocation()
  if (loading) return <main className="shell py-12"><LoadingState /></main>
  if (!user && error) return <main className="shell py-12"><ErrorState message={error} onRetry={retry} /></main>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (user.role !== role) return <main className="shell py-12"><ForbiddenState home={roleHome[user.role]} /></main>
  return <Outlet />
}

export function FullPortalGuard({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth()
  const isLimited = user?.role === 'PATIENT' && user.portalAccess !== 'FULL'
  const shouldCheckIntake = Boolean(isLimited && user?.phoneVerified)
  const [hasSubmittedIntake, setHasSubmittedIntake] = useState(false)

  useEffect(() => {
    if (!shouldCheckIntake) return
    const controller = new AbortController()
    void apiClient<Array<{ status: string }>>('/intake-requests', { signal: controller.signal })
      .then(items => {
        if (!controller.signal.aborted && Array.isArray(items)) {
          setHasSubmittedIntake(items.some(item => item.status === 'SUBMITTED' || item.status === 'VERIFIED'))
        }
      })
      .catch(() => {
        // Keep default step display if intake status cannot be fetched
      })
    return () => controller.abort()
  }, [shouldCheckIntake])

  if (isLimited && user) {
    const needsPhone = !user.phoneVerified
    const intakeDone = !needsPhone && hasSubmittedIntake
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-[#fcd34d] bg-[#fef3c7]/60 p-6 text-ink sm:p-8" role="status">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 shrink-0 text-amber-800" size={22} aria-hidden="true" />
          <div className="space-y-3">
            <h1 className="text-xl font-extrabold">Tính năng theo dõi dinh dưỡng chưa được mở khóa</h1>
            <p className="text-sm leading-relaxed text-[#2A3F3A]">
              Bạn đang ở <strong>Cổng hạn chế</strong>. Để sử dụng nhật ký ăn uống, ghi nhận sinh hiệu, thực đơn bác sĩ,
              hội thoại và các công cụ theo dõi chuyên sâu, bạn cần hoàn tất:
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[#2A3F3A]">
              <li className={user.phoneVerified ? 'line-through opacity-75' : 'font-semibold'}>
                Xác minh số điện thoại qua mã OTP
              </li>
              <li className={intakeDone ? 'line-through opacity-75' : (!needsPhone ? 'font-semibold' : undefined)}>
                Gửi hồ sơ tiếp nhận khám dinh dưỡng
              </li>
              <li className={intakeDone ? 'font-semibold' : undefined}>
                Chờ Trưởng khoa duyệt hồ sơ và phân công bác sĩ theo dõi
              </li>
            </ol>
            <div className="flex flex-wrap gap-2 pt-2">
              {needsPhone ? (
                <Button asChild><Link to="/verify-phone">Xác minh số điện thoại</Link></Button>
              ) : (
                <Button asChild><Link to="/patient/intake">Xem hồ sơ tiếp nhận</Link></Button>
              )}
              <Button asChild variant="outline"><Link to="/patient">Về trang tổng quan</Link></Button>
            </div>
          </div>
        </div>
      </section>
    )
  }
  return children ? <>{children}</> : <Outlet />
}
