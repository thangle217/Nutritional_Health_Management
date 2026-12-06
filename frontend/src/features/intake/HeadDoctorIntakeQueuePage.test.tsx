import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { HeadDoctorIntakeQueuePage } from './HeadDoctorIntakeQueuePage'
import type { IntakeResponse } from './types'

afterEach(() => vi.unstubAllGlobals())

function renderQueue() {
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
            <HeadDoctorIntakeQueuePage />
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

const submittedItem: IntakeResponse = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  patientId: '11111111-1111-4111-8111-111111111111',
  patientFullName: 'Trần Thị B',
  patientCode: 1002,
  previouslyExaminedHere: true,
  requestedDoctorId: '22222222-2222-4222-8222-222222222222',
  requestedDoctorName: 'BS. Minh',
  facilityVisitRef: 'HS-2026',
  declarationNotes: 'Đã khám tuần trước',
  status: 'SUBMITTED',
  submittedAt: '2026-12-02T07:00:00Z',
  reviewedBy: null,
  reviewedAt: null,
  response: null,
  attachments: [],
}

it('requires note before sending NEEDS_INFORMATION and approves VERIFIED intake', async () => {
  let queueItems = [submittedItem]
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.includes('/review') && init?.method === 'POST') {
      const verified: IntakeResponse = {
        ...submittedItem,
        status: 'VERIFIED',
        reviewedAt: '2026-12-02T08:00:00Z',
      }
      queueItems = [verified]
      return jsonResponse(verified)
    }
    return jsonResponse({
      content: queueItems,
      page: 0,
      size: 10,
      totalElements: queueItems.length,
      totalPages: 1,
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderQueue()

  expect(await screen.findByText('Trần Thị B')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Yêu cầu bổ sung' }))
  expect(
    await screen.findByText('Bắt buộc nhập lý do / nội dung phản hồi khi yêu cầu bổ sung hoặc từ chối.'),
  ).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalledWith(
    expect.stringContaining('/review'),
    expect.anything(),
  )

  await user.click(screen.getByRole('button', { name: 'Xác minh (VERIFIED)' }))

  await waitFor(() => {
    expect(screen.getByRole('link', { name: /Phân công bác sĩ ngay/ })).toBeInTheDocument()
  })
})

it('shows conflict banner and reloads queue on 409', async () => {
  let listCalls = 0
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.includes('/review') && init?.method === 'POST') {
      return jsonResponse({ status: 409, code: 'INTAKE_NOT_REVIEWABLE', message: 'Conflict' }, 409)
    }
    listCalls += 1
    return jsonResponse({
      content: listCalls === 1 ? [submittedItem] : [],
      page: 0,
      size: 10,
      totalElements: listCalls === 1 ? 1 : 0,
      totalPages: listCalls === 1 ? 1 : 0,
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderQueue()

  expect(await screen.findByText('Trần Thị B')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Xác minh (VERIFIED)' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Hồ sơ đã được xử lý trước đó. Hàng đợi đang được tải lại.',
  )
  await waitFor(() => {
    expect(listCalls).toBeGreaterThanOrEqual(2)
  })
})
