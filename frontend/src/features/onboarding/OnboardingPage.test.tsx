import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { OnboardingData } from './api'
import { OnboardingPage } from './OnboardingPage'

const sampleOnboarding: OnboardingData = {
  profile: {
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
    dateOfBirth: null,
    sex: null,
    address: null,
    baselineHeightCm: null,
    baselineWeightKg: null,
    baselineBmi: null,
    activityLevel: null,
    goals: null,
    medicalHistory: null,
  },
  conditions: [{ id: '40000000-0000-4000-8000-000000000001', name: 'Đái tháo đường type 2' }],
  allergens: [{ id: '41000000-0000-4000-8000-000000000001', name: 'Hải sản có vỏ (tôm, cua)' }],
  declarations: [],
  onboardingCompleted: false,
}

afterEach(() => vi.unstubAllGlobals())

function renderOnboarding() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{
          user: {
            userId: sampleOnboarding.profile.userId,
            role: 'PATIENT',
            patientId: sampleOnboarding.profile.patientId,
            clinicianId: null,
            fullName: sampleOnboarding.profile.fullName,
            email: sampleOnboarding.profile.email,
            phoneVerified: false,
            portalAccess: 'LIMITED',
          },
          loading: false,
          error: null,
          retry: () => {},
        }}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={['/onboarding']}>
            <Routes>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/verify-phone" element={<h1>Xác minh SĐT đích</h1>} />
              <Route path="/patient/intake" element={<h1>Tiếp nhận đích</h1>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

it('calculates BMI live (170 cm & 74.5 kg = 25.78), saves draft, and routes unverified user to /verify-phone', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
    if (init?.method === 'PUT') {
      return new Response(
        JSON.stringify({
          ...sampleOnboarding,
          profile: { ...sampleOnboarding.profile, baselineHeightCm: 170, baselineWeightKg: 74.5, baselineBmi: 25.78 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify(sampleOnboarding), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderOnboarding()

  expect(await screen.findByText('BN-000002')).toBeVisible()

  await user.type(screen.getByLabelText('Chiều cao ban đầu (cm)'), '170')
  await user.type(screen.getByLabelText('Cân nặng ban đầu (kg)'), '74.5')
  expect(screen.getByTestId('live-bmi-value')).toHaveTextContent('25.78')

  await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
  expect(await screen.findByText('Đã lưu nháp bảng hỏi hồ sơ ban đầu.')).toBeVisible()

  await user.type(screen.getByLabelText('Ngày sinh'), '1994-11-02')
  await user.selectOptions(screen.getByLabelText('Giới tính'), 'FEMALE')
  await user.selectOptions(screen.getByLabelText('Mức độ vận động hằng ngày'), 'LIGHT')
  await user.type(screen.getByLabelText('Mục tiêu dinh dưỡng cá nhân'), 'Cân bằng dinh dưỡng')
  await user.click(screen.getByLabelText('Chưa rõ / Chưa xác định'))
  await user.click(screen.getByLabelText('Chưa rõ dị ứng'))
  await user.click(screen.getByLabelText(/Đã khám \/ Không chắc chắn/))

  await user.click(screen.getByRole('button', { name: /Tiếp tục → Xác minh SĐT & Gửi yêu cầu/ }))

  expect(await screen.findByRole('heading', { name: 'Xác minh SĐT đích' })).toBeInTheDocument()
  const putCall = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')
  expect(putCall).toHaveLength(2)
  expect(JSON.parse(String(putCall[1]?.[1]?.body))).toMatchObject({
    draft: false,
    baselineHeightCm: 170,
    baselineWeightKg: 74.5,
    conditionsUnknown: true,
    allergiesUnknown: true,
  })
})
