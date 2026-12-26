import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import { FoodsPage } from './FoodsPage'

afterEach(() => vi.unstubAllGlobals())

describe('FoodsPage validation', () => {
  it('rejects negative kcal and zero baseQuantity instead of silently clamping', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST') return new Response('{}', { status: 201 })
      if (url.includes('/food-groups')) {
        return new Response(JSON.stringify([{ id: 'g-1', name: 'Ngũ cốc', active: true }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <AuthContext.Provider value={{
          user: { userId: 'd-1', role: 'DOCTOR', patientId: null, clinicianId: 'd-1', fullName: 'BS Test', email: 'd@local', phoneVerified: true, portalAccess: 'FULL' },
          loading: false, error: null, retry: vi.fn(),
        }}>
          <ToastProvider>
            <MemoryRouter>
              <FoodsPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Đề xuất món ăn mới')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Tên món ăn'), { target: { value: 'Cháo yến mạch' } })
    fireEvent.change(screen.getByLabelText('Nhóm thực phẩm'), { target: { value: 'g-1' } })
    fireEvent.change(screen.getByLabelText('Khối lượng gốc'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt món' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Khối lượng gốc phải là số lớn hơn 0')
    expect(fetchMock.mock.calls.some(call => call[1]?.method === 'POST')).toBe(false)

    fireEvent.change(screen.getByLabelText('Khối lượng gốc'), { target: { value: '100' } })
    fireEvent.change(screen.getByLabelText('Năng lượng (kcal)'), { target: { value: '-50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt món' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Năng lượng (kcal) phải là số không âm')
    expect(fetchMock.mock.calls.some(call => call[1]?.method === 'POST')).toBe(false)
  })
})
