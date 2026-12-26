import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { journalApi } from './api'
import type { DailyJournalResponse } from './api'
import { JournalPage } from './JournalPage'

describe('JournalPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renders 48h window status, yellow >15% banner, and medical disclaimer', async () => {
    vi.spyOn(journalApi, 'getByDate').mockResolvedValue({
      patientId: 'p-1',
      journalDate: '2026-12-02',
      appliedDayId: null,
      state: 'SUBMITTED',
      submittedAt: '2026-12-02T05:00:00Z',
      editDeadline: '2026-12-04T17:00:00Z',
      editable: true,
      totalKcal: 2400,
      targetKcal: 2000,
      proteinG: 90,
      carbG: 300,
      fatG: 70,
      sodiumMg: 1800,
      totalWaterMl: 1500,
      missingSlots: ['AM_SNACK', 'PM_SNACK', 'EVENING_SNACK'],
      meals: [],
      waterEntries: [],
      calorieAssessment: {
        id: 'ca-1',
        state: 'YELLOW',
        actualKcal: 2400,
        targetKcal: 2000,
        deviationPercent: 20,
        reason: 'Lệch > 15%',
        assessedAt: '2026-12-02T05:00:00Z',
      },
      revisions: [],
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter>
            <JournalPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText(/Nhật ký ăn uống & nước/i)).toBeInTheDocument()
    expect(await screen.findByText(/Năng lượng lệch 20% so với mục tiêu/i)).toBeInTheDocument()
    expect(screen.getByText(/không phải chẩn đoán y khoa/i)).toBeInTheDocument()
    expect(screen.getByText(/Còn hạn sửa 48h/i)).toBeInTheDocument()
  })

  it('keeps every food and prior drink entry when adding water to an existing day', async () => {
    const data: DailyJournalResponse = {
      patientId: 'p-1', journalDate: '2026-12-02', appliedDayId: null, state: 'DRAFT',
      submittedAt: null, editDeadline: '2026-12-04T17:00:00Z', editable: true,
      totalKcal: 455, targetKcal: 2000, proteinG: 40, carbG: 50, fatG: 15, sodiumMg: 400,
      totalWaterMl: 450, missingSlots: ['DINNER'], calorieAssessment: null, revisions: [],
      waterEntries: [
        { id: 'w1', quantityMl: 200, recordedAt: '2026-12-02T04:00:00Z' },
        { id: 'w2', quantityMl: 250, recordedAt: '2026-12-02T05:00:00Z' },
      ],
      meals: [{
        slot: 'LUNCH', outcome: 'AS_PLANNED', recordedAt: '2026-12-02T05:00:00Z',
        items: [
          { id: 'f-1', slot: 'LUNCH', foodVersionId: 'catalog-1', foodName: 'Cơm', quantity: 1, unit: 'chén', kcal: 200 },
          { id: 'f-2', slot: 'LUNCH', foodName: 'Gà', quantity: 150, unit: 'g', kcal: 255, proteinG: 40 },
        ],
      }],
    }
    vi.spyOn(journalApi, 'getByDate').mockResolvedValue(data)
    const save = vi.spyOn(journalApi, 'save').mockResolvedValue(data)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><ToastProvider><MemoryRouter><JournalPage /></MemoryRouter></ToastProvider></QueryClientProvider>)
    const browser = userEvent.setup()
    await browser.click(await screen.findByRole('button', { name: 'Thêm 250 ml' }))
    await browser.click(screen.getByRole('button', { name: 'Lưu nhật ký' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      waterEntries: [{ quantityMl: 200 }, { quantityMl: 250 }, { quantityMl: 250 }],
      meals: [{
        slot: 'LUNCH', outcome: 'AS_PLANNED',
        items: [expect.objectContaining({ foodVersionId: 'catalog-1', foodName: 'Cơm' }), expect.objectContaining({ foodName: 'Gà', proteinG: 40 })],
      }],
    })))
  })

  it('quick-fills meals from the active prescription calendar', async () => {
    const todayIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())
    const emptyDay: DailyJournalResponse = {
      patientId: 'p-1', journalDate: todayIso, appliedDayId: null, state: 'DRAFT',
      submittedAt: null, editDeadline: '2099-01-01T00:00:00Z', editable: true,
      totalKcal: null, targetKcal: 1650, proteinG: null, carbG: null, fatG: null, sodiumMg: null,
      totalWaterMl: 0, missingSlots: ['BREAKFAST', 'LUNCH', 'DINNER'], calorieAssessment: null,
      revisions: [], waterEntries: [], meals: [],
    }
    vi.spyOn(journalApi, 'getByDate').mockResolvedValue(emptyDay)
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify([{
      planDate: todayIso,
      dayId: 'd-1',
      items: [{ slot: 'BREAKFAST', foodVersionId: 'fv-1', foodName: 'Cơm gạo lứt hấp', quantity: 150, unit: 'G' }],
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><ToastProvider><MemoryRouter><JournalPage /></MemoryRouter></ToastProvider></QueryClientProvider>)
    const browser = userEvent.setup()
    await browser.click(await screen.findByRole('button', { name: /Điền theo thực đơn hôm nay/i }))
    expect(await screen.findByDisplayValue('Cơm gạo lứt hấp')).toBeInTheDocument()
    vi.unstubAllGlobals()
  })
})
