import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import type { CurrentUser } from '@/types/auth'
import { PatientLayout } from './PatientLayout'

function renderPatientLayout(portalAccess: 'LIMITED' | 'FULL') {
  const user: CurrentUser = {
    userId: '10000000-0000-4000-8000-000000000005',
    role: 'PATIENT',
    patientId: '10000000-0000-4000-8000-000000000005',
    clinicianId: null,
    fullName: 'Lê Văn An',
    email: 'benhnhan1@nhom12.local',
    phoneVerified: portalAccess === 'FULL',
    portalAccess,
  }

  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user, loading: false, error: null, retry: vi.fn() }}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/patient']}>
            <Routes>
              <Route path="/patient" element={<PatientLayout />}>
                <Route index element={<div>Nội dung bệnh nhân</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

it('hides clinical tracking navigation and shows limited portal banner before TRACKING assignment', () => {
  renderPatientLayout('LIMITED')

  expect(screen.getByText('Cổng hạn chế')).toBeVisible()
  expect(screen.getAllByRole('link', { name: 'Tiếp nhận' }).length).toBeGreaterThan(0)
  expect(screen.queryByRole('link', { name: 'Thực đơn' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Nhật ký' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Sinh hiệu' })).not.toBeInTheDocument()
})

it('unlocks full navigation when patient assignment enters FULL portal access', () => {
  renderPatientLayout('FULL')

  expect(screen.getByText('Cổng đầy đủ')).toBeVisible()
  expect(screen.getAllByRole('link', { name: 'Thực đơn' }).length).toBeGreaterThan(0)
  expect(screen.getAllByRole('link', { name: 'Nhật ký' }).length).toBeGreaterThan(0)
  expect(screen.getAllByRole('link', { name: 'Sinh hiệu' }).length).toBeGreaterThan(0)
})
