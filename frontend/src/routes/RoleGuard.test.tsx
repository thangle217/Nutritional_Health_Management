import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AuthContext } from '@/app/authContext'
import type { CurrentUser, Role } from '@/types/auth'
import { FullPortalGuard, RoleGuard } from './RoleGuard'
import { PatientLayout } from '@/layouts/PatientLayout'
import { ToastProvider } from '@/components/ToastProvider'

const patient: CurrentUser = {
  userId: 'user-id', role: 'PATIENT', patientId: 'user-id', clinicianId: null, fullName: 'Nguyễn Văn An',
  email: 'an@example.vn', phoneVerified: false, portalAccess: 'LIMITED',
}

function openGuard(role: Role, user: CurrentUser | null, loading = false) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={qc}>
    <AuthContext.Provider value={{ user, loading, error: null, retry: () => {} }}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/patient']}>
          <Routes>
            <Route path="/login" element={<h1>Đăng nhập</h1>} />
            <Route element={<RoleGuard role={role} />}>
              <Route element={<PatientLayout />}>
                <Route path="/patient" element={<h1>Tổng quan</h1>} />
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>
  </QueryClientProvider>)
}

describe('RoleGuard', () => {
  it('waits for the session before displaying the protected page', () => {
    openGuard('PATIENT', null, true)
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải')
    expect(screen.queryByRole('heading', { name: 'Tổng quan' })).not.toBeInTheDocument()
  })

  it('redirects guests to login', async () => {
    openGuard('PATIENT', null)
    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
  })

  it('denies access for a different signed-in role', () => {
    openGuard('DOCTOR', patient)
    expect(screen.getByRole('alert')).toHaveTextContent('Bạn không có quyền truy cập')
    expect(screen.queryByRole('heading', { name: 'Tổng quan' })).not.toBeInTheDocument()
  })

  it.each([['LIMITED', 'Cổng hạn chế'], ['FULL', 'Cổng đầy đủ']] as const)(
    'renders %s portal access using the server session', (portalAccess, label) => {
      openGuard('PATIENT', { ...patient, portalAccess })
      expect(screen.getByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
      expect(screen.getByText(label)).toBeVisible()
    },
  )

  it('blocks LIMITED patient from full-only routes with clear guidance', () => {
    render(
      <AuthContext.Provider value={{ user: patient, loading: false, error: null, retry: () => {} }}>
        <MemoryRouter initialEntries={['/patient/journal']}>
          <Routes>
            <Route path="/patient/journal" element={<FullPortalGuard><h1>Nhật ký</h1></FullPortalGuard>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Tính năng theo dõi dinh dưỡng chưa được mở khóa')
    expect(screen.getByRole('link', { name: 'Xác minh số điện thoại' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Nhật ký' })).not.toBeInTheDocument()
  })

  it('allows FULL patient into full-only routes', () => {
    render(
      <AuthContext.Provider value={{ user: { ...patient, phoneVerified: true, portalAccess: 'FULL' }, loading: false, error: null, retry: () => {} }}>
        <MemoryRouter initialEntries={['/patient/journal']}>
          <Routes>
            <Route path="/patient/journal" element={<FullPortalGuard><h1>Nhật ký</h1></FullPortalGuard>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    expect(screen.getByRole('heading', { name: 'Nhật ký' })).toBeInTheDocument()
  })
})
