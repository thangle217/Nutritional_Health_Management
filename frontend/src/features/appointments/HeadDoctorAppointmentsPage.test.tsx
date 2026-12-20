import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { HeadDoctorAppointmentsPage } from './HeadDoctorAppointmentsPage'
import type { AppointmentResponse } from './types'

afterEach(() => vi.unstubAllGlobals())

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user: CurrentUser = {
    userId: '33333333-3333-4333-8333-333333333333',
    role: 'HEAD_DOCTOR',
    patientId: null,
    clinicianId: '33333333-3333-4333-8333-333333333333',
    fullName: 'BS. Trưởng Khoa',
    email: 'hd@nhom12.local',
    phoneVerified: true,
    portalAccess: null,
  }
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ user, loading: false, error: null, retry: vi.fn() }}>
        <ToastProvider>
          <MemoryRouter>
            <HeadDoctorAppointmentsPage />
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const doctorId = '22222222-2222-4222-8222-222222222222'

const requestedAppt: AppointmentResponse = {
  id: '20000000-0000-4000-8000-000000000001',
  patientId: '11111111-1111-4111-8111-111111111111',
  patientCode: 1003,
  patientFullName: 'Lê Thị E',
  patientVerifiedPhone: '0909111222',
  assignmentId: null,
  requestType: 'INITIAL_EXAM',
  preferredStart: null,
  preferredEnd: null,
  patientReason: 'Tư vấn tiểu đường',
  confirmedStart: null,
  confirmedEnd: null,
  confirmedDoctorId: null,
  confirmedDoctorName: null,
  doctorWorkContact: null,
  status: 'REQUESTED',
  response: null,
  createdAt: '2026-12-08T07:00:00Z',
}

it('validates NEEDS_INFORMATION response and confirms appointment', async () => {
  let content: AppointmentResponse[] = [requestedAppt]
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/head-doctor/doctors-load')) {
      return jsonResponse([
        {
          doctorId,
          fullName: 'BS. Minh',
          role: 'DOCTOR',
          specialty: 'Dinh dưỡng',
          workContact: '02838123456',
          trackingCount: 5,
          maxSlots: 30,
          otherAssignedCount: 0,
          capacityLabel: '5/30',
        },
      ])
    }
    if (url.includes('/manage') && init?.method === 'POST') {
      content = []
      return jsonResponse({ ...requestedAppt, status: 'CONFIRMED' })
    }
    return jsonResponse({
      content,
      page: 0,
      size: 10,
      totalElements: content.length,
      totalPages: content.length > 0 ? 1 : 0,
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage()

  expect(await screen.findByText('Lê Thị E')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '0909111222' })).toHaveAttribute('href', 'tel:0909111222')

  await user.click(screen.getByRole('button', { name: 'Đề xuất giờ / Cần bổ sung' }))
  expect(
    await screen.findByText('Bắt buộc nhập phản hồi / lý do khi đề xuất giờ khác hoặc từ chối.'),
  ).toBeInTheDocument()

  const year = new Date().getFullYear() + 1
  await user.type(screen.getByLabelText('Bắt đầu xác nhận / đề xuất'), `${year}-12-15T09:00`)
  await user.type(screen.getByLabelText('Kết thúc'), `${year}-12-15T09:30`)
  await user.selectOptions(screen.getByLabelText('Bác sĩ phụ trách'), doctorId)
  await user.click(screen.getByRole('button', { name: 'Xác nhận lịch' }))

  await waitFor(() => {
    expect(screen.getByText('Không có lịch khám nào trong trạng thái đã chọn.')).toBeInTheDocument()
  })
})

it('renders ForbiddenState on 403', async () => {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    jsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' }, 403),
  )
  vi.stubGlobal('fetch', fetchMock)

  renderPage()

  expect(await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập' })).toBeInTheDocument()
})
