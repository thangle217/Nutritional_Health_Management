import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { todayVietnamIso } from '@/features/journals/api'
import { PatientAppointmentsPage } from './PatientAppointmentsPage'
import { combineVietnamDateTimeToIso, shiftVietnamDateIso } from './status'
import type { AppointmentResponse, SpecialistDirectoryItemResponse } from './types'

afterEach(() => vi.unstubAllGlobals())

function renderPage(userOverrides: Partial<CurrentUser> = {}, initialEntries: string[] = ['/patient/appointments']) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user: CurrentUser = {
    userId: '11111111-1111-4111-8111-111111111111',
    role: 'PATIENT',
    patientId: '11111111-1111-4111-8111-111111111111',
    clinicianId: null,
    fullName: 'Nguyễn Văn A',
    email: 'bn@nhom12.local',
    phoneVerified: true,
    portalAccess: 'FULL',
    ...userOverrides,
  }
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ user, loading: false, error: null, retry: vi.fn() }}>
        <ToastProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <PatientAppointmentsPage />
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

const specialist: SpecialistDirectoryItemResponse = {
  doctorId: '22222222-2222-4222-8222-222222222222',
  fullName: 'BS. Minh',
  role: 'DOCTOR',
  specialty: 'Dinh dưỡng lâm sàng',
  qualifications: 'CK1',
  experience: '7 năm',
  academicTitle: 'ThS.BS',
  workContact: '02838123456',
}

it('blocks booking when phone is not verified', async () => {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = String(input)
    if (url.endsWith('/specialists')) return jsonResponse([specialist])
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  renderPage({ phoneVerified: false })

  expect(
    await screen.findByText('Cần xác minh số điện thoại trước khi đặt lịch khám'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' })).toBeDisabled()
})

it('keeps REQUESTED out of official schedule and lets patient accept proposed slot with tel button', async () => {
  const requestedAppt: AppointmentResponse = {
    id: '10000000-0000-4000-8000-000000000001',
    patientId: '11111111-1111-4111-8111-111111111111',
    patientCode: 1001,
    patientFullName: 'Nguyễn Văn A',
    patientVerifiedPhone: null,
    assignmentId: null,
    requestType: 'INITIAL_EXAM',
    preferredStart: null,
    preferredEnd: null,
    patientReason: 'Khám mới',
    confirmedStart: null,
    confirmedEnd: null,
    confirmedDoctorId: null,
    confirmedDoctorName: null,
    doctorWorkContact: null,
    status: 'REQUESTED',
    response: null,
    createdAt: '2026-12-08T07:00:00Z',
  }

  const proposedAppt: AppointmentResponse = {
    ...requestedAppt,
    id: '10000000-0000-4000-8000-000000000002',
    requestType: 'FOLLOW_UP',
    status: 'NEEDS_INFORMATION',
    confirmedStart: new Date(Date.now() + 3600000).toISOString(),
    confirmedEnd: new Date(Date.now() + 5400000).toISOString(),
    confirmedDoctorId: specialist.doctorId,
    confirmedDoctorName: 'BS. Minh',
    doctorWorkContact: '02838123456',
    response: 'Đề xuất chuyển sang 09:00',
  }

  let list: AppointmentResponse[] = [
    requestedAppt, proposedAppt,
    { ...proposedAppt, id: 'missing-doctor', confirmedDoctorId: null, confirmedDoctorName: null },
  ]
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/specialists')) return jsonResponse([specialist])
    if (url.endsWith('/accept-proposal') && init?.method === 'POST') {
      list = [requestedAppt, { ...proposedAppt, status: 'CONFIRMED' }]
      return jsonResponse(list[1])
    }
    return jsonResponse(list)
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage({ phoneVerified: true })

  expect(
    await screen.findByText('Chưa có lịch nào được xác nhận.'),
  ).toBeInTheDocument()
  expect(
    screen.getByText('Chờ xác nhận'),
  ).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Đồng ý khung giờ mới' }))

  await waitFor(() => {
    expect(screen.getByRole('link', { name: /Gọi phòng khám \(02838123456\)/ })).toHaveAttribute(
      'href',
      'tel:02838123456',
    )
  })
})

it('uses separate start date and time controls, validates missing date, and submits preferredEnd null', async () => {
  let submittedBody: Record<string, unknown> | null = null
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/specialists')) return jsonResponse([specialist])
    if (url.endsWith('/appointments') && init?.method === 'POST') {
      submittedBody = JSON.parse(String(init.body)) as Record<string, unknown>
      return jsonResponse({
        id: '10000000-0000-4000-8000-000000000099',
        patientId: '11111111-1111-4111-8111-111111111111',
        patientCode: 1001,
        patientFullName: 'Nguyễn Văn A',
        patientVerifiedPhone: null,
        assignmentId: null,
        requestType: 'INITIAL_EXAM',
        preferredStart: submittedBody.preferredStart,
        preferredEnd: null,
        patientReason: submittedBody.patientReason,
        confirmedStart: null,
        confirmedEnd: null,
        confirmedDoctorId: null,
        confirmedDoctorName: null,
        doctorWorkContact: null,
        status: 'REQUESTED',
        response: null,
        createdAt: '2026-12-29T10:00:00Z',
      }, 201)
    }
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderPage({ phoneVerified: true })

  expect(await screen.findByLabelText(/Ngày bắt đầu mong muốn/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Giờ bắt đầu mong muốn/)).toBeInTheDocument()
  expect(screen.queryByLabelText(/Kết thúc mong muốn/i)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: '09:00' }))
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }))
  expect(
    await screen.findByText('Vui lòng chọn ngày bắt đầu mong muốn khi đã chọn giờ khám.'),
  ).toBeInTheDocument()
  expect(submittedBody).toBeNull()

  const tomorrowIso = shiftVietnamDateIso(todayVietnamIso(), 1)
  await user.click(screen.getByRole('button', { name: 'Ngày mai' }))
  await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }))

  await waitFor(() => {
    expect(submittedBody).not.toBeNull()
  })
  expect(submittedBody).toMatchObject({
    requestType: 'INITIAL_EXAM',
    preferredStart: combineVietnamDateTimeToIso(tomorrowIso, '09:00'),
    preferredEnd: null,
  })
})

it('opens tracking pause tab directly when visiting ?tab=pauses', async () => {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = String(input)
    if (url.endsWith('/specialists')) return jsonResponse([specialist])
    return jsonResponse([])
  })
  vi.stubGlobal('fetch', fetchMock)

  renderPage({ phoneVerified: true }, ['/patient/appointments?tab=pauses'])

  expect(await screen.findByText('Gửi đơn xin tạm dừng theo dõi')).toBeVisible()
})
