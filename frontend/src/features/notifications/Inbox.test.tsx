import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import type { CurrentUser } from '@/types/auth'
import { Inbox } from './Inbox'
import { resolveNotificationTarget } from './navigation'

afterEach(() => vi.unstubAllGlobals())

function makeUser(overrides: Partial<CurrentUser>): CurrentUser {
  return {
    userId: 'u-1',
    role: 'PATIENT',
    patientId: 'u-1',
    clinicianId: null,
    fullName: 'Người dùng test',
    email: 'user@nhom12.local',
    phoneVerified: true,
    portalAccess: 'FULL',
    ...overrides,
  }
}

describe('notification navigation', () => {
  it('maps notification kinds cleanly per role and protects LIMITED patients from full-only routes', () => {
    const fullPatient = makeUser({ role: 'PATIENT', portalAccess: 'FULL' })
    const limitedPatient = makeUser({ role: 'PATIENT', portalAccess: 'LIMITED' })
    const doctor = makeUser({ role: 'DOCTOR', patientId: null, clinicianId: 'd-1', portalAccess: null })
    const headDoctor = makeUser({ role: 'HEAD_DOCTOR', patientId: null, clinicianId: 'h-1', portalAccess: null })
    const admin = makeUser({ role: 'ADMIN', patientId: null, clinicianId: null, portalAccess: null })

    expect(resolveNotificationTarget('MESSAGE', fullPatient)).toEqual({ to: '/patient/chat', label: 'Mở hội thoại' })
    expect(resolveNotificationTarget('MESSAGE', limitedPatient)).toEqual({ to: '/patient', label: 'Về trang tổng quan' })
    expect(resolveNotificationTarget('JOURNAL_NOT_SUBMITTED', limitedPatient)).toEqual({ to: '/patient', label: 'Về trang tổng quan' })
    expect(resolveNotificationTarget('PRESCRIPTION_DUE', fullPatient)).toEqual({ to: '/patient/prescription', label: 'Xem thực đơn' })
    expect(resolveNotificationTarget('APPOINTMENT', doctor)).toEqual({ to: '/doctor/appointments', label: 'Xem lịch khám' })
    expect(resolveNotificationTarget('AUTO_SUSPENDED', doctor)).toEqual({ to: '/doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' })
    expect(resolveNotificationTarget('PAUSE_REQUESTED', doctor)).toEqual({ to: '/doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' })
    expect(resolveNotificationTarget('PAUSE_APPROVED', fullPatient)).toEqual({ to: '/patient/appointments?tab=pauses', label: 'Xem tạm dừng theo dõi' })
    expect(resolveNotificationTarget('ASSIGNMENT_RESUMED', headDoctor)).toEqual({ to: '/head-doctor/tracking-pauses', label: 'Xem tạm dừng & phục hồi' })
    expect(resolveNotificationTarget('INTAKE_NEEDS_INFORMATION', limitedPatient)).toEqual({ to: '/patient/intake', label: 'Bổ sung hồ sơ tiếp nhận' })
    expect(resolveNotificationTarget('INTAKE_SUBMITTED', headDoctor)).toEqual({ to: '/head-doctor/intake-queue', label: 'Xem hàng đợi tiếp nhận' })
    expect(resolveNotificationTarget('DECLARATION_SUBMITTED', doctor)).toEqual({ to: '/doctor/declarations', label: 'Duyệt khai báo' })
    expect(resolveNotificationTarget('FOOD_PROPOSED', headDoctor)).toEqual({ to: '/head-doctor/catalog-reviews', label: 'Duyệt món ăn' })
    expect(resolveNotificationTarget('FOOD_APPROVED', doctor)).toEqual({ to: '/doctor/foods', label: 'Xem kho món ăn' })
    expect(resolveNotificationTarget('FOOD_STATUS_CHANGED', doctor)).toEqual({ to: '/doctor/prescriptions', label: 'Kiểm tra phiếu thực đơn' })
    expect(resolveNotificationTarget('TEMPLATE_PROPOSED', headDoctor)).toEqual({ to: '/head-doctor/templates', label: 'Duyệt thực đơn mẫu' })
    expect(resolveNotificationTarget('PRESCRIPTION_PUBLISHED', fullPatient)).toEqual({ to: '/patient/prescription', label: 'Xem thực đơn' })
    expect(resolveNotificationTarget('PRESCRIPTION_PUBLISHED', limitedPatient)).toEqual({ to: '/patient', label: 'Về trang tổng quan' })
    expect(resolveNotificationTarget('CORRECTION_REQUESTED', doctor)).toEqual({ to: '/doctor/corrections', label: 'Xem yêu cầu sửa nhật ký' })
    expect(resolveNotificationTarget('ALERT_RESOLVED', fullPatient)).toEqual({ to: '/patient/metrics', label: 'Xem sinh hiệu' })
    expect(resolveNotificationTarget('APPOINTMENT', headDoctor)).toEqual({ to: '/head-doctor/appointments', label: 'Xem hàng đợi lịch khám' })
    expect(resolveNotificationTarget('SAFETY_REVIEW', headDoctor)).toEqual({ to: '/head-doctor/declarations', label: 'Rà soát dị ứng' })
    expect(resolveNotificationTarget('ALERT', admin)).toEqual({ to: '/admin/audit-logs', label: 'Xem nhật ký kiểm toán' })
  })

  it('marks unread notice as read when clicking quick-jump and navigates without PATCH for already-read notice', async () => {
    const patchCalls: string[] = []
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (init?.method === 'PATCH' && url.includes('/read')) {
        patchCalls.push(url)
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify({
        content: [
          { id: 'n-unread', kind: 'APPOINTMENT', createdAt: '2026-12-30T03:00:00Z', readAt: null },
          { id: 'n-read', kind: 'SAFETY_REVIEW', createdAt: '2026-12-30T02:00:00Z', readAt: '2026-12-30T02:10:00Z' },
        ],
        hasNext: false,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)

    const headDoctor = makeUser({ role: 'HEAD_DOCTOR', patientId: null, clinicianId: 'h-1', portalAccess: null })
    const renderInbox = () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      return render(
        <QueryClientProvider client={qc}>
          <AuthContext.Provider value={{ user: headDoctor, loading: false, error: null, retry: vi.fn() }}>
            <MemoryRouter initialEntries={['/head-doctor/notifications']}>
              <Routes>
                <Route path="/head-doctor/notifications" element={<Inbox />} />
                <Route path="/head-doctor/appointments" element={<div>Trang hàng đợi lịch khám</div>} />
                <Route path="/head-doctor/declarations" element={<div>Trang rà soát dị ứng</div>} />
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        </QueryClientProvider>,
      )
    }

    const first = renderInbox()
    fireEvent.click(await screen.findByRole('button', { name: 'Xem hàng đợi lịch khám' }))
    expect(await screen.findByText('Trang hàng đợi lịch khám')).toBeInTheDocument()
    await waitFor(() => {
      expect(patchCalls).toHaveLength(1)
    })
    expect(patchCalls[0]).toContain('/notifications/n-unread/read')
    first.unmount()

    renderInbox()
    fireEvent.click(await screen.findByRole('button', { name: 'Rà soát dị ứng' }))
    expect(await screen.findByText('Trang rà soát dị ứng')).toBeInTheDocument()
    expect(patchCalls).toHaveLength(1)
  })
})
