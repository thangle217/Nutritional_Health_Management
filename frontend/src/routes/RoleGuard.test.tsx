import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AuthContext } from '@/app/authContext'
import type { CurrentUser, Role } from '@/types/auth'
import { RoleGuard } from './RoleGuard'
import { PatientLayout } from '@/layouts/PatientLayout'
import { ToastProvider } from '@/components/ToastProvider'

const patient: CurrentUser = {
  userId: 'user-id', role: 'PATIENT', patientId: 'user-id', clinicianId: null, fullName: 'Nguyễn Văn An',
  email: 'an@example.vn', phoneVerified: false, portalAccess: 'LIMITED',
}

function openGuard(role: Role, user: CurrentUser | null, loading = false) {
  render(<AuthContext.Provider value={{ user, loading, error: null, retry: () => {} }}>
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
  </AuthContext.Provider>)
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
})
