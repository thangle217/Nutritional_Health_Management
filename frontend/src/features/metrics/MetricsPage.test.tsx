import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { metricsApi } from './api'
import { MetricsPage } from './MetricsPage'

function renderMetrics() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <MetricsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('MetricsPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('uses real BMI and weight delta from progress/history instead of hardcoded 22', async () => {
    vi.spyOn(metricsApi, 'list').mockResolvedValue([
      {
        id: 'm-1',
        patientId: 'p-1',
        kind: 'WEIGHT',
        measuredAt: '2026-12-05T07:00:00Z',
        enteredAt: '2026-12-05T07:01:00Z',
        unit: 'KG',
        contextCode: 'MORNING',
        value1: 68.0,
        value2: null,
        recordedHeightCm: 165,
        bmi: 25.0,
        replacesId: null,
        assessment: null,
        redAlertId: null,
      },
    ])
    vi.spyOn(metricsApi, 'myProgress').mockResolvedValue({
      patientId: 'p-1',
      disclaimer: 'Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa',
      weightSeries: [
        { measuredAt: '2026-12-01T07:00:00Z', weightKg: 70.0, bmi: 25.7 },
        { measuredAt: '2026-12-05T07:00:00Z', weightKg: 68.0, bmi: 25.0 },
      ],
      bpSeries: [],
      glucoseSeries: [
        { measuredAt: '2026-12-01T07:00:00Z', value: 5.5, unit: 'MMOL_L', contextCode: 'FASTING' },
        { measuredAt: '2026-12-05T07:00:00Z', value: 6.1, unit: 'MMOL_L', contextCode: 'FASTING' },
      ],
      nutritionSeries: [],
    })

    renderMetrics()
    expect(await screen.findByText(/Ghi nhận chỉ số sức khỏe/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Cân nặng \(kg\)/i }))
    // Default weight input is 62 kg with recorded height 165 cm => 62 / (1.65^2) = 22.8
    expect(screen.getAllByText(/BMI 22\.8/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/-2 kg/i)).toBeInTheDocument()
  })

  it('shows safe BMI -- fallback when no height or BMI history exists', async () => {
    vi.spyOn(metricsApi, 'list').mockResolvedValue([])
    vi.spyOn(metricsApi, 'myProgress').mockResolvedValue({
      patientId: 'p-1',
      disclaimer: 'Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa',
      weightSeries: [],
      bpSeries: [],
      glucoseSeries: [],
      nutritionSeries: [],
    })

    renderMetrics()
    expect(await screen.findByText(/Ghi nhận chỉ số sức khỏe/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Cân nặng \(kg\)/i }))
    expect(screen.getByText('BMI --')).toBeInTheDocument()
    expect(screen.getByText(/Nhập chiều cao \(cm\) để tự động tính chỉ số BMI/i)).toBeInTheDocument()
  })

  it('pre-fills values when replacing an existing measurement and marks replacement badges', async () => {
    vi.spyOn(metricsApi, 'list').mockResolvedValue([
      {
        id: 'm-new',
        patientId: 'p-1',
        kind: 'WEIGHT',
        measuredAt: '2026-12-06T07:00:00Z',
        enteredAt: '2026-12-06T07:01:00Z',
        unit: 'KG',
        contextCode: 'MORNING',
        value1: 64.2,
        value2: null,
        recordedHeightCm: 168,
        bmi: 22.75,
        replacesId: 'm-old',
        assessment: null,
        redAlertId: null,
      },
      {
        id: 'm-old',
        patientId: 'p-1',
        kind: 'WEIGHT',
        measuredAt: '2026-12-05T07:00:00Z',
        enteredAt: '2026-12-05T07:01:00Z',
        unit: 'KG',
        contextCode: 'MORNING',
        value1: 64.5,
        value2: null,
        recordedHeightCm: 168,
        bmi: 22.85,
        replacesId: null,
        assessment: null,
        redAlertId: null,
      },
    ])
    vi.spyOn(metricsApi, 'myProgress').mockResolvedValue({
      patientId: 'p-1',
      disclaimer: 'Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa',
      weightSeries: [],
      bpSeries: [],
      glucoseSeries: [],
      nutritionSeries: [],
    })

    renderMetrics()
    expect(await screen.findByText('Bản thay thế')).toBeInTheDocument()
    expect(screen.getByText('Đã thay thế')).toBeInTheDocument()

    const replaceButtons = screen.getAllByRole('button', { name: 'Thay thế' })
    fireEvent.click(replaceButtons[1]!)

    expect(screen.getByLabelText(/Cân nặng \(kg\)/i)).toHaveValue(64.5)
    expect(screen.getByLabelText(/Chiều cao ghi nhận/i)).toHaveValue(168)
  })
})
