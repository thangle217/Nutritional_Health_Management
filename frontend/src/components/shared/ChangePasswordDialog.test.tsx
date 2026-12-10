import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ToastProvider'
import { ChangePasswordDialog } from './ChangePasswordDialog'

afterEach(() => vi.unstubAllGlobals())

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/doctor']}>
          <Routes>
            <Route path="/doctor" element={<ChangePasswordDialog />} />
            <Route path="/login" element={<div>Trang đăng nhập</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

it('validates confirmation mismatch, submits JSON body, and redirects to /login on success', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
    const url = String(input)
    if (url === '/api/v1/auth/change-password' && init?.method === 'POST') {
      const parsed = JSON.parse(String(init.body)) as { currentPassword?: string; newPassword?: string }
      expect(parsed).toEqual({
        currentPassword: 'Demo@123456',
        newPassword: 'Updated@9876',
      })
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const user = userEvent.setup()
  renderDialog()

  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  const dialog = screen.getByRole('dialog')

  await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'Demo@123456')
  await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'Updated@9876')
  await user.type(within(dialog).getByLabelText('Xác nhận mật khẩu mới'), 'Different@9876')
  await user.click(within(dialog).getByRole('button', { name: 'Cập nhật mật khẩu' }))

  expect(await within(dialog).findByText('Mật khẩu xác nhận không khớp.')).toBeVisible()

  const confirmInput = within(dialog).getByLabelText('Xác nhận mật khẩu mới')
  await user.clear(confirmInput)
  await user.type(confirmInput, 'Updated@9876')
  await user.click(within(dialog).getByRole('button', { name: 'Cập nhật mật khẩu' }))

  expect(await screen.findByText('Trang đăng nhập')).toBeVisible()
  expect(screen.getByText('Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.')).toBeVisible()
})

it('closes on Escape and preserves error feedback when API fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ code: 'INVALID_PASSWORD', message: 'Mật khẩu hiện tại không chính xác.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )

  const user = userEvent.setup()
  renderDialog()

  await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  const dialog = screen.getByRole('dialog')
  await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'Wrong@12345')
  await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'Updated@9876')
  await user.type(within(dialog).getByLabelText('Xác nhận mật khẩu mới'), 'Updated@9876')
  await user.click(within(dialog).getByRole('button', { name: 'Cập nhật mật khẩu' }))

  expect(await within(dialog).findByText('Mật khẩu hiện tại không chính xác.')).toBeVisible()

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
