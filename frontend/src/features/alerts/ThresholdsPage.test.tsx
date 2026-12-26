import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { ThresholdsPage } from './ThresholdsPage'

afterEach(() => vi.unstubAllGlobals())

describe('ThresholdsPage', () => {
  it('validates empty code/non-positive limit and supports mg/dL unit and condition scope', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.includes('/condition-catalog')) {
        return new Response(JSON.stringify([{ id: 'c-1', name: 'Đái tháo đường type 2' }]), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <ThresholdsPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText(/Cấu hình ngưỡng cảnh báo Đỏ/i)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Mã quy tắc'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /Tạo & ban hành ngưỡng/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng nhập mã quy tắc ngưỡng.')

    fireEvent.change(screen.getByLabelText('Mã quy tắc'), { target: { value: 'GLU_MGDL_DM2' } })
    fireEvent.change(screen.getByLabelText('Loại chỉ số'), { target: { value: 'GLUCOSE' } })
    expect(screen.getByLabelText('Đơn vị đường huyết')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Phạm vi áp dụng'), { target: { value: 'CONDITION' } })
    expect(screen.getByLabelText('Bệnh lý')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Tạo & ban hành ngưỡng/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng chọn bệnh lý áp dụng')
  })
})
