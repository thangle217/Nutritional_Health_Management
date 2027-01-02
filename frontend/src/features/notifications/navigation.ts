import { roleHome } from '@/routes/rolePaths'
import type { CurrentUser } from '@/types/auth'

export interface NotificationTarget {
  to: string
  label: string
}

export function resolveNotificationTarget(
  kind: string,
  user: CurrentUser,
): NotificationTarget {
  const fullPatient = user.role === 'PATIENT' && user.portalAccess === 'FULL'
  const fallback: NotificationTarget = {
    to: roleHome[user.role],
    label: 'Về trang tổng quan',
  }

  switch (kind) {
    case 'MESSAGE':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/chat', label: 'Mở hội thoại' } : fallback
      }
      if (user.role === 'DOCTOR') return { to: '/doctor/chat', label: 'Mở hội thoại' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/chat', label: 'Mở hội thoại' }
      return fallback

    case 'TRANSFER':
      if (user.role === 'DOCTOR') return { to: '/doctor/alerts', label: 'Xem cảnh báo' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/alerts', label: 'Xem cảnh báo' }
      return fallback

    case 'ALERT':
      if (user.role === 'DOCTOR') return { to: '/doctor/alerts', label: 'Xem cảnh báo' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/alerts', label: 'Xem cảnh báo' }
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/metrics', label: 'Xem sinh hiệu' } : fallback
      }
      if (user.role === 'ADMIN') return { to: '/admin/audit-logs', label: 'Xem nhật ký kiểm toán' }
      return fallback

    case 'APPOINTMENT':
      if (user.role === 'PATIENT') return { to: '/patient/appointments', label: 'Xem lịch hẹn' }
      if (user.role === 'DOCTOR') return { to: '/doctor/appointments', label: 'Xem lịch khám' }
      if (user.role === 'HEAD_DOCTOR') {
        return { to: '/head-doctor/appointments', label: 'Xem hàng đợi lịch khám' }
      }
      return fallback

    case 'SAFETY_REVIEW':
      if (user.role === 'DOCTOR') return { to: '/doctor/declarations', label: 'Rà soát dị ứng' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/declarations', label: 'Rà soát dị ứng' }
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/declarations', label: 'Xem khai báo' } : fallback
      }
      return fallback

    case 'JOURNAL_SUBMITTED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/journal', label: 'Xem nhật ký' } : fallback
      }
      if (user.role === 'DOCTOR') return { to: '/doctor/patients', label: 'Xem nhật ký bệnh nhân' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/patients', label: 'Xem nhật ký bệnh nhân' }
      return fallback

    case 'JOURNAL_NOT_SUBMITTED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/journal', label: 'Ghi nhật ký ngay' } : fallback
      }
      if (user.role === 'DOCTOR') return { to: '/doctor/patients', label: 'Theo dõi bệnh nhân' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/patients', label: 'Theo dõi bệnh nhân' }
      return fallback

    case 'MISSED_DATA_REMINDER':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/journal', label: 'Cập nhật nhật ký' } : fallback
      }
      if (user.role === 'DOCTOR') return { to: '/doctor/patients', label: 'Theo dõi bệnh nhân' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/patients', label: 'Theo dõi bệnh nhân' }
      return fallback

    case 'AUTO_SUSPENDED':
      if (user.role === 'PATIENT') {
        return { to: '/patient/appointments?tab=pauses', label: 'Xem tạm dừng theo dõi' }
      }
      if (user.role === 'DOCTOR') {
        return { to: '/doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' }
      }
      if (user.role === 'HEAD_DOCTOR') {
        return { to: '/head-doctor/assignments', label: 'Quản lý phân công' }
      }
      return fallback

    case 'PAUSE_REQUESTED':
    case 'PAUSE_APPROVED':
    case 'PAUSE_REJECTED':
    case 'PAUSE_WITHDRAWN':
    case 'PAUSE_STARTED':
    case 'ASSIGNMENT_RESUMED':
    case 'ASSIGNMENT_WAITING_CAPACITY':
      if (user.role === 'PATIENT') {
        return { to: '/patient/appointments?tab=pauses', label: 'Xem tạm dừng theo dõi' }
      }
      if (user.role === 'DOCTOR') {
        return { to: '/doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' }
      }
      if (user.role === 'HEAD_DOCTOR') {
        return { to: '/head-doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' }
      }
      return fallback

    case 'INTAKE_SUBMITTED':
    case 'INTAKE_WITHDRAWN':
      if (user.role === 'HEAD_DOCTOR') {
        return { to: '/head-doctor/intake-queue', label: 'Xem hàng đợi tiếp nhận' }
      }
      return fallback

    case 'INTAKE_VERIFIED':
    case 'INTAKE_NEEDS_INFORMATION':
    case 'INTAKE_DECLINED':
      if (user.role === 'PATIENT') {
        return {
          to: '/patient/intake',
          label: kind === 'INTAKE_NEEDS_INFORMATION' ? 'Bổ sung hồ sơ tiếp nhận' : 'Xem hồ sơ tiếp nhận',
        }
      }
      return fallback

    case 'ASSIGNMENT_CREATED':
    case 'ASSIGNMENT_TRANSFERRED':
      if (user.role === 'DOCTOR') return { to: '/doctor/patients', label: 'Xem bệnh nhân phụ trách' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/assignments', label: 'Quản lý phân công' }
      return fallback

    case 'DECLARATION_SUBMITTED':
      if (user.role === 'DOCTOR') return { to: '/doctor/declarations', label: 'Duyệt khai báo' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/declarations', label: 'Duyệt khai báo' }
      return fallback

    case 'DECLARATION_REVIEWED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/declarations', label: 'Xem khai báo' } : fallback
      }
      return fallback

    case 'FOOD_PROPOSED':
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/catalog-reviews', label: 'Duyệt món ăn' }
      return fallback

    case 'FOOD_APPROVED':
    case 'FOOD_REJECTED':
      if (user.role === 'DOCTOR') return { to: '/doctor/foods', label: 'Xem kho món ăn' }
      return fallback

    case 'FOOD_STATUS_CHANGED':
      if (user.role === 'DOCTOR') return { to: '/doctor/prescriptions', label: 'Kiểm tra phiếu thực đơn' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/prescriptions', label: 'Kiểm tra phiếu thực đơn' }
      return fallback

    case 'TEMPLATE_PROPOSED':
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/templates', label: 'Duyệt thực đơn mẫu' }
      return fallback

    case 'TEMPLATE_APPROVED':
    case 'TEMPLATE_REJECTED':
      if (user.role === 'DOCTOR') return { to: '/doctor/templates', label: 'Xem thực đơn mẫu' }
      return fallback

    case 'PRESCRIPTION_PUBLISHED':
    case 'PRESCRIPTION_CLOSED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/prescription', label: 'Xem thực đơn' } : fallback
      }
      return fallback

    case 'CORRECTION_REQUESTED':
      if (user.role === 'DOCTOR') return { to: '/doctor/corrections', label: 'Xem yêu cầu sửa nhật ký' }
      if (user.role === 'HEAD_DOCTOR') return { to: '/head-doctor/corrections', label: 'Xem yêu cầu sửa nhật ký' }
      return fallback

    case 'CORRECTION_APPROVED':
    case 'CORRECTION_REJECTED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/corrections', label: 'Xem yêu cầu sửa nhật ký' } : fallback
      }
      return fallback

    case 'ALERT_ACKNOWLEDGED':
    case 'ALERT_RESOLVED':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/metrics', label: 'Xem sinh hiệu' } : fallback
      }
      return fallback

    case 'PRESCRIPTION_DUE':
      if (user.role === 'PATIENT') {
        return fullPatient ? { to: '/patient/prescription', label: 'Xem thực đơn' } : fallback
      }
      if (user.role === 'DOCTOR') {
        return { to: '/doctor/prescriptions', label: 'Xem phiếu thực đơn' }
      }
      if (user.role === 'HEAD_DOCTOR') {
        return { to: '/head-doctor/prescriptions', label: 'Xem phiếu thực đơn' }
      }
      return fallback

    default:
      return fallback
  }
}
