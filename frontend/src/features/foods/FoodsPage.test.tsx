import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

  it('updates macro serving guidance dynamically, validates sugarG, sends sugarG on submit, and displays sugar on cards', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (init?.method === 'POST') return new Response('{}', { status: 201 })
      if (url.includes('/food-groups')) {
        return new Response(JSON.stringify([{ id: 'g-1', name: 'Đồ uống', active: true }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify([
        {
          id: 'fv-1',
          foodId: 'f-1',
          versionNo: 1,
          foodGroupId: 'g-1',
          name: 'Canh bí đao nấu thịt nạc',
          baseUnit: 'ML',
          baseQuantity: 250,
          kcal: 68,
          proteinG: 5,
          carbG: 6,
          sugarG: 2.5,
          fatG: 2,
          sodiumMg: 210,
          status: 'PUBLISHED',
          foodStatus: 'AVAILABLE',
        },
      ]), {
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

    expect(await screen.findByText('Canh bí đao nấu thịt nạc')).toBeInTheDocument()
    expect(screen.getByText(/Đường 2\.5g/)).toBeInTheDocument()

    expect(screen.getByText(/hiện tại là/i)).toHaveTextContent('100 g')
    fireEvent.change(screen.getByLabelText('Khối lượng gốc'), { target: { value: '350' } })
    fireEvent.change(screen.getByLabelText('Đơn vị'), { target: { value: 'ML' } })
    expect(screen.getByText(/hiện tại là/i)).toHaveTextContent('350 ml')

    fireEvent.change(screen.getByLabelText('Tên món ăn'), { target: { value: 'Trà sữa trân châu' } })
    fireEvent.change(screen.getByLabelText('Nhóm thực phẩm'), { target: { value: 'g-1' } })
    fireEvent.change(screen.getByLabelText('Tinh bột (g)'), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText('Đường (g)'), { target: { value: '-5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt món' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Đường (g) phải là số không âm (>= 0).')
    expect(fetchMock.mock.calls.some(call => call[1]?.method === 'POST')).toBe(false)

    fireEvent.change(screen.getByLabelText('Đường (g)'), { target: { value: '25' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt món' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Lượng đường (g) không được lớn hơn tổng tinh bột (g).')
    expect(fetchMock.mock.calls.some(call => call[1]?.method === 'POST')).toBe(false)

    fireEvent.change(screen.getByLabelText('Đường (g)'), { target: { value: '12.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt món' }))

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(call => call[1]?.method === 'POST')
      expect(postCall).toBeTruthy()
      const body = JSON.parse(String(postCall?.[1]?.body)) as Record<string, unknown>
      expect(body.sugarG).toBe(12.5)
      expect(body.baseQuantity).toBe(350)
      expect(body.baseUnit).toBe('ML')
    })
  })
})
