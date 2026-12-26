import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import { ToastProvider } from '@/components/ToastProvider'
import { PrescriptionsPage } from './PrescriptionsPage'

afterEach(() => vi.unstubAllGlobals())

describe('PrescriptionsPage', () => {
  it('validates 7–30 day period and renders live nutrition totals and ALLERGY_REVIEW option', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.includes('/doctors/me/patients')) {
        return new Response(JSON.stringify({
          content: [{ assignmentId: 'a-1', patientId: 'p-1', patientCode: 1, fullName: 'Lê Văn An', status: 'TRACKING', activeSlot: 1 }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/details')) {
        return new Response(JSON.stringify({
          versionId: 'v-1',
          patientId: 'p-1',
          effectiveOn: '2026-12-26',
          throughDate: '2027-01-01',
          status: 'DRAFT',
          targetKcal: 1600,
          proteinPercent: 25,
          carbPercent: 50,
          fatPercent: 25,
          waterMl: 2000,
          days: [{ id: 'd-1', planDate: '2026-12-26', note: null }],
          items: [{
            id: 'i-1', dayId: 'd-1', slot: 'LUNCH', foodVersionId: 'f-1', foodName: 'Cơm gạo lứt hấp',
            quantity: 200, unit: 'G', warningCode: null, kcal: 222, proteinG: 5.2, carbG: 46, fatG: 1.8, sugarG: 0.8, sodiumMg: 10, glycemicIndex: 50,
          }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions')) {
        return new Response(JSON.stringify([{
          prescriptionId: 'pr-1', versionId: 'v-1', versionNo: 1, patientId: 'p-1', patientName: 'Lê Văn An',
          patientCode: 1, assignmentId: 'a-1', periodStart: '2026-12-26', periodEnd: '2027-01-01',
          prescriptionStatus: 'DRAFT', versionStatus: 'DRAFT', targetKcal: 1600, proteinPercent: 25, carbPercent: 50, fatPercent: 25, waterMl: 2000,
        }]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/foods')) {
        return new Response(JSON.stringify([{ id: 'f-1', name: 'Cơm gạo lứt hấp', baseUnit: 'G', foodStatus: 'AVAILABLE' }]), {
          status: 200, headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } })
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
              <PrescriptionsPage />
            </MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Soạn phiếu chỉ định thực đơn')).toBeInTheDocument()
    await screen.findByRole('option', { name: /Lê Văn An/i })
    fireEvent.change(screen.getByLabelText(/Bệnh nhân phụ trách/i), { target: { value: 'a-1' } })
    fireEvent.change(screen.getByLabelText('Ngày bắt đầu'), { target: { value: '2026-12-26' } })
    fireEvent.change(screen.getByLabelText('Ngày kết thúc'), { target: { value: '2026-12-28' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu nháp' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('7 đến 30 ngày')

    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết / Soạn' }))
    expect(await screen.findByText(/Năng lượng: 222 \/ 1\.600 kcal/i)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Chọn ngày đã tạo'), { target: { value: 'd-1' } })
    const warningSelect = await screen.findByLabelText('Cảnh báo món')
    expect(warningSelect).toHaveTextContent('Xác nhận dị ứng nhẹ')
    expect(warningSelect).not.toHaveTextContent('Dị ứng nghiêm trọng')
  })
})
