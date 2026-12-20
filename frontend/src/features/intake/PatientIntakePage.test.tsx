import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { PatientIntakePage } from './PatientIntakePage'

import { authSession } from '@/services/apiClient'
import { listMyIntakes } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
  authSession.set(null)
})

it.each([
  ['patient', 'FULL', 'FULL'],
  ['patient', 'LIMITED', 'LIMITED'],
  ['other', 'FULL', 'LIMITED'],
])('synchronizes portal access only for the current user (%s, %s)', async (userId, portalAccess, expected) => {
  authSession.set({
    accessToken: 'test', expiresIn: 600,
    user: {
      userId: 'patient', role: 'PATIENT', patientId: 'patient', clinicianId: null,
      fullName: 'BN', email: 'bn@example.org', phoneVerified: true, portalAccess: 'LIMITED',
    },
  })
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async input => String(input).endsWith('/patients/me')
    ? jsonResponse({ userId, portalAccess }) : jsonResponse([{ status: 'VERIFIED' }])))
  await listMyIntakes()
  expect(authSession.get()?.user.portalAccess).toBe(expected)
})

function renderPage(userOverrides: Partial<CurrentUser> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user: CurrentUser = {
    userId: '11111111-1111-4111-8111-111111111111',
    role: 'PATIENT',
    patientId: '11111111-1111-4111-8111-111111111111',
    clinicianId: null,
    fullName: 'Nguyễn Văn A',
    email: 'bn@nhom12.local',
    phoneVerified: true,
    portalAccess: 'LIMITED',
    ...userOverrides,
  }
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ user, loading: false, error: null, retry: vi.fn() }}>
        <ToastProvider>
          <MemoryRouter>
            <PatientIntakePage />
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

it('blocks submit and shows verification guidance when phone is not verified', async () => {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = String(input)
    if (url.endsWith('/intake-requests/doctors')) return jsonResponse([])
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  renderPage({ phoneVerified: false })

  expect(await screen.findByText('Số điện thoại chưa được xác minh')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Lưu & Nộp ngay' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeEnabled()
})

it('hides create form when an open intake exists and supports supplement and withdraw', async () => {
  const openIntake = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    patientId: '11111111-1111-4111-8111-111111111111',
    patientFullName: 'Nguyễn Văn A',
    patientCode: 1001,
    previouslyExaminedHere: true,
    requestedDoctorId: null,
    requestedDoctorName: null,
    facilityVisitRef: 'HS-001',
    declarationNotes: 'Cần bổ sung ảnh toa thuốc',
    status: 'NEEDS_INFORMATION',
    submittedAt: '2026-12-01T08:00:00Z',
    reviewedBy: '33333333-3333-4333-8333-333333333333',
    reviewedAt: '2026-12-01T09:00:00Z',
    response: 'Vui lòng đính kèm giấy ra viện',
    attachments: [],
  }

  let currentList = [openIntake]
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/intake-requests/doctors')) return jsonResponse([])
    if (url.endsWith('/withdraw') && init?.method === 'POST') {
      currentList = [{ ...openIntake, status: 'WITHDRAWN' }]
      return jsonResponse(currentList[0])
    }
    return jsonResponse(currentList)
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage({ phoneVerified: true })

  expect(await screen.findByText(/Trưởng khoa yêu cầu bổ sung thông tin/)).toBeInTheDocument()
  expect(screen.getByText(/Vui lòng đính kèm giấy ra viện/)).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Yêu cầu tiếp nhận mới' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Rút hồ sơ' }))
  await user.click(await screen.findByRole('button', { name: 'Xác nhận rút' }))

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Yêu cầu tiếp nhận mới' })).toBeInTheDocument()
  })
})

it('renders ForbiddenState on 403 response', async () => {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    jsonResponse({ status: 403, code: 'FORBIDDEN', message: 'Không có quyền' }, 403),
  )
  vi.stubGlobal('fetch', fetchMock)

  renderPage()

  expect(await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập' })).toBeInTheDocument()
})
