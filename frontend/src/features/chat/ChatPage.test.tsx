import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from '@/app/authContext'
import type { CurrentUser } from '@/types/auth'
import { ChatPage } from './ChatPage'

afterEach(() => vi.unstubAllGlobals())

const patient: CurrentUser = {
  userId: 'patient', patientId: 'patient', clinicianId: null, role: 'PATIENT', email: 'patient@test.local',
  phoneVerified: true, portalAccess: 'FULL', fullName: 'Bệnh nhân',
}

function renderChat() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>
    <AuthContext.Provider value={{ user: patient, loading: false, error: null, retry: vi.fn() }}>
      <MemoryRouter><ChatPage /></MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>)
}

it('cho phép đọc lịch sử và chỉ soạn tin trong phân công hiện hành', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const content = url.includes('/messages') ? [{
      id: 'm', body: 'Nội dung đã lưu', kind: 'MESSAGE', senderId: 'patient', attachments: [], createdAt: '2026-12-10T09:00:00Z',
    }] : [
      { id: 'new', peerName: 'Bác sĩ mới', active: true, callPhone: '02812345678' },
      { id: 'old', peerName: 'Bác sĩ cũ', active: false, callPhone: null },
    ]
    return Response.json({ content, hasNext: false })
  }))
  renderChat()
  expect(await screen.findByRole('button', { name: 'Gửi tin nhắn' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Gọi tư vấn' })).toHaveAttribute('href', 'tel:02812345678')
  await userEvent.click(screen.getByRole('button', { name: /Bác sĩ cũ/ }))
  expect(await screen.findByText('Lịch sử chỉ đọc. Phân công này đã kết thúc.')).toBeInTheDocument()
  expect(await screen.findByText('Nội dung đã lưu')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Gửi tin nhắn' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Gọi tư vấn' })).toBeNull()
})
