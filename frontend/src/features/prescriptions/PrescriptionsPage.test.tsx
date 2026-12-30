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

  it('guides empty draft with 1-click day creation, hides copy/stop clutter, and opens individual food picker after adding first day', async () => {
    let createdDayPayload: Record<string, unknown> | null = null
    let daysState: { id: string; planDate: string; note: string | null }[] = []

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (url.includes('/doctors/me/patients')) {
        return new Response(JSON.stringify({
          content: [{ assignmentId: 'a-1', patientId: 'p-1', patientCode: 1, fullName: 'Thắng Lê', status: 'TRACKING', activeSlot: 1 }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/days') && init?.method === 'POST') {
        createdDayPayload = JSON.parse(String(init.body)) as Record<string, unknown>
        daysState = [{ id: 'd-1', planDate: String(createdDayPayload.planDate), note: null }]
        return new Response(JSON.stringify({ id: 'd-1' }), { status: 201, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/details')) {
        return new Response(JSON.stringify({
          versionId: 'v-1',
          patientId: 'p-1',
          effectiveOn: '2026-12-30',
          throughDate: '2027-01-05',
          status: 'DRAFT',
          targetKcal: 1800,
          proteinPercent: 30,
          carbPercent: 50,
          fatPercent: 20,
          waterMl: 2000,
          days: daysState,
          items: [],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions')) {
        return new Response(JSON.stringify([{
          prescriptionId: 'pr-1', versionId: 'v-1', versionNo: 1, patientId: 'p-1', patientName: 'Thắng Lê',
          patientCode: 1, assignmentId: 'a-1', periodStart: '2026-12-30', periodEnd: '2027-01-05',
          prescriptionStatus: 'DRAFT', versionStatus: 'DRAFT', targetKcal: 1800, proteinPercent: 30, carbPercent: 50, fatPercent: 20, waterMl: 2000,
        }]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/foods')) {
        return new Response(JSON.stringify([{ id: 'f-1', name: 'Phở gà', baseUnit: 'TO', foodStatus: 'AVAILABLE' }]), {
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

    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết / Soạn' }))

    expect(await screen.findByText('Bước 1: Tạo và chọn ngày thực đơn')).toBeInTheDocument()
    expect(screen.getByText('Bước 2: Chọn từng món ăn')).toBeInTheDocument()
    expect(screen.getByText(/Phiếu nháp chưa có ngày nào/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Tạo sẵn tất cả 7 ngày/i }).length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByRole('button', { name: 'Dừng sớm' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sao chép ngày' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Tạo ngày đầu tiên \(30\/12\/2026\)/i }))

    expect(await screen.findByLabelText('Chọn món ăn')).toBeInTheDocument()
    expect(screen.getByLabelText('Khung bữa')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm món' })).toBeInTheDocument()
    expect(createdDayPayload).toEqual({ planDate: '2026-12-30' })
    expect(screen.getByRole('button', { name: 'Sao chép ngày' })).toBeInTheDocument()
  })

  it('supports quick period duration presets and unified searchable FoodCombobox', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.includes('/doctors/me/patients')) {
        return new Response(JSON.stringify({
          content: [{ assignmentId: 'a-1', patientId: 'p-1', patientCode: 1, fullName: 'Thắng Lê', status: 'TRACKING', activeSlot: 1 }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/details')) {
        return new Response(JSON.stringify({
          versionId: 'v-1',
          patientId: 'p-1',
          effectiveOn: '2026-12-30',
          throughDate: '2027-01-05',
          status: 'DRAFT',
          targetKcal: 1800,
          proteinPercent: 30,
          carbPercent: 50,
          fatPercent: 20,
          waterMl: 2000,
          days: [{ id: 'd-1', planDate: '2026-12-30', note: null }],
          items: [],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions')) {
        return new Response(JSON.stringify([{
          prescriptionId: 'pr-1', versionId: 'v-1', versionNo: 1, patientId: 'p-1', patientName: 'Thắng Lê',
          patientCode: 1, assignmentId: 'a-1', periodStart: '2026-12-30', periodEnd: '2027-01-05',
          prescriptionStatus: 'DRAFT', versionStatus: 'DRAFT', targetKcal: 1800, proteinPercent: 30, carbPercent: 50, fatPercent: 20, waterMl: 2000,
        }]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/foods')) {
        return new Response(JSON.stringify([
          { id: 'f-1', name: 'Phở gà', baseUnit: 'TO', baseQuantity: 1, kcal: 420, foodStatus: 'AVAILABLE' },
          { id: 'f-2', name: 'Cơm gạo lứt hấp', baseUnit: 'G', baseQuantity: 100, kcal: 111, foodStatus: 'AVAILABLE' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } })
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
    const startInput = screen.getByLabelText('Ngày bắt đầu') as HTMLInputElement
    const endInput = screen.getByLabelText('Ngày kết thúc') as HTMLInputElement
    fireEvent.change(startInput, { target: { value: '2026-12-30' } })

    fireEvent.click(screen.getByRole('button', { name: '+1 tuần (7 ngày)' }))
    expect(endInput.value).toBe('2027-01-05')

    fireEvent.click(screen.getByRole('button', { name: '+2 tuần (14 ngày)' }))
    expect(endInput.value).toBe('2027-01-12')

    fireEvent.click(screen.getByRole('button', { name: '+1 tháng (30 ngày)' }))
    expect(endInput.value).toBe('2027-01-28')

    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết / Soạn' }))
    expect(screen.queryByLabelText('Lọc nhanh tên món ăn')).not.toBeInTheDocument()

    const foodCombo = await screen.findByRole('combobox', { name: 'Chọn món ăn' })
    fireEvent.focus(foodCombo)
    fireEvent.change(foodCombo, { target: { value: 'pho ga' } })
    const phoGaOption = await screen.findByRole('option', { name: /Phở gà/i })
    expect(screen.queryByRole('option', { name: /Cơm gạo lứt/i })).not.toBeInTheDocument()
    fireEvent.mouseDown(phoGaOption)
    expect((foodCombo as HTMLInputElement).value).toBe('Phở gà')
  })

  it('uses dd/MM/yyyy select dropdowns for quick copy and copies to all empty existing days', async () => {
    const copyCalls: { sourceDate: string; targetDate: string }[] = []
    const allDays = [
      { id: 'd-1', planDate: '2026-12-30', note: null },
      { id: 'd-2', planDate: '2026-12-31', note: null },
      { id: 'd-3', planDate: '2027-01-01', note: null },
      { id: 'd-4', planDate: '2027-01-02', note: null },
      { id: 'd-5', planDate: '2027-01-03', note: null },
      { id: 'd-6', planDate: '2027-01-04', note: null },
      { id: 'd-7', planDate: '2027-01-05', note: null },
    ]
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (url.includes('/doctors/me/patients')) {
        return new Response(JSON.stringify({
          content: [{ assignmentId: 'a-1', patientId: 'p-1', patientCode: 1, fullName: 'Thắng Lê', status: 'TRACKING', activeSlot: 1 }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/days/copy') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { sourceDate: string; targetDate: string }
        copyCalls.push(body)
        return new Response(JSON.stringify({ id: 'copied' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/details')) {
        return new Response(JSON.stringify({
          versionId: 'v-1',
          patientId: 'p-1',
          effectiveOn: '2026-12-30',
          throughDate: '2027-01-05',
          status: 'DRAFT',
          targetKcal: 1800,
          proteinPercent: 30,
          carbPercent: 50,
          fatPercent: 20,
          waterMl: 2000,
          days: allDays,
          items: [{
            id: 'i-1', dayId: 'd-1', slot: 'BREAKFAST', foodVersionId: 'f-1', foodName: 'Phở gà',
            quantity: 1, unit: 'TO', warningCode: null, kcal: 420, proteinG: 25, carbG: 50, fatG: 12, sugarG: 3, sodiumMg: 800, glycemicIndex: 55,
          }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions')) {
        return new Response(JSON.stringify([{
          prescriptionId: 'pr-1', versionId: 'v-1', versionNo: 1, patientId: 'p-1', patientName: 'Thắng Lê',
          patientCode: 1, assignmentId: 'a-1', periodStart: '2026-12-30', periodEnd: '2027-01-05',
          prescriptionStatus: 'DRAFT', versionStatus: 'DRAFT', targetKcal: 1800, proteinPercent: 30, carbPercent: 50, fatPercent: 20, waterMl: 2000,
        }]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/foods')) {
        return new Response(JSON.stringify([
          { id: 'f-1', name: 'Phở gà', baseUnit: 'TO', baseQuantity: 1, kcal: 420, foodStatus: 'AVAILABLE' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } })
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

    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết / Soạn' }))

    const sourceSelect = await screen.findByLabelText('Ngày nguồn') as HTMLSelectElement
    const targetSelect = screen.getByLabelText('Ngày đích') as HTMLSelectElement
    expect(sourceSelect.tagName).toBe('SELECT')
    expect(targetSelect.tagName).toBe('SELECT')
    expect(sourceSelect).toHaveTextContent('30/12/2026 (1 món)')
    expect(targetSelect).toHaveTextContent('31/12/2026 (0 món)')
    expect(targetSelect).toHaveTextContent('05/01/2027 (0 món)')

    const copyAllBtn = screen.getByRole('button', { name: 'Chép sang 6 ngày chưa có món' })
    expect(copyAllBtn).toBeEnabled()
    fireEvent.click(copyAllBtn)

    await screen.findByText(/Đã sao chép thực đơn sang 6 ngày chưa có món/i)
    expect(copyCalls).toHaveLength(6)
    expect(copyCalls.every(c => c.sourceDate === '2026-12-30')).toBe(true)
    expect(copyCalls.map(c => c.targetDate)).toEqual([
      '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05',
    ])
  })

  it('highlights allergy conflicts in FoodCombobox, blocks add button with declaration link, and flags conflicting added items', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.includes('/doctors/me/patients')) {
        return new Response(JSON.stringify({
          content: [{ assignmentId: 'a-1', patientId: 'p-1', patientCode: 1, fullName: 'Thắng Lê', status: 'TRACKING', activeSlot: 1 }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/food-safety')) {
        return new Response(JSON.stringify([
          {
            foodVersionId: 'f-shrimp',
            level: 'BLOCKED',
            reasonCode: 'ALLERGY_PENDING',
            summary: 'Dị ứng đang chờ bác sĩ duyệt (Tôm / giáp xác) — cần duyệt ở mục Bệnh lý & Dị ứng',
          },
          {
            foodVersionId: 'f-milk',
            level: 'WARNING',
            reasonCode: 'ALLERGY_NON_CRITICAL',
            summary: "Dị ứng nhẹ (Sữa bò) — cần chọn 'Xác nhận dị ứng nhẹ' và nhập lý do + hướng dẫn",
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions/versions/v-1/details')) {
        return new Response(JSON.stringify({
          versionId: 'v-1',
          patientId: 'p-1',
          effectiveOn: '2026-12-30',
          throughDate: '2027-01-05',
          status: 'DRAFT',
          targetKcal: 1800,
          proteinPercent: 30,
          carbPercent: 50,
          fatPercent: 20,
          waterMl: 2000,
          days: [{ id: 'd-1', planDate: '2026-12-30', note: null }],
          items: [{
            id: 'i-shrimp', dayId: 'd-1', slot: 'LUNCH', foodVersionId: 'f-shrimp', foodName: 'Tôm rim',
            quantity: 100, unit: 'G', warningCode: null, kcal: 150, proteinG: 20, carbG: 4, fatG: 5, sugarG: 1, sodiumMg: 300, glycemicIndex: 0,
          }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/prescriptions')) {
        return new Response(JSON.stringify([{
          prescriptionId: 'pr-1', versionId: 'v-1', versionNo: 1, patientId: 'p-1', patientName: 'Thắng Lê',
          patientCode: 1, assignmentId: 'a-1', periodStart: '2026-12-30', periodEnd: '2027-01-05',
          prescriptionStatus: 'DRAFT', versionStatus: 'DRAFT', targetKcal: 1800, proteinPercent: 30, carbPercent: 50, fatPercent: 20, waterMl: 2000,
        }]), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/foods')) {
        return new Response(JSON.stringify([
          { id: 'f-shrimp', name: 'Tôm rim', baseUnit: 'G', baseQuantity: 100, kcal: 150, foodStatus: 'AVAILABLE' },
          { id: 'f-milk', name: 'Sữa tươi', baseUnit: 'ML', baseQuantity: 200, kcal: 120, foodStatus: 'AVAILABLE' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } })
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

    fireEvent.click(await screen.findByRole('button', { name: 'Chi tiết / Soạn' }))

    // Already-added conflicting item is highlighted inline with exact reason
    const existingShrimpMatches = await screen.findAllByText(/Dị ứng đang chờ bác sĩ duyệt \(Tôm \/ giáp xác\)/i)
    expect(existingShrimpMatches.length).toBeGreaterThanOrEqual(1)

    // FoodCombobox shows color-coded alert badges inside dropdown
    const foodCombo = await screen.findByRole('combobox', { name: 'Chọn món ăn' })
    fireEvent.focus(foodCombo)
    const shrimpOption = await screen.findByRole('option', { name: /Tôm rim/i })
    expect(shrimpOption).toHaveTextContent('Chặn an toàn')
    const milkOption = screen.getByRole('option', { name: /Sữa tươi/i })
    expect(milkOption).toHaveTextContent('Cần xác nhận')

    // Selecting blocked food shows red box, link to declarations, and disables add button
    fireEvent.mouseDown(shrimpOption)
    expect(await screen.findByText(/Không thể thêm món “Tôm rim” do vi phạm an toàn/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Mở mục Bệnh lý & Dị ứng để duyệt khai báo/i })).toHaveAttribute('href', '/doctor/declarations')
    expect(screen.getByRole('button', { name: 'Thêm món' })).toBeDisabled()
  })
})
