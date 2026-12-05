import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { journalApi } from './api'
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
    expect(screen.getByText(/Cảnh báo Vàng > 15% Calo/i)).toBeInTheDocument()
    expect(screen.getByText(/không phải chẩn đoán y khoa/i)).toBeInTheDocument()
    expect(screen.getByText(/Còn hạn sửa 48h/i)).toBeInTheDocument()
  })
})
