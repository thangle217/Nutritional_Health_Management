import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { DoctorTrackingPausesPage } from './DoctorTrackingPausesPage'
import type { TrackingPauseResponse } from './types'

afterEach(() => vi.unstubAllGlobals())

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user: CurrentUser = {
    userId: '22222222-2222-4222-8222-222222222222',
    role: 'DOCTOR',
    patientId: null,
    clinicianId: '22222222-2222-4222-8222-222222222222',
    fullName: 'BS. Trần B',
    email: 'bs@nhom12.local',
    phoneVerified: true,
    portalAccess: null,
  }
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ user, loading: false, error: null, retry: vi.fn() }}>
        <ToastProvider>
          <MemoryRouter>
            <DoctorTrackingPausesPage />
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

const pendingPause: TrackingPauseResponse = {
  id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  patientId: '11111111-1111-4111-8111-111111111111',
  patientCode: 1001,
  patientFullName: 'Nguyễn Văn A',
  assignmentId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  doctorId: '22222222-2222-4222-8222-222222222222',
  doctorFullName: 'BS. Trần B',
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  reason: 'Đi công tác',
  requestedBy: '11111111-1111-4111-8111-111111111111',
  requestedAt: '2026-12-08T07:00:00Z',
  status: 'PENDING',
  reviewedBy: null,
  reviewedAt: null,
  reviewNote: null,
}

it('requires note when rejecting and approves pending pause', async () => {
  let pauses: TrackingPauseResponse[] = [pendingPause]
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.includes('/doctors/me/patients')) {
      return jsonResponse({ content: [], page: 0, size: 100, totalElements: 0, totalPages: 0 })
    }
    if (url.includes('/decision') && init?.method === 'POST') {
      pauses = []
      return jsonResponse({ ...pendingPause, status: 'APPROVED' })
    }
    return jsonResponse(pauses)
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage()

  expect(await screen.findByText(/Nguyễn Văn A/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Từ chối' }))
  expect(
    await screen.findByText('Bắt buộc nhập lý do khi từ chối đơn tạm dừng.'),
  ).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Duyệt tạm dừng' }))

  await waitFor(() => {
    expect(screen.getByText('Không có đơn tạm dừng nào trong mục này.')).toBeInTheDocument()
  })
})

it('blocks past start date in emergency pause form', async () => {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = String(input)
    if (url.includes('/doctors/me/patients')) {
      return jsonResponse({
        content: [
          {
            assignmentId: 'a-1',
            patientId: 'p-1',
            patientCode: 1002,
            fullName: 'Lê Thị C',
            status: 'TRACKING',
            activeSlot: 1,
            startedAt: '2026-12-01T00:00:00Z',
          },
        ],
        page: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
      })
    }
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage()

  expect(await screen.findByText('Tạo tạm dừng khẩn cấp')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Bệnh nhân đang theo dõi'), 'p-1')
  const startInput = screen.getByLabelText('Từ ngày')
  await user.clear(startInput)
  await user.type(startInput, '2020-01-01')
  await user.type(screen.getByLabelText('Lý do lâm sàng / khẩn cấp'), 'Nhập viện')
  await user.click(screen.getByRole('button', { name: 'Áp dụng Tạm dừng khẩn cấp' }))

  expect(await screen.findByText('Ngày bắt đầu phải từ hôm nay trở đi.')).toBeInTheDocument()
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
})

it('renders ForbiddenState on 403', async () => {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    jsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' }, 403),
  )
  vi.stubGlobal('fetch', fetchMock)

  renderPage()

  expect(await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập' })).toBeInTheDocument()
})
