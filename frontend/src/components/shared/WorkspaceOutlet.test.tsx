import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import type { CurrentUser } from '@/types/auth'
import { WorkspaceOutlet } from './WorkspaceOutlet'

const links = [
  { to: '/doctor/prescriptions', label: 'Phiếu thực đơn' },
  { to: '/doctor/foods', label: 'Kho món ăn' },
]

function DraftTab({ label, inputId }: { label: string; inputId: string }) {
  const [text, setText] = useState('')
  return (
    <div>
      <label htmlFor={inputId}>{label}</label>
      <input id={inputId} value={text} onChange={e => setText(e.target.value)} />
    </div>
  )
}

function makeUser(userId: string): CurrentUser {
  return {
    userId,
    role: 'DOCTOR',
    patientId: null,
    clinicianId: userId,
    fullName: 'BS Test',
    email: 'doctor@nhom12.local',
    phoneVerified: true,
    portalAccess: 'FULL',
  }
}

function TestShell({ userId }: { userId: string }) {
  return (
    <AuthContext.Provider value={{ user: makeUser(userId), loading: false, error: null, retry: vi.fn() }}>
      <nav>
        <Link to="/doctor/prescriptions">Tab A</Link>
        <Link to="/doctor/foods">Tab B</Link>
      </nav>
      <Routes>
        <Route path="/doctor" element={<WorkspaceOutlet links={links} />}>
          <Route path="prescriptions" element={<DraftTab label="Ô nhập A" inputId="input-a" />} />
          <Route path="foods" element={<DraftTab label="Ô nhập B" inputId="input-b" />} />
        </Route>
      </Routes>
    </AuthContext.Provider>
  )
}

describe('WorkspaceOutlet tab persistence', () => {
  it('preserves draft inputs across tab switches and clears cache when user changes', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/doctor/prescriptions']}>
        <TestShell userId="doctor-1" />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText('Ô nhập A'), { target: { value: 'Thực đơn tuần 1' } })

    fireEvent.click(screen.getByRole('link', { name: 'Tab B' }))
    fireEvent.change(screen.getByLabelText('Ô nhập B'), { target: { value: 'Phở bò' } })

    fireEvent.click(screen.getByRole('link', { name: 'Tab A' }))
    expect((screen.getByLabelText('Ô nhập A') as HTMLInputElement).value).toBe('Thực đơn tuần 1')

    fireEvent.click(screen.getByRole('link', { name: 'Tab B' }))
    expect((screen.getByLabelText('Ô nhập B') as HTMLInputElement).value).toBe('Phở bò')

    rerender(
      <MemoryRouter initialEntries={['/doctor/prescriptions']}>
        <TestShell userId="doctor-2" />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('link', { name: 'Tab A' }))
    expect((screen.getByLabelText('Ô nhập A') as HTMLInputElement).value).toBe('')
  })
})
