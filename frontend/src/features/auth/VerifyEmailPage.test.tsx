import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { VerifyEmailPage } from './VerifyEmailPage'

afterEach(() => vi.unstubAllGlobals())

it('submits the email and OTP, announces success, and returns to login', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  render(<ToastProvider><MemoryRouter initialEntries={[{
    pathname: '/verify-email', state: { email: 'benhnhan1@nhom12.local' },
  }]}>
    <Routes>
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/login" element={<h1>Đăng nhập</h1>} />
    </Routes>
  </MemoryRouter></ToastProvider>)

  await user.type(screen.getByLabelText('Mã xác minh'), '012345')
  await user.click(screen.getByRole('button', { name: 'Xác minh' }))

  expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/verify-email', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({ email: 'benhnhan1@nhom12.local', code: '012345' }),
  }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(screen.getByText('Đã xác minh email. Bạn có thể đăng nhập.')).toBeVisible()
})
