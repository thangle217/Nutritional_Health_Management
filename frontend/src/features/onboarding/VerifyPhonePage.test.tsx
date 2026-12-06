import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { PatientProfile } from './api'
import { VerifyPhonePage } from './VerifyPhonePage'

const unverifiedProfile: PatientProfile = {
  userId: '10000000-0000-4000-8000-000000000006',
  patientId: '10000000-0000-4000-8000-000000000006',
  patientCode: 2,
  formattedPatientCode: 'BN-000002',
  joinedOn: '2026-12-01',
  fullName: 'Nguyễn Thị Bình',
  email: 'benhnhan2@nhom12.local',
  phone: '+84901000006',
  emailVerified: true,
  emailVerifiedAt: '2026-12-01T01:00:00Z',
  phoneVerified: false,
  phoneVerifiedAt: null,
  portalAccess: 'LIMITED',
  dateOfBirth: '1994-11-02',
  sex: 'FEMALE',
  address: 'Quận Bình Thạnh, TP.HCM',
  baselineHeightCm: 158,
  baselineWeightKg: 56,
  baselineBmi: 22.43,
  activityLevel: 'LIGHT',
  goals: 'Cân bằng dinh dưỡng',
  medicalHistory: null,
}

afterEach(() => vi.unstubAllGlobals())

it('requests SMS OTP, submits 6-digit code, refreshes session, and navigates to target route', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = String(input)
    if (url === '/api/v1/patients/me') {
      return new Response(JSON.stringify(unverifiedProfile), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url === '/api/v1/auth/verify-phone') {
      return new Response(null, { status: 204 })
    }
    if (url === '/api/v1/auth/refresh') {
      return new Response(
        JSON.stringify({
          accessToken: 'fresh-token',
          expiresIn: 900,
          user: {
            userId: unverifiedProfile.userId,
            role: 'PATIENT',
            patientId: unverifiedProfile.patientId,
            clinicianId: null,
            fullName: unverifiedProfile.fullName,
            email: unverifiedProfile.email,
            phoneVerified: true,
            portalAccess: 'LIMITED',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(null, { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()

  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{
          user: {
            userId: unverifiedProfile.userId,
            role: 'PATIENT',
            patientId: unverifiedProfile.patientId,
            clinicianId: null,
            fullName: unverifiedProfile.fullName,
            email: unverifiedProfile.email,
            phoneVerified: false,
            portalAccess: 'LIMITED',
          },
          loading: false,
          error: null,
          retry: () => {},
        }}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={['/verify-phone?next=%2Fpatient%2Fintake']}>
            <Routes>
              <Route path="/verify-phone" element={<VerifyPhonePage />} />
              <Route path="/patient/intake" element={<h1>Trang Tiếp nhận</h1>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )

  expect(await screen.findByText('+84901000006')).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Gửi mã SMS OTP' }))
  expect(await screen.findByText('Đã gửi mã xác minh SMS OTP tới số điện thoại đăng ký.')).toBeVisible()

  await user.type(screen.getByLabelText('Mã xác minh SMS (6 chữ số)'), '654321')
  await user.click(screen.getByRole('button', { name: 'Xác minh số điện thoại' }))

  expect(await screen.findByRole('heading', { name: 'Trang Tiếp nhận' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/v1/auth/verify-phone',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ code: '654321' }) }),
  )
})
