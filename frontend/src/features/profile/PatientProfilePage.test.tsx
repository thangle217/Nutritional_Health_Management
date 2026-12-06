import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import type { OnboardingData, PatientProfile } from '@/features/onboarding/api'
import { PatientProfilePage } from './PatientProfilePage'

const profile: PatientProfile = {
  userId: '10000000-0000-4000-8000-000000000005',
  patientId: '10000000-0000-4000-8000-000000000005',
  patientCode: 1,
  formattedPatientCode: 'BN-000001',
  joinedOn: '2026-11-25',
  fullName: 'Lê Văn An',
  email: 'benhnhan1@nhom12.local',
  phone: '+84901000005',
  emailVerified: true,
  emailVerifiedAt: '2026-11-25T01:00:00Z',
  phoneVerified: true,
  phoneVerifiedAt: '2026-11-25T02:00:00Z',
  portalAccess: 'FULL',
  dateOfBirth: '1988-05-14',
  sex: 'MALE',
  address: 'Quận 3, TP.HCM',
  baselineHeightCm: 170,
  baselineWeightKg: 74.5,
  baselineBmi: 25.78,
  activityLevel: 'MODERATE',
  goals: 'Kiểm soát đường huyết lúc đói',
  medicalHistory: 'Tiền đái tháo đường type 2',
}

const onboardingData: OnboardingData = {
  profile,
  conditions: [],
  allergens: [],
  declarations: [
    {
      id: '42000000-0000-4000-8000-000000000001',
      kind: 'CONDITION',
      conditionId: '40000000-0000-4000-8000-000000000001',
      conditionName: 'Đái tháo đường type 2',
      allergenId: null,
      allergenName: null,
      patientDescription: 'Đang theo dõi đường huyết sáng',
      status: 'CONFIRMED',
      severity: null,
      submittedAt: '2026-11-26T00:00:00Z',
    },
  ],
  onboardingCompleted: true,
}

afterEach(() => vi.unstubAllGlobals())

it('loads profile, updates basic information, and shows read-only clinical declarations tab', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
    const url = String(input)
    if (url === '/api/v1/patients/me' && init?.method === 'PUT') {
      return new Response(
        JSON.stringify({ ...profile, address: 'Quận 1, TP.HCM' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === '/api/v1/patients/me') {
      return new Response(JSON.stringify(profile), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url === '/api/v1/patients/me/onboarding') {
      return new Response(JSON.stringify(onboardingData), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(null, { status: 401 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()

  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/patient/profile']}>
          <Routes>
            <Route path="/patient/profile" element={<PatientProfilePage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )

  expect(await screen.findByDisplayValue('BN-000001')).toBeVisible()
  expect(screen.getByTestId('profile-bmi-value')).toHaveTextContent('25.78 kg/m²')

  const addressInput = screen.getByLabelText('Địa chỉ')
  await user.clear(addressInput)
  await user.type(addressInput, 'Quận 1, TP.HCM')
  await user.click(screen.getByRole('button', { name: 'Lưu thông tin hồ sơ' }))

  expect(await screen.findByText('Đã lưu thông tin hồ sơ cá nhân.')).toBeVisible()

  await user.click(screen.getByRole('tab', { name: 'Bệnh lý & Dị ứng' }))
  expect(await screen.findByText('Đái tháo đường type 2')).toBeVisible()
  expect(screen.getByText('Bác sĩ đã xác nhận')).toBeVisible()
})
