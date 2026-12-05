import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { HeadDoctorAssignmentsPage } from './HeadDoctorAssignmentsPage'

afterEach(() => vi.unstubAllGlobals())

function renderAssignments(initialEntry = '/head-doctor/assignments') {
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
          <MemoryRouter initialEntries={[initialEntry]}>
            <HeadDoctorAssignmentsPage />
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
const patientId = '11111111-1111-4111-8111-111111111111'

it('displays doctor loads and exact BR-01 error message on 409 DOCTOR_CAPACITY_FULL', async () => {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/head-doctor/doctors-load')) {
      return jsonResponse([
        {
          doctorId,
          fullName: 'BS. Lê Văn C',
          role: 'DOCTOR',
          specialty: 'Dinh dưỡng lâm sàng',
          workContact: '0901234567',
          trackingCount: 30,
          maxSlots: 30,
          otherAssignedCount: 1,
          capacityLabel: '30/30',
        },
      ])
    }
    if (url.endsWith('/head-doctor/assignment-candidates')) {
      return jsonResponse([
        {
          patientId,
          patientCode: 1005,
          fullName: 'Phạm Thị D',
          intakeId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          verifiedAt: '2026-12-03T07:00:00Z',
          requestedDoctorId: doctorId,
          requestedDoctorName: 'BS. Lê Văn C',
        },
      ])
    }
    if (url.endsWith('/head-doctor/assignments') && (!init?.method || init.method === 'GET')) {
      return jsonResponse([])
    }
    if (url.endsWith('/head-doctor/assignments') && init?.method === 'POST') {
      return jsonResponse(
        { status: 409, code: 'DOCTOR_CAPACITY_FULL', message: 'Bác sĩ đã đủ 30/30 ca theo dõi' },
        409,
      )
    }
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderAssignments(`/head-doctor/assignments?patientId=${patientId}`)

  expect(await screen.findByText('Đang theo dõi: 30/30')).toBeInTheDocument()

  await user.selectOptions(screen.getByLabelText('Bác sĩ tiếp nhận'), doctorId)
  await user.click(screen.getByRole('button', { name: 'Xác nhận Phân công' }))
  await user.click(await screen.findByRole('button', { name: 'Xác nhận' }))

  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bác sĩ đã đạt giới hạn tối đa 30 ca TRACKING theo BR-01; vui lòng chọn bác sĩ khác hoặc giữ ở WAITING_CAPACITY.',
    )
  })
})

it('renders ForbiddenState on 403', async () => {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    jsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' }, 403),
  )
  vi.stubGlobal('fetch', fetchMock)

  renderAssignments()

  expect(await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập' })).toBeInTheDocument()
})
